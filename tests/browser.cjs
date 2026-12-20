const assert = require('node:assert/strict')
const { chromium } = require('playwright')
const { pathToFileURL } = require('node:url')
const path = require('node:path')
const fs = require('node:fs')

async function test(){
  const browser = await chromium.launch({
    channel:'chrome',
    args: process.platform==='darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader']
  })
  try{
    const page=await browser.newPage({viewport:{width:1360,height:890},acceptDownloads:true})
    const errors=[], downloads=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('download',d=>downloads.push(d))
    await page.goto(pathToFileURL(path.resolve('index.html')).href)
    const input=page.locator('#file')
    async function upload(file,name){
      await input.setInputFiles(file)
      await page.waitForFunction(()=>!document.getElementById('choose').disabled)
      assert.equal(await page.textContent('#filename'),name,await page.textContent('#warn'))
    }
    await upload('examples/Клубника.png','Клубника.png')
    await upload({name:'shape.svg',mimeType:'image/svg+xml',buffer:Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4 4"><circle fill="red" cx="2" cy="2" r="2"/></svg>')},'shape.svg')
    for(const file of process.argv.slice(2)) await upload(file,path.basename(file))
    for(const [name,type] of [['image.webp','image/webp'],['image.jpg','image/jpeg']]){
      const raw=await page.evaluate(t=>document.getElementById('thumb').toDataURL(t).split(',')[1],type)
      await upload({name,mimeType:type,buffer:Buffer.from(raw,'base64')},name)
    }
    const change=(selector,value)=>page.locator(selector).evaluate((el,v)=>{
      el.value=v;el.dispatchEvent(new Event('input'))
    },value)
    await page.selectOption('#resolution','360')
    await page.click('#fps [data-v="24"]')
    await change('#duration',8)
    await change('#strength',100)
    if(process.env.ARTIFACTS)await page.locator('#view').screenshot({path:path.join(process.env.ARTIFACTS,'pressed.png')})
    await page.click('#video')
    await page.waitForFunction(()=>document.querySelector('#movie').readyState>=2)
    assert.equal(downloads.length,0,'Generating MP4 must not start a download')
    const movie=page.locator('#movie')
    assert(await movie.isVisible())
    const info=await movie.evaluate(v=>[v.videoWidth,v.videoHeight,v.duration])
    assert.deepEqual(info,[360,640,8])
    if(process.env.ARTIFACTS)await page.screenshot({path:path.join(process.env.ARTIFACTS,'result.png')})
    await movie.evaluate(v=>v.play())
    await page.waitForFunction(()=>document.querySelector('#movie').currentTime>.25)
    await page.click('#save')
    await page.waitForFunction(()=>document.querySelector('#save').href.startsWith('blob:'))
    if(!downloads.length)await page.waitForEvent('download')
    assert.equal(downloads.length,1)
    assert.equal(downloads[0].suggestedFilename(),'Pixel Press - image.mp4')
    if(process.env.ARTIFACTS)await downloads[0].saveAs(path.join(process.env.ARTIFACTS,'tested.mp4'))
    const saved=await movie.getAttribute('src')
    await change('#strength',50)
    assert(await page.isVisible('#view'))
    await page.click('#video')
    await page.click('#cancel')
    await page.click('#watch')
    assert.equal(await movie.getAttribute('src'),saved)
    await page.click('#edit')
    await page.uncheck('#sound')
    await page.click('#video')
    await page.waitForSelector('#movie:visible')
    assert.notEqual(await movie.getAttribute('src'),saved)
    assert.equal(downloads.length,1)
    assert.deepEqual(errors,[])
    console.log('OK: image imports, playback, manual download, cancellation and re-render')
  }finally{await browser.close()}
}
test().catch(error=>{console.error(error);process.exitCode=1})
