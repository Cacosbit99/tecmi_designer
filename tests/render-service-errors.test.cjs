'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {render}=require('../server/render-service.cjs');

test('export service reports an invalid document separately from a crashed or incomplete worker',async t=>{
 const directory=fs.mkdtempSync(path.join(os.tmpdir(),'unes-render-errors-'));
 const worker=path.join(directory,'worker.cjs');
 fs.writeFileSync(worker,`const fs=require('node:fs');
 const arg=name=>process.argv[process.argv.indexOf(name)+1];
 const mode=JSON.parse(fs.readFileSync(arg('--unes-render-input'),'utf8')).mode;
 const out=arg('--unes-render-output');
 if(mode==='invalid'){fs.writeFileSync(out+'.json',JSON.stringify({error:'invalid-document'}));process.exit(1)}
 if(mode==='render'){fs.writeFileSync(out+'.json',JSON.stringify({error:'render'}));process.exit(1)}
 if(mode==='crash')process.exit(99);
 if(mode==='incomplete')process.exit(0);
 fs.writeFileSync(out,'example');fs.writeFileSync(out+'.json',JSON.stringify({mime:'application/pdf'}));
 `);
 const oldExe=process.env.UNES_RENDER_EXECUTABLE,oldEntry=process.env.UNES_RENDER_ENTRY;
 process.env.UNES_RENDER_EXECUTABLE=process.execPath;process.env.UNES_RENDER_ENTRY=worker;
 t.after(()=>{
  if(oldExe===undefined)delete process.env.UNES_RENDER_EXECUTABLE;else process.env.UNES_RENDER_EXECUTABLE=oldExe;
  if(oldEntry===undefined)delete process.env.UNES_RENDER_ENTRY;else process.env.UNES_RENDER_ENTRY=oldEntry;
  fs.rmSync(directory,{recursive:true,force:true});
 });
 await assert.rejects(render({mode:'invalid'}),e=>e.status===422&&/documento o formato no es válido/i.test(e.message));
 await assert.rejects(render({mode:'render'}),e=>e.status===422&&/revisa el proyecto y vuelve a intentarlo/i.test(e.message));
 await assert.rejects(render({mode:'crash'}),e=>e.status===503&&/motor de exportación se cerró inesperadamente/i.test(e.message));
 await assert.rejects(render({mode:'incomplete'}),e=>e.status===503&&/no entregó un archivo válido/i.test(e.message));
 const result=await render({mode:'success'});assert.equal(result.mime,'application/pdf');assert.equal(result.bytes.toString(),'example');
 // Simulate a large reported file without allocating 128 MB on disk.
 const stat=fs.statSync;
 try{
  fs.statSync=function(file,...args){const value=stat.call(this,file,...args);return path.basename(String(file))==='output.bin'?{size:128*1024*1024+1}:value;};
  await assert.rejects(render({mode:'success'}),e=>e.status===413&&/128 MB/.test(e.message));
 }finally{fs.statSync=stat;}
});

test('failure to load the renderer is reported as an engine error, not as a project resource error',async t=>{
 const directory=fs.mkdtempSync(path.join(os.tmpdir(),'unes-render-load-'));
 const fixture=path.join(directory,'load-failure.cjs');
 const worker=path.resolve(__dirname,'../desktop/render-worker.cjs');
 fs.writeFileSync(fixture,`const Module=require('node:module');
 const original=Module._load;
 const fake={
  app:{commandLine:{appendSwitch(){}},setPath(){},whenReady:async()=>{},exit(code){process.exit(code)}},
  session:{fromPartition(){return {webRequest:{onBeforeRequest(){}}}}},
  BrowserWindow:class {constructor(){this.webContents={setWindowOpenHandler(){},on(){}}} async loadFile(){throw Error('simulated renderer load failure')} isDestroyed(){return false} destroy(){}}
 };
 Module._load=function(request,...args){return request==='electron'?fake:original.call(this,request,...args)};
 require(${JSON.stringify(worker)});`);
 const oldExe=process.env.UNES_RENDER_EXECUTABLE,oldEntry=process.env.UNES_RENDER_ENTRY;
 process.env.UNES_RENDER_EXECUTABLE=process.execPath;process.env.UNES_RENDER_ENTRY=fixture;
 t.after(()=>{
  if(oldExe===undefined)delete process.env.UNES_RENDER_EXECUTABLE;else process.env.UNES_RENDER_EXECUTABLE=oldExe;
  if(oldEntry===undefined)delete process.env.UNES_RENDER_ENTRY;else process.env.UNES_RENDER_ENTRY=oldEntry;
  fs.rmSync(directory,{recursive:true,force:true});
 });
 const document={version:1,name:'QA',width:640,height:360,background:'#ffffff',layers:[],flow:[]};
 await assert.rejects(render({root:path.resolve(__dirname,'../dist'),document,format:'pdf'}),
  error=>error.status===503&&/motor de exportación se cerró inesperadamente/i.test(error.message));
});
