'use strict';
const F=require('../dist/flyers.js');
const Core=require('../dist/core.js');
const fs=require('node:fs');
const path=require('node:path');
const campaigns=[
  ['Inscripciones','academy','TU FUTURO EMPIEZA HOY','Da el siguiente\npaso.','Explora nuevas áreas de conocimiento y encuentra tu camino.','Conoce la oferta educativa','#111d48','#b9ef79','#ffffff','graduation'],
  ['Club de lectura','editorial','LEER ES DESCUBRIR','Un libro.\nMil mundos.','Comparte historias, descubre autores y conversa con otras miradas.','Únete al club de lectura','#fff3df','#b64930','#492e28','books'],
  ['Robótica','event','APRENDE HACIENDO','Construye\nlo que imaginas.','Explora circuitos, programación y soluciones que cobran movimiento.','Descubre el taller de robótica','#172637','#67e5dd','#ffffff','robot'],
  ['Idiomas','sale','ABRE NUEVAS CONVERSACIONES','Conecta con\nel mundo.','Practica, escucha y exprésate en un nuevo idioma.','Explora los cursos de idiomas','#f5eadc','#4763c6','#1c3255','languages'],
  ['Matemáticas','academy','DA SENTIDO A LOS NÚMEROS','Resuelve.\nComprende.','Descubre patrones y desarrolla estrategias para pensar con claridad.','Conoce el apoyo académico','#172e5b','#ffc760','#ffffff','math'],
  ['Ciencias','event','PREGUNTAR ES EL PRIMER PASO','La curiosidad\nnos mueve.','Observa, experimenta y descubre cómo funciona el mundo que te rodea.','Explora el laboratorio de ciencias','#213c35','#bfea7b','#ffffff','science'],
  ['Arte y creatividad','sale','EXPRESA TU PROPIA MIRADA','Dale forma\na tus ideas.','Explora el dibujo, el color y la composición en un espacio creativo.','Descubre el taller de arte','#fff1e6','#c74e77','#542b4b','art'],
  ['Becas','editorial','INFORMACIÓN PARA TU CAMINO','Tu talento\nmerece crecer.','Conoce las opciones de apoyo y revisa los requisitos de cada convocatoria.','Consulta las opciones de beca','#eef1ff','#5b4ab0','#302955','scholarship'],
  ['Educación ambiental','editorial','APRENDER TAMBIÉN ES CUIDAR','Pequeñas acciones.\nGrandes cambios.','Conecta con la naturaleza y participa en proyectos de cuidado ambiental.','Súmate al aprendizaje sostenible','#f1f4df','#327452','#254839','ecology'],
  ['Aprendizaje en línea','academy','EL CONOCIMIENTO TE ACOMPAÑA','Aprende donde\nestés.','Organiza tu aprendizaje y conecta con recursos para seguir avanzando.','Explora los cursos en línea','#16283f','#8ac9ff','#ffffff','online']
];
function build(row,index){
  const [topic,layout,kicker,title,subtitle,cta,background,accent,ink,kind]=row;
  const doc=F.compile({name:`EDU ${String(index+1).padStart(2,'0')} · ${topic}`,layout,kicker,title,subtitle,cta,background,accent,ink,footer:'Ejemplo educativo · Personaliza institución, fecha y contacto'});
  doc.layers=doc.layers.filter(l=>!['Marco visual','Composición circular','Detalle de composición','Detalle gráfico'].includes(l.name));
  // An illustration is made of ordinary editor shapes, never flattened into a bitmap.
  let serial=0;const layers=[],paper='#fffaf0',dark='#24364c';
  function add(type,name,x,y,w,h,more={}){const l={id:`edu-${index}-${++serial}`,type,name,x:x+80,y:y+545,w,h,color:accent,opacity:1,visible:true,locked:false,...more};layers.push(l);return l;}
  const r=(name,x,y,w,h,c,rotation=0,radius=12)=>add('rect',name,x,y,w,h,{color:c,rotation,radius});
  const c=(name,x,y,w,h,color)=>add('circle',name,x,y,w,h,{color});
  const t=(name,text,x,y,w,h,size,color=dark)=>add('text',name,x,y,w,h,{text,fontSize:size,color,weight:800,textAlign:'center'});
  r('Tarjeta de ilustración',0,0,920,430,layout==='editorial'||layout==='sale'?'#e5e7da':'#ffffff',0,36);
  const line=(name,x,y,w,angle,color=dark)=>r(name,x,y,w,7,color,angle,3);
  const book=(x,y,color,angle=0)=>{r('Cubierta del libro',x,y,290,66,color,angle);r('Páginas del libro',x+15,y+12,260,39,paper,angle,5);line('Línea de páginas',x+35,y+30,220,angle,'#c4c6bf');};
  const pencil=(x,y,angle=0)=>{r('Cuerpo de lápiz',x,y,35,220,'#efbc51',angle,4);r('Banda del lápiz',x,y+16,35,28,'#b7c9cb',angle,2);r('Borrador',x,y-22,35,40,'#ed96a0',angle,8);add('rect','Punta de lápiz',x+5,y+211,25,25,{color:dark,rotation:45,radius:2});};
  if(kind==='graduation'||kind==='scholarship'){
    book(155,285,'#596ca3');book(170,213,accent);
    r('Base del birrete',300,135,240,90,dark,0,25);
    r('Birrete',255,40,290,150,dark,18,6);
    line('Borla horizontal',460,132,170,0,'#e3b94e');line('Borla vertical',565,198,130,90,'#e3b94e');c('Extremo de borla',607,257,35,48,'#e3b94e');
    if(kind==='scholarship'){r('Diploma',590,95,180,240,paper,-8);t('Reconocimiento','★',625,145,110,110,84,accent);r('Cinta diploma',650,265,32,95,accent,-8);}
    else t('Camino de aprendizaje','A B C',610,130,220,85,48,accent);
  }else if(kind==='books'){
    book(150,300,accent);book(170,223,'#d9a14b');book(140,146,'#376f78');
    r('Página izquierda',510,70,135,260,paper,-7);r('Página derecha',650,70,135,260,paper,7);
    for(let i=0;i<5;i++){line('Texto página izquierda',530,122+i*31,90,0,'#a0aba9');line('Texto página derecha',670,122+i*31,90,0,'#a0aba9');}
    t('Lectura','Aa',520,18,255,70,48,accent);
  }else if(kind==='robot'){
    r('Cabeza del robot',320,75,270,160,dark,0,32);c('Ojo izquierdo',365,123,45,45,accent);c('Ojo derecho',498,123,45,45,accent);
    r('Antena',446,30,18,55,dark);c('Sensor',430,12,50,40,accent);r('Boca',405,190,100,12,paper);
    r('Cuerpo robot',335,251,240,125,accent,0,20);r('Panel de control',395,278,120,68,dark);
    for(const x of [281,596])r('Brazo articulado',x,258,34,90,dark,x===281?20:-20);
    t('Código abierto','{ }',95,130,175,130,90,'#486d8b');t('Programación','01',660,150,170,100,66,'#486d8b');
  }else if(kind==='languages'){
    r('Tarjeta Hola',110,65,310,135,'#e5ba59',-6,25);t('Saludo español','¡Hola!',135,95,260,85,55);
    r('Tarjeta Hello',460,120,340,140,accent,5,25);t('Saludo inglés','Hello!',490,150,280,90,55,paper);
    r('Tarjeta Bonjour',210,270,480,110,'#fffaf0',0,22);t('Saludo francés','Bonjour',245,280,410,85,52,accent);
  }else if(kind==='math'){
    r('Marco de pizarra',115,40,530,340,'#bb8f58',0,18);r('Pizarra',134,60,492,300,'#254e49',0,6);
    t('Fórmula','a² + b² = c²',170,100,420,100,48,paper);t('Símbolos matemáticos','π    √    ∑',190,220,385,100,58,'#c8ead4');
    pencil(735,100,-12);
  }else if(kind==='science'){
    c('Átomo órbita horizontal',125,160,370,65,'#bcd5d0');c('Centro vacío',145,174,330,38,'#ffffff');
    r('Órbita diagonal uno',150,190,320,8,'#4e9284',45);r('Órbita diagonal dos',150,190,320,8,'#4e9284',-45);
    c('Núcleo',275,170,62,62,accent);c('Electrón uno',150,70,28,28,'#396e83');c('Electrón dos',440,300,28,28,'#396e83');
    r('Cuello del matraz',650,78,65,185,'#8dcbd5',0,5);c('Cuerpo del matraz',575,190,215,175,'#8dcbd5');
    c('Líquido del matraz',600,250,166,95,'#3f8d82');r('Borde matraz',635,68,95,22,dark);
    c('Burbuja uno',657,280,18,18,paper);c('Burbuja dos',709,301,12,12,paper);
  }else if(kind==='art'){
    c('Paleta',170,65,400,290,'#d8b88c');c('Agarre paleta',445,245,62,65,paper);
    ['#cc5378','#e7b840','#5daaa1','#5677c4'].forEach((color,i)=>c('Pintura '+(i+1),215+i*70,105+(i%2)*64,54,54,color));
    r('Mango pincel',660,160,32,200,'#a5714b',18);r('Virola pincel',640,116,42,70,'#b3c8c8',18);c('Punta pincel',630,42,57,95,accent);
    pencil(755,135,10);
  }else if(kind==='ecology'){
    r('Maceta',340,275,240,105,'#bf7d52',0,20);r('Tallo',450,74,18,225,'#327452',0,4);
    c('Hoja izquierda',295,105,165,80,'#6b9d57');c('Hoja derecha',470,65,165,90,'#99b65c');
    c('Hoja nueva',470,185,125,65,'#467e55');c('Sol',695,52,92,92,'#e6bf59');
    book(70,320,'#678c9b');t('Cuidar y aprender','+',145,120,90,100,70,'#327452');
  }else{
    r('Pantalla portátil',200,45,520,290,dark,0,20);r('Área de aprendizaje',220,65,480,246,'#d8ebee',0,8);
    r('Cuaderno digital',255,110,205,150,paper);t('Lección digital','Aa',270,145,175,90,58,'#335d77');
    for(let i=0;i<4;i++)r('Contenido de curso',495,117+i*38,165-i*15,10,'#6596b0');
    r('Base portátil',145,335,630,40,'#aebdc8',0,16);r('Panel táctil',395,335,140,15,dark,0,4);
  }
  const insert=doc.layers.findIndex(l=>l.name==='Botón de llamada a la acción');
  doc.layers.splice(insert,0,...layers);
  const kickerLayer=doc.layers.find(l=>l.name==='Etiqueta');kickerLayer.w=740;kickerLayer.fontSize=Math.min(kickerLayer.fontSize,23);
  // The academy ornament stays behind the transparent institutional logo.
  doc.layers.push({id:`edu-logo-${index}`,type:'image',name:'Logo de Tecmilenio',src:'/assets/tecmi-designer-icon.png',x:855,y:32,w:170,h:96,opacity:1,visible:true,locked:false,fit:'contain'});
  if(!Core.validProject(doc))throw new Error('Documento inválido: '+topic);
  return doc;
}
async function save(){
  const base='http://127.0.0.1:8765/api';
  const session=await(await fetch(base+'/session')).json();
  async function request(route,document){const response=await fetch(base+route,{method:'POST',headers:{'Content-Type':'application/json','X-UNES-Token':session.token},body:JSON.stringify({document})});const result=await response.json();if(!response.ok)throw new Error(result.message);return result;}
  const projects=(await(await fetch(base+'/projects')).json()).items;
  const templates=(await(await fetch(base+'/templates')).json()).items;
  const output=path.join(__dirname,'../examples/educacion');fs.mkdirSync(output,{recursive:true});
  for(const [index,row] of campaigns.entries()){
    const doc=build(row,index);fs.writeFileSync(path.join(output,String(index+1).padStart(2,'0')+'.json'),JSON.stringify(doc,null,2)+'\n');
    const project=projects.find(p=>p.name===doc.name)||await request('/projects',doc);
    const template=templates.find(p=>p.name===doc.name)||await request('/templates',doc);
    console.log(JSON.stringify({name:doc.name,layers:doc.layers.length,project:project.id,template:template.id}));
  }
}
if(require.main===module)save().catch(error=>{console.error(error.message);process.exitCode=1;});
module.exports={build,campaigns};
