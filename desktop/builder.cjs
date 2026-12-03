'use strict';
const MCP=require('./mcp.cjs');
module.exports={
  appId:'mx.tecmi.designer',productName:'Tecmilenio Designer',copyright:'PEL',
  directories:{output:'desktop-release',buildResources:'build'},
  files:['desktop/local-updates.cjs','desktop/build-manifest.json','desktop/render-worker.cjs','desktop/mcp.cjs','desktop/local-development.cjs','desktop/main.cjs','desktop/preload.cjs','desktop/security.cjs','desktop/project-directory.cjs','dist/core.js','dist/project-file-core.js','build/icon.ico','package.json'],
  extraResources:[
    ...MCP.resources(),
    {from:'desktop/runtime/${arch}',to:'runtime',filter:['node.exe','node','manifest.json','LICENSE.txt']},
    {from:'desktop/sidecar.cjs',to:'service/desktop/sidecar.cjs'},
    {from:'server',to:'service/server',filter:['**/*.cjs','**/*.py','**/*.txt']},
    {from:'dist',to:'service/dist',filter:['**/*','!**/*.map']},
    {from:'node_modules/qrcode-generator',to:'service/node_modules/qrcode-generator',filter:['**/*']}
  ],
  asar:true,npmRebuild:false,forceCodeSigning:false,
  win:{target:[{target:'nsis',arch:['x64','arm64']}],icon:'build/icon.ico',artifactName:'Tecmilenio-Designer-${version}-Windows-Setup.${ext}',signExecutable:false,
    // Asociación con icono .ico solo para Windows: electron-builder concatena las fileAssociations globales con las de cada plataforma
    // y en macOS reescribe 'build/icon.ico' como 'build/icon.icns' (inexistente), lo que rompía el empaquetado darwin.
    fileAssociations:[{ext:'tecmi',name:'Proyecto editable Tecmilenio Designer',description:'Proyecto con capas editables de Tecmilenio Designer',role:'Editor',icon:'build/icon.ico'}]},
  // macOS: se construye en un runner macOS (ver .github/workflows/macos-installer.yml). Firma ad-hoc ('-'), sin Developer ID ni notarización por ahora.
  mac:{target:[{target:'dmg',arch:['x64','arm64']},{target:'zip',arch:['x64','arm64']}],icon:'build/icon.png',category:'public.app-category.graphics-design',artifactName:'Tecmilenio-Designer-${version}-macOS-${arch}.${ext}',identity:'-',hardenedRuntime:false,gatekeeperAssess:false,fileAssociations:[{ext:'tecmi',name:'Proyecto editable Tecmilenio Designer',description:'Proyecto con capas editables de Tecmilenio Designer',role:'Editor'}]},
  dmg:{title:'Tecmilenio Designer ${version}'},
  nsis:{oneClick:false,perMachine:false,allowToChangeInstallationDirectory:true,deleteAppDataOnUninstall:false,createDesktopShortcut:true,createStartMenuShortcut:true,shortcutName:'Tecmilenio Designer',installerIcon:'build/icon.ico',uninstallerIcon:'build/icon.ico',include:'build/installer.nsh'},
  publish:null
};
