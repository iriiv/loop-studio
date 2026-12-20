import * as T from 'three'
import {PinBoard} from './pins'
import {Marbles} from './marbles'
import {SandCutter} from './sand'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js'

const generators={pins:PinBoard,marbles:Marbles}
const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x)
function curve(t,keys){
  for(let i=1;i<keys.length;i++){
    const [a,start]=keys[i-1], [b,end]=keys[i]
    if(t<=b)return start+(end-start)*smooth((t-a)/(b-a))
  }
  return keys.at(-1)[1]
}
function surface(color,roughness,metalness=0,extra={}){
  return new T.MeshStandardMaterial({color,roughness,metalness,...extra})
}
function machine(scene){
  // Y up. The top of the anvil is the zero plane for all grid levels.
  const head=new T.Group();scene.add(head)
  const ivory=surface(0xe3e4e6,.28,.08),steel=surface(0xb9c6d6,.27,.68)
  // A polished piston reflects long vertical studio light panels.
  const chrome=new T.ShaderMaterial({
    vertexShader:`varying vec3 N;void main(){N=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 N;void main(){
      float x=normalize(N).x;
      vec3 v=mix(vec3(.39,.48,.61),vec3(.85,.90,.97),smoothstep(-.9,-.35,x));
      v=mix(v,vec3(.47,.55,.69),smoothstep(-.35,.15,x));
      v+=.57*exp(-pow(abs((x+.48)*7.),4.))+.55*exp(-pow(abs((x-.8)*9.),2.));
      v+=.25*exp(-pow(abs((x+.86)*22.),2.));
      gl_FragColor=vec4(v,1.);
    }`
  }),dark=surface(0x23252e,.36,.15)
  const yellow=surface(0xffb719,.38)
  function add(parent,geo,mat,x,y,z){
    const m=new T.Mesh(geo,mat);parent.add(m);m.position.set(x,y,z);return m
  }
  const box=(parent,mat,w,h,d,r,...xyz)=>add(parent,new RoundedBoxGeometry(w,h,d,4,r),mat,...xyz)
  const ring=(mat,r,h,y)=>add(head,new T.CylinderGeometry(r,r,h,96),mat,0,y,0)
  box(scene,dark,5.8,.26,5.8,.10,0,-1.15,0)
  box(scene,ivory,6.2,.92,6.2,.14,0,-.64,0)
  box(scene,dark,6.05,.08,6.05,.024,0,-.165,0)
  box(scene,steel,6.14,.14,6.14,.045,0,-.07,0)
  for(let i=-4;i<=4;i++) box(scene,dark,.23,.39,.09,.04,.36*i,-.64,3.073)
  box(head,steel,6.14,.14,6.14,.05,0,.07,0)
  box(head,dark,6.04,.08,6.04,.023,0,.165,0)
  box(head,ivory,6.2,.68,6.2,.115,0,.52,0)
  ring(steel,1.20,.14,.91);ring(dark,.97,.23,1.04);ring(yellow,.98,.12,1.16)
  ring(chrome,.72,15,8.67)
  const shadow=contact(head,2.32,2.32,.862,.58,.13,1.14)
  shadow.position.z=-.03
  box(head,steel,4.99,.395,.056,.025,0,.52,3.096)
  box(head,dark,4.9,.32,.044,.02,0,.52,3.11)
  const stripe=new T.PlaneGeometry(.24,.314)
  const pos=stripe.attributes.position
  for(let i=0;i<pos.count;i++)pos.setX(i,pos.getX(i)+.7*pos.getY(i))
  for(let i=0;i<10;i++)add(head,stripe,yellow,(i-4.5)*.48,.52,3.134)
  for(const [parent,h] of [[head,.52],[scene,-.64]])for(const x of [-2.75,2.75]){
    for(const [r,z,mat,n] of [[.114,3.099,dark,24],[.092,3.12,steel,6],[.043,3.14,dark,6]]){
      add(parent,new T.CylinderGeometry(r,r,.033,n),mat,x,h,z).rotation.x=Math.PI/2
    }
  }
  contact(scene,5.78,5.78,-1.28,.73,.23,.20)
  const blur=contact(scene,5.85,5.85,-1.281,.44,1,.42)
  blur.position.x=.44;blur.position.z=-.52
  head.userData.contact=contact(scene,5.34,5.34,.002,.50,.23,.13)
  return head
}

