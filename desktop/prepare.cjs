'use strict';
const fs=require('node:fs/promises');
const path=require('node:path');
const os=require('node:os');
const {createHash}=require('node:crypto');
const {spawnSync}=require('node:child_process');
const {writeIcon,writePng}=require('./brand-icon.cjs');
const MCP=require('./mcp.cjs');

const architectures=['x64','arm64'];
// Windows empaqueta node.exe; macOS empaqueta el binario node extraído del tarball oficial.
const runtimeName=platform=>platform==='win32'?'node.exe':'node';
const supportedPlatforms=['win32','darwin'];

async function download(url) {
  const response=await fetch(url,{signal:AbortSignal.timeout(180000)});
  if(!response.ok)throw Error(`No se pudo descargar ${url} (HTTP ${response.status}).`);
  return response;
}

async function prepareRuntime(arch,version,source,checksums,platform=process.platform) {
  const directory=path.join(__dirname,'runtime',arch);
  const binaryFile=path.join(directory,runtimeName(platform));
  const licenseFile=path.join(directory,'LICENSE.txt');
  const manifestFile=path.join(directory,'manifest.json');
  const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
  const readOptional=file=>fs.readFile(file).catch(error=>{if(error.code!=='ENOENT')throw error;return null;});
  let sha256,extra={};
  await fs.mkdir(directory,{recursive:true});
  if(platform==='win32'){
    const binaryPath=`win-${arch}/node.exe`;
    sha256=checksums.get(binaryPath);
    if(!/^[a-f0-9]{64}$/.test(sha256??''))throw Error(`Node.js no publicó SHA-256 para ${binaryPath}.`);
    const cached=await readOptional(binaryFile);
    if(!cached||hash(cached)!==sha256){
      const binary=Buffer.from(await (await download(source+binaryPath)).arrayBuffer());
      if(hash(binary)!==sha256)throw Error(`El SHA-256 del Node.js descargado para ${arch} no coincide.`);
      await fs.writeFile(binaryFile,binary);
    }
  }else{
    const tarball=`node-v${version}-darwin-${arch}.tar.gz`,tarballSha=checksums.get(tarball);
    if(!/^[a-f0-9]{64}$/.test(tarballSha??''))throw Error(`Node.js no publicó SHA-256 para ${tarball}.`);
    const cachedManifest=JSON.parse((await readOptional(manifestFile))?.toString()||'null'),cached=await readOptional(binaryFile);
    if(cachedManifest?.tarballSha256===tarballSha&&cached&&hash(cached)===cachedManifest.sha256)sha256=cachedManifest.sha256;
    else{
      const archive=Buffer.from(await (await download(source+tarball)).arrayBuffer());
      if(hash(archive)!==tarballSha)throw Error(`El SHA-256 del Node.js descargado para ${arch} no coincide.`);
      const temporary=await fs.mkdtemp(path.join(os.tmpdir(),'tecmi-node-'));
      try{
        await fs.writeFile(path.join(temporary,tarball),archive);
        const entry=`node-v${version}-darwin-${arch}/bin/node`;
        const result=spawnSync('tar',['-xzf',path.join(temporary,tarball),'-C',temporary,entry],{encoding:'utf8'});
        if(result.status!==0)throw Error(`No se pudo extraer ${entry}: ${result.stderr}`);
        const binary=await fs.readFile(path.join(temporary,entry));
        sha256=hash(binary);await fs.writeFile(binaryFile,binary,{mode:0o755});
      }finally{await fs.rm(temporary,{recursive:true,force:true});}
    }
    extra={tarballSha256:tarballSha};
  }
  const manifest=JSON.stringify({version,platform,arch,sha256,source,...extra},null,2)+'\n';
  const [cachedManifest,cachedLicense]=await Promise.all([readOptional(manifestFile),readOptional(licenseFile)]);
  if(cachedManifest?.toString()!==manifest||!cachedLicense?.length){
    const license=await download(`https://raw.githubusercontent.com/nodejs/node/v${version}/LICENSE`);
    await fs.writeFile(licenseFile,await license.text());
    await fs.writeFile(manifestFile,manifest);
  }
  console.log(`Runtime Node ${version} ${platform}-${arch} verificado con el SHA-256 oficial.`);
}

async function prepare() {
  if(!supportedPlatforms.includes(process.platform)||!architectures.includes(process.arch)||Number(process.versions.node.split('.')[0])<24)throw Error('Construye en Windows o macOS (x64 o ARM64) con Node 24 o posterior.');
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
  if(process.platform==='darwin')await writePng(path.join(__dirname,'../dist/assets/tecmi-designer-icon.png'),path.join(__dirname,'../build/icon.png'),512);
  const buildManifest=await require('./local-updates.cjs').snapshot(path.resolve(__dirname,'..'));
  await fs.writeFile(path.join(__dirname,'build-manifest.json'),JSON.stringify(buildManifest,null,2)+'\n');
}
prepare().catch(error=>{console.error(error.message);process.exitCode=1;});
