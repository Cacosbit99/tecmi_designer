'use strict';
const fs=require('node:fs'),path=require('node:path'),Core=require('../dist/core.js');
const output=path.join(__dirname,'../examples/visuales');
function build(n,assets){
  const names=['Admisiones','Ciencia viva','Club de lectura','Estudio creativo','Idiomas','Becas','Explora STEM','Escritura creativa','Diseño y color','Aprende en línea'];
  const d={version:1,name:`VISUAL ${String(n).padStart(2,'0')} · ${names[n-1]}`,width:1080,height:1350,background:'#fff7eb',layers:[],flow:[]};
  let serial=0;
  const add=(type,name,x,y,w,h,extra)=>d.layers.push({id:`visual-${n}-${++serial}`,type,name,x,y,w,h,opacity:1,visible:true,locked:false,...extra});
  const box=(x,y,w,h,color,radius=0)=>add('rect','Tarjeta de color',x,y,w,h,{color,radius});
  const text=(value,x,y,w,h,size=48,color='#172c39',weight=700)=>add('text',value.replace(/\n/g,' '),x,y,w,h,{text:value,fontSize:size,color,weight,textAlign:'left'});
  const pic=(key,x,y,w,h,fit='cover',rotation=0)=>add('image',`${key} · Recurso independiente`,x,y,w,h,{src:assets[key],fit,rotation});
  const cta=(value,x,y,w,color='#172c39',ink='#ffffff')=>{box(x,y,w,72,color,22);text(value,x+24,y+16,w-48,42,28,ink);};
  const kicker=(value,color='#172c39')=>text(value,64,60,740,45,25,color,600);
  if(n===1){
    pic('campus',0,0,1080,1350);kicker('ADMISIONES · TU SIGUIENTE ETAPA');
    text('Aquí empieza\ntu futuro.',64,150,920,260,108);
    box(40,1120,1000,190,'#fff7eb',28);
    text('Conoce. Conecta. Crece.',70,1142,840,55,40);
    cta('Explora la oferta educativa',70,1210,670);
  }else if(n===2){
    d.background='#102f3f';pic('laboratorio',450,0,630,1350);
    kicker('CIENCIA VIVA','#93ead7');
    text('Haz\nbuenas\npreguntas.',60,220,480,400,81,'#ffffff');
    text('Observa.\nExperimenta.\nDescubre.',64,720,350,190,38,'#c6e9e5',400);
    cta('Explora el laboratorio',60,1110,475,'#a9ecd5','#102f3f');
  }else if(n===3){
    pic('lectura',0,0,1080,1350);kicker('CLUB DE LECTURA');
    text('Mil mundos.\nUn libro.',64,140,940,240,104,'#713f3b');
    box(40,1140,1000,170,'#713f3b',24);
    text('Tu próxima aventura empieza leyendo.',70,1160,930,50,36,'#ffffff');
    text('Descubre el club de lectura →',70,1234,880,45,30,'#fce2b6');
  }else if(n===4){
    d.background='#e6ddf8';pic('arte',0,390,1080,960);
    kicker('TALLER DE ARTE');
    text('Ideas que\npiden color.',64,130,930,240,103,'#442d69');
    pic('cohete',740,315,290,340,'contain',12);
    box(40,1140,670,170,'#fff7eb',24);
    text('Explora tu propia mirada.',64,1165,620,45,35,'#442d69');
    text('Conoce el taller →',64,1235,600,45,29,'#442d69');
  }else if(n===5){
    d.background='#dcd2fa';kicker('IDIOMAS · NUEVAS CONVERSACIONES','#443361');
    text('Tu voz.\nSin fronteras.',64,140,950,240,98,'#443361');
    pic('globo',110,420,890,730,'contain');
    cta('Encuentra tu próximo idioma',64,1190,850,'#443361');
  }else if(n===6){
    d.background='#572f61';kicker('OPORTUNIDADES PARA SEGUIR','#f5deab');
    text('Tu talento\nmerece crecer.',64,145,960,230,94,'#fff5e4');
    box(125,452,830,620,'#fff5e4',10);
    pic('campus',150,465,780,510,'cover',-3);
    text('Personas, ideas y nuevos caminos.',165,1000,760,50,32,'#572f61');
    pic('cohete',750,850,260,290,'contain',15);
    cta('Consulta opciones de beca',64,1190,820,'#f5deab','#572f61');
  }else if(n===7){
    d.background='#e9f8ef';pic('laboratorio',0,0,1080,780);
    box(40,40,580,70,'#e9f8ef',20);text('CIENCIA + TECNOLOGÍA',64,57,530,40,27);
    box(0,780,1080,570,'#e9f8ef');
    text('La curiosidad\nse practica.',64,820,940,220,94);
    text('Aprende haciendo. Explora STEM.',64,1070,920,60,36,'#30685a',400);
    cta('Descubre los talleres',64,1190,720,'#30685a');
    pic('cohete',780,610,270,310,'contain');
  }else if(n===8){
    d.background='#ffe8cf';kicker('ESCRITURA CREATIVA','#863e45');
    text('Dale vida a\ntu historia.',64,145,950,240,101,'#863e45');
    pic('lectura',80,430,650,720,'cover',-4);
    box(675,590,365,390,'#863e45',28);
    text('Imagina.\nEscribe.\nComparte.',705,650,320,260,45,'#fff3df');
    cta('Conoce el taller de escritura',64,1200,880,'#863e45');
  }else if(n===9){
    d.background='#f5e65e';pic('arte',400,0,680,1350);
    box(0,0,440,1350,'#f5e65e');kicker('DISEÑO Y COLOR');
    text('Crea\nalgo\ntuyo.',48,220,450,420,112,'#25395b');
    text('Composición,\ntexturas e ideas\npara explorar.',48,740,375,190,34,'#25395b',400);
    box(40,1110,1000,170,'#25395b',24);
    text('Tu creatividad tiene espacio aquí.',64,1135,940,50,38,'#ffffff');
    text('Descubre el taller de diseño →',64,1210,920,42,29,'#f5e65e');
  }else{
    d.background='#173b46';kicker('APRENDIZAJE EN LÍNEA','#b7f0df');
    text('Aprende.\nA tu ritmo.',64,145,950,240,108,'#fff7eb');
    pic('globo',25,405,820,730,'contain',-8);
    pic('cohete',750,450,290,370,'contain',12);
    text('Nuevas ideas, estés donde estés.',64,1100,960,60,40,'#fff7eb',400);
    cta('Explora los cursos en línea',64,1200,870,'#b7f0df','#173b46');
  }
  box(898,20,162,94,'#ffffff',16);
  add('image','Logo de Tecmilenio',903,23,152,86,{src:'/assets/tecmi-designer-icon.png',fit:'contain'});
  if(!Core.validProject(d))throw Error('Documento inválido: '+d.name);
  return d;
}
async function main(){
  const base='http://127.0.0.1:8765/api',session=await(await fetch(base+'/session')).json();
  const request=async(route,body,method='POST')=>{const r=await fetch(base+route,{method,headers:{'Content-Type':'application/json','X-UNES-Token':session.token},body:JSON.stringify(body)});const j=await r.json();if(!r.ok)throw Error(JSON.stringify(j));return j;};
  const folderName='Publicidad educativa · Fotos y stickers';
  const folders=(await(await fetch(base+'/folders')).json()).items;
  const folder=folders.find(x=>x.name===folderName)||await request('/folders',{name:folderName});
  const assets={};
  for(const name of ['campus','laboratorio','lectura','arte','globo','cohete']){
    const data=fs.readFileSync(path.join(output,'assets',name+'.png'));
    const a=await request('/assets',{name:`${name} · Recurso generado con IA`,data:'data:image/png;base64,'+data.toString('base64')});
    await request('/assets/'+a.id,{folder:folder.id},'PATCH');assets[name]=a.url;
  }
  const projects=(await(await fetch(base+'/projects')).json()).items;
  const templates=(await(await fetch(base+'/templates')).json()).items;
  for(let n=1;n<=10;n++){
    const document=build(n,assets);
    fs.writeFileSync(path.join(output,String(n).padStart(2,'0')+'.json'),JSON.stringify(document,null,2)+'\n');
    const project=projects.find(x=>x.name===document.name)||await request('/projects',{document});
    const template=templates.find(x=>x.name===document.name)||await request('/templates',{document});
    console.log(JSON.stringify({name:document.name,layers:document.layers.length,project:project.id,template:template.id}));
  }
}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1;});
module.exports={build};
