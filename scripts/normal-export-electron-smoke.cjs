'use strict';
// Verify the normal Export dialog using synthetic artwork and an isolated local
// backend/profile. Output is confined to this test's .qa directory.
const {app,BrowserWindow}=require('electron');
const {spawn}=require('node:child_process');
const path=require('node:path');
const fs=require('node:fs/promises');
const assert=require('node:assert/strict');
const {PNG}=require('pngjs');

const root=path.resolve(__dirname,'..');
const profile=path.join(root,'.qa','normal-export-'+Date.now());
app.setPath('userData',profile);
let service,window;
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const evaluate=code=>window.webContents.executeJavaScript(code,true);
async function wait(check,label,ms=30000){
 const until=Date.now()+ms;
 while(Date.now()<until){if(await check())return;await delay(100);}
 throw Error('Timeout: '+label);
}
async function saveViaDialog(format){
 const target=path.join(profile,'export.'+(format==='jpeg'?'jpg':format));
 const complete=new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error('No inició la descarga '+format)),30000);
  window.webContents.session.once('will-download',(_event,item)=>{
   item.setSavePath(target);
   item.once('done',(_e,state)=>{clearTimeout(timer);state==='completed'?resolve():reject(Error('Descarga '+state));});
  });
 });
 await evaluate(`(()=>{document.querySelector('#exportBtn').click();const select=document.querySelector('#exportFormat');select.value=${JSON.stringify(format)};select.dispatchEvent(new Event('change',{bubbles:true}));document.querySelector('#downloadExport').click();})()`);
 await complete;
 return fs.readFile(target);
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
 const document={version:1,name:'Prueba exportación local',width:640,height:360,background:'#e5efff',flow:[],layers:[
  {id:'title',type:'text',name:'Título',text:'Tecmilenio · Diseño editable',fontSize:36,weight:700,fontFamily:'Inter',color:'#102040',x:40,y:70,w:560,h:90,visible:true,locked:false,opacity:1},
  {id:'shape',type:'rect',name:'Forma',x:50,y:180,w:90,h:90,visible:true,locked:false,opacity:1,color:'#2266dd'}
 ]};
 await evaluate(`window.UnesEditor.applyDocument(${JSON.stringify(document)})`);
 const png=await saveViaDialog('png');
 const parsed=PNG.sync.read(png);assert.equal(parsed.width,640);assert.equal(parsed.height,360);
 assert.deepEqual([...parsed.data.subarray(0,4)],[229,239,255,255]);
 const pdf=await saveViaDialog('pdf');assert.equal(pdf.subarray(0,5).toString(),'%PDF-');
 const report={status:'passed',profileIsolated:true,normalExportDialog:true,sandbox:true,sourceSynthetic:true,png:{width:parsed.width,height:parsed.height,bytes:png.length},pdf:{bytes:pdf.length,selectableTextNotClaimed:true}};
 await fs.writeFile(path.join(profile,'result.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
}
function finish(code){if(window&&!window.isDestroyed())window.destroy();if(service&&!service.killed)service.kill();app.exit(code);}
app.whenReady().then(run).then(()=>finish(0),error=>{console.error(error.stack);finish(1);});
setTimeout(()=>{console.error('Tiempo de prueba agotado');app.exit(1);},90000).unref();
