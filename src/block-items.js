// Original miniatures. Rasterize in palette indices so even diagonal facets
// and the 1 px silhouettes stay crisp when saved independently as PNGs.
export const blockItems={
  tree:'Дуб', bee:'Шмель', chest:'Сундук', lantern:'Фонарь',
  blossom:'Сакура', gem:'Самоцвет', pick:'Кирка', mushroom:'Гриб',
  torch:'Факел', golem:'Голем', bird:'Заводная птица', ember:'Огненный кристалл'
}

const cache=new Map()
function tile(colors,paint){
  const ink=colors.split(' ').map(value=>parseInt(value,16))
  const grid=new Int8Array(48*48).fill(-1)
  function dot(x,y,k){
    if(x>0&&x<47&&y>0&&y<47)grid[y*48+x]=k
  }
  function box(x,y,w,h,k){
    for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)dot(i,j,k)
  }
  function line(a,b,x,y,k){
    const n=Math.max(Math.abs(a-x),Math.abs(b-y))||1
    for(let i=0;i<=n;i++)dot(Math.round(a+(x-a)*i/n),Math.round(b+(y-b)*i/n),k)
  }
  function poly(k,...p){
    let lo=47,hi=0
    for(let i=1;i<p.length;i+=2){lo=Math.min(lo,p[i]);hi=Math.max(hi,p[i])}
    for(let y=lo;y<hi;y++){
      const edges=[]
      for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
        const a=p[i+1],b=p[j+1]
        if((a>y)!==(b>y))edges.push(p[i]+(y+.5-a)*(p[j]-p[i])/(b-a))
      }
      edges.sort((a,b)=>a-b)
      for(let i=0;i<edges.length;i+=2){
        for(let x=Math.round(edges[i]);x<Math.round(edges[i+1]);x++)dot(x,y,k)
      }
    }
  }
  // A two-to-one oblique extrusion with a full-width working face.
  function block(x,y,w,h,d,front,side,top){
    poly(top,x,y,x+2*d,y-d,x+w+2*d,y-d,x+w,y)
    poly(side,x+w,y,x+w+2*d,y-d,x+w+2*d,y+h-d,x+w,y+h)
    box(x,y,w,h,front)
  }
  function glint(x,y,k){box(x-2,y,5,1,k);box(x,y-2,1,5,k)}
  paint({dot,box,line,poly,block,glint})
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=48
  const ctx=canvas.getContext('2d')
  const data=ctx.createImageData(48,48)
  for(let i=0;i<grid.length;i++){
    const k=grid[i]
    if(k<0&&!(grid[i-1]>=0||grid[i+1]>=0||grid[i-48]>=0||grid[i+48]>=0))continue
    const v=ink[Math.max(0,k)]
    data.data.set([v>>16,v>>8&255,v&255,255],4*i)
  }
  ctx.putImageData(data,0,0)
  return canvas
}

function canopy(pink){
  const leaves=pink?
    '692a62 a63477 cc427d f56093 ff8eb3 ffbcca fff1de':
    '144340 19604b 218556 44a849 71c74d acdf57 f1f688'
  return tile('291c36 542b36 874235 b8693d f7a950 '+leaves,({box,line,block,dot})=>{
    // Roots, forked trunk and bark.
    block(12,44,20,3,2,2,1,3)
    block(19,24,8,22,3,2,1,3)
    box(17,40,4,6,3);box(24,39,2,8,1);box(27,42,4,4,2)
    box(20,30,2,10,3);box(19,42,1,4,4)
    for(let j=0;j<4;j++){
      box(10+j*3,24+j*3,5,6,1);box(10+j*3,24+j*3,3,5,3)
      box(26+j*3,33-j*3,5,6,1);box(26+j*3,33-j*3,2,4,2)
    }
    const crown=(x,y,w,h,t)=>{
      block(x,y,w,h,3,7+t,5+t,9+t)
      box(x,y,w,2,8+t);box(x,y+h-2,w,2,6+t)
      for(let i=1;i<w-2;i+=4){
        const d=(x+i*y)%3
        box(x+i,y+d,2,2,9+t)
        box(x+i+1,y+h-2-d,2,2,6+t)
        dot(x+i+1,y+d,11)
      }
      box(x+1,y-1,3,1,11)
    }
    crown(9,11,22,16,0);crown(23,9,11,14,0)
    crown(14,5,12,9,1);crown(3,14,11,11,1)
    crown(28,17,11,11,0);crown(6,22,10,8,0)
    crown(17,17,13,11,1)
    if(pink){
      for(const [x,y] of [[5,26],[32,26],[37,25],[12,29]]){
        box(x,y,3,6,7);box(x,y+4,2,4,9);box(x,y+9,1,2,10)
      }
      for(const [x,y] of [[10,19],[21,9],[25,21],[33,16],[13,24]]){
        box(x-2,y,5,2,11);box(x,y-2,2,5,10);box(x,y,1,1,4)
      }
      box(42,36,2,2,10);box(8,39,2,1,10)
    }else{
      for(const [x,y] of [[12,17],[22,23],[34,21]]){
        box(x,y,3,4,3);box(x-1,y-1,5,2,1);dot(x,y+1,4)
      }
    }
  })
}

