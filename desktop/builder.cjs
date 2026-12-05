'use strict';
const fs=require('node:fs/promises');
const path=require('node:path');
const {execFile}=require('node:child_process');
const {createHash}=require('node:crypto');
const {promisify}=require('node:util');
const MCP=require('./mcp.cjs');
const run=promisify(execFile);
const macIdentity='-';
const macRuntimePattern='/Contents/Resources/runtime/node$';

async function signMacRuntime({electronPlatformName,appOutDir,packager}){
  if(electronPlatformName!=='darwin')return;
  const directory=path.join(packager.getResourcesDir(appOutDir),'runtime');
  const binary=path.join(directory,'node');
  const manifestPath=path.join(directory,'manifest.json');
  const manifest=JSON.parse(await fs.readFile(manifestPath,'utf8'));
  const digest=async()=>createHash('sha256').update(await fs.readFile(binary)).digest('hex');
  if(manifest.platform!=='darwin'||await digest()!==manifest.sha256){
    throw Error('El runtime de macOS no coincide con el binario verificado durante la preparación.');
  }
  await run('codesign',['--force','--sign',macIdentity,'--timestamp=none',binary]);
  manifest.sha256=await digest();
  await fs.writeFile(manifestPath,JSON.stringify(manifest,null,2)+'\n');
}

module.exports={
  appId:'mx.tecmi.designer',productName:'Tecmilenio Designer',copyright:'PEL',
  directories:{output:'desktop-release',buildResources:'build'},
  files:[
    'desktop/local-updates.cjs','desktop/build-manifest.json','desktop/render-worker.cjs','desktop/mcp.cjs','desktop/local-development.cjs','desktop/main.cjs','desktop/preload.cjs','desktop/security.cjs','desktop/project-directory.cjs','build/icon.ico','package.json',
    // El proceso principal también usa estos módulos. El FileSet dedicado los
    // empaqueta en app.asar aunque dist se copie en los recursos del servidor.
    {from:'dist',to:'dist',filter:['core.js','project-file-core.js']}
  ],
  extraResources:[
    ...MCP.resources(),
    {from:'desktop/runtime/${arch}',to:'runtime',filter:['node.exe','node','manifest.json','LICENSE.txt']},
    {from:'desktop/sidecar.cjs',to:'service/desktop/sidecar.cjs'},
    {from:'server',to:'service/server',filter:['**/*.cjs','**/*.py','**/*.txt']},
    {from:'dist',to:'service/dist',filter:['**/*','!**/*.map']},
    {from:'node_modules/qrcode-generator',to:'service/node_modules/qrcode-generator',filter:['**/*']}
  ],
  asar:true,npmRebuild:false,forceCodeSigning:false,afterPack:signMacRuntime,
  win:{target:[{target:'nsis',arch:['x64','arm64']}],icon:'build/icon.ico',artifactName:'Tecmilenio-Designer-${version}-Windows-Setup.${ext}',signExecutable:false,
    // Asociación con icono .ico solo para Windows: electron-builder concatena las fileAssociations globales con las de cada plataforma
    // y en macOS reescribe 'build/icon.ico' como 'build/icon.icns' (inexistente), lo que rompía el empaquetado darwin.
    fileAssociations:[{ext:'tecmi',name:'Proyecto editable Tecmilenio Designer',description:'Proyecto con capas editables de Tecmilenio Designer',role:'Editor',icon:'build/icon.ico'}]},
  // Node llega firmado a esta etapa. El sello de la app debe conservar el binario
  // y el manifiesto que afterPack calculó a partir de esos mismos bytes.
  mac:{target:[{target:'dmg',arch:['x64','arm64']},{target:'zip',arch:['x64','arm64']}],icon:'build/icon.png',category:'public.app-category.graphics-design',artifactName:'Tecmilenio-Designer-${version}-macOS-${arch}.${ext}',identity:macIdentity,signIgnore:macRuntimePattern,hardenedRuntime:false,gatekeeperAssess:false,fileAssociations:[{ext:'tecmi',name:'Proyecto editable Tecmilenio Designer',description:'Proyecto con capas editables de Tecmilenio Designer',role:'Editor'}]},
  dmg:{title:'Tecmilenio Designer ${version}'},
  nsis:{oneClick:false,perMachine:false,allowToChangeInstallationDirectory:true,deleteAppDataOnUninstall:false,createDesktopShortcut:true,createStartMenuShortcut:true,shortcutName:'Tecmilenio Designer',installerIcon:'build/icon.ico',uninstallerIcon:'build/icon.ico',include:'build/installer.nsh'},
  publish:null
};
