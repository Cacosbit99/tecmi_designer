const {spawnSync}=require('node:child_process'),{resolve}=require('node:path');
const root=resolve(__dirname,'..'),venv=resolve(root,'data/image-tools-venv');
function run(exe,args){const result=spawnSync(exe,args,{cwd:root,stdio:'inherit',windowsHide:true});if(result.error||result.status!==0)process.exit(result.status||1)}
run(process.env.PYTHON||'python',['-m','venv',venv]);
const python=resolve(venv,process.platform==='win32'?'Scripts/python.exe':'bin/python');
run(python,['-m','pip','install','rembg[cpu]==2.0.67']);
run(python,[resolve(root,'server/remove-background.py'),'--prepare']);
