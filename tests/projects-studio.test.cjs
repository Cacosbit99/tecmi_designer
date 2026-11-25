'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom'),fs=require('node:fs'),Core=require('../dist/core.js');
const tick=()=>new Promise(r=>setImmediate(r));
async function fixture(t){const w=new JSDOM(fs.readFileSync('dist/index.html','utf8'),{url:'http://localhost',runScripts:'outside-only'}).window;t.after(()=>w.close());const $=s=>w.document.querySelector(s);let saves=0,flush=true,opened=0,replaced=0;const calls=[];
 const item={id:'project-1',name:'Campaña educativa',revision:4,status:'in_progress',width:1080,height:1350},doc={version:1,name:item.name,width:1080,height:1350,background:'#ffffff',layers:[],flow:[]};
 w.UnesCore=Core;w.UnesPanelsReady=Promise.resolve();w.UnesContent={ready:Promise.resolve()};w.UnesEditor={ready:Promise.resolve(),running:false,save:async()=>{saves++;},replace:()=>{replaced++;},refresh(){},toast(){},document:()=>doc,download(){}};w.UnesStore={current:{id:'active'},flush:async()=>flush,preservePending:async()=>null,open:async()=>{opened++;return doc;}};
 w.UnesBackend={ready:Promise.resolve(true),request:async(path,method='GET',data)=>{calls.push({path,method,data});if(path.startsWith('/catalog?'))return {items:[item],total:1,hasMore:false};if(path==='/trash')return {items:[{...item,deleted:'2026-10-30T12:00:00Z'}]};if(path.includes('/restore'))return item;if(path.endsWith('/versions'))return {items:[{revision:3,created:'2026-10-29T12:00:00Z'}]};if(path==='/processing'||path==='/ai/jobs')return {items:[]};if(path==='/maintenance')return {integrity:'ok',databaseBytes:1024,trash:1,schemaVersion:1};if(path==='/diagnostics')return {engines:{image:{available:true},export:{available:true}}};return {};}};
 w.eval(fs.readFileSync('dist/projects-studio.js','utf8'));await tick();await tick();return {w,$,calls,get saves(){return saves;},get opened(){return opened;},get replaced(){return replaced;},setFlush:value=>{flush=value;}};
}
test('Projects show thumbnail cards with workflow tabs and opening preserves pending changes',async t=>{
 const f=await fixture(t);f.$('[data-panel=projects]').click();await tick();await tick();assert.equal(f.$('.project-design-card b').textContent,'Campaña educativa');assert.match(f.$('.project-design-cover img').src,/preview.svg\?revision=4/);assert.equal(f.$('[aria-label="Estado de Campaña educativa"]').value,'in_progress');
 f.setFlush(false);f.$('[aria-label="Abrir proyecto Campaña educativa"]').click();await tick();await tick();assert.equal(f.opened,0);assert.equal(f.replaced,0);assert.ok(f.saves>0);assert.match(f.$('.projects-status').textContent,/cambios pendientes/);
 f.setFlush(true);f.$('[aria-label="Abrir proyecto Campaña educativa"]').click();await tick();await tick();assert.equal(f.opened,1);assert.equal(f.replaced,1);
});
test('Projects filter on the backend, restore trash and move original file controls without replacing handlers',async t=>{
 const f=await fixture(t);let clicks=0;f.$('#saveJsonBtn').onclick=()=>clicks++;f.$('[data-project-tab=in_progress]').click();await tick();await tick();assert.ok(f.calls.some(c=>c.path.includes('status=in_progress')));
 f.$('[data-project-tab=trash]').click();await tick();await tick();const restore=[...f.$('.projects-content').querySelectorAll('button')].find(b=>b.textContent==='Restaurar');restore.click();await tick();await tick();assert.ok(f.calls.some(c=>c.path==='/trash/project-1/restore'&&c.method==='POST'));
 f.$('[data-project-tab=files]').click();await tick();await tick();assert.ok(f.$('.projects-file-tools #saveJsonBtn'));f.$('#saveJsonBtn').click();assert.equal(clicks,1);assert.ok(f.$('.projects-document-tools #docWidth'));
});
