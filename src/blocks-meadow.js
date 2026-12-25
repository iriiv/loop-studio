// Paint the valley once at pixel resolution. Water, glints and the four
// sails are evaluated from song time, including when scrubbing backwards.
export function meadow(g,rng){
  const rect=(x,y,w,h,c)=>{
    g.fillStyle=c
    g.fillRect(Math.floor(x),Math.floor(y),Math.ceil(w),Math.ceil(h))
  }
  const pick=a=>a[Math.floor(rng()*a.length)]
  const band=(top,bottom,colors)=>{
    for(let y=top;y<bottom;y+=3){
      const p=(y-top)/(bottom-top)*(colors.length-1),i=Math.floor(p)
      const rgb=colors[i].map((n,k)=>Math.round(n+(colors[i+1][k]-n)*(p-i)))
      rect(0,y,360,3,'rgb('+rgb.join(',')+')')
    }
  }
  band(0,231,[[37,110,210],[53,182,241],[110,223,254],[254,245,179]])
  for(let i=0;i<7;i++)rect(270-14-i*6,148-14-i*6,28+i*12,28+i*12,'#fffda321')
  rect(257,135,26,26,'#fffddb');rect(261,138,19,20,'#ffffff')
  function cloud(x,y,s){
    for(const [a,b,w,h] of [[-31,-9,20,9],[-19,-17,43,17],[-12,-24,21,11],[21,-11,14,10],[28,-6,16,5],[-42,-3,12,2]]){
      rect(x+a*s,y+b*s,w*s,h*s,'#c3edf9')
      rect(x+a*s,y+b*s,w*s,(h-3)*s,'#fffeeb')
      rect(x+a*s,y+b*s,w*s,s,'#fff')
    }
    rect(x-20*s,y+4*s,23*s,s,'#edffff')
  }
  for(const p of [[44,59,1.8],[280,29,1.3],[185,99,.8],[24,148,1.2],[328,123,.94],[115,156,.5]])cloud(...p)
  for(let i=0;i<56;i++)rect(rng()*360,rng()*182,3+rng()*25,1,'#ffffff4c')
  for(let layer=0;layer<2;layer++){
    const pair=layer?['#598ea7','#72bec6']:['#82bcd5','#9bd4df']
    for(let i=0;i<39;i++){
      const x=i*10-10,y=196+layer*12+Math.round((Math.sin(i*.53+layer*4)*13+Math.cos(i*1.4)*5+rng()*9)/4)*4
      rect(x,y,11,55,pair[0]);rect(x,y,x<180?8:4,55,pair[1])
      rect(x,y,10,3,'#ceece7')
    }
  }
  band(224,640,[[117,242,218],[41,203,220],[27,150,207],[18,107,177],[23,68,138]])
  const ripples=[]
  for(let i=0;i<540;i++){
    const x=rng()*360,y=226+rng()*414,w=2+rng()*(y-188)*.072
    rect(x,y,w,1+rng()*(y-224)/230,pick(['#01699730','#b1ffff37','#0b4f9629','#69ffe331']))
    if(i%4===0)ripples.push([x,y,w])
  }
  const wood=['#b46937','#824135','#542c32']
  const grass=['#b4e843','#72bd3a','#369143']
  const cliff=['#b3794d','#8e593a','#60383a']
  const pine=['#7ac331','#45a940','#187447']
  // Block faces step up towards the light. Short broken stripes put
  // texture on the broad planes without softening the silhouettes.
  function block(x,y,w,h,p){
    x=Math.round(x);y=Math.round(y);w=Math.round(w);h=Math.ceil(h)
    const d=Math.max(2,Math.floor(w*.24)),dy=Math.ceil(d*.45)
    rect(x,y,w,h,p[1])
    for(let i=0;i<dy;i++){
      const off=Math.round(d*i/dy)
      rect(x+off,y-i,w,1,p[0])
      rect(x+off+w-1,y-i+1,2,h-1,p[2])
    }
    rect(x,y,w,1,'#fff8cc50')
    for(let i=0;i<w*h/52;i++){
      const u=1+rng()*(w-4),v=1+rng()*(h-3)
      rect(x+u,y+v,1+rng()*2,h>w?4:2,pick(['#16213023','#fffcab35']))
    }
  }
  function tree(x,y,s){
    block(x-4*s,y-42*s,8*s,42*s,wood)
    block(x-23*s,y-48*s,41*s,23*s,pine)
    block(x+2*s,y-51*s,19*s,20*s,grass)
    block(x-23*s,y-53*s,24*s,15*s,['#c2ea3e','#90c631','#429746'])
    block(x-12*s,y-66*s,26*s,17*s,pine)
  }
  function turf(x,y,w,h){
    block(x,y,w,h,cliff)
    block(x,y,w,Math.max(4,h*.18),grass)
    for(let i=1;i<w-2;i+=3){
      rect(x+i,y+2,3,rng()*h*.22,'#67b738')
      if(rng()<.52)rect(x+i,y-3-rng()*4,1,5,'#cdee38')
    }
  }
  for(const dir of [1,-1]){
    g.save()
    if(dir<0){g.translate(360,0);g.scale(-1,1)}
    for(let i=0;i<7;i++){
      const y=154+i*10+(dir===1?-4:3)+Math.round(rng()*14)
      turf(i*21-12,y,26,240-y)
      if(i%2===0)tree(i*21,y-2,.85-i*.078)
    }
    rect(0,172,65,76,'#57b6ae26')
    for(let i=0;i<7;i++)turf(i*24-18,221+i%3*4,28,24)
    g.restore()
  }
  // Waterfalls above the valley.
  const falls=[[64,188,12,62],[74,194,6,54],[304,185,15,63]]
  for(const [x,y,w,h] of falls){
    rect(x-2,y,w+5,h,'#178fa9');rect(x,y,w,h,'#4edeea')
    rect(x+2,y,2,h,'#b5ffff');rect(x-2,y-1,w+4,2,'#b9feff')
    for(let j=0;j<16;j++)rect(x-4+rng()*(w+6),y+h-3+rng()*5,4,3,pick(['#e0ffff','#78eeff','#b8f9fa']))
  }
  // Whitewashed timber mill, red shingles, doorway and a hanging flag.
  for(let i=0;i<6;i++)turf(122+i*18,222+Math.abs(3-i),21,10)
  for(let j=0;j<4;j++){
    const y=211-12*j,x=155+2*j,w=48-4*j
    block(x,y,w,12,['#ffeab1','#fff0c2','#c9824c'])
    rect(x,y,w,3,'#9c4d32')
    for(const a of [x+1,x+w-5])rect(a,y,3,12,'#763e30')
    for(const a of [x+7,x+w-12]){
      rect(a,y+4,5,7,'#713034')
      rect(a+1,y+5,3,5,'#fd9c36')
      rect(a+1,y+5,2,3,'#fffba6')
    }
  }
  rect(171,207,15,16,'#7a3931');rect(173,209,11,14,'#432d31')
  rect(181,216,2,2,'#ffdb67')
  for(let i=0;i<6;i++)block(153+i*4,175-4*i,51-i*8,5,['#ffb246','#d6492d','#8f2e32'])
  rect(179,143,2,11,'#4e3232');rect(181,143,13,6,'#e03c36');rect(191,145,6,5,'#ff7531')
  for(const [x,y,s] of [[95,235,.85],[129,226,.62],[231,230,.62],[257,244,.99]])tree(x,y,s)
  // Sloping banks surround the river all the way down to the front plane.
  for(const dir of [1,-1]){
    g.save()
    if(dir<0){g.translate(360,0);g.scale(-1,1)}
    for(let j=0;j<11;j++){
      const y=267+j*19+j*j*2,w=26+j*4
      const end=102-j*7+Math.sin(j*1.45+dir)*22
      for(let x=-60;x<end;x+=w){
        const v=y-11-Math.round(rng()*20)
        turf(x,v,w,38+j*6)
        if(x<32&&j%3===1)tree(x+10,v,1+j*.074)
        else for(let n=0;n<4;n++){
          const a=x+rng()*w,b=v-2,h=5+j
          rect(a,b-h,2,h,'#2c783d')
          const col=pick(['#fffbd9','#ffcd2d','#fa4f5b'])
          rect(a-h*.23,b-h-3,h*.58,3,col);rect(a,b-h-4,2,3,'#fffeb0')
        }
      }
    }
    g.restore()
  }
  return (ctx,time,beat,pulse)=>{
    const r=(x,y,w,h,col)=>{
      ctx.fillStyle=col;ctx.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h))
    }
    for(const [x,y,w,h] of falls)for(let i=0;i<9;i++){
      r(x+(i*7)%w,y+(i*11+time*43)%(h-6),1+i%2,5,'#eeffffab')
    }
    for(const [x,y,w] of ripples){
      if(x<146-(y-228)*.15||x>218+(y-228)*.15)continue
      const light=Math.sin(time*3+x)
      if(light>.3)r(x+light*3,y,light*w,1,'#caffffbd')
    }
    for(let i=0;i<4;i++){
      const a=i*Math.PI/2+time*.42+beat*.04,dx=Math.cos(a),dy=Math.sin(a)
      for(let v=-2;v<8;v++)for(let u=4;u<43;u++){
        if(v>0&&u<13)continue
        const col=v<1?'#593334':u>39||u%8===0?'#ba5631':v===7?'#f8b753':'#fffad4'
        r(179+dx*u-dy*v,185+dy*u+dx*v,2,2,col)
      }
    }
    r(174,180,12,12,'#4e3130');r(176,182,8,8,'#f6a938');r(178,184,4,4,pulse>.5?'#fff':'#fff7a3')
  }
}
