// usage: node render.mjs stills out.jpg t1 t2 ...   |   node render.mjs video f0 f1 out.mp4
import {createRequire} from 'module';const {chromium}=createRequire(import.meta.url)(process.env.PW||'playwright');
import {spawn} from 'child_process';
import {pathToFileURL} from 'url';
import path from 'path';
import fs from 'fs';
const here=path.dirname(new URL(import.meta.url).pathname);
const [mode,...a]=process.argv.slice(2);
const b=await chromium.launch({args:['--allow-file-access-from-files','--use-angle=swiftshader','--use-gl=angle','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const g=await b.newPage({viewport:{width:1080,height:1920}});
g.on('console',m=>{if(m.type()=='error')console.error('PAGE',m.text())});g.on('pageerror',e=>console.error('PAGEERR',e.message));
await g.goto(pathToFileURL(path.join(here,'index.html')).href);await g.waitForFunction('window.READY',null,{timeout:120000});
const grab=t=>g.evaluate(t=>{renderAt(t);return document.getElementById('o').toDataURL('image/jpeg',.93)},t);
if(mode=='stills'){const out=a[0],ts=a.slice(1).map(Number),tmp=fs.mkdtempSync('/tmp/claude-0/st');
 for(let i=0;i<ts.length;i++){const d=await grab(ts[i]);fs.writeFileSync(`${tmp}/${String(i).padStart(2,'0')}.jpg`,Buffer.from(d.split(',')[1],'base64'))}
 const cols=Math.min(ts.length,5),rows=Math.ceil(ts.length/cols);
 await new Promise(r=>spawn('ffmpeg',['-y','-v','error','-framerate','1','-i',`${tmp}/%02d.jpg`,'-vf',`scale=324:576,drawtext=text='%{n}':x=8:y=8:fontsize=28:fontcolor=red,tile=${cols}x${rows}`,'-frames:v','1',out],{stdio:'inherit'}).on('close',r));
}else{const f0=+a[0],f1=+a[1],out=a[2],t0=Date.now();
 const ff=spawn('ffmpeg',['-y','-v','error','-f','image2pipe','-framerate','30','-c:v','mjpeg','-i','-','-c:v','libx264','-preset','medium','-crf','17','-pix_fmt','yuv420p',out],{stdio:['pipe','inherit','inherit']});
 for(let f=f0;f<f1;f++){const d=await grab(f/30);if(!ff.stdin.write(Buffer.from(d.split(',')[1],'base64')))await new Promise(r=>ff.stdin.once('drain',r));if(f%60==0)console.log(out,f,((f-f0+1)/((Date.now()-t0)/1000)).toFixed(2),'fps')}
 ff.stdin.end();await new Promise(r=>ff.on('close',r))}
await b.close();
