'use strict';
const fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
const Core=require('../dist/core.js'),{validate}=require('../server/content-packs.cjs');
const root=path.resolve(__dirname,'../dist'),gallery=path.join(root,'template-gallery');
let serial=0;
const layer=(type,name,x,y,w,h,extra={})=>({id:'creative-layer-'+(++serial),type,name,x,y,w,h,visible:true,locked:false,opacity:1,...extra});
const text=(value,x,y,w,h,size,color,extra={})=>layer('text',value.replace(/\n/g,' '),x,y,w,h,{text:value,fontFamily:'Inter',fontSize:size,weight:400,lineHeight:1.1,color,...extra});
const rect=(name,x,y,w,h,color,extra={})=>layer('rect',name,x,y,w,h,{color,...extra});
const image=(name,file,x,y,w,h,extra={})=>layer('image',name,x,y,w,h,{src:'/template-gallery/visual-assets/'+file+'.png',fit:'contain',...extra});
const star=(x,y,size,color,extra={})=>text('✦',x,y,size,size,size*.9,color,{fontFamily:'Georgia',textAlign:'center',...extra});
function font(file,name){const bytes=fs.readFileSync(path.join(root,'fonts',file));return {fontFamily:'UnesFont_'+createHash('sha256').update(bytes).digest('hex'),fontSource:'data:font/ttf;base64,'+bytes.toString('base64'),fontLabel:name};}
const script=font('Allura-Regular.ttf','Allura'),condensed=font('BarlowCondensed-Black.ttf','Barlow Condensed Black');
function collection(){
 const items=[];
 const add=(id,name,category,style,background,layers)=>items.push({id,name,category,style,type:'template',document:{version:1,name,width:1500,height:1000,background,layers,flow:[]}});
 add('naturaleza-profunda','Naturaleza · Un futuro vivo','Medioambiente','Fotografía con profundidad','#faf6e9',[
  text('COLECTIVO VERDE',65,52,440,35,20,'#25452b',{weight:700,letterSpacing:2}),text('CAMPAÑA / 2026',1000,52,435,35,18,'#25452b',{textAlign:'right',letterSpacing:2}),
  text('CUIDEMOS LO QUE NOS DA VIDA',180,165,1140,35,20,'#304c32',{textAlign:'center',letterSpacing:5}),
  text('NATURALEZA',50,225,1400,340,268,'#203f24',{...condensed,weight:900,textAlign:'center'}),
  image('Paisaje recortado · primer plano','nature-hills',-30,75,1560,1040),
  image('Rama botánica · derecha','botanical-cutout',1160,95,250,375,{rotation:18}),
  rect('Velo para legibilidad',0,730,1500,270,'#102a1a',{gradient:'#102a1a',gradientOptions:{angle:0,startOpacity:.8,endOpacity:0}}),
  text('El futuro también\nse siembra hoy.',80,765,900,145,60,'#fff9e8',{fontFamily:'Georgia',italic:true}),
  text('PEQUEÑAS ACCIONES. UN PLANETA VIVO.',85,935,1180,30,18,'#fff9e8',{letterSpacing:2}),star(1320,835,70,'#f6edc9')
 ]);
 add('creatividad-eterea','Creatividad · Ideas sin límites','Educación','Editorial etéreo','#d4eff8',[
  image('Fondo de luz y nubes suaves','ethereal-clouds',0,0,1500,1000),
  text('ENCUENTROS CREATIVOS / VOL. 01',200,90,1100,35,18,'#28363f',{textAlign:'center',letterSpacing:4}),
  star(140,285,110,'#152a32'),star(1250,285,110,'#152a32'),
  text('Despierta tu',250,250,1000,180,147,'#14272f',{...script,textAlign:'center'}),
  text('CREATIVIDAD',90,455,1320,180,151,'#14272f',{fontFamily:'Georgia',textAlign:'center'}),
  rect('Línea editorial',290,664,920,2,'#365461'),
  text('Un taller para mirar distinto y crear sin límites.',180,714,1140,60,31,'#213b45',{fontFamily:'Georgia',textAlign:'center'}),
  text('IMAGINA  ·  EXPLORA  ·  TRANSFORMA',200,845,1100,35,19,'#304d5b',{textAlign:'center',letterSpacing:4}),
  text('TU FECHA / TU ESPACIO / TU CONTACTO',200,935,1100,30,16,'#304d5b',{textAlign:'center',letterSpacing:2})
 ]);
 const fiesta=[image('Collage de flores, papel y tradición','muertos-collage',0,0,1500,1000),text('CELEBREMOS NUESTRAS RAÍCES',360,215,810,35,18,'#ffe9b5',{textAlign:'center',letterSpacing:3}),text('Entre flores y',330,275,850,140,111,'#fff1d4',{...script,textAlign:'center'})];
 const letters='RECUERDOS',tileColors=['#fff1cf','#f59132','#ed79b8','#f8e7b0','#82bdba','#ffaf35','#f0d1df','#f6e8b9','#e998c4'];
 for(let i=0;i<letters.length;i++){const x=300+i*101,y=440+(i%2?12:-7),angle=[-7,5,-4,8,-5,6,-3,7,-5][i];fiesta.push(rect('Papel de letra '+letters[i],x,y,98,135,tileColors[i],{rotation:angle,shadow:{enabled:true,color:'#230e31',opacity:.35,blur:10,x:3,y:6}}),text(letters[i],x,y+9,98,122,101,i%3?'#432052':'#b94734',{fontFamily:'Georgia',weight:700,textAlign:'center',rotation:angle}));}
 fiesta.push(text('1 Y 2 DE NOVIEMBRE',400,640,730,55,31,'#fff1cf',{textAlign:'center',weight:700,letterSpacing:3}),text('Música · Ofrendas · Sabores de nuestra tierra',360,715,810,50,25,'#fff1cf',{fontFamily:'Georgia',textAlign:'center'}),text('TU SEDE  /  ENTRADA LIBRE',440,790,650,35,18,'#fff1cf',{textAlign:'center',letterSpacing:2}));
 add('tradicion-collage','Tradición · Entre flores y recuerdos','Eventos','Collage festivo','#51246d',fiesta);
 add('proyecto-scrapbook','Proyecto · Ideas que conectan','Educación','Scrapbook de mezclilla','#e9dfc9',[
  image('Papel rasgado y mezclilla','denim-collage',0,0,1500,1000),
  text('HECHO EN EQUIPO. HECHO CON IDEAS.',210,165,1080,35,18,'#f4e9d5',{textAlign:'center',letterSpacing:3}),
  text('Grandes',250,250,1020,180,157,'#fff9e8',{...script,textAlign:'center',rotation:-4}),
  text('IDEAS',230,445,1040,250,230,'#fff9e8',{...condensed,weight:900,textAlign:'center',letterSpacing:10}),
  text('empiezan juntos.',340,720,840,100,70,'#f3c0d9',{...script,textAlign:'center'}),
  star(1140,300,105,'#efadd1',{rotation:15}),star(220,645,72,'#efadd1',{rotation:-12}),
  rect('Cinta rosa · acento',250,425,235,16,'#f5acd5',{rotation:-8}),
  text('TU EQUIPO / TU PROYECTO / TU FECHA',300,835,900,35,18,'#fff9e8',{textAlign:'center',letterSpacing:3})
 ]);
 add('bienestar-editorial','Bienestar · Cultiva tu calma','Bienestar','Botánico fotográfico','#e8e7d7',[
  rect('Campo editorial verde',0,0,1500,1000,'#e6e6d6',{gradient:'#c4d2b9',gradientOptions:{angle:120,startOpacity:1,endOpacity:1}}),
  text('RITUALES PARA VIVIR MEJOR',80,75,1060,35,19,'#294a38',{letterSpacing:4}),
  text('Cultiva',75,220,950,170,143,'#294a38',{fontFamily:'Georgia',italic:true}),
  text('tu calma.',80,400,1000,180,160,'#294a38',{fontFamily:'Georgia',italic:true}),
  text('Una pausa pequeña.\nUna forma distinta de florecer.',85,650,890,105,35,'#496149',{fontFamily:'Georgia',lineHeight:1.35}),
  image('Eucalipto y helecho · recorte editable','botanical-cutout',950,-50,660,990,{rotation:-9}),
  rect('Línea editorial',85,845,600,2,'#496149'),
  text('RESPIRA · RECONECTA · RENUEVA',85,892,980,40,19,'#294a38',{letterSpacing:3}),
  text('PERSONALIZA TU SERVICIO Y CONTACTO',85,951,1000,30,15,'#496149',{letterSpacing:2})
 ]);
 return items;
}
function build(){
 serial=0;const items=collection();for(const item of items)if(!Core.validProject(item.document))throw Error('Documento inválido: '+item.id);
 const existing=JSON.parse(fs.readFileSync(path.join(gallery,'catalog.json'))).filter(i=>!i.id.startsWith('creative-'));
 const catalog=items.map(i=>({id:'creative-'+i.id,name:i.name,category:i.category,style:i.style,width:1500,height:1000,layers:i.document.layers.length,pages:1,url:'/template-gallery/creative-'+i.id+'.json',preview:'/template-gallery/creative-'+i.id+'.png'}));
 for(let i=0;i<items.length;i++)fs.writeFileSync(path.join(root,catalog[i].url),JSON.stringify(items[i].document));
 fs.writeFileSync(path.join(gallery,'catalog.json'),JSON.stringify([...catalog,...existing],null,2));
 const portable=items.map(item=>{const document=structuredClone(item.document);for(const l of document.layers)if(l.src?.startsWith('/'))l.src='data:image/png;base64,'+fs.readFileSync(path.join(root,l.src)).toString('base64');return {...item,document};});
 const pack={format:'tecmi-content-pack',schemaVersion:1,id:'creative-editorial',name:'Tecmilenio · Collage, fotografía y creatividad',version:'1.0.0',items:portable};validate(pack);fs.writeFileSync(path.join(root,'packs/creative-editorial.json'),JSON.stringify(pack));return {pack,catalog};
}
if(require.main===module){const {pack}=build();console.log(pack.items.length+' plantillas con textos y recursos editables · '+(Buffer.byteLength(JSON.stringify(pack))/1048576).toFixed(1)+' MB');}
module.exports={build};
