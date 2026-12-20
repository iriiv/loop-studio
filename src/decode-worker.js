// These codecs run on demand in a disposable worker, also when offline.
function checkSize(width,height){
  if(!(width>0&&height>0&&width*height<=64e6))throw Error('size')
}
self.onmessage=async({data:{kind,buffer}})=>{
  try{
    let pixels,width,height
    if(kind==='heif'){
      const lib=require('libheif-js/wasm-bundle')
      const image=new lib.HeifDecoder().decode(new Uint8Array(buffer))[0]
      width=image.get_width()
      height=image.get_height()
      checkSize(width,height)
      const frame=await new Promise(resolve=>image.display(new ImageData(width,height),resolve))
      pixels=frame.data
    }else{
      const tiff=require('utif')
      const page=tiff.decode(buffer)[0]
      checkSize(page.t256[0],page.t257[0])
      tiff.decodeImage(buffer,page)
      width=page.width
      height=page.height
      pixels=new Uint8ClampedArray(tiff.toRGBA8(page))
    }
    self.postMessage({pixels,width,height},[pixels.buffer])
  }catch(e){self.postMessage({error:e.message==='size'?'size':'decode'})}
}
