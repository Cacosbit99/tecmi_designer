'use strict';
// Render validated local layers in an isolated, invisible Chromium process.
const {app,BrowserWindow,session}=require('electron'),fs=require('node:fs'),path=require('node:path');
app.commandLine.appendSwitch('disable-gpu');
const requestArgument=process.argv[process.argv.indexOf('--unes-render-input')+1];
// La escala (1×, 2× o 3×) se fija antes de iniciar Chromium: así el PNG/JPG se
// rasteriza a esa densidad en lugar de ampliarse después.
const earlyRequest=(()=>{try{return path.isAbsolute(requestArgument)?JSON.parse(fs.readFileSync(requestArgument,'utf8')):{};}catch{return {};}})();
const renderScale=[1,2,3].includes(earlyRequest.scale)?earlyRequest.scale:1;
app.commandLine.appendSwitch('force-device-scale-factor',String(renderScale));
app.setPath('userData',path.join(requestArgument&&path.isAbsolute(requestArgument)?path.dirname(requestArgument):app.getPath('temp'),'render-profile-'+process.pid));
const escapeScript=s=>s.replace(/<\/script/gi,'<\\/script'),json=value=>JSON.stringify(value).replace(/</g,'\\u003c');
let win;const argument=name=>process.argv[process.argv.indexOf(name)+1];
let failureKind='engine';
async function run(){try{
 const inputFile=argument('--unes-render-input'),outputFile=argument('--unes-render-output');if(!path.isAbsolute(inputFile)||!path.isAbsolute(outputFile)||fs.statSync(inputFile).size>90*1024*1024)throw Error();
 const request=JSON.parse(fs.readFileSync(inputFile,'utf8')),root=request.root,Core=require(path.join(root,'core.js'));if(!Core.validProject(request.document)||!['pdf','png','jpeg','svg'].includes(request.format)){failureKind='invalid-document';throw Error('Documento o formato no válido.');}
 const selected=Array.isArray(request.pageIds)&&request.pageIds.length?request.pageIds:null;
 await app.whenReady();const pages=Core.projectPages(request.document).filter(p=>!selected||selected.includes(p.id));if(!pages.length){failureKind='invalid-document';throw Error('Página no encontrada.');}const scripts=['core.js','pro-core.js','layer-renderer.js'].map(name=>'<script>'+escapeScript(fs.readFileSync(path.join(root,name),'utf8'))+'</script>').join('');
 const css='.page{position:relative;overflow:hidden;break-after:page}.page:last-child{break-after:auto}.design-layer{position:absolute;overflow:hidden;display:flex;align-items:center;justify-content:center}.design-layer img,.design-layer video{width:100%;height:100%;object-fit:cover}.text-content{width:100%;overflow:hidden;white-space:pre-wrap;line-height:1.14}*{box-sizing:border-box}html,body{margin:0;padding:0}::-webkit-scrollbar{width:0;height:0}@media screen{html,body{overflow:hidden}}body{-webkit-print-color-adjust:exact;print-color-adjust:exact}';
 const pageFile=path.join(path.dirname(inputFile),'page.html'),pageUrl=require('node:url').pathToFileURL(pageFile).href;
 const isolated=session.fromPartition('unes-export-'+process.pid);isolated.webRequest.onBeforeRequest((details,callback)=>callback({cancel:details.url!==pageUrl&&!details.url.startsWith('data:')}));
 win=new BrowserWindow({show:false,width:Math.min(pages[0].width,8192),height:Math.min(pages[0].height,8192),webPreferences:{partition:'unes-export-'+process.pid,contextIsolation:true,nodeIntegration:false,sandbox:true,backgroundThrottling:false}});
 win.webContents.setWindowOpenHandler(()=>({action:'deny'}));win.webContents.on('will-navigate',event=>event.preventDefault());
 const fontFaces=[...new Map(pages.flatMap(p=>p.layers).filter(l=>Core.customFont(l.fontFamily)).map(l=>[l.fontFamily,l])).values()].map(l=>'@font-face{font-family:'+l.fontFamily+';src:url('+JSON.stringify(l.fontSource)+')}').join('');
 const pageRules=pages.map((p,i)=>'@page unes'+i+'{size:'+p.width+'px '+p.height+'px;margin:0}').join('');
 const builtinFonts=[['Inter','Inter.ttf'],['DM Sans','DM-Sans.ttf']].map(([family,file])=>'@font-face{font-family:'+JSON.stringify(family)+';font-weight:100 900;src:url(data:font/ttf;base64,'+fs.readFileSync(path.join(root,'fonts',file)).toString('base64')+')}').join('');
 const html='<html><head><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data:; font-src data:; media-src data:"><style>'+css+pageRules+builtinFonts+fontFaces+'</style></head><body>'+scripts+'<script>window.renderReady=(async()=>{const d='+json(request.document)+';const ids='+json(selected)+';for(const [index,p]of UnesCore.projectPages(d).filter(p=>!ids||ids.includes(p.id)).entries()){const surface=document.createElement("section");surface.className="page";surface.style.cssText="width:"+p.width+"px;height:"+p.height+"px;background:"+p.background;surface.style.page="unes"+index;document.body.append(surface);UnesLayers.create({env:window,Core:UnesCore,Pro:UnesPro}).render(surface,p.layers,1);}await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode()));return true;})();</script></body></html>';
 fs.writeFileSync(pageFile,html);await win.loadFile(pageFile);failureKind='render';await win.webContents.executeJavaScript('window.renderReady',false);
 let bytes,mime;
 if(request.format==='pdf'){
  const w=pages[0].width,h=pages[0].height;
  bytes=await win.webContents.printToPDF({printBackground:true,displayHeaderFooter:false,margins:{top:0,bottom:0,left:0,right:0},pageSize:{width:w/96,height:h/96},scale:1,preferCSSPageSize:true});mime='application/pdf';
 }else if(request.format==='svg'){
  const {preview}=require(path.join(root,'../server/preview.cjs'));const files=pages.map((p,i)=>({name:String(i+1).padStart(2,'0')+'.svg',bytes:Buffer.from(preview(p,()=>null))}));if(files.length===1){bytes=files[0].bytes;mime='image/svg+xml';}else{bytes=Buffer.from(await require(path.join(root,'archive.js')).zip(files).arrayBuffer());mime='application/zip';}
 }else{
  const files=[];let y=0;for(const [i,p]of pages.entries()){
   win.setContentSize(p.width,p.height);await win.webContents.executeJavaScript('(()=>{const pages=[...document.querySelectorAll(".page")];pages.forEach((p,i)=>p.style.display=i==='+i+'?"block":"none");window.scrollTo(0,0);return new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));})()');
   // Tamaño final: la página a la escala pedida, reducida si supera maxDimension.
   const fit=Math.min(renderScale,Number.isInteger(request.maxDimension)?request.maxDimension/Math.max(p.width,p.height):Infinity),width=Math.max(1,Math.round(p.width*fit)),height=Math.max(1,Math.round(p.height*fit));
   let capture=await win.webContents.capturePage({x:0,y:0,width:p.width,height:p.height},{stayHidden:true,stayAwake:true});if(capture.getSize().width!==width||capture.getSize().height!==height)capture=capture.resize({width,height,quality:'best'});const quality=Number.isInteger(request.quality)&&request.quality>=1&&request.quality<=100?request.quality:95;const image=request.format==='png'?capture.toPNG():capture.toJPEG(quality);files.push({name:String(i+1).padStart(2,'0')+(request.format==='png'?'.png':'.jpg'),bytes:image});y+=p.height;
  }if(files.length===1){bytes=files[0].bytes;mime='image/'+request.format;}else{bytes=Buffer.from(await require(path.join(root,'archive.js')).zip(files).arrayBuffer());mime='application/zip';}
 }
 fs.writeFileSync(outputFile,bytes);fs.writeFileSync(outputFile+'.json',JSON.stringify({mime}));win.destroy();app.quit();
 }catch(error){if(process.env.UNES_RENDER_DEBUG==='1')process.stderr.write(String(error.stack).slice(0,2000)+'\n');
  // Return only a fixed classification, never internal paths or raw errors.
  const outputFile=argument('--unes-render-output');if(outputFile&&path.isAbsolute(outputFile))try{fs.writeFileSync(outputFile+'.json',JSON.stringify({error:failureKind}));}catch{}
  if(win&&!win.isDestroyed())win.destroy();app.exit(1);}}
run();