function bee(){
  return tile('24162f 412444 75404a be5b27 ec8527 faba25 ffe671 fff6c2 4887ae 84d8e9 d4fcff ffffff ff817c',({box,block,line,poly})=>{
    // Faceted wings behind the warm velvet stripes.
    for(const [x,y,s] of [[24,4,0],[33,9,1]]){
      poly(8,x-2,y+17,x-5,y+7,x-1,y,x+6,y,x+10,y+4,x+9,y+11,x+3,y+20)
      poly(9,x,y+17,x-3,y+7,x,y+1,x+6,y+1,x+9,y+5,x+7,y+11)
      box(x,y+2,5,5,10);box(x+1,y+2,3,2,11)
      line(x+1,y+15,x+6,y+7,10)
    }
    poly(1,38,23,47,24,38,31)
    for(let i=0;i<6;i++){
      const x=19+i*4,y=[18,17,17,18,21,24][i]
      block(x,y,5,41-y-Math.max(i-1,0)*2,2,i%2?1:5,i%2?0:4,i%2?2:6)
    }
    box(19,40,3,5,1);box(14,43,5,3,0)
    box(31,38,3,5,1);box(29,42,4,3,0)
    block(4,22,20,16,3,5,3,6);box(6,19,16,3,6)
    box(6,38,16,3,4);box(4,24,2,10,6)
    for(const x of [7,18]){
      box(x,26,4,6,0);box(x,26,2,2,11)
      box(x-1,33,5,2,12)
    }
    box(13,33,4,2,0);box(14,35,2,1,2)
    line(10,20,6,12,0);line(18,20,16,9,0)
    block(3,10,5,4,1,1,0,2);block(13,7,5,4,1,1,0,2)
    box(5,10,2,1,10);box(14,7,2,1,10)
  })
}

function chest(){
  return tile('241833 502539 7f3530 b84c26 d67736 f39e49 99501d e58628 ffbd37 ffe37b fff9db 154581 1c9ed6 61fff4',({box,line,block,poly})=>{
    block(3,26,30,20,6,3,1,2)
    for(const y of [28,34,40]){
      box(4,y,28,1,5);box(4,y+1,28,3,4);box(4,y+5,28,1,1)
      line(33,y+4,44,y-2,2)
    }
    for(const x of [4,27]){
      block(x,26,4,20,1,8,6,9);box(x,26,1,18,9)
      box(x+1,40,2,2,6)
    }
    box(3,43,30,3,6);box(3,43,30,1,9)
    poly(6,33,43,45,37,45,40,33,46)
    block(2,24,32,4,6,0,0,1)
    block(2,20,32,6,6,4,2,5)
    block(4,15,28,6,6,4,2,5)
    block(8,12,20,5,6,5,3,4)
    box(8,13,20,1,9);box(4,18,27,1,2)
    for(const x of [5,26]){
      box(x,15,5,10,8);box(x+1,13,5,5,9)
      poly(9,x+1,13,x+13,7,x+18,7,x+6,13)
      line(x+1,13,x+12,7,10);box(x,17,1,7,9)
    }
    block(2,24,32,3,6,8,6,9)
    box(11,23,14,12,1);block(12,22,12,11,1,8,6,9)
    box(14,24,8,7,11);box(15,24,6,5,12);box(15,24,4,3,13);box(15,24,2,1,10)
  })
}

