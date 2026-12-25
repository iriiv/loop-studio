// Hand rhythm backgrounds. All moving elements are functions of the song
// position, so stepping backwards and encoding at a different FPS agree.
import {palace,lights} from './winter-palace'
import {bakery} from './winter-bakery'
import {midnight} from './winter-midnight'
import {isWinter,present,cane,garland,fireworks} from './winter'
const TAU=Math.PI*2
const frac=x=>x-Math.floor(x)
function randomSource(seed){
  let state=2026
  for(const ch of String(seed))state=Math.imul(state,31)+ch.charCodeAt(0)|0
  return ()=>((state=Math.imul(state,1664525)+1013904223|0)>>>0)/4294967296
}
function layer(w,h){
  const canvas=document.createElement('canvas')
  canvas.width=Math.round(w*1.5)
  canvas.height=Math.round(h*1.5)
  const ctx=canvas.getContext('2d')
  ctx.scale(1.5,1.5)
  ctx.lineCap=ctx.lineJoin='round'
  return ctx
}
function stops(g,colors){
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color))
  return g
}
function vertical(c,top,bottom,...colors){
  return stops(c.createLinearGradient(0,top,0,bottom),colors)
}
function rect(c,x,y,w,h,r,fill){
  c.fillStyle=fill
  if(!r){c.fillRect(x,y,w,h);return}
  c.beginPath();c.roundRect(x,y,w,h,r);c.fill()
}
function oval(c,x,y,rx,ry,color,angle=0){
  c.fillStyle=color
  c.beginPath();c.ellipse(x,y,rx,ry,angle,0,TAU);c.fill()
}
function path(c,d,color,width=0){
  const p=typeof d==='string'?new Path2D(d):d
  if(width){c.lineWidth=width;c.strokeStyle=color;c.stroke(p)}
  else{c.fillStyle=color;c.fill(p)}
}
function place(c,x,y,s,fn,rotation=0){
  c.save();c.translate(x,y);c.rotate(rotation);c.scale(s,s)
  fn(c);c.restore()
}
function glow(c,x,y,r,color){
  const g=c.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00')
  rect(c,x-r,y-r,2*r,2*r,0,g)
}
const shineShape='M0 -1 Q.09 -.09 .69 0 Q.09 .09 0 1 Q-.09 .09 -.69 0 Q-.09 -.09 0 -1'
function shine(c,x,y,r,color){
  place(c,x,y,r,c=>path(c,shineShape,color))
}
function clouds(c,x,y,s,fill){
  place(c,x,y,s,c=>{
    path(c,'M-117 0 Q-111 -25 -80 -20 Q-73 -57 -36 -42 C-16 -102 57 -92 58 -41 Q93 -47 99 -17 Q137 -19 143 0Z',fill)
    oval(c,20,12,61,2.8,fill)
    oval(c,-70,18,21,2,fill)
  })
}
function candyTower(c,x,y,s,roof,wall){
  place(c,x,y,s,c=>{
    const cylinder=stops(c.createLinearGradient(-26,0,26,0),[wall,'#fff7dd',wall,'#a15ba4'])
    rect(c,-26,-92,52,96,10,cylinder)
    for(const h of [-65,-33]){
      rect(c,-10,h,20,26,9,'#ffe7bb')
      rect(c,-8,h,16,21,8,'#ad4d95')
      rect(c,-6,h+3,11,18,5,'#ffc349')
      rect(c,-5,h+4,5,14,3,'#fffcd5')
    }
    rect(c,-31,-91,62,12,6,'#fffabc')
    path(c,'M-36 -90 Q-12 -125 0 -149 Q13 -122 36 -90 Q10 -81 -36 -90',vertical(c,-145,-85,'#fff1da',roof,'#a62772'))
    path(c,'M-34 -90 Q-21 -79 -8 -90 Q4 -79 15 -90 Q26 -79 36 -90','#fff4e1',6)
    path(c,'M-19 -104 L-5 -127','#ffffffab',5)
    oval(c,0,-150,8,8,'#ec4379')
    oval(c,-2,-153,3,3,'#fff3cc')
  })
}
function candy(c,rng){
  rect(c,-30,0,780,1280,0,vertical(c,0,550,'#7844ce','#d37aff','#ffb672','#fff3bf'))
  glow(c,350,370,295,'#ffffe8e0')
  for(const [i,color] of ['#ff548b','#ffad5c','#fff1a6','#71e8c3','#75c6ff','#a580ff'].entries()){
    const arc=new Path2D();arc.arc(360,483,241-i*10,Math.PI,TAU)
    path(c,arc,color,11)
  }
  for(const [x,y,s] of [[75,262,.65],[660,320,.79],[141,386,.97],[532,420,.76],[20,445,1.4],[680,450,1.5]]){
    clouds(c,x,y,s,vertical(c,y-s*70,y,'#fffde7','#ffdfd6'))
  }
  for(let i=0;i<11;i++){
    const x=i*78-32,h=54+rng()*90
    oval(c,x,484,65,h,vertical(c,484-h,490,i%2?'#ffbbb3':'#76d9ed','#b87ad5'))
    oval(c,x-23,488-h*.8,8,h*.16,'#ffffff83',.36)
  }
  candyTower(c,300,457,.64,'#28c8d2','#f886b1')
  candyTower(c,422,457,.77,'#2cd5f2','#f582b2')
  candyTower(c,360,431,1.08,'#fd3d94','#f3aa80')
  rect(c,304,396,112,83,16,vertical(c,396,462,'#ffecc6','#ee789d'))
  for(let i=-3;i<=3;i++)oval(c,360+i*15,398,10,10,'#fff2de')
  rect(c,339,412,42,57,22,'#a54780')
  rect(c,344,416,32,56,17,'#ffcf63')
  glow(c,360,453,78,'#ffefaaff')
  shine(c,360,441,21,'#ffffff')
  rect(c,-30,462,780,818,0,vertical(c,462,1240,'#f9a2b1','#a263d7','#57319a','#372366'))
  for(let j=0;j<3;j++){
    for(let i=-1;i<=5;i++){
      const x=i*148+50*(j%2), y=505+105*j+Math.abs(x-360)*.09
      const fill=vertical(c,y-96,y+35,...[['#ffeac9','#f4a4bc'],['#99f7ec','#78adc9'],['#f7beee','#ac60b5']][j])
      oval(c,x,y,113,95,fill)
      for(let k=0;k<12;k++){
        oval(c,x+rng()*133-66,y-rng()*56-12,9,3,['#eb61a4','#fff7dc','#9361cd'][k%3],rng()*Math.PI)
      }
    }
  }
}
function city(c,rng){
  rect(c,-30,0,780,1280,0,vertical(c,0,516,'#120932','#3d1389','#bd278d','#ff875f'))
  glow(c,360,345,288,'#ff9185ce')
  c.save()
  c.beginPath();c.arc(360,348,122,0,TAU);c.clip()
  const sun=vertical(c,225,451,'#fffbd1','#ffb94b','#ff5e87','#ec2b9a')
  rect(c,220,220,280,100,0,sun)
  for(let i=0;i<10;i++)rect(c,220,322+15*i,280,14-i,0,sun)
  c.restore()
  for(let i=0;i<20;i++){
    const x=rng()*740-10,y=rng()*185+208
    rect(c,x,y,rng()*86,1+rng()*3,1,'#ffcbda55')
  }
  for(let j=0;j<3;j++){
    for(let x=-30;x<748;){
      const w=16+rng()*34
      const y=390+j*31-rng()*(48+Math.abs(x-360)*.31)
      const col=['#963d86','#53296f','#201641'][j]
      rect(c,x,y,w,515-y,1,col)
      if(rng()<.4)rect(c,x+w/3,y-32,2,32,0,col)
      const light=rng()<.5?'#ff638e':'#52e9fd'
      if(j===2){
        if(rng()>.3){
          rect(c,x+3,y+2,w-6,2,0,light)
          rect(c,x+2,y+2,2,493-y,0,light+'ab')
        }
        for(let row=y+9;row<479;row+=9){
          for(let xx=x+8;xx<x+w-4;xx+=8){
            if(rng()>.54)rect(c,xx,row,4,4,0,rng()<.5?light:'#fff4b1')
          }
        }
      }
      x+=w-1
    }
  }
  rect(c,-30,480,780,800,0,vertical(c,480,1190,'#39115e','#180f44','#080e29'))
  for(let i=0;i<95;i++){
    const x=rng()*760-20,y=480+rng()*178
    rect(c,x,y,10+rng()*55,1+rng()*4,1,i%2?'#e348a34c':'#4f75ea5d')
  }
  for(let x=-19;x<=19;x++)path(c,'M360 458 L'+(360+x*195)+' 1280','#d647fe77',1.6)
  glow(c,360,465,144,'#fff8a8cf')
}
function pine(c,x,y,s,snow=false){
  place(c,x,y,s,c=>{
    rect(c,-7,-45,14,47,4,'#392d47')
    for(let i=0;i<3;i++){
      place(c,0,-16-i*32,1-i*.2,c=>{
        path(c,'M0 -86 Q-23 -35 -55 -4 Q-59 3 -48 6 Q0 19 48 6 Q59 3 55 -4 Q23 -35 0 -86',
          vertical(c,-69,11,snow?'#2ddca9':'#54bc84',snow?'#104b64':'#065354'))
        if(snow)path(c,'M-49 -12 Q-43 4 -20 -4 Q-5 12 14 1 Q32 8 48 -11','#ddfcff',12)
      })
    }
    if(snow)for(let i=0;i<10;i++){
      const px=Math.sin(i*2.2)*(32-i*1.5),py=-29-i*10
      glow(c,px,py,12,'#ffd55aa8');oval(c,px,py,3.2,3.2,i%2?'#ffd06a':'#ff6289')
    }
  })
}
function snow(c,rng){
  rect(c,-30,0,780,1280,0,vertical(c,0,470,'#152351','#4842ab','#ebbbfb'))
  const aurora=new Path2D('M-30 32C141 296 326 14 465 72S679 14 750 52V-50H-30Z')
  path(c,aurora,vertical(c,-90,166,'#236ab800','#5cf6da31','#7efde2bc'))
  c.save();c.clip(aurora)
  for(let i=0;i<95;i++){
    const x=i*9-100
    path(c,'M'+x+' 173 l81 -175','#81e8ff19',2+Math.sin(i)*1.5)
  }
  c.restore()
  glow(c,360,307,187,'#fffbbca0')
  oval(c,360,307,80,80,vertical(c,230,390,'#ffffed','#ffdd96'))
  for(let i=0;i<9;i++){
    const x=350+rng()*99-45,y=311+rng()*90-45
    oval(c,x,y,5+rng()*10,5+rng()*7,'#ffc78e68')
  }
  for(let i=0;i<7;i++){
    place(c,i*120,493,.50+Math.abs(i-3)*.24+rng()*.19,c=>{
      path(c,'M-118 2L0 -183L127 0Z',vertical(c,-188,-7,'#a988cd','#514f99'))
      path(c,'M-64 -84L0 -183L60 -95L28 -106L20 -93L-6 -132L-42 -83L-41 -112Z','#e6dffa')
    })
  }
  for(let i=-1;i<27;i++)pine(c,i*30,472,.25+rng()*.57)
  rect(c,-30,458,780,822,0,vertical(c,458,1190,'#f6f9ff','#969fe7','#4a4e9f','#29316a'))
  for(let i=-1;i<9;i++){
    const x=i*93+35
    if(Math.abs(x-360)<56)continue
    place(c,x,474,.60+rng()*.40,c=>{
      rect(c,-40,-76,80,80,4,i%2?'#8c4e89':'#354479')
      rect(c,17,-114,14,46,2,'#70426c')
      path(c,'M-50 -74 L0 -127 L51 -74Z','#513364')
      path(c,'M-50 -75 L0 -127 L51 -75','#fffef1',12)
      for(const a of [-22,22]){
        for(const b of [-59,-30])rect(c,a-8,b,16,18,3,'#ffd774')
        glow(c,a,-38,33,'#ffb54983')
      }
      oval(c,0,-91,7,7,'#ffe598')
      oval(c,0,0,61,9,'#d5e7fe')
    })
  }
  pine(c,360,469,1.04,true)
  glow(c,360,332,47,'#fff3b5d7')
  shine(c,360,332,25,'#fffdeb')
  for(let i=0;i<11;i++)oval(c,rng()*720,510+rng()*280,156,43,'#e6f8fe38')
}
function forest(c,rng){
  rect(c,-30,0,780,1280,0,vertical(c,0,1080,'#052a40','#258789','#6eb86b','#0d4a56','#112d40'))
  glow(c,360,367,288,'#ffffb3')
  for(let i=-1;i<24;i++){
    const x=i*32+Math.sin(i)*28
    rect(c,x,-30,rng()*22+6,546,5,'#075c6051')
    for(let k=0;k<6;k++)oval(c,x+60*rng(),rng()*244,83,72,rng()<.5?'#096966':'#0d4c54')
  }
  for(let i=0;i<11;i++){
    const x=380+150*rng()
    path(c,'M'+x+' 132 l-225 455 h'+(12+rng()*64)+'Z',vertical(c,150,580,'#fffabf00','#fffabf4a','#fffabf00'))
  }
  for(let i=0;i<28;i++)pine(c,i*28,474,.34+.34*rng()+Math.abs(i-13)*.067)
  for(const dir of [-1,1]){
    c.save();c.translate(360,0);c.scale(dir,1)
    path(c,'M252 -5 Q300 270 161 485 L400 557 V-5Z',vertical(c,0,496,'#131337','#583556','#162e41'))
    path(c,'M288 388 Q352 87 149 -45','#452d4a',43)
    path(c,'M255 267 Q151 224 60 276','#57374e',18)
    for(let i=0;i<64;i++){
      const x=rng()*257+116,y=200+138*rng()-(365-x)*.26
      oval(c,x,y,12+26*rng(),8+rng()*19,['#208462','#0d5953','#073e47','#7fba4f'][i%4],rng()*3)
    }
    for(let i=0;i<3;i++){
      const x=125+42*i,y=308+28*Math.sin(2*i+dir)
      path(c,'M'+x+' 230 V'+y,'#3f3d35',1.7)
      rect(c,x-5,y-5,10,6,1,'#653847')
      glow(c,x,y+8,35,'#ffaf49dd')
      oval(c,x,y+8,6,11,'#fff2a6')
    }
    c.restore()
  }
  for(let i=0;i<52;i++){
    const x=rng()*780-30,y=440+Math.abs(360-x)*.3+rng()*110
    oval(c,x,y,95,55,vertical(c,y-58,y,'#7ebb56','#177660','#05545b'))
  }
  // A tiny illuminated cottage tucked into a mushroom stem.
  place(c,355,458,1.10,c=>{
    path(c,'M-53 0 Q-21 -31 -36 -105 L29 -104 Q23 -26 51 0Z',vertical(c,-102,5,'#a16b6d','#ffdb95','#f1a753'))
    rect(c,-16,-49,33,49,17,'#803253')
    rect(c,-11,-43,23,45,11,'#ffe88a')
    for(const x of [-20,20])oval(c,x,-65,7,7,'#fff5ab')
    path(c,'M-84 -99 Q-6 -215 81 -103 Q64 -75 -84 -99',vertical(c,-158,-92,'#ffb24f','#f75050','#992d51'))
    path(c,'M-84 -99 Q-35 -78 80 -102','#ffbb6b',7)
    for(const [x,y,r] of [[-39,-122,10],[7,-142,10],[42,-114,7],[0,-108,6]])oval(c,x,y,r,r*.75,'#fff5cc')
    glow(c,0,-19,72,'#ffe275ce')
  })
}

