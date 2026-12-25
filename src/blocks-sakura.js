// One logical pixel is one texel. Paint the distant shore, then build the
// valley towards the viewer, one row of sunlit blocks at a time.
export function sakura(g,rng){
  const floor=Math.floor,abs=Math.abs
  const rand=n=>floor(n*rng())
  function px(x,y,w,h,col){
    g.fillStyle=col
    g.fillRect(Math.round(x),Math.round(y),Math.max(1,Math.round(w)),Math.max(1,Math.round(h)))
  }
  function bands(y0,y1,a,b){
    for(let y=y0;y<y1;y+=2){
      const t=(y-y0)/(y1-y0)
      const ch=n=>floor(((a>>n)&255)*(1-t)+((b>>n)&255)*t)
      px(0,y,360,2,'rgb('+ch(16)+','+ch(8)+','+ch(0)+')')
    }
  }
  function disc(x,y,r,color){
    for(let j=-r;j<r;j++){
      const dx=Math.round(Math.sqrt(r*r-(j+.5)**2))
      px(x-dx,y+j,dx*2,1,color)
    }
  }
  function halo(x,y,r){
    for(let n=4;n>0;n--)disc(x,y,Math.max(1,floor(r*n/4)),'#ffbd5826')
  }
  const rock=[
    ['#69e2ce','#346193','#263765'],['#55b7ac','#2b5476','#2c2a56'],
    ['#62b5bf','#344673','#231f4d'],['#7282b1','#424677','#2b214e']
  ]
  const moss=[
    ['#dafa81','#57c490','#22817e'],['#8fed98','#1fa88a','#16526c'],
    ['#5ad9ac','#1e9590','#264666'],['#3bb4a0','#267a84','#28355f']
  ]
  const bloom=[
    ['#fff0bc','#ffb9aa','#f57894'],['#ffcab2','#ff8f9f','#de5686'],
    ['#ffa7ac','#fb6998','#ae327a'],['#ff80a9','#d44389','#82296d'],
    ['#ef5b9c','#ad347e','#5c245f'],['#ad407f','#752663','#442253']
  ]
  // A front face, a shaded return, and a stepped top facing the light.
  function block(x,y,w,h,d,p,dir=1){
    x=Math.round(x);y=Math.round(y);w=Math.round(w);h=Math.round(h)
    d=Math.max(1,Math.round(d))
    for(let i=d;i>=1;i--){
      px(x+i*dir,y-i,w,1,p[0])
      px(dir>0?x+w+i-1:x-i,y-i+1,1,h,p[2])
    }
    px(x,y,w,h,p[1])
    if(w>=7&&h>=5)px(x,y,w,1,p[0]+'80')
  }
  function limb(x,y,u,v,w,col){
    const n=Math.max(1,Math.ceil(Math.max(abs(x-u),abs(y-v))/3))
    for(let j=0;j<=n;j++)px(x+(u-x)*j/n-w/2,y+(v-y)*j/n-w/2,w,w,col)
  }
  function tree(x,y,s,dir){
    const n=Math.max(2,Math.round(8*s))
    function branch(points,w){
      for(let i=2;i<points.length;i+=2){
        const a=x+dir*points[i-2]*s,b=y+points[i-1]*s
        const u=x+dir*points[i]*s,v=y+points[i+1]*s
        limb(a,b,u,v,w,'#382049')
        limb(a+dir*w*.32,b,u+dir*w*.32,v,w*.29,'#a3425e')
      }
    }
    branch([0,0,0,-18,7,-25,7,-49],n)
    branch([3,-23,-14,-30,-22,-42],n*.62)
    branch([6,-31,24,-31,32,-40],n*.56)
    branch([0,-4,-10,0],n*.55)
    const leaves=[
      [-24,-43,1.05],[32,-40,.87],[11,-42,1.14],[-6,-56,1.12],[17,-57,.94],[4,-68,.81]
    ]
    for(const [cx,cy,k] of leaves){
      const a=x+cx*dir*s,b=y+cy*s,z=k*s
      for(let row=2;row>=-1;row--){
        const len=row===1||row===0?5:3
        let left=a-(len*4+rand(3))*z
        for(let j=0;j<len;j++){
          const w=(7+rand(4))*z,h=(6+rand(5))*z
          const top=b+(row*6+rand(4)-2)*z
          const tone=Math.max(0,Math.min(5,row+1+(j===0?1:0)+rand(2)))
          block(left,top,w+1,h,2*z,bloom[tone],dir)
          if(s>.6){
            px(left+w*.3,top+1,w*.22,1.3*z,bloom[tone][0])
            if(rng()<.42)px(left+w*.65,top+h-2,2*z,2*z,bloom[tone][2])
          }
          left+=w
        }
      }
      for(let i=0;i<6;i++)px(a+(rand(40)-20)*z,b+(12+rand(13))*z,2*z,2*z,bloom[rand(4)][1])
    }
  }

  // The brightest area is offset from the spire, leaving the roof legible.
  bands(0,105,0x4e287a,0xe16894)
  bands(105,179,0xe16894,0xffba70)
  bands(179,230,0xffba70,0xffead1)
  halo(114,177,80)
  disc(114,177,26,'#fffbd0')
  for(let i=0;i<48;i++){
    const x=rand(412)-44,y=rand(181)
    px(x,y,rand(55)+8,1+rand(3),'#ffce9b66')
    if(i%3)continue
    const w=rand(35)+19
    px(x,y-3,w,5,'#f795a2')
    px(x+9,y-6,w/2,4,'#f795a2')
    px(x-4,y+1,w+12,2,'#ffdfa1')
  }
  for(let i=0;i<25;i++)px(rand(360),rand(132),1,1,'#fff5cb')
  for(const [x,y,w,color] of [[51,149,92,'#ca6683'],[259,142,88,'#db7484'],[338,161,59,'#bf587e']]){
    for(let i=-w;i<w;i+=4){
      const top=y+Math.max(0,floor((abs(i)/w-.1)*22))*4+rand(2)*2
      if(top>=228)continue
      px(x+i,top,4,229-top,color)
      if(top<y+15+rand(7))px(x+i,top,4,5+rand(6),'#ffb98d')
    }
  }
  for(let j=0;j<3;j++){
    for(let x=0;x<360;x+=4){
      const y=floor((179+j*15+9*Math.sin(x*.056+j)+8*Math.cos(x*.087)-abs(x-180)*.1)/4)*4
      const col=['#b45680','#7d4176','#443365'][j]
      px(x,y,4,229-y,col)
      if(rng()<.27){
        px(x,y-5,4,6,col)
        px(x+1,y-9,2,4,col)
      }
    }
  }

  // Bands of reflected sky between the turquoise banks.
  bands(228,321,0xffac84,0x48cbd0)
  bands(321,465,0x48cbd0,0x1769a0)
  bands(465,640,0x1769a0,0x202854)
  for(let i=0;i<1750;i++){
    const y=228+rand(412),x=rand(360)
    const depth=(y-228)/412
    const gold=abs(x-(137+depth*35))<rng()*(21+depth*56)
    px(x,y,2+rand(7+depth*21),1+rand(1+depth*3),gold?
      ['#fff4b88f','#ff7196b0','#ffcd9880'][i%3]:['#a5ffff54','#30277738','#32eae84d'][i%3])
  }
  // Island foundation and temple steps.
  for(let row=0;row<3;row++){
    for(let i=-5-row;i<5+row;i++){
      block(180+i*9,218+row*5,9,6,2,row===0?moss[0]:rock[rand(4)],i<0?1:-1)
    }
    px(164-row*2,222+row*5,32+row*4,5,'#924a66')
    px(164-row*2,222+row*5,32+row*4,2,'#ffd799')
  }
  for(const d of [-1,1]){
    tree(180+d*48,220,.44,d)
    tree(180+d*68,224,.34,-d)
  }
  const lights=[]
  function lantern(x,y,s){
    px(x-3*s,y-5*s,6*s,10*s,'#431943')
    px(x-4*s,y-3*s,8*s,6*s,'#fb3456')
    px(x-3*s,y-4*s,6*s,8*s,'#ff7334')
    px(x-2*s,y-3*s,4*s,6*s,'#ffed80')
    px(x,y+5*s,s,3*s,'#f7344e')
    halo(x,y,9*s)
    lights.push([x,y,s])
  }
  function tier(y,w,h){
    const inner=w-11
    // Dark recessed timber, luminous shoji and a vermilion balcony.
    px(180-inner,y,2*inner,h,'#551a43')
    for(let j=-inner+3;j<inner-4;j+=6){
      px(180+j,y+2,5,h-5,'#ff923b')
      px(180+j,y+4,5,h-8,'#fff3a0')
    }
    px(180-inner,y+6,2*inner,1,'#ba453f')
    for(const d of [-1,1]){
      for(const u of [inner,inner*.43]){
        px(178+d*u,y,4,h,'#b62646')
        px(179+d*u,y,1,h,'#ff814b')
      }
      lantern(180+d*(w-5),y+5,.63)
    }
    px(176-inner,y+h-4,2*inner+8,4,'#692044')
    px(176-inner,y+h-5,2*inner+8,2,'#ff3958')
    px(176-inner,y+h-6,2*inner+8,1,'#ffcb5a')
    for(let i=-inner-2;i<=inner+2;i+=6)px(180+i,y+h-7,2,6,'#e73346')
    // Each row of tiles rises at the corners.
    for(let i=-w;i<w;i+=2){
      const q=abs(i+1)/w
      const up=Math.max(0,floor((q-.72)*19))
      const top=y-14+Math.min(10,floor(q*14))-up
      const bottom=y-up
      px(180+i,top,2,bottom-top+3,'#43183f')
      px(180+i,top,2,bottom-top,i%6?'#be174c':'#8b2152')
      px(180+i,top,2,2,i<0?'#ff9272':'#fe4c87')
      px(180+i,bottom-1,2,1,'#ffcf6a')
      if(q>.94)px(180+i,top-3,2,5,'#fff09b')
    }
    px(176,y-14,8,3,'#ffb429')
    px(179,y-16,2,4,'#fff1a3')
  }
  tier(207,42,14)
  tier(188,33,12)
  tier(170,24,11)
  px(179,145,2,11,'#803752')
  for(let i=0;i<3;i++)px(177+i,153-3*i,6-2*i,2,'#f78828')
  px(179,141,2,8,'#fffacb')
  px(177,144,6,2,'#fffacb')
  halo(180,145,8)
  // Paired terraces grow into the foreground. A thin aqua lip separates
  // the dark cliff face from the water at each change of elevation.
  for(const d of [-1,1]){
    for(let row=0;row<15;row++){
      const u=row/14
      const y=Math.round(235+452*u**1.7)
      const side=64+u*36+Math.sin(row*1.3+d)*14
      const size=6+floor(u*20)
      const rise=9+floor(u*45)
      for(let x=side;x<204;x+=size){
        const left=180+d*x+(d>0?0:-size)
        const base=y+rand(Math.ceil(size*.6))
        const high=base-rise-rand(size)-Math.round((x-side)*.16)
        px(left-size*.3,base,size*1.7,size*.46,'#34eade')
        px(left-size*.3,base+2,size,1,'#fff4c8')
        for(let v=base;v>high;v-=size){
          block(left,Math.max(v-size,high),size,size+1,size*.35,rock[rand(4)],-d)
        }
        block(left,high,size,size*.47,size*.35,moss[rand(3)],-d)
        for(let i=0;i<4;i++){
          px(left+rand(size),high-3-rand(4),size*.15,4,i===0?'#ff8497':'#98e590')
        }
      }
    }
    tree(180+d*119,257,.93,-d)
    tree(180+d*161,322,1.5,-d)
    tree(180+d*119,425,1.22,-d)
    tree(180+d*171,525,1.83,-d)
    tree(180+d*124,640,1.55,-d)
    // Close overhanging branches framing the upper edge.
    tree(180+d*208,170,2.24,-d)
    tree(180+d*110,54,1.04,-d)
  }
  // Floating paper lanterns and their broken reflections.
  for(const [x,y,s] of [[153,261,.65],[214,292,.82],[129,348,1.1],[202,400,1.42],[160,484,1.75],[236,582,2.2]]){
    for(let j=0;j<8;j++){
      px(x-(2+rand(5))*s,y+(7+j*3)*s,(3+rand(7))*s,s,j%2?'#ffba5bae':'#ff708a8a')
    }
    px(x-6*s,y+4*s,12*s,2*s,'#311f52')
    lantern(x,y,s)
  }
  return (ctx,time,beat,pulse,energy)=>{
    ctx.save()
    for(const [x,y,s] of lights){
      ctx.globalAlpha=.3+.24*Math.sin(beat*1.6+x)+.3*pulse
      ctx.fillStyle='#fffcdc'
      ctx.fillRect(Math.round(x-s),Math.round(y-2*s),Math.ceil(2*s),Math.ceil(4*s))
      if(y>230){
        const offset=Math.round(4*Math.sin(time*3+x))
        ctx.fillRect(Math.round(x-3*s)+offset,Math.round(y+10*s),Math.ceil(s*7),1)
      }
    }
    ctx.restore()
  }
}
