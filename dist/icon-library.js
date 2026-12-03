(async()=>{
 const E=window.UnesEditor;await E.ready;const panel=document.querySelector('#panel-elements');
 panel.classList.add('elements-studio');
 const section=document.createElement('section');section.className='element-browser';section.innerHTML=`<div class="element-navigation"><div class="element-search-row"><label class="icon-search-label"><span aria-hidden="true">⌕</span><input id="iconSearch" type="search" placeholder="Buscar elementos" aria-label="Buscar elementos"></label><button id="elementFilterToggle" aria-label="Mostrar filtros de elementos" aria-expanded="false" aria-controls="elementFilters">☷</button></div><div class="element-types-row"><button id="elementTypePrev" aria-label="Ver tipos anteriores">‹</button><div id="elementTypes" class="catalog-types" role="group" aria-label="Tipos de elementos"></div><button id="elementTypeNext" aria-label="Ver más tipos de elementos">›</button></div><div id="elementFilters" hidden><details class="element-themes" open><summary>Filtrar por tema</summary><div id="iconCategories" class="icon-categories" role="group" aria-label="Categorías de iconos"></div></details><div class="element-utilities"><button id="elementTemplates">Ver plantillas</button><button id="reloadElementAssets" title="Actualizar el catálogo y la biblioteca">↻ Actualizar</button></div></div><div class="element-catalog-actions"><button type="button" id="elementUpload">Subir archivo</button><button type="button" id="parkCatalogIcons" aria-pressed="false">Colocar iconos fuera</button></div></div><div class="catalog-result-bar"><button id="elementBack" hidden>‹ Todos los elementos</button><p id="iconCount" role="status"></p><button id="clearElementFilters" hidden>Limpiar</button></div><div id="iconGrid" class="element-results"></div><div id="elementSavedSlot" hidden></div>`;
 panel.querySelector('.panel-heading')?.after(section);if(!section.isConnected)panel.append(section);
 const Catalog=window.UnesElementCatalog||(window.UnesElementCatalog={normalize:value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase(),families:[],state:{type:'all',category:'Todos',query:''}});
 Catalog.matches=Catalog.matches||((item,query)=>Catalog.normalize(query).trim().split(/\s+/).filter(Boolean).every(word=>Catalog.normalize([item.name,item.category,item.family,item.style,Array.isArray(item.tags)?item.tags.join(' '):item.tags].join(' ')).includes(word)));
 Catalog.isIconPreset=item=>item.pack==='icon-presets';
 const $=s=>section.querySelector(s),normalize=Catalog.normalize;let parkIcons=false,type='all',category='Todos',items=[],mediaLoading=false,bundledLoading=false,loadMessages={};
 const types={all:'Todo',shape:'Formas',preset:'Iconos editables',collection:'Colecciones',icon:'Iconos PNG',image:'Fotos',frame:'Marcos',text:'Texto',component:'Editables',background:'Fondos',video:'Videos',recent:'Recientes',saved:'Mis componentes'};let recent=[];try{recent=JSON.parse(localStorage.getItem('unes_element_recents_v1'))||[];if(!Array.isArray(recent))recent=[]}catch{}
 const native=(id,name,type,category,tags,glyph,action)=>({id,name,type,category,tags,glyph,action});
 function shape(name,kind,w,h,options={}){const d=E.document();E.addLayer({type:kind,name,x:(d.width-w)/2,y:(d.height-h)/2,w,h,color:'#3974dc',...options})}
 items=[native('rect','Rectángulo','shape','Básicos','forma cuadrado bloque tarjeta rectangle square','▭',()=>panel.querySelector('[data-add=rect]').click()),native('circle','Círculo','shape','Básicos','forma circulo redondo circle','◯',()=>panel.querySelector('[data-add=circle]').click()),native('line','Línea','shape','Básicos','linea separador trazo horizontal','━',()=>shape('Línea','rect',480,6)),native('pill','Cápsula','shape','Básicos','boton etiqueta pastilla ovalo','⬭',()=>shape('Cápsula','rect',340,100,{radius:50})),native('rounded','Tarjeta redondeada','shape','Básicos','tarjeta marco rectangulo esquinas','▢',()=>shape('Tarjeta redondeada','rect',420,260,{radius:28}))];

 const shapeVariants=[
  ['rect','Rectángulo',.68,'cuadrado tarjeta bloque',{radius:26}],
  ['circle','Círculo',1,'redondo disco',{}],
  ['arc','Arco',.5,'semicírculo curva',{vector:{d:'M0 50 A50 50 0 0 1 100 50 Z',width:100,height:50}}]
 ];
 for(const [kind,name,ratio,tags,options] of shapeVariants){
  for(const [style,color] of [['verde','#064d38'],['menta','#90dbc8'],['con contorno','#f8f4e8']]){
   const label=name+' '+style;
   const extra=style==='con contorno'?{outline:{enabled:true,color:'#064d38',width:4,opacity:1}}:{};
   const preset=native(kind+'-'+style.replaceAll(' ','-'),label,'shape','Básicos','forma '+tags,'',()=>{
    const d=E.document(),width=Math.round(Math.min(d.width,d.height)*.3);
    shape(name,kind==='circle'?'circle':'rect',width,Math.round(width*ratio),{...options,color,...extra});
   });
   items.push({...preset,shapeStyle:{kind,color,outlined:style==='con contorno'}});
  }
 }
 for(const [preset,name,tags,glyph] of [['title','Título','texto titulo encabezado letra headline','T'],['subtitle','Subtítulo','texto subtitulo frase','Tt'],['body','Texto de cuerpo','texto parrafo descripcion','Aa']])items.push(native('text-'+preset,name,'text','Tipografía',tags,glyph,()=>panel.querySelector('[data-text-preset='+preset+']').click()));
 for(const preset of window.UnesPro?.textPresets||[]){items.push({...native('creative-'+preset.id,preset.name,'text','Texto creativo','texto tipografia degradado volumen 3d '+preset.name,preset.text,()=>window.UnesTextStudio.insert(preset)),textStyle:preset})}
 for(const [id,name,color,end] of [['blue','Azul Crystal','#17478b','#7260d2'],['mint','Menta suave','#e4f5f2','#c9e7ff'],['night','Azul profundo','#062c3c','#174c72']])items.push({...native('bg-'+id,name,'background','Degradados','fondo degradado background '+name,'◩',()=>{const d=E.document();E.applyDocument({...d,layers:[{id:crypto.randomUUID(),type:'rect',name:'Fondo · '+name,x:0,y:0,w:d.width,h:d.height,color,gradient:end,visible:true,locked:false,opacity:1},...d.layers]});E.toast('Fondo añadido detrás de los elementos, como capa editable.')}),swatch:[color,end]});
 function remember(item){recent=[item.id,...recent.filter(id=>id!==item.id)].slice(0,24);try{localStorage.setItem('unes_element_recents_v1',JSON.stringify(recent))}catch{}}
 for(const [kind,name,glyph]of [['circle','Circular','◯'],['rounded','Redondeado','▢'],['diamond','Rombo','◇'],['hexagon','Hexágono','⬡']])items.push({...native('frame-'+kind,name,'frame','Marcos','marco mascara foto encuadre '+name,glyph,()=>{const trigger=panel.querySelector('#frameGallery [aria-label="Añadir marco '+name+'"]');if(!trigger)throw Error('Los marcos aún se están cargando.');trigger.click();}),frameShape:kind});
 for(const [id,name,trigger,swatch]of [['solid','Crear sólido','newSolidFill',['#6256e9','#6256e9']],['gradient','Crear degradado','newGradientFill',['#2563eb','#ffadbb']]])items.push({...native('fill-'+id,name,'background','Rellenos','color solido degradado fondo transparente gradient', '◒',()=>{const b=panel.querySelector('#'+trigger);if(!b)throw Error('Los rellenos aún se están cargando.');b.click();}),swatch});
 async function insert(item,button){button.disabled=true;try{if(item.action)await item.action();else if(item.type==='icon'||item.id.startsWith('template-')){const r=await fetch(item.url);if(!r.ok)throw Error('No se pudo leer el gráfico.');const blob=await r.blob(),url=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(blob)});await E.addAsset({type:'image',url,name:item.name},{outsidePage:item.type==='icon'&&parkIcons})}else await E.addAsset({type:item.type,url:item.url,name:item.name});remember(item);if(type==='recent')render();}catch(e){E.toast(e.message||'No se pudo añadir el elemento.')}finally{button.disabled=false}}
 function choose(value,theme='Todos'){type=value;category=theme;render();if(value==='saved'){const component=panel.querySelector('#componentStudio');if(component)component.open=true;}panel.scrollTop=0;const b=$('#elementTypes [data-type="'+value+'"]');if(b)$('#elementTypes').scrollTo?.({left:Math.max(0,b.offsetLeft-30),behavior:'smooth'});}
 function tile(item){
  const button=document.createElement('button');button.type='button';button.className='element-tile element-tile-'+item.type;button.dataset.insert=item.id;button.title='Añadir '+item.name;button.setAttribute('aria-label','Añadir '+item.name);
  const visual=document.createElement('span');visual.className='element-visual';
  if(item.url){const image=document.createElement(item.type==='video'?'video':'img');image.src=item.url;if(item.type==='video'){image.preload='metadata';image.muted=true;}else{image.alt='';image.loading='lazy';}visual.append(image);}
  else if(item.type==='shape'){const shape=document.createElement('i');shape.className='element-shape element-shape-'+(item.shapeStyle?.kind||item.id);if(item.shapeStyle){shape.style.background=item.shapeStyle.color;if(item.shapeStyle.outlined)shape.classList.add('element-shape-outlined');}visual.append(shape);}
  else if(item.frameShape){const frame=document.createElement('i');frame.className='element-frame element-frame-'+item.frameShape;visual.append(frame);}
  else{const glyph=document.createElement('span');glyph.className='element-glyph';glyph.textContent=item.glyph||'▶';if(item.textStyle){const p=item.textStyle;Object.assign(glyph.style,{fontWeight:p.weight,fontSize:'18px',color:p.color,background:p.gradient?window.UnesPro.gradientCss({...p,w:200,h:70}):'',backgroundClip:p.gradient?'text':'',webkitTextFillColor:p.gradient?'transparent':''});}if(item.swatch){glyph.style.background='linear-gradient(135deg,'+item.swatch.join(',')+')';glyph.textContent='';}visual.append(glyph);}
  const label=document.createElement('span');label.className='element-tile-label';label.textContent=item.name;button.append(visual,label);button.onclick=()=>insert(item,button);
  if(item.textStyle)E.bindDrag?.(button,{kind:'creativeText',preset:item.textStyle.id});else if(['rect','circle'].includes(item.id))E.bindDrag?.(button,{kind:'element',type:item.id});else if(item.id.startsWith('text-'))E.bindDrag?.(button,{kind:'text',preset:item.id.slice(5)});else if(item.url&&['icon','image','video'].includes(item.type))E.bindDrag?.(button,{kind:'resource',asset:{type:item.type==='icon'?'image':item.type,url:item.url,name:item.name}});
  return button;
 }
 function group(root,kind,list,home,title,selection,headingTag='h3'){
  if(!list.length)return;const section=document.createElement('section');section.className='element-group element-group-'+kind;
  const head=document.createElement('div');head.className='element-group-heading';const h=document.createElement(headingTag);h.textContent=title||types[kind];head.append(h);
  if(home){const all=document.createElement('button');all.type='button';all.textContent='Ver todo';all.setAttribute('aria-label','Ver todos: '+h.textContent);all.onclick=()=>choose(selection||kind);head.append(all);}else{const count=document.createElement('span');count.className='element-group-count';count.textContent=list.length;head.append(count);}
  const grid=document.createElement('div');grid.className='element-grid-results'+(home?' element-row-preview':'');for(const item of home?list.slice(0,kind==='image'?4:6):list)grid.append(tile(item));section.append(head,grid);root.append(section);
 }
 function showIconFamilies(root,list,kind,overview,home){
  if(!list.length)return;
  const themes=new Map();
  for(const item of list){
   if(!themes.has(item.category))themes.set(item.category,new Map());
   const styles=themes.get(item.category),style=item.style||'Original';
   if(!styles.has(style))styles.set(style,[]);
   styles.get(style).push(item);
  }
  const order=['Finanzas','Negocios'];
  const rank=name=>order.includes(name)?order.indexOf(name):order.length;
  const sorted=[...themes].sort(([a],[b])=>rank(a)-rank(b)||a.localeCompare(b,'es'));
  const families=document.createElement('section');families.className='icon-families';
  if(overview){
   const head=document.createElement('div');head.className='element-group-heading';
   const title=document.createElement('h3');title.textContent='Familias de iconos';head.append(title);
   if(home){const all=document.createElement('button');all.type='button';all.textContent='Ver todas';all.onclick=()=>choose(kind);head.append(all);}
   const grid=document.createElement('div');grid.className='icon-family-grid';
   for(const [name,styles] of home?sorted.slice(0,6):sorted){
    const groups=[...styles.values()],count=groups.reduce((sum,items)=>sum+items.length,0);
    const card=document.createElement('button');card.type='button';card.className='icon-family-card';card.dataset.iconFamily=name;card.onclick=()=>choose(kind,name);
    const previews=document.createElement('span');previews.className='icon-family-preview';
    for(const item of [...groups].sort((a,b)=>b.length-a.length)[0].slice(0,3)){
     const img=document.createElement('img');img.src=item.url;img.alt='';img.loading='lazy';previews.append(img);
    }
    const label=document.createElement('strong');label.textContent=name;
    const total=document.createElement('small');total.textContent=count+' iconos';
    card.append(previews,label,total);grid.append(card);
   }
   families.append(head,grid);
  }else{
   for(const [name,styles] of sorted){
    const family=document.createElement('section');family.className='icon-family';family.dataset.iconTheme=name;
    const title=document.createElement('h3');title.textContent=name;family.append(title);
    for(const [style,items] of [...styles].sort(([a],[b])=>a.localeCompare(b,'es')))group(family,'icon',items,false,style,kind,'h4');
    families.append(family);
   }
  }
  root.append(families);
 }
 function render(){
  const query=$('#iconSearch').value.trim(),home=type==='all'&&!query&&category==='Todos';
  const iconType=type==='collection'||type==='icon',iconOverview=iconType&&!query&&category==='Todos';
  $('#elementTypes').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.type===type)));$('#iconCategories').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.textContent===category)));
  const words=normalize(query).split(/\s+/).filter(Boolean);let found=items.filter(i=>(type==='all'||(type==='recent'?recent.includes(i.id):type==='collection'?i.type==='icon'&&i.collection:i.type===type))&&(category==='Todos'||i.category===category)&&words.every(q=>normalize([i.name,i.category,i.style,i.tags,types[i.type],i.collection?'colecciones':''].join(' ')).includes(q)));
  if(type==='recent')found.sort((a,b)=>recent.indexOf(a.id)-recent.indexOf(b.id));else found.sort((a,b)=>a.name.localeCompare(b.name,'es'));
  const familyFound=(Catalog.families||[]).filter(i=>(type==='all'||type==='component'||type==='preset'&&Catalog.isIconPreset(i)||type==='recent'&&(Catalog.recentFamilies||[]).includes(i.pack+'/'+i.id+'/'+i.version))&&(category==='Todos'||i.category===category)&&Catalog.matches(i,query));
  const total=found.length+familyFound.length,messages=Object.values(loadMessages);$('#iconCount').textContent=(home?'Explora por categoría':iconOverview?total+' iconos en '+new Set(found.map(item=>item.category)).size+' familias':type==='saved'?'Tus componentes guardados en este equipo':total+(total===1?' resultado':' resultados'))+(messages.length?' · '+messages.join(' · '):'');
  $('#elementBack').hidden=home;$('#clearElementFilters').hidden=home;section.classList.toggle('is-browsing',home);$('#elementSavedSlot').hidden=type!=='saved';
  $('#elementBack').textContent=iconType&&!iconOverview?'‹ Todas las familias':'‹ Todos los elementos';
  const root=$('#iconGrid'),families=section.querySelector('.local-packs');root.replaceChildren();
  if(home){group(root,'recent',recent.map(id=>items.find(i=>i.id===id)).filter(Boolean),true,'Usados recientemente');}
  const kinds=type==='all'?[...(home?['collection']:[]),'shape','icon','image','frame','text','background','video']:[type];
  for(const kind of kinds){
   const entries=type==='all'?found.filter(i=>kind==='collection'?i.type==='icon'&&i.collection:i.type===kind&&(!home||kind!=='icon'||!i.collection)):found;
   if(kind==='collection'||kind==='icon'&&!home)showIconFamilies(root,entries,kind,home||iconOverview,home);
   else group(root,kind,entries,home,null,kind);
  }
  // The local pack module owns its thumbnails and can move this same node without
  // recreating source caches or insertion handlers.
  if(families){const first=root.querySelector('.element-group-image');if(first)first.before(families);else root.append(families);}
  if(!found.length&&!familyFound.length&&type!=='saved'){const empty=document.createElement('p');empty.className='catalog-empty';empty.textContent=type==='recent'?'Los elementos que añadas aparecerán aquí.':type==='image'||type==='video'?'No hay archivos con estos filtros. Súbelos desde Biblioteca o cambia la búsqueda.':'No hay resultados. Prueba otra palabra o cambia los filtros.';root.append(empty);}
  Catalog.state={type,category,query};window.dispatchEvent(new Event('unes:element-filter'));
 }
 function themes(){const root=$('#iconCategories');root.replaceChildren();for(const name of ['Todos',...new Set([...items,...(Catalog.families||[])].map(i=>i.category))]){const b=document.createElement('button');b.textContent=name;b.onclick=()=>{category=name;render()};root.append(b)}}
 for(const [value,label] of Object.entries(types)){const b=document.createElement('button');b.textContent=label;b.dataset.type=value;b.onclick=()=>choose(value);$('#elementTypes').append(b)}
 window.addEventListener('unes:element-families',()=>{themes();render()});
 Catalog.selectType=choose;
 Catalog.selectCategory=value=>{category=value;render()};
 $('#elementTypePrev').onclick=()=>$('#elementTypes').scrollBy?.({left:-160,behavior:'smooth'});$('#elementTypeNext').onclick=()=>$('#elementTypes').scrollBy?.({left:160,behavior:'smooth'});
 $('#elementBack').onclick=()=>{
  const filteredIcons=(type==='collection'||type==='icon')&&(category!=='Todos'||$('#iconSearch').value.trim());
  $('#iconSearch').value='';choose(filteredIcons?type:'all');
 };
 $('#elementFilterToggle').onclick=()=>{const toggle=$('#elementFilterToggle'),open=toggle.getAttribute('aria-expanded')!=='true';toggle.setAttribute('aria-expanded',String(open));$('#elementFilters').hidden=!open;};
 // Late-mounted tools keep their existing listeners, but no longer sit above search.
 function organize(){for(const item of panel.querySelectorAll('#frameGallery,.fill-library'))item.hidden=true;const component=panel.querySelector('#componentStudio'),slot=$('#elementSavedSlot');if(component&&component.parentNode!==slot){slot.append(component);component.hidden=false;component.open=type==='saved';}}
 const mounts=new MutationObserver(organize);mounts.observe(panel,{childList:true,subtree:true});organize();window.addEventListener('pagehide',()=>mounts.disconnect(),{once:true});
 $('#iconSearch').oninput=render;$('#clearElementFilters').onclick=()=>{type='all';category='Todos';$('#iconSearch').value='';render()};
 async function assets(){if(mediaLoading||!window.UnesBackend?.available)return;mediaLoading=true;$('#reloadElementAssets').disabled=true;try{const data=await window.UnesBackend.request('/assets');items=items.filter(i=>!i.library);for(const item of data.items||[])items.push({...item,id:'asset-'+item.id,library:true,category:'Mis archivos',tags:item.type==='video'?'video pelicula clip archivo':'foto fotografia imagen recurso archivo'});delete loadMessages.assets;themes();render()}catch{loadMessages.assets='No se pudieron actualizar los archivos';render()}finally{mediaLoading=false;$('#reloadElementAssets').disabled=false}}
 async function bundled(){
  if(bundledLoading)return;bundledLoading=true;
  async function catalog(key,url,prefix,type){
   try{const response=await fetch(url);if(!response.ok)throw Error();const list=await response.json();if(!Array.isArray(list))throw Error();
    const valid=list.filter(i=>i&&typeof i.id==='string'&&typeof i.name==='string'&&typeof i.category==='string'&&(type==='icon'?/^\/icons\/[a-z0-9-]+\.png$/.test(i.url):i.type==='image'&&/^\/template-gallery\/assets\/[a-z0-9-]+\.png$/.test(i.url)));
    if(list.length&&!valid.length)throw Error();const unique=new Map(valid.map(i=>[prefix+i.id,{...i,id:prefix+i.id,type,bundledSource:key}]));
    items=items.filter(i=>i.bundledSource!==key);items.push(...unique.values());delete loadMessages[key];
   }catch{loadMessages[key]=key==='icons'?'Gráficos no disponibles · pulsa Actualizar':'Recursos de plantillas no disponibles · pulsa Actualizar'}
  }
  try{await Promise.all([catalog('icons','/icons/catalog.json','icon-','icon'),catalog('resources','/template-gallery/resources.json','template-','image')]);themes();render()}finally{bundledLoading=false}
 }
 $('#parkCatalogIcons').onclick=event=>{parkIcons=!parkIcons;event.currentTarget.setAttribute('aria-pressed',String(parkIcons));};
 $('#elementTemplates').onclick=()=>document.querySelector('[data-panel=templates]')?.click();
 $('#elementUpload').onclick=()=>panel.querySelector('[data-add=image]')?.click();$('#reloadElementAssets').textContent='↻ Actualizar';$('#reloadElementAssets').title='Reintentar gráficos, imágenes de plantillas y biblioteca';
 $('#reloadElementAssets').onclick=()=>{bundled();assets()};window.addEventListener('unes:assets',assets);window.addEventListener('unes:library-changed',assets);document.querySelector('[data-panel=elements]')?.addEventListener('click',()=>{assets();if(loadMessages.icons||loadMessages.resources)bundled()});
 // Keep native insertion controls mounted and their handlers intact.
 for(const node of [...panel.children])if(node!==section&&!node.matches('.panel-heading,.local-packs'))node.hidden=true;
 await bundled();assets();
})();
