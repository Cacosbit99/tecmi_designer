const {test}=require('node:test');
const assert=require('node:assert/strict');
const C=require('../dist/core.js'),P=require('../dist/project-core.js'),D=require('../dist/presentation-core.js'),M=require('../dist/motion-core.js');
test('Motion schema survives page changes and duplication without leaking to unconfigured pages',()=>{
 const d=D.deck();d.pageMotion={transition:'slide',duration:.6,hold:4};d.layers[2].animation={preset:'rise',duration:1.2,delay:.3};
 assert.ok(C.validProject(d));const id=d.pageId,second=d.pages[0].id,snapshot=JSON.stringify(d);
 const switched=P.switchPage(d,second);assert.equal(switched.pageMotion,undefined);assert.deepEqual(P.switchPage(switched,id),d);
 const duplicate=P.addPage(d,true);assert.deepEqual(duplicate.pageMotion,d.pageMotion);assert.deepEqual(duplicate.layers[2].animation,d.layers[2].animation);duplicate.layers[2].animation.duration=3;assert.equal(d.layers[2].animation.duration,1.2);
 assert.equal(JSON.stringify(d),snapshot);assert.equal(M.duration(d),1.5);
});
test('Reject invalid motion on active/inactive pages and any layer type',()=>{
 for(const patch of [{transition:'unknown',duration:1,hold:5},{transition:'fade',duration:NaN,hold:5},{transition:'fade',duration:4,hold:5},{transition:'none',duration:1,hold:0}]){
  const d=D.deck();d.pageMotion=patch;assert.equal(C.validProject(d),false);delete d.pageMotion;d.pages[0].pageMotion=patch;assert.equal(C.validProject(d),false);
 }
 for(const animation of [{preset:'spin',duration:1,delay:0},{preset:'fade',duration:0,delay:0},{preset:'fade',duration:1,delay:-1},{preset:'fade',duration:1,delay:Infinity}]){const d=D.deck();d.layers[0].animation=animation;assert.equal(C.validProject(d),false)}
});
test('Playback segments preserve overlapping z-order, visibility and static background layers',()=>{
 const p=D.deck();p.layers[1].animation={preset:'zoom',duration:.8,delay:.5};p.layers[4].visible=false;const before=JSON.stringify(p),parts=M.segments(p);
 assert.deepEqual(parts.map(s=>s.layers.map(l=>l.id)),[[p.layers[0].id],[p.layers[1].id],[p.layers[2].id,p.layers[3].id]]);
 assert.deepEqual(parts[1].origin,[(p.layers[1].x+p.layers[1].w/2)/p.width*100,(p.layers[1].y+p.layers[1].h/2)/p.height*100]);
 assert.equal(JSON.stringify(p),before);for(const preset of ['fade','rise','slide','zoom'])assert.deepEqual(M.keyframes(preset).at(-1),{opacity:1,transform:'none'});
});
