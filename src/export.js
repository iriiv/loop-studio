import {Muxer,ArrayBufferTarget,StreamTarget} from 'mp4-muxer'
import {copyPlane} from './fades'

const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
const rate=44100
// Keep long MP4s in browser-managed blobs instead of repeatedly growing
// a single ArrayBuffer. The muxer can patch the header after encoding.
function blobTarget(parts){
  const chunkSize=4*1024*1024
  return new StreamTarget({chunked:true,chunkSize,onData(data,position){
    const index=Math.floor(position/chunkSize),offset=position%chunkSize
    const previous=parts[index]||new Blob()
    parts[index]=new Blob([
      previous.slice(0,offset),new Uint8Array(Math.max(0,offset-previous.size)),
      data,previous.slice(offset+data.length)
    ])
  }})
}
export async function encode(studio,c,samples,progress,job){
  const {width,height,fps,seconds}=c
  const frames=Math.ceil(fps*seconds-1e-8)
  const partial=Math.abs(frames-fps*seconds)>1e-8
  // mp4-muxer repeats the preceding frame interval for the final sample.
  // Split the tail evenly so a partial second ends at the source duration.
  const frameTime=i=>i===frames?seconds:
    partial&&i===frames-1?((frames-2)/fps+seconds)/2:i/fps
  const vc={codec:width===1080?'avc1.42002a':'avc1.420020',width,height,framerate:fps,bitrate:Math.round(width*height*fps*.24+850000),latencyMode:'realtime',avc:{format:'avc'}}
  const planes=Array.isArray(samples)?samples:[samples]
  const numberOfChannels=planes.length
  const ac={codec:'mp4a.40.2',numberOfChannels,sampleRate:rate,bitrate:numberOfChannels===2?192000:128000}
  if(studio&&(!window.VideoEncoder||!(await VideoEncoder.isConfigSupported(vc)).supported))
    throw Error('Браузер не поддерживает H.264 с этими параметрами. Попробуйте Chrome или другое разрешение.')
  if(samples&&(!window.AudioEncoder||!(await AudioEncoder.isConfigSupported(ac)).supported))
    throw Error('Для звука в MP4 нужен кодек AAC. Откройте страницу в Chrome или выключите звук.')
  const parts=[],stream=!!studio&&c.mode==='rhythm'
  const audioCount=samples?Math.ceil(planes[0].length/1024):0
  const mux=new Muxer({target:stream?blobTarget(parts):new ArrayBufferTarget(),
    video:studio?{codec:'avc',width,height,frameRate:partial?undefined:fps}:undefined,
    audio:samples?{codec:'aac',sampleRate:rate,numberOfChannels}:undefined,
    fastStart:stream?{expectedVideoChunks:frames,expectedAudioChunks:audioCount}:'in-memory',
    firstTimestampBehavior:'offset'})
  let failure
  const error=e=>{failure=e}
  const out=(fn)=>(chunk,metadata)=>{try{fn.call(mux,chunk,metadata)}catch(e){error(e)}}
  const video=studio&&new VideoEncoder({output:out(mux.addVideoChunk),error})
  const chunks=[]
  const audio=samples&&new AudioEncoder({output:(chunk,meta)=>chunks.push({chunk,meta}),error})
  const original=studio?.canvas.width
  try{
    video?.configure(vc)
    if(audio){
      audio.configure(ac)
      for(let i=0;i<planes[0].length;i+=16384){
        while(audio.encodeQueueSize>12&&!failure&&!job.cancelled)await wait(4)
        if(job.cancelled)return
        if(failure)throw failure
        const numberOfFrames=Math.min(16384,planes[0].length-i)
        const data=new Float32Array(numberOfFrames*numberOfChannels)
        planes.forEach((p,k)=>copyPlane(data.subarray(k*numberOfFrames,(k+1)*numberOfFrames),p,i,rate,c))
        const frame=new AudioData({format:'f32-planar',numberOfChannels,sampleRate:rate,numberOfFrames,data,timestamp:Math.round(i*1e6/rate)})
        audio.encode(frame);frame.close()
      }
      await audio.flush()
      // AAC encoders add priming frames and end padding. Keep the audible
      // part on the same timeline as the first and last video frames.
      const skip=Math.max(0,Math.min(chunks.length-audioCount,/Mac|iPhone|iPad/.test(navigator.platform)?2:1))
      for(let i=0;i<Math.min(audioCount,chunks.length-skip);i++){
        const {chunk}=chunks[i+skip]
        const raw=new Uint8Array(chunk.byteLength)
        chunk.copyTo(raw)
        const start=Math.round(i*1024*1e6/rate)
        const end=Math.round(Math.min(seconds,(i+1)*1024/rate)*1e6)
        mux.addAudioChunkRaw(raw,chunk.type,start,end-start,i?undefined:chunks[0].meta)
      }
      chunks.length=0
    }
    // The portable game includes only the user's selected audio excerpt.
    if(!studio){
      if(failure)throw failure
      mux.finalize()
      return new Blob([mux.target.buffer],{type:'audio/mp4'})
    }
    studio.resize(width)
    for(let i=0;i<frames;i++){
      while(video.encodeQueueSize>5&&!failure&&!job.cancelled)await wait(5)
      if(job.cancelled)return
      if(failure)throw failure
      studio.draw(c,frameTime(i))
      const timestamp=Math.round(frameTime(i)*1e6)
      const frame=new VideoFrame(studio.canvas,{timestamp,duration:Math.round(frameTime(i+1)*1e6)-timestamp})
      video.encode(frame,{keyFrame:i%(fps*2)===0});frame.close()
      if(i%4===0){
        progress(i/frames,'Кадр '+(i+1)+' из '+frames)
        await wait(0)
      }
    }
    await video.flush()
    if(failure)throw failure
    mux.finalize()
    return new Blob(stream?parts:[mux.target.buffer],{type:'video/mp4'})
  }finally{
    if(video&&video.state!=='closed')video.close()
    if(audio&&audio.state!=='closed')audio.close()
    studio?.resize(original)
  }
}
