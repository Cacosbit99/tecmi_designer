(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const Core = window.UnesCore;
  const mediaLoader=window.UnesMedia.create(window);
  const canvasRenderer=window.UnesCanvas.create({env:window,Core,Pro:window.UnesPro,media:mediaLoader});
  const layerRenderer=window.UnesLayers.create({env:window,Core,Pro:window.UnesPro});
  const types = {text:'Texto',rect:'Forma',circle:'Círculo',image:'Imagen',video:'Video'};
  const blockMeta = {prompt:{name:'Idea / prompt',glyph:'✎',color:'violet'},image:{name:'Generar imagen',glyph:'✦',color:'blue'},edit:{name:'Editar imagen',glyph:'◈',color:'amber'},video:{name:'Generar video',glyph:'▶',color:'coral'},compose:{name:'Componer',glyph:'▣',color:'mint'}};
  let inlineEdit=null;
  const history=window.UnesHistory.create();
  let counter = 1, selected = null, selectedIds = new Set(), selectedBlock = null, scale = 1, zoom = 1, grid = false, toastTimer, drag = null, snapEnabled = true, runController = null;
  const blockStates = new Map();
  let saveRevision = 0, colorSession = null, colorSaveTimer = null;
  const uid = () => String(Date.now()) + '-' + counter++;
  const initial = () => ({version:1,name:'Mi primer diseño',width:1920,height:1080,background:'#f8f4e8',layers:[
    {id:uid(),type:'rect',name:'Fondo verde',x:0,y:0,w:1920,h:1080,color:'#064d38',gradient:'#087e5f',opacity:1,visible:true,locked:true},
    {id:uid(),type:'circle',name:'Luz circular',x:1110,y:-225,w:1040,h:1040,color:'#77d5b2',opacity:.42,visible:true,locked:false},
    {id:uid(),type:'circle',name:'Acento lima',x:1460,y:555,w:660,h:660,color:'#91dc47',opacity:.6,visible:true,locked:false},
    {id:uid(),type:'rect',name:'Tarjeta luminosa',x:1030,y:215,w:590,h:590,color:'#ffffff',opacity:.13,visible:true,locked:false,radius:68},
    {id:uid(),type:'text',name:'Etiqueta',x:136,y:174,w:650,h:70,text:'TECMILENIO  /  ESTUDIO CREATIVO',fontSize:30,color:'#b9e6d7',weight:800,opacity:1,visible:true,locked:false},
    {id:uid(),type:'text',name:'Título principal',x:130,y:300,w:1020,h:355,text:'Enciende\ntus ideas.',fontSize:126,color:'#ffffff',weight:900,opacity:1,visible:true,locked:false},
    {id:uid(),type:'text',name:'Subtítulo',x:138,y:725,w:920,h:150,text:'Diseña, combina y crea sin límites.\nUna idea. Infinitas posibilidades.',fontSize:39,color:'#e3f1df',weight:500,opacity:1,visible:true,locked:false},
    {id:uid(),type:'circle',name:'Punto de luz',x:1250,y:390,w:150,h:150,color:'#d0ec94',opacity:1,visible:true,locked:false}
  ],flow:[{id:uid(),type:'prompt',prompt:'Una campaña creativa para la comunidad Tecmilenio, verde bosque, luz y movimiento.'},{id:uid(),type:'image',prompt:'Visual principal 16:9 con composición limpia y espacio para titular.'},{id:uid(),type:'compose',prompt:'Combinar el resultado con títulos y elementos del lienzo.'}]});
  const layer = (type,name,x,y,w,h,other={})=>({id:uid(),type,name,x,y,w,h,opacity:1,visible:true,locked:false,color:'#2563eb',...other});
  function template(key){
    if(key==='thumbnail')return {version:1,name:'Miniatura documental',width:1920,height:1080,background:'#071b39',layers:[
      layer('rect','Fondo cinematográfico',0,0,1920,1080,{color:'#071b39',gradient:'#2452a0',locked:true}),layer('circle','Halo azul',1040,-140,1050,1050,{color:'#77b9ff',opacity:.36}),layer('rect','Panel de imagen',1050,180,650,690,{color:'#9ec4fa',opacity:.2,radius:45}),layer('rect','Franja acento',120,165,260,20,{color:'#62c8ef'}),layer('text','Tema',120,220,850,120,{text:'DOCUMENTAL Tecmilenio',fontSize:46,weight:800,color:'#9edbff'}),layer('text','Título',110,365,1100,380,{text:'LA GRAN\nIDEA',fontSize:153,weight:900,color:'#ffffff'}),layer('text','Descripción',125,805,900,110,{text:'Una historia que merece ser contada.',fontSize:42,weight:500,color:'#d3e7ff'})],flow:[{id:uid(),type:'prompt',prompt:'Retrato cinematográfico con luz azul para miniatura documental 16:9'},{id:uid(),type:'image',prompt:'Genera el sujeto principal dejando espacio para texto a la izquierda'},{id:uid(),type:'compose',prompt:'Componer miniatura'}]};
    if(key==='poster')return {version:1,name:'Cartel institucional',width:1080,height:1920,background:'#101d42',layers:[
      layer('rect','Fondo degradado',0,0,1080,1920,{color:'#0b214c',gradient:'#6549c3',locked:true}),layer('circle','Luz violeta',380,160,810,810,{color:'#a092ee',opacity:.45}),layer('rect','Bloque visual',130,680,820,670,{color:'#b9d0ff',opacity:.22,radius:50}),layer('text','Marca',100,145,760,95,{text:'Tecmilenio  /  CULTURA',fontSize:43,weight:800,color:'#abd8ff'}),layer('text','Título',85,340,930,280,{text:'EL FUTURO\nEMPIEZA AQUÍ',fontSize:92,weight:900,color:'#ffffff'}),layer('rect','Barra clara',105,1510,870,5,{color:'#c3d6ff'}),layer('text','Cierre',105,1575,875,205,{text:'Ideas que conectan\na nuestra comunidad.',fontSize:56,weight:600,color:'#f0edff'})],flow:[{id:uid(),type:'prompt',prompt:'Cartel institucional Tecmilenio, tecnología humana, tonos azules y violeta'},{id:uid(),type:'image',prompt:'Imagen vertical con espacio para titular'},{id:uid(),type:'compose',prompt:'Componer cartel'}]};
    return {version:1,name:'Publicación creativa',width:1080,height:1080,background:'#e9f6ff',layers:[
      layer('rect','Fondo claro',0,0,1080,1080,{color:'#e9f6ff',locked:true}),layer('circle','Círculo azul',590,135,500,500,{color:'#52a7d9'}),layer('circle','Círculo violeta',680,680,340,340,{color:'#6958d7',opacity:.86}),layer('rect','Tarjeta',90,230,615,620,{color:'#ffffff',opacity:.92,radius:40}),layer('text','Etiqueta',130,315,450,65,{text:'ESTUDIO Tecmilenio',fontSize:32,weight:800,color:'#2866ae'}),layer('text','Mensaje',120,430,605,290,{text:'IMAGINA.\nCREA.',fontSize:93,weight:900,color:'#163e79'}),layer('text','Firma',130,780,450,75,{text:'Tu idea empieza aquí ✦',fontSize:28,weight:600,color:'#356aab'})],flow:[{id:uid(),type:'prompt',prompt:'Imagen creativa cuadrada para redes de Tecmilenio'},{id:uid(),type:'image',prompt:'Crea un elemento visual aislado, limpio y luminoso'},{id:uid(),type:'compose',prompt:'Componer publicación'}]};
  }
  let doc = initial();
  const layerBlocks=window.UnesLayerBlocks?.create({env:window,getDocument:()=>doc,getSelection:()=>[...selectedIds],select:chooseLayers,
    update:(ids,patch)=>mutate(()=>{for(const id of ids){const l=doc.layers.find(l=>l.id===id);if(l)Object.assign(l,patch)}}),
    writeText:writeTextContent,canEdit:()=>!runController&&!inlineEdit&&!drag,
    edit:id=>{const l=doc.layers.find(l=>l.id===id);if(!l||l.locked)return;if(l.type==='text')startTextEditing(id);else{chooseLayers([id],{individual:true});inspector('properties');}},
    focus:()=>window.UnesEditor.zoomSelection(),bindDrag:makeDraggable,bindDrop:bindLayerDrop});
  const validDoc = Core.validProject;
  function toast(message){const el=$('#toast');el.textContent=message;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),3000)}
  function snapshot(){colorSession=null;history.capture(doc)}
  function persist(){
    const revision = ++saveRevision;
    $('#saveState').textContent='Guardando…';
    return window.UnesStore.save(doc).then(result=>{if(revision===saveRevision){$('#saveState').textContent=result?.message||'Guardado en este equipo';if(result?.error)toast(result.error)}return result;}).catch(error=>{if(revision===saveRevision){$('#saveState').textContent='Descarga JSON para guardar';toast('No se pudo guardar. Descarga una copia JSON.')}return {error:error?.message||'No se pudo guardar. Descarga una copia JSON.'};});
  }
  function commit(){persist();render()}
  function active(){return doc.layers.find(l=>l.id===selected)}
  function selectedLayers(){return doc.layers.filter(l=>selectedIds.has(l.id))}
  function chooseLayers(ids,options={}){
    if(inlineEdit)return;
    const requested=new Set(ids),eligible=doc.layers.filter(l=>(options.includeHidden||l.visible)&&(options.includeLocked||!l.locked));
    const groups=new Set(options.individual?[]:eligible.filter(l=>requested.has(l.id)).map(l=>l.groupId).filter(Boolean));
    selectedIds=new Set(eligible.filter(l=>requested.has(l.id)||groups.has(l.groupId)).map(l=>l.id));selected=[...selectedIds].at(-1)||null;
    renderCanvas();renderLayers();renderProperties();
  }
  function resetSelection(id=null){selected=id;const group=doc.layers.find(l=>l.id===id)?.groupId;selectedIds=new Set(group?doc.layers.filter(l=>l.groupId===group).map(l=>l.id):id?[id]:[])}
  function toggleSelection(id){const l=doc.layers.find(x=>x.id===id),ids=l?.groupId?doc.layers.filter(x=>x.groupId===l.groupId).map(x=>x.id):[id];if(ids.every(x=>selectedIds.has(x))){ids.forEach(x=>selectedIds.delete(x));selected=[...selectedIds].at(-1)||null}else{ids.forEach(x=>selectedIds.add(x));selected=id}}
  function movementLocked(){return selectedLayers().some(l=>l.locked||l.positionLocked)}
  function add(type,src,name,{centerAt,outsidePage=false,...options}={}){const base={id:uid(),type,name:name||types[type],x:Math.round(doc.width*.35),y:Math.round(doc.height*.3),w:Math.round(doc.width*.3),h:Math.round(doc.height*.25),opacity:1,visible:true,locked:false,color:'#2563eb'};
    if(type==='text')Object.assign(base,{text:'Tu texto aquí',color:'#14264c',fontSize:Math.round(doc.width*.052),weight:800,w:Math.round(doc.width*.45),h:Math.round(doc.height*.18)});
    if(type==='circle')base.h=base.w;
    if(type==='image'||type==='video')Object.assign(base,{src,w:Math.round(doc.width*.42),h:Math.round(doc.height*.42)});
    Object.assign(base,options);
    if(outsidePage)Object.assign(base,parkIcon(centerAt));
    else if(centerAt)Object.assign(base,dropPlacement(base,centerAt));
    snapshot();doc.layers.push(base);resetSelection(base.id);commit();inspector('properties');
    if(outsidePage)document.querySelector('.design-layer.selected')?.scrollIntoView?.({block:'nearest',inline:'nearest'});
    toast(outsidePage?'Icono guardado fuera del lienzo':'Capa agregada');}
  function parkIcon(point){
    const size=Math.max(1,Math.round(Math.min(doc.width,doc.height)*.18)),gap=Math.max(12,Math.round(size*.14));
    if(point){
      let x=Math.round(point.x-size/2),y=Math.round(point.y-size/2);
      if(point.x<0)x=Math.min(x,-size-gap);
      else if(point.x>doc.width)x=Math.max(x,doc.width+gap);
      if(point.y<0)y=Math.min(y,-size-gap);
      else if(point.y>doc.height)y=Math.max(y,doc.height+gap);
      return{x:Math.max(-32768,Math.min(32768,x)),y:Math.max(-32768,Math.min(32768,y)),w:size,h:size};
    }
    const step=size+gap,rows=Math.max(1,Math.floor(doc.height/step));
    const columns=Math.max(0,1+Math.floor((32768-doc.width-gap)/step));
    for(let index=0;index<columns*rows;index++){
      const x=doc.width+gap+Math.floor(index/rows)*step,y=gap+(index%rows)*step;
      if(!doc.layers.some(l=>l.x<x+size&&l.x+l.w>x&&l.y<y+size&&l.y+l.h>y))return{x,y,w:size,h:size};
    }
    throw Error('Mueve algunos iconos del área de trabajo para dejar espacio.');
  }
  function mutate(fn){snapshot();fn();commit()}
  function layerAction(action){
    if(runController||inlineEdit||drag||layerBlocks?.editing)throw Error('Termina primero la edición o generación activa.');
    const next=window.UnesLayerActions.change(doc,[...selectedIds],action);
    if(JSON.stringify(next)===JSON.stringify(doc))return false;
    mutate(()=>{doc=next});
    return true;
  }
  function normalizeEditedText(value){let text=String(value).replace(/\r/g,'').slice(0,10000);if(/[\uD800-\uDBFF]$/.test(text))text=text.slice(0,-1);return text;}
  function editedTextRuns(layer,text){
    if(!layer.textRuns?.length)return undefined;
    const before=layer.text||'';let start=0,suffix=0;
    while(start<before.length&&start<text.length&&before[start]===text[start])start++;
    if(start>0&&/[\uD800-\uDBFF]/.test(before[start-1])&&/[\uDC00-\uDFFF]/.test(before[start]||''))start--;
    while(suffix<before.length-start&&suffix<text.length-start&&before[before.length-1-suffix]===text[text.length-1-suffix])suffix++;
    if(suffix>0&&/[\uDC00-\uDFFF]/.test(before[before.length-suffix])&&/[\uD800-\uDBFF]/.test(before[before.length-suffix-1]||''))suffix--;
    const oldEnd=before.length-suffix,newEnd=text.length-suffix,delta=text.length-before.length;
    const keys=['color','weight','italic','underline'],style=run=>Object.fromEntries(keys.filter(key=>run[key]!==undefined).map(key=>[key,run[key]])),runs=[];
    for(const run of layer.textRuns){
      const end=Math.min(run.end,start);if(end>run.start)runs.push({...style(run),start:run.start,end});
      const after=Math.max(run.start,oldEnd),limit=Math.min(run.end,before.length);if(limit>after)runs.push({...style(run),start:after+delta,end:limit+delta});
    }
    if(newEnd>start){
      const source=layer.textRuns.find(run=>run.start<=start&&run.end>start)||layer.textRuns.find(run=>run.start<start&&run.end===start);
      if(source)runs.push({...style(source),start,end:newEnd});
    }
    runs.sort((a,b)=>a.start-b.start);
    const merged=[];for(const run of runs){const previous=merged.at(-1);if(previous&&previous.end===run.start&&keys.every(key=>previous[key]===run[key]))previous.end=run.end;else merged.push(run);}
    return merged.length?merged:undefined;
  }
  function writeTextContent(id,value,expected){
    const layer=doc.layers.find(layer=>layer.id===id);
    if(!layer||layer.type!=='text'||layer.locked)throw Error('Selecciona una capa de texto desbloqueada.');
    if(expected!==undefined&&layer.text!==expected)throw Error('El texto cambió durante la edición. Vuelve a abrirlo para conservar la versión actual.');
    const text=normalizeEditedText(value);if(text===layer.text)return false;
    const textRuns=editedTextRuns(layer,text),next={...layer,text};if(textRuns)next.textRuns=textRuns;else delete next.textRuns;
    if(!validDoc({...doc,layers:doc.layers.map(item=>item.id===id?next:item)}))throw Error('El texto supera los límites del proyecto.');
    mutate(()=>{layer.text=text;if(textRuns)layer.textRuns=textRuns;else delete layer.textRuns;});return true;
  }
  function pageBackgroundLayer(page=doc){return page.layers.find(l=>l.visible&&l.type==='rect'&&l.x<=0&&l.y<=0&&l.x+l.w>=page.width&&l.y+l.h>=page.height&&(l.isBackground||/^fondo\b/i.test(l.name)))}
  function setColor(target,value,final=false){
    let color;try{color=Core.property('color',value).toLowerCase()}catch(err){toast(err.message);return false}
    const background=target==='background',l=background?pageBackgroundLayer():doc.layers.find(x=>x.id===target);
    if(!background&&(!l||!['text','rect','circle'].includes(l.type)))return false;
    if(!background&&l.locked){toast('Desbloquea la capa para cambiar su color.');return false}
    const key=background?'background':l.id;
    const changed=background?(doc.background!==color||l&&(l.color!==color||l.gradient)):(l.color!==color||l.gradient);
    if(changed){if(colorSession!==key){snapshot();colorSession=key}if(background)doc.background=color;if(l){l.color=color;delete l.gradient}renderCanvas();renderLayers();renderQuickToolbar();const propertyColor=$('.properties input[aria-label="COLOR"]');if(propertyColor&&active())propertyColor.value=active().color;$('#undoBtn').disabled=!history.canUndo;$('#redoBtn').disabled=!history.canRedo;window.dispatchEvent(new Event('unes:document'))}
    clearTimeout(colorSaveTimer);
    if(final){if(changed||colorSession===key)persist();colorSession=null}else if(changed)colorSaveTimer=setTimeout(persist,250);
    return !!changed;
  }
  const DRAG_TYPE='application/x-tecmi-designer';let draggedPayload=null;
  function dragPayload(event){try{return JSON.parse(event.dataTransfer.getData(DRAG_TYPE)||'null')||draggedPayload}catch{return draggedPayload}}
  function makeDraggable(node,payload,enabled=true){
    node.draggable=enabled;if(!enabled)return;
    node.addEventListener('dragstart',event=>{if(!event.dataTransfer)return;draggedPayload=payload;event.dataTransfer.effectAllowed=['layer','flow'].includes(payload.kind)?'move':'copy';event.dataTransfer.setData(DRAG_TYPE,JSON.stringify(payload));event.dataTransfer.setData('text/plain','Tecmilenio Designer');document.body.classList.add('dragging');node.classList.add('drag-source')});
    node.addEventListener('dragend',clearDropIndicators);
  }
  function clearDropIndicators(){draggedPayload=null;document.body.classList.remove('dragging');$('#stageWrap').classList.remove('drop-active');$('#flowCards').classList.remove('drop-active');$$('.drag-source,.drop-before,.drop-after').forEach(n=>n.classList.remove('drag-source','drop-before','drop-after'))}
  function dropPlacement(l,point){return {x:Math.round(Math.max(0,Math.min(doc.width-l.w,point.x-l.w/2))),y:Math.round(Math.max(0,Math.min(doc.height-l.h,point.y-l.h/2)))}}
  function dropPoint(event,unclamped=false){
    const rect=$('#artboard').getBoundingClientRect(),x=(event.clientX-rect.left)/scale,y=(event.clientY-rect.top)/scale;
    return unclamped?{x,y}:{x:Math.max(0,Math.min(doc.width,x)),y:Math.max(0,Math.min(doc.height,y))};
  }
  function moveLayer(sourceId,targetId,before){
    const source=doc.layers.find(l=>l.id===sourceId);if(!source||source.locked||sourceId===targetId)return;
    mutate(()=>{doc.layers.splice(doc.layers.indexOf(source),1);const target=doc.layers.findIndex(l=>l.id===targetId);doc.layers.splice(target+(before?1:0),0,source);resetSelection(source.id)});
  }
  function moveFlow(sourceId,targetId,before){
    if(runController||sourceId===targetId)return;const source=doc.flow.find(b=>b.id===sourceId);if(!source)return;
    mutate(()=>{doc.flow.splice(doc.flow.indexOf(source),1);const target=targetId?doc.flow.findIndex(b=>b.id===targetId):doc.flow.length;doc.flow.splice(targetId?target+(before?0:1):target,0,source)});
  }
  function bindLayerDrop(row,targetId){
    row.addEventListener('dragover',event=>{if(dragPayload(event)?.kind!=='layer')return;event.preventDefault();event.stopPropagation();event.dataTransfer.dropEffect='move';const rect=row.getBoundingClientRect(),before=event.clientY<rect.top+rect.height/2;row.classList.toggle('drop-before',before);row.classList.toggle('drop-after',!before)});
    row.addEventListener('dragleave',()=>row.classList.remove('drop-before','drop-after'));
    row.addEventListener('drop',event=>{const payload=dragPayload(event);if(payload?.kind!=='layer')return;event.preventDefault();event.stopPropagation();event.dataTransfer.dropEffect='move';const rect=row.getBoundingClientRect();moveLayer(payload.id,targetId,event.clientY<rect.top+rect.height/2);clearDropIndicators()});
  }
  function bindFlowDrop(card,targetId){
    card.addEventListener('dragover',event=>{const kind=dragPayload(event)?.kind;if(!['flow','block'].includes(kind))return;event.preventDefault();event.stopPropagation();event.dataTransfer.dropEffect=kind==='flow'?'move':'copy';const rect=card.getBoundingClientRect();card.classList.toggle('drop-before',event.clientX<rect.left+rect.width/2);card.classList.toggle('drop-after',event.clientX>=rect.left+rect.width/2)});
    card.addEventListener('dragleave',()=>card.classList.remove('drop-before','drop-after'));
    card.addEventListener('drop',event=>{const payload=dragPayload(event);if(!['flow','block'].includes(payload?.kind))return;event.preventDefault();event.stopPropagation();const rect=card.getBoundingClientRect(),before=event.clientX<rect.left+rect.width/2;if(payload.kind==='flow')moveFlow(payload.id,targetId,before);else insertBlock(payload.type,targetId,before);clearDropIndicators()});
  }
  function insertBlock(type,targetId,before=false){if(runController||!blockMeta[type])return;mutate(()=>{const target=targetId?doc.flow.findIndex(b=>b.id===targetId):doc.flow.length;doc.flow.splice(targetId?target+(before?0:1):target,0,{id:uid(),type,prompt:''})});toast('Bloque agregado');}
  function applyTemplate(key){if(runController){toast('Cancela el flujo antes de cambiar de plantilla.');return}if(!['thumbnail','poster','social'].includes(key))return;if(doc.layers.length&&!confirm('¿Usar esta plantilla? Podrás recuperar tu diseño con Deshacer.'))return;snapshot();doc=template(key);resetSelection();zoom=1;commit();switchPanel('elements');toast('Plantilla lista para editar')}
  function textPreset(kind){return {title:{text:'Agrega un título',fontSize:Math.round(doc.width*.068),weight:900},subtitle:{text:'Agrega un subtítulo',fontSize:Math.round(doc.width*.038),weight:700},body:{text:'Agrega un texto de cuerpo',fontSize:Math.round(doc.width*.023),weight:500}}[kind]}
  function render(){renderCanvas();renderLayers();renderProperties();renderFlow();renderAssets();$('#projectName').value=doc.name;$('#docWidth').value=doc.width;$('#docHeight').value=doc.height;$('#canvasDimensions').textContent=`${doc.width} × ${doc.height} px`;$('#documentInfo').innerHTML=`<div>Formato <b>${doc.width} × ${doc.height} px</b></div><div>Capas <b>${doc.layers.length}</b></div><div>Bloques <b>${doc.flow.length}</b></div>`;$('#undoBtn').disabled=!history.canUndo;$('#redoBtn').disabled=!history.canRedo;window.dispatchEvent(new Event('unes:document'))}
  let fittedPage;
  function fit(){
    const wrap=$('#stageWrap'),board=$('#artboard'),pasteboard=$('#pasteboard');
    const old=board.getBoundingClientRect(),w=Math.max(250,wrap.clientWidth-70),h=Math.max(200,wrap.clientHeight-55);
    scale=Math.min(w/doc.width,h/doc.height,1)*zoom;
    const width=doc.width*scale,height=doc.height*scale,page=doc.pageId||'page-1';
    $('#zoomLabel').textContent=Math.round(zoom*100)+'%';
    board.style.width=width+'px';board.style.height=height+'px';
    const visible=doc.layers.filter(layer=>layer.visible),bounds=visible.length?Core.visualBounds(visible):{x:0,y:0,w:doc.width,h:doc.height};
    const left=Math.ceil(Math.max(0,-bounds.x)*scale),right=Math.ceil(Math.max(0,bounds.x+bounds.w-doc.width)*scale);
    const top=Math.ceil(Math.max(0,-bounds.y)*scale),bottom=Math.ceil(Math.max(0,bounds.y+bounds.h-doc.height)*scale);
    pasteboard.style.padding=[top,right,bottom,left].map(value=>(value+8)+'px').join(' ');
    const placed=board.getBoundingClientRect();
    if(fittedPage?.page===page&&fittedPage.width===width&&fittedPage.height===height){
      wrap.scrollLeft+=placed.left-old.left;wrap.scrollTop+=placed.top-old.top;
    }else if(!fittedPage||fittedPage.page!==page){
      const view=wrap.getBoundingClientRect();
      wrap.scrollLeft+=placed.left+(width-wrap.clientWidth)/2-view.left;
      wrap.scrollTop+=placed.top+(height-wrap.clientHeight)/2-view.top;
    }
    fittedPage={page,width,height};
    window.dispatchEvent(new CustomEvent('unes:view',{detail:{zoom,scale}}));
  }
  function renderCanvas(){
    if(inlineEdit)return;fit();$('#artboard').style.background=doc.background;$('#artboard').classList.toggle('show-grid',grid);
    $$('.resize-handle,.selection-frame').forEach(node=>node.remove());
    layerRenderer.render($('#layerSurface'),doc.layers,scale,selectedIds,previewEffectIds);previewEffectIds.clear();renderSelectionHandles();
  }
  const paintLayerEffects=(node,layer)=>layerRenderer.paintEffects(node,layer,scale);
  let previewEffectIds=new Set();
  function previewFill(changes=[]){if(inlineEdit||drag)throw Error('Termina primero la edición del lienzo.');const patches=new Map(changes.map(({id,patch})=>{const l=doc.layers.find(l=>l.id===id);if(!l||l.locked||!['text','rect','circle'].includes(l.type)||Object.keys(patch).some(k=>!['color','gradient','gradientOptions','opacity'].includes(k)))throw Error('Selecciona texto o formas desbloqueadas.');return[id,patch]}));const next={...doc,layers:doc.layers.map(l=>patches.has(l.id)?{...l,...patches.get(l.id)}:l)};if(!validDoc(next))throw Error('Revisa el relleno.');layerRenderer.render($('#layerSurface'),next.layers,scale,selectedIds);}
  function previewEffects(changes=[]){
    const patches=new Map();for(const {id,patch} of changes){const l=doc.layers.find(l=>l.id===id);if(!l||l.locked||Object.keys(patch).some(k=>!['outline','shadow','textCurve'].includes(k)))throw Error('Selecciona capas desbloqueadas.');patches.set(id,patch)}const next={...doc,layers:doc.layers.map(l=>patches.has(l.id)?{...l,...patches.get(l.id)}:l)};if(!validDoc(next))throw Error('Revisa los valores.');const nodes=new Map($$('.design-layer').map(n=>[n.dataset.id,n]));for(const id of new Set([...previewEffectIds,...patches.keys()])){const node=nodes.get(id),l=next.layers.find(l=>l.id===id);if(node&&l)paintLayerEffects(node,l)}previewEffectIds=new Set(patches.keys());
  }
  function renderSelectionHandles(){
    $$('.resize-handle,.selection-frame').forEach(el=>el.remove());
    const layers=selectedLayers();if(!layers.length||movementLocked()||inlineEdit)return;
    let parent;
    if(layers.length===1)parent=$$('.design-layer').find(el=>el.dataset.id===selected);
    else{const b=Core.selectionBounds(layers);parent=document.createElement('div');parent.className='selection-frame';parent.dataset.id=selected;Object.assign(parent.style,{left:b.x*scale+'px',top:b.y*scale+'px',width:b.w*scale+'px',height:b.h*scale+'px'});$('#layerSurface').append(parent)}
    if(!parent)return;
    for(const [direction,title] of [['se','Escalar proporcionalmente'],['e','Estirar ancho'],['s','Estirar alto'],['rotate','Rotar (Shift: pasos de 15°)']]){const handle=document.createElement('div');handle.className='resize-handle resize-'+direction;handle.dataset.direction=direction;handle.title=title;handle.setAttribute('aria-label',title);if(direction==='rotate'&&layers.length===1){const l=layers[0],frame=document.createElement('div');frame.className='selection-frame rotation-frame';frame.dataset.id=l.id;Object.assign(frame.style,{left:l.x*scale+'px',top:l.y*scale+'px',width:l.w*scale+'px',height:l.h*scale+'px',transform:'rotate('+(l.rotation||0)+'deg)'});frame.append(handle);$('#layerSurface').append(frame)}else parent.append(handle)}
  }
  function renderLayers(){if(layerBlocks){layerBlocks.render();return;}const list=$('#layerList');list.replaceChildren();$('#layerCount').textContent=doc.layers.length;[...doc.layers].reverse().forEach(l=>{const row=document.createElement('div');row.className='layer-row'+(selectedIds.has(l.id)?' selected':'');row.dataset.id=l.id;const thumb=document.createElement('div');thumb.className='layer-thumb';if(l.type==='image'){const img=document.createElement('img');img.src=l.src;img.alt='';thumb.append(img)}else{thumb.textContent={text:'T',rect:'▭',circle:'●',video:'▶'}[l.type];if(['rect','circle'].includes(l.type))thumb.style.color=l.color}const detail=document.createElement('div');detail.className='layer-detail';const b=document.createElement('b');b.textContent=l.name;const small=document.createElement('small');small.textContent=(l.groupId?'Grupo · ':'')+types[l.type]+' · '+Math.round(l.w)+' × '+Math.round(l.h);detail.append(b,small);const eye=document.createElement('button');eye.title=l.visible?'Ocultar':'Mostrar';eye.textContent=l.visible?'◉':'◌';eye.onclick=e=>{e.stopPropagation();mutate(()=>l.visible=!l.visible)};const lock=document.createElement('button');lock.title=l.locked?'Desbloquear':'Bloquear';lock.textContent=l.locked?'▣':'♧';lock.onclick=e=>{e.stopPropagation();mutate(()=>l.locked=!l.locked)};row.append(thumb,detail,eye,lock);row.onclick=e=>{if(e.shiftKey)toggleSelection(l.id);else resetSelection(l.id);render();inspector('properties')};makeDraggable(row,{kind:'layer',id:l.id},!l.locked);bindLayerDrop(row,l.id);list.append(row)})}
  function renderProperties(){const root=$('#propertiesContent');root.replaceChildren();const l=active();renderQuickToolbar();window.dispatchEvent(new CustomEvent('unes:selection'));if(selectedIds.size>1){root.innerHTML='<div class="property-empty">Varias capas seleccionadas. Muévelas, duplícalas o elimínalas juntas.</div>';return}if(!l){root.innerHTML='<div class="property-empty">Selecciona una capa para editarla.</div>';return}const form=document.createElement('div');form.className='properties';root.append(form);function input(label,key,type='text',extra={}){const wrapper=document.createElement('div'),lab=document.createElement('label'),field=document.createElement(type==='textarea'?'textarea':'input');lab.textContent=label;if(type!=='textarea')field.type=type;field.value=l[key]??'';Object.assign(field,extra);field.disabled=l.locked||(l.positionLocked&&['x','y','w','h','rotation'].includes(key));field.setAttribute('aria-label',label);field.onchange=()=>{if(l.locked||(l.positionLocked&&['x','y','w','h','rotation'].includes(key))){toast('Desbloquea la posición para editarla.');return}try{const val=Core.property(key,field.value);mutate(()=>{l[key]=val;if(l.qr&&['w','h'].includes(key)){l.w=l.h=val}if(key==='color')delete l.gradient})}catch(err){toast(err.message)}};if(type==='color'){field.oninput=()=>setColor(l.id,field.value);field.onchange=()=>setColor(l.id,field.value,true);field.onblur=()=>setColor(l.id,field.value,true)}wrapper.append(lab,field);form.append(wrapper);return wrapper}input('NOMBRE','name');if(l.type==='text')input('CONTENIDO','text','textarea');const a=input('POSICIÓN X','x','number'),b=input('POSICIÓN Y','y','number');const pair=document.createElement('div');pair.className='prop-pair';pair.append(a,b);form.append(pair);const w=input('ANCHO','w','number'),h=input('ALTO','h','number');const pair2=document.createElement('div');pair2.className='prop-pair';pair2.append(w,h);form.append(pair2);if(['text','rect','circle'].includes(l.type))input('COLOR','color','color');if(l.type==='text'){input('TAMAÑO DE FUENTE','fontSize','number',{min:'8'});input('PESO (400–900)','weight','number',{min:'400',max:'900',step:'100'})}input('ROTACIÓN (°)','rotation','number',{min:'-360',max:'360'});if(l.type==='rect')input('RADIO DE ESQUINAS','radius','number',{min:'0'});input('OPACIDAD (0–1)','opacity','range',{min:'0',max:'1',step:'.05'});
    const selectField=(title,key,options)=>{const label=document.createElement('label');label.textContent=title;const select=document.createElement('select');select.disabled=l.locked;select.setAttribute('aria-label',title);options.forEach(([value,text])=>{const o=document.createElement('option');o.value=value;o.textContent=text;select.append(o)});select.value=l[key]||options[0][0];select.onchange=()=>mutate(()=>{l[key]=select.value;if(key==='fit')delete l.crop});form.append(label,select)};
    if(l.type==='text')selectField('ALINEACIÓN DE TEXTO','textAlign',[['left','Izquierda'],['center','Centro'],['right','Derecha']]);
    if(l.type==='image'||l.type==='video')selectField('ENCUADRE','fit',[['cover','Rellenar (recorte)'],['contain','Imagen completa']]);
    const alignLabel=document.createElement('label');alignLabel.textContent='ALINEAR AL LIENZO';const alignButtons=document.createElement('div');alignButtons.className='align-grid';[['left','Izq.'],['center','Centro'],['right','Der.'],['top','Arriba'],['middle','Medio'],['bottom','Abajo']].forEach(([action,title])=>{const button=document.createElement('button');button.textContent=title;button.disabled=l.locked||l.positionLocked;button.onclick=()=>{if(l.locked||l.positionLocked)return;mutate(()=>Object.assign(l,Core.align(l,doc.width,doc.height,action)))};alignButtons.append(button)});form.append(alignLabel,alignButtons);
  }
  function renderQuickToolbar(){const l=active(),multiple=selectedIds.size>1;$('#backgroundColor').value=pageBackgroundLayer()?.color||doc.background;$('#selectionToolbar').hidden=!l;$('#applyScale').disabled=!l||movementLocked();$('#applyArrange').disabled=!l||movementLocked();$('#selectionScale').disabled=!l||movementLocked();$('#uploadFontBtn').hidden=false;$('#groupBtn').disabled=selectedIds.size<2||selectedLayers().some(x=>x.locked);$('#ungroupBtn').disabled=!selectedLayers().some(x=>x.groupId)||selectedLayers().some(x=>x.locked);if(!l)return;$('#quickFamilyWrap').hidden=multiple||l.type!=='text';$('#quickFamily').value=Core.fontFamily(l.fontFamily);$('#quickFamily').disabled=!!l.locked;const targets=selectedLayers();const sh=l.shadow||{enabled:false,color:'#172554',opacity:.3,blur:16,x:8,y:8};$('#shadowEnabled').checked=sh.enabled;for(const key of ['color','opacity','blur','x','y'])$('#shadow'+key[0].toUpperCase()+key.slice(1)).value=key==='opacity'?sh[key]*100:sh[key];$('#applyShadow').disabled=$('#removeShadow').disabled=targets.every(x=>x.locked);$('#quickOpacity').value=targets.every(x=>x.opacity===l.opacity)?Math.round(l.opacity*100):'';$('#quickOpacity').disabled=targets.every(x=>x.locked);const positionLocked=targets.every(x=>x.positionLocked||x.locked);$('#quickPositionLock').textContent=positionLocked?'Desbloquear posición':'Bloquear posición';$('#quickPositionLock').setAttribute('aria-pressed',String(positionLocked));$('#quickPositionLock').disabled=targets.every(x=>x.locked);$('#selectionType').textContent=multiple?selectedIds.size+' capas seleccionadas':l.name;const hasColor=!multiple&&['text','rect','circle'].includes(l.type);$('#quickColor').parentElement.hidden=!hasColor;if(hasColor)$('#quickColor').value=l.color||'#2563eb';$('#quickFontWrap').hidden=multiple||l.type!=='text';if(!multiple&&l.type==='text')$('#quickFont').value=Math.round(l.fontSize||50);$('#quickDelete').disabled=!selectedLayers().some(x=>!x.locked);$('#quickColor').disabled=!!l.locked;$('#quickFont').disabled=!!l.locked;$('#quickForward').disabled=multiple||!!l.locked}
  function renderFlow(){
    const root=$('#flowCards');root.replaceChildren();
    doc.flow.forEach((block,index)=>{
      const meta=blockMeta[block.type];const card=document.createElement('div');card.className='flow-card';
      const head=document.createElement('div');head.className='flow-card-head';head.innerHTML=`<span class="catalog-icon ${meta.color}">${meta.glyph}</span><b>${meta.name}</b>`;
      const move=(delta)=>{if(runController)return;const next=index+delta;if(next<0||next>=doc.flow.length)return;mutate(()=>{doc.flow.splice(index,1);doc.flow.splice(next,0,block)})};
      [['←','Mover bloque antes',()=>move(-1)],['→','Mover bloque después',()=>move(1)],['×','Quitar bloque',()=>{if(!runController)mutate(()=>doc.flow.splice(index,1))}]].forEach(([glyph,title,action])=>{const b=document.createElement('button');b.textContent=glyph;b.title=title;b.setAttribute('aria-label',title);b.onclick=action;b.disabled=!!runController;head.append(b)});
      makeDraggable(head,{kind:'flow',id:block.id},!runController);bindFlowDrop(card,block.id);
      const prompt=document.createElement('textarea');prompt.placeholder='Describe la instrucción…';prompt.value=block.prompt;prompt.maxLength=8000;prompt.setAttribute('aria-label','Instrucción de '+meta.name);prompt.disabled=!!runController;prompt.onchange=()=>mutate(()=>block.prompt=prompt.value);
      card.append(head,prompt);
      if(['prompt','image','edit','video'].includes(block.type)){
        const connected=window.UnesBackend?.available;
        if(connected){
          const catalog=window.UnesBackend.providers.filter(p=>p.models.some(m=>m.types.includes(block.type)));
          const provider=document.createElement('select');provider.className='block-source';provider.setAttribute('aria-label','Proveedor');
          if(block.type==='prompt'){const manual=document.createElement('option');manual.value='';manual.textContent='Instrucción manual';provider.append(manual);}
          for(const item of catalog){const option=document.createElement('option');option.value=item.id;option.textContent=item.name+(item.configured?'':' · sin clave');option.disabled=!item.configured;provider.append(option);}
          const chosen=block.provider==='server'?'aihorde':block.provider||(block.type==='prompt'?'':block.type==='video'?'google':'aihorde');
          provider.value=chosen;provider.disabled=!!runController;
          provider.onchange=()=>mutate(()=>{block.provider=provider.value||undefined;block.model='';});card.append(provider);
          const models=catalog.find(p=>p.id===chosen)?.models.filter(m=>m.types.includes(block.type))||[];
          if(chosen){const model=document.createElement('select');model.className='block-model';model.setAttribute('aria-label','Modelo para '+meta.name);
            models.forEach(item=>{const option=document.createElement('option');option.value=item.id;option.textContent=item.name;model.append(option);});
            if(block.model)model.value=block.model;model.disabled=!!runController;model.onchange=()=>mutate(()=>block.model=model.value);card.append(model);}
        }else if(block.type!=='prompt'){
          const model=document.createElement('input');model.className='block-model';model.placeholder='Modelo: stable_diffusion';model.value=block.model||'';model.maxLength=199;model.setAttribute('aria-label','Modelo para '+meta.name);model.onchange=()=>mutate(()=>block.model=model.value.trim());card.append(model);
        }
        if(['edit','video'].includes(block.type)){const select=document.createElement('select');select.className='block-source';select.setAttribute('aria-label','Capa de origen');const first=document.createElement('option');first.value='';first.textContent='Origen: resultado anterior / selección';select.append(first);doc.layers.filter(l=>l.type==='image').forEach(l=>{const o=document.createElement('option');o.value=l.id;o.textContent=l.name;select.append(o)});select.value=block.sourceId||'';select.disabled=!!runController;select.onchange=()=>mutate(()=>block.sourceId=select.value);card.append(select);}
      }
      const foot=document.createElement('div');foot.className='flow-card-footer';const status=document.createElement('span');status.textContent=blockStates.get(block.id)||(['image','edit'].includes(block.type)&&(block.provider||'aihorde')==='aihorde'?'Prueba gratis · compartida':['image','edit','video'].includes(block.type)?(window.UnesBackend?.available?'Listo · servidor':'API pendiente'):block.type==='compose'?'Salida: imagen':'Entrada: texto');status.className='block-state';const run=document.createElement('button');run.textContent=block.type==='compose'?'Exportar':'Ejecutar';run.disabled=!!runController||(window.UnesBackend?.available&&block.type!=='compose'&&(block.type!=='prompt'||block.provider)&&!window.UnesBackend.providers.find(p=>p.id===(block.provider==='server'?'aihorde':block.provider||(block.type==='video'?'google':'aihorde')))?.configured);run.onclick=()=>runBlock(block);foot.append(status,run);card.append(foot);root.append(card);
    });
    const addBtn=document.createElement('button');addBtn.className='flow-add';addBtn.innerHTML='<span>＋</span>Agregar bloque';addBtn.onclick=()=>switchPanel('ai');root.append(addBtn);
    $('#cancelFlowBtn').hidden=!runController;$('#runFlowBtn').disabled=!!runController;
  }
  function renderAssets(){const root=$('#assetList');root.replaceChildren();doc.layers.filter(l=>l.type==='image'||l.type==='video').forEach(l=>{const item=document.createElement('button');const media=document.createElement(l.type==='image'?'img':'video');media.src=l.src;media.alt=l.name;const title=document.createElement('span');title.textContent=l.name;item.append(media,title);item.onclick=()=>{resetSelection(l.id);render();inspector('properties')};makeDraggable(item,{kind:'asset',id:l.id});root.append(item)});if(!root.children.length)root.innerHTML='<p style="color:rgb(var(--tecmi-ui-green-500));font-size:11px;line-height:1.5">Todavía no hay archivos en este diseño.</p>'}
  function switchPanel(name){document.body.classList.add('library-open');$$('.rail-item[data-panel]').forEach(b=>b.classList.toggle('active',b.dataset.panel===name));$$('.panel-view').forEach(v=>v.classList.toggle('active',v.id==='panel-'+name))}
  function inspector(name){
    const panel=$('.inspector');
    for(const button of panel.querySelectorAll('[data-inspector]')){
      const active=button.dataset.inspector===name;
      button.classList.toggle('active',active);
      button.setAttribute('aria-pressed',String(active));
      $('#'+button.dataset.inspector+'Pane').hidden=!active;
    }
    panel.scrollTop=0;
  }
  function download(blob,name){if(window.UnesNativeFiles)return window.UnesNativeFiles.save(blob,name);const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.append(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},3000);return {name};}
  async function exportPng(format='png',transparent=false,exportDoc=doc,raw=false,keepBackgroundLayers=false){
    if(typeof format!=='string')format='png';
    let blob=await canvasRenderer.render(exportDoc,{format,transparent,keepBackgroundLayers});
    if(raw)return blob;
    if(format==='pdf')blob=window.UnesPdf.jpegPdf(new Uint8Array(await blob.arrayBuffer()),exportDoc.width,exportDoc.height);
    const saved=await download(blob,(exportDoc.name||'Tecmilenio Designer').replace(/[^\w-]+/g,'_')+(format==='pdf'?'.pdf':format==='jpeg'?'.jpg':'.png'));if(saved)toast('Diseño exportado');
  }
  async function exportAll(format,transparent){
    const source=JSON.parse(JSON.stringify(doc));
    const blob=await canvasRenderer.renderProject(source,{format,transparent,onProgress:(i,count)=>{$('#downloadExport').textContent='Exportando '+i+' de '+count+'…'}});
    const saved=await download(blob,source.name.replace(/[^a-zA-Z0-9_-]+/g,'_')+(format==='pdf'?'.pdf':'.zip'));if(saved)toast('Todas las páginas exportadas.');
  }
  async function replaceFrameImage(id,asset){const layer=doc.layers.find(l=>l.id===id);if(!layer?.mask||layer.locked||asset.type!=='image'||!Core.validSource(asset.url))throw Error('Selecciona un marco desbloqueado y una imagen válida.');const before=JSON.stringify(doc);let src=asset.url;if(!src.startsWith('data:')){const response=await fetch(src);if(!response.ok)throw Error('No se pudo leer la imagen.');const blob=await response.blob();src=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(blob)})}const image=await loadMedia({type:'image',src});if(JSON.stringify(doc)!==before)throw Error('El lienzo cambió. Vuelve a reemplazar la imagen.');const patch={src,originalSrc:undefined,...(layer.crop?{crop:{...layer.crop,sourceWidth:image.naturalWidth,sourceHeight:image.naturalHeight}}:{})};window.UnesEditor.updateLayers([{id,patch}])}
  const loadMedia=layer=>mediaLoader.load(layer);
  async function executeBlock(block,sourceId,signal){
    if(block.type==='compose'){await exportPng();return sourceId}
    if(block.type==='prompt'&&!block.provider)return sourceId;
    const source=doc.layers.find(l=>l.id===(block.sourceId||sourceId));
    if(block.type==='edit'&&(!source||source.type!=='image'))throw new Error('Selecciona una imagen como origen.');
    const prompt=block.prompt.trim()||doc.flow.slice(0,doc.flow.indexOf(block)).reverse().find(b=>b.type==='prompt')?.prompt.trim();if(!prompt)throw new Error('Escribe una instrucción.');
    blockStates.set(block.id,'Enviando…');renderFlow();
    if(!window.UnesBackend?.available&&['image','edit'].includes(block.type)&&(block.provider||'aihorde')==='aihorde'){
      const result=await window.UnesProviders.horde({type:block.type,prompt,model:block.model,width:doc.width,height:doc.height,source,signal,onUpdate:state=>{blockStates.set(block.id,state);renderFlow()}});
      if(signal.aborted)throw new DOMException('Cancelado','AbortError');add(result.asset.type,result.asset.url,result.asset.name);return selected;
    }
    if(!window.UnesBackend?.available){showModal();throw new Error('API pendiente');}
    const result=await window.UnesBackend.generate({blockId:block.id,type:block.type,prompt,provider:block.provider|| (block.type==='video'?'google':'aihorde'),model:block.model||null,document:{width:doc.width,height:doc.height},source:['edit','video'].includes(block.type)&&source?.type==='image'?{src:source.src}:null},signal,state=>{blockStates.set(block.id,state);renderFlow();});
    if(result.text){mutate(()=>block.prompt=result.text);return sourceId;}
    const asset=result.asset;if(!asset||!['image','video'].includes(asset.type)||typeof asset.url!=='string')throw new Error('Respuesta de recurso inválida');
    const url=new URL(asset.url,location.origin);const src=url.protocol==='data:'?asset.url:url.origin===location.origin?url.pathname+url.search:null;
    if(!Core.validSource(src))throw new Error('Recurso incompatible o fuera del sitio');if(signal.aborted)throw new DOMException('Cancelado','AbortError');
    add(asset.type,src,asset.name||blockMeta[block.type].name);return selected;
  }
  async function runBlock(block){
    if(runController)return;
    if(block.type==='prompt'&&!block.provider){toast('La instrucción se usará en el siguiente bloque.');return}
    runController=new AbortController();renderFlow();
    try{await executeBlock(block,selected,runController.signal);blockStates.set(block.id,'Completado')}catch(err){blockStates.set(block.id,err.name==='AbortError'?'Cancelado':err.message);toast(err.name==='AbortError'?'Ejecución cancelada':err.message)}finally{runController=null;renderFlow()}
  }
  function showModal(){$('#modalBackdrop').hidden=false}function closeModal(){$('#modalBackdrop').hidden=true}
  $$('.rail-item[data-panel]').forEach(b=>b.onclick=()=>switchPanel(b.dataset.panel));$$('[data-add]').forEach(b=>b.onclick=()=>{if(b.dataset.add==='image')$('#assetInput').click();else add(b.dataset.add)});$$('[data-block]').forEach(b=>b.onclick=()=>{mutate(()=>doc.flow.push({id:uid(),type:b.dataset.block,prompt:''}));toast('Bloque agregado')});$$('[data-format]').forEach(b=>b.onclick=()=>{const [w,h]=b.dataset.format.split(',').map(Number);if(w===doc.width&&h===doc.height)return;try{const next=window.UnesFormats.resize(doc,w,h,'fit');mutate(()=>doc=next);zoom=1;render();toast('Formato actualizado sin deformar')}catch(e){toast(e.message)}});
  $$('[data-template]').forEach(button=>button.onclick=()=>applyTemplate(button.dataset.template));
  $$('[data-text-preset]').forEach(button=>button.onclick=()=>{const style=textPreset(button.dataset.textPreset);add('text',null,style.text,{...style,w:Math.round(doc.width*.6)})});
  $$('[data-brand-color]').forEach(button=>button.onclick=()=>{const color=button.dataset.brandColor;if(selectedIds.size>1){const targets=selectedLayers().filter(l=>!l.locked&&['text','rect','circle'].includes(l.type));if(targets.length){mutate(()=>targets.forEach(l=>{l.color=color;delete l.gradient}));toast('Color aplicado a '+targets.length+' capas')}return}const l=active();if(setColor(l&&['text','rect','circle'].includes(l.type)?l.id:'background',color,true))toast('Color aplicado')});
  $('#backgroundColor').oninput=e=>setColor('background',e.target.value);$('#backgroundColor').onchange=e=>setColor('background',e.target.value,true);$('#backgroundColor').onblur=e=>setColor('background',e.target.value,true);$('#brandLogoBtn').onclick=()=>$('#assetInput').click();
  $('#quickColor').oninput=e=>{if(active())setColor(active().id,e.target.value)};$('#quickColor').onchange=e=>{if(active())setColor(active().id,e.target.value,true)};$('#quickColor').onblur=e=>{if(active())setColor(active().id,e.target.value,true)};
  Core.fonts.forEach(name=>{const option=document.createElement('option');option.value=name;option.textContent=name;option.style.fontFamily=name;$('#quickFamily').append(option)});
  $('#quickFamily').onchange=e=>{const l=active();if(l?.type==='text'&&!l.locked)mutate(()=>{l.fontFamily=Core.property('fontFamily',e.target.value);const custom=window.UnesFonts?.entries.get(l.fontFamily);if(custom){l.fontSource=custom.source;l.fontLabel=custom.name}else{delete l.fontSource;delete l.fontLabel}})};
  $('#quickOpacity').onchange=e=>{if(e.target.value==='')return;const value=Number(e.target.value);if(!Number.isFinite(value))return;const targets=selectedLayers().filter(l=>!l.locked);if(targets.length)mutate(()=>targets.forEach(l=>l.opacity=Core.property('opacity',value/100)))};
  $('#quickPositionLock').onclick=()=>{const targets=selectedLayers().filter(l=>!l.locked);if(!targets.length)return;const lock=!targets.every(l=>l.positionLocked);mutate(()=>targets.forEach(l=>l.positionLocked=lock))};
  function syncFonts(){const select=$('#quickFamily'),value=select.value;for(const font of window.UnesFonts?.entries.values()||[]){if([...select.options].some(o=>o.value===font.family))continue;const option=document.createElement('option');option.value=font.family;option.textContent=font.name+' (propia)';select.append(option)}select.value=value||'Inter';renderQuickToolbar()}
  window.addEventListener('unes:fonts',syncFonts);
  window.UnesFonts?.ready.then(syncFonts);
  $('#uploadFontBtn').onclick=()=>$('#fontUpload').click();
  $('#fontUpload').onchange=async e=>{const file=e.target.files?.[0],id=selected;e.target.value='';if(!file)return;try{const font=await window.UnesFonts.upload(file);const l=doc.layers.find(x=>x.id===id);if(l?.type==='text'&&!l.locked)mutate(()=>Object.assign(l,{fontFamily:font.family,fontSource:font.source,fontLabel:font.name}));toast('Tipografía lista en el selector')}catch(error){toast(error.message||'No se pudo cargar la tipografía.')}};
  $$('.toolbar-menu').forEach(menu=>menu.addEventListener('toggle',()=>{if(menu.open)$$('.toolbar-menu').filter(other=>other!==menu).forEach(other=>other.open=false)}));
  document.addEventListener('pointerdown',event=>{if(!event.target.closest('.toolbar-menu'))$$('#selectionToolbar .toolbar-menu').forEach(menu=>menu.open=false)});
  $('#applyShadow').onclick=()=>{const targets=selectedLayers().filter(l=>!l.locked);if(!targets.length)return;const shadow={enabled:$('#shadowEnabled').checked,color:$('#shadowColor').value,opacity:Number($('#shadowOpacity').value)/100,blur:Number($('#shadowBlur').value),x:Number($('#shadowX').value),y:Number($('#shadowY').value)};const candidate=JSON.parse(JSON.stringify(doc));candidate.layers.find(l=>l.id===targets[0].id).shadow=shadow;if(!Core.validProject(candidate)){toast('Revisa los valores de la sombra.');return}mutate(()=>targets.forEach(l=>l.shadow={...shadow}))};
  $('#removeShadow').onclick=()=>{const targets=selectedLayers().filter(l=>!l.locked);if(targets.length)mutate(()=>targets.forEach(l=>delete l.shadow))};
  $('#applyArrange').onclick=()=>{if(movementLocked()||!selectedLayers().length)return;const action=$('#arrangeAction').value;if(['horizontal','vertical'].includes(action)&&Core.selectionUnits(selectedLayers()).length<3){toast('Selecciona al menos tres elementos o grupos para distribuir.');return}const result=Core.arrangeSelection(selectedLayers(),action,doc.width,doc.height,$('#arrangeReference').value);mutate(()=>result.forEach(next=>Object.assign(doc.layers.find(l=>l.id===next.id),next)));toast('Selección ordenada')};
  $('#applyScale').onclick=()=>{const factor=Number($('#selectionScale').value)/100;if(!Number.isFinite(factor)||factor<=0||movementLocked()||!selectedLayers().length)return;const resized=Core.resizeSelection(selectedLayers(),factor,factor,true);mutate(()=>resized.forEach(next=>Object.assign(doc.layers.find(l=>l.id===next.id),next)));$('#selectionScale').value='100';toast('Escala aplicada')};
  $('#groupBtn').onclick=()=>{const layers=selectedLayers();if(layers.length<2||layers.some(l=>l.locked))return;mutate(()=>{const groupId=uid();layers.forEach(l=>l.groupId=groupId)});toast('Elementos agrupados')};
  $('#ungroupBtn').onclick=()=>{const layers=selectedLayers();if(layers.some(l=>l.locked))return;mutate(()=>layers.forEach(l=>delete l.groupId));toast('Grupo separado')};
  $('#quickFont').onchange=e=>{const l=active(),size=Number(e.target.value);if(l&&l.type==='text'&&!l.locked&&Number.isFinite(size))mutate(()=>l.fontSize=Math.max(8,Math.min(600,size)))};$('#quickDuplicate').onclick=()=>$('#duplicateBtn').click();$('#quickForward').onclick=()=>$('#moveUp').click();$('#quickDelete').onclick=()=>$('#deleteBtn').click();
  async function importAsset(file,position){
    if(!file||!['image/png','image/jpeg','image/webp','video/mp4'].includes(file.type)){toast('Usa PNG, JPG, WEBP o MP4.');return}
    if(file.size>15*1024*1024){toast('El archivo supera 15 MB; usa uno más ligero.');return}
    const target=doc;let src=await new Promise(resolve=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>resolve(null);reader.readAsDataURL(file)});
    if(!src){toast('No se pudo leer el archivo.');return}
    const options={};
    if(file.type.startsWith('image')){try{const image=await loadMedia({type:'image',src});const ratio=Math.min(doc.width*.65/image.naturalWidth,doc.height*.65/image.naturalHeight);options.w=Math.round(image.naturalWidth*ratio);options.h=Math.round(image.naturalHeight*ratio);options.x=Math.round((doc.width-options.w)/2);options.y=Math.round((doc.height-options.h)/2)}catch{toast('No se pudo leer la imagen.');return}}
    if(window.UnesBackend?.available){try{const asset=await window.UnesBackend.request('/assets','POST',{name:file.name,data:src});src=asset.url;window.dispatchEvent(new Event('unes:assets'));}catch(error){toast(error.message);return;}}
    if(doc!==target){toast('Archivo guardado en la biblioteca.');return;}
    if(position)options.centerAt=position;add(file.type.startsWith('video')?'video':'image',src,file.name,options);
  }
  async function importFiles(files,position,expectedDoc){const list=[...files].slice(0,20);for(let i=0;i<list.length;i++){if(expectedDoc&&doc!==expectedDoc){toast('El proyecto cambió. Vuelve a pegar las imágenes restantes.');return}await importAsset(list[i],position?{x:position.x+i*25,y:position.y+i*25}:undefined)}if(files.length>20)toast('Se importaron los primeros 20 archivos.');}
  // Clipboard image data is available synchronously during the trusted paste
  // event; do not request general clipboard access or intercept text editing.
  window.addEventListener('paste',event=>{
    const app=$('.app'), target=event.target, focused=document.activeElement;
    const editable=node=>node?.isContentEditable||!!node?.closest?.('input,textarea,select,[contenteditable]:not([contenteditable="false"])');
    if(event.defaultPrevented||!app||app.hidden||app.inert||editable(target)||editable(focused)||inlineEdit||drag||layerBlocks?.editing||runController||document.querySelector('dialog[open],.ai-workbench.is-studio')||!$('#modalBackdrop').hidden||!$('#exportBackdrop').hidden)return;
    const transfer=event.clipboardData;if(!transfer)return;
    const items=Array.from(transfer.items||[]).filter(item=>item.kind==='file'&&item.type.startsWith('image/'));
    let files=items.map(item=>item.getAsFile()).filter(Boolean);
    if(!files.length)files=Array.from(transfer.files||[]).filter(file=>file.type.startsWith('image/'));
    if(!files.length)return;
    event.preventDefault();
    void importFiles(files,undefined,doc).catch(error=>toast(error?.message||'No se pudo pegar la imagen.'));
  });
  $('#projectName').onchange=e=>mutate(()=>doc.name=e.target.value.trim()||'Sin título');$('#assetInput').onchange=async e=>{await importFiles(e.target.files||[]);e.target.value=''};$('#uploadBtn').onclick=()=>$('#assetInput').click();
  $('#saveJsonBtn').onclick=async()=>{try{const saved=await download(new Blob([JSON.stringify(doc,null,2)],{type:'application/json'}),(doc.name||'Tecmilenio Designer').replace(/[^\w-]+/g,'_')+'.json');if(saved)toast('Proyecto descargado')}catch(error){toast(error.message)}};$('#importJsonBtn').onclick=()=>$('#projectInput').click();$('#projectInput').onchange=async e=>{const file=e.target.files?.[0];if(!file)return;if(file.size>64*1024*1024){toast('El proyecto supera 64 MB.');e.target.value='';return}if(runController){toast('Cancela el flujo antes de abrir otro proyecto.');return}try{const d=JSON.parse(await file.text());if(!validDoc(d)||d.layers.length>500)throw Error();snapshot();doc=d;resetSelection();zoom=1;commit();toast('Proyecto abierto')}catch{toast('El archivo no es un proyecto válido de Tecmilenio Designer')}e.target.value=''};
  $('#newBtn').onclick=()=>{if(runController){toast('Cancela el flujo antes de cambiar de proyecto.');return}if(confirm('¿Crear un nuevo diseño? El actual se puede recuperar con Deshacer.')){snapshot();doc={version:1,name:'Nuevo diseño',width:1920,height:1080,background:'#ffffff',layers:[],flow:[]};resetSelection();commit()}};
  $('#clearBtn').onclick=()=>{if(runController){toast('Cancela el flujo antes de cambiar de proyecto.');return}if(confirm('¿Restaurar el ejemplo? El cambio se puede deshacer.')){snapshot();doc=initial();resetSelection();commit()}};
  $('#undoBtn').onclick=()=>{const previous=history.undo(doc);if(!previous)return;doc=previous;resetSelection();commit()};$('#redoBtn').onclick=()=>{const next=history.redo(doc);if(!next)return;doc=next;resetSelection();commit()};
  $('#exportBtn').onclick=()=>{$('#exportDimensions').textContent=`${doc.width} × ${doc.height} px`;$('#exportBackdrop').hidden=false;$('#downloadExport').focus()};$('#gridBtn').onclick=()=>{grid=!grid;$('#gridBtn').setAttribute('aria-pressed',String(grid));renderCanvas()};$('#zoomOut').onclick=()=>{zoom=Math.max(.5,+(zoom-.1).toFixed(2));renderCanvas()};$('#zoomIn').onclick=()=>{zoom=Math.min(4,+(zoom+.1).toFixed(2));renderCanvas()};
  $('#deleteBtn').onclick=()=>{const ids=new Set(selectedLayers().filter(l=>!l.locked).map(l=>l.id));if(!ids.size)return;mutate(()=>{doc.layers=doc.layers.filter(l=>!ids.has(l.id));doc.flow.forEach(b=>{if(ids.has(b.sourceId))b.sourceId=''});resetSelection()})};
  $('#duplicateBtn').onclick=()=>{const layers=selectedLayers();if(!layers.length)return;snapshot();const groups=new Map();layers.forEach(l=>{if(l.groupId&&!groups.has(l.groupId))groups.set(l.groupId,uid())});const copies=layers.map(l=>({...l,id:uid(),name:l.name+' copia',...(l.groupId?{groupId:groups.get(l.groupId)}:{}),x:l.x+30,y:l.y+30,locked:false}));doc.layers.push(...copies);selectedIds=new Set(copies.map(l=>l.id));selected=copies.at(-1).id;commit()};
  function reorder(offset){if(selectedIds.size!==1||active()?.locked)return;const i=doc.layers.findIndex(l=>l.id===selected),j=i+offset;if(i<0||j<0||j>=doc.layers.length)return;mutate(()=>{const [l]=doc.layers.splice(i,1);doc.layers.splice(j,0,l)})}$('#moveUp').onclick=()=>reorder(1);$('#moveDown').onclick=()=>reorder(-1);
  $$('.inspector-tabs button').forEach(b=>b.onclick=()=>inspector(b.dataset.inspector));$('#addFlowBtn').onclick=()=>switchPanel('ai');$('#runFlowBtn').onclick=async()=>{
    if(runController)return;if(!doc.flow.length){toast('Agrega bloques al flujo');return}
    runController=new AbortController();let source=selected,current=null;renderFlow();
    try{for(const block of [...doc.flow]){current=block;source=await executeBlock(block,source,runController.signal);blockStates.set(block.id,'Completado')}}catch(err){if(current)blockStates.set(current.id,err.name==='AbortError'?'Cancelado':err.message);toast(err.name==='AbortError'?'Ejecución cancelada':err.message)}finally{runController=null;renderFlow()}
  };
  $('#openConnectors').onclick=showModal;$('#helpBtn').onclick=showModal;$('#closeModal').onclick=closeModal;$('#modalOk').onclick=closeModal;$('#modalBackdrop').onclick=e=>{if(e.target.id==='modalBackdrop')closeModal()};
  $('#layerSurface').addEventListener('pointerdown',e=>{
    if(e.button!==0)return;
    if(e.target.closest('[contenteditable=true]'))return;
    const node=e.target.closest('.design-layer,.selection-frame');if(!node)return;
    const l=doc.layers.find(x=>x.id===node.dataset.id);if(!l)return;const resizing=e.target.classList.contains('resize-handle'),direction=e.target.dataset.direction||'se';if((e.ctrlKey||e.metaKey)&&!resizing){chooseLayers([l.id],{individual:true});return;}if(e.shiftKey&&!resizing){toggleSelection(l.id);renderCanvas();renderLayers();renderProperties();return}if(!selectedIds.has(l.id))resetSelection(l.id);
    $$('.design-layer').forEach(el=>el.classList.toggle('selected',selectedIds.has(el.dataset.id)));
    if(!resizing)renderSelectionHandles();
    renderLayers();renderProperties();
    if(movementLocked()||e.button!==0)return;
    const current=$$('.design-layer').find(n=>n.dataset.id===l.id);current.setPointerCapture(e.pointerId);
    const bounds=Core.selectionBounds(selectedLayers()),rect=$('#artboard').getBoundingClientRect(),pivot={x:bounds.x+bounds.w/2,y:bounds.y+bounds.h/2},clientPivot={x:rect.left+pivot.x*scale,y:rect.top+pivot.y*scale};
    drag={nodes:new Map($$('.design-layer').map(node=>[node.dataset.id,node])),pivot,clientPivot,startAngle:Math.atan2(e.clientY-clientPivot.y,e.clientX-clientPivot.x),id:l.id,px:e.clientX,py:e.clientY,x:l.x,y:l.y,w:l.w,h:l.h,resizing,direction,bounds:Core.selectionBounds(selectedLayers()),originals:selectedLayers().map(x=>({...x})),moved:false,before:JSON.stringify(doc),items:selectedLayers().filter(x=>!x.locked&&!x.positionLocked).map(x=>({id:x.id,x:x.x,y:x.y}))};
  });
  $('#stageWrap').addEventListener('pointerdown',e=>{if(e.target.matches('#stageWrap,#pasteboard,#artboard,#layerSurface')){resetSelection();render()}});
  $('#layerSurface').addEventListener('dblclick',e=>{
    const node=e.target.closest('.design-layer'),l=node&&doc.layers.find(x=>x.id===node.dataset.id);
    if(l)startTextEditing(l.id);
  });
  function startTextEditing(id){
    const l=doc.layers.find(l=>l.id===id);if(!l||l.type!=='text'||l.locked||!l.visible||inlineEdit||runController||layerBlocks?.editing)return false;
    chooseLayers([id],{individual:true});
    const node=$$('.design-layer').find(n=>n.dataset.id===id),target=node?.querySelector('.text-content');if(!target)return false;
    const before=l.text;drag=null;
    node.classList.add('inline-text-editing');
    for(const decoration of node.querySelectorAll(':scope > .curved-text-art,:scope > .text-depth'))decoration.remove();
    target.textContent=before;Object.assign(target.style,{opacity:'1',transform:'none',background:'none',backgroundClip:'border-box',webkitBackgroundClip:'border-box',webkitTextFillColor:l.color,webkitTextStroke:'0px',textShadow:'none',caretColor:l.color});
    inlineEdit={id:l.id};target.setAttribute('contenteditable','true');target.setAttribute('role','textbox');target.setAttribute('aria-label','Editar texto en el lienzo');target.spellcheck=true;
    let finished=false,composing=false;
    const finish=cancel=>{if(finished)return;finished=true;const value=target.innerText??target.textContent;target.setAttribute('contenteditable','false');inlineEdit=null;node.classList.remove('inline-text-editing');layerRenderer.invalidate(l.id);if(!cancel&&normalizeEditedText(value)!==before){try{writeTextContent(l.id,value,before);}catch(error){render();toast(error.message);}}else render();};
    target.onblur=()=>finish(false);
    target.oncompositionstart=()=>{composing=true};target.oncompositionend=()=>{composing=false};
    target.onkeydown=event=>{event.stopPropagation();if(composing||event.isComposing)return;if(event.key==='Escape'){event.preventDefault();finish(true)}else if((event.ctrlKey||event.metaKey)&&event.key==='Enter'){event.preventDefault();finish(false)}};
    target.onpaste=event=>{event.preventDefault();const text=event.clipboardData.getData('text/plain').replace(/\r/g,'');const selection=window.getSelection();if(selection?.rangeCount){const range=selection.getRangeAt(0);if(!target.contains(range.commonAncestorContainer))return;range.deleteContents();const textNode=document.createTextNode(text);range.insertNode(textNode);range.setStartAfter(textNode);range.collapse(true);selection.removeAllRanges();selection.addRange(range)}};
    target.focus();const range=document.createRange();range.selectNodeContents(target);const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);
    return true;
  }
  function movePointer(e){
    if(!drag)return;const l=doc.layers.find(x=>x.id===drag.id);if(!l)return;
    const dx=(e.clientX-drag.px)/scale,dy=(e.clientY-drag.py)/scale;
    if(!drag.moved&&Math.abs(dx)+Math.abs(dy)>2){drag.moved=true;history.capture(drag.before)}
    if(!drag.moved)return;
    if(drag.direction==='rotate'&&drag.resizing){
      let degrees=(Math.atan2(e.clientY-drag.clientPivot.y,e.clientX-drag.clientPivot.x)-drag.startAngle)*180/Math.PI;
      degrees=((degrees+540)%360)-180;if(e.shiftKey)degrees=Math.round(degrees/15)*15;
      Core.rotateSelection(drag.originals,degrees,drag.pivot).forEach(next=>Object.assign(doc.layers.find(x=>x.id===next.id),next));
      const handle=$('.resize-rotate');if(handle)handle.title=Math.round(degrees)+'°';
    }else if(drag.resizing){
      let localX=dx,localY=dy;if(drag.originals.length===1){const angle=(l.rotation||0)*Math.PI/180;localX=dx*Math.cos(angle)+dy*Math.sin(angle);localY=-dx*Math.sin(angle)+dy*Math.cos(angle)}
      const proportional=drag.direction==='se';let sx=drag.direction==='s'?1:1+localX/drag.bounds.w,sy=drag.direction==='e'?1:1+localY/drag.bounds.h;
      if(proportional){const delta=Math.abs(localX/drag.bounds.w)>=Math.abs(localY/drag.bounds.h)?localX/drag.bounds.w:localY/drag.bounds.h;sx=sy=1+delta;}
      Core.resizeSelection(drag.originals,sx,sy,proportional).forEach(next=>Object.assign(doc.layers.find(x=>x.id===next.id),next));
    }
    else{
      const result=snapEnabled&&!e.altKey?Core.smartMove(drag.originals,doc.layers,dx,dy,doc.width,doc.height,7/scale):{dx:Math.round(dx),dy:Math.round(dy),guides:[],distances:[]};
      for(const item of drag.items){const layer=doc.layers.find(x=>x.id===item.id);layer.x=item.x+result.dx;layer.y=item.y+result.dy;}
      renderSmartGuides(result);
    }
    for(const layer of drag.items.map(item=>doc.layers.find(x=>x.id===item.id))){const node=drag.nodes.get(layer.id);if(node)Object.assign(node.style,{left:layer.x*scale+'px',top:layer.y*scale+'px',width:layer.w*scale+'px',height:layer.h*scale+'px',transform:`rotate(${layer.rotation||0}deg)`});const text=node?.querySelector('.text-content');if(text){text.style.fontSize=layer.fontSize*scale+'px';window.UnesPro.decorateText(text,layer,scale)}}
    const frame=$('.selection-frame');if(frame){const b=Core.selectionBounds(selectedLayers());Object.assign(frame.style,{left:b.x*scale+'px',top:b.y*scale+'px',width:b.w*scale+'px',height:b.h*scale+'px'});if(frame.classList.contains('rotation-frame'))frame.style.transform='rotate('+(selectedLayers()[0].rotation||0)+'deg)'}
  }
  let pendingPointer=null,dragFrame=null;
  function flushPointer(){if(dragFrame!==null){window.cancelAnimationFrame?.(dragFrame);dragFrame=null}if(pendingPointer){const event=pendingPointer;pendingPointer=null;movePointer(event)}}
  $('#layerSurface').addEventListener('pointermove',e=>{if(!drag)return;if(!window.requestAnimationFrame){movePointer(e);return}pendingPointer={clientX:e.clientX,clientY:e.clientY,altKey:e.altKey,shiftKey:e.shiftKey};if(dragFrame===null)dragFrame=window.requestAnimationFrame(()=>{dragFrame=null;flushPointer()})});
  function renderSmartGuides(result){
    $('#smartGuides')?.remove();if(!result.guides.length&&!result.distances.length)return;
    const root=document.createElement('div');root.id='smartGuides';root.setAttribute('aria-hidden','true');
    const line=(axis,at,from,to,kind,label)=>{const el=document.createElement('div');el.className='smart-line '+kind+' '+axis;Object.assign(el.style,axis==='x'?{left:at*scale+'px',top:from*scale+'px',height:(to-from)*scale+'px'}:{left:from*scale+'px',top:at*scale+'px',width:(to-from)*scale+'px'});if(label){const badge=document.createElement('span');badge.textContent=label;el.append(badge)}root.append(el)};
    result.guides.forEach(g=>line(g.axis,g.at,g.from,g.to,'alignment'));
    result.distances.forEach(d=>line(d.axis==='x'?'y':'x',d.at,d.from,d.to,'distance',Math.round(d.value)+' px'));
    $('#layerSurface').append(root);
  }
  function endDrag(){flushPointer();$('#smartGuides')?.remove();if(inlineEdit||!drag)return;const changed=drag.moved;drag=null;if(changed){persist();render()}}
  $('#layerSurface').addEventListener('pointerup',endDrag);$('#layerSurface').addEventListener('pointercancel',endDrag);$('#layerSurface').addEventListener('lostpointercapture',endDrag);
  window.addEventListener('keydown',e=>{
    if($('.app').hidden||$('.app').inert)return;
    if(e.key==='Tab'){const overlay=[$('#modalBackdrop'),$('#exportBackdrop')].find(x=>!x.hidden);if(overlay){const items=[...overlay.querySelectorAll('button,input,select,textarea')].filter(x=>!x.disabled&&!x.hidden);const first=items[0],last=items.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}return}}
    if(document.activeElement.isContentEditable||document.activeElement.getAttribute('contenteditable')==='true')return;
    if(e.key==='Escape'){closeModal();$('#exportBackdrop').hidden=true;document.body.classList.remove('library-open');$('.inspector').classList.remove('open');resetSelection();render();return}
    if(['INPUT','TEXTAREA','SELECT'].includes(document.activeElement.tagName))return;
    if(e.key==='Enter'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.shiftKey&&!e.isComposing&&selectedIds.size===1&&$('#stageWrap').contains(document.activeElement)&&!document.querySelector('dialog[open],[role="menu"]:not([hidden])')&&$('#modalBackdrop').hidden&&$('#exportBackdrop').hidden){if(startTextEditing(selected)){e.preventDefault();return}}
    const shortcut=e.ctrlKey||e.metaKey;
    if(shortcut&&e.key.toLowerCase()==='z'){e.preventDefault();$('#undoBtn').click()}
    else if(shortcut&&e.key.toLowerCase()==='y'){e.preventDefault();$('#redoBtn').click()}
    else if(shortcut&&e.key.toLowerCase()==='a'){e.preventDefault();selectedIds=new Set(doc.layers.filter(l=>l.visible&&!l.locked).map(l=>l.id));selected=[...selectedIds].at(-1)||null;render()}
    else if(shortcut&&e.key.toLowerCase()==='g'){e.preventDefault();$(e.shiftKey?'#ungroupBtn':'#groupBtn').click()}
    else if(shortcut&&e.key.toLowerCase()==='d'){e.preventDefault();$('#duplicateBtn').click()}
    else if(e.key==='Delete'||e.key==='Backspace'){$('#deleteBtn').click()}
    else if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)){if(movementLocked())return;const layers=selectedLayers().filter(l=>!l.locked&&!l.positionLocked);if(!layers.length)return;e.preventDefault();mutate(()=>{const step=e.shiftKey?10:1;for(const l of layers){l.x+=(e.key==='ArrowLeft'?-step:e.key==='ArrowRight'?step:0);l.y+=(e.key==='ArrowUp'?-step:e.key==='ArrowDown'?step:0)}})}
  });
  new ResizeObserver(()=>{if(!drag)renderCanvas()}).observe($('#stageWrap'));
  $('#snapBtn').onclick=()=>{snapEnabled=!snapEnabled;if(!snapEnabled)$('#smartGuides')?.remove();$('#snapBtn').setAttribute('aria-pressed',String(snapEnabled))};
  $('#zoomFit').onclick=()=>{zoom=1;renderCanvas()};
  $('#toggleInspector').onclick=()=>{
    const panel=$('.inspector');
    const overlay=window.matchMedia?.('(max-width: 1000px)')?.matches;
    if(overlay&&panel.classList.contains('open')&&!$('#layersPane').hidden)panel.classList.remove('open');
    else{panel.classList.add('open');inspector('layers');}
  };
  $('#panelClose').onclick=()=>document.body.classList.remove('library-open');
  $('#apiStatus').onclick=showModal;
  $('#cancelFlowBtn').onclick=()=>runController?.abort();
  $('#closeExport').onclick=()=>$('#exportBackdrop').hidden=true;
  $('#exportBackdrop').onclick=e=>{if(e.target.id==='exportBackdrop')$('#exportBackdrop').hidden=true};
  $('#exportFormat').onchange=()=>{const jpeg=$('#exportFormat').value!=='png';$('#transparentExport').disabled=jpeg;if(jpeg)$('#transparentExport').checked=false};
  $('#downloadExport').onclick=async()=>{const button=$('#downloadExport');button.disabled=true;try{if($('#exportScope')?.value==='all')await exportAll($('#exportFormat').value,$('#transparentExport').checked);else await exportPng($('#exportFormat').value,$('#transparentExport').checked);$('#exportBackdrop').hidden=true}catch(err){toast(err.message)}finally{button.disabled=false;button.textContent='Descargar diseño'}};
  $('#applySize').onclick=()=>{const width=Number($('#docWidth').value),height=Number($('#docHeight').value);if(!Number.isInteger(width)||!Number.isInteger(height)||width<100||height<100||width>8192||height>8192||width*height>32000000){toast('Usa entre 100 y 8192 px, hasta 32 megapíxeles.');return}mutate(()=>{doc.width=width;doc.height=height});zoom=1;renderCanvas();toast('Tamaño actualizado')};
  const showHelp=()=>{const modal=$('#modalBackdrop .modal');modal.querySelector('h2').textContent='Tu estudio, paso a paso';modal.querySelector('p').textContent='Añade elementos o una plantilla y usa Propiedades para editar. Shift + clic selecciona varias capas para moverlas, duplicarlas o eliminarlas juntas. Doble clic en texto abre su contenido. Shift mantiene la proporción al cambiar tamaño y Alt desactiva el ajuste al centro.';modal.querySelectorAll('.connection-row').forEach(row=>row.hidden=true);modal.querySelector('.modal-note').textContent='Ctrl+A: seleccionar capas editables · Ctrl+D: duplicar · Ctrl+Z: deshacer · Ctrl+Y: rehacer · Flechas: mover · Shift+flechas: 10 px. Exporta el proyecto JSON para transferirlo a otro equipo.';$('#modalBackdrop').hidden=false;$('#modalOk').focus()};
  const originalModal=showModal;showModal=()=>{const modal=$('#modalBackdrop .modal');modal.querySelector('h2').textContent='Conexiones de IA';modal.querySelector('p').textContent='Elige proveedor y modelo en cada bloque. AI Horde ofrece una cola gratuita compartida. Google, OpenAI e Higgsfield necesitan credenciales y la cuota correspondiente.';modal.querySelectorAll('.connection-row').forEach(row=>row.hidden=false);modal.querySelector('.modal-note').textContent=window.UnesBackend?.available?window.UnesBackend.providers.map(p=>p.name+': '+(p.configured?'clave configurada':'sin clave')).join(' · '):'Inicia el servidor para usar los proveedores y conservar los trabajos.';originalModal();$('#modalOk').focus()};
  $('#helpBtn').onclick=showHelp;$('#openConnectors').onclick=showModal;$('#apiStatus').onclick=showModal;
  $$('[data-add]').forEach(button=>{if(button.dataset.add!=='image')makeDraggable(button,{kind:'element',type:button.dataset.add})});
  $$('[data-text-preset]').forEach(button=>makeDraggable(button,{kind:'text',preset:button.dataset.textPreset}));
  $$('[data-template]').forEach(button=>makeDraggable(button,{kind:'template',template:button.dataset.template}));
  $$('[data-block]').forEach(button=>makeDraggable(button,{kind:'block',type:button.dataset.block}));
  $('#stageWrap').addEventListener('dragover',event=>{if(!event.dataTransfer)return;event.preventDefault();event.dataTransfer.dropEffect=['layer','flow'].includes(dragPayload(event)?.kind)?'move':'copy';$('#stageWrap').classList.add('drop-active')});
  $('#stageWrap').addEventListener('dragleave',event=>{if(!$('#stageWrap').contains(event.relatedTarget))$('#stageWrap').classList.remove('drop-active')});
  $('#stageWrap').addEventListener('drop',async event=>{
    event.preventDefault();const point=dropPoint(event),payload=dragPayload(event);clearDropIndicators();
    if(event.dataTransfer?.files?.length&&!payload){await importFiles(event.dataTransfer.files,point);return}
    if(payload?.kind==='element'&&['text','rect','circle'].includes(payload.type)){add(payload.type,null,null,{centerAt:point});return}
    if(payload?.kind==='text'){const style=textPreset(payload.preset);if(style)add('text',null,style.text,{...style,w:Math.round(doc.width*.6),centerAt:point});return}
    if(payload?.kind==='brandLogo'){addApprovedLogo(point);return}
    if(payload?.kind==='resource-text'){
      if(typeof payload.text==='string'&&payload.text.length<=10000)add('text',null,'Texto generado',{text:payload.text,centerAt:point});return;
    }
    if(payload?.kind==='resource'){
      const frameId=event.target.closest?.('.design-layer')?.dataset.id;if(payload.asset?.type==='image'&&doc.layers.some(l=>l.id===frameId&&l.mask&&!l.locked)){try{await replaceFrameImage(frameId,payload.asset)}catch(error){toast(error.message)}return}
      if(payload.role&&window.UnesStudio?.roles.includes(payload.role)){
        try{
          const before=JSON.stringify(doc);let originalSrc;
          if(payload.originalAsset){
            const source=payload.originalAsset.url;if(!Core.validSource(source))throw Error('Original no válido.');
            if(source.startsWith('data:'))originalSrc=source;
            else{const response=await fetch(source);if(!response.ok)throw Error('No se pudo recuperar el original.');const blob=await response.blob();if(blob.size>15*1024*1024)throw Error('El original supera 15 MB.');originalSrc=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(Error('No se pudo leer el original.'));r.readAsDataURL(blob)})}
          }
          if(JSON.stringify(doc)!==before)throw Error('El lienzo cambió. Vuelve a arrastrar la capa.');
          const l=window.UnesStudio.imageLayer(doc,payload.asset,{name:payload.asset?.name,role:payload.role,placement:payload.placement,originalSrc},point);
          mutate(()=>{if(payload.role==='background')doc.layers.unshift(l);else doc.layers.push(l);resetSelection(l.id)});
        }catch(error){toast(error.message)}return;
      }
      if(['image','video'].includes(payload.asset?.type)&&Core.validSource(payload.asset.url)&&typeof payload.asset.name==='string'&&payload.asset.name.length<=200){
        const raw=dropPoint(event,true),icon=/^\/icons\/[a-z0-9-]+\.png$/.test(payload.asset.url);
        const outsidePage=icon&&(raw.x<0||raw.y<0||raw.x>doc.width||raw.y>doc.height);
        try{let src=payload.asset.url;const before=JSON.stringify(doc);
          if(/^\/(?:icons\/[a-z0-9-]+\.png|template-gallery\/assets\/[a-z0-9-]+\.png)$/.test(src)){
            const response=await fetch(src);if(!response.ok)throw Error('No se pudo leer el recurso incluido.');const blob=await response.blob();if(blob.size>15*1024*1024)throw Error('El recurso supera 15 MB.');
            src=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(Error('No se pudo incorporar el recurso.'));reader.readAsDataURL(blob)});
            if(JSON.stringify(doc)!==before)throw Error('El lienzo cambió. Vuelve a arrastrar el recurso.');
          }
          add(payload.asset.type,src,payload.asset.name,{fit:'contain',outsidePage,centerAt:outsidePage?raw:point});
        }catch(error){toast(error.message)}
      }
      return;
    }
    if(payload?.kind==='creativeText'){const preset=window.UnesPro.textPresets.find(p=>p.id===payload.preset);if(preset)window.UnesTextStudio?.insert(preset,point);return}
    if(payload?.kind==='composition'){
      try{const next=window.UnesStudio.append(doc,payload.document,point);snapshot();doc=next;resetSelection(doc.layers.at(-1)?.id);commit()}catch(error){toast(error.message)}return;
    }
    if(payload?.kind==='asset'){const l=doc.layers.find(x=>x.id===payload.id&&['image','video'].includes(x.type));if(l)add(l.type,l.src,l.name,{w:l.w,h:l.h,fit:l.fit||'cover',centerAt:point});return}
    if(payload?.kind==='layer'){const l=doc.layers.find(x=>x.id===payload.id);if(l&&!l.locked&&!l.positionLocked&&(!selectedIds.has(l.id)||!movementLocked()))mutate(()=>{const place=dropPlacement(l,point),dx=place.x-l.x,dy=place.y-l.y;const layers=selectedIds.has(l.id)?selectedLayers().filter(x=>!x.locked&&!x.positionLocked):[l];for(const item of layers){item.x+=dx;item.y+=dy}if(!selectedIds.has(l.id))resetSelection(l.id)});return}
    if(payload?.kind==='template'){applyTemplate(payload.template);return}
    if(payload?.kind==='block'){insertBlock(payload.type);return}
    toast('Arrastra elementos del estudio o archivos PNG, JPG, WEBP o MP4.');
  });
  $('#flowCards').addEventListener('dragover',event=>{if(['flow','block'].includes(dragPayload(event)?.kind)){event.preventDefault();event.dataTransfer.dropEffect=dragPayload(event)?.kind==='flow'?'move':'copy';$('#flowCards').classList.add('drop-active')}});
  $('#flowCards').addEventListener('dragleave',event=>{if(!$('#flowCards').contains(event.relatedTarget))$('#flowCards').classList.remove('drop-active')});
  $('#flowCards').addEventListener('drop',event=>{const payload=dragPayload(event);if(!['flow','block'].includes(payload?.kind))return;event.preventDefault();if(payload.kind==='flow')moveFlow(payload.id,null,false);else insertBlock(payload.type);clearDropIndicators()});
  window.addEventListener('dragend',clearDropIndicators);
  const addApprovedLogo=point=>add('image',new URL($('#approvedLogoBtn img').getAttribute('src'),location.href).pathname,'Logo Tecmilenio Designer',{w:Math.round(doc.width*.4),h:Math.round(doc.width*.4),fit:'contain',centerAt:point||{x:doc.width/2,y:doc.height/2}});
  $('#approvedLogoBtn').onclick=()=>addApprovedLogo();makeDraggable($('#approvedLogoBtn'),{kind:'brandLogo'});
  // Una copia local no válida se aparta y se recarga el proyecto del servidor. Si
  // el editor se queda con el documento por defecto, se desvincula del id: nunca
  // se guarda un lienzo por defecto sobre un proyecto existente.
  const ready=window.UnesStore.read().then(async saved=>{
    if(saveRevision===0&&saved!=null&&!validDoc(saved)){toast('La copia local no era válida: se guardó aparte y se cargó la versión del servidor.');saved=await window.UnesStore.quarantine?.(saved).catch(()=>null)}
    if(saveRevision===0&&validDoc(saved)){doc=saved;resetSelection()}else if(saveRevision===0)window.UnesStore.detach?.();
    render();$('#saveState').textContent=window.UnesStore.status||'Guardado en este equipo'}).catch(()=>render());
  window.addEventListener('unes:remote-document',event=>{const next=event.detail?.document;if(!validDoc(next)||runController||inlineEdit||drag)return;doc=JSON.parse(JSON.stringify(next));history.clear();resetSelection();render();toast('Proyecto actualizado desde otra ventana.')});
  window.UnesEditor={ready,thumbnail:page=>canvasRenderer.render(page,{format:'jpeg',keepBackgroundLayers:true,maxDimension:320}),renderPage:(page,transparent=false)=>exportPng('png',transparent,JSON.parse(JSON.stringify(page)),true,true),toast,download,bindDrag:makeDraggable,save:persist,document:()=>JSON.parse(JSON.stringify(doc)),template:key=>['thumbnail','poster','social'].includes(key)?template(key):null,selected:active,selection:()=>selectedLayers().map(l=>JSON.parse(JSON.stringify(l))),updateLayer:(id,patch)=>{const l=doc.layers.find(l=>l.id===id);if(!l||l.locked)throw new Error('Selecciona una capa desbloqueada.');const next={...l,...patch};const candidate={...doc,layers:doc.layers.map(item=>item.id===id?next:item)};if(!validDoc(candidate))throw new Error('Revisa los valores.');mutate(()=>Object.assign(l,patch));},addLayer:value=>{const l={id:uid(),visible:true,locked:false,opacity:1,...value};if(!validDoc({...doc,layers:[...doc.layers,l]}))throw new Error('Capa no válida.');mutate(()=>{doc.layers.push(l);resetSelection(l.id)});},get running(){return !!runController;},
    applyDocument:value=>{if(runController)throw new Error('Espera a que termine el bloque activo.');if(!validDoc(value))throw new Error('Proyecto no válido.');snapshot();doc=JSON.parse(JSON.stringify(value));resetSelection();zoom=1;commit();},
    replace:value=>{if(!validDoc(value))throw new Error('Proyecto no válido.');doc=JSON.parse(JSON.stringify(value));history.clear();resetSelection();zoom=1;render();$('#saveState').textContent=window.UnesStore.status||'Guardado';},
    historyStats:()=>history.stats(),refreshProviders:()=>renderFlow(),
    undo:()=>{const previous=history.undo(doc);if(!previous)return false;doc=previous;resetSelection();commit();return true},
    addAsset:(asset,{outsidePage=false}={})=>add(asset.type,asset.url,asset.name,{fit:'contain',outsidePage}),
    applyColor:color=>{const targets=selectedLayers().filter(l=>!l.locked&&['text','rect','circle'].includes(l.type));if(targets.length)mutate(()=>targets.forEach(l=>{l.color=color;delete l.gradient;}));else if(!selectedIds.size)setColor('background',color,true);},
    previewFill,applyFill:request=>{if(runController||inlineEdit||drag)throw Error('Termina primero la edición o generación activa.');const plan=window.UnesFill.change(doc,request);mutate(()=>{doc=plan.document;selectedIds=new Set(plan.ids);selected=plan.ids[0]||null;});return plan.ids;},
    selectLayers:chooseLayers,layerAction,editText:startTextEditing,editBlockText:id=>layerBlocks?.editText(id)||false,renameLayer:id=>layerBlocks?.rename(id)||false,
    get editing(){return !!inlineEdit||!!drag||!!layerBlocks?.editing;},automationContext:()=>({pageId:doc.pageId||'page-1',selectionIds:[...selectedIds]}),
    updateLayers:changes=>{if(!Array.isArray(changes)||!changes.length)return;const next=JSON.parse(JSON.stringify(doc));for(const {id,patch} of changes){const l=next.layers.find(l=>l.id===id);if(!l||l.locked)throw Error('Selecciona capas desbloqueadas.');Object.assign(l,patch);for(const key of Object.keys(patch))if(patch[key]===undefined)delete l[key]}if(!validDoc(next))throw Error('Revisa los valores.');mutate(()=>{doc=next});},
    view:()=>({zoom,scale}),
    setZoom:value=>{if(!Number.isFinite(value))return;zoom=Math.max(.5,Math.min(4,value));renderCanvas()},
    zoomSelection:()=>{const layers=selectedLayers();if(!layers.length)return;const b=Core.visualBounds(layers),wrap=$('#stageWrap'),base=scale/zoom;zoom=Math.max(.5,Math.min(4,Math.min((wrap.clientWidth-100)/b.w,(wrap.clientHeight-100)/b.h)/base));renderCanvas();const board=$('#artboard').getBoundingClientRect(),viewport=wrap.getBoundingClientRect();wrap.scrollLeft+=board.left+(b.x+b.w/2)*scale-viewport.left-wrap.clientWidth/2;wrap.scrollTop+=board.top+(b.y+b.h/2)*scale-viewport.top-wrap.clientHeight/2;},
    // Public refresh restores transient DOM previews; normal editing keeps keyed nodes.
    replaceFrameImage,previewEffects,refresh:()=>{layerRenderer.clear();render()}
  };
})();
