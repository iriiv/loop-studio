import {drawWorld} from './hand-world'
import {fadeGain} from './fades'
import {winterRoute,isWinter} from './winter'
import {drawAir} from './forest-air'
import {isBlock,blockRoute,drawBlocks,drawPlacements,blockRoad,blockKey,blockIcon} from './blocks'
import {gloveSprite} from './block-items'

const tau=Math.PI*2
const clamp=x=>Math.min(1,Math.max(0,x))
const ink='#261936'
const lanes=[
  {x:203,hand:'L',label:'LEFT',light:'#ffb5d3',main:'#ff487f',low:'#ae1655',shade:'#6c174f'},
  {x:517,hand:'R',label:'RIGHT',light:'#96fffa',main:'#18cbee',low:'#1769d5',shade:'#34348e'}
]
const styles={
  retreat:['#151a21','#565e66','#d8dad4','#989993'],
  candy:['#61367c','#b76392','#ffebc1','#fa7ea9'],
  forest:['#0b343b','#307777','#fffcb6','#80ecd4'],
  snow:['#323373','#798cd1','#ffffff','#ccefff'],
  bakery:['#71324c','#d28263','#fff5ce','#f05b62'],
  aurora:['#10365e','#348eb1','#edffff','#74ffdf'],
  midnight:['#291e52','#975279','#fff6bf','#ffb148'],
  neon:['#140e36','#402382','#ffdd87','#b284ff']
}
const route=['candy','forest','snow','neon']
const glove=new Path2D('M -36 51 Q -58 35 -60 5 L -67 -30 C -71 -48 -51 -54 -46 -36 L -40 -15 L -45 -61 C -47 -81 -21 -84 -20 -64 L -16 -25 L -16 -79 C -16 -100 11 -100 11 -79 L 12 -26 L 18 -67 C 21 -87 46 -82 43 -62 L 37 -12 C 48 -26 63 -39 74 -30 C 85 -21 79 -10 68 3 L 53 27 Q 47 40 36 51 Z')
const heart=new Path2D('M0 40 C-6 35 -50 6 -46 -16 C-43 -41 -14 -43 0 -23 C14 -43 43 -41 46 -16 C50 6 6 35 0 40 Z')
function star(n,r,inner){
  const path=new Path2D()
  for(let j=0;j<n*2;j++){
    const a=j*Math.PI/n-Math.PI/2,k=j%2?inner:r
    path.lineTo(Math.cos(a)*k,Math.sin(a)*k)
  }
  path.closePath()
  return path
}
const badge=star(5,44,24)
const glint=star(4,12,3.5)
function gradient(g,top,bottom,...cols){
  const a=g.createLinearGradient(0,top,0,bottom)
  cols.forEach((col,i)=>a.addColorStop(i/(cols.length-1),col))
  return a
}
function paint(g,fill,stroke,width=1){
  if(fill){g.fillStyle=fill;g.fill()}
  if(stroke){g.lineWidth=width;g.strokeStyle=stroke;g.stroke()}
}
function oval(g,x,y,w,h,fill,stroke,line){
  g.beginPath();g.ellipse(x,y,w,h,0,0,tau);paint(g,fill,stroke,line)
}
function box(g,x,y,w,h,r,fill,stroke,line){
  g.beginPath();g.roundRect(x,y,w,h,r);paint(g,fill,stroke,line)
}
function line(g,points,color,width){
  g.beginPath()
  for(const [x,y] of points)g.lineTo(x,y)
  paint(g,null,color,width)
}
function type(g,str,x,y,size,fill='#fff',stroke=null,width=0,max=660,align='center'){
  g.textAlign=align;g.textBaseline='middle';g.font='800 '+size+'px "Manrope Variable",sans-serif'
  if(stroke){g.lineWidth=width;g.strokeStyle=stroke;g.strokeText(str,x,y,max)}
  g.fillStyle=fill;g.fillText(str,x,y,max)
}
const pos=(side,y)=>360+side*(24+(y-460)*.3575)
function road(g,c,beat,pulse){
  const [dark,light,cream,accent]=styles[c.style]
  g.save()
  g.beginPath()
  g.moveTo(306,458);g.lineTo(414,458);g.lineTo(1030,1340);g.lineTo(-310,1340);g.closePath()
  g.clip()
  g.fillStyle=gradient(g,458,1280,light,dark,dark)
  g.fillRect(0,450,720,830)
  for(let i=0;i<2;i++){
    const s=i?1:-1,a=lanes[i]
    g.beginPath();g.moveTo(360,458);g.lineTo(360+s*50,458);g.lineTo(360+s*505,1250);g.lineTo(360,1250);g.closePath()
    paint(g,a.main+'25')
    line(g,[[360+s*51,458],[360+s*650,1325]],cream,10)
    line(g,[[360+s*44,458],[360+s*640,1325]],accent,9)
    line(g,[[pos(s,460),460],[pos(s,905),905]],a.light+'4d',3)
  }
  for(let j=0;j<12;j++){
    const z=(j+(beat%1+1)%1)/12
    const y=460+900*z*z
    line(g,[[0,y],[720,y]],'#ffffff22',.7+4*z)
    if(y<915)for(const s of [-1,1]){
      const x=360+s*(49+(y-460)*.69)
      if(isWinter(c.style)){
        const color=['#ffee88','#ff8a81','#a2ffed','#ffffff'][j%4]
        oval(g,x,y,9+19*z,6+13*z,color+'54')
        oval(g,x,y,3+10*z,2+6*z,color,'#fffbf4',1.8)
      }else oval(g,x,y,3+10*z,2+6*z,cream)
    }
  }
  line(g,[[360,460],[360,930]],'#ffffff55',3)
  g.fillStyle=gradient(g,458,560,cream+'99',cream+'00')
  g.fillRect(0,458,720,102)
  g.restore()
  const fog=g.createRadialGradient(360,457,1,360,457,87+pulse*16)
  fog.addColorStop(0,'#fffffff8');fog.addColorStop(1,cream+'00')
  g.fillStyle=fog;g.fillRect(244,340,232,234)
  g.fillStyle=gradient(g,899,1280,'#130a3200','#170c3599','#0e092bea')
  g.fillRect(0,899,720,381)
}
function emblem(g,lane,scale,fill){
  g.save();g.scale(scale,scale)
  g.fillStyle=fill;g.fill(lane.hand==='L'?heart:badge);g.restore()
}
function pad(g,a,hit,anticipation,blocks){
  g.save();g.translate(a.x,832)
  const k=1+.05*anticipation+.09*hit
  g.scale(k,k)
  if(blocks){
    blockKey(g,a,false,true)
    if(hit>.01){g.fillStyle=a.main;g.globalAlpha=hit;g.fillRect(-100,-31,200,60);g.globalAlpha=1}
    type(g,a.hand,0,0,45,'#fff',a.shade,6)
    g.restore()
    return
  }
  oval(g,0,14,127,55,'#17081e88')
  oval(g,0,6,121,51,a.shade,a.low,6)
  oval(g,0,0,120,51,gradient(g,-51,51,a.low,'#312451'),a.light,7)
  g.setLineDash([17,10]);oval(g,0,0,108,42,null,'#ffffffbd',3);g.setLineDash([])
  if(hit||anticipation){
    g.globalAlpha=clamp(hit+.48*anticipation)
    oval(g,0,0,115,48,a.light)
    g.globalAlpha=1
  }
  type(g,a.hand,0,1,45,'#fff',a.shade,6)
  g.restore()
}
function note(g,c,a,y,size,double,t){
  const x=pos(a.hand==='L'?-1:1,y)
  g.save();g.translate(x,y)
  g.scale(size,size)
  if(isBlock(c.style)){
    blockKey(g,a,double)
    g.restore()
    return
  }
  oval(g,0,9,94,30,'#19081873')
  const rim=double?'#ffe660':'#ffffff'
  box(g,-91,-40,182,74,34,a.shade,rim,4)
  box(g,-91,-52,182,72,33,gradient(g,-52,21,a.light,a.main,a.low),rim,5)
  box(g,-70,-45,140,21,11,'#ffffff52')
  g.translate(0,-16)
  if(c.style==='neon'){
    for(const dx of [-57,57])line(g,[[dx-9,-6],[dx,2],[dx+9,-6]],'#fff',5)
  }else if(c.style==='forest'){
    for(const dx of [-59,59]){
      g.save();g.translate(dx,0);g.rotate(.6*Math.sign(dx))
      oval(g,0,0,7,14,'#fdffd6');g.restore()
    }
  }else if(isWinter(c.style)){
    for(const dx of [-55,55])for(let j=0;j<3;j++){
      const u=12*Math.cos(j*Math.PI/3),v=12*Math.sin(j*Math.PI/3)
      line(g,[[dx-u,-v],[dx+u,v]],'#fff',4)
    }
  }else{
    for(const dx of [-61,61]){
      oval(g,dx,-6,6,6,'#fff9c5')
      oval(g,dx*.84,6,4,4,'#fff')
    }
  }
  g.rotate(.09*Math.sin(7*t))
  emblem(g,a,.67,a.shade);g.translate(0,-3)
  emblem(g,a,.62,double?'#ffed77':'white')
  g.restore()
}
function burst(g,a,age,power,style){
  if(age<0||age>.46)return
  const p=age/.46
  g.save();g.translate(a.x,832)
  g.globalAlpha=(1-p)**1.4
  if(isBlock(style))box(g,-110-55*p,-44-38*p,220+110*p,88+76*p,2,null,'white',10*(1-p))
  else oval(g,0,0,111+68*p,49+43*p,null,'white',11*(1-p))
  for(let j=0;j<15;j++){
    const angle=tau*j/15+age*.58
    const r=72+(83+(j%4)*12)*Math.sin(p*1.57)
    const x=Math.cos(angle)*r,y=Math.sin(angle)*r*.50-96*p+52*p*p
    g.save();g.translate(x,y);g.rotate(angle+5*p)
    const k=(.65+.7*power)*(1.12-p*.4)
    g.scale(k,k)
    g.fillStyle=[a.light,'white','#ffe483'][j%3]
    if(isBlock(style))g.fillRect(-6,-6,12,12)
    else if(j%3===0||isWinter(style))g.fill(glint)
    else if(j%2===0)box(g,-4,-10,8,20,3,g.fillStyle)
    else oval(g,0,0,6,6,g.fillStyle)
    g.restore()
  }
  g.restore()
}
function mascot(g,a,age,eta,beat,style){
  const right=a.hand==='R'
  const hit=age<0?0:Math.exp(-age*13),ready=clamp(1-eta/.21)
  const lift=15*ready+22*hit
  g.save()
  g.translate(a.x,1014+3*Math.sin(beat*tau)-lift)
  if(isBlock(style)){
    const size=Math.round(182+15*hit+8*ready)
    g.imageSmoothingEnabled=false
    if(right)g.scale(-1,1)
    g.drawImage(gloveSprite(right,age>=0&&age<.14),-size*.445,-size*.54,size,size)
    g.restore()
    type(g,a.label,a.x,1135,35,'#fff',ink,11)
    return
  }
  g.rotate((right?1:-1)*(.095+ready*.16-hit*.15))
  g.scale(right?-1:1,1)
  const k=1+.05*ready+.1*hit
  g.scale(k,k)
  g.translate(0,5);g.lineWidth=13;g.strokeStyle=a.shade;g.stroke(glove);g.translate(0,-5)
  g.lineWidth=11;g.strokeStyle=ink;g.stroke(glove)
  g.fillStyle=gradient(g,-86,54,'white','#fff9e5','#ffcd98');g.fill(glove)
  g.lineWidth=4;g.strokeStyle='#fff';g.stroke(glove)
  for(const x of [-33,27])oval(g,x,18,9,5,'#ff729b8c')
  for(const x of [-22,16]){
    if(age>=0&&age<.13)line(g,[[x-7,9],[x,2],[x+7,9]],ink,5)
    else{
      oval(g,x,5,6,9,ink)
      oval(g,x+2,2,2.3,2.3,'#fff')
    }
  }
  g.beginPath();g.arc(-3,12,7,0,Math.PI);paint(g,hit>.25?a.main:null,ink,3.5)
  box(g,-49,42,99,36,14,gradient(g,42,78,a.light,a.main,a.low),ink,6)
  for(let j=-33;j<=33;j+=11)line(g,[[j,51],[j,68]],'#ffffff4d',3)
  if(isWinter(style)){
    for(let x=-40;x<=40;x+=16)oval(g,x,43,10,7,'#d7e0ff')
    for(let x=-40;x<=40;x+=16)oval(g,x,40,10,7,'#fffcf4')
    for(const x of [-30,30]){
      g.save();g.translate(x,61);g.scale(.58,.58)
      g.fillStyle='#fff9ca';g.fill(glint);g.restore()
    }
  }
  emblemAt(g,a,0,59,.32)
  g.restore()
  type(g,a.label,a.x,1135,35,'#fff',ink,11)
}
function emblemAt(g,a,x,y,k){
  g.save();g.translate(x,y);emblem(g,a,k,'#fff');g.restore()
}
function clock(t){return Math.floor(t/60)+':'+String(Math.floor(t)%60).padStart(2,'0')}
function header(g,c,t,beat,pulse){
  const blocks=isBlock(c.style)
  box(g,54,92,612,120,blocks?4:35,'#110e3266')
  box(g,54,84,612,120,blocks?4:35,'#1b153bed','#ffffffdb',3)
  if(blocks){
    g.save();g.imageSmoothingEnabled=false
    g.drawImage(blockIcon(c.style),68,96,96,96)
    g.restore()
  }else{
    box(g,73,103,83,82,23,gradient(g,103,185,'#ff86ae','#8050ea'))
    for(let j=0;j<5;j++){
      const h=12+Math.abs(Math.sin(beat*2.7+j*1.22))*(21+18*pulse)
      box(g,88+11*j,144-h/2,7,h,4,'white')
    }
  }
  g.font='800 32px "Manrope Variable",sans-serif'
  let title=c.title
  if(g.measureText(title).width>445){
    const chars=Array.from(title)
    while(chars.length&&g.measureText(chars.join('')+'…').width>440)chars.pop()
    title=chars.join('')+'…'
  }
  type(g,title,178,124,32,'white',null,0,353,'left')
  type(g,clock(t)+' / '+clock(Math.round(c.seconds)),640,125,19,'#ece6ff',null,0,108,'right')
  box(g,179,159,456,11,6,'#51456b')
  const fill=g.createLinearGradient(179,0,635,0)
  fill.addColorStop(0,'#ff76a4');fill.addColorStop(.55,'#ffa6de');fill.addColorStop(1,'#56e9ff')
  const progress=456*clamp(t/c.seconds)
  box(g,179,159,Math.max(9,progress),11,6,fill)
  oval(g,179+progress,164.5,9,9,'white')
}
function confetti(g,t,final){
  if(t<0||t>(final?1.55:.8))return
  const p=t/(final?1.55:.8)
  g.save()
  g.globalAlpha=Math.min(1,(1-p)*3,p*16)
  const colors=['#ff669d','#ffe374','#fffdf3','#6cecf9']
  for(let i=0;i<(final?68:30);i++){
    const dir=i%2?1:-1
    const distance=((i*73)%101)/101
    const x=360+dir*(390-(120+distance*430)*p)
    const y=800+(i%5)*41-(950+(i%11)*118)*p+1520*p*p
    g.save();g.translate(x,y);g.rotate(i+t*(i%8+3))
    g.fillStyle=colors[i%4]
    if(i%3===0)g.fill(glint)
    else box(g,-5,-12,10,24,3,g.fillStyle)
    g.restore()
  }
  g.restore()
}
function backdrop(g,c,t,beat,pulse,energy){
  if(isBlock(c.style)){
    drawBlocks(g,{style:c.style,time:t,beat,pulse,energy,props:c.props&&!c.ambient})
    if(!c.ambient)blockRoad(g,c.style,beat,pulse)
    return
  }
  if(c.style==='retreat'){
    const img=c.art
    if(!img?.width||!img.height){
      g.fillStyle='#191e22';g.fillRect(0,0,720,1280)
      return
    }
    const k=Math.max(720/img.width,1280/img.height)
    g.drawImage(img,(720-img.width*k)/2,(1280-img.height*k)/2,img.width*k,img.height*k)
    drawAir(g,t,energy,c.seed)
    return
  }
  if(!c.art){drawWorld(g,{style:c.style,time:t,beat,pulse,energy,seed:c.seed});return}
  const img=c.art,k=Math.max(720/img.width,1280/img.height)*(1.03+.018*Math.sin(.8*t)+.006*pulse)
  g.drawImage(img,(720-img.width*k)/2,(1280-img.height*k)/2,img.width*k,img.height*k)
  g.fillStyle='#130e362b';g.fillRect(0,0,720,1280)
}

