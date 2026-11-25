const programs=[
 ['contaduria','Contaduría Pública','CONTADURÍA','PÚBLICA','Los números\ntambién cuentan\nuna historia.','#78dfbb',['Analiza información\nfinanciera','Diseña estrategias\ncon datos','Impulsa mejores\ndecisiones']],
 ['derecho','Derecho','ESTUDIA','DERECHO','Tu voz puede\ndefender lo\nque importa.','#d9bb78',['Interpreta\nlas leyes','Construye\nargumentos','Promueve\nla justicia']],
 ['psicologia','Psicología','ESTUDIA','PSICOLOGÍA','Escuchar es\nel inicio de\nun gran cambio.','#c9b3ef',['Comprende\nla conducta','Desarrolla\nla escucha','Investiga el\nbienestar humano']],
 ['administracion','Administración','ESTUDIA','ADMINISTRACIÓN','Las grandes\nideas necesitan\ngrandes líderes.','#f0bc78',['Lidera\nequipos','Planea\nestrategias','Transforma\norganizaciones']],
 ['sistemas','Sistemas','INGENIERÍA EN','SISTEMAS','El futuro\ntambién se\nconstruye contigo.','#7ed8ed',['Desarrolla\nsoftware','Conecta\ntecnologías','Crea soluciones\ndigitales']]
];
function build(){return programs.map(([id,title,line1,line2,hook,accent,benefits])=>{
 const d={version:1,name:'Carreras · '+title,width:1080,height:1440,background:'#062c3c',layers:[],flow:[]};
 const add=(type,name,x,y,w,h,extra={})=>d.layers.push({id:'career-'+d.layers.length,type,name,x,y,w,h,visible:true,locked:false,opacity:1,...extra});
 const rect=(name,x,y,w,h,color,extra={})=>add('rect',name,x,y,w,h,{color,...extra});
 const text=(value,x,y,w,h,size,color,heavy=false)=>add('text',value,x,y,w,h,{text:value,fontSize:size,fontFamily:heavy?'Arial Black':'Arial',weight:heavy?900:400,color});
 add('image','Fotografía · '+title,0,0,1080,1350,{src:'/template-gallery/assets/carrera-'+id+'.png',fit:'cover'});
 rect('Respaldo de titular',35,120,465,300,'#fffdf7',{opacity:.86,radius:20});
 text(hook,64,143,420,240,43,'#07303b',true);rect('Acento dorado',64,402,235,5,'#d9bb78');
 rect('Placa institucional',700,30,345,116,'#fffdf7',{opacity:.92,radius:16});
 text('TECMILENIO',733,38,295,75,44,'#064d38',true);
 rect('Base editorial',0,760,1080,680,'#062c3c');
 add('circle','Curva de color',650,1060,700,650,{color:accent,opacity:.22});
 text('CONSTRUYE TU FUTURO',65,778,940,42,27,'#ffffff');
 text(line1,58,827,970,122,id==='sistemas'?87:100,accent,true);
 text(line2,58,943,970,124,id==='administracion'?76:id==='psicologia'?96:108,'#ffffff',true);
 benefits.forEach((b,i)=>{const x=65+i*325;add('circle','Sello '+(i+1),x,1084,52,52,{color:'#d9bb78'});text(String(i+1).padStart(2,'0'),x+9,1094,42,30,23,'#062c3c',true);text(b,x+65,1082,247,78,25,'#ffffff');});
 rect('Tarjeta de admisiones',55,1190,970,143,'#fff4dc',{radius:30});
 text('DA EL SIGUIENTE PASO',83,1210,525,43,30,'#062c3c',true);text('Personaliza aquí tu promoción',83,1260,525,42,25,'#25424c');
 rect('Separador',633,1212,2,96,'#b89d61');text('BECAS',665,1212,310,48,40,'#062c3c',true);text('Consulta disponibilidad',665,1267,310,35,23,'#25424c');
 rect('Contacto',140,1350,800,70,'#fffdf7',{radius:35});text('SOLICITA INFORMACIÓN · TU WHATSAPP',176,1370,735,38,27,'#062c3c',true);
 return [id,d];
});}
module.exports={build};
