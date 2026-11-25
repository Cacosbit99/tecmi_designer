const {test}=require('node:test');
const assert=require('node:assert/strict');
const F=require('../dist/flyers.js'),Core=require('../dist/core.js');
test('Flyers compile to separate editable layers and retain a selected asset',()=>{
  for(const p of F.presets){
    const doc=F.compile({...p,image:'/api/assets/123/content'});
    assert.ok(Core.validProject(doc));
    assert.equal(doc.layers.find(l=>l.name==='Titular').text,p.title);
    assert.equal(doc.layers.find(l=>l.type==='image').src,'/api/assets/123/content');
    assert.ok(doc.layers.every(l=>!l.locked));
    assert.deepEqual(F.parseCode(JSON.stringify(doc)),doc);
  }
});
test('AI direction ignores executable fields and unverified media references',()=>{
  const brief=F.parseBrief('```json\n{"title":"Hola","image":"https://example.com/a.png","code":"alert(1)","accent":"invalid"}\n```');
  assert.equal(brief.image,undefined);assert.equal(brief.code,undefined);
  const doc=F.compile(brief);assert.ok(Core.validProject(doc));
  assert.throws(()=>F.parseBrief('[]'));assert.throws(()=>F.parseCode('{"version":1}'));
  assert.throws(()=>F.parseCode('alert(1)'));
});
