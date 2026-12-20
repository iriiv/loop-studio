import {createIcons,createElement, CircleQuestionMark,Image, RotateCcw,Upload, SlidersHorizontal,Plus, Play, Pause, Maximize, Film, ChevronDown, Grid2x2, Volume2, Download,Zap, Box, Clapperboard,FileCode,X} from 'lucide'
import {Studio,captionCanvas} from './studio'
import {strawberry,pixels} from './pixels'
import {api,blender,encode,python} from './export'

const $=id=>document.getElementById(id)
const all=q=>[...document.querySelectorAll(q)]
const selected=id=>document.querySelector('#'+id+' [aria-pressed=true]')?.dataset.v
const elapsed=t=>'0:'+String(Math.floor(t)).padStart(2,'0')
createIcons({icons:{CircleQuestionMark,Image,RotateCcw,Upload,SlidersHorizontal,Plus,Play,Maximize,Film,ChevronDown,Grid2x2,Volume2,Download,Zap,Box,Clapperboard,FileCode,X}})
let studio,levels,source=strawberry(),time=6.22,poster=true,playing=false,startTime,track,ctx,job
let raf,info={},sampleCache={},lastURL
try{studio=new Studio($('view'))}catch(e){console.warn(e);$('noGPU').hidden=false}
function config(){
  const width=+$('resolution').value
  return {width,height:width*16/9,
    seconds:+$('duration').value, fps:+selected('fps'),
    labels:$('labels').checked,caption:$('caption').value.trim(),background:selected('palette')||$('color').value,
    material:selected('material'),strength:$('strength').value/100,
    levels:levels.slice(0,1+Math.log2(+selected('grid')))}
}
function warn(msg=''){$('warn').hidden=!msg;$('warn').textContent=msg}
function progress(value,msg){
  $('percent').textContent=Math.round(value*100)+'%'
  $('status').textContent=msg;$('working').querySelector('progress').value=value
}
function syncEngine(){
  const isBlender=selected('engine')==='blender'
  const supported=isBlender?info.blender&&info.ffmpeg:studio&&window.VideoEncoder
  $('video').disabled=!supported
  $('note').textContent=isBlender?
    (!info.blender?(location.protocol==='file:'?'Для рендера в Blender откройте «Запустить.command» из папки проекта.':'Blender не найден. Можно скачать скрипт .py.') :
      !info.ffmpeg?'Для сборки MP4 установите FFmpeg.':'Рендер Cycles может занять несколько минут. Свет и материалы будут отличаться.'):
    (supported?'Быстрый экспорт как в предпросмотре.':'Для экспорта откройте страницу в Chrome с аппаратным ускорением.')
  $('project').querySelector('span').textContent=info.blender?'Скачать сцену .blend':'Скачать скрипт .py'
}
function bar(input){
  input.style.setProperty('--val',((input.value-input.min)/(input.max-input.min))*100+'%')
}
function tick(t){
  time=t;$('seek').value=t;bar($('seek'))
  $('clock').innerHTML=elapsed(t)+' <em>/ '+elapsed(+$('duration').value)+'</em>'
}
function draw(){
  if(!job)studio?.draw(config(),time)
  tick(time)
}
function sound(c){
  if(!$('sound').checked)return null
  const key=c.seconds+'-'+c.levels.length
  if(sampleCache.key!==key)sampleCache={key,data:window.pressAudio(c.seconds,c.levels.length)}
  return sampleCache.data
}
function pause(){
  playing=false
  cancelAnimationFrame(raf)
  if(track){track.stop();track=null}
  $('play').replaceChildren(createElement(Play))
  $('play').setAttribute('aria-label','Воспроизвести')
}
function loop(){
  if(!playing)return
  const t=track?ctx.currentTime-startTime:performance.now()/1000-startTime
  time=Math.min(t,+$('duration').value)
  draw()
  if(time>=+$('duration').value){pause();return}
  raf=requestAnimationFrame(loop)
}
function play(){
  if(job||!studio)return
  if(playing){pause();return}
  const c=config()
  if(time>=c.seconds-.01||poster)time=0
  poster=false
  const pcm=sound(c)
  if(pcm){
    ctx??=new AudioContext()
    ctx.resume()
    const buffer=ctx.createBuffer(1,pcm.length,44100)
    buffer.copyToChannel(pcm,0)
    track=ctx.createBufferSource();track.buffer=buffer;track.connect(ctx.destination)
    startTime=ctx.currentTime-time;track.start(0,time)
  }else startTime=performance.now()/1000-time
  playing=true
  $('play').replaceChildren(createElement(Pause))
  $('play').setAttribute('aria-label','Пауза')
  loop()
}
function resetResult(){
  $('result').hidden=true
  if(lastURL){URL.revokeObjectURL(lastURL);lastURL=null}
  warn()
}
function adjust(what){
  if(job)return
  resetResult()
  if(what==='engine'){syncEngine();return}
  const c=config(),period=(c.seconds-2)/c.levels.length
  const wasPlaying=playing
  pause()
  $('seconds').textContent=c.seconds+' с';$('power').textContent=$('strength').value+'%'
  bar($('strength'));bar($('duration'))
  if(poster)time=period*(Math.min(3,c.levels.length-1)+.115)
  else if(what==='duration')time=time/+ $('seek').max*c.seconds
  $('seek').max=c.seconds
  draw()
  if(wasPlaying)play()
}
function loadPixels(){
  const data=pixels(source,$('crop').checked)
  $('thumb').getContext('2d').drawImage(data.canvas,0,0,128,128)
  levels=data.levels;pause();poster=true;adjust('source')
}
let loading=false
async function openFile(file){
  if(!file||job||loading)return
  loading=true
  try{
    if(file.size>64*1024*1024)throw Error('Максимальный размер PNG — 64 МБ.')
    const head=new DataView(await file.slice(0,24).arrayBuffer())
    if(head.byteLength<24||head.getUint32(0)!==0x89504e47||head.getUint32(4)!==0x0d0a1a0a)throw Error('Выберите файл PNG.')
    if(head.getUint32(16)*head.getUint32(20)>64e6)throw Error('Уменьшите PNG до 64 мегапикселей.')
    const bitmap=await createImageBitmap(file)
    source.close?.();source=bitmap
    $('filename').textContent=file.name
    $('dimensions').textContent=source.width+' × '+source.height+' px'
    $('restore').hidden=false
    $('crop').checked=false;$('crop').parentElement.hidden=source.width===source.height
    loadPixels()
  }catch(e){warn(e.name==='Error'?e.message:'Не удалось открыть PNG. Попробуйте другую картинку.')}
  finally{loading=false;$('file').value=''}
}
$('choose').onclick=()=>$('file').click()
$('file').onchange=e=>openFile(e.target.files[0])
$('restore').onclick=()=>{
  source.close?.();source=strawberry()
  $('filename').textContent='Клубника.png';$('dimensions').textContent='512 × 512 px'
  $('restore').hidden=$('crop').parentElement.hidden=true
  loadPixels()
}
$('crop').onchange=loadPixels
window.ondragover=e=>{e.preventDefault();if(!job)$('drag').hidden=false}
window.ondragleave=e=>{if(!e.relatedTarget)$('drag').hidden=true}
window.ondrop=e=>{e.preventDefault();$('drag').hidden=true;openFile(e.dataTransfer.files[0])}
for(const button of all('button[data-v]')){
  button.onclick=()=>{
    if(job)return
    const parent=button.parentElement
    for(const child of parent.children)child.setAttribute('aria-pressed',String(child===button))
    adjust(parent.id)
  }
}
$('color').oninput=()=>{
  for(const item of $('palette').children)item.setAttribute('aria-pressed',String(item===$('custom')))
  $('custom').style.setProperty('--sw',$('color').value)
  adjust('color')
}
for(const id of ['duration','strength','labels','sound','resolution','caption'])$(id).oninput=()=>adjust(id)
$('play').onclick=$('view').onclick=play
$('seek').oninput=()=>{pause();poster=false;time=+$('seek').value;draw()}
$('expand').onclick=()=>document.fullscreenElement?document.exitFullscreen():$('player').requestFullscreen()
$('help').onclick=()=>$('guide').showModal()
$('guide').querySelector('button').onclick=()=>$('guide').close()
window.onkeydown=e=>{
  if(e.code==='Space'&&!$('guide').open&&!e.target.matches('select,input[type=text]')&&!e.repeat){
    if(e.target.matches('button:focus-visible')&&e.target.id!=='play')return
    e.preventDefault();play()
  }
}
function busy(value){
  for(const el of all('.left input,.left button,#options input,#options select,#fps button,#engine button,#play,#seek'))el.disabled=value
  $('working').hidden=!value;$('actions').hidden=value
}
async function run(render){
  if(job||loading)return
  pause();resetResult()
  const c=config(),useBlender=render?selected('engine')==='blender':info.blender
  job={cancelled:false}
  busy(true);progress(0,'Подготовка…')
  const before=time
  try{
    await new Promise(r=>setTimeout(r,25))
    const pcm=sound(c)
    if((!render||useBlender)&&c.caption){
      const ctx=captionCanvas(c.caption).getContext('2d')
      const pixels=ctx.getImageData(0,0,960,112).data
      let raw=''
      for(let i=3;i<pixels.length;i+=4)raw+=String.fromCharCode(pixels[i])
      c.captionMask=btoa(raw)
    }
    if(!render||useBlender)delete c.caption
    const result=useBlender?await blender(c,render,pcm,progress,job):
      render?await encode(studio,c,pcm,(p,msg)=>{progress(p,msg);tick(c.seconds*p)},job):python(c,pcm)
    if(job.cancelled)return
    const ext=render?'mp4':useBlender?'blend':'py'
    const a=$('save')
    a.href=typeof result==='string'?result:(lastURL=URL.createObjectURL(result))
    a.download='Pixel Press - '+$('filename').textContent.replace(/\.png$/i,'')+'.'+ext
    a.textContent='Готово · Скачать .'+ext+' ещё раз'
    $('result').hidden=false;a.click()
  }catch(e){console.error(e);warn(e.message==='Failed to fetch'?'Сервер недоступен. Откройте «Запустить.command» заново.':e.message)}
  finally{job=null;busy(false);time=before;draw()}
}
$('cancel').onclick=()=>{if(job){job.cancelled=true;$('status').textContent='Остановка…'}}
$('video').onclick=()=>run(true)
$('project').onclick=()=>run(false)
loadPixels()
syncEngine()
document.fonts.ready.then(draw)
if(location.protocol==='http:')api('info').then(i=>{info=i;syncEngine()}).catch(()=>{})
