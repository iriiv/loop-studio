// A stepped citadel above a basalt rift. All faces and highlights snap
// to the background's 360 × 640 pixel grid, including the moving ones.
export function forge(g,rng){
  const int=Math.round
  const rand=n=>Math.floor(rng()*n)
  function box(x,y,w,h,fill){
    g.fillStyle=fill
    g.fillRect(int(x),int(y),int(w),int(h))
  }
  function bands(y0,y1,step,...colors){
    const rgb=colors.map(s=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16)))
    for(let y=y0;y<y1;y+=step){
      const v=(y-y0)/(y1-y0)*(rgb.length-1),a=Math.floor(v)
      const t=v-a
      const channels=rgb[a].map((c,i)=>int(c*(1-t)+rgb[a+1][i]*t))
      box(0,y,360,step,'rgb('+channels.join(',')+')')
    }
  }
  const sparks=[],flows=[],slits=[]
  const cream='#fff8b4',amber='#ffad2d',hot='#ff6230'
  // Ember sky, broken solar disk and long, backlit cloud shelves.
  bands(0,232,3,'#1b102e','#4b1439','#ae2236','#ff5432','#ff973d','#ffdb63')
  for(let i=0;i<74;i++){
    const x=rand(360),y=rand(157)
    box(x,y,1+rand(2),1,'#ffca7780')
  }
  for(let y=-67;y<=65;y+=2){
    const w=int(Math.sqrt(Math.max(1,68*68-y*y))/2)*2
    box(180-w,171+y,w*2,2,'#ffb53e58')
    if(Math.abs(y)<51){
      const r=int(Math.sqrt(51*51-y*y)/2)*2
      box(180-r,171+y,2*r,2,y<-28?'#ffe26d':y<2?'#fff6a1':'#ffdc58')
    }
  }
  for(let i=0;i<37;i++){
    const y=rand(153),x=rand(450)-85
    if(y>99&&x>68&&x<226)continue
    const w=19+rand(82)
    box(x-14,y+3,w+22,1,'#ff894883')
    box(x,y,w,3,'#6b163467')
    box(x+w*.21,y-4,w*.62,6,'#64173865')
  }
  // Staggered silhouettes of the volcanic canyon behind the keep.
  for(let j=0;j<3;j++){
    for(let x=-5;x<366;){
      const w=4+rand(10+j*3)
      const y=int((200+j*12-Math.abs(x-180)*.48-rand(32))/3)*3
      const hue=['#ca3937','#90203b','#581b38'][j]
      box(x,y,w+1,238-y,hue)
      box(x+2,y-5,w-3,6,hue)
      box(x+(x<180?w-2:0),y+1,2,110,'#ff783b50')
      if(rng()<.4){
        box(x+2,y-10,2,5,hue)
        box(x+3,y+7,2,40,hot)
      }
      x+=w
    }
  }

  // Palette order: roof, shadow front, inward face, reflected fire, edge.
  const distant=['#903149','#3a1735','#75263c','#d34b32','#ff9951']
  const keep=['#994154','#21142e','#50203d','#aa3440','#ff9951']
  const cliff=['#67304b','#1d102c','#421b38','#a12b32','#ff6529']
  const rock=['#572c4e','#130e24','#321533','#85213a','#ff4e1a']
  // A block recedes towards the centre of the gorge. Draw the sloping
  // roof in horizontal spans and the nearer wall in vertical spans.
  function block(x,y,w,h,d,dir,p){
    const lift=Math.ceil(d*.5),edge=dir>0?x+w:x-1
    const [roof,face,side,heat,rim]=p
    for(let i=lift;i>0;i--){
      const dx=int(i*d/lift)*dir
      box(x+dx,y-i,w,1,i===lift?rim:roof)
      if(i>1&&i<lift&&rng()<.5)box(x+dx+rand(w*.6),y-i,1+rand(w*.3),1,'#ffb06f48')
    }
    box(x,y,w,h,face)
    box(x,y,w,1,heat)
    for(let i=0;i<d;i++){
      const u=edge+i*dir,v=y-Math.floor(i*lift/d)
      box(u,v,1,h,i===0?heat:side)
      const foot=int(h*(.14+.37*i/d))
      box(u,v+h-foot,1,foot,heat)
      box(u,v+h-2,1,2,rim)
      box(u,v,1,1,rim)
    }
    // Mineral veins, strata, and a thin rim of light at lava level.
    for(let i=0;i<w/4;i++){
      const a=x+rand(w-2),b=y+rand(h-3)
      box(a,b,1+rand(2),Math.min(2+rand(9),h+y-b),rng()<.5?'#09091b63':'#c7698632')
    }
    if(h>14){
      const step=Math.max(8,int(w*.65))
      for(let i=step;i<h;i+=step){
        box(x,y+i,w,1,'#0e0a2199')
        box(x+rand(w*.6),y+i+1,int(w*.39),1,'#ef819434')
      }
    }
    box(x,y+h-2,w,2,heat)
    box(dir>0?x+w-1:x,y+1,1,h-2,side)
  }

  // Broad lava river. Increasing pixel widths move the foreground closer.
  bands(220,640,4,'#ffed82','#ff9b24','#ff4819','#e22b1f','#932039','#ff4c12')
  for(let y=222;y<640;){
    const z=(y-222)/418,step=1+int(z*6)
    const centre=180+int(27*Math.sin((y-223)/37)*z)
    for(let i=0;i<11;i++){
      const x=centre+(rng()-.5)*(100+z*330)
      const w=4+rand(12+z*41),v=rng()
      box(x,y,w,step,v<.32?'#bc20248c':v<.64?'#ff6616':v<.87?'#ffad19':'#ffdc49')
      if(v>.76)box(x-int(w*.24),y+step,w*.55,Math.max(1,step-2),'#ffe765')
    }
    const w=5+rand(14+z*36),x=centre+rand(20+z*100)-w/2-z*49
    box(x,y,w,step,'#ffb421')
    box(x+2,y,w*.56,Math.max(1,step-1),y<321?cream:'#fff369')
    if(rng()<.45)sparks.push([x,y,w,step,rng()])
    y+=step
  }
  // Crust islands surrounded by yellow-hot fractures.
  const rafts=[
    [167,266,12],[201,299,21],[129,337,29],[227,359,26],[183,393,15],
    [97,432,48],[250,473,57],[145,500,30],[211,543,24],[84,569,58],
    [298,598,57],[190,629,69],[254,657,39]
  ]
  for(const [x,y,w] of rafts){
    const h=Math.max(3,int(w*.19))
    box(x-w*.2,y-2,w*1.4,4,amber)
    box(x-3,y-h-2,w+5,h+3,'#ffda48')
    block(x,y-h,w,h,Math.max(3,int(w*.45)),x>180?-1:1,cliff)
    box(x+w*.2,y-h-1,w*.41,1,hot)
    box(x+w*.2,y-1,2,2,amber)
  }

  function fall(x,top,w,bottom,visibleTo){
    box(x-2,top,w+4,bottom-top,'#db2721')
    box(x,top,w,bottom-top,'#ff7912')
    box(x+1,top,Math.ceil(w*.41),bottom-top,'#ffcb2b')
    box(x,top,w,2,cream)
    for(let i=0;i<w;i+=3){
      const h=rand((bottom-top)*.5)
      box(x+i,top+3,1,h,'#fff67b')
      box(x+i,bottom-h/2,1,h/2,'#ffea3f')
      flows.push([x+i,top,visibleTo,rng(),.64+rng()*.65])
    }
    box(x-w*.6,bottom-2,w*2.2,3,amber)
    box(x-2,bottom-4,w+5,4,cream)
    for(let i=0;i<9;i++)box(x-w*.5+rand(w*2),bottom-1-rand(8),2,2,amber)
  }
  function slit(x,y,h){
    box(x-2,y-2,5,h+4,'#170e26')
    box(x-1,y,3,h,hot)
    box(x,y+1,1,h-1,cream)
    slits.push([x,y,h])
  }
  // A raised terrace forms the mouth of the rift.
  for(let i=0;i<15;i++){
    const x=65+i*15,h=10+rand(16)
    block(x,216,15,h,4,x<180?1:-1,distant)
  }
  for(const dir of [-1,1]){
    const at=offset=>180+dir*offset
    // Arcaded walls and outlying watchtowers.
    block(at(74)-36,194,72,25,4,-dir,distant)
    for(let i=0;i<7;i++){
      const x=at(45+i*10)
      box(x-3,190,6,5,keep[1]);box(x-3,190,6,1,keep[4])
      box(x-3,204,7,15,'#170d28')
      box(x-1,202,3,15,'#170d28')
      box(x+dir*2,204,1,15,'#f3452b')
    }
    for(const [off,top,w] of [[95,177,16],[50,150,22]]){
      const x=at(off),l=x-w/2
      block(l,top+10,w,210-top,6,-dir,keep)
      block(l-2,top+6,w+4,8,6,-dir,keep)
      block(l+2,top,w-4,7,4,-dir,keep)
      block(l+5,top-6,w-10,6,3,-dir,keep)
      box(x-1,top-15,2,9,keep[1])
      box(x-1,top-16,2,3,cream)
      box(l-2,top+10,w+4,2,amber)
      for(const a of [-4,4])slit(x+a,top+18,off>80?8:14)
      block(l-2,top+35,w+4,5,4,-dir,keep)
      if(off<80)slit(x,top+44,14)
    }
    fall(at(73)-4,209,8,251,222)
  }

  // Concentric stepped stone voussoirs surround a luminous forge.
  function gate(radius,top,base,col){
    for(let j=0;j<5;j++){
      const r=radius-5*j
      box(180-r,top+20-5*j,r*2,base-top-20+5*j,col)
    }
  }
  gate(41,147,225,keep[1])
  gate(38,150,225,keep[2])
  gate(35,153,225,keep[1])
  gate(31,159,225,keep[3])
  gate(29,161,225,amber)
  gate(27,163,225,'#22102c')
  gate(24,169,225,'#ad212a')
  gate(22,171,225,'#ff5219')
  gate(21,174,225,'#ffab19')
  box(161,196,38,32,'#ffda37')
  box(163,205,34,24,'#fff68c')
  for(let j=0;j<6;j++){
    const w=30+j*5
    box(180-w/2,222+j*3,w,3,j%2?amber:'#fff289')
  }
  for(const dir of [-1,1]){
    const x=180+dir*33
    block(x-5,180,10,46,3,-dir,keep)
    block(x-7,176,14,6,3,-dir,keep)
    slit(x,186,21)
    block(x-8,214,16,12,4,-dir,keep)
    for(let j=0;j<3;j++)box(x-3,209+j*2,6,1,j%2?hot:amber)
  }
  for(let i=-4;i<=4;i++){
    const w=2*(4-Math.abs(i))+2
    box(180-w/2,155+i*2,w,2,i===0?cream:amber)
  }

  // Stacked side cliffs. The tallest columns frame the fortress instead
  // of covering the entrance or the live note lanes.
  for(const dir of [-1,1]){
    const outer=(x,w)=>dir<0?x:360-x-w
    for(let i=0;i<8;i++){
      const w=19,x=outer(i*18-9,w),y=164+i*10+rand(14)
      block(x,y,w,274-y+rand(7),9,-dir,cliff)
    }
    const drop=outer(64,11)
    fall(drop,212,11,277,245)
    for(const [edge,y,w,h,d] of [
      [107,243,19,51,11],[85,218,25,83,14],[51,255,36,87,20],
      [9,212,42,147,24],[-22,177,42,164,18],[96,294,25,38,14],
      [69,321,31,65,18],[28,332,40,87,23],[-20,301,51,130,27]
    ]){
      const dy=dir>0?rand(26)-9:0
      block(outer(edge,w),y+dy,w,h,d,-dir,cliff)
    }
    fall(outer(37,16),312,16,444,392)
    for(const [edge,y,w,h,d] of [
      [52,385,37,72,20],[5,421,53,111,24],[-35,365,62,161,29],
      [51,467,41,69,25],[16,500,57,122,37],[-27,452,56,189,31],
      [52,592,63,95,29],[-9,564,68,108,43]
    ]){
      const dy=dir>0?rand(39)-17:0
      block(outer(edge,w),y+dy,w,h,d,-dir,rock)
    }
  }
  return (ctx,time,beat,pulse=0,energy=0)=>{
    ctx.save()
    ctx.fillStyle=cream
    for(const [x,top,bottom,phase,speed] of flows){
      const y=top+int((time*speed+phase)%1*(bottom-top-10))
      ctx.fillRect(x,y,1,7)
      ctx.fillRect(x,y+9,1,1)
    }
    ctx.globalAlpha=.26+.42*pulse+.22*energy
    for(const [x,y,h] of slits)ctx.fillRect(x-1,y,3,h)
    for(const [x,y,w,h,phase] of sparks){
      const k=(phase+.28*time)%1
      ctx.globalAlpha=(1-Math.abs(k*2-1))*(.5+.45*pulse)
      ctx.fillRect(int(x+k*w*.4),y,int(w*.44),h)
    }
    ctx.restore()
  }
}
