import {createIcons,createElement, CircleQuestionMark,Copy,FileText,Image, RotateCcw,Upload, SlidersHorizontal,Plus, Play, Pause, Maximize, Film, ChevronDown, Grid2x2, Volume2, Download, Clapperboard,X} from 'lucide'
import {Studio} from './studio'
import {strawberry,pixels} from './pixels'
import {encode} from './export'
import {decodeImage} from './images'

const $=id=>document.getElementById(id)
const all=q=>[...document.querySelectorAll(q)]
const selected=id=>document.querySelector('#'+id+' [aria-pressed=true]')?.dataset.v
const elapsed=t=>'0:'+String(Math.floor(t)).padStart(2,'0')
createIcons({icons:{CircleQuestionMark,Copy,FileText,Image,RotateCcw,Upload,SlidersHorizontal,Plus,Play,Maximize,Film,ChevronDown,Grid2x2,Volume2,Download,Clapperboard,X}})
let studio,levels,source=strawberry(),time=6.22,poster=true,playing=false,startTime,track,ctx,job
let raf,sampleCache={},lastURL,previousSize
try{studio=new Studio($('view'))}catch(e){console.warn(e);$('noGPU').hidden=false}
function config(){
  const width=+$('resolution').value
  const strokes=Math.log2(+selected('grid'))
  return {mode:selected('mode'),pattern:selected('pattern'),width,height:width*16/9,source,crop:$('crop').checked,
    seconds:+$('duration').value, fps:+selected('fps'),
    labels:$('labels').checked,caption:$('caption').value.trim(),ending:$('ending').value.trim(),background:selected('palette')||$('color').value,
    material:selected('material'),strength:$('strength').value/100,
    strokes,levels:levels.slice(0,strokes+1)}
}
function warn(msg=''){$('warn').hidden=!msg;$('warn').textContent=msg}
function progress(value,msg){
  $('percent').textContent=Math.round(value*100)+'%'
  $('status').textContent=msg;$('working').querySelector('progress').value=value
}
function summary(c){
  $('format').textContent=c.width+' × '+c.height+' · '+c.fps+' fps'
  $('length').textContent=c.seconds+' с'
  $('video').disabled=!studio||!window.VideoEncoder
  $('note').textContent=$('video').disabled?'Откройте страницу в Chrome с аппаратным ускорением.':
    !lastURL?'После генерации можно посмотреть ролик и решить, стоит ли его скачивать.':
    $('movie').hidden?'Предыдущий ролик сохранится до следующей успешной генерации.':
    'MP4 готов · '+previousSize+' МБ'
}
function preview(showMovie){
  pause()
  $('movie').pause()
  $('movie').hidden=$('ready').hidden=!showMovie
  $('view').hidden=$('transport').hidden=showMovie
  $('watch').hidden=showMovie
  $('save').querySelector('span').textContent=showMovie?'Скачать MP4':'Скачать прошлый MP4'
  summary(config())
  if(!showMovie)draw()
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
  const generate=c.mode==='pins'?window.pinAudio:window.pressAudio
  const key=[c.mode,c.seconds,c.strokes,c.strength].join('-')
  if(sampleCache.key!==key)sampleCache={key,data:generate(c.seconds,c.strokes,44100,c.strength)}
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
  if(!$('movie').hidden){
    if($('movie').paused)$('movie').play().catch(()=>warn('Не удалось воспроизвести видео.'))
    else $('movie').pause()
    return
  }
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
const posts={
  press:`Can you guess the picture before the last press? 👀

Which grid size gave it away? Comment the size, not the answer 🤫

#PixelPress #GuessThePicture #PixelArt #OddlySatisfying #ASMR`,
  pins:`Watch the pins pop up 👀 How many waves did it take you to see the picture?

Drop your wave number below. No spoilers 🤫

#PinArt #GuessThePicture #OddlySatisfying #3DAnimation #ASMR`
}
let copyTimer
function copyLabel(message='Скопировать'){
  clearTimeout(copyTimer)
  $('copyPost').querySelector('span').textContent=message
  if(message!=='Скопировать')copyTimer=setTimeout(()=>copyLabel(),2600)
}
function showPost(){
  $('post').value=posts[selected('mode')]
  $('copyPost').disabled=!$('post').value.trim()
  copyLabel()
}
$('post').oninput=()=>{
  posts[selected('mode')]=$('post').value
  $('copyPost').disabled=!$('post').value.trim()
  copyLabel()
}
$('copyPost').onclick=async()=>{
  const field=$('post'),text=field.value
  try{
    await navigator.clipboard.writeText(text)
  }catch{
    if(text!==field.value)return
    field.focus()
    field.select()
    try{
      if(!document.execCommand('copy'))throw Error()
    }catch{
      copyLabel('Нажмите Ctrl+C или ⌘C')
      return
    }
  }
  if(text===field.value)copyLabel('Скопировано ✓')
}
showPost()

// Each animation remembers its own slider value when comparing modes.
const strengths={press:75,pins:75}
function adjust(what){
  if(job)return
  warn()
  if(what==='mode'){
    showPost()
    $('strength').value=strengths[selected('mode')]
    if(!playing)poster=true
  }
  if(what==='strength')strengths[selected('mode')]=+$('strength').value
  if(!$('movie').hidden)preview(false)
  const c=config(),period=(c.seconds-2)/c.strokes
  summary(c)
  const pins=c.mode==='pins'
  $('strengthTitle').textContent=pins?'Высота рельефа':'Сила сжатия'
  $('movement').hidden=!pins
  const still=period*(pins?Math.min(2,c.strokes-1)+.54:Math.min(3,c.strokes-1)+.115)
  const wasPlaying=playing&&what!=='strength'
  pause()
  $('seconds').textContent=c.seconds+' с';$('power').textContent=$('strength').value+'%'
  bar($('strength'));bar($('duration'))
  if(what==='ending'||what==='caption'){
    if(what==='ending'&&time<c.seconds-2)time=c.seconds-.7
    if(what==='caption'&&time>=c.seconds-2)time=still
    poster=true
  }
  else if(what==='strength'){
    const level=poster?Math.min(pins?2:3,c.strokes-1):Math.min(c.strokes-1,Math.floor(time/period))
    time=period*(level+.55)
    poster=true
  }
  else if(what==='pattern'&&!wasPlaying){poster=true;time=still}
  else if(poster)time=still
  else if(what==='duration')time=time/+ $('seek').max*c.seconds
  $('seek').max=c.seconds
  draw()
  if(wasPlaying&&what!=='caption'&&what!=='ending')play()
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
  $('choose').disabled=true
  try{
    const bitmap=await decodeImage(file)
    source.close?.();source=bitmap
    $('filename').textContent=file.name
    $('dimensions').textContent=source.width+' × '+source.height+' px'
    $('restore').hidden=false
    $('crop').checked=false;$('crop').parentElement.hidden=source.width===source.height
    loadPixels()
  }catch(e){warn(e.message)}
  finally{loading=false;$('file').value='';$('choose').disabled=false}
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
window.addEventListener('paste',e=>{
  if(!e.clipboardData||$('guide').open||job||loading)return
  const data=e.clipboardData
  const image=[...data.files].find(f=>f.type.startsWith('image/')||/\.(heic|heif|tiff?|png|jpe?g|gif|webp|bmp|avif|svg|ico)$/i.test(f.name))
    ||[...data.items].find(i=>i.kind==='file'&&i.type.startsWith('image/'))?.getAsFile()
  if(!image)return
  e.preventDefault()
  openFile(image)
})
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
for(const id of ['duration','strength','labels','sound','resolution','caption','ending'])$(id).oninput=()=>adjust(id)
$('play').onclick=$('view').onclick=play
$('seek').oninput=()=>{pause();poster=false;time=+$('seek').value;draw()}
$('expand').onclick=()=>document.fullscreenElement?document.exitFullscreen():$('player').requestFullscreen()
$('help').onclick=()=>$('guide').showModal()
$('guide').querySelector('button').onclick=()=>$('guide').close()
window.onkeydown=e=>{
  if(e.code==='Space'&&!$('guide').open&&!e.target.matches('select,input[type=text],textarea,video')&&!e.repeat){
    if(e.target.matches('button:focus-visible')&&e.target.id!=='play')return
    e.preventDefault();play()
  }
}
function busy(value){
  for(const el of all('#mode button,.left input,.left button,#options input,#options select,#fps button,#play,#seek'))el.disabled=value
  $('working').hidden=!value
  $('actions').hidden=value
  $('result').hidden=value||!lastURL
}
async function run(){
  if(job||loading)return
  const wasPreviewing=!$('movie').hidden
  preview(false)
  warn()
  const c=config(),before=time
  job={cancelled:false}
  busy(true);progress(0,'Подготовка…')
  let completed=false
  try{
    await document.fonts.ready
    await new Promise(r=>setTimeout(r,25))
    const result=await encode(studio,c,sound(c),(p,msg)=>{progress(p,msg);tick(c.seconds*p)},job)
    if(job.cancelled)return
    const url=URL.createObjectURL(result)
    const old=lastURL
    $('movie').src=url
    $('save').href=url
    $('save').download=(c.mode==='pins'?'Pin Art - ':'Pixel Press - ')+$('filename').textContent.replace(/\.[^.]+$/,'')+'.mp4'
    previousSize=(result.size/1048576).toFixed(1).replace('.',',')
    lastURL=url
    if(old)URL.revokeObjectURL(old)
    completed=true
  }catch(e){console.error(e);warn(e.message)}
  finally{
    job=null;time=before
    tick(before)
    busy(false)
    preview(completed||wasPreviewing)
    if(completed&&matchMedia('(max-width:640px)').matches)$('player').scrollIntoView({block:'center'})
  }
}
$('cancel').onclick=()=>{if(job){job.cancelled=true;$('status').textContent='Остановка…'}}
$('video').onclick=run
$('watch').onclick=()=>preview(true)
$('edit').onclick=()=>preview(false)
$('movie').onerror=()=>warn('Браузер не воспроизвёл готовое видео. Попробуйте открыть MP4 в другом проигрывателе.')
loadPixels()
document.fonts.ready.then(draw)
