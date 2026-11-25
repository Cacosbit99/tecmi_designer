(async()=>{
  const E=window.UnesEditor,D=window.UnesDesktop;await E.ready;
  const files=document.querySelector('#projectFilesDialog');if(!files)return;
  const section=document.createElement('details');section.id='appUpdates';section.className='local-packs app-updates-card';
  section.innerHTML='<summary>Actualizaciones de la aplicación</summary><p class="file-note">Revisa los cambios del repositorio local. Antes de aplicarlos se guarda el proyecto y se crea un respaldo de la biblioteca. Los cambios del motor de Electron requieren un instalador nuevo.</p><p id="appUpdateVersions"></p><p id="appUpdateRoot" class="file-directory"></p><p id="appUpdateStatus" role="status"></p><div class="file-actions"><button id="checkAppUpdates">Buscar cambios locales</button><button id="applyAppUpdate" disabled>Guardar, respaldar y reiniciar</button><button id="linkAppUpdateSource">Vincular repositorio…</button></div>';
  files.querySelector('.file-heading').after(section);
  const $=s=>section.querySelector(s);let checked=null,busy=false;
  const desktop=!!D?.checkLocalUpdate;
  async function run(action){
    if(busy||E.running||files.getAttribute('aria-busy')==='true')return E.toast('Espera a que termine la operación activa.');
    busy=true;files.setAttribute('aria-busy','true');for(const b of section.querySelectorAll('button'))b.disabled=true;
    try{await action();}catch(error){$('#appUpdateStatus').textContent=error.message;E.toast(error.message);}
    finally{busy=false;files.removeAttribute('aria-busy');window.dispatchEvent(new Event('unes:file-operation-end'));$('#checkAppUpdates').disabled=!desktop;$('#linkAppUpdateSource').disabled=!desktop;$('#applyAppUpdate').disabled=!checked?.canApply;}
  }
  async function check(){
    checked=await D.checkLocalUpdate();
    $('#appUpdateVersions').textContent='Instalada: '+checked.installedVersion+' · Código local: '+(checked.sourceVersion||'sin vincular');
    $('#appUpdateRoot').textContent=checked.root||'Vincula la carpeta de Tecmilenio Designer para actualizar desde Codex.';
    const labels={editor:'interfaz y recursos',backend:'backend y MCP',shell:'motor de escritorio'};
    $('#appUpdateStatus').textContent=checked.kind==='installer'?'Hace falta un instalador nuevo para actualizar el motor de Electron.':checked.kind==='local'?'Cambios pendientes: '+checked.changes.map(key=>labels[key]).join(', ')+'.':checked.kind==='unlinked'?'Se está utilizando el código del instalador.':'La aplicación está al día con el repositorio vinculado.';
    if(checked.lastUpdate?.status==='applied')$('#appUpdateStatus').textContent+=' Última actualización aplicada: '+new Date(checked.lastUpdate.preparedAt).toLocaleString()+'.';
    $('#applyAppUpdate').disabled=!checked.canApply;
  }
  async function open(){await window.UnesProjectFiles.open();section.open=true;section.scrollIntoView({block:'start'});if(desktop)await run(check);}
  $('#checkAppUpdates').onclick=()=>run(check);
  $('#linkAppUpdateSource').onclick=()=>run(async()=>{if(await D.chooseLocalDevelopment()){await check();$('#appUpdateStatus').textContent+=' Cierra y abre la aplicación para activar la vinculación.';}});
  $('#applyAppUpdate').onclick=()=>run(async()=>{
    if(!checked?.canApply)throw Error('Busca cambios antes de actualizar.');
    await E.save();await window.UnesStore.flushLocal();
    if(!await window.UnesStore.flush())throw Error('No se confirmó el guardado. Conserva tus cambios antes de actualizar.');
    $('#appUpdateStatus').textContent='Creando respaldo antes de reiniciar…';
    const result=await D.applyLocalUpdate(checked.fingerprint);
    $('#appUpdateStatus').textContent='Respaldo '+result.backupId+' creado. Reiniciando…';
  });
  if(!desktop){for(const b of section.querySelectorAll('button'))b.disabled=true;$('#appUpdateStatus').textContent=D?.available?'Actualiza el instalador de Windows para habilitar este panel.':'Las actualizaciones locales se aplican desde la app de Windows.';}
  const off=D?.onAppUpdates?.(()=>void open());window.addEventListener('pagehide',()=>off?.(),{once:true});
  window.UnesAppUpdates={open};
})();
