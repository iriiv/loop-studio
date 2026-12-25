// Atmospheric layers for a 720 × 1280 scene. Every position is a function
// of song time, so scrubbing, playing and encoding share the same 16 s loop.
const tau=Math.PI*2
const fract=x=>x-Math.floor(x)
const smooth=x=>x*x*(3-2*x)
const mix=(a,b,t)=>a+(b-a)*t

function surface(w,h){
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  return canvas.getContext('2d')
}

// Bake only the density of the mist. Warping the fine layers with the
// coarser field gives the edges a soft, irregular, wind-swept contour.
function mist(random){
  const w=256,h=96,g=surface(w,h),pixels=g.createImageData(w,h)
  const field=Float32Array.from({length:64*64},random)
  const at=(x,y)=>field[(x&63)+64*(y&63)]
  function noise(x,y){
    const i=Math.floor(x),j=Math.floor(y),u=smooth(x-i),v=smooth(y-j)
    return mix(mix(at(i,j),at(i+1,j),u),mix(at(i,j+1),at(i+1,j+1),u),v)
  }
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const x=2*i/w-1,y=2*j/h-1
    const drift=noise(2*x+11,1.3*y+4)-.5
    const u=3*x+.3*noise(7*x,3*y),v=2*y+drift+.15*noise(5*x,6*y)
    const density=.53*noise(u,v)+.30*noise(u*2.2,v*2.8)+
      .12*noise(u*5,v*7)+.05*noise(u*13,v*18)
    const edge=(1-x*x)*(1-y*y)
    const alpha=edge*edge*Math.min(1,Math.max(0,(density-.24)*1.9))
    const k=4*(i+j*w)
    pixels.data[k]=191;pixels.data[k+1]=200;pixels.data[k+2]=203
    pixels.data[k+3]=Math.round(255*alpha)
  }
  g.putImageData(pixels,0,0)
  return g.canvas
}

function mote(soft){
  const g=surface(32,32)
  const blur=g.createRadialGradient(16,16,0,16,16,16)
  blur.addColorStop(0,'#e0e5e7')
  blur.addColorStop(soft?.33:.55,soft?'#e0e5e796':'#e0e5e7db')
  blur.addColorStop(1,'#e0e5e700')
  g.fillStyle=blur;g.fillRect(0,0,32,32)
  return g.canvas
}

function atmosphere(seed){
  let n=6441
  for(const ch of String(seed))n=Math.imul(n,31)+ch.codePointAt(0)
  const random=()=>((n=Math.imul(n,1664525)+1013904223|0)>>>0)/4294967296
  const veils=[mist(random),mist(random),mist(random)]
  const sharp=mote(false),soft=mote(true)
  const fog=Array.from({length:12},(_,i)=>{
    const near=i>=6
    return {
      image:veils[i%3],phase:random()*tau,
      x:(i%6)*157-50+random()*71,y:(near?684:600)+random()*(near?112:94),
      w:390+random()*230,h:91+random()*129,
      drift:near?84:43,alpha:near?.095:.13
    }
  })
  const snow=Array.from({length:138},(_,i)=>{
    const near=i>=123,z=near?.8+random()*.2:random()*.75
    const fall=near?1100+random()*500:410+z*850
    return {
      image:near?soft:sharp,phase:random(),sway:random()*tau,
      x:random()*980-130,y:random()*(1280+fall)-fall,
      radius:near?2.6+random()*2.3:.65+1.35*z,
      alpha:near?.12+random()*.11:.23+random()*.39,
      cycles:near?2:1,fall,drift:fall*(.08+random()*.16),z
    }
  })
  return {seed,fog,snow}
}

let current
export function drawAir(ctx,time,energy=0,seed=1){
  if(!current||current.seed!==seed)current=atmosphere(seed)
  const t=fract(time/16),angle=t*tau
  const opacity=ctx.globalAlpha
  // Keep loud accents from turning the fog into a visible pulse.
  const lift=1+.025*Math.min(1,Math.max(0,energy))
  ctx.save()
  for(const f of current.fog){
    const a=angle+f.phase
    const x=f.x+f.drift*Math.sin(a),y=f.y+7*Math.sin(2*a)+6*Math.cos(a)
    ctx.globalAlpha=opacity*f.alpha*lift*(.84+.16*Math.cos(a))
    ctx.drawImage(f.image,x-f.w/2,y-f.h/2,f.w,f.h)
  }
  for(const p of current.snow){
    // Each trajectory fades before it resets. Flakes closer to the lens
    // travel faster, move further in the wind and fall out of focus.
    const u=fract(t*p.cycles+p.phase)
    const a=angle+p.sway
    const y=p.y+p.fall*u+4*Math.sin(5*a)
    const x=p.x+(u-.5)*p.drift+(9+18*p.z)*Math.sin(2*angle+.6*p.sway)+6*Math.sin(5*a)
    if(x< -10||x>730||y< -10||y>1290)continue
    const life=smooth(Math.min(1,6*u,6*(1-u)))
    ctx.globalAlpha=opacity*p.alpha*life*(.87+.13*Math.sin(3*a))
    const r=p.radius
    ctx.drawImage(p.image,x-r,y-1.19*r,2*r,2.38*r)
  }
  ctx.restore()
}
