(() => {
  const api=window.UnesBackend,store=window.UnesStore,editor=window.UnesEditor;
  const $=s=>document.querySelector(s);
  const escapeError=error=>editor.toast(error.message||'No se pudo completar la operación.');
  let brand=null,controlsInstalled=false,activation=null;
  const button=(label,action)=>{const el=document.createElement('button');el.textContent=label;el.onclick=()=>busy(action);return el;};
  async function busy(action) {
    if(editor.running){editor.toast('Cancela el flujo antes de cambiar el proyecto.');return;}
    const app=$('.app');app.inert=true;
    try{await action();}catch(error){escapeError(error);}finally{app.inert=false;}
  }
  function empty(root,message){root.replaceChildren();const p=document.createElement('p');p.className='server-note';p.textContent=message;root.append(p);}
  function row(root,label,actions) {
    const el=document.createElement('div');el.className='server-row';
    const title=document.createElement('span');title.textContent=label;el.append(title);
    for(const [text,action] of actions)el.append(button(text,action));
    root.append(el);
  }
  const section=(panel,id,title)=>{const heading=document.createElement('div');heading.className='section-label spaced';heading.textContent=title;const root=document.createElement('div');root.id=id;root.className='server-list';$(panel).append(heading,root);return root;};
  const projects=section('#panel-projects','serverProjects','PROYECTOS GUARDADOS');
  const versions=section('#panel-projects','serverVersions','VERSIONES DEL PROYECTO');
  const templates=section('#panel-templates','serverTemplates','MIS PLANTILLAS');
  const files=section('#panel-assets','serverAssets','BIBLIOTECA DEL SERVIDOR');
  const jobs=section('#panel-ai','serverJobs','TRABAJOS RECIENTES');
  const settings=section('#panel-brand','serverBrand','CONFIGURAR MARCA');
  async function refreshProjects() {
    if(window.UnesProjectsStudio)return window.UnesProjectsStudio.refresh();
    const result=await api.request('/projects');
    empty(projects,result.items.length?'':'Todavía no hay proyectos guardados.');
    for(const item of result.items)row(projects,item.name+(item.id===store.current.id?' · abierto':''),[
      ['Abrir',async()=>{await editor.save();const recovered=await store.preservePending?.();if(recovered)editor.replace(recovered);editor.replace(await store.open(item.id));await refreshProjects();await refreshVersions();}],
      ['Eliminar',async()=>{if(item.id===store.current.id)throw new Error('Abre otro proyecto antes de eliminar este.');if(!confirm(`¿Mover «${item.name}» a Papelera? Podrás recuperar sus versiones.`))return;await api.request('/projects/'+item.id,'DELETE',{revision:item.revision});await refreshProjects();}]
    ]);
  }
  async function refreshVersions() {
    empty(versions,'Guarda el proyecto para ver sus versiones.');
    if(!store.current.id)return;
    const id=store.current.id,result=await api.request('/projects/'+id+'/versions');
    empty(versions,'');
    for(const item of result.items)row(versions,'v'+item.revision+' · '+new Date(item.created).toLocaleString(),[
      ['Restaurar',async()=>{await editor.save();if(!await store.flush())throw new Error('Guarda una copia antes de restaurar.');const saved=await api.request('/projects/'+id+'/versions/'+item.revision);editor.replace(saved.document);await editor.save();await refreshVersions();}]
    ]);
  }
  async function refreshTemplates() {
    const result=await api.request('/templates');
    empty(templates,result.items.length?'':'Guarda el diseño actual como plantilla.');
    for(const item of result.items)row(templates,item.name,[
      ['Usar',async()=>{await editor.save();const result=await api.request('/templates/'+item.id);editor.replace(await store.create(result.document));await refreshProjects();}],
      ['Eliminar',async()=>{if(confirm('¿Eliminar esta plantilla?')){await api.request('/templates/'+item.id,'DELETE',{});await refreshTemplates();}}]
    ]);
  }
  async function refreshAssets() {
    const result=await api.request('/assets');
    empty(files,result.items.length?'':'Los archivos que subas aparecerán aquí para reutilizarlos.');
    for(const item of result.items) {
      const el=document.createElement('div');el.className='server-row';
      if(item.type==='image'){const img=document.createElement('img');img.src=item.url;img.alt='';img.loading='lazy';el.append(img);}
      const label=document.createElement('span');label.textContent=item.name;el.append(label);
      el.append(button('Añadir',()=>editor.addAsset(item)));
      files.append(el);
    }
  }
  async function refreshJobs() {
    const result=await api.request('/ai/jobs');
    empty(jobs,result.items.length?'':'Ejecuta un bloque de imagen para ver su progreso.');
    for(const item of result.items) {
      const labels={queued:'En cola',running:'En proceso',recovering:'Recuperando',interrupted:'Interrumpido',completed:'Completado',failed:'Falló',cancelled:'Cancelado'};
      const actions=item.asset?[['Añadir',()=>editor.addAsset(item.asset)]]:
        ['queued','running','recovering'].includes(item.status)?[['Cancelar',async()=>{await api.request('/ai/jobs/'+item.jobId,'DELETE',{});await refreshJobs();}]]:[];
      row(jobs,(labels[item.status]||item.status)+(item.message?' · '+item.message:''),actions);
    }
  }
  function renderBrand(value) {
    brand=value;
    const swatches=$('.brand-swatches');swatches.replaceChildren();
    for(const color of value.colors){const el=document.createElement('button');el.dataset.brandColor=color;el.style.background=color;el.title=color;el.onclick=()=>editor.applyColor(color);swatches.append(el);}
    $('#approvedLogoBtn img').src=value.logo;
    const fontCard=$('.brand-font');if(fontCard){fontCard.style.fontFamily=value.font;fontCard.querySelector('b').textContent=window.UnesFonts?.entries?.get(value.font)?.name||value.font;}
    window.dispatchEvent(new CustomEvent('unes:brand',{detail:value}));
    $('#panel-brand .panel-heading h2').textContent='Marca '+value.name;
    $('#approvedLogoBtn').onclick=()=>editor.addAsset({type:'image',url:brand.logo,name:'Logo '+brand.name});
  }
  async function refreshBrand() {
    const value=await api.request('/brand');renderBrand(value);settings.replaceChildren();
    const name=document.createElement('input');name.value=value.name;name.maxLength=80;name.setAttribute('aria-label','Nombre de marca');
    const colors=document.createElement('input');colors.value=value.colors.join(', ');colors.setAttribute('aria-label','Colores de marca separados por coma');
    const family=document.createElement('select');family.setAttribute('aria-label','Tipografía de marca');for(const value of [...window.UnesCore.fonts,...[...window.UnesFonts?.entries?.values()||[]].map(f=>f.family)]){const option=document.createElement('option');option.value=value;option.textContent=window.UnesFonts?.entries?.get(value)?.name||value;family.append(option);}family.value=value.font;settings.append(name,colors,family,button('Guardar marca',async()=>{const result=await api.request('/brand','PUT',{...brand,name:name.value.trim(),colors:colors.value.split(',').map(c=>c.trim()),font:family.value});renderBrand(result);editor.toast('Marca guardada.');}),
      button('Usar imagen seleccionada como logo',async()=>{const selected=editor.selected();if(selected?.type!=='image')throw new Error('Selecciona una imagen del lienzo.');let logo=selected.src;if(logo.startsWith('data:'))logo=(await api.request('/assets','POST',{name:selected.name,data:logo})).url;const result=await api.request('/brand','PUT',{...brand,logo});renderBrand(result);editor.toast('Logo guardado.');}));
  }
  const refreshers={projects:async()=>{await refreshProjects();await refreshVersions();},templates:refreshTemplates,assets:refreshAssets,ai:refreshJobs,brand:refreshBrand};
  for(const el of document.querySelectorAll('[data-panel]'))el.addEventListener('click',()=>{if(api.available)refreshers[el.dataset.panel]?.().catch(escapeError);});
  window.addEventListener('unes:assets',()=>{if(api.available)refreshAssets().catch(escapeError);});
  function disconnected(){
    $('#apiStatus').textContent='Reconectando · copia local';
    if(!controlsInstalled)for(const root of [projects,versions,templates,files,jobs,settings])empty(root,'Conectando con el servidor local. Puedes seguir trabajando; se reintentará automáticamente.');
  }
  function installControls(){
    if(controlsInstalled)return;controlsInstalled=true;
    $('#panel-projects .info-box').textContent='Guardado automático en este servidor y copia local. Se conservan las últimas 30 versiones de cada proyecto.';
    $('.project-buttons').prepend(button('Guardar una copia',async()=>{editor.replace(await store.create({...editor.document(),name:editor.document().name+' copia'}));await refreshProjects();await refreshVersions();editor.toast('Copia guardada.');}));
    $('#panel-templates .info-box').after(button('Guardar diseño como plantilla',async()=>{await api.request('/templates','POST',{document:editor.document()});await refreshTemplates();editor.toast('Plantilla guardada.');}));
    $('#newBtn').onclick=()=>busy(async()=>{
      await editor.save();if(!await store.flush())throw new Error('Guarda una copia del diseño pendiente antes de crear otro.');
      editor.replace(await store.create({version:1,name:'Nuevo diseño',width:1920,height:1080,background:'#ffffff',layers:[],flow:[]}));
      await refreshProjects();await refreshVersions();
    });
    // The desktop/file module owns these handlers, including originals and fonts.
    if(!window.UnesProjectFiles){
    $('#saveJsonBtn').onclick=()=>busy(async()=>{
      const copy=editor.document();
      const included=new Map();
      for(const layer of window.UnesCore.projectPages(copy).flatMap(p=>p.layers))for(const key of ['src','originalSrc'])if(layer[key]?.startsWith('/')) {
        if(!included.has(layer[key])){const response=await fetch(layer[key]);if(!response.ok)throw new Error('No se pudo incluir '+layer.name);
          included.set(layer[key],await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;response.blob().then(blob=>reader.readAsDataURL(blob),reject);}));}
        layer[key]=included.get(layer[key]);
      }
      await editor.download(new Blob([JSON.stringify(copy,null,2)],{type:'application/json'}),copy.name.replace(/[^\w-]+/g,'_')+'.json');
      editor.toast('Proyecto portable descargado.');
    });
    $('#projectInput').onchange=async event=>{
      const file=event.target.files?.[0];event.target.value='';if(!file)return;
      await busy(async()=>{
        if(file.size>64*1024*1024)throw new Error('El proyecto supera 64 MB.');
        const document=JSON.parse(await file.text());if(!window.UnesCore.validProject(document))throw new Error('Proyecto no válido.');
        await editor.save();if(!await store.flush())throw new Error('Guarda una copia de los cambios pendientes.');
        editor.replace(await store.create(document));await refreshProjects();await refreshVersions();
      });
    };
    }
    const refreshJobsButton=button('Actualizar trabajos',refreshJobs);jobs.before(refreshJobsButton);
  }
  async function activate(){
    if(activation)return activation;
    activation=(async()=>{
      await editor.ready;if(!api.available){disconnected();return;}
      installControls();$('#apiStatus').textContent='Servidor conectado';
      const flow=$('#flowCards');
      if(flow?.contains(document.activeElement))flow.addEventListener('focusout',()=>queueMicrotask(()=>editor.refreshProviders?.()),{once:true});
      else editor.refreshProviders?.();
      window.dispatchEvent(new Event('unes:providers'));
      const results=await Promise.allSettled([refreshProjects(),refreshVersions(),refreshBrand(),refreshAssets(),refreshTemplates(),refreshJobs()]);
      const failure=results.find(result=>result.status==='rejected');if(failure&&api.available)escapeError(failure.reason);
    })().finally(()=>{activation=null;});return activation;
  }
  const connection=event=>{if(event.detail?.available)activate().catch(escapeError);else disconnected();};
  const saved=event=>{if(event.detail?.message)$('#saveState').textContent=event.detail.message;};
  window.addEventListener('unes:connection',connection);window.addEventListener('unes:save-status',saved);
  window.addEventListener('pagehide',()=>{window.removeEventListener('unes:connection',connection);window.removeEventListener('unes:save-status',saved);},{once:true});
  window.UnesWorkspaceUI={refreshBrand,refreshAssets,refreshProjects,refreshVersions};
  api.ready.then(available=>available?activate():disconnected()).catch(escapeError);
})();
