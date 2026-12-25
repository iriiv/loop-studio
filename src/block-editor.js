import {blockItems,blockSprite} from './block-items'
import {blockRoute,blockName,isBlock,drawBlocks,drawPlacements} from './blocks'

const $=id=>document.getElementById(id)
const placements=[]
let api,selected,layer
export const blockConfig=()=>({placements,ambient:$('blockOnly').checked,props:$('blockProps').checked})
function refresh(){
  api.stop()
  api.change('items')
}
function select(item){
  selected=item
  $('itemControls').hidden=!item
  $('blockCount').textContent=placements.length||''
  for(const [index,b] of [...layer.children].entries())b.setAttribute('aria-pressed',String(placements[index]===item))
  if(!item)return
  $('itemLabel').textContent=blockItems[item.id]+' · размер'
  $('sizeLabel').textContent=item.size+' px'
  const slider=$('blockSize')
  slider.value=item.size
  slider.style.setProperty('--val',(item.size-slider.min)/(slider.max-slider.min)*100+'%')
}
function move(item,x,y){
  const {size}=item,r=size/2
  item.x=Math.max(r,Math.min(720-r,Math.round(x)))
  item.y=Math.max(r,Math.min(1280-r,Math.round(y)))
  const marker=layer.children[placements.indexOf(item)]
  Object.assign(marker.style,{left:(item.x-r)/7.2+'%',top:(item.y-r)/12.8+'%',width:size/7.2+'%',height:size/12.8+'%'})
}
function remove(){
  if(!selected||api.locked())return
  const i=placements.indexOf(selected)
  layer.children[i].remove()
  placements.splice(i,1)
  select(placements.at(-1))
  refresh()
}
function insert(id){
  if(api.locked())return
  const i=placements.length
  const item={id,size:112}
  placements.push(item)
  const marker=document.createElement('button')
  marker.setAttribute('aria-label',blockItems[id]+' · переместить стрелками')
  layer.append(marker)
  move(item,i%2?626:94,338+(Math.floor(i/2)%6)*136)
  select(item)
  refresh()
  let grab
  marker.onpointerdown=e=>{
    if(e.button!==0||api.locked())return
    marker.setPointerCapture(e.pointerId)
    grab={x:e.clientX,y:e.clientY,cx:item.x,cy:item.y}
    select(item)
  }
  marker.onlostpointercapture=()=>{grab=null}
  marker.onpointermove=e=>{
    if(!grab||!marker.hasPointerCapture(e.pointerId)||api.locked())return
    const box=layer.getBoundingClientRect()
    move(item,grab.cx+(e.clientX-grab.x)*720/box.width,grab.cy+(e.clientY-grab.y)*1280/box.height)
    refresh()
  }
  marker.onclick=()=>select(item)
  marker.onkeydown=e=>{
    if(api.locked())return
    const delta={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key]
    if(delta||e.key==='Delete'||e.key==='Backspace'){
      e.preventDefault()
      select(item)
      if(!delta){remove();return}
      const step=e.shiftKey?10:1
      move(item,item.x+step*delta[0],item.y+step*delta[1])
      refresh()
    }
  }
}
function png(canvas,name){
  const a=document.createElement('a')
  a.download=name+'.png'
  a.href=canvas.toDataURL('image/png')
  a.click()
}
function snapshot(){
  const c=api.config(),time=api.time()
  const n=c.changes.filter(t=>t<=time).length
  const style=blockRoute[(blockRoute.indexOf(c.style)+n)%blockRoute.length]
  const beat=(time-c.offset)*c.bpm/60
  const canvas=document.createElement('canvas')
  canvas.width=1080;canvas.height=1920
  const g=canvas.getContext('2d')
  g.scale(1.5,1.5)
  drawBlocks(g,{style,time,beat,pulse:Math.exp(-((beat%1+1)%1)*6),energy:c.energy[Math.floor(time*30)]||0})
  drawPlacements(g,placements)
  png(canvas,blockName(style))
}
export function initBlocks(handlers){
  api=handlers
  layer=document.createElement('div')
  layer.id='blockLayer'
  layer.hidden=true
  $('view').after(layer)
  for(const id of blockRoute)$('blockOptions').append(new Option(blockName(id),id))
  if(location.hash==='#blocks')$('world').value='blocks'
  $('allBlocks').onclick=()=>{
    $('world').value='blocks'
    api.change('world')
  }
  $('blockProps').onchange=$('blockOnly').onchange=()=>api.change('world')
  $('blockSave').onclick=snapshot
  $('itemSave').onclick=()=>{
    if(!selected)return
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=480
    const g=canvas.getContext('2d')
    g.imageSmoothingEnabled=false
    g.drawImage(blockSprite(selected.id),0,0,480,480)
    png(canvas,blockItems[selected.id])
  }
  $('blockRemove').onclick=remove
  $('blockSize').oninput=e=>{
    if(!selected||api.locked())return
    selected.size=+e.target.value
    move(selected,selected.x,selected.y)
    select(selected)
    refresh()
  }
}
export function blockStatus(choice){
  const visible=choice==='blocks'||isBlock(choice)
  layer.hidden=$('blockTools').hidden=!visible
  if(!visible)return
  $('allBlocks').setAttribute('aria-pressed',String(choice==='blocks'))
  if(!$('blockPalette').children.length)for(const [id,name] of Object.entries(blockItems)){
    const btn=document.createElement('button')
    btn.title=name
    btn.dataset.item=id
    btn.setAttribute('aria-label','Добавить · '+name)
    btn.append(blockSprite(id))
    btn.onclick=()=>insert(id)
    $('blockPalette').append(btn)
  }
}
