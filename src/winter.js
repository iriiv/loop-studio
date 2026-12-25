// The holiday playlist and the scene picker share this order.
export const winterRoute=['snow','bakery','aurora','midnight']
export const isWinter=style=>winterRoute.includes(style)

const gold=['#fff9ba','#ffbd3e','#bb5b25']
const berry=['#ff9b91','#e93654','#911536']
const mint=['#9ef9f3','#18b89e','#05748b']
const twopi=2*Math.PI
const bulbColors=['#ff504c','#ffd24c','#45fabe','#73d5ff','#ff7aca']

export function present(c,index,{rect,oval,path,place,glow,vertical,stops}){
  const parcel=(g,paper,ribbon)=>{
    const fabric=stops(g.createLinearGradient(-12,0,12,0),ribbon)
    rect(g,-51,-78,102,80,8,vertical(g,-78,1,...paper))
    rect(g,-49,-62,98,6,2,'#4a183444')
    for(const dir of [-1,1]){
      for(let j=0;j<3;j++)oval(g,dir*(27+10*(j%2)),-46+17*j,3.2,3.2,'#fffdf0aa')
      path(g,'M0 -83 Q'+(50*dir)+' -140 '+(44*dir)+' -95 Q'+(39*dir)+' -80 0 -83',ribbon[1],10)
      path(g,'M0 -85 Q'+(48*dir)+' -137 '+(44*dir)+' -97',ribbon[0],3.8)
    }
    rect(g,-57,-83,114,23,6,vertical(g,-83,-60,...paper))
    rect(g,-11,-83,22,84,2,fabric)
    rect(g,-13,-91,26,17,7,vertical(g,-92,-74,...ribbon))
    path(g,'M-49 -81H-16M16 -81H49','#fff9c8aa',3)
  }
  glow(c,0,-42,88,'#ffd36b66')
  place(c,18,-11,1.04,g=>parcel(g,index===0?mint:berry,gold),.08)
  place(c,-32,-1,.76,g=>parcel(g,index===0?berry:gold,index===0?gold:berry),-.11)
  oval(c,-9,1,80,8,'#edfcff')
}

export function cane(c,{place,path,oval,glow}){
  place(c,-19,0,1,g=>{
    const stick='M0 -3V-167C0 -235 97 -217 76 -154'
    path(g,stick,'#992343',32)
    path(g,stick,'#fffadf',29)
    g.save()
    g.setLineDash([23,20]);path(g,stick,'#f22e50',29)
    g.restore()
    path(g,'M-7 -3V-167C-7 -238 104 -224 83 -156','#ffffffaa',5)
    glow(g,0,-114,47,'#ffdf7991')
    for(const side of [-1,1]){
      g.save();g.scale(side,1)
      path(g,'M0 -112L12 -64L21 -76L35 -71L12 -117Z','#11724b')
      path(g,'M0 -112Q40 -158 47 -121Q54 -83 0 -112','#21ae6b')
      path(g,'M4 -113Q38 -134 39 -108Q26 -102 4 -113','#156259')
      g.restore()
    }
    oval(g,0,-113,13,13,'#ffcf56')
  },-.09)
  oval(c,-6,0,58,9,'#f5fcff')
}

function bell(g,x,y,d,t,pulse,{place,path,oval,glow,vertical,stops}){
  place(g,x,y,.83,c=>{
    oval(c,0,58,10,10,'#923c28')
    oval(c,-2,56,8,9,'#ffcb48')
    path(c,'M-36 52Q-24 44 -24 22C-23 -10 23 -10 24 22Q24 43 36 52Z',
      stops(c.createLinearGradient(-27,0,29,0),['#d16d1c','#fff789','#ffc433','#c36809']))
    path(c,'M-13 28Q-14 17 -9 14','#fffce2',5)
    oval(c,0,52,37,7,vertical(c,45,60,...gold))
    for(const dir of [-1,1]){
      c.save();c.scale(dir,1)
      path(c,'M0 0Q35 -35 35 -9Q39 17 0 0',vertical(c,-19,7,...berry))
      path(c,'M0 0L10 21L14 14L25 17L11 0','#e03942')
      c.restore()
    }
    oval(c,0,-3,9,9,'#f6424b')
    glow(c,0,36,68,'#ffd33d'+Math.round(39+pulse*42).toString(16))
  },d*(.21+.15*Math.sin(t*3.3)+.19*pulse))
}

// Trim above the HUD and bells outside the caption area.
export function garland(c,t,beat,pulse,{path,glow,oval,rect,...other}){
  const line=new Path2D(),sag=x=>12+38*Math.sin(Math.PI*x/240)**2
  for(let x=-20;x<=740;x+=3)line.lineTo(x,sag(x))
  path(c,line,'#102039',7)
  path(c,line,'#327c5a',3)
  for(let i=0;i<22;i++){
    const x=i*34+3,y=sag(x),col=bulbColors[i%5]
    const power=.54+.46*Math.sin(beat*Math.PI-i*.78)
    rect(c,x-4,y-2,8,12,3,'#123a43')
    glow(c,x,y+16,19+17*power,col+'a4')
    oval(c,x,y+14,7,10,col)
    oval(c,x-2,y+11,2,4,'#fffee9')
    oval(c,x,y+15,4,7,'#fffddf'+Math.floor(36+power*145).toString(16))
  }
  for(const d of [-1,1]){
    const x=360+d*321
    path(c,'M'+x+' '+sag(x)+'V224','#23384c',3)
    for(let j=0;j<10;j++)oval(c,x,48+17*j,3.6,3.6,j%2?'#ffce6e':'#fa5669')
    bell(c,x,223,d,t,pulse,{path,glow,oval,...other})
  }
}

export function fireworks(c,beat,energy,{glow,oval,shine,path}){
  const colours=['#ffdb72','#ff94d8','#81fffa','#fff8ab']
  for(const side of [-1,1]){
    const phase=(beat+64+(side===1?2:0))/4,cycle=Math.floor(phase),p=phase-cycle
    const x=360+side*(194+44*Math.sin(cycle*1.87)),y=276+Math.sin(cycle*2.24)*35
    const col=colours[cycle%4]
    c.save()
    c.globalAlpha=Math.min(1,20*p)*(1-p)**1.5
    glow(c,x,y,100,col+'81')
    for(let i=0;i<32;i++){
      const a=twopi*i/32+cycle*1.6
      const length=(i%2?85:57)*(1+.21*energy+.13*Math.sin(i*7))
      const r=length*(1-(1-p)**3)
      const xx=x+Math.cos(a)*r,yy=y+Math.sin(a)*r+65*p*p
      const l=14*(1-p)
      path(c,'M'+xx+' '+yy+' l'+(-l*Math.cos(a))+' '+(-l*Math.sin(a)),col,2.8)
      if(i%4===0)shine(c,xx,yy,8,'#fffde1')
      else oval(c,xx,yy,2.5,2.5,'#fffde1')
    }
    c.restore()
  }
}
