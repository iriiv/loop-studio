import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

const TAU=Math.PI*2
const WIDTH=4.65,HEIGHT=2.64,BACK=-2.55,FRONT=1.62,LENGTH=FRONT-BACK
const FLOOR=-.48
const clamp=v=>Math.max(0,Math.min(1,v))
const smooth=t=>{t=clamp(t);return t*t*(3-2*t)}

// Each recipe repeats as the next layer rises through the slot.
const themes={
  sorbet:{sky:'#ffdece',floor:'#efbda9',colors:[0xff677c,0xffac55,0xffdc73,0x68d4bf,0x69b7ff,0xb38af5]},
  berry:{sky:'#ebdefa',floor:'#bfaed8',colors:[0xb57bfc,0xff87c0,0xffcee0,0x9578dd,0x684cb9,0xf163a5]},
  coast:{sky:'#cdf0ee',floor:'#9bc9d2',colors:[0x27baa8,0x87eaca,0xffe6a3,0x4abadd,0x3780d9,0x6365ce]}
}
function profile(x,pattern){
  const u=x/WIDTH*8
  if(pattern==='wave')return .068*Math.cos(TAU*u)
  if(pattern==='teeth')return .085*(4*Math.abs(u-Math.round(u))-1)
  return 0
}
function corrugate(geometry,pattern){
  const p=geometry.attributes.position
  for(let i=0;i<p.count;i++)p.setY(i,p.getY(i)+profile(p.getX(i),pattern))
  geometry.computeVertexNormals()
  return geometry
}

