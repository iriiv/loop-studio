import {meadow} from './blocks-meadow'
import {sakura} from './blocks-sakura'
import {mine} from './blocks-mine'
import {forge} from './blocks-forge'
import {blockSprite} from './block-items'

// The same procedurally drawn scenery is used for thumbnails, the editor,
// PNG snapshots, MP4 and the self-contained game. No network or image loader.
const scenes={
  meadow:{name:'Долина мельниц',paint:meadow,items:['tree','bee','mushroom'],mote:'#fff694',road:['#68443b','#86584a','#5e9b32','#d6ff61']},
  sakura:{name:'Сад сакуры',paint:sakura,items:['blossom','lantern','bird'],mote:'#ffc3de',road:['#5c2d4e','#894054','#ce5872','#ffbe89']},
  mine:{name:'Шахта кристаллов',paint:mine,items:['gem','pick','chest'],mote:'#90ffff',road:['#201c49','#393766','#4488ca','#5bffed']},
  forge:{name:'Лавовая крепость',paint:forge,items:['ember','torch','golem'],mote:'#ffce52',road:['#2f1837','#53283d','#e74712','#ffde49']}
}
export const blockRoute=Object.keys(scenes)
export const isBlock=id=>Object.hasOwn(scenes,id)
export const blockName=id=>scenes[id].name
export const blockIcon=id=>blockSprite(scenes[id].items[1])
const frac=n=>n-Math.floor(n)
const cache=new Map()
function layer(){
  const el=document.createElement('canvas')
  el.width=360;el.height=640
  const ctx=el.getContext('2d')
  ctx.imageSmoothingEnabled=false
  return ctx
}
function landscape(style){
  if(!cache.has(style)){
    let n=1809+blockRoute.indexOf(style)
    const random=()=>((n=Math.imul(n,1664525)+1013904223|0)>>>0)/4294967296
    const g=layer()
    const animate=scenes[style].paint(g,random)
    const particles=Array.from({length:78},()=>[random()*360,random(),random(),random()*6.28])
    cache.set(style,{sky:g.canvas,animate,particles})
  }
  return cache.get(style)
}
function wayside(g,scene,time,beat,pulse){
  for(const d of [-1,1]){
    const motion=beat*.32+(d===1?.55:0)
    for(let i=0;i<5;i++){
      const u=(frac(motion)+i)/5,z=(Math.exp(2.2*u)-1)/8.025
      const id=scene.items[((Math.floor(motion)-i)%3+3)%3]
      const air=id==='bee'||id==='bird'
      const x=180+d*(39+226*z),y=239+183*z
      const size=Math.round((16+126*z)*(1+.035*pulse))
      const lift=air?size*(.4+.15*Math.sin(time*4)):0
      g.globalAlpha=Math.min(1,u*8)
      g.fillStyle='#160e3559'
      g.fillRect(Math.round(x-size*.37),Math.round(y-size*.07),Math.round(size*.74),Math.ceil(size*.08))
      g.drawImage(blockSprite(id),Math.round(x-size/2),Math.round(y-size-lift),size,size)
    }
  }
  g.globalAlpha=1
}
let stage
export function drawBlocks(g,{style,time=0,beat=0,pulse=0,energy=0,props=false}){
  const scene=scenes[style],{sky,animate,particles}=landscape(style)
  const ctx=stage??=layer()
  ctx.save()
  ctx.drawImage(sky,0,0)
  animate?.(ctx,time,beat,pulse,energy)
  if(props)wayside(ctx,scene,time,beat,pulse)
  const petals=style==='sakura'
  for(const [x,start,r,a] of particles){
    const life=frac(start+time*(petals?.054:-.036)*(.6+r))
    const y=Math.round(life*640),u=Math.round(x+Math.sin(a+time*(1+r))*(petals?17:6))
    const size=Math.ceil(.65+r*2.2)
    ctx.globalAlpha=Math.min(1,life*10,(1-life)*8)*(.68+.23*Math.sin(a+time*2)+.09*pulse)
    ctx.fillStyle=scene.mote;ctx.fillRect(u,y,size,size)
    if(petals){ctx.fillStyle='#ff799e';ctx.fillRect(u+1,y+1,size,1)}
    else if(r>.84){ctx.fillStyle='#fff';ctx.fillRect(u+1,y-1,1,5);ctx.fillRect(u-1,y+1,5,1)}
  }
  ctx.restore()
  g.save();g.imageSmoothingEnabled=false
  g.drawImage(ctx.canvas,0,0,720,1280)
  g.restore()
}
export function drawPlacements(g,placements){
  if(!placements?.length)return
  g.save();g.imageSmoothingEnabled=false
  for(const {id,x,y,size} of placements)g.drawImage(blockSprite(id),x-size/2,y-size/2,size,size)
  g.restore()
}

