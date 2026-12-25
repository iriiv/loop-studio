const {chromium}=require('playwright')
const path=require('node:path')
const fs=require('node:fs/promises')
const {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')

async function test(){
  const browser=await chromium.launch({channel:'chrome',args:[process.platform==='darwin'?'--use-angle=metal':'--enable-unsafe-swiftshader']})
  const dir=process.env.BLOCK_DIR
  try{
    const context=await browser.newContext({viewport:{width:1360,height:930},acceptDownloads:true,offline:true})
    const p=await context.newPage()
    const errors=[],requests=[]
    p.context().on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url())})
    const watch=page=>page.on('pageerror',e=>errors.push(e.message))
    watch(p)
    const set=(id,value)=>p.locator('#'+id).evaluate((el,v)=>{
      el.value=v
      el.dispatchEvent(new Event('input'))
      el.dispatchEvent(new Event('change'))
    },value)
    async function seek(t){
      await set('seek',t)
      return p.locator('#view').evaluate(el=>el.toDataURL())
    }
    async function download(id,name){
      const [file]=await Promise.all([p.waitForEvent('download'),p.click('#'+id)])
      if(dir&&name)await file.saveAs(path.join(dir,name))
      return file.path()
    }
    async function png(id,w,h,name){
      const bytes=await fs.readFile(await download(id,name))
      assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a')
      assert.equal(bytes.readUInt32BE(16),w)
      assert.equal(bytes.readUInt32BE(20),h)
      return bytes
    }

    await p.goto(pathToFileURL(path.resolve('index.html')).href+'#blocks')
    await p.evaluate(()=>document.fonts.ready)
    assert.equal(await p.inputValue('#world'),'blocks')
    assert(!await p.isChecked('#blockOnly'))
    assert(await p.isChecked('#blockProps'))
    assert(await p.isVisible('#chartPanel'))
    if(process.env.BLOCK_QA)await p.screenshot({path:path.join(process.env.BLOCK_QA,'blocks-editor.png'),fullPage:true})
    const scenes=['meadow','sakura','mine','forge']
    assert.equal(await p.locator('#blockPicker button[data-scene]').count(),scenes.length)
    await p.check('#blockOnly')
    assert(await p.isHidden('#chartPanel'))
    const backgrounds=new Set()
    for(const scene of scenes){
      await p.click('#blockPicker button[data-scene="'+scene+'"]')
      assert.equal(await p.inputValue('#world'),scene)
      backgrounds.add(await seek(3))
      if(dir||scene==='meadow')await png('blockSave',1080,1920,scene+'.png')
    }
    assert.equal(backgrounds.size,scenes.length,'Expected four distinct landscapes at the same timestamp')
    await p.uncheck('#blockOnly')
    assert(await p.isVisible('#chartPanel'))
    await p.selectOption('#world','blocks')
    await set('duration',16)
    const initial=await seek(3)
    assert(initial!==await seek(6),'Missing movement')
    assert(initial===await seek(3),'Seeking should reproduce the same frame')

    const bee=p.locator('#blockLayer button')
    await p.click('#blockPalette button[data-item="bee"]')
    assert.equal(await bee.count(),1)
    assert(initial!==await seek(3),'Added bee should appear in the actual canvas')
    await bee.scrollIntoViewIfNeeded()
    const box=await bee.boundingBox()
    const x=box.x+box.width/2,y=box.y+box.height/2
    const board=await p.locator('#view').boundingBox()
    const dx=x<board.x+board.width/2?42:-42
    const dy=y<board.y+board.height/2?50:-50
    await p.mouse.move(x,y)
    await p.mouse.down()
    await p.mouse.move(x+dx,y+dy,{steps:8})
    await p.mouse.up()
    const moved=await bee.boundingBox()
    assert(Math.abs(moved.x-box.x)>20&&Math.abs(moved.y-box.y)>20,'Dragging should move both axes')
    const beforeResize=await seek(3)
    const next=await p.locator('#blockSize').evaluate(el=>+el.value===+el.max?el.min:el.max)
    await set('blockSize',next)
    assert(beforeResize!==await seek(3),'Resize should affect the rendered bee')
    const resized=await bee.boundingBox()
    const view=await p.locator('#view').boundingBox()
    const placedX=(resized.x+resized.width/2-view.x)*720/view.width
    const placedY=(resized.y+resized.height/2-view.y)*1280/view.height
    const icon=await png('itemSave',480,480)
    const alpha=await p.evaluate(async encoded=>{
      const image=await createImageBitmap(new Blob([Uint8Array.from(atob(encoded),c=>c.charCodeAt(0))]))
      const g=new OffscreenCanvas(image.width,image.height).getContext('2d')
      g.drawImage(image,0,0)
      const data=g.getImageData(0,0,image.width,image.height).data
      return [data[3],data.some((v,i)=>i%4===3&&v>128)]
    },icon.toString('base64'))
    assert.deepEqual(alpha,[0,true],'Bee PNG should have a transparent corner and visible pixels')

    await p.click('#tryGame')
    await p.frameLocator('#gameFrame').locator('body[data-state=ready]').waitFor()
    const html=await fs.readFile(await download('saveGame'),'utf8')
    const placements=await p.evaluate(s=>JSON.parse(new DOMParser().parseFromString(s,'text/html').getElementById('level').textContent).placements,html)
    assert.equal(placements.length,1)
    const item=placements[0]
    assert.equal(item.id,'bee')
    assert(Math.abs(item.x-placedX)<3&&Math.abs(item.y-placedY)<3,'Saved game should use the dragged center')
    assert.equal(item.size,+next,'Saved game should include the resized width')
    const standalone=await p.context().newPage()
    watch(standalone)
    await standalone.setContent(html)
    await standalone.waitForSelector('body[data-state=ready]')
    await standalone.close()
    await p.click('#closeGame')
    await p.click('#blockRemove')
    assert.equal(await bee.count(),0)
    assert(initial===await seek(3),'Removing the bee should restore the original canvas')

    if(dir){
      await fs.mkdir(path.join(dir,'items'),{recursive:true})
      const items=p.locator('#blockPalette button')
      assert.equal(await items.count(),12)
      for(const button of await items.all()){
        const id=await button.getAttribute('data-item')
        await button.click()
        await png('itemSave',480,480,'items/'+id+'.png')
        await p.click('#blockRemove')
      }
      await p.click('#tryGame')
      await p.frameLocator('#gameFrame').locator('body[data-state=ready]').waitFor()
      await download('saveGame','Block Beats.html')
      await p.click('#closeGame')
      await standalonePreview(context,dir,watch)
      await p.selectOption('#resolution','720')
      await p.click('#fps [data-v="30"]')
      await p.click('#video')
      await p.waitForFunction(()=>{
        const v=document.getElementById('movie')
        return !document.getElementById('warn').hidden||(!v.hidden&&v.readyState>=2)
      },null,{timeout:180000})
      assert(!await p.isVisible('#warn'),await p.textContent('#warn'))
      const info=await p.locator('#movie').evaluate(v=>[v.videoWidth,v.videoHeight,v.duration,v.captureStream().getAudioTracks().length])
      assert.deepEqual(info,[720,1280,16,0])
      await download('save','Block Beats.mp4')
      await p.click('#edit')
    }
    await p.setViewportSize({width:350,height:800})
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Page too wide at 350px')
    assert.deepEqual(errors,[])
    assert.deepEqual(requests,[])
    console.log('Block scenes, assets, game and offline editor OK')
  }finally{await browser.close()}
}
async function standalonePreview(context,dir,watch){
  const page=await context.newPage()
  watch(page)
  await page.goto(pathToFileURL(path.resolve(dir,'Block Beats.html')).href)
  await page.waitForSelector('body[data-state=ready]')
  await page.click('#start')
  await page.waitForSelector('body[data-state=playing]')
  await page.keyboard.press('f')
  await page.close()
}
test().catch(e=>{console.error(e);process.exitCode=1})
