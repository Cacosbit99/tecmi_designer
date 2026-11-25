const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync,existsSync}=require('node:fs');
const {resolve}=require('node:path');
const {Script}=require('node:vm');
test('Local application scripts exist, parse and load in dependency order',()=>{
 const root=resolve(__dirname,'../dist'),html=readFileSync(resolve(root,'index.html'),'utf8'),scripts=[...html.matchAll(/<script[^>]+src="\.\/([^"?]+)(?:\?[^"]*)?"/g)].map(m=>m[1]);
 assert.equal(new Set(scripts).size,scripts.length,'No duplicate script execution');
 for(const file of scripts){const path=resolve(root,file);assert.ok(existsSync(path),'Missing '+file);new Script(readFileSync(path,'utf8'),{filename:file})}
 const before=(a,b)=>{assert.ok(scripts.includes(a),'Missing '+a);assert.ok(scripts.includes(b),'Missing '+b);assert.ok(scripts.indexOf(a)<scripts.indexOf(b),a+' must load before '+b)};
 for(const module of ['media-cache.js','canvas-renderer.js','layer-renderer.js'])before(module,'app.js');
 before('core.js','canvas-renderer.js');before('pro-core.js','layer-renderer.js');before('project-pages.js','workspace-experience.js');before('app.js','project-pages.js');before('project-core.js','component-library.js');
 before('project-start.js','creative-home.js');before('studio-touch.js','creative-home.js');
});
