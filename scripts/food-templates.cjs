const fs=require('fs');
const root=__dirname+'/../dist/template-gallery';
function build(){
 const docs=[];const layer=(d,type,name,x,y,w,h,extra)=>d.layers.push({id:'food-'+d.layers.length,type,name,x,y,w,h,visible:true,locked:false,opacity:1,...extra});
 const txt=(d,text,x,y,w,h,size,color)=>layer(d,'text',text,x,y,w,h,{text,fontSize:size,fontFamily:'Arial Black',weight:900,color});
 const box=(d,name,x,y,w,h,color,radius=0)=>layer(d,'rect',name,x,y,w,h,{color,radius});
 const pic=(d,id,x,y,w,h)=>layer(d,'image','Foto IA · '+id,x,y,w,h,{src:'/template-gallery/assets/comida-'+id+'.png',fit:'contain',shadow:{enabled:true,color:'#000000',opacity:.23,blur:28,x:0,y:18}});
 const burger=JSON.parse(fs.readFileSync(__dirname+'/../examples/hamburguesa/publicidad-editable.json'));burger.layers.find(l=>l.type==='image').src='/template-gallery/assets/comida-hamburguesa.png';docs.push(['hamburguesa',burger]);
 for(const [id,name,w,h,bg] of [['pizza','Pizza · Para compartir',1080,1080,'#a52321'],['tacos','Tacos · Sabor que reúne',1080,1350,'#ffc444'],['ensalada','Ensalada · Fresco se siente',1080,1080,'#e8efdf'],['sushi','Sushi · Pequeños grandes bocados',1080,1350,'#f6eee4']]){
 const d={version:1,name,width:w,height:h,background:bg,layers:[],flow:[]};
 if(id==='pizza'){txt(d,'PARA COMPARTIR.',65,70,970,120,76,'#fff1d5');txt(d,'Y repetir.',70,190,850,90,54,'#ffcf78');pic(d,id,95,280,890,620);box(d,'Banda inferior',0,920,1080,160,'#fff1d5');txt(d,'PIDE TU FAVORITA  →',65,950,950,70,46,'#962620');}
 if(id==='tacos'){txt(d,'HOY TOCAN',65,85,950,100,75,'#242116');txt(d,'TACOS.',60,190,970,190,158,'#216342');box(d,'Marco verde',40,449,1000,610,'#216342',40);pic(d,id,65,420,950,660);txt(d,'SABOR QUE REÚNE.',68,1110,950,80,55,'#242116');txt(d,'Haz tu pedido  →',70,1208,850,60,36,'#216342');}
 if(id==='ensalada'){txt(d,'FRESCO',65,80,960,140,105,'#194b35');txt(d,'SE SIENTE.',65,205,940,120,87,'#194b35');layer(d,'circle','Acento coral',675,300,350,350,{color:'#e99466'});pic(d,id,120,335,850,590);box(d,'Tarjeta pedido',65,918,950,88,'#194b35',25);txt(d,'ELIGE TU BOWL  →',100,936,890,60,42,'#fff4da');}
 if(id==='sushi'){box(d,'Línea roja',68,75,80,10,'#c64234');txt(d,'SUSHI',65,150,950,170,140,'#242725');txt(d,'PEQUEÑOS GRANDES\nBOCADOS.',72,335,930,150,48,'#b53a2e');layer(d,'circle','Círculo rojo',155,555,770,490,{color:'#c64234'});pic(d,id,65,490,950,640);box(d,'Botón pedido',70,1160,940,93,'#242725',18);txt(d,'HAZ TU PEDIDO  →',104,1180,870,65,43,'#fff3e1');}
 txt(d,'TU MARCA · TU CONTACTO',70,h-48,950,35,21,id==='pizza'?'#962620':'#344638');docs.push([id,d]);
 }
 return docs;
}
module.exports={build};
