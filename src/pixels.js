// Original sprite, painted one pixel at a time. No external image files.
export function strawberry(){
  const rows=[
    '................',
    '........dd......',
    '....dd.dgD.ddd..',
    '....dgggDdgGd...',
    '...dRGgGGGDrrd..',
    '..dRRGGgDGRrrrd.',
    '.dRwwRdGdRRYrrd.',
    '.dRwRRRYRRRrrrd.',
    '.dRRYRRRRRrrYsd.',
    '.dRRRRRRYRrrrsd.',
    '..dRRYRRrrYrssD.',
    '..dRRRrYrrrssD..',
    '...drrRrrYssD...',
    '....drrsssDD....',
    '.....dssDD......',
    '......dd........'
  ]
  const ink={'.':'#fff1e0',d:'#452035',D:'#581e36',g:'#9fe242',G:'#3bae46',r:'#f82145',R:'#ff4e54',s:'#c81048',Y:'#ffe47c',w:'#fff4d8'}
  const c=document.createElement('canvas');c.width=c.height=512
  const ctx=c.getContext('2d')
  rows.forEach((s,y)=>[...s].forEach((ch,x)=>{ctx.fillStyle=ink[ch];ctx.fillRect(x*32,y*32,32,32)}))
  return c
}

export function pixels(img,crop){
  const c=document.createElement('canvas');c.width=c.height=512
  const g=c.getContext('2d',{willReadFrequently:true})
  const scale=512/(crop?Math.min:Math.max)(img.width,img.height)
  g.fillStyle='#fffbf2';g.fillRect(0,0,512,512)
  g.imageSmoothingEnabled=scale<1;g.imageSmoothingQuality='high'
  const w=img.width*scale,h=img.height*scale
  g.drawImage(img,(512-w)/2,(512-h)/2,w,h)
  const data=g.getImageData(0,0,512,512).data
  // Box filter keeps tiny details from disappearing at low resolutions.
  const levels=[]
  for(let n=1;n<=64;n*=2){
    const colors=[],s=512/n
    for(let y=0;y<512;y+=s)for(let x=0;x<512;x+=s){
      let r=0,b=0,a=0
      for(let j=y;j<y+s;j++)for(let i=(j*512+x)*4;i<(j*512+x+s)*4;i+=4){
        r+=data[i];b+=data[i+1];a+=data[i+2]
      }
      colors.push('#'+[r,b,a].map(v=>Math.round(v/(s*s)).toString(16).padStart(2,'0')).join(''))
    }
    levels.push({n,colors})
  }
  return {canvas:c,levels}
}
