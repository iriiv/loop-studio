import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {marbleTiming} from './marble-timing'

const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x)
const arc=u=>4*u*(1-u)

function sphere(n){
  const sides=n<=1?64:n<=2?48:n<=4?32:n<=8?24:n<=16?16:12
  const shape=new T.SphereGeometry(.5,sides,sides/2)
  const shades=[]
  const positions=shape.attributes.position
  for(let i=0;i<positions.count;i++){
    const y=positions.getY(i)
    const light=.48+.52*smooth(.65+1.35*y)
    shades.push(light,light,light)
  }
  shape.setAttribute('color',new T.Float32BufferAttribute(shades,3))
  return shape
}

// Two softbox reflections and a band of transmitted light along the lower rim.
// Small beads keep their colour even when a highlight is only a pixel wide.
function jelly(){
  return new T.ShaderMaterial({
    vertexShader:`
      varying vec3 normalView;
      varying vec3 tint;
      void main(){
        mat3 m=mat3(instanceMatrix);
        normalView=normalMatrix*(normal/vec3(m[0].x,m[1].y,m[2].z));
        tint=instanceColor;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 normalView;
      varying vec3 tint;
      void main(){
        vec3 n=normalize(normalView);
        float key=max(0.,dot(n,normalize(vec3(-.48,.78,1.))));
        float rim=1.-max(0.,n.z);
        float glow=smoothstep(.30,.70,rim)*(1.-smoothstep(.70,1.,rim));
        glow*=.3+.7*max(0.,-n.y);
        vec3 body=tint*(.28+.89*key+.34*glow);
        body+=mix(tint,vec3(1.),.19)*(.38*glow+.18*pow(rim,4.));
        vec2 light=(n.xy-vec2(-.34,.52))*vec2(4.,7.);
        light.y-=light.x*.44;
        float shine=1.1*exp(-dot(light,light)*2.)+.085*pow(key,14.);
        shine+=.34*pow(max(0.,dot(n,normalize(vec3(.68,.35,.64)))),64.);
        gl_FragColor=vec4(body+shine,1.);
        #include <colorspace_fragment>
      }`
  })
}

// Each marble casts a soft contact shadow. Fade and widen it during flight.
function makeShadows(){
  const plane=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2)
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`
      varying vec2 offset;
      varying float opacity;
      void main(){
        offset=uv-.5;
        opacity=instanceColor.r;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 offset;
      varying float opacity;
      void main(){
        float r2=dot(offset,offset);
        gl_FragColor=vec4(.03,.018,.11,opacity*max(0.,exp(-22.*r2)-.005));
      }`
  })
  return new T.InstancedMesh(plane,material,64*64)
}

