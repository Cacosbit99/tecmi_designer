(() => {
  'use strict';
  const E=window.UnesEditor,api=window.UnesBackend,store=window.UnesStore,F=window.UnesProjectFile,desktop=window.UnesDesktop;
  const $=selector=>document.querySelector(selector);
  const dialog=document.createElement('dialog');dialog.id='projectFilesDialog';dialog.className='file-dialog';dialog.setAttribute('aria-labelledby','projectFilesTitle');
  dialog.innerHTML=`<header class="file-heading"><div><div class="eyebrow">ARCHIVOS EDITABLES · TU BIBLIOTECA A SALVO</div><h2 id="projectFilesTitle">Archivos y respaldos</h2><p>Guarda un diseño con todas sus capas y fotos originales, o respalda la biblioteca completa.</p></div><button id="closeProjectFiles" aria-label="Cerrar archivos y respaldos">×</button></header>
    <div class="file-actions"><button id="fileSave" class="primary">↓ Guardar proyecto .tecmi</button><button id="fileOpen">↑ Abrir / importar proyecto</button><button id="backupCreate">＋ Respaldar biblioteca</button><button id="backupRefresh">Actualizar</button></div>
    <p class="file-note">Los archivos .tecmi son JSON editables: incluyen páginas, capas, fuentes propias, recortes y fotos originales. Abrir un archivo crea un proyecto nuevo. Los respaldos completos incluyen también recursos, plantillas, componentes y versiones.</p>
    <div id="nativeBackupActions" class="file-actions" hidden><button id="backupImport">Importar carpeta de respaldo</button><button id="backupFolder">Abrir carpeta de respaldos</button><button id="backupChoose">Elegir carpeta de destino</button><button id="imagePython">Configurar motor de quitar fondo</button></div>
    <p id="backupDirectory" class="file-directory"></p><p id="fileMessage" class="file-message" role="status" aria-live="polite"></p><div id="fileBackups" class="file-backups"></div>
    <p class="file-note">Edita etiquetas y notas en control.json. Para modificar un diseño, usa «Ver proyectos → Abrir copia» y guarda su archivo .tecmi. Los JSON internos del respaldo dependen de su carpeta de recursos; la comprobación detecta cambios para proteger la integridad. No se eliminan respaldos automáticamente.</p>`;
  document.body.append(dialog);
  const local=selector=>dialog.querySelector(selector),message=text=>local('#fileMessage').textContent=text;
  let working=false,closing=false,nativeTimer=null;const incoming=[];
  function drainNative(){if(closing||working||dialog.getAttribute('aria-busy')==='true'||!incoming.length||nativeTimer)return;if(E.running){nativeTimer=setTimeout(()=>{nativeTimer=null;drainNative();},1000);return;}const file=incoming.shift();run(()=>importDocument(file.document));}
  function enqueueNative(file){incoming.push(file);drainNative();}
  window.addEventListener('unes:file-operation-end',drainNative);
  async function run(action){if(closing||working||dialog.getAttribute('aria-busy')==='true')return;if(E.running){E.toast('Espera a que termine el flujo activo.');return;}working=true;dialog.setAttribute('aria-busy','true');for(const el of dialog.querySelectorAll('button'))el.disabled=true;try{return await action();}catch(error){message(error.message||'No se pudo completar la operación.');E.toast(error.message||'No se pudo completar la operación.');}finally{working=false;dialog.removeAttribute('aria-busy');for(const el of dialog.querySelectorAll('button'))el.disabled=false;drainNative();}}
  async function preserve(){await E.save();const recovered=await store.preservePending?.();if(recovered)E.replace(recovered);if(!await store.flush())throw new Error('Conserva los cambios pendientes antes de abrir otro proyecto.');}
  async function loadSource(source){const response=await fetch(source);if(!response.ok)throw new Error('No se pudo incluir un recurso del proyecto.');const blob=await response.blob();if(blob.size>15*1024*1024)throw new Error('Un recurso supera 15 MB.');return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(new Error('No se pudo leer el recurso.'));reader.readAsDataURL(blob);});}
  async function saveFile(){
    await E.save();const copy=await F.portable(E.document(),loadSource);
    if(desktop?.available){const saved=await desktop.saveProjectFile(copy);if(!saved)return;message('Proyecto guardado: '+saved.name);}
    else{const saved=await E.download(new Blob([F.stringify(copy)],{type:'application/json'}),F.filename(copy.name));if(saved===null)return;message('Proyecto editable descargado con sus recursos y fotos originales.');}
    E.toast('Archivo editable guardado.');
  }
  async function importDocument(value){
    const doc=F.parse(typeof value==='string'?value:JSON.stringify(value));
    // Resolve local references before leaving the active design; cross-install files should already be portable.
    const copy=await F.portable(doc,loadSource);await preserve();
    if(!api.available)throw new Error('Reconecta el servidor para importar el proyecto.');
    E.replace(await store.create(copy));$('#homeView').hidden=true;$('.app').hidden=false;E.refresh();if(dialog.open)dialog.close();E.toast('Proyecto importado como copia editable.');
  }
  async function openFile(){if(desktop?.available){const file=await desktop.readProjectFile();if(file)await importDocument(file.document);}else $('#projectInput').click();}
  function button(label,action){const b=document.createElement('button');b.textContent=label;b.onclick=()=>run(action);return b;}
  async function list(){
    message('Leyendo respaldos…');const result=await api.request('/backups');const root=local('#fileBackups');root.replaceChildren();local('#backupDirectory').textContent='Carpeta actual: '+result.directory;
    for(const item of result.items){
      const card=document.createElement('article');card.className='file-backup';card.dataset.backupId=item.id;
      const title=document.createElement('h3');title.textContent=item.label||'Respaldo '+new Date(item.created).toLocaleString();const meta=document.createElement('p');meta.textContent=item.invalid?'Manifiesto no válido. Conserva esta carpeta para revisarla.':`${new Date(item.created).toLocaleString()} · ${item.counts.projects} proyectos · ${item.counts.assets} recursos · ${(item.bytes/1024/1024).toFixed(1)} MB`;
      card.append(title,meta);if(item.invalid){root.append(card);continue;}
      const actions=document.createElement('div');actions.className='file-backup-actions';actions.append(button('Comprobar',async()=>{const checked=await api.request('/backups/'+item.id+'/verify','POST',{});message(checked.valid?'Integridad comprobada: todos los archivos son correctos.':'No se pudo comprobar el respaldo.');}),button('Restaurar como copias',async()=>{if(!confirm('¿Restaurar esta biblioteca como copias nuevas? Se conservan los proyectos actuales y se crea un respaldo de seguridad.'))return;await preserve();const restored=await api.request('/backups/'+item.id+'/restore','POST',{});await list();message('Restaurados '+restored.projects.length+' proyectos como copias. Están disponibles en Inicio.');}),button('Ver proyectos',async()=>{
        const detail=await api.request('/backups/'+item.id);const container=card.querySelector('.file-backup-projects');container.replaceChildren();for(const project of detail.projects){const row=document.createElement('div');row.className='file-project-row';const name=document.createElement('span');name.textContent=project.name;row.append(name,button('Abrir copia',async()=>{const saved=await api.request('/backups/'+item.id+'/projects/'+project.id);await importDocument(saved.document);}));container.append(row);}
      }));
      if(desktop?.exportBackupDirectory)actions.append(button('Copiar a otra carpeta',async()=>{const exported=await desktop.exportBackupDirectory(item.id);if(exported)message('Respaldo copiado a '+(typeof exported==='string'?exported:exported.directory||exported.path||'la carpeta elegida')+'.');}));
      const details=document.createElement('details');const summary=document.createElement('summary');summary.textContent='Etiqueta y notas de control';const fields=document.createElement('div');fields.className='file-control';const label=document.createElement('input');label.maxLength=150;label.value=item.label||'';label.setAttribute('aria-label','Etiqueta de respaldo');const notes=document.createElement('textarea');notes.maxLength=10000;notes.value=item.notes||'';notes.setAttribute('aria-label','Notas del respaldo');fields.append(label,notes,button('Guardar control',async()=>{await api.request('/backups/'+item.id,'PATCH',{label:label.value,notes:notes.value});await list();message('Etiqueta y notas guardadas en control.json.');}));details.append(summary,fields);const projects=document.createElement('div');projects.className='file-backup-projects';card.append(actions,details,projects);root.append(card);
    }
    message(result.items.length?result.items.length+' respaldos disponibles.':'Aún no hay respaldos. Crea el primero con «Respaldar biblioteca».');
  }
  function show(){if(!dialog.open)dialog.showModal();return run(list);}
  local('#closeProjectFiles').onclick=()=>{if(!working)dialog.close();};dialog.addEventListener('cancel',event=>{if(working)event.preventDefault();});
  local('#fileSave').onclick=()=>run(saveFile);local('#fileOpen').onclick=()=>run(openFile);local('#backupRefresh').onclick=()=>run(list);
  local('#backupCreate').onclick=()=>run(async()=>{await preserve();message('Creando respaldo completo…');await api.request('/backups','POST',{label:'Biblioteca · '+new Date().toLocaleString()});await list();message('Respaldo completo creado. Puedes abrir proyectos individuales o restaurar copias.');});
  if(desktop?.available){local('#nativeBackupActions').hidden=false;local('#backupImport').onclick=()=>run(async()=>{const value=await desktop.importBackupDirectory();if(value){await list();message('Carpeta importada y verificada. Usa «Restaurar como copias» para añadir sus proyectos.');}});local('#backupFolder').onclick=()=>run(()=>desktop.openBackupDirectory());local('#backupChoose').onclick=()=>run(async()=>{if(await desktop.chooseBackupDirectory())await list();});local('#imagePython').onclick=()=>run(async()=>{const result=await desktop.chooseImagePython();if(result)message(result.configured?'Motor de quitar fondo configurado.':'No se cambió el motor de imágenes.');});}
  Promise.all([E.ready,api.ready]).then(()=>{
    const main=button('Archivo',show);main.onclick=show;main.id='projectFilesButton';main.className='btn quiet';$('.top-actions').prepend(main);
    const home=button('↑ Importar / respaldos',show);home.onclick=show;home.id='homeProjectFiles';home.className='btn quiet';$('#homeCreate')?.before(home);
    const panel=button('Archivos y respaldos',show);panel.onclick=show;panel.className='btn quiet wide';$('#panel-projects .project-buttons')?.prepend(panel);
    $('#saveJsonBtn').textContent='↓ Guardar archivo editable .tecmi';$('#saveJsonBtn').onclick=()=>run(saveFile);$('#importJsonBtn').textContent='↑ Abrir archivo .tecmi / JSON';$('#importJsonBtn').onclick=()=>run(openFile);
    const input=$('#projectInput');input.accept='.tecmi,.unes,.json,application/json';input.onchange=event=>{const file=event.target.files?.[0];event.target.value='';if(file)run(async()=>{if(file.size>F.MAX_BYTES)throw new Error('El proyecto supera 64 MB.');await importDocument(await file.text());});};
    if(desktop?.available){
      desktop.onBeforeClose?.(async()=>{
        // Finish inline text before requesting a snapshot. Local durability must
        // never wait for a disconnected server or an expired session token.
        if(working||dialog.getAttribute('aria-busy')==='true'||E.running)throw new Error('Espera a que termine la operación activa antes de cerrar.');
        if(closing)return false;
        document.activeElement?.blur?.();
        closing=true;clearTimeout(nativeTimer);nativeTimer=null;
        const controls=[...document.body.children].map(element=>({element,inert:element.inert}));
        for(const {element} of controls)element.inert=true;
        const block=event=>{event.preventDefault();event.stopImmediatePropagation();};
        for(const name of ['keydown','pointerdown','paste','drop'])window.addEventListener(name,block,true);
        try{
          const saving=E.save();
          if(store.flushLocal)await store.flushLocal();else await saving;
          let timeout;
          try{await Promise.race([Promise.resolve(saving).catch(()=>{}),new Promise(resolve=>{timeout=setTimeout(resolve,1800);})]);}
          finally{clearTimeout(timeout);}
          if(store.flushLocal)await store.flushLocal();
          store.dispose?.();api.dispose?.();return true;
        }catch(error){
          closing=false;for(const {element,inert} of controls)element.inert=inert;
          for(const name of ['keydown','pointerdown','paste','drop'])window.removeEventListener(name,block,true);
          drainNative();throw error;
        }
      });
      desktop.onProjectFile(enqueueNative);desktop.ready();
    }
  }).catch(error=>E.toast(error.message));
  const badge=document.createElement('span');badge.id='desktopConnection';badge.className='file-connect';badge.setAttribute('role','status');$('.top-actions').prepend(badge);
  window.addEventListener('unes:connection',event=>{const connected=event.detail.available;badge.textContent=connected?'Servidor local conectado':'Reconectando · copia local';badge.classList.toggle('file-connection-offline',!connected);});
  window.UnesProjectFiles={open:show,importDocument,saveFile};
})();
