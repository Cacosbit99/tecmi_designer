'use strict';
const fs=require('node:fs'),path=require('node:path');
const {validate}=require('../server/content-packs.cjs');
let n=0;
const layer=(type,name,x,y,w,h,extra={})=>({id:'native-'+(++n),type,name,x,y,w,h,opacity:1,visible:true,locked:false,...extra});
const rect=(x,y,w,h,color,radius=0,extra={})=>layer('rect','Forma',x,y,w,h,{color,radius,...extra});
const circle=(x,y,w,color,extra={})=>layer('circle','Detalle',x,y,w,w,{color,...extra});
const text=(name,value,x,y,w,h,size,color,extra={})=>layer('text',name,x,y,w,h,{text:value,fontSize:size,weight:800,fontFamily:'Inter',color,...extra});
function document(name,layers,width=240,height=240,background='#ffffff'){return {version:1,name,width,height,background,layers,flow:[]};}
function icons(){const ink='#163b42',mint='#9de0bd',gold='#f0b66a',blue='#4876eb',paper='#fff2d7',items=[];
 const add=(category,id,name,layers)=>items.push({id,name,category,type:'element',document:document(name,layers)});
 add('Gastronomía','hamburguesa','Hamburguesa',[rect(40,70,160,50,gold,25),rect(35,125,170,18,mint,9),rect(40,147,160,24,ink,10),rect(40,177,160,27,gold,13),circle(85,85,6,paper),circle(130,82,6,paper)]);
 add('Gastronomía','pizza','Pizza',[circle(35,35,170,gold),circle(48,48,144,paper),...[[80,75],[135,95],[95,140],[145,145]].map(([x,y])=>circle(x,y,23,'#db6751'))]);
 add('Gastronomía','cafe','Café',[circle(145,100,70,ink),circle(160,115,40,'#ffffff'),rect(45,85,115,105,mint,18),rect(30,195,165,9,ink,4),rect(65,35,7,35,gold,3),rect(105,25,7,45,gold,3)]);
 add('Gastronomía','cubiertos','Cubiertos',[rect(60,85,14,125,ink,7),...[[40,40],[62,40],[84,40]].map(([x,y])=>rect(x,y,10,60,gold,5)),rect(40,90,54,12,gold,5),circle(140,35,55,mint),rect(160,80,14,130,ink,7)]);
 add('Gastronomía','chef','Chef',[circle(45,50,70,mint),circle(85,30,80,mint),circle(130,50,70,mint),rect(65,92,115,95,mint,15),rect(65,173,115,24,ink,6)]);
 add('Gastronomía','reparto','Delivery',[rect(35,65,110,105,mint,12),rect(145,100,58,70,gold,12),rect(155,110,35,30,paper,4),circle(55,160,40,ink),circle(150,160,40,ink),rect(48,90,65,9,ink,3)]);
 add('Marketing y redes','megafono','Megáfono',[rect(45,90,90,55,blue,10),rect(120,60,55,110,mint,10,{rotation:-15}),rect(70,140,22,60,ink,8,{rotation:-15}),rect(188,65,30,7,gold,3,{rotation:-20}),rect(190,115,30,7,gold,3)]);
 add('Marketing y redes','movil','Móvil',[rect(65,25,110,190,ink,20),rect(75,45,90,140,paper,10),rect(102,195,35,7,mint,3),circle(95,85,50,blue)]);
 add('Marketing y redes','conversacion','Conversación',[rect(30,45,175,125,blue,25),rect(55,140,40,45,blue,8,{rotation:30}),rect(60,80,110,10,paper,5),rect(60,110,80,10,paper,5)]);
 add('Marketing y redes','oferta','Oferta',[rect(55,50,130,140,gold,20,{rotation:20}),circle(75,55,20,paper),text('Descuento','%',75,95,100,80,64,ink)]);
 add('Marketing y redes','estadistica','Estadísticas',[rect(35,170,40,35,mint,6),rect(95,115,40,90,blue,6),rect(155,55,40,150,ink,6),rect(25,211,180,7,gold,3)]);
 add('Marketing y redes','favorito','Favorito',[text('Corazón','♥',35,35,180,190,170,'#e77482',{textAlign:'center'})]);
 add('Educación','libro','Libro abierto',[rect(30,55,85,140,mint,10,{rotation:-5}),rect(125,55,85,140,blue,10,{rotation:5}),rect(117,55,6,150,ink,3),rect(43,83,54,7,paper,3),rect(145,83,45,7,paper,3)]);
 add('Educación','birrete','Birrete',[rect(65,85,110,95,blue,12),rect(57,35,127,127,ink,10,{rotation:45}),rect(197,103,6,95,gold,3),circle(190,190,20,gold)]);
 add('Educación','ciencia','Ciencia',[circle(50,90,140,mint),rect(95,35,50,95,mint,8),rect(85,30,70,15,ink,6),rect(68,155,104,12,blue,6),circle(100,115,15,paper),circle(140,140,10,paper)]);
 add('Educación','idea','Idea',[circle(55,30,130,gold),rect(95,140,50,45,ink,8),rect(100,192,40,10,mint,5),rect(20,83,23,7,ink,3),rect(197,83,23,7,ink,3)]);
 add('Educación','diploma','Diploma',[rect(30,50,180,130,paper,12),rect(50,78,140,9,ink,4),rect(70,105,100,7,blue,3),circle(137,130,55,gold),rect(145,170,17,45,blue,3,{rotation:15}),rect(170,170,17,45,blue,3,{rotation:-15})]);
 add('Educación','lapiz','Lápiz',[rect(92,25,55,175,gold,10,{rotation:35}),rect(54,168,55,35,ink,8,{rotation:35}),rect(149,20,55,35,'#e77482',8,{rotation:35})]);return items;
}
function restaurant(){
 const cream='#fff4da',green='#092e27',copper='#dcab70',hero='data:image/png;base64,'+fs.readFileSync(path.join(__dirname,'../dist/restaurant/brasa-hero.png')).toString('base64');
 const move=depth=>({preset:'parallax',duration:4.5,delay:0,depth});
 const layers=[rect(0,0,1080,1350,green),circle(400,430,790,'#1e5442',{animation:move(.15)}),circle(590,590,540,'#376350',{opacity:.28,animation:move(.25)}),
 text('Marca restaurante','BRASA & OLIVO',78,66,730,65,38,cream,{letterSpacing:5}),text('Concepto','COCINA AL FUEGO · HECHA PARA COMPARTIR',80,139,910,45,18,copper,{weight:600,letterSpacing:3}),
 rect(80,210,82,4,copper,2),text('Titular editorial','EL SABOR',75,245,930,135,120,cream,{weight:900,letterSpacing:0}),text('Titular acento','SE VIVE.',75,372,930,140,120,copper,{weight:900,letterSpacing:0}),
 text('Descripción','Ingredientes honestos. Fuego lento.\nMomentos que se quedan.',82,537,760,100,27,cream,{weight:400,lineHeight:1.5}),
 layer('image','Plato a la brasa · fotografía IA',100,585,940,750,{src:hero,originalSrc:hero,fit:'contain',animation:move(.65)}),
 circle(815,563,142,copper,{animation:move(.95)}),text('Sello','HECHO\nAL FUEGO',834,599,105,75,23,green,{textAlign:'center',animation:move(.95)}),
 rect(80,1165,920,100,cream,50),text('Llamada a la acción','RESERVA TU MESA   ↗',120,1194,840,58,29,green,{textAlign:'center',weight:800}),
 text('Pie','SABORES QUE INVITAN A VOLVER',80,1293,920,35,17,copper,{textAlign:'center',letterSpacing:4})];
 return {id:'brasa-olivo',name:'Brasa & Olivo · Restaurante parallax',category:'Gastronomía',type:'template',document:{...document('Brasa & Olivo · Restaurante parallax',layers,1080,1350,green),pageMotion:{transition:'fade',duration:.6,hold:12}}};
}
function build(){const pack={format:'tecmi-content-pack',schemaVersion:1,id:'creative-starter',name:'Tecmilenio · Familias creativas',version:'1.0.0',items:[...icons(),restaurant()]};validate(pack);fs.mkdirSync(path.join(__dirname,'../dist/packs'),{recursive:true});fs.writeFileSync(path.join(__dirname,'../dist/packs/creative-starter.json'),JSON.stringify(pack));return pack;}
if(require.main===module){const pack=build();console.log(pack.items.length+' elementos y plantillas válidos.');}
module.exports={build};