export class Marbles {
  constructor(contact){
    const root=this.root=new T.Group()
    const layer=(size,height,top,radius,color,metalness=0,roughness=.32)=>{
      const box=new T.Mesh(new RoundedBoxGeometry(size,height,size,5,radius),
        new T.MeshStandardMaterial({color,roughness,metalness}))
      box.position.y=top-height/2
      root.add(box)
    }
    layer(5.85,.29,-.48,.14,0x443686,.5)
    layer(6.08,.22,-.43,.10,0x8975ea,.33)
    layer(6.18,.54,-.035,.25,0xf2eeff,.04)
    layer(5.89,.16,-.014,.078,0xc3bceb,.68)
    layer(5.64,.12,0,.056,0x534b78,.05,.78)
    contact(root,5.84,5.84,-.77,.64,.34,.33)
    const shade=contact(root,5.9,5.9,-.78,.30,1.1,.42)
    shade.position.set(.4,-.78,-.34)
    this.shadows=makeShadows()
    this.jelly=jelly()
    this.shadows.frustumCulled=false
    root.add(this.shadows)
    this.matrix=new T.Matrix4()
    this.color=new T.Color()
    this.shade=new T.Color()
  }
  setup(c,index,mat){
    const level=c.levels[index],n=level.n
    if(n!==this.level?.n){
      if(this.balls){
        this.root.remove(this.balls)
        this.balls.geometry.dispose()
        this.balls.dispose()
      }
      this.balls=new T.InstancedMesh(sphere(n),mat,5*n*n)
      this.balls.frustumCulled=false
      this.root.add(this.balls)
    }
    this.balls.material=c.material==='jelly'?this.jelly:mat
    if(level===this.level&&this.pattern===c.pattern&&this.strength===c.strength)return
    this.level=level
    this.pattern=c.pattern
    this.strength=c.strength
    const next=c.levels[index+1],cell=5.4/n
    this.groups=level.colors.map((color,i)=>{
      const x=i%n,z=Math.floor(i/n)
      const children=[]
      for(let j=0;j<2;j++)for(let k=0;k<2;k++){
        children.push({dx:(k-.5)*cell/2,dz:(j-.5)*cell/2,
          color:new T.Color(next.colors[(2*z+j)*next.n+2*x+k])})
      }
      return {x:(x+.5-n/2)*cell,z:(z+.5-n/2)*cell,color:new T.Color(color),children,
        ...marbleTiming(n,x,z,c.strength,c.pattern)}
    })
    this.firstSplit=Math.min(...this.groups.map(group=>group.split))
  }
  ball(x,y,z,width,height,color,shadow){
    const {balls,shadows,matrix:m}=this
    m.makeScale(width,height,width).setPosition(x,y,z)
    balls.setMatrixAt(balls.count,m)
    balls.setColorAt(balls.count++,color)
    if(!shadow)return
    const lift=Math.max(0,y-height/2)/width
    const size=width*(1.68+.54*Math.min(1,lift))
    m.makeScale(size,1,size).setPosition(x,.002,z)
    shadows.setMatrixAt(shadows.count,m)
    shadows.setColorAt(shadows.count++,this.shade.setScalar(.85/(1+lift*3)))
  }
  draw(c,index,t,orbit,mat){
    this.setup(c,index,mat)
    const n=this.level.n,diameter=5.4/n*(.91+.075*orbit)
    const rise=(.12+3.1*c.strength)*(.48+.52/Math.sqrt(n))
    this.balls.count=this.shadows.count=0
    // Closed-form trajectories allow seeking to any frame, including in export.
    for(const {x,z,color,children,split,land,rebound} of this.groups){
      const u=(t-split)/(land-split)
      const squash=smooth((t-split+.09)/.09)
      if(u<0){
        const height=diameter*(1-.23*squash)
        this.ball(x,height/2,z,diameter*(1+.085*squash),height,color,true)
        continue
      }
      const spread=smooth(u/.55)
      const child=diameter/2
      let lift=0
      if(t<land)lift=rise*arc(u)+diameter*.135*(1-u)
      else if(t<rebound)lift=rise*(.34*c.strength)**2*arc((t-land)/(rebound-land))
      const y=child/2+lift
      // The centre shrinks into four lobes as their colours separate.
      if(u<.30){
        const size=diameter*(1-smooth(u/.30))
        this.ball(x,y,z,1.085*size,.77*size,color,false)
      }
      const pressure=.16*Math.max(0,1-Math.abs(u-1)*10)+
        .065*c.strength*Math.max(0,1-Math.abs(t-rebound)*48)
      const size=child*(.70+.30*smooth(u/.23))
      const h=size*(1-pressure)
      for(const {dx,dz,color:target} of children){
        this.color.copy(color).lerp(target,smooth(u/.62))
        this.ball(x+dx*spread,y-child*pressure/2,z+dz*spread,size*(1+.48*pressure),h,this.color,true)
      }
    }
    for(const mesh of [this.balls,this.shadows]){
      mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true
    }
    const progress=(index+t)/c.strokes
    return {
      n:t<this.firstSplit?n:2*n,
      elev:38+11*smooth(progress)+40.999*orbit,
      az:(-16+29*smooth(progress))*(1-orbit),
      center:(.8+1.23*(1-smooth(index+t)))*(1-orbit),
      span:8.25-1.65*orbit
    }
  }
}
