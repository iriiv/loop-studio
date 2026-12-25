// A polar lagoon. The aurora is cached as a separate translucent layer
// so the light can drift without moving the mountain silhouettes.
export function palace(c,rng,{rect,oval,path,place,glow,shine,vertical,stops}){
  rect(c,-24,0,768,1280,0,vertical(c,0,490,'#060f33','#122765','#125781','#43b7c6','#efcfee'))
  for(let j=0;j<120;j++){
    const x=rng()*760-20,y=rng()*365
    if(j%10===1)shine(c,x,y,3+rng()*7,'#fffee3')
    else oval(c,x,y,rng()*1.6,1.2,'#effeffab')
  }
  glow(c,360,374,226,'#c7fcffda')
  for(const side of [-1,1]){
    place(c,360,0,1,g=>{
      g.scale(side,1)
      path(g,'M0 445L70 357L107 385L179 319L252 353L345 264L395 310V496H0Z',
        vertical(g,275,460,'#adccff','#568bb7','#83dded'))
      for(const [x,y,s] of [[163,474,.64],[295,483,1.15],[378,495,.91]]){
        place(g,x,y,s,p=>{
          path(p,'M-165 9L-80 -79L-60 -126L-28 -133L2 -156L26 -119L57 -103L121 3Z',
            vertical(p,-140,-9,'#5193c0','#2d5c98','#1b4782'))
          path(p,'M2 -156L-14 -91L-75 -39L-99 7H-164L-80 -79L-60 -126L-28 -133Z','#89d9ec')
          path(p,'M-115 -43L-80 -79L-60 -126L-28 -133L2 -156L26 -119L57 -103L83 -59L29 -106L21 -91L-1 -130L-32 -91L-42 -105L-72 -74L-67 -96Z','#dcfcff')
        })
      }
    })
  }
  rect(c,-28,454,776,826,0,vertical(c,454,940,'#bffbff','#54cbdf','#468ed8','#26348a'))
  for(let j=0;j<110;j++){
    const y=461+rng()*390,x=rng()*760-20
    const w=5+rng()*78
    path(c,'M'+x+' '+y+' l'+w+' -2 l'+(w*.29)+' 3 l'+(w*.37)+' -2',j%3?'#feffff55':'#2761c337',.8+rng()*2.8)
  }
  for(const side of [-1,1]){
    for(let j=0;j<4;j++){
      const x=360+side*(192+54*j),y=455+15*j
      oval(c,x,y,112,25,'#3557a3')
      oval(c,x,y-10,110,24,vertical(c,y-34,y+13,'#fffaff','#a1ebfa'))
    }
  }
  function turret(g){
    const face=stops(g.createLinearGradient(-22,0,22,0),['#377ac0','#91eafa','#defeff','#6acedf','#387ec1'])
    rect(g,-22,-93,44,96,3,face)
    for(const a of [-15,13])rect(g,a,-85,2,84,1,'#b4fcff')
    path(g,'M-25 -91L0 -154L25 -91Z',vertical(g,-154,-89,'#fffada','#63daff','#5162c9'))
    path(g,'M-25 -91L0 -154L-7 -91Z','#c2ffff')
    path(g,'M25 -91L0 -154L7 -91Z','#3675b4')
    path(g,'M-24 -91Q0 -82 24 -91','#fffded',5)
    for(const y of [-69,-38]){
      path(g,'M-7 '+y+' l7 -10 7 10 v15 h-14Z','#405197')
      path(g,'M-4 '+y+' l4 -7 4 7 v13 h-8Z','#ffefa4')
      glow(g,0,y+4,17,'#ffcb6a99')
    }
    glow(g,0,-154,20,'#ffce5ccc')
    shine(g,0,-154,9,'#ffffd9')
  }
  place(c,360,458,1,g=>{
    for(const d of [-1,1]){
      place(g,d*84,-11,.66,turret)
      place(g,d*56,-9,.85,turret)
      place(g,d*24,-26,.65,turret)
    }
    place(g,0,-9,.93,turret)
    rect(g,-83,-46,166,50,6,vertical(g,-52,6,'#ddfaff','#348cc8'))
    for(let j=-4;j<=4;j++){
      rect(g,j*16-3,-38,6,15,3,'#fff9b6')
      rect(g,j*16-4,-54,8,11,2,'#f2ffff')
    }
    for(const dir of [-1,1])place(g,dir*88,-1,.45,turret)
    path(g,'M-32 8V-41L0 -76L32 -41V8Z','#71b9ea')
    path(g,'M-32 -41L0 -76L32 -41','#f6ffff',6)
    path(g,'M-17 3V-28L0 -46L17 -28V3Z','#315eae')
    path(g,'M-13 3V-26L0 -39L13 -26V3Z','#fff1b1')
    glow(g,0,-22,39,'#ffe578db')
    shine(g,0,-152,16,'#fffbee')
  })
  for(const side of [-1,1]){
    c.save();c.translate(360,0);c.scale(side,1)
    for(const [x,y,s] of [[164,466,.48],[281,507,1.03],[343,603,1.48],[330,772,.93]]){
      place(c,x,y,s,g=>{
        oval(g,0,7,87,18,'#1a6ba976')
        oval(g,0,-2,86,20,vertical(g,-22,13,'#ffffff','#93d8fd'))
        for(const [u,h,r] of [[-27,.57,-.36],[17,.81,.22],[2,1,-.08],[42,.42,.56]]){
          place(g,u,-4,h,p=>{
            path(p,'M-17 0L-20 -96L0 -143L24 -92L19 0Z',vertical(p,-130,3,'#ecffff','#53c1fb','#5d68ca'))
            path(p,'M0 -143L-20 -96L1 -73L24 -92Z','#ddffff')
            path(p,'M-20 -96L1 -73L1 -4L-17 0Z','#99f8ff')
            path(p,'M1 -73L24 -92L19 0L1 -4Z','#356ed784')
            path(p,'M-17 0L-20 -96L0 -143L24 -92L19 0','#b5fdff',2.5)
          },r)
        }
        shine(g,-20,-98,12,'#ffffff')
      })
    }
    c.restore()
  }
}

// A ribbon of light high above the castle, clipped to the sky.
export function lights(c,{rect,glow,vertical,path}){
  const colours=['#52fcdd','#72fff5','#66ffad','#6fd6fb']
  const curve=x=>227+49*Math.cos(x*.0125)+30*Math.sin(x*.027)
  for(let i=0;i<230;i++){
    const x=-80+i*4,y=curve(x),h=70+53*(1+Math.sin(x*.039))
    c.save()
    c.translate(x,y);c.transform(1,0,.24,1,0,0)
    const tint=colours[Math.floor(i/32)%4]
    rect(c,-2,-h,4.3,h+3,0,vertical(c,-h,2,tint+'00',tint+'53',tint+'cc',tint+'1b'))
    c.restore()
  }
  const seam=new Path2D()
  for(let x=-75;x<800;x+=2)seam.lineTo(x,curve(x)-6)
  path(c,seam,'#8dffee44',6)
  glow(c,245,180,116,'#93ffbc4d')
  glow(c,606,198,125,'#80edff80')
}
