'use strict';
const fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto'),{PNG}=require('pngjs');
const root=path.resolve(__dirname,'..'),gallery=path.join(root,'dist/template-gallery'),Core=require(path.join(root,'dist/core.js')),{validate}=require(path.join(root,'server/content-packs.cjs'));
const category='Miniatura de YouTube',fonts={};
for(const [key,file,label]of [['condensed','BarlowCondensed-Black.ttf','Barlow Condensed Black'],['script','Allura-Regular.ttf','Allura']]){const bytes=fs.readFileSync(path.join(root,'dist/fonts',file));fonts[key]={fontFamily:'UnesFont_'+createHash('sha256').update(bytes).digest('hex'),fontSource:'data:font/ttf;base64,'+bytes.toString('base64'),fontLabel:label};}
let n=0;const L=(a,type,name,x,y,w,h,extra={})=>{const l={id:'yt-editorial-'+(++n),type,name,x,y,w,h,visible:true,locked:false,opacity:1,...extra};a.push(l);return l;};
const rect=(a,name,x,y,w,h,color,extra={})=>L(a,'rect',name,x,y,w,h,{color,...extra});
const circle=(a,name,x,y,w,h,color,extra={})=>L(a,'circle',name,x,y,w,h,{color,...extra});
const shadow={enabled:true,color:'#000000',opacity:.38,blur:18,x:0,y:8};
function text(a,name,value,x,y,w,size,color,extra={}){const family=extra.fontFamily,face=family?Object.values(fonts).find(f=>f.fontFamily===family)||{}:fonts.condensed;return L(a,'text',name,x,y,w,Math.ceil(size*((value.split('\n').length-1)*(extra.lineHeight||1.05)+1.5)),{...face,text:value,fontSize:size,weight:900,lineHeight:1.05,color,...extra});}
const label=(a,value,x,y,w=500,color='#ffffff',extra={})=>text(a,'Etiqueta · '+value,value,x,y,w,21,color,{fontFamily:'Inter',weight:700,letterSpacing:1.7,...extra});
const image=(a,name,file,x,y,w,h,extra={})=>L(a,'image',name,x,y,w,h,{src:'/template-gallery/assets/'+file+'.png',fit:'cover',...extra});
function arrow(a,points,color,width=12){const groupId='yt-editorial-flecha-'+n;for(let i=1;i<points.length;i++){const p=points[i-1],q=points[i],dx=q[0]-p[0],dy=q[1]-p[1],len=Math.hypot(dx,dy);rect(a,'Flecha · tramo editable',p[0]+dx/2-len/2,p[1]+dy/2-width/2,len+3,width,color,{radius:width/2,rotation:Math.atan2(dy,dx)*180/Math.PI,groupId});}const p=points.at(-1),q=points.at(-2),angle=Math.atan2(p[1]-q[1],p[0]-q[0]);for(const side of [-1,1]){const end=[p[0]-38*Math.cos(angle+side*.6),p[1]-38*Math.sin(angle+side*.6)],dx=p[0]-end[0],dy=p[1]-end[1],len=Math.hypot(dx,dy);rect(a,'Flecha · punta editable',end[0]+dx/2-len/2,end[1]+dy/2-width/2,len+2,width,color,{radius:width/2,rotation:Math.atan2(dy,dx)*180/Math.PI,groupId});}}
function doc(id,name,style,background,draw){const a=[];draw(a);const document={version:1,name:'YouTube · '+name,width:1280,height:720,background,layers:a,flow:[]};if(!Core.validProject(document))throw Error('Documento no válido: '+id);return{id:'youtube-'+id,name,category,family:category,type:'template',style,tags:['youtube','miniatura','editorial','video','16:9','editable'],document};}
const portrait=PNG.sync.read(fs.readFileSync(path.join(gallery,'assets/youtube-retoque-modelo.png')));
const items=[
doc('retoque','08 · Antes y después','Comparativa fotográfica · Neón','#7d8490',a=>{
 rect(a,'Fondo gris · editable',0,0,1280,720,'#8e949e',{gradient:'#555b68',gradientOptions:{angle:0,startOpacity:1,endOpacity:1}});
 const common={fit:'cover',crop:{x:0,y:.5,zoom:1,sourceWidth:portrait.width,sourceHeight:portrait.height}};
 image(a,'Antes · foto y ajustes independientes','youtube-retoque-modelo',240,-40,400,1200,{...common,adjustments:{brightness:91,contrast:108,saturation:35}});
 image(a,'Después · foto y ajustes independientes','youtube-retoque-modelo',640,-40,400,1200,{...common,crop:{...common.crop,x:1},adjustments:{brightness:111,contrast:105,saturation:112}});
 rect(a,'Separador central · brillo',637,0,6,720,'#ffffff',{shadow:{...shadow,color:'#ffffff',opacity:1,blur:25,x:0,y:0}});
 for(const [name,x,w,color]of [['ANTES',110,310,'#ee001f'],['DESPUÉS',850,330,'#00d438']]){const groupId='yt-comparativa-'+name;rect(a,name+' · rótulo neón',x,485,w,126,color,{radius:9,groupId,outline:{enabled:true,color:'#ffffff',width:2,opacity:1},shadow:{...shadow,color,opacity:.95,blur:32,x:0,y:0}});text(a,name+' · texto',name,x+15,506,w-30,80,'#ffffff',{textAlign:'center',groupId});}
 label(a,'COMPARATIVA',50,42,430,'#edf1f8',{fontSize:19});label(a,'TU CAMBIO, PASO A PASO',440,662,500,'#ffffff',{fontSize:18,textAlign:'center'});
}),
doc('podcast','09 · Conversaciones que conectan','Podcast fotográfico · Naranja','#071526',a=>{
 image(a,'Estudio de podcast · foto reemplazable','youtube-podcast-estudio',0,0,1280,720);
 rect(a,'Velo de contraste · opacidad editable',0,0,1280,720,'#06152b',{opacity:.08});
 text(a,'PODCAST · título editable','PODCAST',38,0,1210,190,'#ff712b',{fontFamily:'Inter',weight:900,letterSpacing:3});
 label(a,'CON TU INVITADO',49,664,660,'#ffd2ab',{fontSize:19,shadow:{...shadow,blur:8,y:2}});label(a,'EPISODIO 01',960,664,275,'#ffd2ab',{fontSize:19,textAlign:'right',shadow:{...shadow,blur:8,y:2}});
}),
doc('viajes','10 · Cinco lugares que debes conocer','Viajes · Recorte con contorno','#0078fa',a=>{
 rect(a,'Fondo azul · editable',0,0,1280,720,'#0078fa');
 for(let row=0;row<6;row++)for(let col=0;col<6;col++){const x=15+col*130,y=-10+row*135;rect(a,'Patrón · chevrón',x,y,78,5,'#0058c9',{rotation:-34,opacity:.32,groupId:'yt-viajes-patron'});rect(a,'Patrón · chevrón',x+63,y,78,5,'#0058c9',{rotation:34,opacity:.32,groupId:'yt-viajes-patron'});}
 rect(a,'Diagonal naranja · editable',805,-230,720,1220,'#ffb932',{gradient:'#e8873b',gradientOptions:{angle:90,startOpacity:1,endOpacity:1},rotation:20});
 for(const [name,value,y,w,size,color]of [['Primera línea','5 LUGARES',185,715,107,'#ffffff'],['Segunda línea','QUE DEBES',295,745,106,'#ffca08'],['Tercera línea','CONOCER',409,710,126,'#ffffff']]){const groupId='yt-viajes-'+name;rect(a,name+' · papel',50,y,w,122,color,{rotation:-5,groupId});text(a,name+' · texto',value,75,y-9,w-40,size,'#080d14',{rotation:-5,groupId});}
 image(a,'Viajera · retrato reemplazable','youtube-viajera',790,55,490,735,{fit:'contain',outline:{enabled:true,color:'#ffffff',width:14,opacity:1},shadow:{...shadow,opacity:.25,blur:20,x:10}});
 const pts=[];for(let i=0;i<=16;i++){const t=i/16;pts.push([758*(1-t)*(1-t)+2*745*(1-t)*t+933*t*t,533*(1-t)*(1-t)+2*691*(1-t)*t+594*t*t]);}arrow(a,pts,'#ffffff',13);
 label(a,'TU PRÓXIMA ESCAPADA',63,58,700,'#d6edff',{fontSize:18});
}),
doc('journaling','11 · Básicos para empezar','Journaling · Biblioteca cálida','#443123',a=>{
 image(a,'Biblioteca y diario · foto reemplazable','youtube-journaling-biblioteca',0,0,1280,720);
 text(a,'Journaling · manuscrita editable','Journaling',275,173,350,52,'#5a3c23',{...fonts.script,weight:400});
 text(a,'Título serif · línea 1','Básicos para',275,251,350,48,'#5a3c23',{fontFamily:'Georgia',weight:400});
 text(a,'Título serif · línea 2','Empezar',275,313,350,61,'#5a3c23',{fontFamily:'Georgia',weight:400});
 text(a,'Texto de apoyo editable','Responde tus dudas.\nEncuentra tu ritmo.',278,426,330,25,'#684d38',{fontFamily:'Georgia',weight:400,lineHeight:1.3});
 text(a,'Nota manuscrita · editable','Escribe.\nRespira.\nComienza.',805,257,270,49,'#84623d',{...fonts.script,weight:400,lineHeight:1.15,rotation:-5});
 for(const [x,y,s]of [[1070,193,32],[1000,155,21],[1115,252,22],[1040,477,27]])text(a,'Estrella dorada · editable','✦',x,y,70,s,'#bb8c34',{fontFamily:'Georgia',weight:400});
}),
doc('futbol','12 · Hablemos de fútbol','Deporte · Estadio cinematográfico','#071b32',a=>{
 image(a,'Estadio nocturno · fondo reemplazable','youtube-estadio',0,0,1280,720);
 rect(a,'Velo derecho · contraste',620,0,660,720,'#06111d',{gradient:'#06111d',gradientOptions:{angle:0,startOpacity:0,endOpacity:.8}});
 image(a,'Futbolista · retrato reemplazable','youtube-futbolista',5,-10,640,730,{fit:'contain',shadow:{...shadow,opacity:.5,blur:24,y:8}});
 label(a,'PASIÓN Y ANÁLISIS',670,89,570,'#bcd8f1',{fontSize:18});
 text(a,'Titular · línea 1','HABLEMOS DE',655,180,590,83,'#ffffff',{shadow});
 text(a,'Palabra protagonista','FÚTBOL',644,281,610,173,'#39b8ff',{gradient:'#1388dc',gradientOptions:{angle:90,startOpacity:1,endOpacity:1},shadow});
 rect(a,'Rótulo · papel blanco',807,535,399,67,'#ffffff',{rotation:-5,shadow});text(a,'Invitado · texto editable','CON TU INVITADO',821,543,375,40,'#0c1721',{rotation:-5});
})];
const pack={format:'tecmi-content-pack',schemaVersion:1,id:'miniatura-youtube-editorial',name:'Miniatura de YouTube · Editorial',version:'1.0.1',items:structuredClone(items)},media=new Map();
for(const item of pack.items)for(const l of item.document.layers)if(l.src){if(!media.has(l.src))media.set(l.src,'data:image/png;base64,'+fs.readFileSync(path.join(root,'dist'+l.src)).toString('base64'));l.src=media.get(l.src);}
validate(pack);fs.writeFileSync(path.join(root,'dist/packs/miniatura-youtube-editorial.json'),JSON.stringify(pack));
for(const item of items)fs.writeFileSync(path.join(gallery,item.id+'.json'),JSON.stringify(item.document));
const metadata=items.map(i=>({id:i.id,name:i.name,category,style:i.style,width:1280,height:720,layers:i.document.layers.length,pages:1,url:'/template-gallery/'+i.id+'.json',preview:'/template-gallery/'+i.id+'.png'}));fs.writeFileSync(path.join(root,'data/youtube-editorial-metadata.json'),JSON.stringify(metadata,null,2));
if(process.argv.includes('--register')){for(const item of metadata)if(!fs.existsSync(path.join(root,'dist'+item.preview)))throw Error('Falta vista previa: '+item.id);const file=path.join(gallery,'catalog.json'),old=JSON.parse(fs.readFileSync(file)).filter(i=>!metadata.some(v=>v.id===i.id));fs.writeFileSync(file,JSON.stringify([...metadata,...old],null,2)+'\n');}
const resources=[['youtube-retoque-modelo','Modelo · Comparativa sin fondo','retrato antes despues retoque comparativa mujer persona'],['youtube-podcast-estudio','Estudio de podcast · Conversación','podcast entrevista estudio microfono conversacion'],['youtube-viajera','Viajera · Sin fondo','viaje viajera pasaporte vacaciones maleta persona'],['youtube-journaling-biblioteca','Biblioteca y diario abierto','diario journaling libro papel biblioteca escritura'],['youtube-futbolista','Futbolista · Sin fondo','futbol deporte jugador balon gol persona'],['youtube-estadio','Estadio nocturno','estadio futbol deporte cesped cancha fondo']].map(([id,name,tags])=>({id,name,type:'image',category,tags,url:'/template-gallery/assets/'+id+'.png'}));
const resourceFile=path.join(gallery,'resources.json'),prior=JSON.parse(fs.readFileSync(resourceFile)).filter(v=>!resources.some(r=>r.id===v.id));fs.writeFileSync(resourceFile,'[\n  '+[...prior,...resources].map(v=>JSON.stringify(v)).join(',\n  ')+'\n]\n');
console.log(JSON.stringify({templates:5,packBytes:Buffer.byteLength(JSON.stringify(pack)),documents:items.map(i=>({id:i.id,layers:i.document.layers.length}))}));
