// All distances are in units of a 1000-wide portrait frame, with Y pointing down.
const TAU=2*Math.PI, RADIUS=14, GRAVITY=480, SPEED=840
const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t)
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(v,hi))

function randomSource(seed){
  return ()=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return seed/4294967296
  }
}

function position(p,t){
  return {x:p.x+p.vx*t,y:p.y+p.vy*t+GRAVITY*t*t/2}
}

// Find the next contact on the ballistic arc, independently of the preview FPS.
function collision(p,radius){
  const outside=t=>{
    const {x,y}=position(p,t)
    return x*x+y*y>=radius*radius
  }
  let a=0,b=.01
  while(!outside(b)){a=b;b+=.01}
  for(let i=0;i<24;i++){
    const mid=(a+b)/2
    if(outside(mid))b=mid
    else a=mid
  }
  const {x,y}=position(p,b)
  return {x,y,angle:Math.atan2(y,x),time:p.time+b,vy:p.vy+GRAVITY*b}
}

// Centre the opening on the final contact. Choose the closest rotation speed
// that keeps the solid part of this ring under all earlier impacts.
function alignGap(ring,contacts,requested){
  const exit=contacts.at(-1)
  ring.time=exit.time
  ring.angle=exit.angle
  const margin=(RADIUS+ring.width/2)/ring.radius
  let best=-1
  for(let i=0;i<120;i++){
    const factor=1+Math.ceil(i/2)*(i%2?.014:-.014)
    const speed=requested*factor
    let clearance=Math.PI
    for(let j=0;j<contacts.length-1;j++){
      const hit=contacts[j]
      const delta=hit.angle-exit.angle+(exit.time-hit.time)*speed
      clearance=Math.min(clearance,Math.acos(Math.cos(delta)))
    }
    if(clearance>best){
      best=clearance
      ring.speed=speed
    }
    if(best>=ring.gap+margin)break
  }
  ring.gap=Math.min(ring.gap,Math.max(margin,best-margin))
}

export function orbitSpeed(strength){return .5+1.5*strength}

// Layout, audio and export share the same collision timeline. Stretch all
// flights together so the last ring always opens two seconds before the end.
export function makeOrbitPlan(seconds,count,strength,direction,seed){
  const random=randomSource(seed)
  const rings=[],events=[],flights=[]
  const first=TAU*random()
  let p={x:0,y:0,vx:SPEED*Math.cos(first),vy:SPEED*Math.sin(first),time:0}
  const extra=Math.max(0,Math.round((seconds-2)*1.45)-count)
  const offset=random()
  for(let index=0;index<count;index++){
    const spin=direction==='clockwise'?1:direction==='counter'?-1:index%2?-1:1
    const radius=144+286*index/(count-1),width=count>=10?10:14
    const ring={radius,width,spin,gap:.39+random()*.12,contacts:[]}
    rings.push(ring)
    const bounces=1+Math.floor((index+1)*extra/count+offset)-Math.floor(index*extra/count+offset)
    for(let j=0;j<=bounces;j++){
      flights.push(p)
      const hit=collision(p,radius-width/2-RADIUS)
      const pass=j===bounces
      const event={...hit,index,type:pass?'break':'bounce',last:pass&&index===count-1}
      events.push(event)
      ring.contacts.push(event)
      const {x,y,time,angle}=hit
      let vx=p.vx,vy=hit.vy
      if(!pass){
        // Reflect the normal component. A spinning wall also carries the ball
        // a little along its tangent, keeping the successive chords varied.
        const nx=Math.cos(angle),ny=Math.sin(angle),speed=Math.hypot(vx,vy)
        const tangent=clamp(.80*(vy*nx-vx*ny)/speed+spin*(.18+.16*random()),-.80,.80)
        const inward=Math.sqrt(1-tangent*tangent)
        vx=speed*(-inward*nx-tangent*ny)
        vy=speed*(-inward*ny+tangent*nx)
      }
      p={x,y,vx,vy,time}
    }
  }
  const scale=(seconds-2)/p.time
  for(const segment of flights)segment.time*=scale
  for(const event of events)event.time*=scale
  for(const ring of rings){
    alignGap(ring,ring.contacts,ring.spin*(1.22+.56*random())*orbitSpeed(strength))
  }
  return {rings,events,flights,scale,seconds}
}

