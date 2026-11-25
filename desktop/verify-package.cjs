'use strict';
const fs=require('node:fs/promises');
const path=require('node:path');
const {createHash}=require('node:crypto');
const MCP=require('./mcp.cjs');
const root=path.resolve(__dirname,'..'),release=path.join(root,'desktop-release'),unpacked=path.join(release,'win-unpacked');
async function walk(directory){const output=[];for(const entry of await fs.readdir(directory,{withFileTypes:true})){const file=path.join(directory,entry.name);if(entry.isSymbolicLink())throw Error('El paquete contiene un enlace no permitido.');if(entry.isDirectory())output.push(...await walk(file));else output.push(file);}return output;}
async function verify() {
  const files=await walk(path.join(unpacked,'resources'));
  for(const file of files)if(/(^|[/\\])(?:\.env(?:\.[^/\\]+)?|(?:tecmi|unes)\.sqlite(?:-wal|-shm)?|image-tools-venv|\.venv)(?:[/\\]|$)/i.test(file))throw Error('El paquete contiene datos privados o un entorno de desarrollo.');
  const runtime=await fs.readFile(path.join(unpacked,'resources/runtime/node.exe')),manifest=JSON.parse(await fs.readFile(path.join(unpacked,'resources/runtime/manifest.json'),'utf8'));
  if(createHash('sha256').update(runtime).digest('hex')!==manifest.sha256)throw Error('El runtime empaquetado no coincide con su manifiesto.');
  for(const relative of ['desktop/sidecar.cjs','server/index.cjs','server/backups.cjs','server/backups/index.cjs','server/backups/worker.cjs','server/automation/index.cjs','dist/index.html','node_modules/qrcode-generator/package.json'])await fs.access(path.join(unpacked,'resources/service',relative));
  const mcp=await MCP.verify(path.join(unpacked,'resources/mcp'));
  for(const relative of MCP.sourceFiles){const [source,target]=await Promise.all([fs.readFile(path.join(root,'mcp',relative)),fs.readFile(path.join(unpacked,'resources/mcp',relative))]);if(!source.equals(target))throw Error('Adaptador MCP empaquetado diferente: '+relative);}
  const pkg=JSON.parse(await fs.readFile(path.join(root,'package.json'),'utf8')),installer=path.join(release,'Tecmilenio-Designer-'+pkg.version+'-Windows-x64-Setup.exe');
  const service=path.join(unpacked,'resources/service'),catalog=JSON.parse(await fs.readFile(path.join(service,'dist/template-gallery/catalog.json'),'utf8'));
  const sourceCatalog=JSON.parse(await fs.readFile(path.join(root,'dist/template-gallery/catalog.json'),'utf8'));
  if(JSON.stringify(catalog)!==JSON.stringify(sourceCatalog))throw Error('El catálogo empaquetado no coincide con el código fuente.');
  const required=['dist/project-topbar.js','dist/project-topbar.css','dist/context-toolbar.js','dist/context-toolbar.css','dist/settings-unified.css','dist/app-updates.js','dist/brand-identity.js','dist/brand-identity.css','dist/graphite-theme.css','dist/projects-studio.js','dist/projects-studio.css','dist/local-services-ui.js','dist/assets/tecmi-designer-icon.png','dist/assets/legacy-institution-logo.png','dist/layer-blocks.js','dist/layer-blocks.css','dist/app.js','dist/index.html','dist/workspace-experience.js','dist/fonts/Allura-Regular.ttf','dist/fonts/Allura-OFL.txt','dist/fonts/BarlowCondensed-Black.ttf','dist/fonts/BarlowCondensed-OFL.txt',...catalog.flatMap(item=>['dist'+item.url,'dist'+item.preview])];
  required.push('dist/block-text-edit.css','dist/editor-context-menu.js','dist/editor-context-menu.css','dist/layer-actions-core.js','dist/canvas-formats.js','dist/canvas-format-ui.js');
  required.push('dist/creative-home.css','dist/creative-home.js','dist/studio-touch.css','dist/studio-touch.js');
  required.push('dist/tecmi-editor.js','dist/tecmi-editor.css','dist/home.js','dist/home-dashboard.css');
  for(const relative of required){const [source,target]=await Promise.all([fs.readFile(path.join(root,relative)),fs.readFile(path.join(service,relative))]);if(!source.equals(target))throw Error('Recurso empaquetado diferente: '+relative);}
  const packFiles=(await fs.readdir(path.join(service,'dist/packs'))).filter(file=>file.endsWith('.json'));
  for(const file of packFiles){const pack=JSON.parse(await fs.readFile(path.join(service,'dist/packs',file),'utf8'));require('../server/content-packs.cjs').validate(pack);}
  const installerBytes=await fs.readFile(installer);if(installerBytes.subarray(0,2).toString()!=='MZ')throw Error('El instalador de Windows no es válido.');
  const report={product:'Tecmilenio Designer',version:pkg.version,platform:'win32',architecture:'x64',distribution:'internal-unsigned',bundledMcpDependencies:mcp.dependencies,bundledTemplates:catalog.length,bundledContentPacks:packFiles.length,verifiedEditorResources:required.length,runtime:manifest,installer:{name:path.basename(installer),bytes:installerBytes.length,sha256:createHash('sha256').update(installerBytes).digest('hex')},privateDataIncluded:false,imageBackgroundRuntime:'external-configurable',verified:new Date().toISOString()};
  await fs.writeFile(path.join(release,'release-manifest.json'),JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify(report,null,2));
}
verify().catch(error=>{console.error(error.message);process.exitCode=1;});
