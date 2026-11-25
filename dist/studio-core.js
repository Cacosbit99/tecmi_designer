(function(root,factory){const api=factory(typeof module==='object'&&module.exports?require('./core.js'):root.UnesCore);if(typeof module==='object'&&module.exports)module.exports=api;else root.UnesStudio=api})(globalThis,function(Core){
  'use strict';
  function createQueue(limit=3){
    const pending=[];let active=0;
    const pump=()=>{while(active<limit&&pending.length){const task=pending.shift();active++;Promise.resolve().then(task.worker).then(task.resolve,task.reject).finally(()=>{active--;pump()})}};
    return worker=>new Promise((resolve,reject)=>{pending.push({worker,resolve,reject});pump()});
  }
  async function batch(items,worker,limit=3){
    const schedule=createQueue(limit);
    return Promise.all(items.map(item=>schedule(()=>worker(item)).then(value=>({status:'fulfilled',value}),reason=>({status:'rejected',reason}))));
  }
  function append(doc,source,point){
    if(!Core.validProject(doc)||!Core.validProject(source))throw Error('La composición no es válida.');
    const copy=JSON.parse(JSON.stringify(doc)),factor=Math.min(doc.width/source.width,doc.height/source.height);
    const w=source.width*factor,h=source.height*factor;
    const x=point?Math.max(0,Math.min(doc.width-w,point.x-w/2)):(doc.width-w)/2;
    const y=point?Math.max(0,Math.min(doc.height-h,point.y-h/2)):(doc.height-h)/2;
    const group='studio-'+Date.now()+'-'+Math.random().toString(36).slice(2,10);
    const layers=[{id:group+'-bg',type:'rect',name:'Fondo de composición',x:0,y:0,w:source.width,h:source.height,color:source.background,opacity:1,visible:true,locked:false},...source.layers];
    layers.forEach((l,i)=>{
      const next={...l,id:group+'-'+i,groupId:group,locked:false,positionLocked:false,x:x+l.x*factor,y:y+l.y*factor,w:l.w*factor,h:l.h*factor};
      if(l.fontSize)next.fontSize=Math.max(1,Math.min(600,l.fontSize*factor));
      if(l.radius)next.radius=l.radius*factor;
      if(l.letterSpacing)next.letterSpacing=Math.min(50,l.letterSpacing*factor);
      if(l.shadow)next.shadow={...l.shadow,x:Math.max(-200,Math.min(200,l.shadow.x*factor)),y:Math.max(-200,Math.min(200,l.shadow.y*factor)),blur:Math.min(100,l.shadow.blur*factor)};
      copy.layers.push(next);
    });
    if(!Core.validProject(copy))throw Error('La composición supera los límites del documento (500 capas).');
    return copy;
  }
  const roles=['element','background','subject','detail'];
  function imageLayer(doc,asset,options={},point){
    if(!asset||asset.type!=='image'||!Core.validSource(asset.url))throw Error('La imagen de la capa no es válida.');
    const role=roles.includes(options.role)?options.role:'element',p=options.placement;
    const placement=p&&['x','y','w','h'].every(k=>Number.isFinite(p[k]))&&p.w>0&&p.h>0&&p.x>=0&&p.y>=0&&p.x+p.w<=1.001&&p.y+p.h<=1.001?p:{x:.25,y:.2,w:.5,h:.6};
    const layer={id:'ai-'+Date.now()+'-'+Math.random().toString(36).slice(2,11),name:String(options.name||asset.name||'Imagen IA').slice(0,200),type:'image',src:asset.url,x:role==='background'?0:doc.width*placement.x,y:role==='background'?0:doc.height*placement.y,w:role==='background'?doc.width:doc.width*placement.w,h:role==='background'?doc.height:doc.height*placement.h,fit:role==='background'?'cover':'contain',opacity:1,visible:true,locked:false};
    if(point&&role!=='background'){layer.x=Math.max(0,Math.min(doc.width-layer.w,point.x-layer.w/2));layer.y=Math.max(0,Math.min(doc.height-layer.h,point.y-layer.h/2))}
    if(options.originalSrc)layer.originalSrc=options.originalSrc;
    if(!Core.validProject({...doc,layers:[...doc.layers,layer]}))throw Error('La capa supera los límites del lienzo.');
    return layer;
  }
  function planScene(brief){
    if(typeof brief!=='string'||!brief.trim()||brief.length>3000)throw Error('Describe una escena de hasta 3000 caracteres.');
    const clean=brief.trim().replace(/[.!]+$/,'');
    const match=/^(.+?)\s+(?:en|sobre|dentro de|delante de|in|on)\s+(.+)$/i.exec(clean);
    if(!match)throw Error('Indica sujeto y entorno, por ejemplo: «un pato en un jardín». También puedes crear los bloques manualmente.');
    const name=value=>value.trim().replace(/^(?:un[oa]?s?|el|la|los|las|a|an|the)\s+/i,'').slice(0,80);
    const subjects=match[1].split(/\s+(?:y|and)\s+/i).map(name).filter(Boolean);
    if(subjects.length>5||!subjects.length)throw Error('Usa hasta cinco sujetos o separa la escena en varios planes.');
    const background=name(match[2]);if(!background)throw Error('Indica el entorno de la escena.');
    const style='Coherent clean illustration, soft daylight, eye-level camera, matching perspective and lighting, no text, no letters, no watermark.';
    const layers=[{name:background,role:'background',cutout:false,placement:{x:0,y:0,w:1,h:1},prompt:`Background only: ${background}. Empty environment with free space in the lower center for separate foreground subjects. Exclude these subjects: ${subjects.join(', ')}. ${style}`}];
    subjects.forEach((subject,i)=>layers.push({name:subject,role:'subject',cutout:true,placement:{x:subjects.length===1?.2:.1+i*(.8/subjects.length),y:.35,w:Math.min(.6,.8/subjects.length),h:.6},prompt:`One isolated subject only: ${subject}. Full subject visible, clean plain white background for local background removal. Do not draw the environment (${background}) or other subjects. ${style}`}));
    return {id:'scene-'+Date.now()+'-'+Math.random().toString(36).slice(2,9),brief:clean,name:clean.slice(0,100),layers};
  }
  return {createQueue,batch,append,imageLayer,planScene,roles};
});
