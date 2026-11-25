(function(root,factory){const api=factory(typeof module==='object'&&module.exports?require('./core.js'):root.UnesCore);if(typeof module==='object'&&module.exports)module.exports=api;else root.UnesPresentation=api})(globalThis,function(Core){
 'use strict';
 function deck(format='wide',style='crystal',title='Mi presentación'){
  if(!['wide','standard'].includes(format)||!['crystal','light','blank'].includes(style))throw Error('Formato de presentación no válido.');
  const width=format==='wide'?1920:1440,height=1080,light=style==='light',background=light?'#f3f6ff':'#081b35',ink=light?'#132747':'#ffffff',accent=light?'#5848dd':'#35d7f5';
  const layer=(type,name,x,y,w,h,extra)=>({id:crypto.randomUUID(),type,name,x,y,w,h,opacity:1,visible:true,locked:false,...extra});
  const text=(name,value,y,size=88)=>layer('text',name,120,y,width-240,size*2,{text:value,fontSize:size,fontFamily:'Inter',weight:800,color:ink});
  const titles=[String(title).trim().slice(0,100)||'Mi presentación','Una idea que transforma','Hagámoslo realidad'];
  const pages=titles.map((name,i)=>({version:1,id:crypto.randomUUID(),name,width,height,background,layers:style==='blank'?[]:[
   layer('circle','Acento',width-460,-180,660,660,{color:accent,opacity:.16}),
   layer('rect','Línea de acento',120,225,100,10,{color:accent}),
   text('Título',name,300,88),
   layer('text','Descripción',120,550,width-300,210,{text:['Comparte tu visión. Edita cada texto, imagen y elemento desde el lienzo.','01 · Contexto\n02 · Propuesta\n03 · Próximos pasos','Tu siguiente paso empieza aquí.\nAñade tu contacto, enlace o código QR.'][i],fontSize:38,fontFamily:'Inter',weight:400,color:ink}),
   layer('text','Número de diapositiva',width-180,950,80,60,{text:String(i+1).padStart(2,'0'),fontSize:28,weight:600,color:accent})
  ],flow:[]}));
  const p=pages[0],doc={version:1,name:titles[0],width,height,background,layers:p.layers,flow:[],pageId:p.id,pageName:p.name,pages:pages.slice(1),pageOrder:pages.map(p=>p.id)};
  if(!Core.validProject(doc))throw Error('No se pudo crear la presentación.');return doc;
 }
 return{deck};
});
