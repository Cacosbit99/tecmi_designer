'use strict';
// Original artwork. Filled paths remain native, portable vector layers.
const fs = require('node:fs');
const path = require('node:path');
const {validate} = require('../server/content-packs.cjs');
const FAMILIES = [
  ['Educación', '#4169e1', '#e8eeff'], ['Ciencia', '#8055ca', '#f0e8ff'],
  ['Comida', '#ee8a36', '#fff0da'], ['Publicidad', '#e75f7c', '#ffe8ee'],
  ['Marketing', '#159f88', '#def5ed'], ['Redes sociales', '#258fbf', '#e0f3fb'],
  ['Tecnología', '#5865bc', '#e9ecff']
];
const ink = '#263952', n = v => +v.toFixed(3);
const P = points => 'M' + points.map(p => p.map(n).join(' ')).join('L') + 'Z';
const R = (x,y,w,h,r=0) => r ? `M${x+r} ${y}H${x+w-r}Q${x+w} ${y} ${x+w} ${y+r}V${y+h-r}Q${x+w} ${y+h} ${x+w-r} ${y+h}H${x+r}Q${x} ${y+h} ${x} ${y+h-r}V${y+r}Q${x} ${y} ${x+r} ${y}Z` : `M${x} ${y}h${w}v${h}h-${w}Z`;
const C = (x,y,r) => `M${n(x+r)} ${y}a${r} ${r} 0 1 1 ${n(-2*r)} 0a${r} ${r} 0 1 1 ${n(2*r)} 0Z`;
function L(points,t=.8) {
  return points.map(p=>C(p[0],p[1],t/2)).join('') + points.slice(1).map((p,i)=>{
    const q=points[i],length=Math.hypot(p[0]-q[0],p[1]-q[1]);
    if(!length)return '';const dx=(p[1]-q[1])*t/(length*2),dy=(q[0]-p[0])*t/(length*2);
    return P([[q[0]+dx,q[1]+dy],[p[0]+dx,p[1]+dy],[p[0]-dx,p[1]-dy],[q[0]-dx,q[1]-dy]]);
  }).join('');
}
function ellipse(cx,cy,rx,ry=rx,angle=0,t=.8) {
  const a=angle*Math.PI/180;
  return L(Array.from({length:33},(_,i)=>{const b=i*Math.PI/16,x=rx*Math.cos(b),y=ry*Math.sin(b);return [cx+x*Math.cos(a)-y*Math.sin(a),cy+x*Math.sin(a)+y*Math.cos(a)]}),t);
}
const O=(x,y,w,h,t=.8)=>L([[x,y],[x+w,y],[x+w,y+h],[x,y+h],[x,y]],t);
const arc=(cx,cy,r,start,end,t=.8)=>{const segments=Math.ceil(Math.abs(end-start)/15);return L(Array.from({length:segments+1},(_,i)=>{const b=(start+(end-start)*i/segments)*Math.PI/180;return[cx+r*Math.cos(b),cy+r*Math.sin(b)]}),t)};
const star=(cx,cy,r=3,inner=r*.45)=>P(Array.from({length:10},(_,i)=>{const a=(i*36-90)*Math.PI/180;return[cx+Math.cos(a)*(i%2?inner:r),cy+Math.sin(a)*(i%2?inner:r)]}));
const play=(x=10,y=9,s=6)=>P([[x,y],[x+s,y+s/2],[x,y+s]]);
const arrow=(x1,y1,x2,y2)=>L([[x1,y1],[x2,y2]])+L([[x2-2,y2],[x2,y2],[x2,y2+2]]);

