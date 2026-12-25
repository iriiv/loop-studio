const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const fs=require('node:fs/promises')
const os=require('node:os')
const path=require('node:path')
const assert=require('node:assert/strict')

// Zero-filled PCM validates decoding, clipping, and AAC channel counts without
// embedding any music, relying on a network request or exercising paid APIs.
function emptyWav(seconds,channels=2){
  const bytes=44100*2*channels
  const b=Buffer.alloc(44+Math.round(seconds*44100)*2*channels)
  b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8)
  b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(channels,22)
  b.writeUInt32LE(44100,24);b.writeUInt32LE(bytes,28)
  b.writeUInt16LE(channels*2,32);b.writeUInt16LE(16,34)
  b.write('data',36);b.writeUInt32LE(b.length-44,40)
  return b
}

async function test(){
  const browser=await chromium.launch({channel:'chrome',args:[process.platform==='darwin'?'--use-angle=metal':'--enable-unsafe-swiftshader']})
  const folder=await fs.mkdtemp(path.join(os.tmpdir(),'loop-rhythm-'))
  try{
    const p=await browser.newPage({viewport:{width:1360,height:900},acceptDownloads:true})
    const failures=[],requests=[],downloads=[]
    p.on('pageerror',e=>failures.push(e.message))
    p.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url())})
    p.on('download',d=>downloads.push(d))
    const entry=pathToFileURL(path.resolve('index.html')).href
    await p.goto(entry+'#newyear')
    await p.evaluate(()=>document.fonts.ready)
    const see=id=>p.isVisible('#'+id)
    const change=(id,value)=>p.locator('#'+id).evaluate((e,v)=>{
      e.value=v;e.dispatchEvent(new Event('input'));e.dispatchEvent(new Event('change'))
    },value)
    const frame=()=>p.locator('#view').evaluate(e=>e.toDataURL())
    async function render(seconds,audio,saveTo){
      const count=downloads.length
      await p.click('#video')
      await p.waitForFunction(()=>{
        const v=document.querySelector('#movie')
        return !document.querySelector('#warn').hidden||(!v.hidden&&v.readyState>=2)
      },null,{timeout:180000})
      assert(!await see('warn'),await p.textContent('#warn'))
      assert.equal(downloads.length,count,'Renderer should open preview without a download')
      const info=await p.locator('#movie').evaluate(v=>[v.videoWidth,v.videoHeight,v.duration,v.captureStream().getAudioTracks().length])
      const width=Number(await p.inputValue('#resolution'))
      assert.deepEqual(info,[width,width*16/9,seconds,Number(audio)])
      if(saveTo){
        const [download]=await Promise.all([p.waitForEvent('download'),p.click('#save')])
        await download.saveAs(saveTo)
      }
      console.log('Preview OK',info)
      await p.click('#edit')
    }
    assert(await see('rhythmSource'))
    assert(!await see('artGenerate'))
    assert.equal(await p.inputValue('#world'),'holiday')
    assert.equal(await p.locator('#winterPicker button').count(),4)
    await change('duration',16)
    assert.equal(await p.inputValue('#ending'),'Happy New Year!')
    if(process.env.WINTER_DIR){
      await p.locator('#winterPicker').scrollIntoViewIfNeeded()
      await p.screenshot({path:path.join(process.env.WINTER_DIR,'editor.png')})
    }
    const winters=new Map()
    for(const [i,scene] of ['snow','bakery','aurora','midnight'].entries()){
      await change('seek',2+4*i)
      winters.set(scene,await frame())
      if(process.env.WINTER_DIR)await p.locator('#view').screenshot({path:path.join(process.env.WINTER_DIR,scene+'.png')})
    }
    assert.equal(new Set(winters.values()).size,4)
    await change('seek',4.2)
    const cross=await frame()
    await change('seek',14)
    await change('seek',4.2)
    assert.equal(cross===await frame(),true,'Winter blends must be seekable')
    if(process.env.WINTER_DEMO)await render(16,false,process.env.WINTER_DEMO)
    for(const [i,scene] of ['snow','bakery','aurora','midnight'].entries()){
      await p.click('#winterPicker [data-scene="'+scene+'"]')
      assert.equal(await p.inputValue('#world'),scene)
      assert(!await p.isChecked('#cycleWorlds'))
      await change('seek',2+4*i)
      assert.equal(winters.get(scene)===await frame(),true,'Unexpected scene at '+scene)
    }
    await p.selectOption('#world','auto')
    await p.fill('#songName','Новогодняя песня')
    assert(await see('winterPicker'))
    await p.goto('about:blank')
    await p.goto(entry+'#rhythm')
    await p.evaluate(()=>document.fonts.ready)
    const frames=new Set()
    for(const world of ['candy','neon','snow','forest']){
      await p.selectOption('#world',world)
      frames.add(await frame())
    }
    assert.equal(frames.size,4)
    await p.selectOption('#world','auto')
    await p.fill('#songName','Winter Groove')
    assert.match(await p.textContent('#worldHint'),/Зимний/)
    await change('duration',16)
    await p.check('#cycleWorlds')
    const brightness=async time=>{
      await change('seek',time)
      return p.locator('#view').evaluate(el=>{
        const data=el.getContext('2d').getImageData(0,0,el.width,el.height).data
        let sum=0
        for(let i=0;i<data.length;i+=64)sum+=data[i]+data[i+1]+data[i+2]
        return sum*64/data.length
      })
    }
    const start=await brightness(0),rising=await brightness(.35),lit=await brightness(1)
    const end=await brightness(16),falling=await brightness(15.5)
    assert(start<rising&&rising<lit)
    assert(end<falling&&falling<await brightness(15))
    await change('fadeIn',0)
    assert(await brightness(0)>rising)
    await change('fadeIn',.7)
    await change('seek',5)
    const later=await frame()
    await change('seek',14)
    await change('seek',5)
    assert.equal((await frame())===later,true,'Seeking should use the same frame')
    if(process.env.RHYTHM_DEMO)await render(16,false,process.env.RHYTHM_DEMO)
    await p.selectOption('#resolution','360')
    await p.click('#fps [data-v="24"]')
    await p.click('#artField summary')
    await p.setInputFiles('#wallpaper','examples/Клубника.png')
    await p.waitForSelector('#artSave')
    assert(!await see('cycleField'))
    await p.click('#clearArt')
    assert(await see('cycleField'))
    const filepath=path.join(folder,'Neon_Skies.wav')
    await fs.writeFile(filepath,emptyWav(61.37))
    await p.setInputFiles('#songFolder',folder)
    await p.fill('#songName','neon ski')
    await p.locator('#matches button').click()
    await p.waitForSelector('#waveform')
    assert.equal(await p.inputValue('#duration'),'61.37')
    assert.equal(await p.getAttribute('#seek','max'),'61.37')
    assert.equal(await p.textContent('#seconds'),'1:01,37')
    assert.equal(await p.textContent('#clipTimes'),'0:00 – 1:01,37')
    assert(await p.isDisabled('#fullTrack'))
    assert.equal(await p.inputValue('#songName'),'Neon Skies')
    assert.match(await p.textContent('#worldHint'),/Неоновый/)
    await change('duration',8)
    await change('clipStart',3.25)
    assert.equal(await p.inputValue('#clipStart'),'3.25')
    await p.click('#fullTrack')
    assert.equal(await p.inputValue('#clipStart'),'0')
    assert.equal(await p.inputValue('#duration'),'61.37')
    await p.click('#mode [data-v="press"]')
    await p.click('#mode [data-v="rhythm"]')
    assert.equal(await p.inputValue('#duration'),'61.37')
    await render(61.37,true,process.env.RHYTHM_FULL)
    await change('duration',8)
    await change('clipStart',3.25)
    await p.click('#play')
    await p.waitForFunction(()=>+document.querySelector('#seek').value>.12)
    await change('tempo',118.5)
    await change('sync',145)
    assert.equal(await p.textContent('#syncValue'),'+145 мс')
    await p.click('#difficulty [data-v="hard"]')
    assert.equal(await p.getAttribute('#play','aria-label'),'Пауза')
    await p.click('#play')
    await render(8,true,process.env.RHYTHM_STEREO)
    await p.check('#muteExport')
    await render(8,false)
    await p.click('#mode [data-v="press"]')
    assert(!await see('rhythmSource'))
    assert.equal(await p.inputValue('#duration'),'14')
    await p.click('#mode [data-v="rhythm"]')
    assert.equal(await p.inputValue('#duration'),'8')
    assert.equal(await p.inputValue('#tempo'),'118.5')
    await p.click('#unload')
    assert(!await see('waveform'))
    await p.setInputFiles('#songFile',{name:'Short.wav',mimeType:'audio/wav',buffer:emptyWav(4,1)})
    await p.waitForFunction(()=>document.querySelector('#songInfo').textContent.includes('от 8 секунд'))
    assert(!await p.isDisabled('#video'))
    await p.setInputFiles('#songFile',{name:'Mono.wav',mimeType:'audio/wav',buffer:emptyWav(8,1)})
    await p.waitForSelector('#waveform')
    await render(8,true)
    for(const width of [1440,1024,920,768,390,320]){
      await p.setViewportSize({width,height:880})
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Page too wide at '+width)
    }
    assert.deepEqual(failures,[])
    assert.deepEqual(requests,[])
    console.log('Rhythm editor OK')
  }finally{
    await browser.close()
    await fs.rm(folder,{recursive:true,force:true})
  }
}
module.exports={emptyWav}
if(require.main===module)test().catch(e=>{console.error(e);process.exitCode=1})
