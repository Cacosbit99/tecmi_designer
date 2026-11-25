(function(root,factory){
  const api=factory(typeof module==='object'&&module.exports?require('./core.js'):root.UnesCore);
  if(typeof module==='object'&&module.exports)module.exports=api;else root.UnesFlyers=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(Core){
  'use strict';
  const presets=[
    {id:'academy',name:'Academia / inscripciones',kicker:'ADMISIONES ABIERTAS',title:'Tu siguiente\ncapítulo.',subtitle:'Aprende, conecta y transforma tu futuro.',cta:'Conoce nuestros programas',footer:'Tu institución · Contacto aquí',background:'#101c45',accent:'#b7f171',ink:'#ffffff',layout:'academy'},
    {id:'sale',name:'Promoción / producto',kicker:'UNA OPORTUNIDAD PARA TI',title:'Hazlo\ntuyo.',subtitle:'Presenta aquí tu producto y su principal beneficio.',cta:'Descubre la colección',footer:'Tu marca · Consulta disponibilidad',background:'#f6ece0',accent:'#f15b40',ink:'#182c34',layout:'sale'},
    {id:'event',name:'Evento / conferencia',kicker:'ENCUENTROS QUE INSPIRAN',title:'Ideas en\nmovimiento.',subtitle:'Un espacio para crear, compartir y conectar.',cta:'Reserva tu lugar',footer:'Fecha y sede por confirmar',background:'#272055',accent:'#ffb5df',ink:'#ffffff',layout:'event'},
    {id:'editorial',name:'Servicios / editorial',kicker:'HECHO PARA TU NEGOCIO',title:'Una idea.\nMás alcance.',subtitle:'Convierte lo que haces en una historia que conecte.',cta:'Hablemos de tu proyecto',footer:'Tu marca · Contacto aquí',background:'#f5f4eb',accent:'#28644a',ink:'#183329',layout:'editorial'}
  ];
  const clean=(value,fallback,max)=>typeof value==='string'?value.slice(0,max):fallback;
  const color=(value,fallback)=>/^#[0-9a-f]{6}$/i.test(value||'')?value:fallback;
  function compile(input={}){
    if(!input||typeof input!=='object'||Array.isArray(input))throw new Error('La dirección creativa debe ser un objeto.');
    const base=presets.find(p=>p.id===input.layout)||presets[0];
    const s={...base};
    for(const [key,max] of Object.entries({name:100,kicker:65,title:70,subtitle:160,cta:45,footer:100}))s[key]=clean(input[key],base[key],max);
    for(const key of ['background','accent','ink'])s[key]=color(input[key],base[key]);
    let n=0;const layers=[];
    const add=(type,name,x,y,w,h,extra)=>layers.push({id:'flyer-'+(++n),type,name,x,y,w,h,opacity:1,visible:true,locked:false,...extra});
    const rect=(name,x,y,w,h,c,radius=0)=>add('rect',name,x,y,w,h,{color:c,radius});
    const circle=(name,x,y,size,c)=>add('circle',name,x,y,size,size,{color:c});
    const text=(name,value,x,y,w,h,size,c=s.ink,weight=700)=>{
      const estimatedLines=font=>value.split('\n').reduce((sum,line)=>sum+Math.max(1,Math.ceil(line.length/(w/(font*.65)))),0);
      while(size>18&&estimatedLines(size)*size*1.2>h)size-=2;
      add('text',name,x,y,w,h,{text:value,fontSize:size,color:c,weight,textAlign:'left'});
    };
    const light=s.ink==='#ffffff';
    const frame=s.layout==='editorial'?'#e1e6d7':s.layout==='sale'?'#e6d5c3':s.accent;
    const image=input.image&&Core.validSource(input.image)&&!input.image.startsWith('data:video')?input.image:null;
    if(s.layout==='sale'){
      circle('Órbita de producto',360,390,730,frame);
      rect('Etiqueta de campaña',64,72,680,70,s.accent,35);
      text('Etiqueta',s.kicker,94,90,620,50,24,'#ffffff');
      text('Titular',s.title,60,195,950,260,118);
      text('Descripción',s.subtitle,68,1030,900,125,32,s.ink,500);
    }else if(s.layout==='event'){
      circle('Halo exterior',540,-220,760,s.accent);
      circle('Centro del halo',625,-135,590,s.background);
      text('Etiqueta',s.kicker,68,95,920,65,25,s.accent);
      text('Titular',s.title,60,210,950,290,108);
      text('Descripción',s.subtitle,68,1030,900,125,32,s.ink,500);
    }else if(s.layout==='editorial'){
      rect('Margen editorial',0,0,24,1350,s.accent);
      text('Etiqueta',s.kicker,76,85,920,65,25,s.accent);
      text('Titular',s.title,70,195,930,280,105);
      rect('Línea editorial',76,505,920,4,s.accent);
      text('Descripción',s.subtitle,76,1025,900,125,32,s.ink,500);
    }else{
      circle('Acento circular',750,-145,480,s.accent);
      text('Etiqueta',s.kicker,68,90,850,65,25,s.accent);
      text('Titular',s.title,60,205,950,280,112);
      text('Descripción',s.subtitle,68,1025,900,125,32,s.ink,500);
    }
    // The visual is a separate layer, so replacing/moving it never rasterizes the copy.
    rect('Marco visual',68,540,944,430,frame,32);
    if(image)add('image','Visual de campaña',86,558,908,394,{src:image,fit:'cover',radius:22});
    else{
      circle('Composición circular',530,585,325,s.background);
      circle('Detalle de composición',710,730,155,s.ink);
      text('Detalle gráfico','✦',135,600,300,290,220,light?s.background:s.accent);
    }
    rect('Botón de llamada a la acción',68,1170,944,82,s.accent,18);
    text('Llamada a la acción',s.cta,98,1190,880,55,29,light?s.background:'#ffffff',800);
    text('Información de contacto',s.footer,68,1280,944,45,22,s.ink,500);
    const doc={version:1,name:s.name,width:1080,height:1350,background:s.background,layers,flow:[]};
    if(!Core.validProject(doc))throw new Error('La composición no es válida.');
    return doc;
  }
  function parseCode(value){
    if(typeof value!=='string'||value.length>2*1024*1024)throw new Error('La estructura supera el tamaño permitido.');
    const doc=JSON.parse(value);
    if(!Core.validProject(doc))throw new Error('JSON no válido: revisa el formato del documento, los colores y las capas.');
    return doc;
  }
  function parseBrief(value){
    const source=value.trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'');
    const result=JSON.parse(source);
    if(!result||Array.isArray(result)||typeof result!=='object'||typeof result.title!=='string')throw new Error('La IA no devolvió una composición válida. Prueba una descripción más breve.');
    // Do not accept model-generated media URLs or code.
    const allowed=['layout','name','kicker','title','subtitle','cta','footer','background','accent','ink'];
    return Object.fromEntries(allowed.filter(k=>typeof result[k]==='string').map(k=>[k,result[k]]));
  }
  return {presets,compile,parseCode,parseBrief};
});
