// Local editing window. Times throughout this module are relative to the clip.
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v))
const accent='#6745ed'
const lanes=[
  {hand:'L',key:'F',ink:'#c42661',dot:'#f04482',bg:'#fff0f6'},
  {hand:'R',key:'J',ink:'#0964a5',dot:'#1399dc',bg:'#eaf7ff'}
]
function stamp(t,precise=false){
  const ms=Math.round(t*1000)
  return Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')+
    (precise?','+String(ms%1000).padStart(3,'0'):'')
}
function lowerBound(cues,time){
  let lo=0,hi=cues.length
  while(lo<hi){
    const mid=(lo+hi)>>>1
    if(cues[mid].time<time)lo=mid+1
    else hi=mid
  }
  return lo
}

export function createTimeline(canvas,actions){
  const g=canvas.getContext('2d')
  const left=40,top=30
  let state,view,drag,hover
  canvas.style.touchAction='none'
  function box(x,y,w,h,r,color){
    g.fillStyle=color;g.beginPath();g.roundRect(x,y,w,h,r);g.fill()
  }
  function text(s,x,y,color,size=10){
    g.font='800 '+size+'px "Manrope Variable",sans-serif'
    g.fillStyle=color;g.fillText(s,x,y)
  }
  function marker(cue,selected,ghost=false){
    const x=view.x(cue.time),both=cue.hand==='B'
    const edge=selected?accent:both?'#ecad24':'#ffffff'
    if(both)box(x-2,view.y(0),4,view.row,2,edge)
    for(let i=0;i<2;i++){
      const lane=lanes[i],y=view.y(i)
      if(!both&&lane.hand!==cue.hand)continue
      if(selected)box(x-11,y-13,22,26,9,accent+'26')
      box(x-8,y-10,16,20,7,edge)
      box(x-6,y-8,12,16,5,lane.dot)
      box(x-3,y-1,6,2,1,'#fff')
      if(ghost)box(x-1,y-3,2,6,1,'#fff')
    }
  }
  function paint(){
    if(!view)return
    const {w,h,row,x,y,start,end}=view
    const {cues,bpm,offset=0,selected,time,recording,playing}=state
    const pos=drag?.preview?.time??hover?.time
    const pointer=drag?.preview||hover
    const editable=!recording&&!playing
    const focus=editable&&!pointer?cues[selected]:null
    const pill=focus?.time??pos
    const labelX=pill==null||pill<start||pill>end?null:clamp(x(pill),left+22,w-37)
    g.clearRect(0,0,w,h)
    g.textAlign='center';g.textBaseline='middle'
    for(let i=0;i<2;i++){
      const lane=lanes[i]
      box(0,top+i*row,w,row-4,9,lane.bg)
      box(5,y(i)-11,22,22,6,'#fff')
      text(lane.key,16,y(i)+.5,lane.ink,13)
    }
    const beat=60/clamp(bpm||120,30,300)
    for(let k=Math.ceil((start-offset)/beat);k*beat+offset<=end;k++){
      const px=x(k*beat+offset)
      for(let i=0;i<2;i++)box(px-.5,top+i*row+2,1,row-8,0,k%4?'#2d27611d':'#2d276144')
    }
    for(let t=Math.ceil(start);t<=end;t++){
      const px=x(t)
      box(px-.6,22,1.2,5,1,'#aaa8be')
      if(labelX!==null&&Math.abs(labelX-px)<54)continue
      if(px>w-16&&t<state.seconds)continue
      text(stamp(t),Math.min(px,w-16),13,'#676681')
    }
    const cursor=x(time),color=recording?'#df3555':accent
    box(cursor-1,top-6,2,h-top+2,1,color)
    g.beginPath();g.moveTo(cursor-5,top-7);g.lineTo(cursor+5,top-7);g.lineTo(cursor,top)
    g.fillStyle=color;g.fill()
    // Keep the selected mark legible when two hits nearly overlap.
    for(let i=lowerBound(cues,start);i<cues.length&&cues[i].time<=end;i++){
      if(i!==drag?.index&&i!==selected)marker(cues[i],false)
    }
    if(cues[selected]&&selected!==drag?.index&&cues[selected].time>=start&&cues[selected].time<=end)
      marker(cues[selected],true)
    if(pointer?.hand){
      g.globalAlpha=drag?1:.59
      marker(pointer,!!drag,drag?.kind!=='move'&&hover?.index==null)
      g.globalAlpha=1
    }
    if(labelX!==null){
      box(labelX-36,2,72,20,7,accent)
      text(stamp(pill,true),labelX,12.5,'#fff',11)
    }
  }
  function draw(next){
    state=next
    const bounds=canvas.getBoundingClientRect(),w=bounds.width,h=bounds.height
    if(!w||!h){view=drag=hover=null;return}
    const dpr=globalThis.devicePixelRatio||1
    const width=Math.round(w*dpr),height=Math.round(h*dpr)
    if(canvas.width!==width||canvas.height!==height){
      canvas.width=width;canvas.height=height
      drag=hover=null
    }
    g.setTransform(width/w,0,0,height/h,0,0)
    const span=Math.min(4,next.seconds),row=(h-top)/2
    const start=clamp(next.time-span/2,0,next.seconds-span)
    const scale=(w-left-14)/span
    if(next.playing||next.recording||view?.start!==start){
      drag=hover=null
      canvas.style.cursor=next.playing||next.recording?'default':'crosshair'
    }
    view={w,h,row,start,end:start+span,scale,x:t=>left+(t-start)*scale,y:i=>top+(i+.5)*row-2}
    paint()
  }
  function locate(e){
    const bounds=canvas.getBoundingClientRect()
    const px=e.clientX-bounds.left,py=e.clientY-bounds.top
    const hand=py<top?null:py<top+view.row?'L':'R'
    const time=clamp(view.start+(px-left)/view.scale,view.start,view.end)
    if(!hand)return {time,kind:'seek'}
    const radius=(e.pointerType==='touch'?13:9)/view.scale
    let distance=radius,index
    for(let i=lowerBound(state.cues,Math.max(view.start,time-radius));i<state.cues.length;i++){
      const cue=state.cues[i],gap=Math.abs(cue.time-time)
      if(cue.time>view.end||cue.time>time+radius)break
      if((cue.hand===hand||cue.hand==='B')&&gap<=distance){index=i;distance=gap}
    }
    if(index!=null)return {...state.cues[index],index,kind:'move'}
    return {time,hand,kind:'add'}
  }
  function destination(e){
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y
    if(Math.hypot(dx,dy)<4)return drag.origin
    const {time,hand}=drag.origin
    const target=hand==='B'||!hand?hand:locate(e).hand||hand
    return {time:clamp(time+dx/view.scale,view.start,view.end),hand:target}
  }
  const enabled=()=>view&&!state.playing&&!state.recording
  canvas.onpointerdown=e=>{
    if(!enabled()||drag||e.button!==0||e.clientX-canvas.getBoundingClientRect().left<29)return
    e.preventDefault()
    canvas.setPointerCapture(e.pointerId)
    const origin=locate(e)
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,index:origin.index,kind:origin.kind,origin,preview:origin}
    hover=null;paint()
  }
  canvas.onpointermove=e=>{
    if(!enabled())return
    if(drag){
      if(e.pointerId!==drag.id)return
      drag.preview=destination(e)
      canvas.style.cursor='grabbing'
    }else{
      hover=e.clientX-canvas.getBoundingClientRect().left<29?null:locate(e)
      canvas.style.cursor=!hover?'default':hover.kind==='move'?'grab':'crosshair'
    }
    paint()
  }
  canvas.onpointerup=e=>{
    if(!enabled()||drag?.id!==e.pointerId)return
    const {index,kind,origin}=drag,dest=destination(e)
    drag=hover=null;paint()
    canvas.style.cursor='crosshair'
    if(kind==='seek')actions.seek(dest.time)
    else if(kind==='add')actions.add(dest.time,dest.hand)
    else if(dest===origin)actions.select(index)
    else actions.move(index,dest.time,dest.hand)
  }
  canvas.onpointerleave=()=>{if(!drag){hover=null;paint()}}
  canvas.onlostpointercapture=canvas.onpointercancel=e=>{
    if(drag?.id===e.pointerId){drag=null;paint()}
  }
  new ResizeObserver(()=>{if(state)draw(state)}).observe(canvas)
  return draw
}