function ballAt(plan,t){
  const last=plan.events.at(-1)
  if(t>=last.time){
    // Let the escaped ball curl back to the starting point for the next loop.
    const u=clamp((t-last.time)/1.84,0,1)
    const distance=Math.hypot(last.x,last.y)*(1-smooth(u))+58*Math.sin(Math.PI*u)*Math.exp(-4*u)
    const angle=last.angle+plan.rings.at(-1).spin*TAU*(u*.85+u*u*.45)
    return {x:Math.cos(angle)*distance,y:Math.sin(angle)*distance}
  }
  let i=0
  while(i<plan.flights.length-1&&plan.events[i].time<=t)i++
  const p=plan.flights[i]
  return position(p,(t-p.time)/plan.scale)
}

const palettes={
  neon:['#090822','#232265','#31f5ff','#5476ff','#a655ff','#ff49b3','#ff8357'],
  sunset:['#1b071b','#61203e','#fff284','#ffb438','#ff663d','#ff3775','#ec58fc'],
  lagoon:['#021524','#07455b','#e2ff86','#43f4a8','#18e3d6','#2ab7ff','#726fff']
}

function glow(ctx,x,y,r,color){
  const light=ctx.createRadialGradient(x,y,0,x,y,r)
  light.addColorStop(0,color)
  light.addColorStop(1,color.slice(0,7)+'00')
  ctx.fillStyle=light
  ctx.fillRect(x-r,y-r,2*r,2*r)
}
function dot(ctx,x,y,r,color){
  ctx.fillStyle=color
  ctx.beginPath()
  ctx.arc(x,y,r,0,TAU)
  ctx.fill()
}
function arc(ctx,r,a,b,width,color){
  ctx.strokeStyle=color
  ctx.lineWidth=width
  ctx.beginPath()
  ctx.arc(0,0,r,a,b)
  ctx.stroke()
}
function drawRing(ctx,ring,time,color){
  const {radius:r,width,gap}=ring
  const rotation=ring.angle+(time-ring.time)*ring.speed
  const a=rotation+gap,b=rotation+TAU-gap
  arc(ctx,r,a,b,width*2.7,color+'12')
  arc(ctx,r,a,b,width*1.65,color+'25')
  arc(ctx,r,a,b,width,color)
  arc(ctx,r-width*.25,a,b,width*.24,'#ffffff6b')
  for(const end of [a,b]){
    const x=r*Math.cos(end),y=r*Math.sin(end)
    glow(ctx,x,y,width*2.1,color+'aa')
    dot(ctx,x,y,width*.41,'#ffffff')
  }
}
function shatter(ctx,ring,age,color,index){
  const random=randomSource(49+index)
  const fade=1-smooth(age/.73)
  ctx.save()
  ctx.globalAlpha=fade
  const pieces=28+index*3
  const step=(TAU-2*ring.gap)/pieces
  for(let i=0;i<pieces;i++){
    const a=ring.angle+ring.gap+step*(i+.5)+ring.spin*age*(.13+.48*random())
    const distance=ring.radius+age*(65+random()*260)
    const x=distance*Math.cos(a),y=distance*Math.sin(a)+age*age*214
    const spin=a+Math.PI/2+age*(random()-.5)*8
    const length=step*ring.radius*fade*(.16+.31*random())
    const dx=Math.cos(spin)*length,dy=Math.sin(spin)*length
    ctx.beginPath()
    ctx.moveTo(x-dx,y-dy)
    ctx.lineTo(x+dx,y+dy)
    ctx.lineWidth=ring.width*fade*(.3+.6*random())
    ctx.strokeStyle=i%6?color:'#ffffff'
    ctx.stroke()
  }
  ctx.restore()
}
function spark(ctx,event,age,color){
  const random=randomSource(event.index+77)
  const fade=1-smooth(age/.4)
  ctx.save()
  ctx.globalAlpha=fade
  glow(ctx,event.x,event.y,68,color+'bc')
  for(let i=0;i<12;i++){
    const a=event.angle+Math.PI+(random()-.5)*3.25
    const d=age*(90+random()*265)
    dot(ctx,event.x+d*Math.cos(a),event.y+d*Math.sin(a),1.5+random()*3.5,i%3?color:'#ffffff')
  }
  ctx.restore()
}

