import {Muxer,ArrayBufferTarget} from 'mp4-muxer'

const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
const rate=44100
export function wave(samples){
  if(!samples)return null
  const buffer=new ArrayBuffer(44+samples.length*2),data=new DataView(buffer)
  const write=(offset,s)=>[...s].forEach((ch,i)=>data.setUint8(offset+i,ch.charCodeAt(0)))
  const u32=(i,v)=>data.setUint32(i,v,true),u16=(i,v)=>data.setUint16(i,v,true)
  write(0,'RIFF');u32(4,buffer.byteLength-8);write(8,'WAVEfmt ');u32(16,16);u16(20,1);u16(22,1)
  u32(24,rate);u32(28,rate*2);u16(32,2);u16(34,16);write(36,'data');u32(40,buffer.byteLength-44)
  for(let i=0;i<samples.length;i++)data.setInt16(44+2*i,Math.round(samples[i]*32767),true)
  const bytes=new Uint8Array(buffer)
  let raw=''
  for(let i=0;i<bytes.length;i+=16384)raw+=String.fromCharCode(...bytes.subarray(i,i+16384))
  return btoa(raw)
}

export function python(c,samples){
  let script=window.blenderScript.replace('CONFIG = None','CONFIG = json.loads(\'\'\''+JSON.stringify(c)+'\'\'\')')
  if(samples){
    const encoded=wave(samples).match(/.{1,96}/g).join('\n')
    script=script.replace('    s = build(config, audio_path)',`    import tempfile, base64
    with tempfile.TemporaryDirectory() as work:
        path = Path(work) / "sound.wav"
        path.write_bytes(base64.b64decode(SOUND))
        s = build(config, path)`).replace('if __name__ == "__main__":',`SOUND = """\n${encoded}\n"""\nif __name__ == "__main__":`)
  }
  return new Blob([script],{type:'text/x-python'})
}

export async function api(route,body){
  const res=await fetch('/api/'+route,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})
  const data=await res.json()
  if(!res.ok)throw Error(data.error||'Ошибка сервера')
  return data
}
export async function blender(config,render,samples,progress,job){
  const {id}=await api('start',{config,render,audio:wave(samples)})
  job.id=id
  for(;;){
    if(job.cancelled){await api('cancel/'+id,{});return}
    const {state,message,progress:p}=await api('status/'+id)
    progress(p,message)
    if(state==='done')return '/api/file/'+id+'/press.'+(render?'mp4':'blend')
    if(state!=='running')throw Error(message)
    await wait(600)
  }
}

export async function encode(studio,c,samples,progress,job){
  const {width,height,fps,seconds}=c
  const frames=fps*seconds
  const vc={codec:width===1080?'avc1.42002a':'avc1.420020',width,height,framerate:fps,bitrate:Math.round(width*height*fps*.24+850000),latencyMode:'realtime',avc:{format:'avc'}}
  const ac={codec:'mp4a.40.2',numberOfChannels:1,sampleRate:rate,bitrate:128000}
  if(!window.VideoEncoder||!(await VideoEncoder.isConfigSupported(vc)).supported)
    throw Error('Браузер не поддерживает H.264 с этими параметрами. Попробуйте Chrome, другое разрешение или рендер в Blender.')
  if(samples&&(!window.AudioEncoder||!(await AudioEncoder.isConfigSupported(ac)).supported))
    throw Error('Для звука в MP4 нужен кодек AAC. Откройте страницу в Chrome, выключите звук или выберите рендер в Blender.')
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