function build({write=true}={}) {
  const items=[];
  function add(category,id,name,tags,{soft=[],accent=[],detail=[]}) {
    const [,primary,tint]=FAMILIES.find(f=>f[0]===category);
    const layers=[['Fondo de apoyo',tint,soft],['Color de acento',primary,accent],['Detalles',ink,detail]]
      .filter(([, ,parts])=>parts.length).map(([label,color,parts],i)=>({id:id+'-'+i,type:'rect',name:label,x:0,y:0,w:240,h:240,color,visible:true,locked:false,opacity:1,vector:{width:24,height:24,d:parts.join('')}}));
    items.push({id,name,category,family:category+' · Studio',style:'Vector bicolor',tags:[...tags,'icono','preset','vector','editable'],palette:[primary,ink,tint],configurable:{color:true,size:true},type:'element',document:{version:1,name,width:240,height:240,background:'#ffffff',layers,flow:[]}});
  }
  const edu=(...args)=>add('Educación',...args);
  edu('libro-abierto','Libro abierto',['lectura','biblioteca','estudiar'],{soft:[R(3,5,18,15,1)],accent:[P([[3,5],[11,6],[11,19],[3,18]])],detail:[L([[12,6],[12,20]]),O(2.5,4.5,19,15),L([[5,9],[9,9.5]]),L([[15,9.5],[19,9]]),L([[5,12],[9,12.5]]),L([[15,12.5],[19,12]])]});
  edu('birrete','Birrete',['graduacion','universidad','alumno'],{soft:[R(6,11,12,8,2)],accent:[P([[2,8],[12,3],[22,8],[12,13]])],detail:[L([[2,8],[12,3],[22,8],[12,13],[2,8]]),L([[6,11],[6,17],[12,20],[18,17],[18,11]]),L([[21,9],[21,16]]),C(21,17.5,.9)]});
  edu('lapiz','Lápiz',['escribir','dibujo','escolar'],{soft:[R(3,19,18,2,1)],accent:[P([[5,15],[16,4],[20,8],[9,19]])],detail:[L([[4,20],[5,15],[17,3],[21,7],[9,19],[4,20]]),L([[14,6],[18,10]]),L([[6,15],[9,18]])]});
  edu('mochila','Mochila',['escuela','alumno','utiles'],{soft:[R(5,5,14,16,3)],accent:[R(7,12,10,7,1.5)],detail:[arc(12,6,3,180,360),O(5,6,14,15),O(7,12,10,7),L([[8,9],[16,9]]),R(11,14,2,1,.4)]});
  edu('diploma','Diploma',['certificado','logro','graduacion'],{soft:[R(3,4,18,14,1)],accent:[C(16.5,15,3),P([[14.5,17],[14,22],[17,20],[19,22],[18.5,17]])],detail:[O(3,4,18,14),L([[6,8],[18,8]]),L([[6,11],[12,11]]),ellipse(16.5,15,2)]});
  edu('pizarra','Pizarra',['clase','maestro','aula'],{soft:[R(3,4,18,13,1)],accent:[R(6,7,5,6,.5)],detail:[O(3,4,18,13),L([[1.5,18],[22.5,18]]),L([[7,18],[5,22]]),L([[17,18],[19,22]]),L([[14,8],[18,8]]),L([[14,12],[18,12]])]});
  edu('calculadora','Calculadora',['matematicas','numeros','cuenta'],{soft:[R(5,2,14,20,2)],accent:[R(7,4,10,5,1)],detail:[O(5,2,14,20),...[8,12,16].flatMap(x=>[12,16,20].map(y=>C(x,y,.7))),L([[8,6.5],[16,6.5]])]});
  edu('regla','Regla y escuadra',['medir','geometria','matematicas'],{soft:[P([[3,3],[21,21],[3,21]])],accent:[P([[3,3],[21,21],[16,21],[3,8]])],detail:[L([[3,3],[21,21],[3,21],[3,3]]),L([[7,12],[12,17],[7,17],[7,12]]),L([[7,7],[5,9]]),L([[11,11],[9,13]]),L([[15,15],[13,17]])]});
  edu('biblioteca','Biblioteca',['libros','lectura','investigar'],{soft:[R(2,3,20,18,1)],accent:[R(4,5,3,14,.6),R(9,8,3,11,.6),P([[14,6],[17,5],[21,18],[18,19]])],detail:[L([[2,21],[22,21]]),O(4,5,3,14),O(9,8,3,11),L([[14,6],[17,5],[21,18],[18,19],[14,6]]),L([[4,9],[7,9]])]});
  edu('escuela','Escuela',['colegio','campus','aula'],{soft:[R(3,9,18,12,1)],accent:[P([[6,9],[12,3],[18,9]]),R(10,15,4,6)],detail:[O(3,9,18,12),L([[6,9],[12,3],[18,9]]),O(10,15,4,6),O(5,12,2,3),O(17,12,2,3),L([[12,3],[12,1],[16,1]]),C(12,9,1)]});
  edu('curso-online','Curso en línea',['elearning','clase virtual','computadora'],{soft:[R(2,4,20,14,1)],accent:[C(12,9,2),R(8,12,8,4,2)],detail:[O(2,4,20,14),L([[12,18],[12,21]]),L([[7,21],[17,21]]),L([[5,7],[7,7]]),L([[17,7],[19,7]])]});
  edu('globo-terraqueo','Globo terráqueo',['geografia','mundo','planeta'],{soft:[C(12,10,7)],accent:[P([[7,5],[11,4],[12,8],[9,10],[7,8]]),P([[14,10],[18,9],[18,13],[15,16],[13,13]])],detail:[ellipse(12,10,7),arc(12,10,9,5,175),L([[12,19],[12,22]]),L([[7,22],[17,22]])]});

  const sci=(...args)=>add('Ciencia',...args);
  sci('atomo','Átomo',['fisica','energia','nuclear'],{soft:[C(12,12,5)],accent:[C(12,12,2),C(5,8,1.2),C(18.5,15.5,1.2)],detail:[ellipse(12,12,9,3.5),ellipse(12,12,9,3.5,60),ellipse(12,12,9,3.5,120)]});
  sci('adn','ADN',['genetica','biologia','molecula'],{soft:[R(7,2,10,20,4)],accent:[L([[7,2],[7,5],[17,11],[17,14],[7,20],[7,22]],1.7)],detail:[L([[17,2],[17,5],[7,11],[7,14],[17,20],[17,22]],1.2),L([[8,4],[16,4]]),L([[8,20],[16,20]]),L([[9,9],[15,9]]),L([[9,15],[15,15]])]});
  sci('microscopio','Microscopio',['laboratorio','investigacion','biologia'],{soft:[R(7,4,6,9,1)],accent:[R(8,3,5,9,1),R(5,20,15,2,.8)],detail:[L([[8,3],[13,3],[13,12],[8,12],[8,3]]),L([[15,8],[19,11],[19,16],[15,20],[8,20]]),L([[5,15],[14,15]]),L([[10,12],[10,15]]),L([[5,22],[21,22]])]});
  sci('matraz','Matraz',['quimica','laboratorio','experimento'],{soft:[P([[9,4],[15,4],[15,10],[21,20],[19,22],[5,22],[3,20],[9,10]])],accent:[P([[6,16],[18,16],[21,20],[19,22],[5,22],[3,20]])],detail:[L([[8,3],[16,3]]),L([[9,3],[9,10],[3,20],[5,22],[19,22],[21,20],[15,10],[15,3]]),C(10,18,1),C(14,13,.7)]});
  sci('tubo-ensayo','Tubo de ensayo',['laboratorio','quimica','muestra'],{soft:[R(8,3,8,19,4)],accent:[R(8,12,8,10,3)],detail:[L([[7,3],[17,3]]),L([[8,3],[8,18]]),arc(12,18,4,0,180),L([[16,18],[16,3]]),L([[12,7],[16,7]]),L([[12,10],[16,10]]),C(11,15,.8)]});
  sci('planeta','Planeta',['astronomia','espacio','saturno'],{soft:[C(12,12,7)],accent:[C(12,12,5.5)],detail:[ellipse(12,12,7),ellipse(12,12,11,3,-25),C(20,3,.8),C(3,20,.7)]});
  sci('telescopio','Telescopio',['astronomia','observacion','espacio'],{soft:[P([[3,6],[18,2],[21,10],[6,14]])],accent:[P([[14,3],[18,2],[21,10],[17,11]])],detail:[L([[3,6],[18,2],[21,10],[6,14],[3,6]]),L([[6,10],[2,11]]),L([[12,13],[12,22]]),L([[12,16],[6,22]]),L([[12,16],[18,22]])]});
  sci('iman','Imán',['magnetismo','fisica','polaridad'],{soft:[R(4,3,16,18,5)],accent:[R(4,3,5,8,1),R(15,3,5,8,1)],detail:[L([[4,3],[9,3],[9,13]]),arc(12,13,3,0,180),L([[15,13],[15,3],[20,3],[20,13]]),arc(12,13,8,0,180),L([[4,13],[4,3]]),L([[2,8],[.7,8]]),L([[22,8],[23.3,8]])]});
  sci('molecula','Molécula',['quimica','enlace','estructura'],{soft:[C(12,12,5)],accent:[C(12,12,3),C(5,5,2.5),C(20,8,2.5),C(7,20,2.5)],detail:[L([[7,7],[10,10]]),L([[15,11],[18,9]]),L([[11,15],[8,18]]),ellipse(12,12,3),ellipse(5,5,2.5),ellipse(20,8,2.5),ellipse(7,20,2.5)]});
  sci('probeta','Probeta',['medicion','liquido','laboratorio'],{soft:[R(8,2,8,18,1)],accent:[R(8,12,8,8,.5)],detail:[O(8,2,8,18),L([[6,22],[18,22]]),L([[12,20],[12,22]]),...[6,9,12,15].map(y=>L([[12,y],[16,y]]))]});
  sci('celula','Célula',['biologia','microorganismo','vida'],{soft:[C(12,12,9)],accent:[C(12,12,4),C(6,8,1.5),R(15,16,4,2,1)],detail:[ellipse(12,12,9),ellipse(12,12,4),C(13,11,1),L([[5,14],[7,16]]),C(17,7,.9)]});
  sci('cohete','Cohete',['espacio','exploracion','astronomia'],{soft:[P([[8,15],[8,7],[12,2],[16,7],[16,15]])],accent:[P([[8,11],[4,17],[8,17]]),P([[16,11],[20,17],[16,17]]),P([[10,18],[12,23],[14,18]])],detail:[L([[8,15],[8,7],[12,2],[16,7],[16,15],[8,15]]),ellipse(12,9,2),L([[8,11],[4,17],[8,17]]),L([[16,11],[20,17],[16,17]])]});

  const food=(...args)=>add('Comida',...args);
  food('hamburguesa','Hamburguesa',['restaurante','burger','comida rapida'],{soft:[R(3,10,18,9,2)],accent:[P([[3,9],[4,5],[8,3],[16,3],[20,5],[21,9]]),R(3,18,18,3,1)],detail:[L([[3,10],[3,8],[5,4],[9,3],[15,3],[19,4],[21,8],[21,10],[3,10]]),L([[3,13],[6,15],[9,13],[12,15],[15,13],[18,15],[21,13]]),R(3,16,18,1.5,.6),L([[3,21],[21,21]]),C(9,6,.5),C(15,6,.5)]});
  food('pizza','Pizza',['restaurante','italiana','rebanada'],{soft:[P([[3,5],[21,5],[12,22]])],accent:[R(3,3,18,4,1.5),C(10,10,1.7),C(14,14,1.6)],detail:[L([[3,6],[21,6],[12,22],[3,6]]),L([[3,3],[21,3]]),C(13,9,.7),C(10.5,16,.7)]});
  food('cafe','Café',['bebida','cafeteria','taza'],{soft:[R(4,9,13,10,2)],accent:[R(4,13,13,6,2)],detail:[L([[4,9],[17,9],[17,17],[15,19],[6,19],[4,17],[4,9]]),L([[17,10],[21,10],[21,15],[17,15]]),L([[3,22],[20,22]]),L([[7,6],[6,4],[7,2]]),L([[12,6],[11,4],[12,2]])]});
  food('cubiertos','Cubiertos',['restaurante','menu','comedor'],{soft:[C(12,12,6)],accent:[C(12,12,4)],detail:[L([[3,3],[3,8],[7,8],[7,3]]),L([[5,3],[5,22]]),L([[21,22],[21,3],[18,6],[18,12],[21,12]])]});
  food('chef','Gorro de chef',['cocina','cocinero','restaurante'],{soft:[R(6,10,12,11,1),C(6,9,4),C(12,6,4.5),C(18,9,4)],accent:[R(6,17,12,4,.7)],detail:[L([[6,17],[6,13]]),arc(6,9,4,90,270),arc(12,6,4.5,190,350),arc(18,9,4,-90,90),L([[18,13],[18,21],[6,21],[6,17],[18,17]])]});
  food('manzana','Manzana',['fruta','saludable','alimento'],{soft:[C(8,14,6),C(16,14,6)],accent:[P([[4,9],[10,8],[12,10],[14,8],[20,9],[22,14],[18,21],[6,21],[2,14]])],detail:[L([[12,9],[12,4],[14,2]]),L([[12,5],[16,3],[19,4],[16,6],[12,5]]),L([[7,11],[5,14],[6,17]])]});
  food('pan','Pan artesanal',['panaderia','desayuno','hogaza'],{soft:[R(2,7,20,12,5)],accent:[R(2,13,20,6,3)],detail:[L([[7,7],[17,7],[22,11],[22,17],[20,19],[4,19],[2,17],[2,11],[7,7]]),L([[8,9],[6,13]]),L([[13,9],[11,13]]),L([[18,9],[16,13]])]});
  food('taco','Taco',['mexicana','restaurante','tortilla'],{soft:[P([[2,18],[4,9],[9,5],[15,5],[20,9],[22,18]])],accent:[P([[2,18],[4,12],[8,10],[12,10],[16,12],[19,18]])],detail:[L([[2,18],[4,9],[9,5],[15,5],[20,9],[22,18],[2,18]]),L([[4,15],[7,10],[10,9],[14,10],[17,13]]),C(8,14,.6),C(13,13,.6),C(16,16,.6)]});
  food('sushi','Sushi',['japonesa','arroz','restaurante'],{soft:[R(4,8,16,13,3)],accent:[R(4,12,16,9,3)],detail:[ellipse(12,8,8,4),ellipse(12,8,4,2),L([[4,8],[4,18],[7,21],[17,21],[20,18],[20,8]]),L([[5,2],[20,5]]),L([[7,1],[22,4]])]});
  food('helado','Helado',['postre','dulce','verano'],{soft:[C(12,8,6)],accent:[P([[7,13],[17,13],[12,23]])],detail:[arc(12,8,6,180,360),L([[6,8],[6,13],[18,13],[18,8]]),L([[7,13],[12,23],[17,13]]),L([[9,15],[14,18]]),L([[15,15],[10,18]]),C(12,2,1.2)]});
  food('ensalada','Ensalada',['verduras','saludable','vegetales'],{soft:[P([[3,12],[21,12],[18,20],[6,20]])],accent:[C(7,10,3),C(12,8,3.5),C(17,10,3)],detail:[L([[2,12],[22,12],[18,20],[6,20],[2,12]]),L([[8,22],[16,22]]),L([[12,9],[11,6]]),C(6,9,.7),C(17,10,.9)]});
  food('delivery','Reparto de comida',['domicilio','entrega','pedido'],{soft:[R(3,4,12,10,1)],accent:[R(3,4,12,8,1),R(13,12,7,5,1)],detail:[O(3,4,12,10),L([[3,14],[2,18],[19,18],[21,14],[17,10],[15,10]]),ellipse(6,19,2.5),ellipse(18,19,2.5),L([[18,7],[20,7],[21,10]])]});

  const ad=(...args)=>add('Publicidad',...args);
  ad('megafono','Megáfono',['anuncio','promocion','difusion'],{soft:[P([[3,9],[10,9],[19,4],[19,19],[10,15],[3,15]])],accent:[R(3,9,7,6,1)],detail:[L([[3,9],[10,9],[19,4],[19,19],[10,15],[3,15],[3,9]]),L([[7,15],[8,21],[12,21],[10,15]]),L([[22,8],[23,7]]),L([[22,13],[23,13]])]});
  ad('valla','Valla publicitaria',['billboard','exterior','anuncio'],{soft:[R(2,4,20,13,1)],accent:[R(5,7,6,7,1)],detail:[O(2,4,20,13),L([[7,17],[7,22]]),L([[17,17],[17,22]]),L([[14,8],[19,8]]),L([[14,12],[18,12]])]});
  ad('cartel','Cartel promocional',['poster','evento','anuncio'],{soft:[R(5,2,14,20,1)],accent:[star(12,10,4),R(8,17,8,2,.7)],detail:[O(5,2,14,20),L([[8,5],[16,5]]),L([[8,20],[16,20]])]});
  ad('anuncio-movil','Anuncio móvil',['publicidad digital','telefono','campana'],{soft:[R(6,2,12,20,2)],accent:[R(8,6,8,8,1)],detail:[O(6,2,12,20),L([[10,4],[14,4]]),L([[8,16],[16,16]]),C(12,20,.7),play(10,8,4)]});
  ad('descuento','Descuento',['oferta','porcentaje','promocion'],{soft:[C(12,12,10)],accent:[star(12,12,10,8)],detail:[L([[8,17],[16,7]],1.2),ellipse(8.5,8,2),ellipse(15.5,16,2)]});
  ad('etiqueta','Etiqueta de oferta',['precio','venta','rebaja'],{soft:[P([[2,5],[13,5],[22,14],[14,22],[2,10]])],accent:[P([[2,5],[8,5],[8,15],[2,10]])],detail:[L([[2,5],[13,5],[22,14],[14,22],[2,10],[2,5]]),ellipse(6,8,1.2),L([[11,10],[17,16]]),L([[10,14],[13,17]])]});
  ad('cupon','Cupón',['promocion','descuento','oferta'],{soft:[R(2,6,20,12,1)],accent:[R(2,6,6,12,.5)],detail:[O(2,6,20,12),L([[8,7],[8,9]]),L([[8,11],[8,13]]),L([[8,15],[8,17]]),L([[12,10],[19,10]]),L([[12,14],[17,14]])]});
  ad('anuncio-video','Anuncio de video',['spot','promocional','reproducir'],{soft:[R(2,4,20,16,2)],accent:[R(4,6,16,11,1)],detail:[O(2,4,20,16),play(10,8,6),L([[5,18],[19,18]])]});
  ad('escaparate','Escaparate',['tienda','local','comercio'],{soft:[R(3,7,18,14,1)],accent:[R(2,4,20,5,1)],detail:[O(3,9,18,12),L([[2,4],[22,4],[22,9],[2,9],[2,4]]),L([[7,4],[7,9]]),L([[12,4],[12,9]]),L([[17,4],[17,9]]),O(5,12,8,6),O(16,12,3,9)]});
  ad('periodico','Anuncio en prensa',['diario','noticia','publicidad'],{soft:[R(3,3,18,18,1)],accent:[R(6,7,6,6,1)],detail:[O(3,3,18,18),L([[6,5],[18,5]]),L([[15,8],[18,8]]),L([[15,11],[18,11]]),L([[6,16],[18,16]]),L([[6,18],[18,18]])]});
  ad('volante','Volante publicitario',['flyer','folleto','promocion'],{soft:[P([[5,2],[20,5],[17,22],[2,19]])],accent:[P([[5,2],[20,5],[18,14],[4,11]])],detail:[L([[5,2],[20,5],[17,22],[2,19],[5,2]]),L([[6,7],[16,9]]),L([[6,15],[14,17]]),L([[5,18],[11,19]])]});
  ad('busqueda-patrocinada','Búsqueda patrocinada',['sem','buscador','ads'],{soft:[R(2,4,20,16,2)],accent:[R(4,10,10,7,1)],detail:[O(2,4,20,16),L([[2,8],[22,8]]),C(5,6,.5),C(7,6,.5),ellipse(17,13,2),L([[18.5,14.5],[21,17]]),L([[6,12],[11,12]]),L([[6,15],[9,15]])]});

  const mkt=(...args)=>add('Marketing',...args);
  mkt('diana','Objetivo',['target','audiencia','meta'],{soft:[C(11,13,9)],accent:[C(11,13,6)],detail:[ellipse(11,13,9),ellipse(11,13,6),ellipse(11,13,2.5),L([[11,13],[21,3]]),L([[17,3],[21,3],[21,7]])]});
  mkt('embudo','Embudo de ventas',['funnel','conversion','clientes'],{soft:[P([[2,4],[22,4],[15,13],[15,20],[9,22],[9,13]])],accent:[P([[2,4],[22,4],[18,9],[6,9]])],detail:[L([[2,4],[22,4],[15,13],[15,20],[9,22],[9,13],[2,4]]),L([[6,9],[18,9]])]});
  mkt('crecimiento','Crecimiento',['ventas','estadisticas','aumento'],{soft:[R(3,14,4,7,.5),R(10,10,4,11,.5),R(17,5,4,16,.5)],accent:[R(3,17,4,4,.5),R(10,14,4,7,.5),R(17,9,4,12,.5)],detail:[L([[2,22],[22,22]]),arrow(3,11,20,2)]});
  mkt('analitica','Analítica',['datos','metricas','resultados'],{soft:[R(2,3,20,17,2)],accent:[R(5,13,3,4,.5),R(10,10,3,7,.5),R(15,7,3,10,.5)],detail:[O(2,3,20,17),L([[8,22],[16,22]]),L([[12,20],[12,22]]),L([[5,6],[8,6]])]});
  mkt('correo','Email marketing',['correo','newsletter','campana'],{soft:[R(2,6,20,15,1)],accent:[P([[2,6],[22,6],[12,15]])],detail:[O(2,6,20,15),L([[2,6],[12,15],[22,6]]),L([[2,21],[8,15]]),L([[22,21],[16,15]]),star(18,3,2.5)]});
  mkt('clientes','Clientes',['crm','audiencia','personas'],{soft:[C(7,7,3),C(17,7,3)],accent:[R(2,12,10,9,4),R(13,12,9,9,4)],detail:[ellipse(7,7,3),ellipse(17,7,3),L([[2,21],[2,16],[4,13],[9,13],[11,16],[11,21]]),L([[14,21],[14,16],[16,13],[20,13],[22,16],[22,21]])]});
  mkt('estrategia','Estrategia',['plan','ruta','negocio'],{soft:[R(2,2,20,20,3)],accent:[C(6,18,2.5),star(18,5,3)],detail:[L([[6,15],[6,10],[12,10],[12,17],[18,17],[18,9]]),L([[16,11],[18,9],[20,11]])]});
  mkt('campana','Campaña',['lanzamiento','planificacion','promocion'],{soft:[R(3,4,18,18,1)],accent:[R(3,4,18,5,1),C(12,15,3.5)],detail:[O(3,4,18,18),L([[7,2],[7,6]]),L([[17,2],[17,6]]),L([[10,15],[12,17],[15,13]])]});
  mkt('idea','Idea creativa',['innovacion','brief','concepto'],{soft:[C(12,9,6)],accent:[C(12,9,4.5),R(9,17,6,3,1)],detail:[arc(12,9,6,145,395),L([[7,13],[9,17],[15,17],[17,13]]),L([[9,20],[15,20]]),L([[10,22],[14,22]]),L([[12,9],[12,17]]),L([[1,8],[3,8]]),L([[21,8],[23,8]]),L([[4,2],[5,3]])]});
  mkt('conversion','Conversión',['venta','cliente','objetivo'],{soft:[C(12,12,8)],accent:[arc(12,12,9,190,330,2)],detail:[arc(12,12,9,20,160),L([[21,9],[21,5],[17,5]]),L([[3,15],[3,19],[7,19]]),L([[8,12],[11,15],[16,9]],1.3)]});
  mkt('calendario','Calendario de contenido',['agenda','publicacion','planificacion'],{soft:[R(3,4,18,18,1)],accent:[R(3,4,18,5,1),R(6,12,4,4,.7)],detail:[O(3,4,18,18),L([[7,2],[7,6]]),L([[17,2],[17,6]]),...[13,17].flatMap(x=>[13,18].map(y=>C(x,y,.7))),C(8,18,.7)]});
  mkt('marca','Identidad de marca',['branding','identidad','diseno'],{soft:[R(3,3,18,18,3)],accent:[P([[12,5],[20,12],[12,19],[4,12]])],detail:[L([[8,15],[12,7],[16,15]]),L([[10,12],[14,12]]),L([[3,6],[3,3],[6,3]]),L([[18,21],[21,21],[21,18]])]});

  const social=(...args)=>add('Redes sociales',...args);
  social('chat','Conversación',['comentarios','mensaje','chat'],{soft:[R(2,3,20,15,3)],accent:[P([[5,15],[5,22],[12,17]]),R(5,7,14,3,1)],detail:[L([[5,18],[2,18],[2,3],[22,3],[22,18],[11,18],[5,22],[5,18]]),L([[6,13],[15,13]])]});
  social('me-gusta','Me gusta',['like','reaccion','favorito'],{soft:[P([[8,10],[12,3],[15,3],[14,10],[21,10],[20,21],[8,21]])],accent:[R(3,10,5,11,1)],detail:[O(3,10,5,11),L([[8,11],[12,3],[15,3],[14,10],[21,10],[20,21],[8,21]]),C(5.5,18.5,.7)]});
  social('compartir','Compartir',['viral','difusion','enviar'],{soft:[C(6,12,4),C(18,5,4),C(18,19,4)],accent:[C(6,12,2.5),C(18,5,2.5),C(18,19,2.5)],detail:[L([[8,10.5],[15.5,6.5]]),L([[8,13.5],[15.5,17.5]]),ellipse(6,12,3),ellipse(18,5,3),ellipse(18,19,3)]});
  social('seguidores','Seguidores',['audiencia','perfil','usuarios'],{soft:[C(9,7,4),R(2,13,14,9,4)],accent:[C(9,7,3),R(3,14,12,7,3)],detail:[ellipse(9,7,4),L([[2,22],[2,17],[5,13],[13,13],[16,17],[16,22]]),L([[20,7],[20,15]]),L([[16,11],[24,11]])]});
  social('publicacion','Publicación',['post','feed','foto'],{soft:[R(3,2,18,20,2)],accent:[R(5,7,14,9,1)],detail:[O(3,2,18,20),C(6,4.5,.7),L([[9,4.5],[17,4.5]]),L([[6,14],[10,10],[14,14],[17,11],[19,14]]),L([[6,19],[14,19]]),C(18,19,.7)]});
  social('historia','Historia',['story','vertical','contenido'],{soft:[R(6,2,12,20,2)],accent:[R(8,6,8,11,1)],detail:[O(6,2,12,20),L([[8,4],[11,4]]),L([[13,4],[16,4]]),L([[9,19],[15,19]]),star(12,11,3)]});
  social('reel','Video corto',['reel','short','video vertical'],{soft:[R(5,2,14,20,2)],accent:[R(5,2,14,5,1),play(10,10,6)],detail:[O(5,2,14,20),L([[5,7],[19,7]]),L([[8,2],[11,7]]),L([[14,2],[17,7]]),L([[8,19],[16,19]])]});
  social('hashtag','Hashtag',['tendencia','etiqueta','viral'],{soft:[C(12,12,10)],accent:[L([[9,3],[6,21]],2),L([[18,3],[15,21]],2)],detail:[L([[3,9],[22,9]],1.4),L([[2,16],[21,16]],1.4)]});
  social('notificacion','Notificación',['alerta','campana','avisos'],{soft:[R(6,6,12,12,5)],accent:[R(6,11,12,7,2),C(18,5,3)],detail:[L([[5,18],[7,14],[7,8],[9,4],[13,4]]),L([[17,9],[17,14],[19,18],[5,18]]),arc(12,20,2,0,180),C(18,5,1)]});
  social('en-vivo','Transmisión en vivo',['streaming','directo','live'],{soft:[C(12,12,6)],accent:[C(12,12,2)],detail:[arc(12,12,6,135,225),arc(12,12,6,-45,45),arc(12,12,10,135,225),arc(12,12,10,-45,45),L([[9,21],[15,21]])]});
  social('enlace','Enlace',['link','vinculo','url'],{soft:[C(12,12,8)],accent:[L([[5,15],[5,18],[8,20],[12,17]],2)],detail:[L([[9,8],[13,4],[16,3],[20,7],[19,10],[15,14]],1.3),L([[9,10],[5,14],[4,17],[8,21],[11,20],[15,16]],1.3),L([[9,15],[15,9]],1.2)]});
  social('comunidad','Comunidad',['grupo','usuarios','colaboracion'],{soft:[C(12,12,9)],accent:[C(12,10,3),R(7,15,10,6,3)],detail:[ellipse(12,10,3),L([[7,21],[7,18],[9,15],[15,15],[17,18],[17,21]]),arc(5,8,2,120,360),arc(19,8,2,180,420),L([[2,17],[2,14],[4,12],[6,12]]),L([[18,12],[20,12],[22,14],[22,17]])]});

  const tech=(...args)=>add('Tecnología',...args);
  tech('laptop','Laptop',['computadora','portatil','trabajo'],{soft:[R(4,3,16,14,1)],accent:[R(6,5,12,10,1)],detail:[O(4,3,16,14),L([[4,17],[1,21],[23,21],[20,17],[4,17]]),L([[9,19],[15,19]])]});
  tech('smartphone','Teléfono inteligente',['movil','app','celular'],{soft:[R(6,2,12,20,2)],accent:[R(8,6,8,11,1)],detail:[O(6,2,12,20),L([[10,4],[14,4]]),C(12,20,.7),L([[10,14],[14,9]])]});
  tech('wifi','Wifi',['internet','red','conexion'],{soft:[C(12,13,8)],accent:[C(12,20,1.5)],detail:[arc(12,20,18,235,305,1.1),arc(12,20,12,235,305,1.1),arc(12,20,6,235,305,1.1)]});
  tech('nube','Nube de datos',['cloud','almacenamiento','servidor'],{soft:[C(8,12,5),C(14,9,6),C(18,13,4),R(5,12,15,6,1)],accent:[R(8,13,8,7,1)],detail:[arc(7,13,5,90,250),arc(13,9,6,200,355),arc(18,13,4,-80,90),L([[6,18],[9,18]]),L([[16,18],[19,18]]),L([[12,21],[12,12]]),L([[9,15],[12,12],[15,15]])]});
  tech('chip','Microchip',['procesador','hardware','electronica'],{soft:[R(5,5,14,14,1)],accent:[R(8,8,8,8,1)],detail:[O(5,5,14,14),O(8,8,8,8),...[8,12,16].flatMap(p=>[L([[p,2],[p,5]]),L([[p,19],[p,22]]),L([[2,p],[5,p]]),L([[19,p],[22,p]])])]});
  tech('codigo','Código',['programacion','software','desarrollo'],{soft:[R(2,4,20,16,2)],accent:[R(2,4,20,4,1)],detail:[O(2,4,20,16),L([[2,8],[22,8]]),L([[8,11],[5,14],[8,17]]),L([[16,11],[19,14],[16,17]]),L([[13,11],[11,17]])]});
  tech('robot','Robot de IA',['inteligencia artificial','automatizacion','bot'],{soft:[R(4,6,16,14,3)],accent:[R(6,9,12,6,2)],detail:[O(4,6,16,14),L([[12,6],[12,3]]),C(12,2,1),C(9,12,1),C(15,12,1),L([[9,17],[15,17]]),L([[2,10],[2,16]]),L([[22,10],[22,16]])]});
  tech('servidor','Servidor',['datos','hosting','backend'],{soft:[R(4,2,16,20,2)],accent:[R(6,4,12,4,.7),R(6,10,12,4,.7),R(6,16,12,4,.7)],detail:[O(4,2,16,20),C(8,6,.7),C(8,12,.7),C(8,18,.7),...[6,12,18].map(y=>L([[12,y],[16,y]]))]});
  tech('seguridad','Seguridad digital',['privacidad','proteccion','escudo'],{soft:[P([[12,2],[21,6],[19,16],[12,22],[5,16],[3,6]])],accent:[P([[12,5],[18,8],[16,15],[12,19],[8,15],[6,8]])],detail:[L([[12,2],[21,6],[19,16],[12,22],[5,16],[3,6],[12,2]]),L([[8,12],[11,15],[16,9]],1.1)]});
  tech('engranaje','Engranaje',['configuracion','ajustes','sistema'],{soft:[C(12,12,8)],accent:[C(12,12,6)],detail:[ellipse(12,12,8),ellipse(12,12,3),...Array.from({length:8},(_,i)=>{const a=i*Math.PI/4;return L([[12+8*Math.cos(a),12+8*Math.sin(a)],[12+10.5*Math.cos(a),12+10.5*Math.sin(a)]],1.6)})]});
  tech('cursor','Cursor',['clic','seleccionar','interfaz'],{soft:[C(12,12,10)],accent:[P([[5,3],[20,13],[13,14],[10,21]])],detail:[L([[5,3],[20,13],[13,14],[10,21],[5,3]]),L([[14,16],[19,22]],1.5)]});
  tech('realidad-virtual','Realidad virtual',['vr','inmersivo','gafas'],{soft:[R(2,7,20,12,4)],accent:[R(4,10,6,6,2),R(14,10,6,6,2)],detail:[L([[2,9],[4,7],[20,7],[22,9],[22,17],[20,19],[15,19],[12,16],[9,19],[4,19],[2,17],[2,9]]),L([[5,7],[6,3],[18,3],[19,7]]),ellipse(7,13,1.4),ellipse(17,13,1.4)]});

  const pack={format:'tecmi-content-pack',schemaVersion:1,id:'icon-presets',name:'Tecmilenio · Iconos Studio · 7 familias',version:'1.0.0',items};
  validate(pack);
  if(write)fs.writeFileSync(path.join(__dirname,'../dist/packs/icon-presets.json'),JSON.stringify(pack));
  return pack;
}
if(require.main===module)console.log(build().items.length+' iconos vectoriales · 7 familias');
module.exports={build,FAMILIES};
