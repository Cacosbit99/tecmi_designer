(() => {
  const api=window.UnesBackend,store=window.UnesStore,editor=window.UnesEditor;
  const app=document.querySelector('.app');
  let page='start',filter='',folder='',items=[],folders=[],working=false,projectStatus='',recentStatus='',theme='',style='',catalog=[],refreshRevision=0,initialView=false,reconnecting=null;
  const projectPage=()=>['start','projects'].includes(page),normalize=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const labels={draft:'Borrador',in_progress:'En curso',completed:'Finalizado'};
  const home=document.createElement('main');home.id='homeView';home.hidden=true;
  home.innerHTML=`<header class="home-header"><div class="tecmi-brand-lockup"><img src="/assets/tecmi-designer-icon.png" width="48" height="48" alt=""><span>Tecmilenio Designer</span></div><button id="resumeEditor">Volver al editor →</button></header>
  <div class="home-shell"><aside class="home-sidebar"><nav aria-label="Espacio de trabajo"><button data-home="start"><span>Inicio</span></button><button data-home="projects"><span>Proyectos</span></button><button data-home="templates"><span>Plantillas</span></button><button data-home="library"><span>Biblioteca</span></button><button data-home="brand"><span>Marca</span></button><button data-home="providers"><span>Conexiones de IA</span></button></nav><p>Tus diseños y recursos se guardan en este equipo.</p></aside>
  <section class="home-body"><div class="home-intro"><div><span class="eyebrow">TU ESPACIO CREATIVO</span><h1 id="homeTitle">¿Qué vas a crear hoy?</h1><p id="homeDescription">Retoma una idea o empieza con una plantilla editable.</p></div><button id="homeCreate" class="btn primary">＋ Crear diseño</button></div>
  <div id="homeOverview" class="home-overview"><button data-overview="pending"><b id="pendingCount">0</b><span>Diseños pendientes</span></button><button data-overview="completed"><b id="completedCount">0</b><span>Finalizados</span></button><button data-overview="templates"><b id="templateCount">0</b><span>Plantillas editables</span></button></div>
  <div class="home-tools"><input id="homeSearch" type="search" placeholder="Buscar diseños o plantillas…" aria-label="Buscar documentos o archivos"><select id="projectStatusFilter" aria-label="Filtrar proyectos por estado"><option value="">Todos los estados</option><option value="pending">Pendientes</option><option value="draft">Borradores</option><option value="in_progress">En curso</option><option value="completed">Finalizados</option></select><select id="folderFilter" aria-label="Filtrar por carpeta" hidden></select><button id="createFolder" hidden>Nueva carpeta</button><button id="libraryUpload" hidden>Subir archivos</button></div>
  <p id="homeStatus" role="status"></p><section id="homeBrandSection" class="home-brand-section" aria-label="Kit de marca" hidden></section><section id="homeProjectsSection"><div class="home-section-heading"><div><h2 id="homeProjectsTitle">Continúa donde lo dejaste</h2><p id="homeProjectsDescription">Tus proyectos más recientes.</p></div><div id="homeRecentFilters" role="group" aria-label="Filtrar proyectos recientes"><button data-recent-status="" aria-pressed="true">Todos</button><button data-recent-status="in_progress" aria-pressed="false">En curso</button><button data-recent-status="draft" aria-pressed="false">Borradores</button><button data-recent-status="completed" aria-pressed="false">Finalizados</button></div><button id="homeAllProjects">Ver todos →</button></div><div id="homeCards" class="home-grid"></div></section>
  <section id="homeTemplateSection"><div class="home-section-heading"><div><h2>Encuentra tu próxima idea</h2><p>Elige una categoría y modifica cada elemento a tu estilo.</p></div><button id="homeAllTemplates">Ver todas →</button></div><div id="homeCategories" class="home-categories" role="group" aria-label="Categorías de plantillas"></div><div class="home-template-tools"><select id="homeTemplateStyle" aria-label="Estilo de las plantillas"><option value="">Todos los estilos</option></select><p id="homeTemplateCount" role="status"></p></div><div id="homeTemplates" class="home-template-grid"></div></section></section></div>`;
  document.body.append(home);
  const $=selector=>home.querySelector(selector);
  const status=text=>$('#homeStatus').textContent=text;
  const btn=(text,action)=>{const b=document.createElement('button');b.textContent=text;b.onclick=()=>perform(action);return b;};
  async function perform(action) {if(working)return;working=true;home.inert=true;home.setAttribute('aria-busy','true');try{await action();}catch(error){status(error.message);}finally{working=false;home.inert=false;home.removeAttribute('aria-busy');}}
  async function saveBeforeLeave() {await editor.save();const recovered=await store.preservePending?.();if(recovered){editor.replace(recovered);editor.toast('Cambios conservados en «'+recovered.name+'».');}if(!await store.flush())throw new Error('No se pudieron conservar los cambios locales. Vuelve al editor antes de cambiar de diseño.');}
  function resume(){initialView=true;home.hidden=true;app.hidden=false;editor.refresh();}
  async function show(target='start') {
    if(editor.running){editor.toast('Cancela el flujo antes de abrir Inicio.');return;}
    initialView=true;page=target;document.querySelector('#closeAiStudio')?.click();app.hidden=true;home.hidden=false;home.scrollTop=0;$('#resumeEditor').focus();const revision=refreshRevision+1;
    try{await refresh()}catch(error){if(page!==target||refreshRevision!==revision)return;items=[];renderCards();status('No se pudo actualizar Inicio: '+error.message+' Puedes volver al editor; tu diseño sigue abierto.')}
  }
  async function refresh(){
    const requestRevision=++refreshRevision;
    home.dataset.homeSection=page;$('#homeRecentFilters').hidden=page!=='start';
    status('Cargando…');
    $('#homeTitle').textContent={start:'¿Qué vas a diseñar hoy?',templates:'Plantillas para cada idea',projects:'Proyectos',library:'Biblioteca',brand:'Kit de marca',providers:'Conexiones de IA'}[page];
    $('#homeDescription').textContent={start:'',templates:'Explora por categoría y crea una copia para personalizarla.',projects:'Organiza tus diseños por estado y continúa donde lo dejaste.',library:'Imágenes y videos organizados para todos tus proyectos.',brand:'Aplica el logotipo, la paleta y la tipografía a tus diseños.',providers:'Elige un proveedor y un modelo compatible en cada bloque.'}[page];
    $('#homeSearch').placeholder=page==='library'?'Buscar recursos de tu biblioteca…':page==='projects'?'Buscar mis diseños…':'Buscar proyectos y plantillas';
    $('#homeCreate').hidden=!projectPage()&&page!=='templates';
    $('#homeSearch').hidden=['brand','providers'].includes(page);
    for(const id of ['folderFilter','createFolder','libraryUpload'])$('#'+id).hidden=page!=='library';
    home.querySelectorAll('[data-home]').forEach(button=>{
      const active=button.dataset.home===page;
      button.classList.toggle('active',active);
      if(active)button.setAttribute('aria-current','page');
      else button.removeAttribute('aria-current');
    });
    $('#homeOverview').hidden=page!=='start';$('#projectStatusFilter').hidden=page!=='projects';$('#homeTemplateSection').hidden=!['start','templates'].includes(page);$('#homeProjectsSection').hidden=['templates','brand'].includes(page);$('#homeBrandSection').hidden=page!=='brand';$('#homeAllProjects').hidden=page!=='start';$('#homeAllTemplates').hidden=page==='templates';$('#homeProjectsTitle').textContent=page==='start'?'Continúa donde lo dejaste':page==='projects'?'Todos tus diseños':page==='library'?'Recursos de tu biblioteca':'Proveedores disponibles';$('#homeProjectsDescription').hidden=page!=='start';$('#projectStatusFilter').value=projectStatus;
    if(['start','templates'].includes(page))loadCatalog().then(()=>{if(['start','templates'].includes(page))renderTemplates()}).catch(()=>$('#homeTemplateCount').textContent='No se pudo cargar la galería. Puedes reintentar desde Plantillas.');
    let nextItems,nextFolders,nextBrand;
    if(projectPage())nextItems=(await api.request('/projects')).items;
    else if(page==='library'){nextItems=(await api.request('/assets')).items;nextFolders=(await api.request('/folders')).items;}
    else if(page==='brand'){nextItems=[];$('#homeBrandSection').replaceChildren();nextBrand=await api.request('/brand');}
    else if(page==='templates')nextItems=[];else nextItems=(await api.request('/providers')).items;
    if(requestRevision!==refreshRevision)return;items=nextItems;if(nextFolders){folders=nextFolders;renderFolders();}
    status(store.current?.dirty?'Hay cambios locales pendientes. Al abrir otro diseño se conservarán en una copia de recuperación.':'');renderCards();
    if(nextBrand)renderBrand(nextBrand);
  }
  function renderBrand(brand){
    const root=$('#homeBrandSection');
    const logo=document.createElement('img');
    logo.src=brand.logo;logo.alt='Logo '+brand.name;logo.width=160;logo.height=96;
    const font=document.createElement('p');
    font.className='home-brand-font';
    font.textContent='Tipografía · '+(window.UnesFonts?.entries?.get(brand.font)?.name||brand.font);
    const palette=document.createElement('div');
    palette.className='home-brand-colors';palette.setAttribute('role','group');palette.setAttribute('aria-label','Paleta de marca');
    for(const color of brand.colors){
      const swatch=btn(color,()=>{editor.applyColor(color);resume();});
      swatch.setAttribute('aria-label','Aplicar '+color+' al diseño');
      const chip=document.createElement('span');chip.style.backgroundColor=color;swatch.prepend(chip);palette.append(swatch);
    }
    const actions=document.createElement('div');actions.className='home-brand-actions';
    actions.append(
      btn('Añadir logo al diseño',()=>{editor.addAsset({type:'image',url:brand.logo,name:'Logo '+brand.name});resume();}),
      btn('Configurar marca en el editor',()=>{resume();app.querySelector('[data-panel="brand"]')?.click();})
    );
    root.replaceChildren(logo,palette,font,actions);
  }
  function renderFolders(){
    const select=$('#folderFilter');select.replaceChildren();
    for(const item of [{id:'',name:'Todas las carpetas'},{id:'none',name:'Sin carpeta'},...folders]){
      const option=document.createElement('option');option.value=item.id;option.textContent=item.name;select.append(option);
    }
    select.value=folder;
  }
  function renderCards(){
    const cards=$('#homeCards');cards.replaceChildren();if(['templates','brand'].includes(page))return;
    const state=page==='start'?recentStatus:projectStatus;let visible=items.filter(item=>normalize(item.name).includes(normalize(filter))&&(!projectPage()||!state||(state==='pending'?(item.status||'draft')!=='completed':(item.status||'draft')===state))&&(page!=='library'||!folder||(folder==='none'?!item.folder:item.folder===folder)));if(page==='start')visible=visible.slice(0,3);if(projectPage()){$('#pendingCount').textContent=items.filter(i=>i.status!=='completed').length;$('#completedCount').textContent=items.filter(i=>i.status==='completed').length;}
    if(!visible.length){const empty=document.createElement('p');empty.className='home-empty';empty.textContent=projectPage()?(items.length?'No hay diseños con esta búsqueda o estado.':'Aquí aparecerán tus proyectos. Crea un diseño o elige una plantilla.'):'No hay resultados para esta búsqueda.';cards.append(empty);}
    for(const item of visible){
      const card=document.createElement('article');card.className='home-card';card.dataset.id=item.id;
      const preview=document.createElement(projectPage()?'button':'div');preview.className='home-preview';if(projectPage()){preview.type='button';preview.setAttribute('aria-label','Abrir proyecto '+item.name);}
      if(projectPage()){preview.style.background=item.background;const image=document.createElement('img');if(api.projectPreview)api.projectPreview(image,item.id,item.revision);else image.src='/api/projects/'+item.id+'/preview.svg?v='+item.revision;image.alt='Vista previa de '+item.name;image.loading='lazy';preview.append(image);}
      else if(page==='library'){const media=document.createElement(item.type==='image'?'img':'video');media.src=item.url;media.alt=item.name;if(item.type==='video'){media.controls=true;media.preload='metadata';}else media.loading='lazy';preview.append(media);}
      else {preview.classList.add('provider-preview');preview.textContent=item.configured?(item.id==='aihorde'?'Disponible':'Clave configurada'):'Sin clave';}
      if(projectPage()){const badge=document.createElement('span');badge.className='project-state state-'+(item.status||'draft');badge.textContent=labels[item.status]||labels.draft;preview.append(badge);}
      const title=document.createElement('h2');title.textContent=item.name;
      const detail=document.createElement('p');detail.textContent=projectPage()?`${item.width} × ${item.height} · ${new Date(item.updated).toLocaleDateString()}`:page==='library'?`${item.mime} · ${(item.size/1024/1024).toFixed(1)} MB`:item.note;
      const actions=document.createElement('div');actions.className='home-card-actions';
      if(projectPage()){
        const stateSelect=document.createElement('select');stateSelect.className='project-state-select';stateSelect.setAttribute('aria-label','Estado de '+item.name);for(const [value,label] of Object.entries(labels)){const option=document.createElement('option');option.value=value;option.textContent=label;stateSelect.append(option)}stateSelect.value=item.status||'draft';stateSelect.onchange=()=>perform(async()=>{try{await api.request('/projects/'+item.id,'PATCH',{status:stateSelect.value});await refresh()}catch(e){stateSelect.value=item.status||'draft';throw e}});actions.append(stateSelect);
        const openProject=async()=>{await saveBeforeLeave();editor.replace(await store.open(item.id));resume();};preview.onclick=()=>perform(openProject);const titleButton=document.createElement('button');titleButton.className='home-project-title';titleButton.textContent=item.name;titleButton.onclick=()=>perform(openProject);title.replaceChildren(titleButton);
        actions.append(btn('Abrir',openProject),
          btn('Duplicar',async()=>{await saveBeforeLeave();const copy=(await api.request('/projects/'+item.id)).document;copy.name+=' copia';editor.replace(await store.create(copy));await refresh();}),
          btn('Renombrar',async()=>{const name=prompt('Nombre del proyecto',item.name);if(!name?.trim())return;if(item.id===store.current.id){const copy=editor.document();copy.name=name.trim().slice(0,150);editor.replace(copy);await editor.save();}else{const record=await api.request('/projects/'+item.id);record.document.name=name.trim().slice(0,150);await api.request('/projects/'+item.id,'PUT',{document:record.document,revision:record.revision});}await refresh();}),
          btn('Eliminar',async()=>{if(item.id===store.current.id)throw new Error('Abre otro documento antes de eliminar el actual.');if(confirm('¿Eliminar este proyecto y sus versiones?')){await api.request('/projects/'+item.id,'DELETE',{revision:item.revision});await refresh();}}));
      }else if(page==='library'){
        actions.append(btn('Añadir al diseño',()=>{editor.addAsset(item);resume();}),btn('Renombrar',async()=>{const name=prompt('Nombre del recurso',item.name);if(name?.trim()){await api.request('/assets/'+item.id,'PATCH',{name:name.trim()});await refresh();}}));
        const select=document.createElement('select');select.setAttribute('aria-label','Carpeta de '+item.name);
        for(const f of [{id:'',name:'Sin carpeta'},...folders]){const option=document.createElement('option');option.value=f.id;option.textContent=f.name;select.append(option);}
        select.value=item.folder||'';select.onchange=()=>perform(async()=>{await api.request('/assets/'+item.id,'PATCH',{folder:select.value||null});await refresh();});actions.append(select);
      }else {
        const list=document.createElement('ul');for(const model of item.models){const li=document.createElement('li');li.textContent=model.name;list.append(li);}actions.append(list);
      }
      if(projectPage()){const more=document.createElement('details');more.className='home-more';const summary=document.createElement('summary');summary.textContent='Más';summary.setAttribute('aria-label','Más acciones de '+item.name);const secondary=document.createElement('div');[...actions.querySelectorAll('button')].slice(1).forEach(button=>secondary.append(button));more.append(summary,secondary);actions.append(more);}
      card.append(preview,title,detail,actions);cards.append(card);
    }
  }
  let catalogPromise;
  function loadCatalog(){
    if(!catalogPromise)catalogPromise=fetch('/template-gallery/catalog.json').then(async r=>{if(!r.ok)throw Error('No se pudo cargar la galería.');const data=await r.json();if(!Array.isArray(data))throw Error('Catálogo no válido.');catalog=data;const select=$('#homeTemplateStyle');for(const value of [...new Set(catalog.map(i=>i.style))].sort()){const option=document.createElement('option');option.value=option.textContent=value;select.append(option)}return catalog}).catch(e=>{catalogPromise=null;throw e});
    return catalogPromise;
  }
  function renderTemplates(){
    if(!['start','templates'].includes(page))return;
    $('#templateCount').textContent=catalog.length;const categories=$('#homeCategories');categories.replaceChildren();
    const themes=[...new Set(catalog.map(i=>i.category))].sort((a,b)=>a.localeCompare(b,'es'));
    for(const category of ['',...themes]){const button=document.createElement('button');button.textContent=category||'Todas';button.setAttribute('aria-pressed',String(theme===category));button.onclick=()=>{theme=category;renderTemplates()};categories.append(button)}
    const matches=catalog.filter(i=>(!theme||i.category===theme)&&(!style||i.style===style)&&normalize(i.name+' '+i.category+' '+i.style).includes(normalize(filter)));
    const featured=matches.filter(item=>item.featured);
    const visible=page==='start'?(filter.trim()||theme||style?matches.slice(0,8):featured.length?featured:matches.slice(0,4)):matches;
    $('#homeTemplateCount').textContent=visible.length===matches.length?matches.length+' plantillas':visible.length+' de '+matches.length+' plantillas';
    const grid=$('#homeTemplates');grid.replaceChildren();
    for(const item of visible){const card=document.createElement('article');card.className='home-template-card';const preview=document.createElement('button');preview.className='home-template-preview';preview.setAttribute('aria-label','Usar plantilla '+item.name);const image=document.createElement('img');image.alt=item.name;image.loading='lazy';if(window.UnesGallery?.preview)window.UnesGallery.preview(item.preview).then(url=>image.src=url).catch(()=>image.alt='Vista previa no disponible');else image.src=item.preview;preview.append(image);
      const title=document.createElement('h3');title.textContent=item.name;const detail=document.createElement('p');detail.textContent=item.category+' · '+item.width+' × '+item.height;
      const use=btn('Usar plantilla',async()=>{if(!window.UnesGallery)throw Error('La galería se está preparando. Vuelve a intentarlo.');await window.UnesGallery.ready;await window.UnesGallery.use(item.id)});use.className='home-template-use';preview.onclick=use.onclick;card.append(preview,title,detail,use);grid.append(card)}
    if(!visible.length){const empty=document.createElement('p');empty.className='home-empty';empty.textContent='No hay plantillas con esos filtros. Prueba otra categoría o búsqueda.';grid.append(empty)}
  }
  $('#homeTemplateStyle').onchange=e=>{style=e.target.value;renderTemplates()};
  $('#homeAllProjects').onclick=()=>perform(()=>show('projects'));$('#homeAllTemplates').onclick=()=>perform(()=>show('templates'));
  home.querySelectorAll('[data-overview]').forEach(button=>button.onclick=()=>perform(async()=>{const target=button.dataset.overview;projectStatus=target==='templates'?'':target;await show(target==='templates'?'templates':'projects')}));
  const upload=document.createElement('input');upload.type='file';upload.multiple=true;upload.accept='image/png,image/jpeg,image/webp,video/mp4';upload.hidden=true;home.append(upload);
  $('#libraryUpload').onclick=()=>upload.click();
  upload.onchange=()=>perform(async()=>{
    const selected=[...upload.files];upload.value='';
    let uploaded=0;const errors=[];
    for(const file of selected){
      try{
        if(file.size>15*1024*1024)throw new Error('supera 15 MB');
        const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file);});
        const asset=await api.request('/assets','POST',{name:file.name,data});
        if(folder&&folder!=='none')await api.request('/assets/'+asset.id,'PATCH',{folder});
        uploaded++;
      }catch(error){errors.push(file.name+': '+error.message);}
    }
    await refresh();status(`${uploaded} archivos guardados.`+(errors.length?' '+errors.join(' · '):''));
  });
  $('#createFolder').onclick=()=>perform(async()=>{const name=prompt('Nombre de la carpeta');if(name?.trim()){const f=await api.request('/folders','POST',{name:name.trim()});folder=f.id;await refresh();}});
  $('#homeSearch').oninput=event=>{filter=event.target.value;renderCards();renderTemplates();};
  home.querySelectorAll('[data-recent-status]').forEach(button=>button.onclick=()=>{recentStatus=button.dataset.recentStatus;home.querySelectorAll('[data-recent-status]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));renderCards()});
  $('#projectStatusFilter').onchange=e=>{projectStatus=e.target.value;renderCards()};
  $('#folderFilter').onchange=event=>{folder=event.target.value;renderCards();};
  $('#resumeEditor').onclick=resume;
  $('#homeCreate').onclick=()=>perform(async()=>{await saveBeforeLeave();editor.replace(await store.create({version:1,name:'Nuevo diseño',width:1920,height:1080,background:'#ffffff',layers:[],flow:[]}));resume();});
  home.querySelectorAll('[data-home]').forEach(button=>button.onclick=()=>perform(async()=>{
    filter='';projectStatus='';$('#homeSearch').value='';
    if(button.dataset.home==='start'){theme='';style='';$('#homeTemplateStyle').value='';}
    await show(button.dataset.home);
  }));
  const homeButton=btn('Inicio',async()=>{let warning='';try{const saved=await editor.save();if(saved?.error)warning='Hay cambios locales pendientes: '+saved.error;}catch(error){warning='No se pudo guardar: '+error.message+'. El diseño sigue abierto en el editor.';}
    filter='';projectStatus='';folder='';theme='';style='';$('#homeSearch').value='';$('#homeTemplateStyle').value='';await show('start');if(warning)status(warning+' '+$('#homeStatus').textContent);
  });homeButton.id='homeButton';homeButton.className='btn quiet';document.querySelector('.top-actions').prepend(homeButton);
  async function connected(){
    if(reconnecting)return reconnecting;
    reconnecting=(async()=>{
      await editor.ready;if(!api.available)return;
      if(!initialView)await show();else if(!home.hidden&&!working)try{await refresh();}catch(error){status('No se pudo actualizar Inicio: '+error.message);}
    })().finally(()=>{reconnecting=null;});return reconnecting;
  }
  const connection=event=>{
    if(event.detail?.available)connected().catch(error=>status(error.message));
    else if(!home.hidden)status('Reconectando con el servidor local. Tus cambios siguen conservados en este equipo.');
  };
  window.addEventListener('unes:connection',connection);
  window.addEventListener('pagehide',()=>window.removeEventListener('unes:connection',connection),{once:true});
  // A late reconnect must not navigate away from work begun in the editor.
  api.ready.then(available=>{if(available)return connected();initialView=true;}).catch(error=>status(error.message));
})();
