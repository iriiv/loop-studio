import {Muxer,ArrayBufferTarget} from 'mp4-muxer'

const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
const rate=44100
export async function encode(studio,c,samples,progress,job){
  const {width,height,fps,seconds}=c
  const frames=fps*seconds
  const vc={codec:width===1080?'avc1.42002a':'avc1.420020',width,height,framerate:fps,bitrate:Math.round(width*height*fps*.24+850000),latencyMode:'realtime',avc:{format:'avc'}}
  const ac={codec:'mp4a.40.2',numberOfChannels:1,sampleRate:rate,bitrate:128000}
  if(!window.VideoEncoder||!(await VideoEncoder.isConfigSupported(vc)).supported)
    throw Error('Браузер не поддерживает H.264 с этими параметрами. Попробуйте Chrome или другое разрешение.')
  if(samples&&(!window.AudioEncoder||!(await AudioEncoder.isConfigSupported(ac)).supported))
    throw Error('Для звука в MP4 нужен кодек AAC. Откройте страницу в Chrome или выключите звук.')
  const mux=new Muxer({target:new ArrayBufferTarget(),video:{codec:'avc',width,height,frameRate:fps},
    audio:samples?{codec:'aac',sampleRate:rate,numberOfChannels:1}:undefined,fastStart:'in-memory',firstTimestampBehavior:'offset'})
  let failure
  const error=e=>{failure=e}
  const out=(fn)=>(chunk,metadata)=>{try{fn.call(mux,chunk,metadata)}catch(e){error(e)}}
  const video=new VideoEncoder({output:out(mux.addVideoChunk),error})
  const chunks=[]
  const audio=samples&&new AudioEncoder({output:(chunk,meta)=>chunks.push({chunk,meta}),error})
  const original=studio.canvas.width
  try{
    video.configure(vc)
    if(audio){
      audio.configure(ac)
      for(let i=0;i<samples.length;i+=16384){
        const data=samples.subarray(i,i+16384)
        const frame=new AudioData({format:'f32',numberOfChannels:1,sampleRate:rate,numberOfFrames:data.length,data,timestamp:Math.round(i*1e6/rate)})
        audio.encode(frame);frame.close()
      }
      await audio.flush()
      // AAC encoders add priming frames and end padding. Keep the audible
      // part on the same timeline as the first and last video frames.
      const count=Math.ceil(samples.length/1024)
      const skip=Math.max(0,Math.min(chunks.length-count,/Mac|iPhone|iPad/.test(navigator.platform)?2:1))
      for(let i=0;i<Math.min(count,chunks.length-skip);i++){
        const {chunk}=chunks[i+skip]
        const raw=new Uint8Array(chunk.byteLength)
        chunk.copyTo(raw)
        const start=Math.round(i*1024*1e6/rate)
        const end=Math.min(seconds*1e6,Math.round((i+1)*1024*1e6/rate))
        mux.addAudioChunkRaw(raw,chunk.type,start,end-start,i?undefined:chunks[0].meta)
      }
    }
    studio.resize(width)
    for(let i=0;i<frames;i++){
      while(video.encodeQueueSize>5&&!failure&&!job.cancelled)await wait(5)
      if(job.cancelled)return
      if(failure)throw failure
      studio.draw(c,i/fps)
      const timestamp=Math.round(i*1e6/fps)
      const frame=new VideoFrame(studio.canvas,{timestamp,duration:Math.round((i+1)*1e6/fps)-timestamp})
      video.encode(frame,{keyFrame:i%(fps*2)===0});frame.close()
      if(i%4===0){
        progress(i/frames,'Кадр '+(i+1)+' из '+frames)
        await wait(0)
      }
    }
    await video.flush()
    if(failure)throw failure
    mux.finalize()
    return new Blob([mux.target.buffer],{type:'video/mp4'})
  }finally{
    if(video.state!=='closed')video.close()
    if(audio&&audio.state!=='closed')audio.close()
    studio.resize(original)
  }
}
