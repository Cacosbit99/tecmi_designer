(() => {
  'use strict';
  const desktop=window.UnesDesktop,E=window.UnesEditor;
  const dialog=document.querySelector('#projectFilesDialog');if(!dialog)return;
  const section=document.createElement('section');section.className='project-directory';section.id='projectDirectorySettings';section.setAttribute('aria-labelledby','projectDirectoryTitle');
  section.innerHTML=`<h3 id="projectDirectoryTitle">Configuración · Carpeta de proyectos</h3><p class="file-note">Elige dónde guardar y buscar tus archivos editables .unes. El guardado automático de Inicio y los respaldos conservan sus ubicaciones actuales.</p><p class="file-directory" id="projectDirectoryPath"></p><div class="file-actions"><button id="chooseProjectDirectory">Elegir carpeta…</button><button id="openProjectDirectory">Abrir en Windows</button><button id="refreshProjectDirectory">Actualizar archivos</button><button id="directorySaveProject">Guardar diseño en un archivo…</button></div><div class="file-actions"><input id="directorySearch" type="search" placeholder="Buscar por nombre o archivo…" aria-label="Buscar archivos de proyectos"><select id="directorySort" aria-label="Ordenar archivos de proyectos"><option value="recent">Modificados recientemente</option><option value="name">Nombre A–Z</option><option value="oldest">Más antiguos</option></select></div><p id="directoryStatus" role="status"></p><div id="directoryProjects"></div>`;
  dialog.querySelector('.file-heading').after(section);
  const $=selector=>section.querySelector(selector);let items=[],working=false;
  const status=text=>$('#directoryStatus').textContent=text;
  let observer=null,generation=0,rendering=false;const previews=new Map(),queue=[];
  function clearPreviews(){generation++;observer?.disconnect();queue.length=0;for(const url of previews.values())URL.revokeObjectURL(url);previews.clear();}
  async function pumpPreviews(){
    if(rendering)return;rendering=true;
    try{while(queue.length){const job=queue.shift();if(job.generation!==generation||!job.visible){job.pending=false;continue;}
      try{const saved=await desktop.readDirectoryProject(job.item.file);if(job.generation!==generation||!job.visible)continue;const first=window.UnesCore?.projectPages(saved.document)[0]||saved.document;const blob=await E.thumbnail(first);if(job.generation!==generation||!job.visible)continue;const url=URL.createObjectURL(blob);previews.set(job.image,url);job.image.src=url;job.card.dataset.preview='ready';}
      catch{if(job.generation===generation&&job.visible){job.card.dataset.preview='failed';job.image.alt='Vista previa no disponible. Puedes abrir el archivo.';}}
      finally{job.pending=false;}
    }}finally{rendering=false;}
  }
  function previewCard(card,image,item){
    const job={card,image,item,generation,visible:false,pending:false};
    const visible=value=>{job.visible=value;if(!value){const url=previews.get(image);if(url)URL.revokeObjectURL(url);previews.delete(image);image.removeAttribute('src');card.dataset.preview='loading';return;}if(!job.pending&&!previews.has(image)){job.pending=true;queue.push(job);pumpPreviews();}};
    if(observer){card._previewVisible=visible;observer.observe(card);}else if(previews.size+queue.length<12)visible(true);
  }
  function render(){
    const query=$('#directorySearch').value.trim().toLocaleLowerCase(),sort=$('#directorySort').value;
    const visible=items.filter(item=>(item.name+' '+item.file).toLocaleLowerCase().includes(query)).sort((a,b)=>sort==='name'?a.name.localeCompare(b.name,'es')||a.file.localeCompare(b.file):sort==='oldest'?a.modified.localeCompare(b.modified):b.modified.localeCompare(a.modified));
    clearPreviews();const root=$('#directoryProjects');root.replaceChildren();if(window.IntersectionObserver)observer=new IntersectionObserver(entries=>{for(const entry of entries)entry.target._previewVisible?.(entry.isIntersecting);},{root,rootMargin:'50px'});for(const item of visible){
      const row=document.createElement('article');row.className='file-directory-card';const name=document.createElement('b');name.textContent=item.name;
      const detail=document.createElement('small');detail.textContent=`${item.file} · ${item.width} × ${item.height} · ${item.pages} pág. · ${new Date(item.modified).toLocaleString()} · ${(item.bytes/1048576).toFixed(1)} MB`;
      const open=document.createElement('button');open.textContent='Abrir copia editable';const openFile=()=>run(async()=>{const file=await desktop.readDirectoryProject(item.file);await window.UnesProjectFiles.importDocument(file.document);});open.onclick=openFile;
      const cover=document.createElement('button');cover.className='file-directory-cover';cover.setAttribute('aria-label','Abrir proyecto '+item.name);cover.onclick=openFile;
      const image=document.createElement('img');image.alt='Miniatura de '+item.name;image.decoding='async';const fallback=document.createElement('span');fallback.className='file-preview-status';fallback.textContent='Preparando vista previa…';cover.append(image,fallback);row.dataset.preview='loading';row.append(cover,name,detail,open);root.append(row);previewCard(row,image,item);
    }
    if(!visible.length)root.textContent=items.length?'No hay archivos con esa búsqueda.':'No hay proyectos editables o JSON válidos en esta carpeta. Guarda un diseño o elige otra carpeta.';
  }
  dialog.addEventListener('close',clearPreviews);
  async function run(action){
    if(working||dialog.getAttribute('aria-busy')==='true')return;
    if(E.running){E.toast('Espera a que termine el flujo activo.');return;}
    working=true;dialog.setAttribute('aria-busy','true');const app=document.querySelector('.app'),home=document.querySelector('#homeView'),before=[app,home].filter(Boolean).map(element=>[element,element.inert]);for(const [element]of before)element.inert=true;
    for(const b of dialog.querySelectorAll('button'))b.disabled=true;
    try{await action();}catch(error){status(error.message);E.toast(error.message);}finally{working=false;dialog.removeAttribute('aria-busy');for(const b of dialog.querySelectorAll('button'))b.disabled=false;for(const [element,inert]of before)element.inert=inert;window.dispatchEvent(new Event('unes:file-operation-end'));}
  }
  async function refresh(){status('Leyendo archivos de la carpeta…');const result=await desktop.listProjectDirectory();items=result.items;$('#projectDirectoryPath').textContent=result.directory;render();status(`${items.length} archivos editables${result.invalid?' · '+result.invalid+' archivos no compatibles omitidos':''}${result.truncated?' · Vista parcial: carpeta muy grande; abre otros archivos con «Abrir / importar proyecto»':''}. Abrir crea una copia en Inicio; no modifica el archivo original.`);}
  $('#directorySearch').oninput=render;$('#directorySort').onchange=render;
  if(!desktop?.listProjectDirectory){
    $('#projectDirectoryPath').textContent='La selección de una carpeta de Windows está disponible en la app de escritorio. En navegador puedes abrir o descargar archivos con los controles de abajo.';
    for(const el of section.querySelectorAll('.file-actions'))el.hidden=true;
    return;
  }
  $('#chooseProjectDirectory').onclick=()=>run(async()=>{const chosen=await desktop.chooseProjectDirectory();if(chosen)await refresh();});
  $('#openProjectDirectory').onclick=()=>run(()=>desktop.openProjectDirectory());
  $('#refreshProjectDirectory').onclick=()=>run(refresh);
  // saveFile has its own operation guard; let that guard own the dialog.
  $('#directorySaveProject').onclick=()=>{dialog.querySelector('#fileSave').click();};
  async function show(){await window.UnesProjectFiles.open();section.scrollIntoView?.({block:'start'});await run(refresh);}
  Promise.all([E.ready,window.UnesBackend.ready]).then(()=>{
    const main=document.createElement('button');main.id='fileSettingsButton';main.textContent='⚙ Configuración';main.className='btn quiet';main.onclick=show;document.querySelector('.top-actions').prepend(main);
    const home=document.createElement('button');home.id='homeFileSettings';home.textContent='⚙ Configuración';home.className='btn quiet';home.onclick=show;document.querySelector('#homeCreate')?.before(home);
    desktop.onFileSettings?.(show);
  });
  // Load on demand; opening the dialog also loads backups, so avoid parallel mutations.
  const dialogObserver=new MutationObserver(()=>{if(dialog.open&&dialog.getAttribute('aria-busy')!=='true'&&!working&&!items.length)desktop.projectDirectory().then(result=>{$('#projectDirectoryPath').textContent=result.directory;}).catch(error=>status(error.message));});dialogObserver.observe(dialog,{attributes:true,attributeFilter:['open']});
})();
