(async()=>{
  const editor=window.UnesEditor,store=window.UnesStore,api=window.UnesBackend;await editor.ready;
  const modal=document.createElement('dialog');modal.className='template-gallery-dialog';
  modal.innerHTML='<header><div><span class="eyebrow">ENCUENTRA TU PRÓXIMA IDEA</span><h2>Galería de plantillas</h2><p>Importa una copia editable como proyecto nuevo.</p></div><button id="closeTemplateGallery" aria-label="Cerrar galería">✕</button></header><div class="gallery-tools"><input id="templateSearch" type="search" placeholder="Buscar una temática…" aria-label="Buscar plantillas"><select id="templateTheme" aria-label="Tema de plantilla"><option value="">Todos los temas</option></select><select id="templateStyle" aria-label="Estilo de plantilla"><option value="">Todos los estilos</option></select><button id="importTemplateFile">Importar JSON</button><input id="templateFile" type="file" accept=".json,application/json" hidden></div><p id="templateStatus" role="status"></p><div id="templateGalleryGrid" class="template-gallery-grid"></div>';
  document.body.append(modal);const $=s=>modal.querySelector(s);let catalog=[],working=false;
  const previewUrl=url=>Promise.resolve(url);
  const normalize=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  function open(){modal.showModal();$('#templateSearch').focus()}
  const launch=document.createElement('button');launch.id='openTemplateGallery';launch.className='btn primary wide';launch.textContent='▦ Explorar galería por temas';launch.onclick=open;document.querySelector('#panel-templates').prepend(launch);
  const home=document.querySelector('#homeView nav');if(home&&!home.querySelector('[data-home=templates]')){const b=document.createElement('button');b.textContent='Plantillas';b.onclick=open;home.append(b)}
  $('#closeTemplateGallery').onclick=()=>{if(!working)modal.close()};modal.addEventListener('cancel',e=>{if(working)e.preventDefault()});
  async function portable(doc){
    if(!window.UnesCore.validProject(doc))throw new Error('El archivo no es una plantilla Tecmilenio válida.');
    const copy=JSON.parse(JSON.stringify(doc)),cache=new Map();
    for(const layer of window.UnesCore.projectPages(copy).flatMap(p=>p.layers)){
      for(const field of ['src','originalSrc']){if(!layer[field]||layer[field].startsWith('data:'))continue;
      if(!/^\/(?:assets\/[\w-]+\.png|icons\/[\w-]+\.png|template-gallery\/(?:assets|visual-assets)\/[\w-]+\.png|api\/assets\/[a-f0-9-]+\/content)$/.test(layer[field]))throw new Error('La plantilla contiene un recurso externo no compatible.');
      if(!cache.has(layer[field])){const response=await fetch(layer[field]);if(!response.ok)throw new Error('No se pudo cargar un recurso de la plantilla.');const blob=await response.blob();if(blob.size>15*1024*1024)throw new Error('Un recurso supera 15 MB.');const data=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(blob)});cache.set(layer[field],data)}
      layer[field]=cache.get(layer[field]);}
    }
    if(!window.UnesCore.validProject(copy))throw new Error('Algún recurso no tiene un formato compatible.');return copy;
  }
  async function run(action,propagate=false){if(working)return;working=true;modal.setAttribute('aria-busy','true');modal.querySelectorAll('button,input,select').forEach(x=>x.disabled=true);$('#templateStatus').textContent='Preparando plantilla…';try{await action()}catch(e){$('#templateStatus').textContent=e.message;if(propagate)throw e}finally{working=false;modal.removeAttribute('aria-busy');modal.querySelectorAll('button,input,select').forEach(x=>x.disabled=false)}}
  async function importDocument(doc){
    if(editor.running)throw new Error('Espera a que termine el flujo activo.');
    const copy=await portable(doc);await editor.save();const recovered=await store.preservePending?.();if(recovered)editor.replace(recovered);if(!await store.flush())throw new Error('No se pudieron conservar tus cambios locales. Vuelve al editor antes de importar.');
    if(!api.available)throw new Error('Inicia el servidor para crear un proyecto.');
    editor.replace(await store.create(copy));document.querySelector('#homeView').hidden=true;document.querySelector('.app').hidden=false;editor.refresh();modal.close();editor.toast(recovered?'Plantilla abierta. Tu trabajo anterior quedó en una copia de recuperación.':'Plantilla importada como proyecto nuevo. Edita sus capas.');
  }
  async function load(item){const r=await fetch(item.url);if(!r.ok)throw new Error('No se pudo cargar la plantilla.');return r.json()}
  function render(){
    const q=normalize($('#templateSearch').value.trim());const items=catalog.filter(i=>(!$('#templateTheme').value||i.category===$('#templateTheme').value)&&(!$('#templateStyle').value||i.style===$('#templateStyle').value)&&normalize(i.name+' '+i.category+' '+i.style).includes(q));
    $('#templateStatus').textContent=items.length+' plantillas';const grid=$('#templateGalleryGrid');grid.replaceChildren();
    for(const item of items){const card=document.createElement('article');const img=document.createElement('img');img.alt=item.name;previewUrl(item.preview).then(url=>img.src=url).catch(()=>img.alt='Vista previa no disponible');const title=document.createElement('h3');title.textContent=item.name;const detail=document.createElement('p');detail.textContent=item.category+' · '+item.style+' · '+item.layers+' capas';const buttons=document.createElement('div');const use=document.createElement('button');use.textContent='Importar al editor';use.className='btn primary';use.onclick=()=>run(async()=>importDocument(await load(item)));const download=document.createElement('button');download.textContent='Descargar JSON';download.onclick=()=>run(async()=>{const doc=await portable(await load(item));if(await editor.download(new Blob([JSON.stringify(doc,null,2)],{type:'application/json'}),item.id+'.json')!==null)$('#templateStatus').textContent='Plantilla descargada con sus recursos.'});buttons.append(use,download);card.append(img,title,detail,buttons);grid.append(card)}
    if(!items.length)grid.textContent='No hay plantillas con esos filtros.';
  }
  $('#templateSearch').oninput=render;$('#templateTheme').onchange=render;$('#templateStyle').onchange=render;
  $('#importTemplateFile').onclick=()=>$('#templateFile').click();$('#templateFile').onchange=e=>{const file=e.target.files?.[0];e.target.value='';if(file)run(async()=>{if(file.size>64*1024*1024)throw new Error('El archivo supera 64 MB.');await importDocument(JSON.parse(await file.text()))})};
  async function loadCatalog(){try{const r=await fetch('/template-gallery/catalog.json');if(!r.ok)throw new Error();catalog=await r.json();for(const [id,key] of [['templateTheme','category'],['templateStyle','style']])for(const value of [...new Set(catalog.map(i=>i[key]))].sort()){const option=document.createElement('option');option.value=option.textContent=value;$('#'+id).append(option)}render()}catch{$('#templateStatus').textContent='No se pudo cargar la galería. Recarga para reintentar.'}return catalog;}
  window.UnesGallery={ready:loadCatalog(),items:()=>catalog.slice(),useDocument:doc=>run(()=>importDocument(doc),true),preview:previewUrl,use:id=>run(async()=>{const item=catalog.find(i=>i.id===id);if(!item)throw Error('Plantilla no encontrada.');await importDocument(await load(item))},true),open};
  window.dispatchEvent(new Event('unes:gallery-ready'));
})();
