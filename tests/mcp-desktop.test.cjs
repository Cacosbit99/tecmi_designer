'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const MCP=require('../desktop/mcp.cjs');
async function fixture(t){
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'unes-mcp-package-'));t.after(()=>fs.rm(root,{recursive:true,force:true}));
 const packages={'':{name:'unes-designer-mcp'},'node_modules/@modelcontextprotocol/server':{version:'2.4.0'},'node_modules/@modelcontextprotocol/core':{version:'2.4.0'},'node_modules/zod':{version:'4.2.0'},'node_modules/@modelcontextprotocol/client':{version:'2.4.0',dev:true}};
 const write=async(name,text)=>{await fs.mkdir(path.dirname(path.join(root,name)),{recursive:true});await fs.writeFile(path.join(root,name),text);};
 for(const file of MCP.sourceFiles)await write(file,file==='package-lock.json'?JSON.stringify({lockfileVersion:3,packages}):'{}');
 for(const [name,pkg]of Object.entries(packages))if(name&&!pkg.dev)await write(name+'/package.json',JSON.stringify(pkg));
 for(const file of ['node_modules/@modelcontextprotocol/server/dist/index.mjs','node_modules/@modelcontextprotocol/server/dist/stdio.mjs','node_modules/@modelcontextprotocol/core/dist/index.mjs','node_modules/zod/index.js'])await write(file,'export {};');
 return root;
}
test('Desktop MCP configuration uses its bundled runtime and explicit local origin without credentials',async t=>{
 const directory=await fixture(t),config=await MCP.configuration({origin:'http://127.0.0.1:19000',runtime:process.execPath,directory});
 assert.deepEqual(config,{available:true,command:process.execPath,args:[path.join(directory,'server.mjs')],env:{TECMI_MCP_URL:'http://127.0.0.1:19000'}});
 assert.deepEqual(await MCP.verify(directory),{dependencies:3});
});
test('Desktop MCP returns an unavailable state for absent adapters, wrong dependencies or nonlocal origins',async t=>{
 const directory=await fixture(t),input={origin:'http://127.0.0.1:19000',runtime:process.execPath,directory};
 for(const origin of [undefined,'https://remote.invalid','http://user@127.0.0.1:19000']){const result=await MCP.configuration({...input,origin});assert.equal(result.available,false);assert.equal(result.command,undefined);}
 await fs.writeFile(path.join(directory,'node_modules/zod/package.json'),JSON.stringify({version:'99.0.0'}));assert.equal((await MCP.configuration(input)).available,false);
 await fs.rm(path.join(directory,'server.mjs'));const missing=await MCP.configuration(input);assert.equal(missing.available,false);assert.match(missing.message,/npm ci --prefix mcp/);assert.equal(missing.command,undefined);
});
test('Desktop build ships only locked production MCP dependencies and an explicit source allowlist',()=>{
 const c=require('../desktop/builder.cjs'),resources=c.extraResources.filter(item=>item.to==='mcp'||item.to.startsWith('mcp/'));
 assert.equal(c.files.includes('desktop/mcp.cjs'),true);assert.deepEqual(resources.find(item=>item.to==='mcp').filter,MCP.sourceFiles);
 assert.deepEqual(resources.filter(item=>item.to!=='mcp').map(item=>item.to).sort(),['mcp/node_modules/@modelcontextprotocol/core','mcp/node_modules/@modelcontextprotocol/server','mcp/node_modules/zod']);
 for(const item of resources)assert.ok(!/client|data|\.env|tests/.test(item.from));
 for(const name of ['node_modules/../../private','node_modules\\private','/node_modules/private'])assert.throws(()=>MCP.productionEntries({lockfileVersion:3,packages:{[name]:{version:'1'}}}),/Ruta/);
});