export class HandStudio{
  constructor(canvas){
    this.canvas=canvas
    this.g=canvas.getContext('2d')
  }
  resize(w){this.canvas.width=w;this.canvas.height=w*16/9}
  draw(c,time){
    const g=this.g
    const section=c.changes.filter(t=>time>=t).length
    const blocks=isBlock(c.style)
    const scenes=blocks?blockRoute:isWinter(c.style)?winterRoute:route
    const position=scenes.indexOf(c.style)+section
    if(section)c={...c,style:scenes[position%scenes.length]}
    const beat=(time-c.offset)*c.bpm/60
    const pulse=Math.exp(-((beat%1+1)%1)*6)
    const energy=c.energy[Math.min(c.energy.length-1,Math.floor(time*30))]||0
    const gain=fadeGain(time,c.seconds,c.fadeIn,c.fadeOut)
    g.save()
    g.setTransform(this.canvas.width/720,0,0,this.canvas.height/1280,0,0)
    g.lineJoin='round';g.lineCap='round'
    g.save()
    if(gain<1&&!c.ambient&&!blocks){
      const scale=1+.035*(1-gain)
      g.translate(360,640);g.scale(scale,scale);g.translate(-360,-640)
    }
    g.save();backdrop(g,c,time,beat,pulse,energy);g.restore()
    if(!c.ambient&&!blocks){
      g.save()
      if(c.style==='retreat')g.globalAlpha=.62
      road(g,c,beat,pulse)
      g.restore()
    }
    // Crossfade just the landscape. The targets, hands and score keep moving
    // on the original clock and stay sharp through the change of scenery.
    const since=time-c.changes[section-1]
    if((scenes===winterRoute||blocks)&&section&&since<.55){
      const buffer=this.transition??=document.createElement('canvas')
      if(buffer.width!==this.canvas.width){
        buffer.width=this.canvas.width;buffer.height=this.canvas.height
      }
      const layer=buffer.getContext('2d'),prev={...c,style:scenes[(position-1)%scenes.length]}
      layer.setTransform(buffer.width/720,0,0,buffer.height/1280,0,0)
      layer.lineJoin=layer.lineCap='round'
      backdrop(layer,prev,time,beat,pulse,energy)
      if(!blocks)road(layer,prev,beat,pulse)
      g.save()
      g.globalAlpha=1-fadeGain(since,1,.55,0)
      g.drawImage(buffer,0,0,720,1280)
      g.restore()
    }
    if(blocks)drawPlacements(g,c.placements)
    if(!c.ambient)this.playfield(g,c,time,beat,pulse,section,blocks)
    g.restore()
    if(gain<1){
      g.globalAlpha=1-gain
      g.fillStyle=c.ambient?'#0c0f12':'#0e092b'
      g.fillRect(0,0,720,1280)
    }
    g.restore()
  }
  playfield(g,c,time,beat,pulse,section,blocks){
    const travel=2.18-1.12*c.strength
    // Skip cues outside the visible window, even on long songs and seeks.
    let first=0,end=c.cues.length
    while(first<end){
      const middle=(first+end)>>>1
      if(c.cues[middle].time<time-1)first=middle+1
      else end=middle
    }
    let count=first,latest
    const ages=[Infinity,Infinity],next=[Infinity,Infinity],force=[0,0]
    for(;end<c.cues.length;end++){
      const cue=c.cues[end]
      if(cue.time>time+travel)break
      const age=time-cue.time
      if(age>=0){count++;latest=cue}
      lanes.forEach((a,i)=>{
        if(cue.hand!==a.hand&&cue.hand!=='B')return
        if(age>=0){ages[i]=age;force[i]=cue.power}
        else next[i]=Math.min(next[i],-age)
      })
    }
    if(c.performance){
      count=c.performance.hits
      latest=null
      for(let i=0;i<2;i++){
        ages[i]=Math.max(0,time-c.performance.last[i])
        force[i]=1
      }
    }
    lanes.forEach((a,i)=>pad(g,a,Math.exp(-ages[i]*10),clamp(1-next[i]/.25),blocks))
    for(let j=end-1;j>=count;j--){
      const cue=c.cues[j],left=cue.time-time
      const u=1-left/travel,p=u/(3-2*u),y=463+369*p
      g.save();g.globalAlpha=clamp(8*u)
      for(const a of lanes)if(cue.hand===a.hand||cue.hand==='B')note(g,c,a,y+16*p,.15+.91*p,cue.hand==='B',time)
      g.restore()
    }
    lanes.forEach((a,i)=>burst(g,a,ages[i],force[i],c.style))
    if(section)confetti(g,time-c.changes[section-1],false)
    confetti(g,time-c.seconds+1.55,true)
    const done=time>=c.seconds-2
    const text=done?c.ending:c.caption
    if(text){
      g.save()
      if(c.caption!==c.ending)g.globalAlpha=clamp(Math.abs(c.seconds-2-time)/.18)
      type(g,text,360,271,43,'#fff9e3',ink,10,600)
      g.restore()
    }
    if(latest&&time-latest.time<.27){
      const age=time-latest.time
      g.save();g.globalAlpha=clamp(1-(age-.12)/.15)
      const side=latest.hand==='B'?0:latest.hand==='L'?-1:1
      type(g,side===0?'BOTH!':side<0?'LEFT!':'RIGHT!',360+side*133,720-age*140,38,'#fff9b0',ink,10)
      g.restore()
    }
    lanes.forEach((a,i)=>mascot(g,a,ages[i],next[i],beat,c.style))
    if(c.labels){
      box(g,299,966,122,92,blocks?4:33,'#1b153be8','#ffffffa2',3)
      type(g,String(count),360,997,40+8*Math.exp(-Math.min(...ages)*13),'#ffe27e')
      type(g,'HITS',360,1033,17,'#ece8ff')
    }
    header(g,c,time,beat,pulse)
  }
}
