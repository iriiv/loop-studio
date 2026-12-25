// The flooded jewel works. All shapes use integer scanlines, including the
// slanted crystal facets and the railway receding into the cavern.
export function mine(g,rng){
  const tau=Math.PI*2
  const floor=Math.floor,roll=n=>floor(rng()*n)
  const lamps=[],ripples=[],facets=[]
  function rect(x,y,w,h,color){
    g.fillStyle=color
    g.fillRect(floor(x),floor(y),Math.ceil(w),Math.ceil(h))
  }
  function poly(color,...points){
    const rows=points.filter((_,i)=>i%2)
    g.fillStyle=color
    for(let y=floor(Math.min(...rows));y<Math.max(...rows);y++){
      const scan=y+.5
      let left=Infinity,right=-Infinity
      for(let i=0,j=points.length-2;i<points.length;j=i,i+=2){
        const y1=points[j+1],y2=points[i+1]
        if((y1>scan)===(y2>scan))continue
        const x=points[j]+(scan-y1)*(points[i]-points[j])/(y2-y1)
        left=Math.min(left,x);right=Math.max(right,x)
      }
      if(right>left)g.fillRect(Math.round(left),y,Math.round(right)-Math.round(left),1)
    }
  }
  function ray(x,y,u,v,col,width=1){
    const d=Math.max(1,Math.ceil(Math.max(Math.abs(u-x),Math.abs(v-y))))
    g.fillStyle=col
    for(let i=0;i<=d;i++)g.fillRect(floor(x+(u-x)*i/d),floor(y+(v-y)*i/d),width,width)
  }
  function wash(y,b,...colors){
    const grad=g.createLinearGradient(0,y,0,b)
    colors.forEach((c,i)=>grad.addColorStop(i/(colors.length-1),c))
    rect(0,y,360,b-y,grad)
  }
  function glow(x,y,r,color,power=.55){
    const grad=g.createRadialGradient(x,y,0,x,y,r)
    grad.addColorStop(0,color)
    grad.addColorStop(.43,color+Math.round(power*255).toString(16).padStart(2,'0'))
    grad.addColorStop(1,color+'00')
    g.save();g.globalCompositeOperation='screen';g.globalAlpha=power
    rect(x-r,y-r,r*2,r*2,grad)
    g.restore()
  }
  // front, inward face, cap, rim
  const stone=[
    ['#0c1031','#16254f','#243966','#304971'],
    ['#0f1840','#213667','#395883','#4284ad'],
    ['#122455','#215481','#3186a1','#69dfdf'],
    ['#211946','#423372','#64519d','#a481ef'],
    ['#070d24','#111a3e','#21315d','#394c76']
  ]
  const wood=['#64374a','#361e37','#bb7156','#f0a774']
  const iron=['#29304c','#141a37','#5694ac','#a8e4ec']
  const aqua=['#2062b8','#0aacbd','#50ffe5','#ccfff8','#1488bb','#71fffa']
  const violet=['#5126ce','#9338ec','#e680ff','#ffe4ff','#762ff1','#ca77ff']
  function block(x,y,w,h,p,d,dir){
    const dx=dir*d
    poly(p[2],x,y,x+w,y,x+w+dx,y-d,x+dx,y-d)
    const u=x+(dir>0?w:0)
    poly(p[1],u,y,u+dx,y-d,u+dx,y+h-d,u,y+h)
    rect(x,y,w,h,p[0])
    rect(x,y,w,1,p[3])
    rect(x,y+h-1,w,1,'#05091c65')
    rect(u-(dir>0?1:0),y+1,1,h-2,'#989fff25')
    if(w>7&&h>6){
      rect(x+1,y+1,w-3,1,'#fff9ef16')
      for(let i=0;i<3;i++)rect(x+1+roll(w-4),y+2+roll(h-4),2,1+roll(2),i?'#bfceff0d':'#02061d48')
    }
  }
  function chain(x,y,h){
    for(let j=0;j<h;j+=5){
      rect(x-1,y+j,3,4,'#0b102a')
      rect(x-1,y+j,1,2,'#718ab7')
      rect(x,y+j+3,1,3,'#303d68')
    }
  }
  function lamp(x,y,s=1){
    glow(x,y,25*s,'#ff8735',.68)
    rect(x-5*s,y-7*s,10*s,14*s,'#2f1834')
    rect(x-4*s,y-5*s,8*s,10*s,'#ed732f')
    rect(x-3*s,y-5*s,6*s,9*s,'#ffcf55')
    rect(x-2*s,y-3*s,4*s,6*s,'#fff9ae')
    for(const k of [-1,1]){
      rect(x-6*s,y+k*6*s,12*s,2*s,'#6e4141')
      rect(x-4*s,y+k*6*s,8*s,1,'#efaa52')
    }
    rect(x-3*s,y-9*s,6*s,3*s,'#553549')
    glow(x,y,9*s,'#ffad32',.5)
    lamps.push([x,y,s])
  }
  function crystal(x,y,w,h,lean,p){
    const u=x+lean,v=y-h,shoulder=v+h*.26
    const l=x-w*.51,r=x+w*.49,a=u-w*.46,b=u+w*.48
    poly(p[0],l,y-3,a,shoulder,u,v,b,shoulder,r,y-4,x,y)
    poly(p[1],l,y-3,a,shoulder,u+1,shoulder+3,x+2,y)
    poly(p[2],a,shoulder,u,v,u+1,shoulder+4)
    poly(p[4],u,v,b,shoulder,u+1,shoulder+3)
    poly(p[2],u+1,shoulder+3,b,shoulder,x+2,y-4)
    poly('#ffffff50',a,shoulder,x-1,y-6,l,y-4)
    ray(a,shoulder,u,v,p[3])
    ray(a,shoulder,l,y-5,p[2])
    ray(u+1,shoulder+3,x+1,y-3,p[3])
    if(w>8){
      ray(u,v,b,shoulder,p[5])
      ray(a,shoulder,u+1,shoulder+3,p[3])
      rect(u-1,v,3,2,p[3])
      facets.push([u,v,roll(8)])
    }
  }
  function cluster(x,y,s,d,p){
    glow(x,y-25*s,55*s,p[4],.5)
    crystal(x-12*s*d,y-7*s,11*s,38*s,-10*s*d,p)
    crystal(x+8*s*d,y-4*s,14*s,46*s,16*s*d,p)
    crystal(x,y,16*s,63*s,4*s*d,p)
    crystal(x-9*s*d,y+1,9*s,22*s,-13*s*d,p)
    crystal(x+11*s*d,y+1,9*s,24*s,9*s*d,p)
    glow(x,y-12*s,23*s,p[5],.4)
  }

  g.save()
  g.imageSmoothingEnabled=false
  wash(0,640,'#070c25','#102652','#166993','#171747','#050b20')
  glow(186,192,167,'#1e95ba',.54)
  // Faint parallel shafts of light behind the supports.
  for(let i=0;i<14;i++){
    const x=99+roll(192),w=2+roll(24)
    poly('#65fffb0a',x,14,x+w,14,x+w-52,257,x-67,257)
  }
  for(let layer=0;layer<3;layer++){
    const col=['#153c69','#14315a','#101f47'][layer]
    for(let x=-3;x<364;){
      const width=5+roll(15),h=13+roll(48)+Math.abs(180-x)*.53
      const top=238-h+layer*22
      rect(x,top,width,244-top,col)
      rect(x,top,width,2,'#3da8b175')
      rect(x,top,width*.29,244-top,'#060e2544')
      x+=width
    }
  }
  for(let x=0;x<360;){
    const w=6+roll(13),h=40+roll(55)+Math.abs(x-180)*.19
    rect(x,0,w,h,'#0c1d43');rect(x,h,w*.6,5+roll(21),'#123055')
    rect(x,h-13,2,12,'#1a4261')
    x+=w
  }
  // The back wall spills into the lagoon below the bridge.
  wash(236,640,'#1e88a1','#16396e','#121e54','#0b1233','#070b1e')
  for(const x of [80,97,251,263]){
    const y=172+roll(40),w=9+roll(9)
    rect(x,y,w,255-y,'#218bb2')
    for(let k=0;k<7;k++){
      const u=x+roll(w)
      rect(u,y+roll(12),1+roll(3),245-y,k%2?'#6affe677':'#1466a8aa')
    }
    for(let k=0;k<19;k++)rect(x+roll(w+18)-10,244+roll(14),3+roll(11),1+roll(2),'#a4fff4aa')
    glow(x+5,249,33,'#34ddee',.47)
  }
  // Broken reflections radiate out from the central amethyst.
  for(let i=0;i<1450;i++){
    const y=242+roll(346),x=roll(360)
    const p=(y-242)/346
    const w=2+roll(9+26*p),dist=Math.abs(x+w/2-180)
    const inLight=dist<13+54*p&&rng()<.74
    const col=inLight?(rng()<.4?'#ffa9ff':'#a876ff'):rng()<.6?'#59e6f2':'#0b143c'
    g.globalAlpha=(.1+rng()*.55)*(1-.86*p)
    rect(x,y,w,1+roll(1+3*p),col)
    if(inLight&&y<431&&rng()<.18)ripples.push([x,y,w,rng()*tau])
  }
  g.globalAlpha=1
  glow(180,263,54,'#c554ff',.57)
  for(const x of [100,255])glow(x,301,82,'#17ccde',.35)

  // Terraced sides: irregular block courses descend into the water.
  for(const dir of [1,-1]){
    const p=dir===1?aqua:violet
    for(let row=0;row<31;row++){
      const y=8+row*21
      const edge=y<245?93+22*Math.cos(y*.027):y<475?48+32*Math.sin(y*.028):61+(y-475)*.34
      let x=0
      const size=edge+roll(22)
      while(x<size){
        const w=11+roll(19),h=17+roll(12),last=x+w>=size
        const a=dir===1?x:360-x-w
        const color=last?(dir===1?2:3):x<24?4:roll(2)
        block(a,y-7+roll(6),w,h,stone[color],4+roll(4),dir)
        if(last&&row%3===1){
          for(let j=0;j<4;j++){
            const s=3+roll(5)
            block(a+roll(w-s),y+roll(8),s,s,[p[0],p[1],p[2],p[3]],2,dir)
          }
          glow(a+w/2,y+5,24,p[4],.55)
        }
        x+=w
      }
    }
    for(const [x,y,s] of [[53,174,.87],[29,296,1.26],[43,388,1.44],[55,549,1.69],[21,637,1.12]]){
      const u=dir===1?x:360-x
      const v=y+(dir===1?0:roll(17)-8)
      block(floor(u-28*s),v,floor(56*s),floor(16*s),stone[dir===1?2:3],7,dir)
      cluster(u,v-3,s,dir,p)
      for(let i=0;i<5;i++)block(u-17*s+roll(32*s),v-1+roll(6),4+roll(9),4+roll(6),stone[roll(2)],3,dir)
    }
  }
  // Jagged ceiling overhang, with small ore veins catching the light.
  for(let row=0;row<3;row++){
    for(let x=-10;x<367;){
      const w=12+roll(23),h=26+roll(20)
      const y=30-21*row+Math.abs(180-x)*.17
      block(x,y,w,h,stone[row===0?1:4],5,x<180?1:-1)
      if(!row&&rng()<.43){
        const p=x<180? aqua:violet
        rect(x+3,y+h-5,w-7,3,p[1])
        rect(x+6,y+h-5,w/3,1,p[3])
        glow(x+w*.5,y+h-4,21,p[4],.5)
      }
      x+=w
    }
  }

  // Timber hoist, brass cap and hanging gem above a stone cradle.
  for(const dir of [1,-1]){
    const x=180-60*dir
    block(x-9,219,18,20,stone[1],5,dir)
    block(x-7,144,14,77,wood,4,dir)
    rect(x-4,149,2,68,'#b86846')
    rect(x+2,155,2,58,'#351e35')
    for(const y of [149,209])block(x-9,y,18,6,iron,3,dir)
    ray(x-3,167,x+26*dir-3,139,'#362039',7)
    ray(x-2,166,x+25*dir-2,139,'#b25a46',4)
    chain(x-17*dir,110,70)
    lamp(x-17*dir,181,.9)
  }
  block(101,139,158,11,wood,4,1)
  rect(104,142,150,2,'#db885b')
  for(const x of [117,151,201,235])block(x,137,7,15,iron,2,1)
  rect(176,142,8,14,'#ffaf50')
  rect(173,153,14,5,'#ffdc8c')
  block(148,225,64,15,stone[3],6,1)
  block(157,219,46,8,iron,4,1)
  rect(166,220,29,2,'#fd9dff')
  glow(180,186,65,'#8c30ff',.69)
  glow(180,193,36,'#ff66ed',.48)
  const gem=[
    ['#ffcdff',180,157,193,165,168,165],
    ['#cd6aff',168,165,193,165,203,179,157,179],
    ['#fff6ff',169,165,179,165,171,179,158,179],
    ['#8435eb',180,165,192,165,202,179,191,179],
    ['#7a30d9',157,179,203,179,180,212],
    ['#ffc7ff',157,179,171,179,180,212],
    ['#e368ff',171,179,191,179,180,212],
    ['#fdf0ff',171,179,180,165,191,179],
    ['#b753f1',171,180,180,190,191,180,180,210]
  ]
  for(const face of gem)poly(...face)
  ray(157,178,202,178,'#ffc5ff')
  ray(179,210,202,179,'#e6a3ff')
  glow(180,217,14,'#ec98ff',.83)
  facets.push([166,169,0],[189,182,2])
  for(let i=0;i<15;i++){
    const x=53+17*i
    block(x,234,17,8,wood,3,1)
    if(i%3===0)rect(x+4,237,2,2,'#ffb37e')
  }
  for(const x of [86,126,234,274]){
    block(x-4,228,8,29,wood,2,x<180?1:-1)
    rect(x-4,242,8,5,'#251e39')
  }

  // A foreground spur of the mine railway ends at the flooded shaft.
  for(const d of [-1,1]){
    ray(180+d*42,439,180+d*139,640,'#140f29',13)
    const x=180+d*91
    block(x-8,397,16,80,wood,5,-d)
    block(x-11,392,22,11,iron,4,-d)
    lamp(x,374,1.72)
    for(let k=0;k<56;k++){
      const t=k/56
      rect(x+d*103*t,417+32*t+18*Math.sin(Math.PI*t),3,3,'#ad714f')
    }
  }
  for(let i=0;i<11;i++){
    const y=438+9*i+1.13*i*i,h=8+2*i,w=45+.48*(y-438)
    poly(i%2?'#a56959':'#93554f',180-w,y,180+w,y,180+w+h*.5,y+h,180-w-h*.5,y+h)
    rect(180-w,y,2*w,1,'#ec9872')
    rect(180-w-h*.5,y+h,2*w+h,4,'#371d36')
    for(let j=0;j<8;j++)rect(180-w+roll(2*w-13),y+2+roll(h-3),4+roll(11),1,'#4e293e91')
  }
  for(const d of [-1,1]){
    const x=180+19*d
    for(const [offset,col] of [[0,'#11152a'],[-2,'#454565'],[-4,'#93adbc']]){
      poly(col,x-3,438+offset,x+3,438+offset,180+78*d+10,650+offset,180+78*d-10,650+offset)
    }
    ray(x,434,180+78*d,646,'#dfebde',2)
    for(let j=0;j<7;j++){
      const y=449+17*j+2*j*j
      rect(x+d*.28*(y-437)-4,y,8+floor(j*.6),3,'#28233b')
    }
  }
  g.restore()

  return (ctx,time,beat,pulse,energy)=>{
    ctx.save()
    const shimmer=.2+.12*(energy||0)+.12*(pulse||0)
    ctx.fillStyle='#ffebbd'
    for(const [x,y,s] of lamps){
      ctx.globalAlpha=.45+.21*Math.sin(7*time+x)
      ctx.fillRect(floor(x-s),floor(y-s),Math.ceil(2*s),Math.ceil(3*s))
    }
    ctx.fillStyle='#ffceff'
    for(const [x,y,w,a] of ripples){
      ctx.globalAlpha=shimmer*(.5+.5*Math.sin(2*time+a))
      ctx.fillRect(floor(x+3*Math.sin(time+a)),y,w,1)
    }
    ctx.fillStyle='#f7fff9'
    for(const [x,y,a] of facets){
      const k=Math.max(0,Math.sin(time*2+a))**12
      if(k<.1)continue
      ctx.globalAlpha=k*.82
      const r=Math.round(k*3)
      ctx.fillRect(floor(x)-r,floor(y),2*r+1,1)
      ctx.fillRect(floor(x),floor(y)-r,1,2*r+1)
    }
    ctx.restore()
  }
}
