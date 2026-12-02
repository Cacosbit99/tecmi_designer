'use strict';
const fs=require('node:fs/promises');
const path=require('node:path');
const {createHash}=require('node:crypto');
const {spawnSync}=require('node:child_process');
const {writeIcon}=require('./brand-icon.cjs');
const MCP=require('./mcp.cjs');

const architectures=['x64','arm64'];

async function download(url) {
  const response=await fetch(url,{signal:AbortSignal.timeout(180000)});
  if(!response.ok)throw Error(`No se pudo descargar ${url} (HTTP ${response.status}).`);
  return response;
}

async function prepareRuntime(arch,version,source,checksums) {
  const directory=path.join(__dirname,'runtime',arch);
  const binaryFile=path.join(directory,'node.exe');
  const licenseFile=path.join(directory,'LICENSE.txt');
  const manifestFile=path.join(directory,'manifest.json');
  const binaryPath=`win-${arch}/node.exe`;
  const sha256=checksums.get(binaryPath);
  if(!/^[a-f0-9]{64}$/.test(sha256??''))throw Error(`Node.js no publicó SHA-256 para ${binaryPath}.`);
  const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
  const readOptional=file=>fs.readFile(file).catch(error=>{if(error.code!=='ENOENT')throw error;return null;});
  const manifest=JSON.stringify({version,platform:'win32',arch,sha256,source},null,2)+'\n';

  await fs.mkdir(directory,{recursive:true});
  const cached=await readOptional(binaryFile);
  if(!cached||hash(cached)!==sha256){
    const binary=Buffer.from(await (await download(source+binaryPath)).arrayBuffer());
    if(hash(binary)!==sha256)throw Error(`El SHA-256 del Node.js descargado para ${arch} no coincide.`);
    await fs.writeFile(binaryFile,binary);
  }
  const [cachedManifest,cachedLicense]=await Promise.all([readOptional(manifestFile),readOptional(licenseFile)]);
  if(cachedManifest?.toString()!==manifest||!cachedLicense?.length){
    const license=await download(`https://raw.githubusercontent.com/nodejs/node/v${version}/LICENSE`);
    await fs.writeFile(licenseFile,await license.text());
    await fs.writeFile(manifestFile,manifest);
  }
  console.log(`Runtime Node ${version} ${arch} verificado con el SHA-256 oficial.`);
}

async function prepare() {
  if(process.platform!=='win32'||!architectures.includes(process.arch)||Number(process.versions.node.split('.')[0])<24)throw Error('Construye en Windows x64 o ARM64 con Node 24 o posterior.');
  const probe=spawnSync(process.execPath,['-e',"require('node:sqlite');process.stdout.write(process.versions.node)"],{encoding:'utf8',windowsHide:true});
  if(probe.status!==0)throw Error('El Node de construcción no tiene SQLite nativo.');
  await MCP.verify(path.join(__dirname,'../mcp')).catch(()=>{throw Error('Prepara las dependencias MCP con npm ci --prefix mcp antes de empaquetar.');});
  const version=process.versions.node;
  const source=`https://nodejs.org/dist/v${version}/`;
  const checksumList=await (await download(source+'SHASUMS256.txt')).text();
  const checksums=new Map();
  for(const line of checksumList.trim().split(/\r?\n/)){
    const [digest,file]=line.trim().split(/\s+/);
    checksums.set(file,digest);
  }
  const targets=process.argv.includes('--all')?architectures:[process.arch];
  await Promise.all(targets.map(arch=>prepareRuntime(arch,version,source,checksums)));
  await writeIcon(path.join(__dirname,'../dist/assets/tecmi-designer-icon.png'),path.join(__dirname,'../build/icon.ico'));
  const buildManifest=await require('./local-updates.cjs').snapshot(path.resolve(__dirname,'..'));
  await fs.writeFile(path.join(__dirname,'build-manifest.json'),JSON.stringify(buildManifest,null,2)+'\n');
}
prepare().catch(error=>{console.error(error.message);process.exitCode=1;});
