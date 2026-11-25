'use strict';
// Exercises the real Chromium paste event and editor import pipeline using
// synthetic files. It never reads or writes the Windows system clipboard.
const {app,BrowserWindow}=require('electron');
const {spawn}=require('node:child_process');
const path=require('node:path');
const fs=require('node:fs/promises');
const assert=require('node:assert/strict');
const {PNG}=require('pngjs');

const root=path.resolve(__dirname,'..');
const profile=path.join(root,'.qa','clipboard-electron-'+Date.now());
app.setPath('userData',profile);
if(process.argv.includes('--software-rendering'))app.disableHardwareAcceleration();
let service,window;
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const evaluate=code=>window.webContents.executeJavaScript(code,true);
async function wait(check,label,ms=30000){
  const until=Date.now()+ms;
  while(Date.now()<until){if(await check())return;await delay(150);}
  throw Error('Timeout: '+label);
}
async function run(){
  await fs.mkdir(profile,{recursive:true});
  const env={...process.env,TECMI_DATA_DIR:path.join(profile,'data'),UNES_BACKUP_DIR:path.join(profile,'backups'),UNES_CONTENT_DIR:path.join(profile,'content-packs'),UNES_DESKTOP_PORT:'0',NODE_ENV:'production'};
  delete env.NODE_OPTIONS;delete env.ELECTRON_RUN_AS_NODE;
  service=spawn(path.join(root,'desktop/runtime/node.exe'),[path.join(root,'desktop/sidecar.cjs')],{cwd:root,env,windowsHide:true,stdio:['ignore','ignore','pipe','ipc']});
  let errors='';service.stderr.on('data',data=>errors+=data.toString().slice(0,2000));
  const port=await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('El backend de prueba no inició. '+errors)),30000);
    service.once('error',reject);service.on('message',message=>{if(message.type==='ready'){clearTimeout(timer);resolve(message.port);}else if(message.type==='failed'){clearTimeout(timer);reject(Error(message.message));}});
  });
  window=new BrowserWindow({show:false,width:1280,height:800,webPreferences:{contextIsolation:true,nodeIntegration:false,sandbox:true,backgroundThrottling:false}});
  await window.loadURL('http://127.0.0.1:'+port+'/');
  await evaluate('Promise.all([window.UnesEditor.ready,window.UnesBackend.ready])');
  await wait(()=>evaluate("!!document.querySelector('#homeCreate')"),'inicio');
  await evaluate("document.querySelector('#homeCreate').click()");
  await wait(()=>evaluate("!document.querySelector('.app').hidden"),'editor');
  const png=new PNG({width:32,height:20});
  for(let i=0;i<png.data.length;i+=4){png.data[i]=33;png.data[i+1]=142;png.data[i+2]=211;png.data[i+3]=255;}
  const base64=PNG.sync.write(png).toString('base64');
  const before=await evaluate('window.UnesEditor.document().layers.length');
  const emitted=await evaluate(`(()=>{const bytes=Uint8Array.from(atob(${JSON.stringify(base64)}),c=>c.charCodeAt(0));const file=new File([bytes],'prueba-portapapeles.png',{type:'image/png'});const clipboard=new DataTransfer();clipboard.items.add(file);const e=new ClipboardEvent('paste',{bubbles:true,cancelable:true,clipboardData:clipboard});document.querySelector('#stageWrap').dispatchEvent(e);return {prevented:e.defaultPrevented,files:e.clipboardData.files.length,type:e.clipboardData.files[0].type};})()`);
  assert.equal(emitted.files,1);assert.equal(emitted.type,'image/png');
  await wait(()=>evaluate(`window.UnesEditor.document().layers.length>${before}`),'imagen pegada');
  const after=await evaluate(`(()=>{const d=window.UnesEditor.document();const layer=d.layers.at(-1);return {count:d.layers.length,type:layer.type,name:layer.name,source:layer.src,width:layer.w,height:layer.h};})()`);
  assert.equal(after.count,before+1);assert.equal(after.type,'image');assert.ok(after.source.startsWith('/api/assets/')||after.source.startsWith('data:image/png;base64,'));assert.ok(after.width>0&&after.height>0);
  await evaluate("document.querySelector('#undoBtn').click()");
  await wait(()=>evaluate(`window.UnesEditor.document().layers.length===${before}`),'deshacer');
  const report={status:'passed',electron:process.versions.electron,profileIsolated:true,systemClipboardTouched:false,syntheticClipboardEvent:true,nativeCtrlVTested:false,explorerFileClipboardTested:false,decodedPixels:[32,20],imported:after,defaultPrevented:emitted.prevented,undo:true};
  await fs.writeFile(path.join(profile,'result.json'),JSON.stringify(report,null,2));
  console.log(JSON.stringify(report));
}
app.whenReady().then(run).then(()=>app.quit(),error=>{console.error(error.stack);app.exitCode=1;app.quit();});
app.on('before-quit',()=>{if(service?.connected)service.send({type:'shutdown'});});
setTimeout(()=>{console.error('Tiempo de prueba agotado');app.exit(1);},60000).unref();
