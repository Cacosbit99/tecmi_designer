window.UnesPanelsReady=(async()=>{
  'use strict';
  const E=window.UnesEditor,A=window.UnesBackend;
  await Promise.all([E.ready,A.ready]);
  const G=window.UnesGallery;await G?.ready;
  const $=s=>document.querySelector(s),norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const el=(tag,text,className)=>{const node=document.createElement(tag);if(text)node.textContent=text;if(className)node.className=className;return node};
  const action=(text,fn)=>{const b=el('button',text);b.type='button';b.onclick=async()=>{b.disabled=true;try{await fn()}catch(error){E.toast(error.message)}finally{b.disabled=false}};return b};
  const option=(value,text)=>{const o=el('option',text);o.value=value;return o};
  const previewSizes=new WeakMap(),previewObserver=window.ResizeObserver?new ResizeObserver(entries=>{for(const {target} of entries){if(!target.isConnected){previewObserver.unobserve(target);continue}previewSizes.get(target)?.()}}):null;
  function preview(root,doc){
    root.classList.add('studio-preview');root.replaceChildren();const page=el('div',null,'studio-preview-page');
    Object.assign(page.style,{width:doc.width+'px',height:doc.height+'px',background:doc.background});
    const scale=()=>page.style.transform=`translate(-50%,-50%) scale(${Math.min((root.clientWidth||240)/doc.width,(root.clientHeight||140)/doc.height)})`;
    for(const l of doc.layers.filter(l=>l.visible)){
      const node=el(l.type==='image'?'img':l.type==='video'?'video':'div');
      Object.assign(node.style,{position:'absolute',left:l.x+'px',top:l.y+'px',width:l.w+'px',height:l.h+'px',opacity:l.opacity,transform:`rotate(${l.rotation||0}deg)`,borderRadius:l.type==='circle'?'50%':(l.radius||0)+'px'});
      if(['image','video'].includes(l.type)){node.src=l.src;node.alt='';node.style.objectFit=l.fit||'cover'}
      else if(l.type==='text'){node.textContent=l.text;Object.assign(node.style,{color:l.color,fontSize:l.fontSize+'px',fontWeight:l.weight,fontFamily:l.fontFamily||'Inter',lineHeight:l.lineHeight||1.14,textAlign:l.textAlign||'left',whiteSpace:'pre-wrap',letterSpacing:(l.letterSpacing||0)+'px',fontStyle:l.italic?'italic':'normal',textDecoration:l.underline?'underline':'none'})}
      else node.style.background=l.gradient?`linear-gradient(135deg,${l.color},${l.gradient})`:l.color;
      if(l.shadow?.enabled){const s=l.shadow;node.style.filter=`drop-shadow(${s.x}px ${s.y}px ${s.blur/2}px ${s.color+Math.round(s.opacity*255).toString(16).padStart(2,'0')})`}if(l.outline?.enabled){const width=Math.min(l.outline.width,l.w/2,l.h/2),color=l.outline.color+Math.round(l.outline.opacity*255).toString(16).padStart(2,'0');if(l.type==='text')Object.assign(node.style,{webkitTextStroke:(width*2)+'px '+color,paintOrder:'stroke fill'});else if(!window.UnesPro?.silhouetteImage?.(l))Object.assign(node.style,{outline:width+'px solid '+color,outlineOffset:-width+'px'})}
      if(l.type==='text'&&window.UnesPro?.decorateText){const face=document.createElement('div');face.textContent=l.text;node.textContent='';node.append(face);window.UnesPro.decorateText(face,l)}
      if(l.mask||window.UnesPro?.silhouetteImage?.(l)){const wrapper=el('div');wrapper.style.cssText=node.style.cssText;node.style.cssText='position:absolute;inset:0;width:100%;height:100%;object-fit:'+(l.fit||'cover');wrapper.append(node);window.UnesPro.wrapImageMask(wrapper,l);window.UnesPro.wrapImageOutline(wrapper,l);page.append(wrapper)}else page.append(node);
    }
    root.append(page);scale();previewSizes.set(root,scale);queueMicrotask(()=>{if(root.isConnected){scale();previewObserver?.observe(root)}});return scale;
  }
  window.UnesPreviews={document:preview};
  // Keep existing controls mounted: their event handlers remain available in the full gallery.
  const templates=$('#panel-templates');templates.classList.add('studio-templates');
  const gallery=el('section',null,'studio-section');gallery.id='inlineTemplates';
  const search=el('input');search.type='search';search.placeholder='Buscar plantillas…';search.setAttribute('aria-label','Buscar en la galería de plantillas');
  const category=el('select');category.setAttribute('aria-label','Categoría de plantillas');
  category.append(option('','Todas las categorías'),option('saved','Mis plantillas'),option('basics','Básicas y estilos'));
  for(const name of [...new Set((G?.items()||[]).map(i=>i.category))].sort())category.append(option(name,name));
  const controls=el('div',null,'studio-controls');controls.append(search,category);
  const templateStatus=el('p',null,'studio-note');templateStatus.setAttribute('role','status');
  const grid=el('div',null,'studio-gallery');grid.id='inlineTemplateGrid';
  const actions=el('div',null,'studio-actions');
  actions.append(action('Galería temática',()=>G.open()),action('Ver elementos',()=>document.querySelector('[data-panel=elements]').click()),action('Crear flyer',()=>$('#openFlyerStudio')?.click()),action('Guardar plantilla',async()=>{await A.request('/templates','POST',{document:E.document()});await refreshTemplates();E.toast('Plantilla guardada.')}));
  gallery.append(controls,actions,templateStatus,grid);templates.querySelector('.panel-heading').after(gallery);
  const basics=[];
  for(const key of ['thumbnail','poster','social']){const doc=E.template?.(key);if(doc)basics.push({id:'basic-'+key,name:doc.name,category:'basics',document:doc,local:true})}
  for(const preset of window.UnesFlyers?.presets||[]){const doc=window.UnesFlyers.compile(preset);basics.push({id:'style-'+preset.id,name:preset.name,category:'basics',document:doc,local:true})}
  let saved=[];
  function renderTemplates(){
    const q=norm(search.value),cat=category.value;
    const all=[...(G?.items()||[]).map(i=>({...i,saved:false})),...basics,...saved.map(i=>({...i,saved:true,category:'saved'}))];
    const items=all.filter(i=>(!cat||i.category===cat)&&norm(i.name+' '+(i.saved?'Mis plantillas':i.local?'Básicas y estilos':i.category)).includes(q));
    grid.replaceChildren();templateStatus.textContent=items.length+' plantillas · se abren como copia editable';
    for(const item of items){
      const card=el('article',null,'studio-tile'),use=action('Usar '+item.name,async()=>{
        if(E.running)throw Error('Espera a que termine el flujo activo.');
        if(item.local){await G.useDocument(item.document)}
        else if(item.saved){await E.save();const recovered=await window.UnesStore.preservePending?.();if(recovered)E.replace(recovered);if(!await window.UnesStore.flush())throw Error('No se pudo guardar tu diseño.');const result=await A.request('/templates/'+item.id);E.replace(await window.UnesStore.create(result.document));}
        else await G.use(item.id);
      });
      use.className='studio-thumb';use.setAttribute('aria-label','Usar plantilla '+item.name);use.replaceChildren();
      if(item.saved||item.local){preview(use,item.document)}else{const img=el('img');img.src=item.preview;img.alt=item.name;img.loading='lazy';use.append(img)}
      card.append(use,el('b',item.name),el('small',item.saved?'Mis plantillas':item.local?'Básicas y estilos':item.category));grid.append(card);
    }
    if(!items.length)templateStatus.textContent='No hay plantillas con estos filtros.';
  }
  async function refreshTemplates(){
    try{if(A.available){const list=await A.request('/templates');saved=await Promise.all(list.items.map(async item=>({...item,...await A.request('/templates/'+item.id)})))}}catch(error){E.toast(error.message)}renderTemplates();
  }
  search.oninput=renderTemplates;category.onchange=renderTemplates;

  const library=$('#panel-assets');library.classList.add('studio-library');library.querySelector('h2').textContent='Biblioteca';
  library.querySelector('.panel-heading p').textContent='Tus recursos, organizados y listos para arrastrar al lienzo.';
  const section=el('section',null,'studio-section');section.id='libraryBrowser';
  const librarySearch=el('input');librarySearch.type='search';librarySearch.placeholder='Buscar recursos…';librarySearch.setAttribute('aria-label','Buscar recursos de Biblioteca');
  const folders=el('select');folders.setAttribute('aria-label','Carpeta de Biblioteca');
  const kind=el('select');kind.setAttribute('aria-label','Tipo de recurso');kind.append(option('','Todos los tipos'),option('image','Imágenes'),option('video','Videos'));
  const sort=el('select');sort.setAttribute('aria-label','Orden de Biblioteca');sort.append(option('recent','Más recientes'),option('name','Nombre A–Z'));
  const filters=el('div',null,'studio-controls');filters.append(librarySearch,folders,kind,sort);
  const input=el('input');input.type='file';input.multiple=true;input.accept='image/png,image/jpeg,image/webp,video/mp4';input.hidden=true;input.id='libraryFiles';
  const libraryStatus=el('p',null,'studio-note');libraryStatus.setAttribute('role','status');
  const libraryGrid=el('div',null,'studio-gallery');libraryGrid.id='libraryGrid';
  const libraryActions=el('div',null,'studio-actions');
  libraryActions.append(action('↑ Subir archivos',()=>input.click()),action('+ Carpeta',async()=>{const name=prompt('Nombre de la carpeta');if(!name?.trim())return;const folder=await A.request('/folders','POST',{name:name.trim()});await refreshLibrary();folders.value=folder.id;renderLibrary()}),action('↻',refreshLibrary));
  section.append(libraryActions,filters,input,libraryStatus,libraryGrid);library.querySelector('.panel-heading').after(section);
  let assets=[],folderItems=[],refreshId=0;
  function renderLibrary(){
    const filtered=assets.filter(i=>norm(i.name).includes(norm(librarySearch.value))&&(!kind.value||i.type===kind.value)&&(!folders.value||(folders.value==='none'?!i.folder:i.folder===folders.value)));
    if(sort.value==='name')filtered.sort((a,b)=>a.name.localeCompare(b.name,'es'));
    libraryGrid.replaceChildren();libraryStatus.textContent=filtered.length+' recursos · arrastra o pulsa para añadir';
    for(const item of filtered){
      const card=el('article',null,'studio-tile'),add=action('Añadir '+item.name,()=>E.addAsset(item));add.replaceChildren();add.className='studio-thumb';add.setAttribute('aria-label','Añadir recurso '+item.name);
      const media=el(item.type==='video'?'video':'img');media.src=item.url;media.alt=item.name;if(item.type==='image')media.loading='lazy';else media.preload='metadata';add.append(media);E.bindDrag(add,{kind:'resource',asset:item});
      const move=el('select');move.setAttribute('aria-label','Carpeta de '+item.name);move.append(option('','Sin carpeta'),...folderItems.map(f=>option(f.id,f.name)));move.value=item.folder||'';
      move.onchange=async()=>{move.disabled=true;try{await A.request('/assets/'+item.id,'PATCH',{folder:move.value||null});await refreshLibrary();window.dispatchEvent(new Event('unes:library-changed'))}catch(error){E.toast(error.message);move.value=item.folder||''}finally{move.disabled=false}};
      const rename=action('Renombrar',async()=>{const name=prompt('Nombre del recurso',item.name);if(!name?.trim())return;await A.request('/assets/'+item.id,'PATCH',{name:name.trim()});await refreshLibrary()});
      card.append(add,el('b',item.name),move,rename);libraryGrid.append(card);
    }
    if(!filtered.length)libraryStatus.textContent='No hay recursos aquí. Sube archivos o cambia los filtros.';
  }
  async function refreshLibrary(){
    const id=++refreshId;
    try{const [a,f]=await Promise.all([A.request('/assets'),A.request('/folders')]);if(id!==refreshId)return;assets=a.items;folderItems=f.items;const old=folders.value;folders.replaceChildren(option('','Todas las carpetas'),option('none','Sin carpeta'),...folderItems.map(i=>option(i.id,i.name)));folders.value=old;renderLibrary()}catch(error){libraryStatus.textContent=error.message}
  }
  input.onchange=async()=>{
    const files=[...input.files];input.value='';if(!files.length)return;input.disabled=true;const target=folders.value;let count=0;const errors=[];
    for(const file of files){try{
      if(!['image/png','image/jpeg','image/webp','video/mp4'].includes(file.type)||file.size>15*1024*1024)throw Error('Usa PNG, JPG, WEBP o MP4 de hasta 15 MB.');
      const data=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(Error('No se pudo leer el archivo.'));r.readAsDataURL(file)});
      const asset=await A.request('/assets','POST',{name:file.name,data});count++;
      if(target&&target!=='none')await A.request('/assets/'+asset.id,'PATCH',{folder:target});
    }catch(error){errors.push(file.name+': '+error.message)}}
    window.dispatchEvent(new Event('unes:assets'));await refreshLibrary();input.disabled=false;libraryStatus.textContent=count+' archivos subidos.'+(errors.length?' '+errors.join(' · '):'');
  };
  [librarySearch,folders,kind,sort].forEach(node=>node.addEventListener(node===librarySearch?'input':'change',renderLibrary));
  document.querySelectorAll('[data-panel]').forEach(b=>b.addEventListener('click',()=>{if(b.dataset.panel==='templates')refreshTemplates();if(b.dataset.panel==='assets')refreshLibrary()}));
  window.addEventListener('unes:assets',refreshLibrary);
  renderTemplates();await Promise.all([refreshTemplates(),refreshLibrary()]);
})();