function lantern(){
  return tile('221a3b 343353 47576b 6f402b a36234 d28732 f1ad43 ffdf83 fff4bc ff7522 ffa232 fff776 fffff1 5fa5a2',({box,line,block,poly})=>{
    block(17,4,11,3,1,5,3,7);box(16,6,3,9,4);box(26,6,3,9,4)
    box(17,6,1,6,7);box(26,6,1,5,6)
    block(7,42,25,5,5,1,0,4);block(5,40,27,4,6,5,3,7)
    block(8,21,23,19,5,10,9,7)
    box(10,23,19,14,11);box(13,25,13,11,8);box(16,26,7,8,12)
    poly(10,32,23,39,19,39,32,32,36)
    for(const x of [7,29,39]){
      const y=x===39?15:20
      box(x,y,3,20,3);box(x,y,1,19,6)
    }
    for(let i=0;i<2;i++){
      line(9,22+i,28,37+i,4);line(9,37+i,28,22+i,4)
    }
    block(17,28,4,4,1,6,3,7)
    block(5,18,28,4,5,2,1,13);block(8,15,22,4,5,5,3,7)
    block(12,12,14,4,5,2,1,13)
    box(6,20,24,1,7);box(7,41,23,1,7)
  })
}

function crystal(fire){
  const palette=fire?
    '340f36 5b1d40 8c2244 c63234 f16421 f6a11e ffdb3e fff991 fffdd8 5c4054 352843':
    '191b44 42237a 494dbc 2e7de8 1fc1e5 44ecda 89ffed dcfff8 ffffff 6a5486 353463'
  return tile(palette,({box,poly,line,glint})=>{
    function shard(x,y,w,h,lean){
      const top=x+lean,t=y-h,u=t+Math.round(h*.24)
      poly(1,x-w,y-3,top-w,u,top,t,top+w,u,x+w,y-3,x,y)
      poly(4,x-w,y-4,top-w,u,top,t+3,x,y-1)
      poly(6,top-w,u,top,t,top+w,u,top,u+4)
      poly(3,top,t,top+w,u,top,u+4)
      poly(2,top,u+4,top+w,u,x+w,y-4,x,y-2)
      poly(5,top-w,u,top,u+4,x,y-2)
      line(top-w,u,top,t,8);line(top-w,u,x-w,y-5,7)
      line(top,u+4,x,y-3,6)
      poly(4,top+w,u,x+w,y-4,x,y-2)
      line(top,u+4,top+w-1,u,5)
    }
    shard(14,43,6,24,-6);shard(34,42,6,28,5);shard(23,45,9,43,2)
    shard(19,45,5,17,-4);shard(30,44,6,19,3)
    box(11,43,23,3,10);box(5,41,9,4,9);box(28,42,13,4,9)
    box(13,46,17,1,1);box(11,42,8,2,9);box(22,44,5,2,9)
    if(fire){box(18,43,4,1,5);box(21,44,1,3,6);box(32,42,2,3,4)}
    glint(17,14,8);glint(37,8,7);glint(8,32,8)
  })
}

function pick(){
  return tile('201d39 452b42 713d38 b36539 f3a653 733938 cd8030 ffb943 ffe781 354b70 3d86a2 74cbd1 c0fff0 ffffff',({poly,line,box,glint})=>{
    poly(2,4,40,34,8,40,13,10,46,4,46)
    poly(4,4,40,34,8,37,11,7,43)
    line(7,43,36,12,3)
    for(let i=0;i<4;i++)line(7+i*3,37-i*3,12+i*3,42-i*3,1)
    poly(7,3,42,7,38,13,43,9,47,4,47)
    line(4,42,9,46,8)
    poly(9,3,13,10,7,23,6,33,10,41,20,45,32,43,43,38,33,31,24,20,15,12,13)
    poly(10,4,12,12,7,24,7,20,14,12,12)
    poly(11,4,12,10,7,23,6,33,10,41,20,45,32,43,43,40,29,34,20,19,10,12,10)
    line(11,7,23,6,13);line(33,10,41,20,12);line(41,21,44,32,12)
    poly(10,33,21,39,24,43,41,38,30)
    poly(5,19,15,31,3,39,12,28,24)
    poly(7,19,14,30,3,38,11,27,22)
    poly(8,19,14,30,3,33,6,22,17)
    box(27,10,5,5,9);box(27,10,3,3,12)
    glint(17,6,13)
  })
}

