'use strict';
const fs=require('node:fs/promises');
const path=require('node:path');
const {createHash}=require('node:crypto');
const {spawnSync}=require('node:child_process');
const {writeIcon}=require('./brand-icon.cjs');
const MCP=require('./mcp.cjs');
async function prepare() {
  if(process.platform!=='win32'||process.arch!=='x64'||Number(process.versions.node.split('.')[0])<24)throw Error('Construye en Windows x64 con Node 24 o posterior.');
  const probe=spawnSync(process.execPath,['-e',"require('node:sqlite');process.stdout.write(process.versions.node)"],{encoding:'utf8',windowsHide:true});
  if(probe.status!==0)throw Error('El Node de construcción no tiene SQLite nativo.');
  await MCP.verify(path.join(__dirname,'../mcp')).catch(()=>{throw Error('Prepara las dependencias MCP con npm ci --prefix mcp antes de empaquetar.');});
  const runtime=path.join(__dirname,'runtime');await fs.mkdir(runtime,{recursive:true});
  const runtimeBinary=path.join(runtime,'node.exe'),manifestFile=path.join(runtime,'manifest.json'),licenseFile=path.join(runtime,'LICENSE.txt');
  const readOptional=file=>fs.readFile(file).catch(error=>{if(error.code!=='ENOENT')throw error;return null;});
  const expected=await fs.readFile(process.execPath),existing=await readOptional(runtimeBinary);
  const manifest={version:process.versions.node,platform:process.platform,arch:process.arch,sha256:createHash('sha256').update(expected).digest('hex'),source:'https://nodejs.org/dist/v'+process.versions.node+'/'};
  const cachedManifest=await readOptional(manifestFile),cachedLicense=await readOptional(licenseFile);
  const encodedManifest=JSON.stringify(manifest,null,2)+'\n';
  if(!existing?.equals(expected))await fs.copyFile(process.execPath,runtimeBinary);
  if(cachedManifest?.toString()!==encodedManifest||!cachedLicense?.length){
    const license=await fetch('https://raw.githubusercontent.com/nodejs/node/v'+process.versions.node+'/LICENSE');
    if(!license.ok)throw Error('No se pudo obtener la licencia oficial del runtime Node.');
    await fs.writeFile(licenseFile,await license.text());
    await fs.writeFile(manifestFile,encodedManifest);
  }
  await writeIcon(path.join(__dirname,'../dist/assets/tecmi-designer-icon.png'),path.join(__dirname,'../build/icon.ico'));
  const buildManifest=await require('./local-updates.cjs').snapshot(path.resolve(__dirname,'..'));
  await fs.writeFile(path.join(__dirname,'build-manifest.json'),JSON.stringify(buildManifest,null,2)+'\n');
  console.log('Runtime Node '+process.versions.node+' x64 verificado; icono creado desde el logotipo de Tecmilenio Designer.');
}
prepare().catch(error=>{console.error(error.message);process.exitCode=1;});