const tools={vertical,stops,path,glow,shine,place,pine,oval,rect,clouds}
function makeProp(style,index){
  const c=layer(204,264)
  c.translate(102,239)
  oval(c,0,1,63,12,'#14112e40')
  if(style==='candy'){
    const hue=['#ff3e89','#4ccfe2','#ac67f7'][index]
    if(index===1){
      path(c,'M-40 -111 L0 -4 L40 -111Z',stops(c.createLinearGradient(-35,0,39,0),['#bc6226','#ffdf8d','#e88c3a']))
      for(let k=0;k<5;k++){
        const y=-93+k*16,w=28-k*5
        path(c,'M'+(-w)+' '+y+' l'+(w*1.6)+' '+(w*1.1),'#b552376f',3)
      }
      for(const [y,r,col] of [[-121,55,hue],[-172,43,'#ff6399']]){
        oval(c,0,y,r,r,vertical(c,y-r,y+r,'#fff6d7',col,'#ad5da9'))
        for(let i=-2;i<3;i++)oval(c,i*19,y+r*.7,16,14,col)
        for(let i=0;i<8;i++)oval(c,Math.cos(i*3)*r*.72,y+Math.sin(i*7)*13,6,2,i%2?'#fff5a8':'#9160b8',i)
      }
      oval(c,0,-218,14,14,'#ec4062')
    }else{
      rect(c,-7,-152,14,151,5,'#fff6c8')
      rect(c,2,-152,4,151,2,'#e9abab')
      oval(c,0,-149,74,74,vertical(c,-215,-71,'#fff9e5','#ffd8a2','#d165a1'))
      const spiral=new Path2D()
      for(let j=0;j<=154;j++){
        const a=j*.1,r=3+a*4
        spiral.lineTo(r*Math.cos(a),r*Math.sin(a)-149)
      }
      path(c,spiral,hue,15)
      oval(c,-27,-188,28,10,'#ffffffb3',-.62)
      oval(c,48,-136,6,7,'#fffcdd')
    }
  }else if(isWinter(style)){
    if(style==='bakery'&&index===1)cane(c,tools)
    else if(index===0||style==='bakery'&&index===2)present(c,index,tools)
    else if(index===1){
      rect(c,-5,-149,10,148,4,'#352248')
      rect(c,-14,-34,28,37,6,'#423a60')
      glow(c,0,-158,101,'#ffbc5387')
      rect(c,-35,-191,70,78,6,'#2d2046')
      rect(c,-26,-181,52,59,4,vertical(c,-178,-121,'#fffed4','#ffc44e'))
      path(c,'M-43 -185 L0 -226 L43 -185Z','#403457')
      path(c,'M-43 -185 L0 -226 L42 -185','#ffffff',10)
      glow(c,0,-146,53,'#fff9a8bd')
    }else{
      pine(c,0,0,1.48,true)
      oval(c,0,-2,62,10,'#eaf3ff')
    }
  }else if(style==='forest'){
    const col=['#ff6f61','#65e6e6','#ffc24d'][index]
    glow(c,0,-118,98,col+'78')
    path(c,'M-27 0 Q-3 -47 -21 -112 L20 -114 Q9 -32 35 -4Z',vertical(c,-124,0,'#de8b5e','#ffeeb9','#4c937b'))
    oval(c,0,-107,76,29,'#ffe69b')
    path(c,'M-79 -109 Q-66 -201 0 -202 Q67 -201 79 -109 Q2 -91 -79 -109',vertical(c,-201,-97,'#ffefa0',col,'#804979'))
    path(c,'M-75 -106 Q0 -85 75 -106','#fff2b8',7)
    for(const [x,y,r] of [[-39,-151,14],[6,-178,12],[43,-144,9],[2,-123,10]])oval(c,x,y,r,r*.82,'#fff2d6')
    glow(c,0,-84,58,'#fcf88ba1')
    for(let i=0;i<7;i++)oval(c,(i-3)*18,-12,9,30,i%2?'#85de78':'#37b968',(i-3)*.4)
  }else{
    const col=['#46fdff','#ff4e9c','#c284ff'][index]
    rect(c,-7,-158,14,158,4,'#211139')
    rect(c,-7,-158,3,158,1,col)
    rect(c,-24,-23,48,24,4,'#28143e')
    glow(c,0,-154,100,col+'99')
    place(c,0,-156,.9,c=>{
      rect(c,-53,-53,106,106,18,col)
      rect(c,-46,-46,92,92,15,'#291441')
    },Math.PI/4)
    path(c,'M-26 -141 L0 -164 L26 -141 M-26 -165 L0 -188 L26 -165',col,9)
    glow(c,0,-157,52,col+'52')
  }
  return c.canvas
}