// Analytic area shadows keep frame times predictable even at 4,096 instances.
function contact(parent,width,depth,y,opacity,soft,radius){
  const w=width+soft*5,d=depth+soft*5
  const mesh=new T.Mesh(new T.PlaneGeometry(w,d),new T.ShaderMaterial({
    uniforms:{dims:{value:new T.Vector2(w,d)},box:{value:new T.Vector2(width/2,depth/2)},soft:{value:soft},r:{value:radius},alpha:{value:opacity}},
    transparent:true,depthWrite:false,
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 v;uniform vec2 dims,box;uniform float soft,r,alpha;
    void main(){vec2 q=abs((v-.5)*dims)-box+r;
      float sd=length(max(q,0.))+min(max(q.x,q.y),0.)-r;
      gl_FragColor=vec4(.055,.078,.166,alpha*(1.-smoothstep(-soft,soft*1.6,sd)));}`
  }))
  mesh.rotation.x=-Math.PI/2;mesh.position.y=y;parent.add(mesh);return mesh
}
function cubeShape(segments){
  // Build a rounded box with extra horizontal rings on the large cubes.
  const sides=2*segments+1,rows=segments>=4?6:1
  const shape=new T.BoxGeometry(1,1,1,sides,2*segments+rows,sides)
  const coords=shape.attributes.position,normals=shape.attributes.normal
  const dir=new T.Vector3(),base=new T.Vector3()
  for(let i=0;i<coords.count;i++){
    for(let k=0;k<3;k++){
      const count=k===1?rows:1
      const u=Math.round((coords.getComponent(i,k)+.5)*(2*segments+count))-segments
      const v=Math.max(0,Math.min(count,u))
      base.setComponent(k,.68*(v/count-.5))
      dir.setComponent(k,u-v)
    }
    dir.normalize()
    base.addScaledVector(dir,.16)
    coords.setXYZ(i,base.x,base.y,base.z)
    normals.setXYZ(i,dir.x,dir.y,dir.z)
  }
  shape.deleteAttribute('uv')
  const g=mergeVertices(shape),p=g.attributes.position
  const shades=[]
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    // Rounded, slightly swollen sides, darker contact edges.
    const shade=(.61+.39*(y+.5))*(1-.13*Math.pow(Math.max(Math.abs(x),Math.abs(z))*2,8))
    shades.push(shade,shade,shade)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(shades,3))
  g.userData.rest=p.array.slice()
  g.userData.normal=g.attributes.normal.array.slice()
  shape.dispose()
  return g
}
// Rasterize the caption once for all frames.
let captionCache
export function captionCanvas(text){
  if(captionCache?.text===text && captionCache.loaded===document.fonts.status)return captionCache.canvas
  const canvas=document.createElement('canvas')
  canvas.width=960;canvas.height=112
  const g=canvas.getContext('2d',{willReadFrequently:true})
  let size=78
  g.font='800 '+size+'px "Manrope Variable", sans-serif'
  size=Math.min(size,Math.floor(size*942/g.measureText(text).width))
  g.font='800 '+size+'px "Manrope Variable", sans-serif'
  g.textAlign='center';g.fillStyle='white'
  const metrics=g.measureText(text)
  g.fillText(text,480,56+(metrics.actualBoundingBoxAscent-metrics.actualBoundingBoxDescent)/2)
  captionCache={text,canvas,loaded:document.fonts.status}
  return canvas
}
// The diagonal light edge uncovers the original image, not the sampled grid.
function revealImage(ctx,source,crop,side,progress){
  ctx.save()
  ctx.translate(ctx.canvas.width/2,ctx.canvas.height/2)
  ctx.scale(side,side)
  ctx.beginPath()
  ctx.rect(-.5,-.5,1,1)
  ctx.clip()
  const edge=-.85+1.7*progress
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(-2,-.5)
  ctx.lineTo(edge+.15,-.5)
  ctx.lineTo(edge-.15,.5)
  ctx.lineTo(-2,.5)
  ctx.closePath()
  ctx.clip()
  ctx.fillStyle='#fffbf2'
  ctx.fillRect(-.5,-.5,1,1)
  const fit=1/(crop?Math.min:Math.max)(source.width,source.height)
  const w=source.width*fit,h=source.height*fit
  ctx.imageSmoothingEnabled=true
  ctx.imageSmoothingQuality='high'
  ctx.drawImage(source,-w/2,-h/2,w,h)
  ctx.restore()
  if(progress<1){
    const glow=ctx.createLinearGradient(edge-.15,-.045,edge+.15,.045)
    glow.addColorStop(0,'#ffffff00')
    glow.addColorStop(.4,'#fff6d961')
    glow.addColorStop(.5,'#fffffff5')
    glow.addColorStop(.6,'#e5faff73')
    glow.addColorStop(1,'#ffffff00')
    ctx.fillStyle=glow
    ctx.fillRect(-.5,-.5,1,1)
  }
  ctx.restore()
}

export class Studio {
  constructor(canvas){
    this.canvas=canvas
    this.ctx=canvas.getContext('2d',{alpha:false})
    const renderer=this.renderer=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance'})
    const scene=this.scene=new T.Scene()
    const pmrem=new T.PMREMGenerator(renderer)
    const room=new RoomEnvironment()
    scene.environment=pmrem.fromScene(room,.028).texture
    scene.environmentIntensity=.45
    room.dispose();pmrem.dispose()
    scene.add(new T.HemisphereLight(0xfffbf6,0xbcd8ff,.52))
    function lamp(x,y,z,intensity,color){
      const l=new T.DirectionalLight(color,intensity)
      l.position.set(x,y,z);scene.add(l)
    }
    lamp(-6,9,6,1.40,0xfff4e5)
    lamp(7,4,5,.47,0xd4e6ff)
    lamp(4,6,-6,.38,0xffffff)
    this.animations={}
    this.press=new T.Group()
    scene.add(this.press)
    this.head=machine(this.press)
    this.camera=new T.OrthographicCamera(-1,1,1,-1,.1,100)
    this.shapes=[cubeShape(1),cubeShape(2),cubeShape(4),cubeShape(7)]
    this.mats={
      jelly:new T.MeshPhysicalMaterial({vertexColors:true,clearcoat:.74,clearcoatRoughness:.16,roughness:.26}),
      matte:surface(0xffffff,.82,0,{vertexColors:true}),
      metal:surface(0xffffff,.23,.78,{vertexColors:true,envMapIntensity:1.55})
    }
    this.matrix=new T.Matrix4()
    this.resize(canvas.width)
  }
  resize(w){
    this.canvas.width=w;this.canvas.height=w*16/9
    this.renderer.setSize(w,this.canvas.height,false)
  }
  grid(level){
    if(level===this.level)return
    if(this.gridMesh){
      this.press.remove(this.gridMesh);this.gridMesh.dispose()
    }
    const {n,colors}=this.level=level
    const mesh=this.gridMesh=new T.InstancedMesh(this.shapes[n<=4?3:n<=8?2:n<=16?1:0],this.mats.jelly,n*n)
    mesh.frustumCulled=false
    const color=new T.Color()
    colors.forEach((v,i)=>mesh.setColorAt(i,color.set(v)))
    this.press.add(mesh)
  }
  drawPress(c,index,t,end,orbit){
    const period=(c.seconds-2)/c.strokes
    // Split under the closed plate. The next stroke starts with this same grid.
    const level=c.levels[index+(t>=.53?1:0)],n=level.n
    this.grid(level)
    const rest=size=>Math.max(.9,3/size**.7)
    const open=5.95,h=rest(c.levels[index].n),after=rest(n)
    const closed=h*(1-c.strength)
    const ram=curve(t,[[0,open],[.12,open],[.40,h],[.53,closed],[.59,closed],[.70,Math.max(closed,after*1.16)],[.81,open]])
    this.head.position.y=ram+10*smooth(end/.24)
    this.head.visible=end<=.24
    const compression=curve(t,[[0,0],[.4,0],[.53,1],[.59,1],[.70,0]])
    const height=curve(t,[[0,h],[.40,h],[.53,closed],[.59,closed],[.70,after*1.11],[.78,after*.94],[.86,after*1.03],[.92,after]])
    const cell=5.4/n
    const width=cell*(curve(t,[[0,.87],[.59,.87],[.7,.83],[.78,.898],[.86,.86],[.92,.87]])+
      .13*c.strength*compression+.114*orbit)
    const mesh=this.gridMesh,m=this.matrix
    // With no gap the plates touch. Never upload a singular instance scale.
    mesh.visible=height>1e-5
    mesh.material=this.mats[c.material]
    const contact=this.head.userData.contact
    const radius=(n===1?.71:n===2?.37:.11)
    contact.visible=height>.002
    contact.material.uniforms.r.value=radius
    contact.material.uniforms.box.value.setScalar((cell*(n-1)+width)/2-.035)
    contact.material.uniforms.alpha.value=.47+.12*compression
    const flex=c.strength*(compression+.24*curve(t,[[0,0],[.7,0],[.78,1],[.87,0]]))
    const g=mesh.geometry
    if(n<=8&&g.userData.flex!==flex){
      g.userData.flex=flex
      const {rest,normal}=g.userData
      const p=g.attributes.position,q=g.attributes.normal
      for(let j=0;j<p.count;j++){
        const i=j*3,y=rest[i+1],scale=1-.80*flex*y*y
        p.setXYZ(j,rest[i]*scale,y,rest[i+2]*scale)
        q.setXYZ(j,normal[i],normal[i+1]+.8*flex*y*(1-Math.abs(normal[i+1])),normal[i+2])
      }
      p.needsUpdate=q.needsUpdate=true
    }
    m.makeScale(width,Math.max(height,1e-5),width)
    for(let i=0;i<n*n;i++){
      m.setPosition((i%n+.5-n/2)*cell,height/2,(Math.floor(i/n)+.5-n/2)*cell)
      mesh.setMatrixAt(i,m)
    }
    mesh.instanceMatrix.needsUpdate=true
    const impact=(t-.53)*period
    const shake=impact<0?0:.065*smooth((c.strength-.9)/.1)*Math.exp(-impact*24)*Math.sin(impact*86)
    return {n,elev:30+59.999*orbit,az:13*(1-orbit),center:2.3*(1-orbit)+shake,span:8.5-1.9*orbit}
  }
  draw(c,time){
    if(c.mode==='sand'){
      this.cutter??=new SandCutter(this.scene.environment,contact)
      this.cutter.draw(c,time,this.renderer,this.ctx)
      return
    }
    const period=(c.seconds-2)/c.strokes
    const index=Math.min(c.strokes-1,Math.floor(time/period+1e-8))
    const t=Math.min(1,time/period-index),end=time-c.seconds+2,orbit=smooth(end/.72)
    const reveal=smooth((end-.72)/.5)
    this.press.visible=c.mode==='press'
    for(const animation of Object.values(this.animations))animation.root.visible=false
    let shot
    if(this.press.visible){
      shot=this.drawPress(c,index,t,end,orbit)
    }else{
      if(!this.animations[c.mode]){
        const Generator=generators[c.mode]
        this.animations[c.mode]=new Generator(contact)
        this.scene.add(this.animations[c.mode].root)
      }
      const animation=this.animations[c.mode]
      animation.root.visible=true
      shot=animation.draw(c,index,t,orbit,this.mats[c.material])
    }
    const {n,center,span}=shot
    const elev=shot.elev*Math.PI/180,az=shot.az*Math.PI/180
    const cam=this.camera
    cam.position.set(Math.sin(az)*30*Math.cos(elev),center+30*Math.sin(elev),Math.cos(az)*30*Math.cos(elev))
    cam.lookAt(0,center,0)
    cam.right=span/2;cam.left=-cam.right;cam.top=span*8/9;cam.bottom=-cam.top;cam.updateProjectionMatrix()
    // Fade reflected glare for a legible straight-on reveal.
    const env=.45-.33*orbit
    this.scene.environmentIntensity=c.material==='metal'?.55:env
    this.mats.metal.envMapIntensity=1.55
    this.renderer.render(this.scene,cam)
    const ctx=this.ctx,w=this.canvas.width,H=this.canvas.height
    ctx.fillStyle=c.background;ctx.fillRect(0,0,w,H)
    const gradient=ctx.createLinearGradient(w,0,w*.5,H)
    gradient.addColorStop(0,'#1d326432');gradient.addColorStop(.54,'#ffffff00');gradient.addColorStop(1,'#ffffff38')
    ctx.fillStyle=gradient;ctx.fillRect(0,0,w,H)
    ctx.drawImage(this.renderer.domElement,0,0)
    if(reveal>0)revealImage(ctx,c.source,c.crop,Math.ceil(w*5.4/span)+2,reveal)
    const text=end>=0?c.ending:c.caption
    if(text){
      ctx.fillStyle='#202229';ctx.beginPath()
      ctx.roundRect(.16*w,.87*H-.051*w,.68*w,.102*w,.034*w);ctx.fill()
      ctx.drawImage(captionCanvas(text),.20*w,.87*H-.035*w,.60*w,.07*w)
    }
    if(c.labels&&reveal<1){
      ctx.save()
      ctx.globalAlpha=1-reveal
      ctx.fillStyle='#202229';ctx.beginPath()
      ctx.roundRect(.34*w,.11*H-.051*w,.32*w,.102*w,.034*w);ctx.fill()
      ctx.fillStyle='#fff';ctx.font='800 '+w*.055+'px "Manrope Variable", sans-serif'
      ctx.textAlign='center';ctx.textBaseline='middle'
      ctx.fillText(n+' × '+n,w/2,H*.11)
      ctx.restore()
    }
  }
}
