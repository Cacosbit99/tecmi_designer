'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const U=require('../desktop/local-updates.cjs');
async function fixture(t){
  const root=await fs.mkdtemp(path.join(os.tmpdir(),'unes-update-'));t.after(()=>fs.rm(root,{recursive:true,force:true}));
  for(const [file,content]of Object.entries({'package.json':JSON.stringify({name:'tecmi-designer',version:'1.1.2',main:'desktop/main.cjs'}),'desktop/sidecar.cjs':'backend','desktop/main.cjs':'shell','server/index.cjs':'server','dist/index.html':'editor','dist/core.js':'core','build/icon.ico':'icon'})){await fs.mkdir(path.dirname(path.join(root,file)),{recursive:true});await fs.writeFile(path.join(root,file),content);}
  return root;
}
test('Local update fingerprints separate editor/backend changes from changes that need an installer',async t=>{
  const root=await fixture(t),running=await U.snapshot(root);assert.equal(U.compare({candidate:running,running}).kind,'current');
  await fs.writeFile(path.join(root,'dist/index.html'),'new editor');const candidate=await U.snapshot(root);
  assert.deepEqual(U.compare({candidate,running}),{kind:'local',changes:['editor'],canApply:true});
  await fs.writeFile(path.join(root,'server/index.cjs'),'new backend');const backend=await U.snapshot(root);assert.deepEqual(U.compare({candidate:backend,running}).changes,['editor','backend']);
  await fs.writeFile(path.join(root,'desktop/main.cjs'),'new shell');const shell=await U.snapshot(root);assert.equal(U.compare({candidate:shell,running}).kind,'installer');
  assert.equal(U.compare({candidate:shell,running:shell,installed:running}).kind,'installer');
  assert.equal(U.compare({candidate:shell,running,linked:false}).kind,'unlinked');
});
test('Applying local changes requires a matching review and confirmed backup and rejects source edits during backup',async t=>{
  const root=await fixture(t),running=await U.snapshot(root);await fs.writeFile(path.join(root,'dist/index.html'),'changed');const candidate=await U.snapshot(root);let backups=0,receipt;
  const options={root,running,expected:candidate.fingerprint,backup:async()=>{backups++;return{id:'backup-safe'};},record:async r=>receipt=r};
  await assert.rejects(U.prepare({...options,expected:'bad'}),/cambió/);assert.equal(backups,0);
  await assert.rejects(U.prepare({...options,backup:async()=>null}),/respaldo/);
  const result=await U.prepare(options);assert.equal(result.backupId,'backup-safe');assert.equal(receipt.status,'prepared');
  await assert.rejects(U.prepare({...options,backup:async()=>{await fs.writeFile(path.join(root,'dist/index.html'),'another edit');return{id:'backup'};}}),/durante el respaldo/);
  await fs.writeFile(path.join(root,'desktop/main.cjs'),'shell change');const shell=await U.snapshot(root);
  await assert.rejects(U.prepare({...options,expected:shell.fingerprint}),/instalador/);
});
test('Update scans reject linked files and ignore data, secrets and runtime folders outside source groups',async t=>{
  const root=await fixture(t),before=await U.snapshot(root);await fs.mkdir(path.join(root,'data'));await fs.writeFile(path.join(root,'data/tecmi.sqlite'),'private');await fs.writeFile(path.join(root,'.env'),'SECRET=x');assert.equal((await U.snapshot(root)).fingerprint,before.fingerprint);
  await fs.symlink(path.join(root,'data'),path.join(root,'dist/link'),'junction');await assert.rejects(U.snapshot(root),/enlace/);
});
