// Static painted layer for the midnight square. The horizon meets the
// moving track at (360, 458). Keep two open patches of sky for fireworks.
export function midnight(c,rng,{vertical,stops,path,glow,shine,place,oval,rect}){
  const gold='#ffca66',light='#fff5be',snow='#fff4ef',shade='#292148'
  const star='M0 -13 L3 -4 13 -4 5 2 8 12 0 6 -8 12 -5 2 -13 -4 -3 -4Z'
  function jewel(x,y,r){
    glow(c,x,y,r*4.5,'#ffb035c9')
    oval(c,x,y,r,r,light)
  }
  function windowAt(x,y,w,h){
    rect(c,x-w/2-2,y-2,w+4,h+5,[w,w,2,2],shade)
    rect(c,x-w/2,y,w,h,[w,w,0,0],vertical(c,y,y+h,'#ff9862','#fff7ac'))
    glow(c,x,y+h*.65,w*2,'#ffc35288')
    rect(c,x-1,y,2,h,0,'#873444')
    rect(c,x-w/2,y+h*.42,w,2,0,'#873444')
    rect(c,x-w/2-4,y+h,w+8,4,2,'#ffcdb6')
  }

  rect(c,-25,0,770,1280,0,vertical(c,0,454,'#16133a','#281454','#602068','#bd416f','#ffa678'))
  glow(c,360,403,307,'#ff947195')
  for(let i=0;i<117;i++){
    const x=rng()*760-20,y=rng()*361
    if(i%9===0)shine(c,x,y,3+rng()*4,'#ffe4c5d3')
    else oval(c,x,y,1.2,1.2,'#ffe4e998')
  }
  for(let i=0;i<18;i++){
    const x=rng()*830-72,y=316+rng()*85
    oval(c,x,y,22+70*rng(),1+rng()*3,'#ffd2bc29',-.07)
  }
  for(let i=0;i<27;i++){
    const y=367+rng()*48,x=i*30-36
    rect(c,x,y,36,480-y,1,'#873669')
    if(i%5===1)place(c,x+14,y,1,()=>path(c,'M-19 0 L0 -58 19 0Z','#873669'))
    for(let j=0;j<4;j++)rect(c,x+7+j%2*14,y+9+16*(j>>1),5,8,2,'#ffc69b9e')
  }
  rect(c,-25,455,770,825,0,vertical(c,455,1040,'#ffe4d3','#bf95c2','#725b9f','#292251'))
  // Windowlight broken by the little ridges of snow on the cobbles.
  for(let i=0;i<155;i++){
    const x=rng()*760-20,y=469+rng()*330
    oval(c,x,y,(8+rng()*42)*y/548,1+2*rng(),i%3?'#ffe9d545':'#77437c35')
  }
  for(const x of [61,186,534,659]){
    place(c,x,538,.9,()=>{
      c.scale(.57,1.8)
      glow(c,0,0,108,'#ffc55ade')
    })
  }

  // Gabled townhouses receding towards the belfry.
  function house(x,y,s,wall,roof){
    place(c,x,y,s,()=>{
      rect(c,-50,-111,100,112,2,vertical(c,-108,0,wall,'#583058'))
      rect(c,17,-172,19,64,2,'#682b53')
      rect(c,13,-175,27,8,4,snow)
      path(c,'M-56 -107L0 -168L56 -107Z',roof)
      path(c,'M-55 -111L0 -170L55 -111','#bdaacf',14)
      path(c,'M-55 -116L0 -175L55 -116',snow,10)
      rect(c,-51,-108,102,6,2,'#ffc49b')
      oval(c,0,-132,10,10,shade);jewel(0,-132,7)
      for(const dy of [-93,-46])for(const dx of [-27,0,27])windowAt(dx,dy,13,27)
      rect(c,-52,-58,104,5,2,'#ffe2d2')
      for(let j=0;j<9;j++)jewel(j*11-44,-104,2)
      oval(c,0,1,58,7,'#fce1ed')
    })
  }
  for(const dir of [-1,1]){
    house(360+dir*178,467,.69,'#934158','#8b2e58')
    house(360+dir*251,473,.84,'#53609a','#312455')
    house(360+dir*344,482,1.11,'#ac354a','#7d2945')
  }

  // Twin turrets frame the amber dial and the illuminated passage.
  for(const dir of [-1,1]){
    place(c,360+dir*86,464,1,()=>{
      rect(c,-32,-83,64,84,4,vertical(c,-83,0,'#af3959','#57163b'))
      path(c,'M-34 -83Q-14 -95 0 -141Q14 -95 34 -83Z',vertical(c,-140,-82,'#375078','#251837'))
      path(c,'M-31 -88Q-10 -104 0 -140Q10 -104 31 -88',snow,6)
      rect(c,-35,-88,70,9,3,gold)
      jewel(0,-142,4)
      for(const x of [-14,11])windowAt(x,-65,14,34)
      rect(c,-32,-24,64,6,2,'#ffca9d')
    })
  }
  place(c,360,350,1,()=>{
    rect(c,-62,-47,124,160,4,stops(c.createLinearGradient(-62,0,62,0),
      ['#451b44','#b03c4e','#963248','#561c43']))
    for(const x of [-55,55]){
      rect(c,x-4,-44,8,151,2,'#d56652')
      rect(c,x-3,-44,2,151,0,gold)
    }
    rect(c,-26,63,52,52,[25,25,0,0],gold)
    rect(c,-20,69,40,46,[20,20,0,0],vertical(c,69,115,'#ff997c','#fff0ac'))
    rect(c,-67,45,134,12,4,'#652c48')
    rect(c,-67,45,134,5,2,gold)
    path(c,'M-71 -49 C-40 -64 -55 -90 -21 -97 L0 -114 21 -97 C55 -90 40 -64 71 -49Z',
      vertical(c,-109,-43,'#76577d','#25193c'))
    path(c,'M-68 -51 C-40 -68 -55 -88 -20 -97 L0 -114 20 -97 C55 -88 40 -68 68 -51',snow,7)
    rect(c,-72,-52,144,8,3,gold)
    glow(c,0,-122,31,'#ffdf74d5')
    place(c,0,-122,1,()=>path(c,star,light))
    glow(c,0,0,94,'#ffb338cf')
    oval(c,0,0,53,53,shade)
    oval(c,0,0,50,50,vertical(c,-48,49,'#fff6ba','#da8c2d',gold))
    oval(c,0,0,45,45,'#a04b34')
    oval(c,0,0,42,42,vertical(c,-41,40,'#ffd787','#fff9da','#ffd787'))
    for(let j=0;j<60;j++){
      const major=j%5===0
      place(c,0,0,1,()=>rect(c,major?-2:-.65,-39,major?4:1.3,major?8:3,1,major?shade:'#b97351'),j*Math.PI/30)
    }
    // Both hands overlap vertically at midnight.
    path(c,'M0 -37L3 -22L2 6L0 11L-2 6L-3 -22Z',shade)
    oval(c,0,0,5,5,shade);oval(c,0,0,2.5,2.5,gold)
    shine(c,-37,-32,12,'#ffffff')
  })

  function fir(x,y,s){
    place(c,x,y,s,()=>{
      oval(c,0,-2,67,12,'#a891be')
      for(let i=0;i<4;i++)place(c,0,-10-i*32,1-.15*i,()=>{
        path(c,'M-58 0Q-39 -9 0 -97Q39 -9 58 0Q0 24 -58 0Z',vertical(c,-84,9,'#3fb59a','#0e5c61','#133455'))
        path(c,'M-56 -3Q-43 4 -26 1Q-14 15 2 6Q20 17 33 3Q47 5 56 -3','#dcf5ff',8)
        path(c,'M-43 -23Q4 -3 43 -27','#ecb23b',2)
        for(let n=-2;n<=2;n++){
          const a=n*18,b=-14-n*n*2-n
          jewel(a,b,3.5)
          if(n<2)oval(c,a+9,b+8,4.5,5,(i+n)%2?'#ef3551':'#ffd359')
        }
      })
      glow(c,0,-158,31,'#ffbf37d4')
      place(c,0,-158,1.08,()=>path(c,star,gold))
      shine(c,0,-159,9,light)
      oval(c,0,4,58,6,'#fff6ed')
    })
  }
  fir(203,485,.89)
  fir(515,489,.94)
  // Striped awnings and tiny treats on the counters.
  function stall(x,y,s,stripe){
    place(c,x,y,s,()=>{
      oval(c,0,5,108,15,'#946696')
      rect(c,-82,-124,164,126,5,'#511f40')
      rect(c,-70,-113,140,60,2,vertical(c,-109,-53,'#bf4351','#ffba65','#fff6b5'))
      for(const dx of [-47,0,47]){
        rect(c,dx-1,-119,2,29,0,'#87454d')
        jewel(dx,-88,6)
        rect(c,dx-11,-65,22,15,3,'#ac2443')
        oval(c,dx,-66,11,6,'#fff6d9');oval(c,dx,-73,4,4,'#f23349')
      }
      rect(c,-87,-53,174,8,3,gold)
      rect(c,-80,-43,160,44,3,'#942949')
      for(let i=-4;i<=4;i++){
        const color=i%2?stripe:'#fff3ce'
        place(c,i*20,-113,1,()=>{
          const d=-4*i
          path(c,'M-10 0L'+(d-8)+' -44h16L10 0Z',color)
          oval(c,0,0,10,10,color)
          jewel(0,11,2.5)
        })
        rect(c,i*17-1,-40,2,38,0,'#682448')
      }
      rect(c,-78,-164,156,12,6,snow)
      path(c,'M-68 -35Q-34 -5 0 -33Q34 -5 68 -35','#135457',10)
      for(const dx of [-66,0,66])jewel(dx,-32,5)
      oval(c,0,1,104,9,'#ffe4ef')
    })
  }
  stall(58,564,1.02,'#e62d4f')
  stall(659,577,1.07,'#008b86')
  for(const dir of [-1,1]){
    const edge=360+dir*355
    for(let j=0;j<4;j++){
      const y=592+71*j
      oval(c,edge,y,102-j*16,32,vertical(c,y-32,y+28,'#fff6fa','#bdaddd'))
      oval(c,edge-dir*34,y-13,36,9,'#fffdf6')
    }
  }
}
