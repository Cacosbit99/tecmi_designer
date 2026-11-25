(async()=>{
 'use strict';const E=window.UnesEditor,A=window.UnesBackend,S=window.UnesStore;await E.ready;
 const clientId=crypto.randomUUID(),app=document.querySelector('.app');let timer=null,disposed=false,active=false,connected=false,nativeConfig=null;
 const indicator=document.createElement('button');indicator.id='mcpEditorStatus';indicator.className='mcp-editor-status';indicator.title='Conectar herramientas MCP con Tecmilenio Designer';indicator.textContent='MCP local';document.querySelector('.top-actions')?.prepend(indicator);
 const panel=document.createElement('dialog');panel.className='experience-dialog';panel.id='mcpConnectionDialog';panel.setAttribute('aria-label','Conectar MCP de Tecmilenio Designer');
 panel.innerHTML='<header><div><h2>Tecmilenio Designer · MCP</h2><p>Conecta un asistente compatible para consultar y editar los diseños con lenguaje natural.</p></div><button id="closeMcpConnection" aria-label="Cerrar conexión MCP">×</button></header><p>El MCP es un adaptador local que utiliza la API del editor. No necesita claves de IA: el modelo lo proporciona el asistente que conectes.</p><label>Carpeta del código fuente<input id="mcpSourceRoot" type="text" placeholder="Ruta de tecmi_designer" aria-label="Carpeta del código fuente para MCP"></label><p>Instala sus dependencias una vez con <code>npm --prefix mcp ci</code>. Agrega esta configuración al cliente MCP de tu elección:</p><textarea id="mcpClientConfig" rows="11" readonly aria-label="Configuración del servidor MCP"></textarea><div class="file-actions"><button id="downloadMcpConfig">Descargar configuración</button><button id="checkMcpBackend">Comprobar conexión</button></div><p id="mcpConnectionMessage" role="status"></p><p>Los comandos esperan si estás editando texto o hay un diálogo abierto. Los cambios del lienzo conservan Deshacer. Firebase Studio remoto requiere acceso al mismo backend; su localhost no es el de este equipo.</p>';
 document.body.append(panel);const $=id=>panel.querySelector('#'+id);
 function configuration(){const root=$('mcpSourceRoot').value.trim().replace(/[\\/]+$/,'');const config={mcpServers:{tecmi_designer:nativeConfig||{command:'node',args:[root?root.replace(/\\/g,'/')+'/mcp/server.mjs':'/ruta/tecmi_designer/mcp/server.mjs'],env:{TECMI_MCP_URL:location.origin}}}};$('mcpClientConfig').value=JSON.stringify(config,null,2);return config;}
 async function open(){if(!panel.open)panel.showModal();nativeConfig=null;try{const native=await window.UnesDesktop?.mcpConfiguration?.();if(native?.available)nativeConfig={command:native.command,args:native.args,env:native.env};else if(native?.message)$('mcpConnectionMessage').textContent=native.message;const info=await window.UnesDesktop?.localDevelopment?.();if(info?.root&&!$('mcpSourceRoot').value)$('mcpSourceRoot').value=info.root;}catch(error){$('mcpConnectionMessage').textContent=error.message;}const label=$('mcpSourceRoot').closest('label');label.hidden=!!nativeConfig;label.nextElementSibling.hidden=!!nativeConfig;configuration();}
 indicator.onclick=open;$('closeMcpConnection').onclick=()=>panel.close();$('mcpSourceRoot').oninput=configuration;
 $('downloadMcpConfig').onclick=()=>{if(!nativeConfig&&!$('mcpSourceRoot').value.trim()){ $('mcpConnectionMessage').textContent='Indica la carpeta del código fuente antes de descargar.';return;}E.download(new Blob([JSON.stringify(configuration(),null,2)],{type:'application/json'}),'tecmi-designer-mcp.json');};
 $('checkMcpBackend').onclick=async()=>{try{const result=await A.request('/automation/status');$('mcpConnectionMessage').textContent=result.enabled?'Backend MCP disponible. '+result.operations.length+' operaciones habilitadas.':'MCP no disponible.';}catch(error){$('mcpConnectionMessage').textContent=error.message;}};
 if(window.UnesTools){const launch=document.createElement('button');launch.textContent='Conectar MCP';launch.onclick=open;window.UnesTools.add('Generales','Conectar MCP','mcp ia lenguaje natural automatizar asistente',launch,'any',{icon:'gallery',description:'Editar diseños desde un asistente conectado',action:open});}
 const busy=()=>E.running||E.editing||!!document.querySelector('#layerSurface.photo-brushing,#layerSurface.crop-mode,dialog[open],#modalBackdrop:not([hidden]),#exportBackdrop:not([hidden])')||!!document.activeElement?.closest('.app input:not([type=search]):not([readonly]),.app textarea:not([readonly]),.app select,[contenteditable=true]');
 // La secuencia reclamar → aplicar → guardar → confirmar vive en editor/automation-bridge.js.
 async function apply(job){
  const state=S.current;if(state.id!==job.projectId||busy())return;
  const inert=app.inert;app.inert=true;
  try{return await window.UnesAutomationBridge.apply(job,{editor:E,backend:A,store:S,clientId});}
  finally{app.inert=inert;}
 }
 async function tick(){
  if(disposed||active)return;active=true;
  try{if(!A.available)return;const state=S.current,context=E.automationContext(),result=await A.request('/automation/heartbeat','POST',{clientId,projectId:state.id||null,revision:state.revision||null,selectionIds:context.selectionIds,pageId:context.pageId,busy:busy()});connected=true;
   indicator.textContent=result.queued.length?'MCP · cambio pendiente':'MCP local';indicator.dataset.connected='true';
   if(!busy())for(const job of result.queued)await apply(job);
  }catch(error){connected=false;indicator.dataset.connected='false';indicator.textContent=error.status===404?'MCP · requiere backend actualizado':'MCP sin conexión';}
  finally{active=false;if(!disposed)timer=setTimeout(tick,1500);}
 }
 window.addEventListener('pagehide',()=>{disposed=true;clearTimeout(timer)},{once:true});
 window.UnesAutomation={poll:tick,open,configuration,get connected(){return connected;}};tick();
})();
