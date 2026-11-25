const {test}=require('node:test');
const assert=require('node:assert/strict');
const S=require('../dist/selection-core.js');
const layer=(id,x,y,extra={})=>({id,x,y,w:100,h:100,visible:true,locked:false,...extra});
const rect=(x,y,w,h)=>[{x,y},{x:x+w,y},{x:x+w,y:y+h},{x,y:y+h}];
test('Freehand selection intersects rotated frames, crossing edges and enclosed polygons',()=>{
 const layers=[layer('a',100,100),layer('b',400,400,{rotation:45})];
 assert.deepEqual(S.select(layers,rect(120,120,10,10)),['a']);
 assert.deepEqual(S.select(layers,rect(50,145,200,5)),['a']);
 assert.deepEqual(S.select(layers,rect(425,380,40,20)),['b']);
 assert.deepEqual(S.select(layers,rect(400,380,10,10)),[]);
 assert.deepEqual(S.select(layers,rect(0,0,600,600)),['a','b']);
});
test('Selection expands groups and excludes hidden and locked layers',()=>{
 const layers=[layer('a',10,10,{groupId:'g'}),layer('b',400,400,{groupId:'g'}),layer('lock',20,20,{locked:true}),layer('hide',20,20,{visible:false})];
 assert.deepEqual(S.select(layers,rect(0,0,50,50)),['a','b']);
 assert.deepEqual(S.select(layers,[]),[]);assert.deepEqual(S.select(layers,[{x:NaN,y:0},{x:1,y:1},{x:2,y:2}]),[]);
});