// Project the seams of the slab bridge towards the same point as the notes.
export function blockRoad(g,style,beat,pulse){
  const [dark,face,rim,light]=scenes[style].road
  const width=y=>52+(y-458)*.69
  function band(a,b,left,right,color){
    g.fillStyle=color;g.beginPath()
    g.moveTo(360+width(a)*left,a);g.lineTo(360+width(a)*right,a)
    g.lineTo(360+width(b)*right,b);g.lineTo(360+width(b)*left,b)
    g.closePath();g.fill()
  }
  band(458,1280,-1,1,dark)
  for(let i=-1;i<14;i++){
    const pos=k=>458+870*(Math.max(0,k+frac(beat*.5))/13)**2
    const a=pos(i),b=pos(i+1),height=b-a
    if(height<1)continue
    for(const d of [-1,1]){
      band(a,b,d*.01,d*.918,face)
      band(a,a+height*.97,d*.018,d*.912,'#ffffff0d')
      band(a,b,d*.014,d*.88,d<0?'#ff357516':'#37c9ff1d')
      band(a,b,d*.89,d, rim)
      band(a,b,d*.89,d*.912,light)
      band(a,a+height*.08,d*.01,d,'#ffffff2e')
      band(b-height*.07,b,d*.01,d,'#1c123454')
      for(const [x,y,w] of [[.17,.25,.13],[.32,.58,.07],[.68,.4,.12],[.71,.65,.06]]){
        band(a+y*height,a+(y+.08)*height,d*x,d*(x+w),'#1615312b')
      }
    }
  }
  const fog=g.createLinearGradient(0,458,0,605)
  fog.addColorStop(0,light+'dc');fog.addColorStop(1,light+'00')
  band(458,605,-1,1,fog)
  const shade=g.createLinearGradient(0,840,0,1280)
  shade.addColorStop(0,'#130f2400');shade.addColorStop(1,'#0a0a2add')
  g.fillStyle=shade;g.fillRect(0,840,720,440)
  g.fillStyle=light;g.globalAlpha=.35+.4*pulse
  g.fillRect(310,456,100,5);g.globalAlpha=1
}

// Chunky, bevelled keys. Keep the hand colours and double-hit gold rim
// consistent with the other game modes.
export function blockKey(g,a,double,pad=false){
  const w=pad?112:91,h=pad?42:36
  const r=(x,y,w,h,col)=>{g.fillStyle=col;g.fillRect(x,y,w,h)}
  r(-w-5,-h-5,w*2+10,h*2+26,'#170e28')
  r(-w,-h,w*2,h*2+15,double?'#ffb617':a.shade)
  r(-w,-h,w*2,h*2+5,double?'#fff59c':pad?a.main:'#fff')
  r(-w+6,-h+6,2*w-12,h*2-7,pad?a.shade:a.low)
  r(-w+6,-h+6,2*w-18,h*2-16,pad?'#251e3a':a.main)
  r(-w+6,-h+6,2*w-12,6,a.light)
  r(-w+6,-h+6,6,h*2-16,a.light)
  if(pad)return
  const icon=a.hand==='L'?['0110110','1111111','1111111','0111110','0011100','0001000']:
    ['0001000','0011100','1111111','0111110','0011100','0110110','0100010']
  for(let j=0;j<icon.length;j++)for(let i=0;i<7;i++)if(icon[j][i]==='1'){
    const x=(i-3.5)*7,y=(j-3.5)*7
    r(x,y+5,7,7,a.shade);r(x,y,7,7,double?'#ffe865':'#fff')
  }
  for(const d of [-1,1]){
    r(d*57-7,-9,14,14,a.low)
    r(d*57-5,-11,10,10,a.light)
  }
}
