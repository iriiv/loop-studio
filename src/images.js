// Use the browser decoder for native codecs, including EXIF orientation.
// Animated raster images are frozen on their first frame by createImageBitmap.
export async function decodeImage(file){
  if(file.size>64*1024*1024)throw Error('Максимальный размер файла — 64 МБ.')
  const header=new Uint8Array(await file.slice(0,12).arrayBuffer())
  const id=String.fromCharCode(...header)
  const kind=/^....ftyp(heic|heix|heim|heis|hevc|hevx|hevm|hevs|mif1|msf1)/s.test(id)?'heif':
    /^(II\x2a\0|MM\0\x2a)/.test(id)?'tiff':null
  let bitmap
  try{
    bitmap=await createImageBitmap(file)
  }catch{
    if(kind)return decodeSpecial(file,kind)
    // Some browsers can display SVG or ICO in <img> but cannot decode
    // them directly into an ImageBitmap. Never insert SVG markup in the page.
    const url=URL.createObjectURL(file)
    try{
      const img=new Image()
      img.src=url
      await img.decode()
      if(!img.naturalWidth||!img.naturalHeight)throw Error()
      const canvas=document.createElement('canvas')
      const scale=Math.min(1,2048/Math.max(img.naturalWidth,img.naturalHeight))
      canvas.width=Math.max(1,Math.round(img.naturalWidth*scale))
      canvas.height=Math.max(1,Math.round(img.naturalHeight*scale))
      canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height)
      bitmap=canvas
    }catch{
      throw Error('Браузер не открыл изображение. Проверьте файл или сохраните его как JPG, PNG или WebP.')
    }finally{URL.revokeObjectURL(url)}
  }
  if(bitmap.width*bitmap.height>64e6){
    bitmap.close?.()
    throw Error('Уменьшите изображение до 64 мегапикселей.')
  }
  return bitmap
}

async function decodeSpecial(file,kind){
  const buffer=await file.arrayBuffer()
  const url=URL.createObjectURL(new Blob([document.getElementById('image-codecs').textContent],{type:'text/javascript'}))
  let worker,timeout
  try{
    worker=new Worker(url)
    const result=await new Promise((resolve,reject)=>{
      timeout=setTimeout(()=>reject(Error('Превышено время обработки изображения.')),30000)
      worker.onmessage=({data})=>resolve(data)
      worker.onerror=()=>reject(Error('Не удалось запустить декодер. Попробуйте JPG или PNG.'))
      worker.postMessage({kind,buffer},[buffer])
    })
    if(result.error==='size')throw Error('Уменьшите изображение до 64 мегапикселей.')
    if(result.error)throw Error('Не удалось прочитать изображение. Попробуйте сохранить его как JPG или PNG.')
    return createImageBitmap(new ImageData(result.pixels,result.width,result.height))
  }finally{
    clearTimeout(timeout)
    worker?.terminate()
    URL.revokeObjectURL(url)
  }
}
