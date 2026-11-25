'use strict';
const fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
const root=path.resolve(__dirname,'..'),gallery=path.join(root,'dist/template-gallery'),assets=path.join(gallery,'assets');
const Core=require(path.join(root,'dist/core.js')),{validate}=require(path.join(root,'server/content-packs.cjs'));
const category='Miniatura de YouTube',fontBytes=fs.readFileSync(path.join(root,'dist/fonts/BarlowCondensed-Black.ttf'));
const fontFamily='UnesFont_'+createHash('sha256').update(fontBytes).digest('hex'),fontSource='data:font/ttf;base64,'+fontBytes.toString('base64');
let serial=0;const layers=()=>[],group=name=>'youtube-'+name;
function layer(type,name,x,y,w,h,extra={}){return {id:'yt-'+(++serial),type,name,x,y,w,h,opacity:1,visible:true,locked:false,...extra};}
const rect=(a,name,x,y,w,h,color,extra={})=>a.push(layer('rect',name,x,y,w,h,{color,...extra}));
const circle=(a,name,x,y,w,h,color,extra={})=>a.push(layer('circle',name,x,y,w,h,{color,...extra}));
const shadow={enabled:true,color:'#000000',opacity:.42,blur:18,x:0,y:10};
function text(a,name,value,x,y,w,size,color='#ffffff',extra={}){a.push(layer('text',name,x,y,w,Math.ceil(size*1.45),{text:value,fontSize:size,fontFamily,fontSource,fontLabel:'Barlow Condensed Black',weight:900,lineHeight:1.0,color,...extra}));}
function label(a,value,x,y,w=500,color='#ffffff',extra={}){a.push(layer('text','Etiqueta · '+value,x,y,w,45,{text:value,fontSize:22,fontFamily:'Inter',weight:800,lineHeight:1.1,letterSpacing:2,color,...extra}));}
function photo(a,who,x,y,w,extra={}){a.push(layer('image','Retrato reemplazable · '+who,x,y,w,w*1.5,{src:'/template-gallery/assets/youtube-'+who+'.png',fit:'contain',...extra}));}
function texture(a,opacity=.36){a.push(layer('image','Textura de papel · reemplazable',0,0,1280,720,{src:'/template-gallery/assets/youtube-papel.png',fit:'cover',opacity}));}
function arrow(a,points,color,width=13){const gid=group('flecha-'+serial);for(let i=1;i<points.length;i++){const p=points[i-1],q=points[i],dx=q[0]-p[0],dy=q[1]-p[1],len=Math.hypot(dx,dy);rect(a,'Flecha · trazo',p[0]+dx/2-len/2,p[1]+dy/2-width/2,len+3,width,color,{radius:width/2,rotation:Math.atan2(dy,dx)*180/Math.PI,groupId:gid});}const p=points.at(-1),q=points.at(-2),angle=Math.atan2(p[1]-q[1],p[0]-q[0]);for(const sign of [-1,1]){const end=[p[0]-42*Math.cos(angle+sign*.58),p[1]-42*Math.sin(angle+sign*.58)];const dx=p[0]-end[0],dy=p[1]-end[1],len=Math.hypot(dx,dy);rect(a,'Flecha · punta',end[0]+dx/2-len/2,end[1]+dy/2-width/2,len+3,width,color,{radius:6,rotation:Math.atan2(dy,dx)*180/Math.PI,groupId:gid});}}
function badge(a,value,x,y,w,color,ink='#111111',rotation=0){const gid=group('rotulo-'+serial);rect(a,'Rótulo · fondo editable',x,y,w,58,color,{rotation,groupId:gid,shadow:{...shadow,opacity:.2,blur:10,y:6}});text(a,'Rótulo · texto editable',value,x+18,y+2,w-32,38,ink,{rotation,groupId:gid});}
function doc(id,name,style,background,draw){const a=layers();draw(a);const document={version:1,name:'YouTube · '+name,width:1280,height:720,background,layers:a,flow:[]};if(!Core.validProject(document))throw Error('Documento no válido: '+id);return {id:'youtube-'+id,name,category,family:category,type:'template',style,tags:['youtube','miniatura','portada','video','16:9','editable'],document};}
const items=[
doc('clientes','01 · Deja de perder clientes','Neón azul · Negocios','#020824',a=>{
 rect(a,'Fondo · degradado azul',0,0,1280,720,'#020824',{gradient:'#082b8b',gradientOptions:{angle:35,startOpacity:1,endOpacity:1}});
 circle(a,'Luz · azul eléctrico',710,200,600,600,'#125bff',{opacity:.2});
 rect(a,'Marco · azul exterior',468,100,752,530,'#195bff',{radius:24});rect(a,'Marco · interior profundo',475,107,738,516,'#051133',{radius:19});
 rect(a,'Línea inferior · brillo',475,617,738,5,'#397aff',{shadow:{...shadow,color:'#0655ff',opacity:.9,blur:28,y:4}});
 label(a,'TU CANAL / NEGOCIOS',540,143,640,'#9ac3ff');
 text(a,'Titular · línea 1','DEJA DE PERDER',530,230,690,88,'#ffffff',{shadow});
 rect(a,'Acento · azul',530,365,660,135,'#183bff',{rotation:-1});
 text(a,'Palabra protagonista','CLIENTES',552,355,650,138,'#ffffff',{rotation:-1,shadow:{...shadow,opacity:.2}});
 label(a,'CAMBIA TU ESTRATEGIA',540,550,650,'#bdccff',{fontSize:23});
 photo(a,'presentador-negocios',-110,-5,655,{shadow:{...shadow,opacity:.5,blur:24,x:14,y:6}});
}),
doc('creador','02 · Lo que nadie te cuenta','Papel oscuro · Creador','#181818',a=>{
 texture(a,.95);rect(a,'Velo · negro',0,0,1280,720,'#101010',{opacity:.16});
 photo(a,'presentador-creador',-85,-8,650,{shadow:{...shadow,opacity:.65,blur:22,x:20}});
 label(a,'CREAR NO ES SOLO PUBLICAR',553,97,670,'#d5d5d5',{fontSize:19});
 text(a,'Titular · línea 1','LO QUE NADIE',550,175,680,91,'#ffffff',{rotation:-3,shadow});
 text(a,'Titular · línea 2','TE CUENTA',550,285,680,115,'#ffffff',{rotation:-3,shadow});
 rect(a,'Rótulo amarillo · editable',543,443,678,151,'#ffdb00',{rotation:-3});
 text(a,'Palabra protagonista','DE CREAR',568,430,650,139,'#101010',{rotation:-3});
}),
doc('ideas','03 · Nuevas ideas en 5 minutos','Ámbar editorial · Ideas','#29252a',a=>{
 rect(a,'Fondo · luz cálida',0,0,1280,720,'#29252a',{gradient:'#775a32',gradientOptions:{angle:0,startOpacity:1,endOpacity:1}});
 circle(a,'Halo ámbar',850,180,450,450,'#ffb950',{opacity:.18});
 arrow(a,[[72,170],[95,116],[133,92],[178,100],[213,135],[221,185]],'#ffbd57',17);
 text(a,'Titular · línea 1','NUEVAS',66,252,700,133,'#ffffff',{rotation:-4,shadow});
 text(a,'Titular · línea 2','IDEAS',66,390,700,157,'#ffffff',{rotation:-4,shadow});
 badge(a,'EN 5 MINUTOS',77,591,447,'#ffbd57','#17151a',-4);
 photo(a,'presentadora-ideas',697,-49,650,{shadow:{...shadow,opacity:.35,blur:22,x:-12}});
}),
doc('inteligencia-artificial','04 · Esto lo hizo una IA','Neón violeta · Tecnología','#140b2d',a=>{
 rect(a,'Fondo · violeta profundo',0,0,1280,720,'#11091f',{gradient:'#442284',gradientOptions:{angle:20,startOpacity:1,endOpacity:1}});
 circle(a,'Órbita · violeta',695,20,610,610,'#8753ff',{opacity:.25});
 for(const [x,y,s]of [[68,110,16],[598,135,12],[622,608,17]]){rect(a,'Destello · vertical',x,y,s/3,s,'#8bfff1');rect(a,'Destello · horizontal',x-s/3,y+s/3,s,s/3,'#8bfff1');}
 label(a,'HERRAMIENTAS / CREATIVIDAD',65,81,690,'#cab6f6',{fontSize:19});
 text(a,'Titular · línea 1','ESTO LO HIZO',60,184,740,97,'#ffffff',{shadow});
 text(a,'Palabra protagonista','UNA IA',55,304,760,179,'#a7ffe4',{gradient:'#67d8ff',gradientOptions:{angle:0,startOpacity:1,endOpacity:1},shadow});
 badge(a,'PRUÉBALO TÚ',69,558,378,'#adffe1','#19273b',-3);
 photo(a,'presentadora-ideas',705,-45,640,{shadow:{...shadow,color:'#8138ff',opacity:.7,blur:28,x:-6,y:0}});
}),
doc('antes-despues','05 · Antes y después','Comparativa bicolor','#fbcf49',a=>{
 rect(a,'Mitad · antes',0,0,510,720,'#30323a');rect(a,'Mitad · después',510,0,770,720,'#ffcf43',{gradient:'#ffad3b',gradientOptions:{angle:45,startOpacity:1,endOpacity:1}});
 photo(a,'presentador-creador',-205,120,600,{adjustments:{brightness:90,contrast:110,saturation:0}});
 photo(a,'presentadora-ideas',865,30,560);
 badge(a,'ANTES',48,54,224,'#f3eee4','#24262d',-4);badge(a,'DESPUÉS',956,54,258,'#fff6d3','#24262d',4);
 text(a,'Titular · antes','DE ESTO',361,213,605,111,'#ffffff',{textAlign:'center',shadow});
 text(a,'Titular · después','A ESTO',363,342,605,145,'#161824',{textAlign:'center'});
 arrow(a,[[520,565],[575,596],[642,601],[713,584],[759,546]],'#161824',14);
}),
doc('finanzas','06 · Haz crecer tu dinero','Verde profundo · Finanzas','#062822',a=>{
 rect(a,'Fondo · verde profundo',0,0,1280,720,'#041c19',{gradient:'#075b41',gradientOptions:{angle:25,startOpacity:1,endOpacity:1}});
 label(a,'FINANZAS SIN COMPLICACIONES',69,73,800,'#a6d8c1',{fontSize:20});
 for(let n=0;n<5;n++)rect(a,'Gráfico · barra '+(n+1),83+n*105,630-(n+1)*30,70,(n+1)*30,'#72e39f',{opacity:.22,radius:6,groupId:group('grafico')});
 text(a,'Titular · línea 1','HAZ CRECER',61,190,760,118,'#ffffff',{shadow});
 text(a,'Palabra protagonista','TU DINERO',59,338,795,146,'#bcf579',{shadow});
 badge(a,'PASO A PASO',69,553,361,'#bcf579','#102c21',-3);
 arrow(a,[[629,615],[669,581],[700,539],[727,481]],'#b8f574',12);
 photo(a,'presentador-negocios',757,-22,620,{shadow:{...shadow,opacity:.45,blur:24,x:-12}});
}),
doc('tutorial','07 · Aprende en 10 minutos','Rojo editorial · Tutorial','#f8f0df',a=>{
 rect(a,'Franja · roja',0,0,455,720,'#ef423d',{gradient:'#ad1d2d',gradientOptions:{angle:90,startOpacity:1,endOpacity:1}});
 rect(a,'Papel · superior',490,74,720,4,'#201e21',{opacity:.8});label(a,'UN TEMA. UNA IDEA CLARA.',533,101,687,'#50454b',{fontSize:19});
 text(a,'Titular · línea 1','APRENDE',516,209,711,139,'#202027',{shadow:{...shadow,opacity:.1,blur:10,y:7}});
 text(a,'Titular · línea 2','EN 10 MIN',518,354,709,131,'#d52d36');
 badge(a,'SIN COMPLICARTE',532,568,558,'#f3ce4e','#292027',-3);
 photo(a,'presentador-creador',-142,-5,665,{shadow:{...shadow,opacity:.22,blur:22,x:10}});
})];
const pack={format:'tecmi-content-pack',schemaVersion:1,id:'miniatura-youtube',name:category,version:'1.0.0',items:structuredClone(items)};
const media=new Map();for(const item of pack.items)for(const l of item.document.layers)if(l.src){if(!media.has(l.src))media.set(l.src,'data:image/png;base64,'+fs.readFileSync(path.join(root,'dist'+l.src)).toString('base64'));l.src=media.get(l.src);}
validate(pack);fs.mkdirSync(path.join(root,'dist/packs'),{recursive:true});fs.writeFileSync(path.join(root,'dist/packs/miniatura-youtube.json'),JSON.stringify(pack));
for(const item of items)fs.writeFileSync(path.join(gallery,item.id+'.json'),JSON.stringify(item.document));
const metadata=items.map(item=>({id:item.id,name:item.name,category,style:item.style,width:1280,height:720,layers:item.document.layers.length,pages:1,url:'/template-gallery/'+item.id+'.json',preview:'/template-gallery/'+item.id+'.png'}));
fs.mkdirSync(path.join(root,'data'),{recursive:true});fs.writeFileSync(path.join(root,'data/youtube-template-metadata.json'),JSON.stringify(metadata,null,2));
if(process.argv.includes('--register')){for(const item of metadata)if(!fs.existsSync(path.join(root,'dist'+item.preview)))throw Error('Genera primero la vista previa: '+item.id);const old=JSON.parse(fs.readFileSync(path.join(gallery,'catalog.json'))).filter(item=>!metadata.some(v=>v.id===item.id));fs.writeFileSync(path.join(gallery,'catalog.json'),JSON.stringify([...metadata,...old],null,2)+'\n');}
const resources=[['youtube-presentador-negocios','Presentador de negocios · Sin fondo','negocios presentador retrato persona empresario sin fondo azul youtube'],['youtube-presentador-creador','Creador sorprendido · Sin fondo','creador expresion sorpresa retrato persona sin fondo youtube'],['youtube-presentadora-ideas','Presentadora de ideas · Sin fondo','presentadora mujer ideas retrato persona sin fondo youtube'],['youtube-papel','Papel carbón · Textura','papel carbon oscuro negro textura fondo youtube']].map(([id,name,tags])=>({id,name,type:'image',category,tags,url:'/template-gallery/assets/'+id+'.png'}));
const resourceFile=path.join(gallery,'resources.json'),prior=JSON.parse(fs.readFileSync(resourceFile)).filter(v=>!resources.some(r=>r.id===v.id));fs.writeFileSync(resourceFile,'[\n  '+[...prior,...resources].map(v=>JSON.stringify(v)).join(',\n  ')+'\n]\n');
console.log(JSON.stringify({templates:items.length,packBytes:Buffer.byteLength(JSON.stringify(pack)),family:category,documents:items.map(i=>({id:i.id,layers:i.document.layers.length}))}));
