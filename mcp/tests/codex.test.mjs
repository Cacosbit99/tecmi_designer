import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {randomUUID} from 'node:crypto';
import {createRequire} from 'node:module';
import {Client} from '@modelcontextprotocol/client';
import {createServer} from 'node:http';
import {StdioClientTransport,getDefaultEnvironment} from '@modelcontextprotocol/client/stdio';
import {UnesBackend} from '../backend.mjs';
const require=createRequire(import.meta.url),{createApp}=require('../../server/index.cjs');
const server=resolve(import.meta.dirname,'../server.mjs');
const output=r=>r.structuredContent||JSON.parse(r.content[0].text);

test('Codex profile connection discovers schemas, edits inactive layers atomically, adapts all pages and verifies a backup',{timeout:30000},async t=>{
 const directory=await mkdtemp(join(tmpdir(),'unes-codex-'));
 const app=createApp({filename:join(directory,'test.sqlite'),contentDirectory:join(directory,'packs'),backupDirectory:join(directory,'backups'),provider:{catalog:()=>[]}});
 await new Promise(r=>app.server.listen(0,'127.0.0.1',r));
 await writeFile(join(directory,'desktop-settings.json'),JSON.stringify({port:app.server.address().port}));
 const client=new Client({name:'codex-integration-test',version:'1'});
 const transport=new StdioClientTransport({command:process.execPath,args:[server,'--desktop-profile',directory],env:getDefaultEnvironment(),stderr:'pipe'});
 transport.stderr.on('data',()=>{});
 t.after(async()=>{await client.close();await app.close();assert.ok(directory.startsWith(join(tmpdir(),'unes-codex-')));await rm(directory,{recursive:true,force:true})});
 await client.connect(transport);
 const call=async(name,args={})=>{const r=await client.callTool({name,arguments:args});assert.ok(!r.isError,JSON.stringify(output(r)));return output(r)};
 const caps=await call('unes_describe_operations');
 assert.equal(caps.adapterVersion,'1.2.0');assert.ok(caps.backend.operations.includes('resize_canvas'));
 assert.ok(caps.operationSchema.oneOf.some(s=>s.properties.type.const==='layer_action'));
 const created=await call('unes_create_project',{requestId:randomUUID(),name:'Codex aislado',width:1000,height:600});
 let revision=created.revision;
 const apply=async(operations,extras={})=>{const r=await call('unes_apply_operations',{projectId:created.id,requestId:randomUUID(),expectedRevision:revision,operations,...extras});if(!extras.dryRun)revision=r.revision;return r};
 await apply([{type:'add_layer',layer:{id:'title',type:'text',name:'Texto',text:'Antes',x:100,y:80,w:400,h:100,fontSize:60,weight:700,fontFamily:'Inter',color:'#112233'}},{type:'add_layer',layer:{id:'box',type:'rect',name:'Forma',x:600,y:100,w:100,h:100,color:'#123456'}}]);
 await apply([{type:'add_page',name:'Segunda'}]);
 const pages=await call('unes_list_pages',{projectId:created.id}),first=pages.items[0].id,active=app.store.getProject(created.id).document.pageId;
 const state=(action)=>({type:'layer_action',pageId:first,layerIds:['title'],action});
 await apply([state('lock')]);
 const before=JSON.stringify(app.store.getProject(created.id));
 const failed=await client.callTool({name:'unes_apply_operations',arguments:{projectId:created.id,requestId:randomUUID(),expectedRevision:revision,operations:[state('unlock'),{type:'update_layer',pageId:first,layerId:'missing',patch:{text:'Fallo'}}]}});
 assert.equal(failed.isError,true);assert.equal(JSON.stringify(app.store.getProject(created.id)),before);
 await apply([state('unlock'),{type:'update_layer',pageId:first,layerId:'title',patch:{text:'Desde Codex'}},state('front'),state('hide'),state('show')]);
 const order=await call('unes_list_layers',{projectId:created.id,pageId:first});assert.equal(order.items.at(-1).id,'title');assert.equal(order.items.at(-1).text,'Desde Codex');
 assert.equal(app.store.getProject(created.id).document.pageId,active);
 await apply([{type:'resize_canvas',width:1080,height:1920,mode:'fit',scope:'all'}],{dryRun:true});
 assert.equal(app.store.getProject(created.id).document.width,1000);
 await apply([{type:'resize_canvas',width:1080,height:1920,mode:'fit',scope:'all'}]);
 assert.ok((await call('unes_list_pages',{projectId:created.id})).items.every(p=>p.width===1080&&p.height===1920));
 const backup=await call('unes_create_backup',{label:'Prueba skills'});
 const checked=await call('unes_verify_backup',{backupId:backup.id});assert.equal(checked.valid,true);
 assert.ok((await call('unes_list_backups')).items.some(b=>b.id===backup.id));
 const backupRequest=randomUUID(),stable=await call('unes_create_backup',{label:'Con requestId',requestId:backupRequest}),replayed=await call('unes_create_backup',{label:'Con requestId',requestId:backupRequest});assert.equal(replayed.id,stable.id);assert.equal(replayed.replayed,true);assert.equal((await call('unes_list_backups')).items.filter(b=>b.label==='Con requestId').length,1);
 const invalid=await client.callTool({name:'unes_verify_backup',arguments:{backupId:'../../otro'}});assert.equal(invalid.isError,true);
 assert.equal(app.store.listProjects().length,1);
});

test('Cancellation during polling retains the requestId for ambiguous mutation recovery',async()=>{
 const backend=new UnesBackend('http://127.0.0.1:8765',{pollingMs:200}),controller=new AbortController(),requestId=randomUUID();
 backend.request=async()=>({requestId,status:'queued'});
 setTimeout(()=>controller.abort(),20);
 await assert.rejects(backend.command({requestId},controller.signal),error=>error.name==='AbortError'&&error.requestId===requestId);
});

test('A slow local backup completes once while ordinary reads retain their short timeout',async t=>{
 let backups=0;
 const http=createServer((req,res)=>{
  const reply=value=>{res.setHeader('Content-Type','application/json');res.end(JSON.stringify(value))};
  if(req.url==='/api/session')return reply({token:'a'.repeat(64),storage:'sqlite',mode:'local'});
  if(req.url==='/api/backups')backups++;
  setTimeout(()=>reply({id:'slow-backup'}),700).unref();
 });
 await new Promise(r=>http.listen(0,'127.0.0.1',r));
 t.after(()=>new Promise(r=>{http.closeAllConnections();http.close(r)}));
 const backend=new UnesBackend('http://127.0.0.1:'+http.address().port,{requestTimeout:200,bulkTimeout:5000});
 assert.equal((await backend.request('/backups','POST',{label:'Lento'})).id,'slow-backup');assert.equal(backups,1);
 await assert.rejects(backend.request('/projects'),error=>error.name==='TimeoutError');
});
