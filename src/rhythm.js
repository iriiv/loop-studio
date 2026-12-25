import {analyze,makeCues} from './beats'
import {decodeImage} from './images'
import {drawWorld} from './hand-world'
import {winterRoute,isWinter} from './winter'
import {blockRoute,blockName,isBlock,drawBlocks} from './blocks'
import {initBlocks,blockStatus,blockConfig} from './block-editor'
import {handMap,mapCues,mapWindow,bindMap} from './hand-map'

const $=id=>document.getElementById(id)
const rate=44100
const fileMask=/\.(aac|flac|m4a|mp3|mp4|oga|ogg|opus|wav|webm)$/i
const matchName=s=>s.normalize('NFKC').toLowerCase().replace(/[\s._-]+/g,' ').trim()
const titleOf=file=>file.name.replace(fileMask,'').replaceAll('_',' ')
export const clockTime=t=>{
  const ms=Math.round(t*1000)
  const fraction=String(ms%1000).padStart(3,'0').replace(/0+$/,'')
  return Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')+(fraction?','+fraction:'')
}
export const durationLabel=t=>t>=60?clockTime(t):String(Math.round(t*1000)/1000).replace('.',',')+' с'
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
const worlds={
  retreat:['1812 · Серый лес','a charcoal winter forest, abandoned wagon tracks and a pale silver sky'],
  candy:['Сладкие острова','glossy pastel candy archipelago, clouds, syrup waterfalls, floating confectionery and peach light'],
  neon:['Неоновый город','electric midnight city skyline with retro arcade neon signs without lettering and a synthwave sky'],
  forest:['Волшебный лес','a luminous emerald woodland with glowing mushrooms, fireflies and giant ferns'],
  snow:['Зимний город','a snowy evening village, cozy cabins, illuminated evergreens and a full moon'],
  bakery:['Пряничная деревня','a gingerbread village at sunset, piped icing on the roofs, peppermint swirls and festive candy canes'],
  aurora:['Ледяной дворец','a luminous crystal palace across a glacial lagoon, snow-covered mountains and emerald northern lights'],
  midnight:['Полночь на площади','a New Year town square at midnight, festive market stalls, a golden clock tower and sparkling fireworks'],
  holiday:['Новый год','a magical snowy winter town at New Year, golden lights, decorated trees, gingerbread cottages, a clock tower and sparkling fireworks']
}
const state={
  audio:null,library:[],fileName:'',start:0,clip:null,analysis:null,energy:[],wave:[],
  seed:42,manual:false,basePhase:0,bpm:120,art:null,request:0,loading:false
}
let schedule={},authored={},callbacks,tapTimes=[],touched=false,artURL
const active=()=>document.querySelector('#mode [aria-pressed=true]').dataset.v==='rhythm'
const offset=()=>state.basePhase+Number($('sync').value)/1000
const song=()=>$('songName').value.trim()
const seconds=()=>Number($('duration').value)
const maxStart=()=>Math.max(0,Math.floor(((state.audio?.duration||0)-seconds())*100+1e-7)/100)
function theme(){
  if($('world').value!=='auto')return $('world').value
  const title=song().toLowerCase()
  if(/christmas|x[ -]?mas|no[eë]l|new[ _-]?year|jingle|bells|рождеств|новогод|нов[а-яё]*[ _-]+год|[её]лочк|дед[ _-]?мороз|снегуроч/.test(title))return 'holiday'
  if(/winter|snow|снег|снеж|зим[а-яё]*/.test(title))return 'snow'
  if(/synth|phonk|techno|edm|rave|electric|neon|night|кибер|фонк/.test(title))return 'neon'
  if(/chill|lo.?fi|acoustic|rain|forest|wood|dream|лес|дожд/.test(title))return 'forest'
  return state.analysis?.style||'candy'
}
function seed(){
  let value=state.seed
  for(const ch of song())value=(Math.imul(value,31)+ch.codePointAt(0))>>>0
  return value
}
// Choose distinct strong attacks near section boundaries instead of changing
// the scene at an arbitrary video frame. The first section uses the chosen theme.
function sectionTimes(cues,seconds,playlist){
  // Both themed playlists group longer tracks into four-scene runs.
  const parts=playlist?(seconds<12?Math.floor(seconds/3):4*Math.max(1,Math.round(seconds/36))):Math.min(4,Math.floor(seconds/4))
  const changes=[]
  let first=0
  for(let i=1;i<parts;i++){
    const target=seconds*i/parts
    let score=-Infinity,best
    while(first<cues.length&&cues[first].time<target-1.2)first++
    for(let k=first;k<cues.length&&cues[k].time<=target+1.2;k++){
      const cue=cues[k]
      const dt=Math.abs(cue.time-target)
      const weight=cue.power-.42*dt+(cue.hand==='B'?.18:0)
      if(weight>score){best=cue.time;score=weight}
    }
    if(best!=null)changes.push(best)
  }
  return changes
}
export function rhythmConfig(base){
  const fadeIn=clamp(+$('fadeIn').value,0,3),fadeOut=clamp(+$('fadeOut').value,0,3)
  const choice=theme(),style=choice==='holiday'?winterRoute[0]:choice==='blocks'?blockRoute[0]:choice
  const retreat=style==='retreat',blocks=isBlock(style)
  const winter=isWinter(style),playlist=winter||blocks
  const key=[base.seconds,state.bpm,offset(),base.pattern,seed(),state.manual,fadeIn,fadeOut,playlist].join('|')
  if(schedule.key!==key||schedule.analysis!==state.analysis){
    const cues=makeCues({analysis:state.analysis,bpm:state.bpm,offset:offset(),seconds:base.seconds,
      difficulty:base.pattern,manual:state.manual||+$('sync').value!==0,seed:seed()})
      .filter(cue=>cue.time>=fadeIn*.8&&cue.time<=base.seconds-fadeOut*.8)
    schedule={key,cues,analysis:state.analysis,changes:sectionTimes(cues,base.seconds,playlist)}
  }
  const cues=handMap.active?mapCues():schedule.cues
  if(handMap.active&&(authored.cues!==cues||authored.schedule!==schedule)){
    authored={cues,schedule,changes:sectionTimes(cues,base.seconds,playlist)}
  }
  const changes=handMap.active&&authored.changes.length&&(!blocks||authored.changes.length===schedule.changes.length)?authored.changes:schedule.changes
  const cycle=blocks?choice==='blocks':!retreat&&!state.art&&(choice==='holiday'||$('cycleWorlds').checked)
  return {...base,fadeIn,fadeOut,bpm:state.bpm,offset:offset(),style,seed:seed(),energy:state.energy,
    changes:cycle?changes:[],art:blocks?null:retreat?$('forestStill'):state.art,
    ...blocks?blockConfig():{ambient:retreat&&$('forestOnly').checked},
    strokes:1,cues,title:song()||(blocks?'Block Beats':retreat?'1812 · Серый лес':winter?'New Year Beats':'Hand Beat')}
}
export const automaticCues=()=>schedule.cues||[]
export const rhythmAudio=()=>state.clip
export const isReadingTrack=()=>state.loading
export const rhythmMax=()=>state.audio?.duration??60
function useFullTrack(){
  state.start=0
  const duration=$('duration')
  duration.step='any'
  duration.max=rhythmMax()
  duration.value=duration.max
  getClip()
}
function update(name='rhythm'){
  if(!active()||callbacks.locked())return
  callbacks.change(name)
}
function clearPhase(){
  state.manual=false
  state.bpm=state.analysis?.bpm||120
  state.basePhase=state.analysis?.offset||0
  $('tempo').value=state.bpm
  $('sync').value=0
  tapTimes=[]
}
function getClip(){
  if(!state.audio)return
  const start=Math.round(state.start*rate),len=Math.min(state.audio.length-start,Math.round(seconds()*rate))
  const channels=Math.min(2,state.audio.numberOfChannels)
  const stereo=Array.from({length:channels},(_,i)=>state.audio.getChannelData(i).subarray(start,start+len))
  const mono=channels===1?stereo[0]:new Float32Array(len)
  if(channels>1)for(let i=0;i<len;i++)mono[i]=(stereo[0][i]+stereo[1][i])*.5
  state.clip=channels===1?mono:stereo
  state.analysis=analyze(mono,rate)
  const energy=new Float32Array(Math.ceil(len*30/rate))
  let max=.0001
  const step=rate/30
  for(let j=0;j<energy.length;j++){
    let square=0
    const end=Math.min(len,(j+1)*step)
    for(let i=j*step;i<end;i++)square+=mono[i]*mono[i]
    max=Math.max(max,energy[j]=Math.sqrt(square/(end-j*step)))
  }
  state.energy=energy.map(x=>x/max)
  if(!state.manual)clearPhase()
}
function waveform(){
  if(!state.audio)return
  const canvas=$('waveform'),g=canvas.getContext('2d')
  const {width:w,height:h}=canvas
  const a=state.start/state.audio.duration*w,b=seconds()/state.audio.duration*w
  g.fillStyle='#f1effc';g.fillRect(0,0,w,h)
  g.fillStyle='#6745ed';g.fillRect(a,0,b,h)
  state.wave.forEach((v,i)=>{
    const x=i*w/state.wave.length
    g.fillStyle=x>=a&&x<a+b?'#fff':'#aba1d6'
    const size=4+v*(h-22)
    g.fillRect(x,(h-size)/2,Math.max(1,w/state.wave.length-2),size)
  })
  $('clipTimes').textContent=clockTime(state.start)+' – '+clockTime(state.start+seconds())
  $('trackLength').textContent=clockTime(state.audio.duration)
  $('clipStart').value=state.start
  $('clipStart').max=maxStart()
  $('clipStart').disabled=!maxStart()
  const full=Math.round(seconds()*rate)===state.audio.length
  $('fullTrack').disabled=full
  $('fullTrack').setAttribute('aria-pressed',String(full))
}
function scenePicker(choice,blocks){
  $('winterPicker').hidden=!!state.art||!(choice==='holiday'||isWinter(choice))
  const el=$(blocks?'blockPicker':'winterPicker')
  if(el.hidden)return
  if(!el.children.length)for(const style of blocks?blockRoute:winterRoute){
    const btn=document.createElement('button'),canvas=document.createElement('canvas')
    canvas.width=360;canvas.height=154
    const g=canvas.getContext('2d')
    g.scale(.5,.5);g.translate(0,-199)
    const drawScene=blocks?drawBlocks:drawWorld
    drawScene(g,{style,time:2,beat:4.6,pulse:.6,seed:42})
    btn.dataset.scene=style
    btn.append(canvas,blocks?blockName(style):worlds[style][0])
    btn.onclick=()=>{
      $('world').value=style
      $('cycleWorlds').checked=false
      update('world')
    }
    el.append(btn)
  }
  for(const button of el.children)button.setAttribute('aria-pressed',String(choice===button.dataset.scene))
}
function status(){
  $('unload').hidden=!state.audio
  $('fragment').hidden=!state.audio
  const shift=+$('sync').value
  $('syncValue').textContent=(shift>0?'+':'')+shift+' мс'
  $('sync').style.setProperty('--val',(shift+500)/10+'%')
  const auto=state.analysis
  $('beatInfo').textContent=state.manual?'Темп задан вручную':!auto?'Без аудио · задайте темп вручную':
    auto.confidence<.32?'Ритм неясен. Уточните темп вручную.':'Авто · '+auto.bpm+' BPM · фаза '+Math.round(1000*auto.offset)+' мс'
  $('muteExportField').hidden=!state.audio
  const choice=theme(),retreat=choice==='retreat',blocks=choice==='blocks'||isBlock(choice)
  const ambient=blocks?$('blockOnly').checked:retreat&&$('forestOnly').checked
  document.body.classList.toggle('ambient',ambient)
  $('forestTools').hidden=!retreat
  $('forestLoop').hidden=!ambient||!!state.audio
  $('artField').hidden=retreat||blocks
  $('songLabel').textContent=state.library.length?'Название и поиск в папке':ambient?'Название файла для экспорта':'Название в кадре'
  blockStatus(choice)
  scenePicker(choice,blocks)
  $('cycleField').hidden=blocks||retreat||!!state.art||choice==='holiday'
  $('sound').disabled=!state.clip
  if(!state.clip)$('sound').checked=false
  $('soundLabel').textContent='Слушать трек'
  $('worldHint').textContent=blocks?'Нажмите на предмет и перетащите его в кадре. Он останется на месте во всех четырёх мирах.':
    ambient?'Снег и туман повторяются каждые 16 секунд. Отключите «Только пейзаж», чтобы вернуть игру.':
    retreat?'Игра на фоне зимнего леса. Включите «Только пейзаж», чтобы убрать руки, счётчик и текст.':
    choice==='holiday'&&!state.art?
    'Пейзажи меняются в такт. Нажмите на один, чтобы оставить его на весь ролик.':
    (state.art?'Свой фон · эффекты «':'Тема «')+worlds[choice][0]+'»'
  if(!blocks&&!touched)$('artPrompt').value=promptText()
}
function setInfo(message){
  $('songInfo').textContent=message||(state.fileName?'Аудио · '+state.fileName:'')||
    (state.library.length?'В папке треков: '+state.library.length+'. Введите название и выберите файл.':'Без файла доступна немая анимация. Для поиска по названию выберите папку.')
}
export function syncRhythm(what){
  if(!active())return
  if(what==='duration'&&state.audio){
    state.start=Math.min(maxStart(),state.start)
    getClip()
  }
  mapWindow(state.start,seconds(),+$('sync').value/1000)
  status();waveform()
}
function overview(buffer){
  const a=buffer.getChannelData(0),parts=128
  const peaks=new Float32Array(parts)
  for(let i=0;i<a.length;i+=13){
    const bin=Math.floor(i*parts/a.length)
    peaks[bin]=Math.max(peaks[bin],Math.abs(a[i]))
  }
  const high=Math.max(.0001,...peaks)
  return peaks.map(v=>Math.sqrt(v/high))
}
export async function importTrack(file){
  if(!active()||!file||callbacks.locked()||state.loading)return
  if(file.size>150*1024**2){setInfo('Выберите файл до 150 МБ.');return}
  callbacks.stop()
  state.loading=true
  const request=++state.request
  $('matches').hidden=true
  setInfo('Читаю файл и ищу акценты…')
  $('chooseSong').disabled=true
  $('video').disabled=true
  try{
    const decoder=new OfflineAudioContext(2,1,rate)
    const buffer=await decoder.decodeAudioData(await file.arrayBuffer())
    if(request!==state.request||!active())return
    if(buffer.duration<8)throw Error('Нужна запись длиной от 8 секунд.')
    if(buffer.duration>1200)throw Error('Выберите запись короче 20 минут.')
    state.audio=buffer;state.start=0;state.fileName=file.name
    bindMap(file)
    state.wave=overview(buffer)
    $('songName').value=titleOf(file).slice(0,80)
    $('sound').checked=true
    $('muteExport').checked=false
    state.manual=false
    useFullTrack()
    setInfo()
  }catch(e){
    if(request===state.request)setInfo((e.name==='Error'?e.message:'Не удалось прочитать аудио. Попробуйте MP3, WAV или M4A.')+
      (state.audio?' Сохранён трек «'+state.fileName+'».':''))
  }finally{
    if(request===state.request){
      state.loading=false
      $('chooseSong').disabled=false
      update('song')
    }
  }
}
function clearSong(){
  if(callbacks.locked())return
  ++state.request
  bindMap(null)
  Object.assign(state,{audio:null,clip:null,analysis:null,wave:[],energy:[],fileName:'',start:0,loading:false})
  $('chooseSong').disabled=false
  $('duration').step=1
  $('duration').max=rhythmMax()
  $('songName').value=''
  $('muteExport').checked=false
  clearPhase();setInfo();update('song')
}
function matches(){
  const el=$('matches')
  el.replaceChildren()
  const q=matchName(song())
  const found=state.library.filter(f=>matchName(titleOf(f)).includes(q)).slice(0,15)
  for(const f of found){
    const b=document.createElement('button')
    b.textContent=titleOf(f);b.title=f.webkitRelativePath||f.name
    b.onclick=()=>importTrack(f);el.append(b)
  }
  el.hidden=!found.length
  if(state.library.length&&!found.length)setInfo('В папке совпадений нет.'+(state.audio?' Аудио · '+state.fileName:''))
  else if(!state.loading)setInfo()
}
function promptText(){
  return 'Create one original vertical game background, portrait 9:16. Art direction: '+worlds[theme()][1]+
    '. Mood: '+(state.bpm>136?'high-energy and electric':state.bpm<93?'dreamy and gentle':'playful and rhythmic')+
    '. Polished whimsical 3D illustration, rich atmospheric layers, tactile small props, soft rim light. Place a scenic focal point at x 50%, y 30%, horizon y 36%. Quiet lower center for a two-lane track added later. Fill the sides with charming scenery. No text, watermarks, brands, characters, hands, interface or road.'
}
function setArt(img,file){
  if(artURL)URL.revokeObjectURL(artURL)
  state.art?.close?.()
  state.art=img
  artURL=file?URL.createObjectURL(file):null
  $('artTools').hidden=!file
  if(file){
    $('artSave').href=artURL
    $('artSave').download='Loop Studio - '+(file.name||'background.png')
  }
  update('wallpaper')
}
let artBusy=false
async function loadArt(generate,file){
  if(artBusy||callbacks.locked()||(!file&&!generate))return
  const field=$('artInfo')
  if(generate&&!$('artPrompt').value.trim())return
  artBusy=true
  $('artGenerate').disabled=true
  field.textContent=generate?'Генерирую фон…':'Открываю изображение…'
  try{
    if(generate){
      const res=await fetch('/api/art',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({prompt:$('artPrompt').value})})
      if(!res.ok)throw Error((await res.json()).error)
      file=await res.blob()
    }
    const img=await decodeImage(file)
    if(callbacks.locked()){
      img.close?.()
      throw Error('Дождитесь завершения рендера и повторите загрузку.')
    }
    setArt(img,file)
    field.textContent='Фон применён. Цвета эффектов можно менять в меню стилей.'
  }catch(e){field.textContent=e.message}
  finally{artBusy=false;$('artGenerate').disabled=callbacks.locked()}
}
function setStart(t){
  if(!state.audio||callbacks.locked())return
  state.start=Math.round(clamp(t,0,maxStart())*100)/100
  waveform()
}
export function initRhythm(handlers){
  callbacks=handlers
  initBlocks(handlers)
  if(location.hash==='#newyear')$('world').value='holiday'
  $('forestSave').href=$('forestStill').src
  $('forestOnly').onchange=()=>update('world')
  $('forestLoop').onclick=()=>{
    if(callbacks.locked()||state.audio)return
    callbacks.stop()
    $('duration').value=16
    $('fadeIn').value=$('fadeOut').value=0
    update('duration')
  }
  if(location.hash==='#1812'){
    $('world').value='retreat'
    $('fadeIn').value=$('fadeOut').value=0
  }
  $('chooseSong').onclick=()=>$('songFile').click()
  $('songFile').onchange=e=>{importTrack(e.target.files[0]);e.target.value=''}
  $('chooseFolder').onclick=()=>$('songFolder').click()
  $('songFolder').onchange=e=>{
    state.library=Array.from(e.target.files).filter(f=>fileMask.test(f.name)||f.type.startsWith('audio/'))
    e.target.value=''
    if(!state.library.length){setInfo('В папке нет поддерживаемых аудиофайлов.');return}
    $('songName').value=''
    $('songLabel').textContent='Название и поиск в папке'
    $('songName').focus();matches()
  }
  $('songName').oninput=()=>{matches();update('songName')}
  $('songName').onfocus=()=>{if(state.library.length)matches()}
  $('songName').onkeydown=e=>{
    if(e.key==='Enter')$('matches').querySelector('button')?.click()
    if(e.key==='Escape')$('matches').hidden=true
  }
  document.addEventListener('pointerdown',e=>{if(!e.target.closest('#matches,#songName'))$('matches').hidden=true})
  $('unload').onclick=clearSong
  $('fullTrack').onclick=()=>{
    if(!state.audio||callbacks.locked())return
    callbacks.stop()
    useFullTrack();update('song')
  }
  for(const id of ['fadeIn','fadeOut'])$(id).onchange=e=>{
    const input=e.target
    input.value=clamp(Math.round(+input.value*10)/10,0,3)
    update(id)
  }
  $('clipStart').onchange=e=>{setStart(+e.target.value);getClip();update('song')}
  const wave=$('waveform')
  function seek(e){
    const box=wave.getBoundingClientRect()
    setStart((e.clientX-box.left)/box.width*state.audio.duration-seconds()/2)
  }
  wave.onpointerdown=e=>{
    if(!state.audio||!maxStart()||callbacks.locked())return
    callbacks.stop()
    wave.setPointerCapture(e.pointerId);seek(e)
  }
  wave.onpointermove=e=>{if(wave.hasPointerCapture(e.pointerId))seek(e)}
  wave.onlostpointercapture=()=>{if(state.audio&&maxStart()){getClip();update('song')}}
  $('tempo').onchange=e=>{
    state.bpm=clamp(Number(e.target.value)||state.bpm,30,300)
    e.target.value=state.bpm;state.manual=true;tapTimes=[];update('tempo')
  }
  $('sync').oninput=()=>update('sync')
  $('tap').onclick=()=>{
    const now=performance.now()/1000
    if(now-tapTimes.at(-1)>2.1)tapTimes=[]
    tapTimes.push(now)
    if(tapTimes.length>8)tapTimes.shift()
    if(tapTimes.length<3){$('beatInfo').textContent='Ещё нажатий: '+(3-tapTimes.length);return}
    const avg=(now-tapTimes[0])/(tapTimes.length-1)
    state.bpm=clamp(Math.round(600/avg)/10,30,300)
    state.basePhase=callbacks.playing()?callbacks.time()%(60/state.bpm):0
    state.manual=true
    $('tempo').value=state.bpm;$('sync').value=0
    update('tempo')
  }
  $('autoTempo').onclick=()=>{clearPhase();update('tempo')}
  $('world').onchange=()=>{
    if(isWinter($('world').value))$('cycleWorlds').checked=false
    update('world')
  }
  $('cycleWorlds').onchange=()=>update('world')
  $('newCues').onclick=()=>{state.seed++;update('cues')}
  $('artUpload').onclick=()=>$('wallpaper').click()
  window.addEventListener('paste',e=>{
    if(!active()||$('artField').hidden||callbacks.locked()||$('guide').open||!e.clipboardData)return
    const file=Array.from(e.clipboardData.files).find(f=>f.type.startsWith('image/'))
    if(!file)return
    e.preventDefault()
    $('artField').querySelector('details').open=true
    loadArt(false,file)
  })
  $('wallpaper').onchange=e=>{loadArt(false,e.target.files[0]);e.target.value=''}
  $('clearArt').onclick=()=>{setArt(null,null);$('artInfo').textContent='Используется встроенная сцена.'}
  $('artPrompt').oninput=()=>{touched=true}
  $('artRefresh').onclick=()=>{touched=false;$('artPrompt').value=promptText()}
  $('artCopy').onclick=async()=>{
    try{await navigator.clipboard.writeText($('artPrompt').value);$('artInfo').textContent='Промпт скопирован. Вставьте его в ChatGPT.'}
    catch{$('artPrompt').select();$('artInfo').textContent='Нажмите Ctrl+C или ⌘C.'}
  }
  $('artGenerate').onclick=()=>loadArt(true)
  if(location.origin==='http://127.0.0.1:8942'){
    fetch('/api/art').then(r=>r.json()).then(info=>{
      if(!info.enabled)return
      $('artGenerate').hidden=false
      $('artInfo').textContent='По кнопке отправится только промпт в OpenAI ('+info.model+'). Запрос оплачивается с баланса API.'
    }).catch(()=>{})
  }
}
