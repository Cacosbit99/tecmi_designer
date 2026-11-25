'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),{JSDOM}=require('jsdom');
const tick=()=>new Promise(resolve=>setImmediate(resolve));
async function fixture(t,{flush=true,kind='local',desktop=true}={}){
  const dom=new JSDOM('<dialog id="projectFilesDialog"><header class="file-heading"></header></dialog>',{runScripts:'outside-only',url:'http://localhost'}),w=dom.window;t.after(()=>w.close());w.HTMLElement.prototype.scrollIntoView=()=>{};const calls=[];
  w.UnesEditor={ready:Promise.resolve(),save:async()=>calls.push('save'),toast:message=>calls.push(message)};
  w.UnesStore={flushLocal:async()=>calls.push('local'),flush:async()=>{calls.push('server');return flush;}};
  w.UnesProjectFiles={open:async()=>calls.push('open')};
  if(desktop)w.UnesDesktop={checkLocalUpdate:async()=>({kind,canApply:kind==='local',changes:kind==='local'?['backend']:[],fingerprint:'reviewed-hash',installedVersion:'1.1.2',sourceVersion:'1.1.2',root:'C:/source'}),applyLocalUpdate:async fingerprint=>{calls.push(['apply',fingerprint]);return {backupId:'backup-safe'};},chooseLocalDevelopment:async()=>null};
  w.eval(fs.readFileSync('dist/app-updates.js','utf8'));await tick();return {w,calls};
}
test('Update panel saves both stores before invoking a reviewed desktop update',async t=>{
  const {w,calls}=await fixture(t);await w.UnesAppUpdates.open();await tick();assert.equal(w.document.querySelector('#applyAppUpdate').disabled,false);
  w.document.querySelector('#applyAppUpdate').click();await tick();assert.deepEqual(calls.slice(-4),['save','local','server',['apply','reviewed-hash']]);assert.match(w.document.querySelector('#appUpdateStatus').textContent,/backup-safe/);
});
test('Failed project save and installer-only changes cannot trigger an app restart',async t=>{
  const {w,calls}=await fixture(t,{flush:false});await w.UnesAppUpdates.open();w.document.querySelector('#applyAppUpdate').click();await tick();assert.ok(!calls.some(c=>Array.isArray(c)&&c[0]==='apply'));assert.match(w.document.querySelector('#appUpdateStatus').textContent,/guardado/);
  const other=await fixture(t,{kind:'installer'});await other.w.UnesAppUpdates.open();assert.equal(other.w.document.querySelector('#applyAppUpdate').disabled,true);assert.match(other.w.document.querySelector('#appUpdateStatus').textContent,/instalador/);
});
test('Browser-only sessions explain desktop updates without exposing an active apply control',async t=>{
  const {w}=await fixture(t,{desktop:false});assert.equal(w.document.querySelector('#checkAppUpdates').disabled,true);assert.equal(w.document.querySelector('#applyAppUpdate').disabled,true);assert.match(w.document.querySelector('#appUpdateStatus').textContent,/Windows/);
});
