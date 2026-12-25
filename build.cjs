const fs=require('fs'), esbuild=require('esbuild');
const read=f=>fs.readFileSync(f,'utf8');
const font=read('node_modules/@fontsource-variable/manrope/wght.css')
  .match(/@font-face[^}]+}/g).filter(x=>/manrope-(latin|cyrillic)-wght/.test(x)).join('\n')
  .replace(/url\(\.\/files\/([^)]+)\)/g,(_,name)=>'url(data:font/woff2;base64,'+fs.readFileSync('node_modules/@fontsource-variable/manrope/files/'+name).toString('base64')+')');
const worker=esbuild.buildSync({entryPoints:['src/decode-worker.js'],bundle:true,write:false,target:'es2021',minify:true}).outputFiles[0].text
const script=esbuild.buildSync({entryPoints:['src/app.js'],bundle:true,write:false,target:'es2021',minify:true,legalComments:'inline'}).outputFiles[0].text
const game=esbuild.buildSync({entryPoints:['src/hand-game.js'],bundle:true,write:false,target:'es2021',minify:true}).outputFiles[0].text
const licenses=['utif','pako','libheif-js','libheif-js/libheif-wasm','three','lucide','mp4-muxer','@fontsource-variable/manrope'].map(m=>m+'\n'+read('node_modules/'+m+'/LICENSE')).join('\n\n')
const html=read('src/layout.html')
.replace('<!--WORKER-->',()=>'<script type="text/plain" id="image-codecs">'+worker.replace(/<\/script/gi,'<\\/script')+'</script>').replace('/*STYLE*/',()=>read('src/style.css'))
.replace('/*FONT*/',()=>font)
.replace('/*FOREST*/',()=>fs.readFileSync('assets/Forest 1812.png').toString('base64'))
.replace('<!--GAME-->',()=>'<script type="text/plain" id="gameRunner">'+game.replace(/<\/script/gi,'<\\/script')+'</script>')
.replace('/*APP*/',()=>script.replace(/<\/script/gi,'<\\/script'))
.replace('<!--LICENSES-->',()=>'<script type="text/plain" id="licenses">'+licenses+'</script>')
fs.writeFileSync('index.html',html)