// Noise lives in the material coordinates so the grains travel with the cut.
function sandMaterial(){
  return new T.ShaderMaterial({
    side:T.DoubleSide,
    uniforms:{tint:{value:new T.Color()},edge:{value:-10}},
    vertexShader:`
      varying vec3 N,world;
      varying vec2 grain;
      void main(){
        N=normalMatrix*normal;
        grain=uv;
        world=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:`
      uniform vec3 tint;
      uniform float edge;
      varying vec3 N,world;
      varying vec2 grain;
      float noise(vec2 p){
        vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
        a+=dot(a,a.yzx+33.33);
        return fract((a.x+a.y)*a.z);
      }
      void main(){
        vec3 n=normalize(N)*(gl_FrontFacing?1.:-1.);
        float shade=.56+.57*max(dot(n,normalize(vec3(-.5,.87,.52))),0.);
        float grit=noise(floor(grain*365.));
        float fine=noise(floor(grain*658.));
        float seam=smoothstep(.0,.048,min(grain.x,1.-grain.x));
        float ao=1.-.33*exp(-abs(world.z-edge)*2.8);
        float speck=.78+.30*grit+.15*fine;
        vec3 color=tint*shade*speck*ao*(.76+.24*seam);
        color+=.15*smoothstep(.982,1.,grit);
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`
  })
}

// A ribbon is a swept cross-section. Its two broad faces, the spiral ends
// and both cut edges meet at the same sampled points.
class Ribbon {
  constructor(material){
    this.root=new T.Group()
    this.steps=96
    this.cols=64
    const indices=[],uv=[]
    const row=(this.cols+1)*2
    const connect=(a,b,c,d)=>indices.push(a,b,c,c,b,d)
    for(let i=0;i<=this.steps;i++){
      for(let j=0;j<=this.cols;j++){
        const k=i*row+j*2
        uv.push(j/this.cols,i/this.steps,j/this.cols,i/this.steps)
        if(i&&j){
          connect(k-row-2,k-row,k-2,k)
          connect(k-row+1,k-row-1,k+1,k-1)
        }
        if(i&&(j===0||j===this.cols)){
          const a=k+(j===0?0:1),b=k+(j===0?1:0)
          connect(a-row,b-row,a,b)
        }
        if(j&&(i===0||i===this.steps)){
          const a=k+(i===0?1:0),b=k+(i===0?0:1)
          connect(a-2,b-2,a,b)
        }
      }
    }
    const geo=this.geometry=new T.BufferGeometry()
    geo.setIndex(indices)
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geo.setAttribute('position',new T.BufferAttribute(new Float32Array(uv.length/2*3),3))
    const mesh=new T.Mesh(geo,material)
    mesh.frustumCulled=false
    this.root.add(mesh)
  }
  update(length,d,tightness,pattern){
    // Area swept out by the spiral equals the material removed from the slab.
    const pitch=d*(1.39-.35*tightness)
    const core=d*.55+.21*(1-tightness)+.035
    const radius=Math.sqrt(core*core+pitch*length/Math.PI)
    const angle=(radius-core)*TAU/pitch
    const p=this.geometry.attributes.position
    let k=0
    for(let i=0;i<=this.steps;i++){
      const u=Math.max(0,i-1)/(this.steps-1)
      const a=angle*u,r=radius-u*(radius-core)
      const cs=Math.cos(a),sn=Math.sin(a)
      for(let j=0;j<=this.cols;j++){
        const x=WIDTH*(j/this.cols-.5),h=profile(x,pattern)
        for(let side=0;side<2;side++){
          const dist=r+(side-.5)*d
          p.setXYZ(k++,x,h-dist*cs,i===0?LENGTH-length:-dist*sn)
        }
      }
    }
    p.needsUpdate=true
    this.geometry.computeVertexNormals()
    return radius+d/2
  }
}

function box(parent,material,w,h,d,r,x,y,z){
  const m=new T.Mesh(new RoundedBoxGeometry(w,h,d,4,r),material)
  parent.add(m)
  m.position.set(x,y,z)
  return m
}
const finish=(color,metalness=0,roughness=.38)=>new T.MeshStandardMaterial({color,metalness,roughness})

function makeBlade(scene){
  const blade=new T.Group()
  scene.add(blade)
  const steel=finish(0xc8d7e8,.70,.23),gold=finish(0xf5bd69,.66,.29)
  const grip=finish(0x263244,.13,.38),rim=finish(0x71809c,.75,.30)
  box(blade,rim,4.96,.21,.53,.065,0,.24,-1.34)
  box(blade,grip,5.08,.40,.48,.12,0,.47,-1.39)
  box(blade,gold,4.89,.038,.03,.014,0,.43,-1.146)
  for(const x of [-2.18,2.18]){
    const bolt=new T.Mesh(new T.CylinderGeometry(.085,.085,.025,20),gold)
    bolt.position.set(x,.67,-1.39)
    blade.add(bolt)
  }
  for(let i=-5;i<=5;i++)box(blade,rim,.043,.018,.24,.009,i*.125,.67,-1.39)
  const edge=new T.Mesh(new T.BoxGeometry(WIDTH,.04,1.26,64,1,1),steel)
  blade.add(edge)
  edge.position.set(0,.128,-.69)
  edge.rotation.x=.16
  return {blade,edge}
}

function crumbs(scene,count){
  const mesh=new T.InstancedMesh(new T.IcosahedronGeometry(.5,0),new T.MeshStandardMaterial({roughness:1}),count)
  mesh.frustumCulled=false
  scene.add(mesh)
  return mesh
}

export class SandCutter {
  constructor(environment,contact){
    const scene=this.scene=new T.Scene()
    scene.environment=environment
    scene.environmentIntensity=.46
    scene.add(new T.HemisphereLight(0xfffaf2,0xc0c7f5,1.02))
    const light=new T.DirectionalLight(0xfff6e8,1.63)
    light.position.set(-5,9,3)
    scene.add(light)
    this.camera=new T.OrthographicCamera(-1,1,1,-1,.1,80)
    const ivory=finish(0xfff5df,.04),dark=finish(0x49394d,.14)
    box(scene,dark,5.19,.25,4.77,.12,0,-.35,-.465)
    box(scene,ivory,5.39,.36,4.93,.16,0,-.19,-.465)
    box(scene,dark,4.84,.045,4.37,.022,0,.0,-.465)
    contact(scene,5.13,4.68,FLOOR,.61,.35,.29).position.z=-.465
    contact(scene,5.21,4.8,FLOOR-.01,.31,1.1,.38).position.set(.36,FLOOR-.01,-.74)
    this.rollShadow=contact(scene,WIDTH,1.18,FLOOR,.54,.52,.45)
    Object.assign(this,makeBlade(scene))
    this.ribbonMat=sandMaterial()
    this.ribbon=new Ribbon(this.ribbonMat)
    scene.add(this.ribbon.root)
    this.layers=[]
    this.flecks=crumbs(scene,520)
    this.piece=new T.Object3D()
    let seed=2175
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
    // Fixed particle attributes make the preview and the encoded frames match.
    this.dust=Array.from({length:520},()=>[rand(),rand(),rand(),rand(),rand()])
  }
  setup(c){
    const key=[c.pattern,c.strokes].join('-')
    if(this.key===key)return
    this.key=key
    for(const layer of this.layers){
      this.scene.remove(layer)
      layer.material.dispose()
    }
    this.layers[0]?.geometry.dispose()
    const geo=corrugate(new T.BoxGeometry(WIDTH,HEIGHT/c.strokes, LENGTH,64,1,1),c.pattern)
    this.layers=Array.from({length:c.strokes+1},()=>{
      const layer=new T.Mesh(geo,sandMaterial())
      this.scene.add(layer)
      return layer
    })
    this.edge.geometry.dispose()
    this.edge.geometry=corrugate(new T.BoxGeometry(WIDTH,.04,1.26,64,1,1),c.pattern)
  }
  scatter(t,z,y,radius){
    const {piece,flecks}=this
    let count=0
    const slicing=t>.1&&t<.69,fall=t>.786
    if(slicing||fall)this.dust.forEach(([a,b,c,d,e],i)=>{
      if(slicing&&i>=94)return
      let size,x,h,depth
      if(slicing){
        const u=(t*8+b)%1
        size=(.016+c*.052)*Math.sin(Math.PI*u)*smooth((.69-t)/.05)
        x=WIDTH*(a-.5)+.21*u*(d-.5)
        h=y+4*u*(1-u)*(.05+.35*e)
        depth=z-.1-u*(.12+.55*d)
      }else{
        const u=clamp((t-.786)/.214)
        size=(.06+.23*c)*smooth(u*5)*(1-smooth((u-.52)/.48))
        x=(WIDTH+u*.88)*(a-.5)
        h=FLOOR+size/2+radius*(.21+1.38*d)*(1-smooth(u*1.6))+.16*Math.abs(Math.sin(u*9))*e*(1-u)
        depth=z+(b-.5)*radius*(1.4+1.7*u)+u*.45
      }
      piece.position.set(x,h,depth)
      piece.rotation.set(a*6+t*8,d*8,e*6-t*5)
      piece.scale.setScalar(size)
      piece.updateMatrix()
      flecks.setMatrixAt(count++,piece.matrix)
    })
    flecks.count=count
    flecks.instanceMatrix.needsUpdate=true
  }
  draw(c,time,renderer,ctx){
    this.setup(c)
    const theme=themes[c.theme],n=c.strokes,d=HEIGHT/n
    const phase=time*n/c.seconds,index=Math.min(n-1,Math.floor(phase)),t=phase-index
    const u=clamp((t-.1)/.56)
    const cut=.56*u+.44*smooth(u)
    const feed=smooth((t-.765)/.235),lift=HEIGHT-d
    const z=BACK+LENGTH*cut
    const color=i=>{
      const step=(index+i)%n
      return theme.colors[n<=theme.colors.length?Math.floor(step*theme.colors.length/n):step%theme.colors.length]
    }
    this.layers.forEach((layer,i)=>{
      layer.position.set(0,lift-d*(i+.5-feed),(FRONT+BACK)/2)
      layer.material.uniforms.tint.value.setHex(color(i+1))
      layer.material.uniforms.edge.value=i===0&&t<.68?z:-10
      layer.visible=layer.position.y+d/2>-.01
    })
    const fall=clamp((t-.66)/.13),burst=smooth((t-.79)/.096)
    const roll=this.ribbon.root
    const radius=this.ribbon.update(cut*LENGTH,d,c.strength,c.pattern)
    const rollZ=z+(radius+.21)*smooth(fall*1.27)+.35*fall
    roll.visible=burst<1
    roll.rotation.x=(rollZ-z)/radius
    roll.scale.set(1+.045*burst,1-burst,.999+.1*burst)
    roll.position.set(0,lift+radius-(lift-FLOOR)*fall*fall-radius*burst,rollZ)
    this.ribbonMat.uniforms.tint.value.setHex(color(0))
    this.rollShadow.position.z=rollZ
    this.rollShadow.visible=fall>0&&t<.99
    this.rollShadow.material.uniforms.alpha.value=.56*fall*(1-smooth((t-.83)/.16))
    this.flecks.material.color.setHex(color(0))
    this.scatter(t,rollZ,lift+.086,radius)
    const rise=1-smooth(t/.1)+smooth((t-.675)/.105)
    this.blade.position.set(0,lift+1.2*rise,z-LENGTH*smooth((t-.77)/.23))
    this.blade.rotation.x=-.14*rise
    const cam=this.camera,az=.413,elev=.565,span=8.58
    cam.position.set(30*Math.sin(az)*Math.cos(elev),1.1+30*Math.sin(elev),30*Math.cos(az)*Math.cos(elev))
    cam.lookAt(0,1.1,0)
    cam.left=-span/2;cam.right=span/2;cam.top=span*8/9;cam.bottom=-cam.top
    cam.updateProjectionMatrix()
    renderer.render(this.scene,cam)
    const w=ctx.canvas.width,h=ctx.canvas.height
    const gradient=ctx.createLinearGradient(0,0,w*.5,h)
    gradient.addColorStop(0,theme.sky)
    gradient.addColorStop(1,theme.floor)
    ctx.fillStyle=gradient
    ctx.fillRect(0,0,w,h)
    ctx.drawImage(renderer.domElement,0,0)
    ctx.save()
    ctx.fillStyle='#322940'
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    ctx.font='800 '+w*.056+'px "Manrope Variable", sans-serif'
    if(c.labels){
      ctx.fillText((index+1)+' / '+n,w/2,h*.103)
      const step=w*.31/n
      for(let i=0;i<n;i++){
        ctx.globalAlpha=i<=index?1:.18
        ctx.beginPath()
        ctx.roundRect(w*.345+step*i,h*.135,step*.82,.009*w,.0045*w)
        ctx.fill()
      }
      ctx.globalAlpha=1
    }
    const text=time>=c.seconds-2?c.ending:c.caption
    if(text)ctx.fillText(text,w/2,h*.875,w*.87)
    ctx.restore()
  }
}
