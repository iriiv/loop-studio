const fs=require('fs'), esbuild=require('esbuild');
const read=f=>fs.readFileSync(f,'utf8');
const font=read('node_modules/@fontsource-variable/manrope/wght.css')
  .match(/@font-face[^}]+}/g).filter(x=>/manrope-(latin|cyrillic)-wght/.test(x)).join('\n')
  .replace(/url\(\.\/files\/([^)]+)\)/g,(_,name)=>'url(data:font/woff2;base64,'+fs.readFileSync('node_modules/@fontsource-variable/manrope/files/'+name).toString('base64')+')');
const script=esbuild.buildSync({entryPoints:['src/app.js'],bundle:true,write:false,target:'es2021',minify:true,legalComments:'inline'}).outputFiles[0].text
const licenses=['three','lucide','mp4-muxer','@fontsource-variable/manrope'].map(m=>m+'\n'+read('node_modules/'+m+'/LICENSE')).join('\n\n')
const blender=fs.existsSync('blender_press.py')?read('blender_press.py'):'';
const html=read('src/layout.html').replace('/*STYLE*/',()=>font+read('src/style.css'))
.replace('/*APP*/',()=>('window.blenderScript='+JSON.stringify(blender)+';\n'+read('audio.js')+'\n;'+script).replace(/<\/script/gi,'<\\/script'))
.replace('<!--LICENSES-->',()=>'<script type="text/plain" id="licenses">'+licenses+'</script>')
fs.writeFileSync('index.html',html)
