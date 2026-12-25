import {HandStudio} from './hand-renderer'

// Standalone player. All level data is embedded by the editor, never fetched.
const $=id=>document.getElementById(id)
const level=JSON.parse($('level').textContent)
$('level').remove()
document.documentElement.lang='ru'
document.title=level.title+' · Loop Studio'
const style=document.createElement('style')
style.textContent=`
*{box-sizing:border-box} [hidden]{display:none!important}
body{margin:0;min-height:100vh;min-height:100dvh;display:grid;place-items:center;color:white;
  font:650 14px/1.4 "Manrope Variable",system-ui,sans-serif;font-variant-numeric:tabular-nums;
  background:radial-gradient(ellipse at 20% 20%,#432859 0,transparent 54%),radial-gradient(ellipse at 83% 80%,#13305b 0,transparent 53%),#100e24}
main{display:grid;gap:10px;padding:10px;width:min(100%,448px);user-select:none;-webkit-user-select:none}
button{font:inherit;border:none;color:inherit;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
button:focus-visible{outline:3px solid #ffe891;outline-offset:2px}
button:disabled{opacity:.45;cursor:default}
header,footer,.pads,.stat{display:flex;align-items:center;gap:8px}
header{height:38px}
.stat{padding:0 6px;font-size:12px;color:#d3cded;gap:6px}
.stat b{color:white;font-size:17px}.stat i{font-style:normal;opacity:.83;margin-left:-4px}
#combo{color:#ffe698}#pause{margin-left:auto}
header button{padding:0;display:grid;place-items:center;background:#ffffff13;border:1px solid #ffffff20;border-radius:12px;width:38px;height:38px}
header button:enabled:hover{background:#ffffff28}
svg{width:19px;height:19px;stroke:currentColor;stroke-width:2.3;stroke-linecap:round;stroke-linejoin:round;fill:none}
#board{position:relative;overflow:hidden;width:min(100%,calc((100vh - 166px)*.5625));width:min(100%,calc((100dvh - 166px)*.5625));min-width:min(215px,100%);margin:auto;
  border-radius:22px;box-shadow:0 12px 48px #0b072a70,0 0 0 1px #ffffff25;background:#171338}
canvas{width:100%;height:auto;display:block;touch-action:none}
#shade{position:absolute;inset:0;display:grid;place-items:center;background:#0c082b62;padding:0 5%}
#panel{background:#171333f0;width:100%;border-radius:22px;text-align:center;box-shadow:0 10px 36px #130d3970;
  border:1px solid #ffffff38;padding:clamp(12px,2.4vh,24px) 14px}
h1{font-size:clamp(20px,3vh,27px);letter-spacing:-.7px;margin:0 0 8px;overflow-wrap:anywhere}
#result{font-size:clamp(13px,1.8vh,16px);line-height:1.55;white-space:pre-line;color:#e4defc}
#start{display:block;margin:18px auto 0;border-radius:14px;min-height:46px;padding:8px 26px;
  background:linear-gradient(125deg,#865cff,#6843ea);font-weight:800;font-size:16px;width:min(100%,220px);box-shadow:0 4px 0 #46269b}
#start:active{transform:translateY(2px);box-shadow:0 2px 0 #46269b}
#feedback,#countdown{position:absolute;left:50%;top:21.5%;transform:translate(-50%,-50%);white-space:nowrap;
  background:#171332ee;border-radius:22px;color:#ffed92;padding:6px 14px;font-size:clamp(15px,2.5vh,22px);font-weight:800;pointer-events:none}
#feedback.bad{color:#ff91b2}
#countdown{font-size:clamp(28px,5vh,48px);background:transparent;text-shadow:0 3px 0 #2b1738,0 0 13px #09071f;-webkit-text-stroke:1px #311c46}
footer{flex-direction:column;gap:11px}.pads{width:100%;gap:12px}
.pads button{flex:1;display:flex;justify-content:center;align-items:center;height:59px;gap:10px;
  border-radius:18px;font-size:16px;font-weight:800;touch-action:none;box-shadow:0 5px var(--base),inset 0 1px 0 #ffffff92;color:#fff;text-shadow:0 1px 3px #2516375c}
#left{background:linear-gradient(125deg,#fe69a3,#db2667);--base:#8c1948}
#right{background:linear-gradient(125deg,#20cbe6,#1574ee);--base:#1d438e}
.pads kbd{font:inherit;min-width:30px;padding:3px;background:#14123447;border-radius:8px;border:1px solid #ffffff5e}
.pads button.lit{transform:translateY(4px);filter:brightness(1.3);box-shadow:0 1px var(--base)}
small{font-size:12px;color:#d9d4f9;text-align:center}
@media(max-height:520px) and (min-aspect-ratio:1/1){
  main{width:min(100%,585px);grid-template-columns:auto 1fr;grid-template-rows:auto auto;align-items:end;gap:16px}
  #board{grid-column:1;grid-row:1/3;width:calc((100dvh - 24px)*.5625);min-width:0;border-radius:13px}
  footer{align-self:start}.pads button{font-size:14px;gap:6px}
  #shade{padding:0 3%}#panel{padding:10px 6px}#start{margin-top:8px;min-height:36px}h1{font-size:17px}#result{font-size:12px}
}
@media(max-width:350px){.stat{padding:0;font-size:11px}.stat b{font-size:14px}.pads button{gap:6px;font-size:14px}}
`
document.head.append(style)
// Only literal UI is inserted as markup. The song title stays plain text.
document.body.insertAdjacentHTML('beforeend',`<main>
  <header>
    <div class="stat">Удары <b id="hits">0</b><i id="total"></i></div>
    <div class="stat">Серия <b id="combo">0</b></div>
    <button id="pause" disabled aria-label="Пауза" title="Пауза · P"><svg viewBox="0 0 24 24"><path d="M8 5v14M16 5v14" stroke-width="4"/></svg></button>
    <button id="restart" disabled aria-label="Сначала" title="Сначала"><svg viewBox="0 0 24 24"><path d="M4 9a8.5 8.5 0 1 1 .6 7 M4 3v6h6"/></svg></button>
  </header>
  <div id="board">
    <canvas id="game" width="720" height="1280" aria-label="Две дорожки для левой и правой руки"></canvas>
    <span id="feedback" hidden></span>
    <span id="countdown" hidden></span>
    <div id="shade"><div id="panel">
      <h1 id="heading">Поймай ритм</h1>
      <div id="result" role="status">Нажимай F или J, когда плитка касается мишени. Золотая пара — обе руки.</div>
      <button id="start">Начать</button>
    </div></div>
  </div>
  <footer>
    <div class="pads"><button id="left"><kbd>F</kbd> Левая</button><button id="right"><kbd>J</kbd> Правая</button></div>
    <small>Обе руки — F + J или пробел</small>
  </footer>
</main>`)

