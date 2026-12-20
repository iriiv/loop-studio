import {createIcons,createElement, CircleQuestionMark,Copy,FileText,Image, RotateCcw,Upload, SlidersHorizontal,Plus, Play, Pause, Maximize, Film, ChevronDown, Grid2x2, Volume2, Download, Clapperboard,X} from 'lucide'
import {Studio} from './studio'
import {pressAudio,pinAudio,marbleAudio,orbitAudio,sandAudio} from '../audio'
import {OrbitStudio,makeOrbitPlan,orbitSpeed} from './orbits'
import {Orbit,Shuffle,Layers} from 'lucide'
import {strawberry,pixels} from './pixels'
import {encode} from './export'
import {decodeImage} from './images'

const $=id=>document.getElementById(id)
const all=q=>[...document.querySelectorAll(q)]
const selected=id=>document.querySelector('#'+id+' [aria-pressed=true]')?.dataset.v
const elapsed=t=>'0:'+String(Math.floor(t)).padStart(2,'0')
const modes={
  press:{audio:pressAudio,label:'Сила сжатия',stage:3,phase:.115},
  pins:{audio:pinAudio,label:'Высота рельефа',stage:2,phase:.54,pattern:'pattern'},
  marbles:{audio:marbleAudio,label:'Высота отскока',stage:3,phase:.5,pattern:'marblePattern'},
  orbits:{label:'Скорость колец',pattern:'orbitDirection',noImage:true},
  sand:{audio:sandAudio,label:'Плотность скрутки',stage:0,phase:.535,pattern:'blade',noImage:true}
}
const acceptsImage=()=>!modes[selected('mode')].noImage
createIcons({icons:{CircleQuestionMark,Copy,FileText,Image,RotateCcw,Upload,SlidersHorizontal,Plus,Play,Maximize,Film,ChevronDown,Grid2x2,Volume2,Download,Clapperboard,X,Orbit,Shuffle,Layers}})
let studio,levels,source=strawberry(),time=6.22,poster=true,playing=false,startTime,track,ctx,job
let raf,sampleCache={},lastURL,previousSize
const orbitStudio=new OrbitStudio($('view'))
const renderer=c=>c.mode==='orbits'?orbitStudio:studio
let orbitSeed=4832,orbitCache={}
try{studio=new Studio($('view'))}catch(e){console.warn(e);$('noGPU').hidden=false}
function config(){
  const width=+$('resolution').value
  const mode=selected('mode'),control=modes[mode].pattern
  const pattern=control&&selected(control)
  const seconds=+$('duration').value,strength=$('strength').value/100
  const base={mode,pattern,width,height:width*16/9,seconds,strength,fps:+selected('fps'),
    labels:$('labels').checked,caption:$('caption').value.trim(),ending:$('ending').value.trim()}
  if(mode==='sand')return {...base,strokes:+selected('slices'),theme:selected('sandTheme')}
  if(mode==='orbits'){
    const strokes=+selected('rings')
    const args=[seconds,strokes,strength,pattern,orbitSeed]
    const key=args.join('-')
    if(orbitCache.key!==key)orbitCache={key,plan:makeOrbitPlan(...args)}
    return {...base,strokes,theme:selected('orbitTheme'),seed:orbitSeed,plan:orbitCache.plan}
  }
  const strokes=Math.log2(+selected('grid'))
  return {...base,source,crop:$('crop').checked,background:selected('palette')||$('color').value,
    material:selected('material'),strokes,levels:levels.slice(0,strokes+1)}
}
function warn(msg=''){$('warn').hidden=!msg;$('warn').textContent=msg}
function progress(value,msg){
  $('percent').textContent=Math.round(value*100)+'%'
  $('status').textContent=msg;$('working').querySelector('progress').value=value
}
function summary(c){
  $('format').textContent=c.width+' × '+c.height+' · '+c.fps+' fps'
  $('length').textContent=c.seconds+' с'
  $('noGPU').hidden=!!renderer(c)
  $('video').disabled=!renderer(c)||!window.VideoEncoder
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
  if(!job){
    const c=config()
    renderer(c)?.draw(c,time)
  }
  tick(time)
}
function sound(c){
  if(!$('sound').checked)return null
  const key=[c.mode,c.seconds,c.strokes,c.strength,c.pattern,c.seed].join('-')
  if(sampleCache.key!==key){
    const data=c.mode==='orbits'?orbitAudio(c.seconds,c.plan.events,44100):
      modes[c.mode].audio(c.seconds,c.strokes,44100,c.strength,c.pattern)
    sampleCache={key,data}
  }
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
  if(job)return
  if(!$('movie').hidden){
    if($('movie').paused)$('movie').play().catch(()=>warn('Не удалось воспроизвести видео.'))
    else $('movie').pause()
    return
  }
  if(playing){pause();return}
  const c=config()
  if(!renderer(c))return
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

#LoopStudio #GuessThePicture #PixelArt #OddlySatisfying #ASMR`,
  pins:`Watch the pins pop up 👀 How many waves did it take you to see the picture?

Drop your wave number below. No spoilers 🤫

#PinArt #GuessThePicture #OddlySatisfying #3DAnimation #ASMR`,
  marbles:`One marble, then four, then sixteen… 👀

When did you spot the picture? Drop a timestamp 🤫

#MarbleArt #GuessThePicture #OddlySatisfying #ASMR`,
  orbits:`How many bounces before the ball breaks free? 👀

Turn up the sound for the last ring 🎧

#OddlySatisfying #BouncingBall #Neon #PerfectLoop #ASMR`,
  sand:`Headphones on 🎧 Which layer sounds the best?

#KineticSand #SandCutting #OddlySatisfying #ASMR`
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
const strengths={press:75,pins:75,marbles:75,orbits:50,sand:65}
const captions={image:[$('caption').value,$('ending').value],orbits:['Can it escape?','Free at last!'],sand:['','']}
let captionGroup='image'
function adjust(what){
  if(job)return
  warn()
  if(what==='mode'){
    showPost()
    const name=selected('mode'),orbits=name==='orbits',sand=name==='sand'
    $('strength').value=strengths[name]
    captions[captionGroup]=[$('caption').value,$('ending').value]
    captionGroup=acceptsImage()?'image':name
    ;[$('caption').value,$('ending').value]=captions[captionGroup]
    for(const id of ['source','gridField','materialField','paletteField'])$(id).hidden=!acceptsImage()
    for(const id of ['orbitSource','ringField','orbitMovement'])$(id).hidden=!orbits
    for(const id of ['sandSource','sliceField','bladeField'])$(id).hidden=!sand
    $('labelTitle').textContent=sand?'Счётчик срезов':orbits?'Счётчик колец':'Размер сетки в кадре'
    if(!playing)poster=true
  }
  if(what==='strength')strengths[selected('mode')]=+$('strength').value
  if(!$('movie').hidden)preview(false)
  const c=config(),period=(c.mode==='sand'?c.seconds:c.seconds-2)/c.strokes
  summary(c)
  const mode=modes[c.mode]
  $('strengthTitle').textContent=mode.label
  $('movement').hidden=c.mode!=='pins'
  $('marbleMovement').hidden=c.mode!=='marbles'
  const orbits=c.mode==='orbits'
  const stage=Math.min(mode.stage??0,c.strokes-1)
  const still=orbits?c.plan.rings[0].time+.085:period*(stage+mode.phase)
  const wasPlaying=playing&&what!=='strength'
  pause()
  $('seconds').textContent=c.seconds+' с'
  $('power').textContent=orbits?orbitSpeed(c.strength).toFixed(2).replace('.',',')+'×':$('strength').value+'%'
  bar($('strength'));bar($('duration'))
  if(what==='ending'||what==='caption'){
    if(what==='ending'&&time<c.seconds-2)time=c.seconds-.7
    if(what==='caption'&&time>=c.seconds-2)time=still
    poster=true
  }
  else if(orbits&&(what==='strength'||what==='shuffle'||what==='rings')){
    if(!wasPlaying){time=still;poster=true}
  }
  else if(what==='strength'){
    const level=poster?stage:Math.min(c.strokes-1,Math.floor(time/period))
    time=period*(level+(c.mode==='press'?.55:mode.phase))
    poster=true
  }
  else if((what===mode.pattern||what==='slices'||what==='sandTheme')&&!wasPlaying){poster=true;time=still}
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
  if(!file||job||loading||!acceptsImage())return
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
$('shuffle').onclick=()=>{
  orbitSeed=Math.floor(Math.random()*4294967296)
  adjust('shuffle')
}
$('file').onchange=e=>openFile(e.target.files[0])
$('restore').onclick=()=>{
  source.close?.();source=strawberry()
  $('filename').textContent='Клубника.png';$('dimensions').textContent='512 × 512 px'
  $('restore').hidden=$('crop').parentElement.hidden=true
  loadPixels()
}
$('crop').onchange=loadPixels
window.addEventListener('paste',e=>{
  if(!e.clipboardData||$('guide').open||job||loading||!acceptsImage())return
  const data=e.clipboardData
  const image=[...data.files].find(f=>f.type.startsWith('image/')||/\.(heic|heif|tiff?|png|jpe?g|gif|webp|bmp|avif|svg|ico)$/i.test(f.name))
    ||[...data.items].find(i=>i.kind==='file'&&i.type.startsWith('image/'))?.getAsFile()
  if(!image)return
  e.preventDefault()
  openFile(image)
})
window.ondragover=e=>{e.preventDefault();if(!job&&acceptsImage())$('drag').hidden=false}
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
    const result=await encode(renderer(c),c,sound(c),(p,msg)=>{progress(p,msg);tick(c.seconds*p)},job)
    if(job.cancelled)return
    const url=URL.createObjectURL(result)
    const old=lastURL
    $('movie').src=url
    $('save').href=url
    const modeName=$('mode').querySelector('[aria-pressed=true]').textContent.trim()
    const suffix=modes[c.mode].noImage?'':' - '+$('filename').textContent.replace(/\.[^.]+$/,'')
    $('save').download='Loop Studio - '+modeName+suffix+'.mp4'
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
