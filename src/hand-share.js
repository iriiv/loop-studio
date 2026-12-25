import {encode} from './export'

const $=id=>document.getElementById(id)
export function saveFile(blob,title,ext){
  const a=document.createElement('a')
  a.download='Loop Studio - '+title.replace(/[\\/:*?"<>|]/g,'-')+'.'+ext
  const url=a.href=URL.createObjectURL(blob)
  a.click()
  setTimeout(()=>URL.revokeObjectURL(url),60000)
}
function base64(blob){
  return new Promise((resolve,reject)=>{
    const reader=new FileReader()
    reader.onload=()=>resolve(reader.result)
    reader.onerror=()=>reject(reader.error)
    reader.readAsDataURL(blob)
  })
}
function cover(image){
  if(!image)return null
  const canvas=document.createElement('canvas')
  canvas.width=864;canvas.height=1536
  const ratio=Math.max(canvas.width/image.width,canvas.height/image.height)
  const w=image.width*ratio,h=image.height*ratio
  canvas.getContext('2d').drawImage(image,(canvas.width-w)/2,(canvas.height-h)/2,w,h)
  return canvas.toDataURL('image/webp',.94)
}
function page(level){
  const data=JSON.stringify(level).replace(/</g,'\\u003c')
  return '<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">'+
    '<title>Loop Studio</title><style>'+$('studioFont').textContent+'</style><body>'+
    '<script id="level" type="application/json">'+data+'</script>'+
    '<script>'+$('gameRunner').textContent+'</script></body></html>'
}
let job=null
export async function showGame(config,pcm){
  const dialog=$('gameDialog'),box=$('gameFrame'),save=$('saveGame')
  const notice=$('gameInfo'),include=$('gameSound')
  const task=job={cancelled:false}
  const level={...config,art:cover(config.art),audio:null,
    cues:config.cues.map(({time,hand,power})=>({time,hand,power})),
    energy:Array.from(config.energy,v=>Math.round(v*100)/100)}
  const close=()=>{
    task.cancelled=true
    box.removeAttribute('srcdoc')
    save.onclick=include.onchange=null
    job=null
  }
  dialog.onclose=close
  $('closeGame').onclick=()=>dialog.close()
  save.disabled=include.disabled=true
  $('gameSoundField').hidden=!pcm
  include.checked=!!pcm&&!$('muteExport').checked
  notice.textContent='Подготовка игры…'
  dialog.showModal()
  let failure=''
  if(pcm)try{
    const audio=await encode(null,config,pcm,null,task)
    if(task.cancelled)return
    level.audio=await base64(audio)
  }catch{
    failure='Браузер не смог встроить звук. Игра доступна без музыки.'
    include.checked=false
  }
  if(task.cancelled||job!==task)return
  function describe(){
    notice.textContent=failure||(include.checked?'В файл войдут выбранный отрывок и разметка.':'В файл войдут сцена и разметка без музыки.')
  }
  include.disabled=!level.audio
  include.onchange=describe
  describe()
  box.srcdoc=page({...level,audio:$('sound').checked?level.audio:null})
  save.disabled=false
  save.onclick=()=>{
    const html=page({...level,audio:include.checked?level.audio:null})
    saveFile(new Blob([html],{type:'text/html;charset=utf-8'}),level.title,'html')
  }
}