const themes={candy,neon:city,forest,snow,bakery,midnight,aurora:palace}
// Keep two layers resident while crossfading, also when seeking backwards.
const worlds=new Map()
let ribbon
function loadWorld(style,seed){
  const c=layer(760,1280),rng=randomSource(seed)
  c.translate(20,0)
  themes[style](c,rng,tools)
  const tint=vertical(c,700,1280,'#0a053800','#1109356b','#0b0a30e8')
  rect(c,-20,700,760,580,0,tint)
  const particles=Array.from({length:isWinter(style)?128:79},()=>({x:rng()*760-20,y:rng(),r:rng(),phase:rng()*TAU}))
  const props=[0,1,2].map(i=>makeProp(style,i))
  return {style,seed,sky:c.canvas,props,particles}
}
export function drawWorld(ctx,{style='candy',time=0,beat=0,pulse=0,energy=.5,seed=1}){
  if(!Object.hasOwn(themes,style))style='candy'
  const key=style+'-'+seed
  const current=worlds.get(key)||loadWorld(style,seed)
  worlds.delete(key);worlds.set(key,current)
  if(worlds.size>2)worlds.delete(worlds.keys().next().value)
  const {sky,props,particles}=current
  const c=ctx
  c.save()
  c.drawImage(sky,-20+6*Math.sin(beat*.14),0,760,1280)
  const snowing=isWinter(style),woods=style==='forest',cyber=style==='neon'
  if(style==='aurora'){
    if(!ribbon){
      ribbon=layer(880,325)
      ribbon.translate(80,0);lights(ribbon,tools)
    }
    c.save()
    c.globalCompositeOperation='screen'
    c.globalAlpha=.78+.09*Math.sin(time)+.1*energy
    c.drawImage(ribbon.canvas,-80+54*Math.sin(.55*time),29+10*Math.sin(time*.77),880,325)
    c.restore()
  }
  if(style==='midnight')fireworks(c,beat,energy,tools)
  const tint=woods?'#fffc91':cyber?'#ff66d8':'#fffedb'
  glow(c,360,437,138+energy*70,tint+Math.round(48+52*pulse).toString(16))
  // The floor and props travel outwards from the road's vanishing point.
  if(cyber)for(let i=0;i<16;i++){
    const z=frac(i/16+beat*.065)**2
    rect(c,-1,460+570*z,722,.7+4*z,0,'#f275eaa0')
  }
  for(const dir of [-1,1]){
    const motion=beat*(snowing?.32:.41)+(dir>0?.39:0)
    const phase=frac(motion)
    for(let i=0;i<6;i++){
      const t=(phase+i)/6
      const z=(Math.exp(t*2.8)-1)/15.44
      const x=360+dir*(44+625*z),y=471+545*z
      const scale=.096+z*1.91
      const sprite=props[((Math.floor(motion)-i)%3+3)%3]
      c.globalAlpha=Math.min(1,t*7)
      c.drawImage(sprite,x-102*scale,y-239*scale,204*scale,264*scale)
    }
  }
  c.globalAlpha=1
  for(const p of particles){
    const x=p.x+Math.sin(time*(.44+p.r)+p.phase)*(snowing?29:17)
    const y=frac(p.y+time*(snowing?.063:woods?-.025:-.011)*(.75+p.r))*1200
    const blink=.5+.5*Math.sin(p.phase+time*(1+p.r))
    const r=1+p.r*p.r*4.5+blink*p.r*2
    const ink=woods?'#fff583':'#fffef1'
    c.globalAlpha=(.24+.55*blink+.17*pulse)*Math.min(1,(1200-y)/145,y/70)
    if(woods||p.r>.85)glow(c,x,y,4*r,ink+'80')
    if(snowing&&p.r>.89)shine(c,x,y,r*1.65,ink)
    else if(snowing||woods||p.r<.62)oval(c,x,y,r*.62,r*.62,ink)
    else shine(c,x,y,r*(1.72+.5*pulse),ink)
  }
  if(snowing){
    c.globalAlpha=1
    garland(c,time,beat,pulse,tools)
  }
  c.restore()
}