const studio=new HandStudio($('game'))
const score=level.performance={hits:0,last:[-Infinity,-Infinity]}
const cues=level.cues
const masks={L:1,R:2,B:3}
const hitWindow=.15, lead=1.8
const claimed=new Uint8Array(cues.length)
const errors=new Float32Array(cues.length)
const total=cues.length
const finishAt=Math.max(level.seconds,(cues.at(-1)?.time||0)+hitWindow)
let context,buffer,source,origin,frame,pausedAt=0
let first=0,combo=0,best=0,perfect=0,feedbackUntil=-1
let state
$('total').textContent='/ '+total
// Do not hide an authored note inside a fade, even right on the first beat.
level.fadeIn=Math.min(level.fadeIn,Math.max(0,(cues[0]?.time||0)-.25))
level.fadeOut=Math.min(level.fadeOut,Math.max(0,level.seconds-(cues.at(-1)?.time||0)-.25))
const clock=()=>context?context.currentTime:performance.now()/1000
const active=()=>state==='playing'||state==='countdown'
function setState(value){
  state=document.body.dataset.state=value
  $('shade').hidden=active()
  $('start').disabled=state==='loading'||state==='error'
  $('pause').disabled=!active()
  $('restart').disabled=!active()&&state!=='paused'&&state!=='finished'
  $('countdown').hidden=state!=='countdown'
  $('feedback').hidden=true
}
function panel(status,title,message,label){
  setState(status)
  $('heading').textContent=title
  $('result').textContent=message
  $('start').textContent=label
}
function show(message,t,bad=false){
  feedbackUntil=t+.36
  $('feedback').textContent=message
  $('feedback').classList.toggle('bad',bad)
  $('feedback').hidden=false
  $('combo').textContent=combo
  $('hits').textContent=score.hits
}
function expire(t){
  while(first<total&&cues[first].time+hitWindow<t){
    if(claimed[first]!==masks[cues[first].hand]){
      combo=0
      show('Пропуск',t,true)
    }
    first++
  }
}
function strike(mask){
  if(!active())return
  const t=clock()-origin
  if(t<pausedAt-hitWindow)return
  expire(t)
  let target=-1,distance=Infinity
  for(let i=first;i<total&&cues[i].time<=t+hitWindow;i++){
    const needed=masks[cues[i].hand],delta=Math.abs(cues[i].time-t)
    // Space can only claim a pair. A held or repeated key cannot score twice.
    if((needed&mask)!==mask||claimed[i]===needed||(mask!==3&&claimed[i]&mask))continue
    if(delta<distance){target=i;distance=delta}
  }
  if(target===-1){
    combo=0
    show('Мимо',t,true)
    return
  }
  if(mask&1)score.last[0]=t
  if(mask&2)score.last[1]=t
  claimed[target]|=mask
  errors[target]=Math.max(errors[target],distance)
  if(claimed[target]!==masks[cues[target].hand])return
  score.hits++
  best=Math.max(best,++combo)
  const exact=errors[target]<=.065
  if(exact)perfect++
  show(exact?'Идеально!':'В ритм!',t)
}
function stop(){
  cancelAnimationFrame(frame)
  if(source){source.stop();source.disconnect();source=null}
}
function pause(){
  if(!active())return
  if(state!=='countdown')pausedAt=Math.max(0,clock()-origin)
  stop()
  panel('paused','Пауза','Удары '+score.hits+' из '+total+' · Серия '+combo,'Продолжить')
}
function finish(){
  stop()
  const pct=Math.round(score.hits/total*100)
  panel('finished',pct+'% попаданий',
    'Удары '+score.hits+' из '+total+' · Идеально '+perfect+'\nПропуски '+(total-score.hits)+' · Лучшая серия '+best,'Ещё раз')
}

