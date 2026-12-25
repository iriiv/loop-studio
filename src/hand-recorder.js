import {createTimeline} from './hand-timeline'
import {handMap,mapCues} from './hand-map'
import {automaticCues,rhythmAudio,clockTime} from './rhythm'
import {saveFile,showGame} from './hand-share'

const $=id=>document.getElementById(id)
const panel=$('chartPanel')
const banner=document.createElement('div')
banner.id='recordBanner'
banner.hidden=true
$('player').querySelector('.screen').append(banner)
const pads=[...document.querySelectorAll('#recordPads button')]
const handButtons=[...document.querySelectorAll('#hitHand button')]
const keyMap={KeyF:'L',KeyJ:'R',Space:'B'}
let api,timeline,selected=-1,phase='',interval,notice='',dirty=true,lastMap,lastCues,lastPlaying,fromAuto
const active=()=>document.body.matches('.rhythm:not(.ambient)')&&$('movie').hidden
const blocked=()=>!active()||api.locked()||$('guide').open||$('gameDialog').open
const editable=()=>!blocked()&&!phase&&!api.playing()
const setText=(id,value)=>{if($(id).textContent!==value)$(id).textContent=value}
const frozen=['mode','options','artField','social','export']
function freeze(value){
  for(const id of frozen)$(id).inert=value
  document.querySelector('main .left').inert=value
  for(const id of ['chartMode','chartFiles','mapTools','hitSelection'])$(id).inert=value
  $('seek').disabled=value
  $('play').disabled=phase==='count'
}
function message(text=''){
  notice=text
  dirty=true
}
function countLabel(n){
  const ending=n%100>=11&&n%100<=14?'ов':n%10===1?'':n%10>=2&&n%10<=4?'а':'ов'
  return n+' удар'+ending
}
function controls(c){
  const own=handMap.active,playing=api.playing(),cues=c.cues
  if(lastMap!==handMap.revision&&!dirty){selected=-1;notice=''}
  if(!dirty&&lastMap===handMap.revision&&lastCues===cues&&lastPlaying===playing)return
  dirty=false;lastMap=handMap.revision;lastPlaying=playing;lastCues=cues
  setText('hitCount',countLabel(cues.length))
  $('manualControls').hidden=$('mapTools').hidden=!own
  $('automatic').setAttribute('aria-pressed',String(!own))
  $('customChart').setAttribute('aria-pressed',String(own))
  $('newCues').parentElement.hidden=own
  $('difficulty').hidden=own
  $('record').disabled=api.locked()
  $('undoHit').disabled=!handMap.undoable||playing||!!phase
  $('rewind').disabled=!!phase
  $('clearHits').disabled=!cues.length
  $('exportChart').disabled=!cues.length
  $('tryGame').disabled=!!phase||api.locked()||!cues.length
  if(!api.locked())api.summary(c)
  setText('recordLabel',phase?'Стоп':own&&cues.length?'Дописать':'Записать')
  const hit=own&&!phase&&!playing&&cues[selected]
  $('hitSelection').hidden=!hit
  if(hit){
    $('hitAt').max=Math.max(0,c.seconds-.001)
    $('hitAt').value=hit.time
    for(const b of handButtons)b.setAttribute('aria-pressed',String(hit.hand===b.dataset.lane))
  }
  const tip=phase==='count'?'Приготовься. После отсчёта нажимай F и J.':
    phase?'Идёт запись. F и J вместе или пробел — обе руки. Esc — стоп.':
    notice||(!own?'Нажми «Записать» и отбей ритм с клавиатуры. Или проверь готовую партию в игре.':
    playing?'Предпросмотр. Для новых ударов нажми «Дописать».':
    'Кликни по дорожке, чтобы добавить удар. Перетащи метку или нажми на неё для точной правки.')
  setText('chartTip',tip)
}
export function chartFrame(c,t){
  if(!api||c.mode!=='rhythm'||!active())return
  controls(c)
  if(handMap.active){
    setText('mapTime',clockTime(t))
    timeline({cues:c.cues,seconds:c.seconds,time:t,selected,playing:api.playing(),recording:!!phase,bpm:c.bpm,offset:c.offset})
  }
}
export function chartPaused(){
  if(!api)return
  if(phase){
    const wasLive=phase==='live'
    if(fromAuto&&(!wasLive||!mapCues().length))handMap.setActive(false)
    phase=''
    clearInterval(interval)
    banner.hidden=true
    panel.classList.remove('live')
    freeze(false)
    selected=-1
    message(wasLive?'Запись остановлена. Проверь партию в игре или поправь метки на дорожках.':'Отсчёт отменён.')
  }
  if(active()&&!api.locked())chartFrame(api.config(),api.time())
}
export function isRecording(){return !!phase}
export function deselectHit(){selected=-1;message()}
function select(index){
  if(!editable())return
  selected=index
  message()
  api.seek(mapCues()[index]?.time??api.time())
}
function edit(time,hand,move=-1){
  if(!editable()||!Number.isFinite(time))return
  select(handMap.put(time,hand,move))
}
function mode(enable){
  if(blocked()||phase)return
  api.stop()
  handMap.setActive(enable)
  deselectHit()
  api.redraw()
}
function record(){
  if(phase){api.stop();api.redraw();return}
  if(blocked())return
  const start=api.position()
  api.stop()
  fromAuto=!handMap.active
  if(fromAuto)handMap.setActive(true)
  deselectHit()
  if(rhythmAudio())api.unlockAudio()
  api.seek(start)
  phase='count'
  panel.classList.add('live')
  banner.textContent='3'
  banner.hidden=false;banner.classList.remove('rec')
  freeze(true);dirty=true;api.redraw()
  const until=performance.now()+1800
  interval=setInterval(()=>{
    const left=until-performance.now()
    if(left>0){
      banner.textContent=Math.ceil(left/600)
      setText('hitCount','Старт · '+banner.textContent)
      return
    }
    clearInterval(interval)
    phase='live';dirty=true
    banner.classList.add('rec')
    banner.textContent='● ЗАПИСЬ'
    $('play').disabled=false
    api.play()
  },35)
}
function flash(hand){
  for(const pad of pads){
    if(pad.dataset.tap!==hand&&hand!=='B')continue
    clearTimeout(pad.timeout)
    pad.classList.add('down')
    pad.timeout=setTimeout(()=>pad.classList.remove('down'),135)
  }
}
function strike(hand,event){
  if(blocked()||phase==='count')return
  if(phase==='live'){
    const t=api.moment(event)
    if(t>=handMap.duration)return
    const index=handMap.put(t,hand,-1,true)
    flash(mapCues()[index]?.hand||hand)
    dirty=true
  }else if(editable()){
    flash(hand)
    edit(api.time(),hand)
  }
}
function remove(){
  if(!editable()||selected<0)return
  handMap.remove(selected)
  deselectHit();api.redraw()
}
function undo(){
  if(!editable()||!handMap.active)return
  handMap.undo()
  deselectHit();api.redraw()
}
function replace(events){
  api.stop()
  handMap.replace(events)
  deselectHit()
  api.seek(0)
}
function exportChart(){
  const {seconds,title,cues}=api.config()
  const map={format:'loop-hands-1',seconds,cues:cues.map(({time,hand})=>({time,hand}))}
  saveFile(new Blob([JSON.stringify(map)],{type:'application/json'}),title,'json')
}
async function loadChart(file){
  if(!file||blocked()||phase)return
  const revision=handMap.revision
  try{
    if(file.size>3*1024*1024)throw Error('Разметка слишком большая.')
    const parsed=JSON.parse(await file.text())
    if(blocked()||phase||revision!==handMap.revision)return
    if(parsed.format!=='loop-hands-1'||!parsed.cues?.length)throw Error('Откройте JSON с разметкой Loop Studio.')
    replace(parsed.cues)
    message('Разметка загружена. Время отсчитывается от начала выбранного фрагмента.')
  }catch(e){message(e instanceof SyntaxError?'Некорректный JSON.':e.message)}
  api.redraw()
}
function key(e){
  if(blocked()||e.altKey||e.isComposing||e.target.closest?.('#blockLayer,textarea,select,input:not([type=range]),[contenteditable=true]'))return
  if(e.metaKey||e.ctrlKey){
    if(handMap.active&&editable()&&e.code==='KeyZ'&&!e.shiftKey){e.preventDefault();undo()}
    return
  }
  const hand=keyMap[e.code]
  if(phase&&e.code==='Escape'){e.preventDefault();record();return}
  if(editable()&&handMap.active&&selected>=0&&['Delete','Backspace'].includes(e.code)){e.preventDefault();remove();return}
  if(!hand||(!phase&&(!handMap.active||!editable()||e.code==='Space')))return
  e.preventDefault();e.stopImmediatePropagation()
  if(!e.repeat)strike(hand,e)
}
export function initRecorder(handlers){
  api=handlers
  timeline=createTimeline($('timeline'),{
    seek(t){if(editable()){deselectHit();api.seek(t)}},
    select,move:(i,t,hand)=>edit(t,hand,i),add:edit
  })
  $('automatic').onclick=()=>mode(false)
  $('customChart').onclick=()=>mode(true)
  $('record').onclick=record
  $('tryGame').onclick=()=>{
    if(phase||blocked())return
    api.stop()
    const c=api.config()
    if(c.cues.length)showGame(c,rhythmAudio())
  }
  $('rewind').onclick=()=>{api.stop();deselectHit();api.seek(0)}
  $('takeAuto').onclick=()=>replace(automaticCues())
  $('clearHits').onclick=()=>replace([])
  $('undoHit').onclick=undo
  $('removeHit').onclick=remove
  function change(time,hand){
    const cue=mapCues()[selected]
    if(cue)edit(time??cue.time,hand??cue.hand,selected)
  }
  $('hitAt').onchange=e=>change(e.target.valueAsNumber)
  $('earlier').onclick=()=>change(+$('hitAt').value-.02)
  $('later').onclick=()=>change(+$('hitAt').value+.02)
  for(const b of handButtons)b.onclick=()=>change(null,b.dataset.lane)
  for(const b of pads){
    b.onpointerdown=e=>{if(e.button===0){e.preventDefault();strike(b.dataset.tap,e)}}
    b.onclick=e=>{if(e.detail===0)strike(b.dataset.tap,e)}
  }
  $('openChart').onclick=()=>$('chartFile').click()
  $('chartFile').onchange=e=>{loadChart(e.target.files[0]);e.target.value=''}
  $('exportChart').onclick=exportChart
  window.addEventListener('keydown',key,true)
  document.addEventListener('visibilitychange',()=>{if(phase&&document.hidden)api.stop()})
}
