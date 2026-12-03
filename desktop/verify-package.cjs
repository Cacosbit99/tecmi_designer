'use strict';
const fs=require('node:fs/promises');
const {createReadStream}=require('node:fs');
const path=require('node:path');
const {createHash}=require('node:crypto');
const MCP=require('./mcp.cjs');
const pkg=require('../package.json');
const root=path.resolve(__dirname,'..'),release=path.join(root,'desktop-release');
const targets=[{arch:'x64',directory:'win-unpacked',machine:0x8664},{arch:'arm64',directory:'win-arm64-unpacked',machine:0xaa64}];

async function peMachine(file) {
  const handle=await fs.open(file,'r');
  try{
    const dos=Buffer.alloc(64);
    const pe=Buffer.alloc(6);
    if((await handle.read(dos,0,dos.length,0)).bytesRead!==dos.length||dos.toString('ascii',0,2)!=='MZ')throw Error(`Cabecera DOS inválida: ${file}`);
    if((await handle.read(pe,0,pe.length,dos.readUInt32LE(60))).bytesRead!==pe.length||pe.readUInt32LE(0)!==0x4550)throw Error(`Cabecera PE inválida: ${file}`);
    return pe.readUInt16LE(4);
  }finally{await handle.close();}
}

async function sha256(file) {
  const hash=createHash('sha256');
  for await(const chunk of createReadStream(file))hash.update(chunk);
  return hash.digest('hex');
}

async function walk(directory){const output=[];for(const entry of await fs.readdir(directory,{withFileTypes:true})){const file=path.join(directory,entry.name);if(entry.isSymbolicLink())throw Error('El paquete contiene un enlace no permitido.');if(entry.isDirectory())output.push(...await walk(file));else output.push(file);}return output;}
async function verifyPackage({arch,directory,machine}) {
  const unpacked=path.join(release,directory);
  const files=await walk(path.join(unpacked,'resources'));
  for(const file of files)if(/(^|[/\\])(?:\.env(?:\.[^/\\]+)?|(?:tecmi|unes)\.sqlite(?:-wal|-shm)?|image-tools-venv|\.venv)(?:[/\\]|$)/i.test(file))throw Error('El paquete contiene datos privados o un entorno de desarrollo.');
  const runtime=path.join(unpacked,'resources/runtime/node.exe');
  const manifest=JSON.parse(await fs.readFile(path.join(unpacked,'resources/runtime/manifest.json'),'utf8'));
  if(await peMachine(path.join(unpacked,'Tecmilenio Designer.exe'))!==machine||await peMachine(runtime)!==machine)throw Error(`El ejecutable o el runtime no corresponde a ${arch}.`);
  if(manifest.arch!==arch||manifest.platform!=='win32'||await sha256(runtime)!==manifest.sha256)throw Error(`El runtime de ${arch} no coincide con su manifiesto.`);
  await fs.access(path.join(unpacked,'resources/runtime/LICENSE.txt'));
  for(const relative of ['desktop/sidecar.cjs','server/index.cjs','server/backups.cjs','server/backups/index.cjs','server/backups/worker.cjs','server/automation/index.cjs','dist/index.html','node_modules/qrcode-generator/package.json'])await fs.access(path.join(unpacked,'resources/service',relative));
  const mcp=await MCP.verify(path.join(unpacked,'resources/mcp'));
  for(const relative of MCP.sourceFiles){const [source,target]=await Promise.all([fs.readFile(path.join(root,'mcp',relative)),fs.readFile(path.join(unpacked,'resources/mcp',relative))]);if(!source.equals(target))throw Error('Adaptador MCP empaquetado diferente: '+relative);}
  const service=path.join(unpacked,'resources/service'),catalog=JSON.parse(await fs.readFile(path.join(service,'dist/template-gallery/catalog.json'),'utf8'));
  const sourceCatalog=JSON.parse(await fs.readFile(path.join(root,'dist/template-gallery/catalog.json'),'utf8'));
  if(JSON.stringify(catalog)!==JSON.stringify(sourceCatalog))throw Error('El catálogo empaquetado no coincide con el código fuente.');
  const required=['dist/project-topbar.js','dist/project-topbar.css','dist/context-toolbar.js','dist/context-toolbar.css','dist/settings-unified.css','dist/app-updates.js','dist/brand-identity.js','dist/brand-identity.css','dist/graphite-theme.css','dist/projects-studio.js','dist/projects-studio.css','dist/local-services-ui.js','dist/assets/tecmi-designer-icon.png','dist/assets/legacy-institution-logo.png','dist/layer-blocks.js','dist/layer-blocks.css','dist/app.js','dist/index.html','dist/workspace-experience.js','dist/fonts/Allura-Regular.ttf','dist/fonts/Allura-OFL.txt','dist/fonts/BarlowCondensed-Black.ttf','dist/fonts/BarlowCondensed-OFL.txt',...catalog.flatMap(item=>['dist'+item.url,'dist'+item.preview])];
  required.push('dist/block-text-edit.css','dist/editor-context-menu.js','dist/editor-context-menu.css','dist/layer-actions-core.js','dist/canvas-formats.js','dist/canvas-format-ui.js');
  required.push('dist/creative-home.css','dist/creative-home.js','dist/studio-touch.css','dist/studio-touch.js');
  required.push('dist/tecmi-editor.js','dist/tecmi-editor.css','dist/home.js','dist/home-dashboard.css');
  const icons=JSON.parse(await fs.readFile(path.join(root,'dist/icons/catalog.json'),'utf8'));
  if(icons.some(item=>!/^\/icons\/[a-z0-9-]+\.png$/.test(item.url)))throw Error('El catálogo de iconos contiene una ruta no válida.');
  required.push('dist/icons/catalog.json',...icons.map(item=>'dist'+item.url));
  for(const relative of required){const [source,target]=await Promise.all([fs.readFile(path.join(root,relative)),fs.readFile(path.join(service,relative))]);if(!source.equals(target))throw Error('Recurso empaquetado diferente: '+relative);}
  const packFiles=(await fs.readdir(path.join(service,'dist/packs'))).filter(file=>file.endsWith('.json'));
  for(const file of packFiles){const pack=JSON.parse(await fs.readFile(path.join(service,'dist/packs',file),'utf8'));require('../server/content-packs.cjs').validate(pack);}
  return {architecture:arch,bundledMcpDependencies:mcp.dependencies,bundledTemplates:catalog.length,bundledContentPacks:packFiles.length,verifiedEditorResources:required.length,runtime:manifest};
}

async function verify() {
  const packages=[];
  for(const target of targets)packages.push(await verifyPackage(target));
  const installer=path.join(release,`Tecmilenio-Designer-${pkg.version}-Windows-Setup.exe`);
  await peMachine(installer);
  const report={product:'Tecmilenio Designer',version:pkg.version,platform:'win32',architectures:packages.map(target=>target.architecture),distribution:'internal-unsigned',packages,installer:{name:path.basename(installer),bytes:(await fs.stat(installer)).size,sha256:await sha256(installer)},privateDataIncluded:false,imageBackgroundRuntime:'external-configurable',verified:new Date().toISOString()};
  await fs.writeFile(path.join(release,'release-manifest.json'),JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify(report,null,2));
}
verify().catch(error=>{console.error(error.message);process.exitCode=1;});