// Shift only the approaching tiles for the countdown. The source itself
// starts at the unmodified time, so early notes have a visible approach.
let intro
function loop(){
  const t=clock()-origin
  if(t<pausedAt){
    $('countdown').textContent=Math.min(3,Math.ceil((pausedAt-t)*3/lead))
    studio.draw(intro,t-pausedAt+lead)
  }else{
    if(state==='countdown')setState('playing')
    expire(t)
    if(t>=finishAt){finish();return}
    const feedback=t<feedbackUntil
    $('feedback').hidden=!feedback
    studio.draw(feedback?{...level,caption:'',ending:''}:level,Math.min(t,level.seconds))
  }
  frame=requestAnimationFrame(loop)
}
function decode(url){
  const comma=url.indexOf(',')
  if(comma<0||!url.startsWith('data:')||!url.slice(0,comma).endsWith(';base64'))throw Error()
  const content=url.slice(comma+1)
  if(Uint8Array.fromBase64)return Uint8Array.fromBase64(content).buffer
  const raw=atob(content),out=new Uint8Array(raw.length)
  for(let i=0;i<raw.length;i++)out[i]=raw.charCodeAt(i)
  return out.buffer
}
async function begin(resume=false){
  if(state==='loading'||state==='error')return
  stop()
  if(!resume){
    claimed.fill(0);errors.fill(0)
    score.last.fill(-Infinity)
    pausedAt=first=combo=perfect=best=score.hits=0
    $('combo').textContent=$('hits').textContent='0'
  }
  feedbackUntil=-1
  panel('loading','Готовимся','Загрузка…','Подождите')
  try{
    if(level.audio||buffer){
      context??=new AudioContext()
      await context.resume()
      if(!buffer){
        buffer=await context.decodeAudioData(decode(level.audio))
        level.audio=null
      }
    }
    const shift=lead-pausedAt
    intro={...level,performance:{hits:score.hits,last:[-Infinity,-Infinity]},
      fadeIn:0,fadeOut:0,seconds:level.seconds+shift,offset:level.offset+shift,
      caption:'',ending:'',changes:level.changes.map(t=>t+shift),
      cues:cues.filter(c=>c.time>=pausedAt&&c.time<pausedAt+2.3).map(c=>({...c,time:c.time+shift}))}
    origin=clock()+shift
    if(buffer&&pausedAt<buffer.duration){
      source=context.createBufferSource()
      source.buffer=buffer
      source.connect(context.destination)
      source.start(origin+pausedAt,pausedAt)
    }
    setState('countdown')
    if(document.hidden)pause()
    else loop()
  }catch{
    stop()
    panel('error','Ошибка аудио','Не удалось воспроизвести вложенную запись. Откройте игру в Chrome.','Нет звука')
  }
}

const timers={}
function press(mask){
  if(!active())return
  for(const [bit,id] of [[1,'left'],[2,'right']]){
    if(!(mask&bit))continue
    $(id).classList.add('lit')
    clearTimeout(timers[id])
    timers[id]=setTimeout(()=>$(id).classList.remove('lit'),110)
  }
  strike(mask)
}
for(const [mask,id] of [[1,'left'],[2,'right']]){
  $(id).onpointerdown=e=>{if(e.button===0){e.preventDefault();press(mask)}}
  $(id).onclick=e=>{if(e.detail===0)press(mask)}
}
$('game').onpointerdown=e=>{
  if(e.button!==0)return
  const box=e.target.getBoundingClientRect()
  press(e.clientX<box.left+box.width/2?1:2)
}
$('start').onclick=()=>begin(state==='paused')
$('restart').onclick=()=>begin()
$('pause').onclick=pause
window.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey)return
  const mask={KeyF:1,KeyJ:2,Space:3}[e.code]
  if(mask&&active()){
    e.preventDefault()
    if(!e.repeat)press(mask)
  }else if(e.code==='KeyP'&&!e.repeat){
    if(active())pause()
    else if(state==='paused')begin(true)
  }else if(e.code==='Enter'&&!e.repeat&&!active()){
    e.preventDefault()
    begin(state==='paused')
  }
})
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
window.addEventListener('pagehide',stop)

async function prepare(){
  setState('loading')
  if(!total){panel('error','Нет ударов','Добавьте подсказки в редакторе.','Пустая запись');return}
  if(level.art){
    const img=new Image()
    try{
      if(!level.art.startsWith('data:image/'))throw Error()
      img.src=level.art
      await img.decode()
      level.art=img
    }catch{level.art=null}
  }
  await document.fonts.ready
  studio.draw(level,Math.min(level.seconds/2,Math.max(level.fadeIn,cues[0].time-.1)))
  setState('ready')
}
prepare()
