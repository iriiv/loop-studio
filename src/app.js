import {createIcons,createElement, CircleQuestionMark,Copy,FileText,Image, RotateCcw,Upload, SlidersHorizontal,Plus, Play, Pause, Maximize, Film, ChevronDown, Grid2x2, Volume2, Download, Clapperboard,X} from 'lucide'
import {Studio} from './studio'
import {pressAudio,pinAudio,marbleAudio,orbitAudio,sandAudio} from '../audio'
import {OrbitStudio,makeOrbitPlan,orbitSpeed} from './orbits'
import {Orbit,Shuffle,Layers,AudioLines,Music,FolderOpen,Keyboard,Gamepad2,SkipBack,Undo2,Trash2} from 'lucide'
import {initRecorder,chartFrame,chartPaused,isRecording,deselectHit} from './hand-recorder'
import {HandStudio} from './hand-renderer'
import {initRhythm,rhythmConfig,rhythmAudio,syncRhythm,rhythmMax,importTrack,isReadingTrack,durationLabel,clockTime} from './rhythm'
import {copyPlane} from './fades'
import {strawberry,pixels} from './pixels'
import {encode} from './export'
import {decodeImage} from './images'

const $=id=>document.getElementById(id)
const all=q=>[...document.querySelectorAll(q)]
const selected=id=>document.querySelector('#'+id+' [aria-pressed=true]')?.dataset.v
const elapsed=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')
const modes={
  rhythm:{label:'Скорость движения',pattern:'difficulty',noImage:true},
  press:{audio:pressAudio,label:'Сила сжатия',stage:3,phase:.115},
  pins:{audio:pinAudio,label:'Высота рельефа',stage:2,phase:.54,pattern:'pattern'},
  marbles:{audio:marbleAudio,label:'Высота отскока',stage:3,phase:.5,pattern:'marblePattern'},
  orbits:{label:'Скорость колец',pattern:'orbitDirection',noImage:true},
  sand:{audio:sandAudio,label:'Плотность скрутки',stage:0,phase:.535,pattern:'blade',noImage:true}
}
const acceptsImage=()=>!modes[selected('mode')].noImage
createIcons({icons:{CircleQuestionMark,Copy,FileText,Image,RotateCcw,Upload,SlidersHorizontal,Plus,Play,Maximize,Film,ChevronDown,Grid2x2,Volume2,Download,Clapperboard,X,Orbit,Shuffle,Layers,AudioLines,Music,FolderOpen,Keyboard,Gamepad2,SkipBack,Undo2,Trash2}})
let studio,levels,source=strawberry(),time=6.22,poster=true,playing=false,startTime,track,ctx,job
let raf,sampleCache={},lastURL,previousSize
const orbitStudio=new OrbitStudio($('view'))
const hands=new HandStudio($('view'))
const renderer=c=>c.mode==='rhythm'?hands:c.mode==='orbits'?orbitStudio:studio
let orbitSeed=4832,orbitCache={}
try{studio=new Studio($('view'))}catch(e){console.warn(e);$('noGPU').hidden=false}
function config(){
  const width=+$('resolution').value
  const mode=selected('mode'),control=modes[mode].pattern
  const pattern=control&&selected(control)
  const seconds=+$('duration').value,strength=$('strength').value/100
  const base={mode,pattern,width,height:width*16/9,seconds,strength,fps:+selected('fps'),
    labels:$('labels').checked,caption:$('caption').value.trim(),ending:$('ending').value.trim()}
  if(mode==='rhythm')return rhythmConfig(base)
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
const emptyChart=c=>c.mode==='rhythm'&&!c.ambient&&!c.cues.length
function summary(c){
  $('format').textContent=c.width+' × '+c.height+' · '+c.fps+' fps'
  $('length').textContent=durationLabel(c.seconds)
  $('noGPU').hidden=!!renderer(c)
  const empty=emptyChart(c)
  $('video').disabled=empty||!renderer(c)||!window.VideoEncoder||(c.mode==='rhythm'&&isReadingTrack())
  $('note').textContent=c.mode==='rhythm'&&isReadingTrack()?'Анализ трека…':empty?'Добавьте удары в этот фрагмент или включите «Авто».':$('video').disabled?'Откройте страницу в Chrome с аппаратным ускорением.':
    c.mode==='rhythm'&&$('movie').hidden&&(!rhythmAudio()||$('muteExport').checked)?'MP4 без звука. Музыку можно добавить в TikTok или Shorts.':
    !lastURL?'После генерации можно посмотреть ролик и решить, стоит ли его скачивать.':
    $('movie').hidden?'Предыдущий ролик сохранится до следующей успешной генерации.':
    'MP4 готов · '+previousSize+' МБ'
}
function preview(showMovie){
  pause()
  $('movie').pause()
  $('movie').hidden=$('ready').hidden=!showMovie
  $('view').hidden=$('transport').hidden=showMovie
  $('chartPanel').hidden=showMovie||selected('mode')!=='rhythm'
  $('watch').hidden=showMovie
  $('save').querySelector('span').textContent=showMovie?'Скачать MP4':'Скачать прошлый MP4'
  summary(config())
  if(!showMovie)draw()
}
function bar(input){
  input.style.setProperty('--val',(input.max===input.min?100:((input.value-input.min)/(input.max-input.min))*100)+'%')
}
function tick(t){
  time=t;$('seek').value=t;bar($('seek'))
  const total=+$('duration').value
  $('clock').innerHTML=(t>=total?clockTime(total):elapsed(t))+' <em>/ '+clockTime(total)+'</em>'
}
function draw(){
  if(!job){
    const c=config()
    renderer(c)?.draw(c,time)
    chartFrame(c,time)
  }
  tick(time)
}
function sound(c,exporting=false){
  if(c.mode==='rhythm'){
    if(exporting?$('muteExport').checked:!$('sound').checked)return null
    return rhythmAudio()
  }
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
  $('player').classList.remove('playing')
  cancelAnimationFrame(raf)
  if(track){track.stop();track=null}
  $('play').replaceChildren(createElement(Play))
  $('play').setAttribute('aria-label','Воспроизвести')
  chartPaused()
}
function hitTime(e){
  // Map the physical press to the audio being heard, independent of the
  // previous animation frame and of keyboard event dispatch latency.
  const at=e.timeStamp>0&&e.timeStamp<performance.now()+100?e.timeStamp:performance.now()
  if(!track)return Math.max(0,at/1000-startTime)
  const stamp=ctx.getOutputTimestamp?.()
  const sample=stamp?.performanceTime>0?stamp.contextTime+(at-stamp.performanceTime)/1000:
    ctx.currentTime-(ctx.outputLatency||0)-(performance.now()-at)/1000
  return Math.max(0,Math.min(sample,ctx.currentTime)-startTime)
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
    const channels=Array.isArray(pcm)?pcm:[pcm]
    const buffer=ctx.createBuffer(channels.length,channels[0].length,44100)
    channels.forEach((v,i)=>copyPlane(buffer.getChannelData(i),v,0,44100,c))
    track=ctx.createBufferSource();track.buffer=buffer;track.connect(ctx.destination)
    startTime=ctx.currentTime-time;track.start(0,time)
  }else startTime=performance.now()/1000-time
  playing=true
  $('player').classList.add('playing')
  $('play').replaceChildren(createElement(Pause))
  $('play').setAttribute('aria-label','Пауза')
  loop()
}
const posts={
  rhythm:`Pink = left hand 💗 Blue = right hand 💙 Gold = both 🙌
Tap along on your desk. How far can you go without missing a beat?

#HandRhythm #RhythmChallenge #TapToTheBeat #HandCoordination #LoopStudio`,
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
const strengths={rhythm:60,press:75,pins:75,marbles:75,orbits:50,sand:65}
const captions={rhythm:['Tap along!',location.hash==='#newyear'?'Happy New Year!':'Did you keep up?'],image:[$('caption').value,$('ending').value],orbits:['Can it escape?','Free at last!'],sand:['','']}
let captionGroup='image'
const durations={rhythm:['#1812','#blocks'].includes(location.hash)?16:20,other:14}
let durationGroup='other'
const audioPreferences={rhythm:true,other:true}
function adjust(what){
  if(job)return
  warn()
  if(what==='mode'){
    showPost()
    const name=selected('mode'),orbits=name==='orbits',sand=name==='sand'
    const rhythm=name==='rhythm'
    document.body.classList.toggle('rhythm',rhythm)
    durations[durationGroup]=+$('duration').value
    audioPreferences[durationGroup]=$('sound').checked
    durationGroup=rhythm?'rhythm':'other'
    ;(rhythm?$('fragment'):$('strength').parentElement).before($('durationField'))
    $('duration').step=rhythm&&rhythmAudio()?'any':1
    $('duration').max=rhythm?rhythmMax():24
    $('duration').value=durations[durationGroup]
    $('sound').disabled=false
    $('sound').checked=audioPreferences[durationGroup]
    $('soundLabel').textContent='Звуковые эффекты'
    for(const id of ['rhythmSource','rhythmControls','artField','chartPanel'])$(id).hidden=!rhythm
    $('muteExportField').hidden=true
    $('drag').textContent=rhythm?'Отпустите аудиофайл здесь':'Отпустите изображение здесь'
    $('strength').value=strengths[name]
    captions[captionGroup]=[$('caption').value,$('ending').value]
    captionGroup=acceptsImage()?'image':name
    ;[$('caption').value,$('ending').value]=captions[captionGroup]
    for(const id of ['source','gridField','materialField','paletteField'])$(id).hidden=!acceptsImage()
    for(const id of ['orbitSource','ringField','orbitMovement'])$(id).hidden=!orbits
    for(const id of ['sandSource','sliceField','bladeField'])$(id).hidden=!sand
    $('labelTitle').textContent=rhythm?'Счётчик ударов':sand?'Счётчик срезов':orbits?'Счётчик колец':'Размер сетки в кадре'
    pause();poster=true
  }
  if(['song','mode','duration','sync','tempo'].includes(what))deselectHit()
  syncRhythm(what)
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
  const rhythm=c.mode==='rhythm'
  const still=rhythm?Math.max(.55,(c.cues[Math.min(3,c.cues.length-1)]?.time||2)-.10):orbits?c.plan.rings[0].time+.085:period*(stage+mode.phase)
  if(rhythm&&['tempo','sync','world','cues','difficulty','songName','wallpaper','strength'].includes(what)&&playing){
    $('power').textContent=$('strength').value+'%'
    bar($('strength'))
    return
  }
  const wasPlaying=playing&&what!=='strength'
  pause()
  $('seconds').textContent=durationLabel(c.seconds)
  $('power').textContent=orbits?orbitSpeed(c.strength).toFixed(2).replace('.',',')+'×':$('strength').value+'%'
  bar($('strength'));bar($('duration'))
  if(rhythm){
    if(what==='song'||what==='mode'){
      time=still;poster=true
    }else if(what==='ending'){
      time=c.seconds-1.5;poster=true
    }else if(poster||time>=c.seconds||what==='caption'){
      time=still
    }
  }
  else if(what==='ending'||what==='caption'){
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
window.ondragover=e=>{e.preventDefault();if(!job&&(acceptsImage()||selected('mode')==='rhythm'))$('drag').hidden=false}
window.ondragleave=e=>{if(!e.relatedTarget)$('drag').hidden=true}
window.ondrop=e=>{
  e.preventDefault();$('drag').hidden=true
  if(selected('mode')==='rhythm')importTrack(e.dataTransfer.files[0])
  else openFile(e.dataTransfer.files[0])
}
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
for(const id of ['strength','labels','sound','resolution','caption','ending'])$(id).oninput=()=>adjust(id)
$('duration').oninput=()=>{
  if(selected('mode')!=='rhythm'||!rhythmAudio())return adjust('duration')
  // Defer analysis until the drag ends, keeping the slider responsive.
  const el=$('duration')
  if(+el.value<+el.max)el.value=Math.round(+el.value*100)/100
  bar(el)
  $('seconds').textContent=durationLabel(+el.value)
}
$('duration').onchange=()=>{
  if(selected('mode')==='rhythm'&&rhythmAudio())adjust('duration')
}
$('play').onclick=$('view').onclick=()=>isRecording()?pause():play()
$('seek').oninput=()=>{pause();deselectHit();poster=false;time=+$('seek').value;draw()}
$('expand').onclick=()=>document.fullscreenElement?document.exitFullscreen():$('player').requestFullscreen()
$('help').onclick=()=>$('guide').showModal()
$('guide').querySelector('button').onclick=()=>$('guide').close()
window.onkeydown=e=>{
  if(e.code==='Space'&&!$('guide').open&&!$('gameDialog').open&&!e.target.matches('select,input[type=text],input[type=number],textarea,video')&&!e.repeat){
    if(e.target.matches('button:focus-visible')&&e.target.id!=='play')return
    e.preventDefault();play()
  }
}
function busy(value){
  $('chartPanel').inert=value
  $('blockLayer').inert=value
  for(const el of all('#mode button,.left input,.left button,.left select,#artField button,#artField input,#muteExport,#options input,#options select,#fps button,#play,#seek'))el.disabled=value
  if(!value&&selected('mode')==='rhythm')syncRhythm('busy')
  $('working').hidden=!value
  $('actions').hidden=value
  $('result').hidden=value||!lastURL
}
async function run(){
  if(job||loading||isRecording()||(selected('mode')==='rhythm'&&(isReadingTrack()||emptyChart(config()))))return
  const wasPreviewing=!$('movie').hidden
  preview(false)
  warn()
  const c=config(),before=time
  job={cancelled:false}
  busy(true);progress(0,'Подготовка…')
  let completed=false
  try{
    await document.fonts.ready
    if(c.style==='retreat')await c.art.decode()
    await new Promise(r=>setTimeout(r,25))
    const result=await encode(renderer(c),c,sound(c,true),(p,msg)=>{progress(p,msg);tick(c.seconds*p)},job)
    if(job.cancelled)return
    const url=URL.createObjectURL(result)
    const old=lastURL
    $('movie').src=url
    $('save').href=url
    const modeName=$('mode').querySelector('[aria-pressed=true]').textContent.trim()
    const suffix=c.mode==='rhythm'?' - '+c.title.replace(/[\\/:*?"<>|]/g,'-'):modes[c.mode].noImage?'':' - '+$('filename').textContent.replace(/\.[^.]+$/,'')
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
initRhythm({config,change:adjust,locked:()=>!!job||isRecording()||$('gameDialog').open,stop:()=>{pause();$('movie').pause()},time:()=>time,playing:()=>playing})
initRecorder({
  config,summary,locked:()=>!!job||isReadingTrack(),time:()=>time,moment:hitTime,
  position:()=>poster||time>=+$('duration').value-.01?0:time,
  playing:()=>playing,stop:pause,play,redraw:draw,
  unlockAudio:()=>{ctx??=new AudioContext();ctx.resume()},
  seek:t=>{poster=false;time=Math.max(0,Math.min(t,+$('duration').value));draw()}
})
$('muteExport').onchange=()=>adjust('muteExport')
loadPixels()
if(['#rhythm','#newyear','#1812','#blocks'].includes(location.hash))document.querySelector('#mode [data-v="rhythm"]').click()
$('forestStill').decode().then(()=>{if(config().style==='retreat')draw()}).catch(()=>warn('Не удалось открыть фон «1812 · Серый лес».'))
document.fonts.ready.then(draw)
