'use strict';
const {spawn}=require('node:child_process'),{existsSync}=require('node:fs'),{resolve}=require('node:path');
function imageCheck(){
 const python=process.env.UNES_IMAGE_PYTHON||resolve(__dirname,'../data/image-tools-venv',process.platform==='win32'?'Scripts/python.exe':'bin/python');
 if(!existsSync(python))return Promise.resolve({available:false,dependencies:false,model:false});
 return new Promise(done=>{const child=spawn(python,['-c',"import importlib.util,json; print(json.dumps({k:importlib.util.find_spec(v) is not None for k,v in {'rembg':'rembg','pillow':'PIL','runtime':'onnxruntime'}.items()}))"],{windowsHide:true,stdio:['ignore','pipe','pipe']});let output='',settled=false;const finish=value=>{if(settled)return;settled=true;clearTimeout(timer);done(value);},timer=setTimeout(()=>{child.kill();finish({available:true,dependencies:false,model:false,timeout:true});},10000);child.stdout.on('data',b=>{if(output.length<2048)output+=b;});child.stderr.on('data',()=>{});child.on('error',()=>finish({available:false,dependencies:false,model:false}));child.on('close',()=>{try{const d=JSON.parse(output);const modelDir=process.env.U2NET_HOME||resolve(__dirname,'../data/image-models');finish({available:true,dependencies:d.rembg&&d.pillow&&d.runtime,model:existsSync(resolve(modelDir,'u2net.onnx'))});}catch{finish({available:true,dependencies:false,model:false});}});});
}
async function providerCheck(provider){
 const items=provider.catalog?.()||[],reports=[];
 for(const item of items){if(!item.configured){reports.push({id:item.id,status:'not-configured'});continue;}if(!provider.check||!['google','openai'].includes(item.id)){reports.push({id:item.id,status:'not-tested'});continue;}try{reports.push({id:item.id,...await provider.check(item.id)});}catch(e){reports.push({id:item.id,status:'unavailable',httpStatus:e.providerStatus||e.status||null});}}
 return reports;
}
module.exports={imageCheck,providerCheck};