export class OrbitStudio {
  constructor(canvas){
    this.canvas=canvas
    this.ctx=canvas.getContext('2d',{alpha:false})
    const rand=randomSource(1067)
    this.dust=Array.from({length:104},()=>({x:1000*rand()-500,y:1780*rand()-890,r:.7+rand()*1.8}))
  }
  resize(width){
    this.canvas.width=width
    this.canvas.height=width*16/9
  }
  draw(c,time){
    const {ctx,canvas}=this
    const plan=c.plan,{rings,events}=plan
    const [base,haze,...colors]=palettes[c.theme]
    const color=i=>colors[Math.round(i*(colors.length-1)/(rings.length-1))]
    const end=time-c.seconds+2,reset=smooth((end-1)/.94)
    const passed=rings.filter(r=>r.time<=time).length
    const current=color(Math.min(passed,rings.length-1))
    ctx.save()
    const scale=canvas.width/1000
    ctx.setTransform(scale,0,0,scale,canvas.width/2,canvas.height/2)
    ctx.lineCap='round'
    ctx.fillStyle=base
    ctx.fillRect(-500,-890,1000,1780)
    glow(ctx,0,0,805,haze)
    for(const star of this.dust)dot(ctx,star.x,star.y,star.r,'#d7f0ff52')
    if(end>=0&&end<1)glow(ctx,0,0,750,current+'22')
    rings.forEach((ring,i)=>{
      if(time<ring.time)drawRing(ctx,ring,time,color(i))
      else if(time-ring.time<.73)shatter(ctx,ring,time-ring.time,color(i),i)
      if(reset>0){
        const opacity=smooth(reset*1.65-.65*i/(rings.length-1))
        ctx.save()
        ctx.globalAlpha=opacity
        ctx.scale(.8+.2*opacity,.8+.2*opacity)
        drawRing(ctx,ring,time-c.seconds,color(i))
        ctx.restore()
      }
    })
    for(const event of events){
      const age=time-event.time
      if(age>=0&&age<.4)spark(ctx,event,age,color(event.index))
    }
    const ball=ballAt(plan,time)
    const trail=reset>.5?colors[0]:current
    for(let i=30;i>0;i--){
      const t=time-i*.009
      if(t<0)continue
      const point=ballAt(plan,t),k=1-i/31
      ctx.globalAlpha=.6*k*k
      dot(ctx,point.x,point.y,RADIUS*k,trail)
    }
    ctx.globalAlpha=1
    glow(ctx,ball.x,ball.y,75,trail+'b0')
    glow(ctx,ball.x,ball.y,36,'#ffffffa8')
    dot(ctx,ball.x,ball.y,RADIUS,'#ffffff')
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    if(c.labels){
      const score=reset>.5?0:passed
      ctx.globalAlpha=Math.abs(1-2*reset)
      ctx.fillStyle='#ffffff'
      ctx.font='800 61px "Manrope Variable", sans-serif'
      ctx.fillText(score+' / '+rings.length,0,-632)
      const step=252/rings.length
      for(let i=0;i<rings.length;i++){
        ctx.fillStyle=i<score?color(i):'#ffffff3b'
        ctx.beginPath()
        ctx.roundRect(-126+i*step,-571,step-5,8,4)
        ctx.fill()
      }
    }
    const text=end<0||reset>.5?c.caption:c.ending
    if(text){
      ctx.globalAlpha=Math.abs(1-2*reset)
      ctx.font='800 66px "Manrope Variable", sans-serif'
      ctx.fillStyle='#ffffff'
      ctx.fillText(text,0,634,868)
    }
    ctx.restore()
  }
}