function mushroom(){
  return tile('331735 64334a 9d4f4b ca775c f8b87c ffe6ab fffff0 962150 d52e4e ff5650 ff9a63 12604b 68b745 cbea67',({box,block,dot})=>{
    block(14,43,20,4,2,11,11,12)
    for(const x of [7,32]){
      box(x,37,4,6,12);box(x-2,35,4,3,13);box(x+2,40,6,5,11)
    }
    block(15,22,15,22,2,4,2,2);box(15,27,12,15,5)
    box(18,26,6,15,6);box(13,38,4,5,5);box(27,40,5,4,3)
    for(const x of [17,23]){
      box(x,32,2,4,1);dot(x,32,6)
    }
    box(20,37,3,1,1)
    block(6,21,31,6,3,7,1,2)
    box(8,24,28,3,4)
    for(let i=0;i<6;i++)box(10+i*4,24,2,3,3)
    block(3,18,36,6,3,8,7,9);block(6,12,30,7,3,9,7,10)
    block(11,7,20,7,3,9,8,10);block(15,4,13,4,2,10,8,6)
    box(4,22,34,2,7)
    for(const [x,y,w] of [[6,16,6],[14,7,7],[19,17,8],[28,9,5],[32,18,5]]){
      box(x,y+1,w,3,5);box(x+1,y,w-2,4,6)
    }
  })
}

function torch(){
  return tile('311c35 543144 975434 c4743d f3a648 41425c 75728a e8b568 b93926 f36523 ffad25 ffda4b fff398 fffff4',({box,poly,block,line})=>{
    block(18,25,9,22,2,2,1,3)
    box(19,26,2,20,4);box(22,26,3,15,3)
    for(const y of [34,41])block(17,y,11,3,2,5,1,6)
    block(14,25,17,6,2,5,1,6)
    block(12,22,21,5,3,2,1,3)
    for(const x of [14,21,28])box(x,23,3,5,7)
    poly(8,15,24,10,17,11,9,15,13,20,6,21,1,26,4,31,12,35,7,36,18,32,24)
    poly(9,15,23,11,14,17,17,23,4,29,16,35,11,31,23)
    poly(10,18,24,14,17,19,19,23,9,28,17,33,14,29,24)
    poly(11,18,24,21,17,23,13,25,19,29,17,27,24)
    box(21,20,5,4,12);box(22,18,2,5,13)
    line(14,24,31,24,11);box(19,29,9,1,7)
    box(11,4,2,3,10);box(39,14,2,3,11);box(31,2,2,2,12)
  })
}

function golem(){
  return tile('170f2a 2b1e3e 483454 6c5170 9a6984 332c51 a7403d ed5426 ff972f ffe263 fff4b4 ffffff',({block,box,poly,line})=>{
    for(const x of [10,25]){
      block(x,35,10,12,2,2,1,3)
      box(x+1,40,9,2,7);box(x+2,40,6,1,9)
      block(x-2,43,12,4,2,3,1,4)
    }
    block(11,22,22,16,3,1,0,2)
    for(const x of [2,33]){
      block(x,24,9,14,2,3,1,4)
      block(x,32,9,8,2,2,1,3);box(x,29,9,2,7);box(x+1,29,5,1,9)
      box(x+2,34,1,5,1);box(x+6,34,1,5,1)
    }
    poly(7,15,28,21,23,28,28,21,36)
    poly(9,17,28,21,25,25,28,21,33)
    box(20,27,2,3,10);line(24,29,31,26,8);line(17,29,13,31,7)
    block(9,10,25,14,3,2,1,3)
    block(7,10,28,4,3,3,2,4);box(9,14,24,8,0)
    block(11,8,8,4,3,3,1,4);block(27,6,5,6,2,3,1,4)
    box(20,6,2,4,7);box(18,9,3,3,8);box(19,10,1,2,10)
    for(const x of [13,25]){
      box(x,15,5,6,6);box(x,16,5,4,8);box(x+1,16,3,3,10)
      box(x+1,16,2,1,11)
    }
    box(19,19,4,1,9);box(20,20,2,1,9)
  })
}

