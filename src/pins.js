import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x)

// Rounded edge, flat top and a darker underside on each enamel pin head.
function capShape(segments){
  const profile=[[0,0],[.42,0],[.49,.055],[.5,.1],[.5,.23],
                 [.485,.284],[.445,.32],[.39,.335],[0,.335]]
  const g=new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x,y)),segments)
  const shades=[]
  for(let i=0;i<g.attributes.position.count;i++){
    const k=.45+.55*smooth(g.attributes.position.getY(i)/.32)
    shades.push(k,k,k)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(shades,3))
  return g
}

export class PinBoard {
  constructor(contact){
    const root=this.root=new T.Group()
    const metal=(color,roughness,metalness)=>new T.MeshStandardMaterial({color,roughness,metalness})
    const shell=metal(0x293049,.26,.57),rim=metal(0xd8dfe8,.22,.74)
    const black=metal(0x101527,.58,.15),gold=metal(0xe7ab63,.28,.66)
    const led=new T.MeshBasicMaterial({color:0x7dfae4})
    const box=(m,w,h,d,r,x,y,z)=>{
      const part=new T.Mesh(new RoundedBoxGeometry(w,h,d,3,r),m)
      part.position.set(x,y,z)
      root.add(part)
      return part
    }
    box(black,5.88,.26,5.88,.085,0,-.89,0)
    box(shell,6.13,.76,6.13,.155,0,-.47,0)
    box(gold,6.08,.06,6.08,.028,0,-.24,0)
    box(rim,6.11,.18,6.11,.082,0,-.08,0)
    box(black,5.78,.12,5.78,.058,0,-.024,0)
    box(shell,5.53,.045,5.53,.02,0,.025,0)
    for(const x of [-2.90,2.90])for(const z of [-2.90,2.90]){
      const bolt=new T.Mesh(new T.CylinderGeometry(.068,.068,.025,16),gold)
      bolt.position.set(x,.018,z);root.add(bolt)
      box(black,.078,.007,.014,.003,x,.031,z).rotation.y=.7
    }
    box(black,4.94,.14,.04,.019,0,-.51,3.065)
    this.indicator=box(led,1,.046,.017,.008,0,-.51,3.089)
    contact(root,5.88,5.88,-1.03,.68,.26,.24)
    const shadow=contact(root,6,6,-1.04,.37,1.13,.42)
    shadow.position.set(.4,-1.04,-.43)
    this.steel=metal(0xa6b9ce,.25,.78)
    this.blank=new T.Color(0xb1bfd6)
    this.color=new T.Color()
    this.matrix=new T.Matrix4()
  }
  setup(level){
    if(this.level===level)return
    // Keep a dense physical pin bed even while the puzzle is only 2×2.
    const n=Math.max(16,level.n)
    if(n!==this.n){
      for(const mesh of [this.stems,this.tops]){
        if(mesh){this.root.remove(mesh);mesh.geometry.dispose();mesh.dispose()}
      }
      const sides=n===64?10:n===32?16:24
      this.stems=new T.InstancedMesh(new T.CylinderGeometry(.36,.36,1,sides,1,true),this.steel,n*n)
      this.tops=new T.InstancedMesh(capShape(sides),this.steel,n*n)
      this.stems.frustumCulled=this.tops.frustumCulled=false
      this.root.add(this.stems,this.tops)
      this.n=n
    }
    this.level=level
    const cell=5.4/n
    this.pins=Array.from({length:n*n},(_,i)=>{
      const x=i%n,z=Math.floor(i/n)
      const u=x/(n-1),v=z/(n-1)
      const block=Math.floor(z*level.n/n)*level.n+Math.floor(x*level.n/n)
      const color=new T.Color(level.colors[block])
      const luminance=.2126*color.r+.7152*color.g+.0722*color.b
      const relief=.28+.95*(1-Math.sqrt(luminance))+.32*(Math.max(color.r,color.g,color.b)-Math.min(color.r,color.g,color.b))
      return {x:cell*(x+.5-n/2),z:cell*(z+.5-n/2),color,relief,
        wave:u,diagonal:(u+v)/2,ripple:Math.hypot(2*u-1,2*v-1)/Math.SQRT2}
    })
  }
  draw(c,index,t,orbit,mat){
    const level=c.levels[index+1]
    this.setup(level)
    const n=this.n,cell=5.4/n,m=this.matrix
    const heightRange=.24+1.62*c.strength
    const reset=index===c.strokes-1?0:smooth((t-.87)/.13)
    const diameter=cell*(.90+.085*orbit)
    this.tops.material=mat
    for(let i=0;i<this.pins.length;i++){
      const pin=this.pins[i]
      const offset=pin[c.pattern]
      const age=t-.05-.57*offset
      const rise=smooth(age/.115)
      const crest=Math.exp(-(((age-.095)/.055)**2))
      const bounce=Math.sin(54*Math.max(0,age-.115))*Math.exp(-22*Math.max(0,age-.115))
      const lift=rise*pin.relief*(1+.10*bounce)+.50*crest*rise
      const height=.07+(1-orbit)*(1-reset)*heightRange*lift+.34*orbit
      m.makeScale(diameter,height,diameter)
      m.setPosition(pin.x,.05+height/2,pin.z)
      this.stems.setMatrixAt(i,m)
      m.makeScale(diameter,diameter,diameter)
      m.setPosition(pin.x,.05+height,pin.z)
      this.tops.setMatrixAt(i,m)
      this.color.copy(this.blank).lerp(pin.color,smooth(age/.065)*(1-reset))
      this.color.multiplyScalar(1+.5*crest)
      this.tops.setColorAt(i,this.color)
    }
    this.stems.instanceMatrix.needsUpdate=this.tops.instanceMatrix.needsUpdate=true
    this.tops.instanceColor.needsUpdate=true
    const progress=(index+smooth(t/.82))/c.strokes
    this.indicator.scale.x=.04+4.72*progress
    this.indicator.position.x=(this.indicator.scale.x-4.76)/2
    const position=(index+t)/c.strokes
    return {
      n:level.n,
      elev:42+47.999*orbit,
      az:(19-35*smooth(position))*(1-orbit),
      center:(.54+.33*c.strength)*(1-orbit),
      span:8.42-1.82*orbit
    }
  }
}
