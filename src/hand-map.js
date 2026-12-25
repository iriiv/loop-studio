// Store absolute file times, so cropping and switching back never destroys
// a recorded section. Derived cues are always relative to the current clip.
const drafts=new Map()
const blank=()=>({enabled:false,events:[],undo:[]})
let track=blank(),key='',start=0,duration=20,shift=0,cache,version=0,timer
const round=t=>Math.round(t*1000)/1000
const clamp=t=>Math.max(0,Math.min(duration-.001,t))
function read(events,stored=false){
  const min=stored?-.5:0
  const valid=e=>e&&Number.isFinite(e.time)&&e.time>=min&&e.time<=1201&&['L','R','B'].includes(e.hand)
  if(!Array.isArray(events)||events.length>40000||!events.every(valid))throw Error('Проверьте файл разметки.')
  return events.map(({time,hand})=>({time:round(time),hand})).sort((a,b)=>a.time-b.time)
}
function flush(){
  clearTimeout(timer)
  if(!key)return
  try{localStorage.setItem(key,JSON.stringify({events:track.events,enabled:track.enabled}))}catch{}
}
function changed(){
  cache=null;version++
  clearTimeout(timer)
  if(key)timer=setTimeout(flush,350)
}
function saveUndo(){
  track.undo.push(track.events)
  if(track.undo.length>60)track.undo.shift()
}
drafts.set('',track)
export function bindMap(file){
  flush()
  key=file?'loop.hand.v1.'+JSON.stringify([file.name,file.size,file.lastModified]):''
  if(!drafts.has(key)){
    const next=blank()
    if(key)try{
      const saved=JSON.parse(localStorage.getItem(key))
      if(saved){next.events=read(saved.events,true);next.enabled=!!saved.enabled}
    }catch{}
    drafts.set(key,next)
  }
  track=drafts.get(key)
  cache=null;version++
}
window.addEventListener('pagehide',flush)
export function mapWindow(at,seconds,offset){
  if(start===at&&duration===seconds&&shift===offset)return
  start=at;duration=seconds;shift=offset
  cache=null;version++
}
export function mapCues(){
  if(!cache){
    cache=[]
    track.events.forEach((event,index)=>{
      const time=round(event.time-start+shift)
      if(time>=0&&time<duration)cache.push({time,hand:event.hand,power:1,index})
    })
  }
  return cache
}
export const handMap={
  get active(){return track.enabled},
  get revision(){return version},
  get undoable(){return track.undo.length>0},
  get duration(){return duration},
  setActive(enabled){track.enabled=enabled;changed()},
  undo(){
    if(track.undo.length){track.events=track.undo.pop();changed()}
  },
  remove(i){
    const event=mapCues()[i]
    if(!event)return
    saveUndo()
    track.events=track.events.filter((_,index)=>index!==event.index)
    changed()
  },
  replace(events){
    const next=read(events)
    if(next.some(e=>e.time>=duration))throw Error('Выберите отрывок, в который поместятся все удары.')
    saveUndo()
    const replacing=new Set(mapCues().map(e=>e.index))
    const other=track.events.filter((_,i)=>!replacing.has(i))
    track.events=other.concat(next.map(e=>({...e,time:round(e.time+start-shift)}))).sort((a,b)=>a.time-b.time)
    track.enabled=true;changed()
  },
  put(t,hand,move=-1,chord=false){
    const cues=mapCues(),previous=cues[move]?.index
    const time=round(clamp(t))
    let closest,delta=chord?.07:.004
    for(const cue of cues){
      if(cue.index===previous)continue
      const d=Math.abs(time-cue.time)
      if(d<=delta){closest=cue;delta=d}
    }
    // F+J in the same gesture is one two-handed strike, anchored to the
    // first press. Ignore key bounce instead of producing stacked notes.
    if(closest&&chord&&(closest.hand===hand||closest.hand==='B'))return cues.indexOf(closest)
    saveUndo()
    const event={time:round((closest?.time??time)+start-shift),hand:closest&&closest.hand!==hand?'B':hand}
    const events=track.events.filter((_,i)=>i!==previous&&i!==closest?.index)
    const at=events.findIndex(e=>e.time>event.time)
    const index=at<0?events.length:at
    events.splice(index,0,event)
    track.events=events;track.enabled=true
    changed()
    return mapCues().findIndex(e=>e.index===index)
  }
}
