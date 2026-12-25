// The backdrop is baked once per seed. The moving lane and candy props
// are painted over it, with the cottage doorway at their vanishing point.
export function bakery(c,rng,tools){
  const {vertical,stops,path,glow,shine,place,oval,rect,clouds}=tools
  const cream='#fff9dd',sugar='#fffefd'
  const icing=vertical(c,445,840,'#fff4de','#ffaec9','#a47dc7','#584697')
  const mint=['#70ffdc','#27b3aa','#105b78']
  const berry=['#ff9398','#f44465','#9a245a']
  const honey=['#fff299','#ffb433','#bf5147']

  function sweet(x,y,r,colors){
    oval(c,x,y+r*.13,r,r,'#70265661')
    oval(c,x,y,r,r,vertical(c,y-r,y+r,...colors))
    oval(c,x-r*.27,y-r*.44,r*.44,r*.24,'#ffffffcb',-.38)
  }
  function peppermint(x,y,r){
    place(c,x,y,r/20,c=>{
      oval(c,0,2,22,22,'#882442')
      oval(c,0,0,21,21,cream)
      for(let i=0;i<6;i++){
        path(c,'M0 0 Q10 -2 8 -18 Q13 -16 17 -10 Q11 0 0 0','#fa305c')
        c.rotate(Math.PI/3)
      }
      oval(c,-6,-11,9,4,'#ffffff9c',-.48)
    })
  }
  function fir(x,y,s){
    place(c,x,y,s,c=>{
      oval(c,0,0,53,8,'#98558759')
      rect(c,-6,-23,12,24,4,'#743e5a')
      for(let j=0;j<3;j++){
        place(c,0,-9-32*j,1-j*.18,c=>{
          const shape='M-51 -4 Q-18 -37 -6 -73 Q0 -88 6 -73 Q21 -34 51 -4 Q41 9 26 3 Q11 15 0 6 Q-19 15 -29 5 Q-48 7 -51 -4'
          path(c,shape,vertical(c,-72,10,'#52e9c4','#169994','#154774'))
          const frosting='M-41 -12 Q-37 -2 -24 -8 Q-8 2 2 -6 Q17 1 28 -9 Q39 -6 41 -12'
          path(c,frosting,'#bcd6ff',11)
          path(c,frosting,sugar,7)
          for(let i=-1;i<=1;i++){
            sweet(i*21,i===0?-19:-26,5.5,[honey,berry,honey][i+1])
          }
        })
      }
      glow(c,0,-116,24,'#ffad53bc')
      shine(c,0,-117,12,cream)
    })
  }
  function cottage(x,y,s,trim,hero=false){
    place(c,x,y,s,c=>{
      oval(c,0,3,109,12,'#9c376742')
      // Cinnamon walls, stripes of piped sugar and caramel-lit panes.
      const wall='M-77 0 L-77 -80 L0 -143 L77 -80 L77 0Z'
      path(c,wall,'#843241',8)
      path(c,wall,vertical(c,-131,0,'#ad4338','#ee934e','#c35a3d'))
      for(let i=0;i<52;i++){
        oval(c,rng()*142-71,-rng()*64,1.2,1.1,i%2?'#94392e5b':'#ffdda763')
      }
      for(const side of [-1,1]){
        const x=side*48
        rect(c,side*74-3,-71,6,68,3,cream)
        for(let k=0;k<5;k++)sweet(side*74,-10-k*12,4.5,k%2?mint:berry)
        glow(c,x,-38,39,'#ffbf39cc')
        rect(c,x-18,-62,36,48,16,'#783343')
        rect(c,x-16,-60,32,44,15,cream)
        rect(c,x-12,-56,24,38,12,vertical(c,-56,-18,'#ff9424','#fff49f','#fff9e8'))
        path(c,'M'+x+' -56v39 M'+(x-12)+' -38h24','#ba5b31',3.5)
        rect(c,x-20,-20,40,8,4,'#8d3c44')
        rect(c,x-21,-22,42,7,4,sugar)
      }
      rect(c,-24,-61,48,71,23,'#813449')
      rect(c,-20,-57,40,69,19,cream)
      rect(c,-16,-53,32,66,16,vertical(c,-53,1,'#ff8e39','#ffdf75','#fffde5'))
      path(c,'M0 -32 C-19 -44 -2 -49 0 -41 C2 -49 19 -44 0 -32',trim[1])
      sweet(10,-18,3,honey)
      // The thick eaves have a dark biscuit edge under the white glaze.
      rect(c,42,-130,22,52,4,'#a94447')
      rect(c,45,-129,8,46,3,'#df7841')
      rect(c,37,-134,32,13,6,trim[2])
      rect(c,36,-137,34,9,5,sugar)
      const eave='M-92 -70 Q-49 -88 -13 -138 Q0 -153 13 -138 Q45 -91 92 -70'
      path(c,eave,'#702745',32)
      path(c,eave,vertical(c,-147,-62,...trim),25)
      for(const side of [-1,1]){
        for(let i=0;i<4;i++){
          const x=side*(23+19*i),y=-126+i*22-i*i*1.8
          rect(c,x-5,y-7,10,i%2?21:16,5,cream)
          sweet(x-side*8,y+9,4.4,i%2?honey:mint)
        }
      }
      place(c,0,-7,1,c=>path(c,eave,'#ffd7cf',17))
      place(c,0,-10,1,c=>path(c,eave,sugar,12))
      if(hero)peppermint(0,-92,18)
      else sweet(0,-94,15,trim)
      for(let j=-4;j<=4;j++)oval(c,j*21,3,17,6,sugar)
    })
  }
  function cane(x,y,s,angle,flip){
    place(c,x,y,s,c=>{
      c.scale(flip,1)
      const hook='M0 0 V-125 A30 30 0 1 1 60 -125'
      path(c,hook,'#b34f82',27)
      path(c,hook,'#fff5df',23)
      c.save()
      c.lineCap='butt';c.setLineDash([13,13])
      path(c,hook,'#f1265a',23)
      c.restore()
      place(c,-5,0,1,c=>path(c,hook,'#ffffff70',5))
      path(c,'M0 -86 Q-33 -116 -28 -80 Q-24 -68 0 -86 Q31 -112 29 -81 Q25 -70 0 -86',mint[1])
      sweet(0,-86,9,honey)
    },angle)
  }

  // Sunset, distant meringue peaks and a line of small mint trees.
  rect(c,-20,0,760,1280,0,vertical(c,0,465,'#783992','#db639e','#ffa694','#ffe8ac'))
  glow(c,355,379,285,'#fff8b9fa')
  for(let i=0;i<56;i++){
    const x=rng()*756-18,y=10+rng()*335
    shine(c,x,y,2+rng()*6,'#fff8dbc5')
  }
  for(const [x,y,s] of [[8,200,1.1],[668,215,1.25],[178,306,.86],[504,307,.72],[23,353,1.06],[699,356,.92]]){
    clouds(c,x,y,s,vertical(c,y-72*s,y,'#fff8d6','#ffd5bb'))
  }
  for(let i=-1;i<9;i++){
    const x=i*104+12,h=80+Math.abs(360-x)*.2+rng()*38
    place(c,x,462,h/130,c=>{
      path(c,'M-92 0 Q-28 -139 0 -130 Q31 -136 94 0Z',vertical(c,-130,0,'#ee9dad','#bc6097'))
      path(c,'M-51 -81 Q-23 -134 0 -130 Q20 -135 47 -88 Q26 -71 16 -91 Q-2 -62 -19 -96 Q-28 -75 -51 -81',cream)
    })
  }
  for(let i=0;i<28;i++)fir(i*29-24,455,.22+rng()*.39)
  rect(c,-20,450,760,830,0,icing)
  for(let i=0;i<14;i++){
    const x=rng()*760-20,y=rng()*75+473
    oval(c,x,y,32+rng()*84,5+rng()*15,'#fffefa8c')
  }
  fir(175,448,1.14)
  fir(546,449,1.27)
  cottage(87,476,.79,berry)
  cottage(635,477,.85,mint)
  cottage(360,465,1.02,berry,true)
  fir(230,479,.88)
  fir(491,477,.81)
  fir(-9,528,1.87)
  fir(734,524,1.76)

  // The roadside banks frame the track without touching its landing pads.
  for(const d of [-1,1]){
    const edge=360+d*360
    oval(c,edge,576,193,93,vertical(c,483,650,'#fffdf0','#e4c4e7','#c28fcd'))
    cane(360+d*297,617,1.04,d*.21,-d)
    for(let i=0;i<5;i++){
      const x=edge-d*(14+32*i),y=612+21*Math.sin(i*2)
      sweet(x,y,18+7*Math.sin(i),[mint,berry,honey][i%3])
    }
    oval(c,edge-d*12,702,164,89,vertical(c,613,792,'#fffef7','#f8d4f0','#a881d8'))
    peppermint(edge-d*32,702,42)
    for(let i=0;i<14;i++){
      const x=edge-d*(rng()*135+6),y=628+rng()*58
      oval(c,x,y,6,2.4,['#e95887','#ffc84c','#61cbd6'][i%3],rng()*3)
    }
    oval(c,edge,829,139,92,vertical(c,735,906,'#fff6ec','#c39cd8','#997bc5'))
  }
}