function bird(){
  return tile('231e3e 323262 29548d 3489ad 1cbcbc 7ce8cb d9ffdc ffffff 814531 ce722e ffba3a ffed8c f58882 73406a',({box,poly,block,line})=>{
    for(const x of [16,26]){
      box(x,37,3,9,9);box(x-4,44,9,2,10)
    }
    poly(2,30,27,46,16,45,24,41,30,45,31,36,36,29,33)
    line(33,27,45,19,5);line(34,30,44,24,4)
    box(30,8,3,18,8);box(30,8,1,15,10)
    for(const x of [23,32]){
      box(x,4,9,8,10);box(x+1,3,7,2,11);box(x+2,6,5,4,-1)
    }
    block(11,27,21,12,3,4,2,5)
    box(15,39,14,2,2);box(12,29,9,8,6)
    block(7,17,14,14,2,4,2,5)
    box(10,14,9,4,5);box(11,11,4,4,4);box(14,9,5,4,3)
    poly(10,8,22,1,26,9,28);box(4,25,5,1,11)
    box(8,23,12,7,6);box(11,19,5,6,0);box(11,19,2,2,7)
    box(15,25,4,2,12)
    block(21,28,13,8,2,3,2,5)
    box(24,36,7,2,2);box(25,29,7,5,10);box(26,30,4,3,8)
    box(23,29,2,1,6)
  })
}

const render={tree:()=>canopy(false),blossom:()=>canopy(true),gem:()=>crystal(false),
  ember:()=>crystal(true),bee,chest,lantern,pick,mushroom,torch,golem,bird}
// One mirrored pose for each side and expression. The cuff and its emblem
// identify the lane even when the corresponding pad is covered by a note.
export function gloveSprite(right,hit){
  const key='glove-'+right+'-'+hit
  if(cache.has(key))return cache.get(key)
  const cuff=right?'193f94 1f88d8 15c6ee 88fcff':'8c224d d82b59 ff5184 ffbbcf'
  const sprite=tile('241931 995751 da9364 ffc484 ffe6ad fff5d3 fffff6 ff8494 '+cuff,({box,line,dot,poly})=>{
    for(const [x,y] of [[4,12],[12,6],[20,2],[28,7]]){
      box(x,y+1,6,22-y,3);box(x,y+1,5,22-y,5)
      box(x+1,y,4,2,6);box(x,y+2,2,16-y,6)
      box(x+5,17,1,4,4)
    }
    box(4,20,30,12,5)
    box(4,21,2,9,6)
    poly(3,4,28,6,28,11,33,31,33,40,25,46,21,46,25,34,38,12,38)
    poly(5,6,26,33,26,41,19,45,19,44,24,33,35,12,35)
    line(34,26,41,19,6);box(41,19,4,2,6)
    for(const x of [11,25]){
      if(hit){
        for(let i=0;i<2;i++){
          line(x,23+i,x+2,21+i,0);line(x+2,21+i,x+4,23+i,0)
        }
      }else{
        box(x,22,4,5,0);box(x+1,22,2,2,6);box(x+1,26,2,1,1)
      }
      box(x-1,28,5,2,7)
    }
    box(18,29,4,1,0);dot(17,28,0);dot(22,28,0)
    if(hit){box(17,27,6,4,0);box(18,30,4,1,7)}
    box(10,36,25,10,8);box(10,36,24,8,9);box(11,36,21,6,10)
    box(10,36,24,1,11);box(12,38,2,4,11);box(30,38,2,4,9)
    if(right){box(21,37,2,7,6);box(18,39,8,2,6);box(20,38,4,4,6)}
    else{box(19,38,6,3,6);dot(21,38,10);box(20,41,4,1,6);box(21,42,2,1,6)}
  })
  cache.set(key,sprite)
  return sprite
}
export function blockSprite(id){
  const key=Object.hasOwn(render,id)?id:'tree'
  if(!cache.has(key))cache.set(key,render[key]())
  return cache.get(key)
}
