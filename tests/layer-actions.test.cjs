'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const Core=require('../dist/core.js'),Actions=require('../dist/layer-actions-core.js');
const seed=()=>({version:1,name:'Orden de capas',width:1000,height:600,background:'#ffffff',flow:[],layers:['a','b','c','d','e'].map((id,i)=>({id,type:'rect',name:id,x:40+i*100,y:50,w:80,h:80,color:'#2563eb',opacity:1,visible:true,locked:false}))});
const ids=document=>document.layers.map(layer=>layer.id);
test('Layer ordering preserves relative order of selected and unselected objects without changing the source',()=>{
  const source=seed(),before=JSON.stringify(source);
  assert.deepEqual(ids(Actions.change(source,['b','d'],'front')),['a','c','e','b','d']);
  assert.deepEqual(ids(Actions.change(source,['b','d'],'back')),['b','d','a','c','e']);
  assert.deepEqual(ids(Actions.change(source,['b','d'],'forward')),['a','c','b','e','d']);
  assert.deepEqual(ids(Actions.change(source,['b','d'],'backward')),['b','a','d','c','e']);
  assert.deepEqual(ids(Actions.change(source,['b','c'],'forward')),['a','d','b','c','e']);
  assert.equal(JSON.stringify(source),before);
});
test('Layer locks and visibility remain independent while position locks protect geometry',()=>{
  const source=seed(),locked=Actions.change(source,['b'],'lock');
  assert.equal(locked.layers[1].locked,true);
  assert.equal(Actions.change(locked,['b'],'hide').layers[1].visible,false);
  assert.equal(Actions.change(locked,['b'],'unlock').layers[1].locked,false);
  for(const action of ['front','forward','align-left','position-lock'])assert.throws(()=>Actions.change(locked,['a','b'],action),/Desbloquea/);
  const fixed=Actions.change(source,['b'],'position-lock');
  assert.throws(()=>Actions.change(fixed,['b'],'align-left'),/posición/);
  assert.equal(Actions.change(fixed,['b'],'front').layers.at(-1).id,'b');
  assert.equal(Actions.change(fixed,['b'],'position-unlock').layers[1].positionLocked,false);
});
test('Canvas alignment preserves group offsets, unrelated pages and editable metadata',()=>{
  const source=seed();source.layers[1].groupId=source.layers[2].groupId='group';
  source.layers[1].rotation=30;
  source.pageId='active';source.pageName='Primera';source.pageOrder=['active','second'];
  source.pages=[{version:1,id:'second',name:'Segunda',width:1000,height:600,background:'#ffffff',layers:[],flow:[]}];
  const result=Actions.change(source,['b','c'],'align-center'),chosen=result.layers.filter(layer=>['b','c'].includes(layer.id));
  const bounds=Core.visualBounds(chosen);
  assert.ok(Math.abs(bounds.x+bounds.w/2-500)<1e-8);
  assert.equal(chosen[1].x-chosen[0].x,source.layers[2].x-source.layers[1].x);
  assert.equal(chosen[0].rotation,30);assert.equal(chosen[0].groupId,'group');
  assert.deepEqual(result.pages,source.pages);assert.equal(result.pageId,source.pageId);
  assert.ok(Core.validProject(result));
});
test('Unknown actions and stale selections fail before producing a changed document',()=>{
  const source=seed(),before=JSON.stringify(source);
  for(const action of ['constructor','__proto__','unknown',null])assert.throws(()=>Actions.change(source,['a'],action),/Acción/);
  assert.throws(()=>Actions.change(source,['missing'],'lock'),/selección/);
  assert.throws(()=>Actions.change(source,[],'lock'),/Selecciona/);
  assert.equal(JSON.stringify(source),before);
});
