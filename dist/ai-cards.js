(async()=>{
  'use strict';
  const E=window.UnesEditor,A=window.UnesBackend,F=window.UnesFlyers,S=window.UnesStudio;
  await Promise.all([E.ready,A.ready,window.UnesPanelsReady]);
  const panel=document.querySelector('#panel-ai'),cards=[];
  panel.classList.add('ai-cards-panel');panel.querySelector('h2').textContent='Estudio de IA';
  panel.querySelector('.eyebrow').textContent='CREA POR CAPAS';panel.querySelector('.panel-heading p').textContent='Un prompt por tarjeta. Genera varias propuestas a la vez y lleva cada resultado al lienzo.';
  const root=document.createElement('section');root.className='ai-workbench';root.id='aiWorkbench';
  root.innerHTML='<header class="ai-studio-header"><div><span class="eyebrow">ESPACIO CREATIVO</span><h2>IA Studio</h2><p>Una escena. Varias capas. Cada bloque conserva su imagen, referencia y prompt.</p></div><button id="closeAiStudio" aria-label="Cerrar IA Studio">Volver al lienzo ↗</button></header><div class="studio-actions ai-main-actions"><button id="openAiStudio">⛶ Abrir IA Studio</button><button id="addAiCard">+ Bloque</button><button id="generateAiCards" class="primary">Generar pendientes</button><button id="composeAiScene">Añadir capas de escena</button></div><details class="ai-scene-planner"><summary>✦ Preparar una escena por capas</summary><label>Describe la escena<textarea id="aiSceneBrief" maxlength="3000" placeholder="Un pato en un jardín" aria-label="Escena para separar en capas"></textarea></label><p class="studio-note">Planificación local por sujeto y entorno. Revisa nombres, prompts y referencias antes de generar. No consume API.</p><button id="planAiScene">Preparar bloques</button><p id="aiSceneStatus" role="status"></p></details><p class="studio-note">Hasta 3 generaciones simultáneas. AI Horde es gratuito y público; su cola puede tardar. Cada imagen es una capa; el recorte del sujeto se procesa localmente.</p><p class="studio-note" id="aiBatchStatus" role="status"></p><div id="aiCards"></div>';
  const advanced=document.createElement('details');advanced.className='ai-advanced';const summary=document.createElement('summary');summary.textContent='Flujo avanzado y trabajos anteriores';advanced.append(summary);
  for(const node of [...panel.children])if(!node.matches('.panel-heading,.panel-navigation,.panel-result-bar'))advanced.append(node);
  panel.append(root,advanced);
  // workspace-ui can append a refresh control asynchronously: keep it with its jobs list.
  const observer=new MutationObserver(()=>{for(const node of [...panel.children])if(node!==root&&node!==advanced&&!node.matches('.panel-heading,.panel-navigation,.panel-result-bar'))advanced.append(node)});observer.observe(panel,{childList:true});
  const $=s=>root.querySelector(s),message=$('#aiBatchStatus');
  const scope=document.createElement('select');scope.id='aiBlockScope';scope.setAttribute('aria-label','Bloques visibles');scope.innerHTML='<option value="all">Todos los bloques</option><option value="scene">Escena actual</option>';root.querySelector('.ai-main-actions').append(scope);
  let sequence=0,batching=false,currentScene=null,studioOpen=false;
  const schedule=S.createQueue(3);
  const cutoutSchedule=S.createQueue(1);
  const storageKey='unes_ai_cards_v1';
  function persist(){try{localStorage.setItem(storageKey,JSON.stringify(cards.map(c=>({type:c.type.value,mode:c.mode.value,planId:c.planId,name:c.name.value,role:c.role.value,cutout:c.cutout.checked,reference:c.reference,scene:c.scene,prompt:c.prompt.value,model:c.model.value,layout:c.layout.value,result:c.result,stale:c.status!=='completed'&&!!c.result}))))}catch{message.textContent='Los bloques siguen disponibles en esta sesión. No hay espacio para guardar su copia local.'}}
  const option=(value,label,disabled=false)=>{const o=document.createElement('option');o.value=value;o.textContent=label;o.disabled=disabled;return o};
  function models(card){
    const old=card.model.value,type=card.type.value==='image'?(card.reference?'edit':'image'):'prompt';card.model.replaceChildren();
    if(type==='prompt')card.model.append(option('local',card.type.value==='design'?'Composición local · sin IA ni cuota':'Texto directo · sin IA ni cuota'));
    for(const provider of A.providers)for(const model of provider.models.filter(m=>m.types.includes(type))){
      card.model.append(option(provider.id+'|'+model.id,provider.name+' · '+model.name+(provider.configured?'':' · sin clave'),!provider.configured));
    }
    card.model.disabled=!card.model.options.length;
    card.generate.disabled=!!card.controller||!!card.importing||(card.mode.value!=='layers'&&!card.model.options.length);
    card.generate.textContent=card.mode.value==='layers'?'Preparar capas':'Generar';
    card.modeHelp.textContent=card.mode.value==='layers'?'Separa sujeto y entorno en bloques independientes. Revisa los prompts antes de generar.':'Genera una pieza completa con el contenido de este bloque.';
    card.style.hidden=card.type.value!=='design';card.node.querySelector('.ai-model-settings').hidden=card.mode.value==='layers';
    card.visual.hidden=card.type.value!=='image'||card.mode.value==='layers';card.role.parentElement.hidden=card.visual.hidden;card.cutout.parentElement.hidden=card.visual.hidden;
    if([...card.model.options].some(o=>!o.disabled&&o.value===old))card.model.value=old;
    if(!card.model.options.length)card.state.textContent='No hay proveedores disponibles. Inicia el servidor.';
  }
  function docText(text){const doc=E.document();return {id:'ai-text-'+Date.now()+'-'+sequence++,type:'text',name:'Texto generado',text:text.slice(0,10000),x:doc.width*.1,y:doc.height*.15,w:doc.width*.8,h:doc.height*.35,fontSize:Math.min(72,Math.max(12,doc.width*.045)),weight:700,color:'#14264c',visible:true,locked:false,opacity:1}}
  async function addResult(card){
    const value=card.result;if(!value)return;
    if(E.running)throw Error('Espera a que termine el flujo activo.');
    if(card.controller||card.status!=='completed')throw Error('Genera primero el resultado actualizado de este bloque.');
    if(value.asset){const target=window.UnesStore.current.id,layer=await resourceLayer(card);if(window.UnesStore.current.id!==target)throw Error('Cambiaste de proyecto. Vuelve a añadir la capa al lienzo deseado.');if(card.role.value==='background'){const doc=E.document();E.applyDocument({...doc,layers:[layer,...doc.layers]})}else E.addLayer(layer)}
    else if(value.document)E.applyDocument(S.append(E.document(),value.document));
    else E.addLayer({...docText(value.text),name:card.name.value.trim()||'Texto generado'});
    E.toast(value.document?'Composición añadida como grupo. Desagrupa para editar cada capa.':'Resultado añadido al lienzo.');
  }
  function showResult(card,value){
    card.result=value;const fresh=document.createElement('div');fresh.className='ai-result';card.preview.replaceWith(fresh);card.preview=fresh;card.add.hidden=false;card.add.disabled=false;card.newProject.hidden=!value.document;card.newProject.disabled=false;
    card.retryCutout.hidden=!value.asset;card.retryCutout.disabled=false;
    if(value.asset){card.visual.prepend(card.preview);card.referencePreview.hidden=!card.reference;card.visual.classList.toggle('has-reference',!!card.reference)}else{card.state.after(card.preview);card.referencePreview.hidden=false;card.visual.classList.remove('has-reference')}
    if(value.asset){const img=document.createElement('img');img.src=value.asset.url;img.alt=card.name.value||value.asset.name;card.preview.append(img);E.bindDrag(card.preview,{kind:'resource',asset:{...value.asset,name:card.name.value||value.asset.name},role:card.role.value,placement:card.scene?.placement,originalAsset:value.originalAsset});card.preview.addEventListener('dragstart',()=>{if(studioOpen)closeStudio(false)});card.retryCutout.hidden=false}
    else if(value.document){window.UnesPreviews.document(card.preview,value.document);E.bindDrag(card.preview,{kind:'composition',document:value.document})}
    else{const p=document.createElement('p');p.textContent=value.text;card.preview.append(p);E.bindDrag(card.preview,{kind:'resource-text',text:value.text})}
    card.preview.setAttribute('aria-label','Arrastrar resultado al lienzo');
  }
  async function resourceLayer(card){
    const value=card.result,originalSrc=value.originalAsset?await dataUrl(value.originalAsset.url):undefined;
    return S.imageLayer(E.document(),value.asset,{name:card.name.value.trim(),role:card.role.value,placement:card.scene?.placement,originalSrc});
  }
  async function dataUrl(url){
    if(typeof url==='string'&&/^data:image\/(png|jpeg|webp);base64,/i.test(url))return url;
    if(!window.UnesCore.validSource(url))throw Error('Imagen de origen no válida.');
    const response=await fetch(url);if(!response.ok)throw Error('No se pudo recuperar la foto original.');
    const blob=await response.blob();if(blob.size>15*1024*1024)throw Error('La referencia supera 15 MB.');
    return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(Error('No se pudo leer la imagen.'));r.readAsDataURL(blob)});
  }
  async function cutout(card,value,signal){
    const original=value.originalAsset||value.asset;
    return cutoutSchedule(async()=>{signal.throwIfAborted();state(card,'running','Quitando el fondo localmente…');const output=await A.request('/images/remove-background','POST',{src:original.url},signal,190000);signal.throwIfAborted();const asset=await A.request('/assets','POST',{name:(card.name.value||'Sujeto')+' · sin fondo',data:output.src},signal);return {asset,originalAsset:original}});
  }
  function state(card,status,text){card.status=status;card.node.dataset.status=status;card.state.textContent=text}
  function markDirty(card){card.planId=null;state(card,'idle',card.result?'Instrucción modificada. Genera para actualizar la imagen anterior.':'Lista para crear.');if(card.result){card.add.disabled=card.newProject.disabled=card.retryCutout.disabled=true;card.preview.draggable=false}persist()}
  function setReference(card,asset){
    if(asset&&(!window.UnesCore.validSource(asset.url)||asset.type!=='image'))throw Error('La referencia no es una imagen válida.');
    card.reference=asset;card.referencePreview.replaceChildren();
    if(asset){const img=document.createElement('img');img.src=asset.url;img.alt='Referencia de '+(card.name.value||'capa');card.referencePreview.append(img)}
    else{const label=document.createElement('span');label.textContent='▧ Imagen de referencia';card.referencePreview.append(label)}
    card.clearReference.hidden=card.useReference.hidden=!asset;models(card);markDirty(card);
    card.referencePreview.hidden=!!card.result?.asset&&!asset;card.visual.classList.toggle('has-reference',!!asset&&!!card.result?.asset);
  }
  function syncScope(){for(const c of cards)c.node.hidden=scope.value==='scene'&&c.scene?.id!==currentScene}
  scope.onchange=syncScope;
  $('#aiSceneBrief').oninput=()=>{for(const c of cards)if(c.scene?.id===currentScene)c.scene.brief=$('#aiSceneBrief').value;persist()};
  function openStudio(){studioOpen=true;document.body.classList.add('ai-studio-expanded');root.classList.add('is-studio');root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label','IA Studio');root.querySelector('.ai-scene-planner').open=true;$('#closeAiStudio').focus()}
  function closeStudio(focus=true){studioOpen=false;document.body.classList.remove('ai-studio-expanded');root.classList.remove('is-studio');root.removeAttribute('role');root.removeAttribute('aria-modal');root.removeAttribute('aria-label');if(focus)$('#openAiStudio').focus()}
  $('#openAiStudio').onclick=openStudio;$('#closeAiStudio').onclick=()=>closeStudio();
  document.addEventListener('keydown',event=>{
    if(!studioOpen)return;
    if(event.key==='Escape'){event.preventDefault();event.stopImmediatePropagation();closeStudio();return}
    if(event.key==='Tab'){const nodes=[...root.querySelectorAll('button,input,textarea,select,summary')].filter(n=>!n.matches(':disabled')&&n.getClientRects().length&&!n.closest('[hidden]')),first=nodes[0],last=nodes.at(-1);if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus()}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus()}}
  },true);
  function prepareScene(brief){
    const plan=S.planScene(brief);
    if(cards.length+plan.layers.length>16)throw Error('No hay espacio para este plan. Elimina bloques que ya no uses (máximo 16).');
    for(const layer of plan.layers){const c=addCard('image',layer.prompt);c.name.value=layer.name;c.role.value=layer.role;c.cutout.checked=layer.cutout;c.scene={id:plan.id,brief:plan.brief,placement:layer.placement,order:layer.role==='background'?0:1};}
    currentScene=plan.id;$('#aiSceneBrief').value=plan.brief;scope.value='scene';syncScope();$('#aiSceneStatus').textContent=plan.layers.map(l=>l.name+' ('+(l.role==='background'?'fondo':'sujeto')+')').join(' → ')+'. Revisa los prompts y genera cuando estés listo.';persist();return plan;
  }
  $('#planAiScene').onclick=()=>{try{prepareScene($('#aiSceneBrief').value)}catch(error){$('#aiSceneStatus').textContent=error.message}};
  $('#composeAiScene').onclick=async()=>{
    const b=$('#composeAiScene');b.disabled=true;
    try{
      const scene=cards.filter(c=>c.scene?.id===currentScene).sort((a,b)=>a.scene.order-b.scene.order);
      if(!scene.length)throw Error('Prepara primero una escena por capas.');
      if(E.running)throw Error('Espera a que termine el flujo activo.');
      if(scene.some(c=>c.controller||c.status!=='completed'||!c.result?.asset))throw Error('Completa todos los bloques de la escena antes de componerla.');
      if(scene.some(c=>c.cutout.checked&&!c.result.originalAsset))throw Error('Falta quitar el fondo de un sujeto. Usa «Quitar fondo local» o desmarca el recorte si no lo necesitas.');
      const before=JSON.stringify(E.document()),layers=await Promise.all(scene.map(resourceLayer));
      if(JSON.stringify(E.document())!==before)throw Error('El lienzo cambió mientras se preparaban las capas. Vuelve a añadirlas.');
      const doc=E.document(),background=layers.filter((l,i)=>scene[i].role.value==='background'),foreground=layers.filter((l,i)=>scene[i].role.value!=='background');
      E.applyDocument({...doc,layers:[...background,...doc.layers,...foreground]});closeStudio();E.toast(scene.length+' capas independientes añadidas. Puedes deshacer la composición.');
    }catch(error){message.textContent=error.message;E.toast(error.message)}finally{b.disabled=false}
  };
  async function generate(card){
    const controller=card.controller;
    try{
      controller.signal.throwIfAborted();state(card,'running','Generando…');
      const prompt=card.prompt.value.trim(),type=card.type.value,model=card.model.value;
      if(!prompt)throw Error('Escribe un prompt para esta tarjeta.');
      if(!model)throw Error('Elige un proveedor disponible.');
      let result;
      if(model==='local')result=type==='design'?{document:F.compile({layout:card.layout.value,name:prompt.slice(0,100),title:prompt.slice(0,70),subtitle:prompt.slice(0,160)})}:{text:prompt};
      else{
        const [provider,modelId]=model.split('|');
        let instruction=prompt;
        if(type==='design')instruction='Devuelve únicamente un objeto JSON para un flyer editable, con claves layout (academy, sale, event o editorial), name, kicker, title, subtitle, cta, footer, background, accent, ink. Colores hex de 6 dígitos. Sin código ni URLs. Encargo: '+prompt;
        const output=await A.generate({type:type==='image'?(card.reference?'edit':'image'):'prompt',provider,model:modelId,prompt:instruction,document:{width:512,height:512},...(type==='image'&&card.reference?{source:{src:card.reference.url}}:{})},controller.signal,text=>state(card,'running',text));
        controller.signal.throwIfAborted();
        if(type==='image'){if(!output.asset||!window.UnesCore.validSource(output.asset.url))throw Error('El proveedor no devolvió una imagen válida.');result={asset:output.asset};window.dispatchEvent(new Event('unes:assets'))}
        else if(type==='design')result={document:F.compile(F.parseBrief(output.text||''))};
        else{if(typeof output.text!=='string'||!output.text.trim())throw Error('El proveedor no devolvió texto.');result={text:output.text.slice(0,10000)}}
      }
      if(result.asset&&card.cutout.checked)try{result=await cutout(card,result,controller.signal)}catch(error){if(controller.signal.aborted)throw error;result={...result,cutoutError:error.message}}
      controller.signal.throwIfAborted();showResult(card,result);state(card,'completed',result.cutoutError?'Imagen lista; falta recortar: '+result.cutoutError:result.document?result.document.layers.length+' capas editables · listo para añadir':'Completado · arrastra el resultado o pulsa Añadir');
      persist();
    }catch(error){state(card,controller.signal.aborted?'cancelled':'failed',controller.signal.aborted?'Cancelado por ti.':error.message)}
    finally{card.controller=null;card.fields.disabled=false;card.generate.disabled=false;card.cancel.hidden=true;card.remove.disabled=false}
  }
  async function start(selected){
    const available=selected.filter(c=>!c.controller&&!c.importing);
    for(const card of available.filter(c=>c.mode.value==='layers')){
      try{const plan=prepareScene(card.prompt.value);card.planId=plan.id;state(card,'planned',plan.layers.length+' capas preparadas. Revisa los nuevos bloques y pulsa Generar pendientes.');persist()}
      catch(error){state(card,'failed',error.message)}
    }
    const pending=available.filter(c=>c.mode.value!=='layers');
    for(const card of pending){card.controller=new AbortController();card.fields.disabled=true;card.generate.disabled=true;card.cancel.hidden=false;card.remove.disabled=true;card.add.disabled=card.newProject.disabled=card.retryCutout.disabled=true;card.preview.draggable=false;state(card,'queued','En cola de tarjetas…')}
    await Promise.all(pending.map(card=>schedule(()=>generate(card))));
  }
  function addCard(type='image',prompt=''){
    if(cards.length>=16){E.toast('Puedes usar hasta 16 bloques. Elimina uno para crear otro.');return}
    const node=document.createElement('article');node.className='ai-card';node.dataset.status='idle';const n=++sequence;
    node.innerHTML=`<header><h3>✦ Bloque ${n}</h3><button data-remove aria-label="Eliminar propuesta ${n}">×</button></header><fieldset class="ai-options"><label>Resultado<select data-result-mode aria-label="Resultado de bloque ${n}"><option value="complete">Completo</option><option value="layers">Por capas</option></select></label><p data-mode-help class="studio-note"></p><label>Nombre de la capa<input data-name maxlength="100" aria-label="Nombre de capa ${n}" placeholder="Ej. Pato, jardín, titular…"></label><div class="ai-visual"><div class="ai-reference"><span>▧</span><small>Imagen de referencia</small></div><div class="studio-actions"><button data-upload type="button">↑ Cargar imagen</button><button data-selection type="button">Desde el lienzo</button><button data-clear-reference type="button" hidden>Quitar referencia</button><button data-use-reference type="button" hidden>Usar como resultado</button></div><input data-file type="file" accept="image/png,image/jpeg,image/webp" hidden></div><label>Función de la capa<select data-role aria-label="Función de capa ${n}"><option value="element">Elemento libre</option><option value="background">Fondo</option><option value="subject">Sujeto</option><option value="detail">Detalle</option></select></label><label class="ai-check"><input data-cutout type="checkbox">Quitar fondo al terminar · local</label><label class="ai-prompt-label">Prompt<textarea data-prompt maxlength="4000" placeholder="Describe solo lo que debe generar este bloque: apariencia, luz, encuadre y lo que debe excluir…" aria-label="Prompt de propuesta ${n}"></textarea></label><details class="ai-model-settings"><summary>Contenido y modelo</summary><label>Tipo de contenido<select data-type aria-label="Tipo de propuesta ${n}"><option value="image">Imagen / elemento</option><option value="text">Texto editable</option><option value="design">Diseño completo editable</option></select></label><label>Proveedor y modelo<select data-model aria-label="Modelo de propuesta ${n}"></select></label><label data-style>Estilo de composición<select data-layout aria-label="Estilo de propuesta ${n}"></select></label></details></fieldset><div class="studio-actions"><button data-generate class="primary">Generar</button><button data-cancel hidden>Cancelar</button></div><p data-state role="status">Lista para crear.</p><div class="ai-result"></div><div class="studio-actions"><button data-add hidden>Añadir al lienzo</button><button data-new hidden>Abrir como proyecto</button><button data-retry-cutout hidden>Quitar fondo local</button></div>`;
    const q=s=>node.querySelector(s),card={node,mode:q('[data-result-mode]'),modeHelp:q('[data-mode-help]'),planId:null,name:q('[data-name]'),role:q('[data-role]'),cutout:q('[data-cutout]'),reference:null,scene:null,visual:q('.ai-visual'),referencePreview:q('.ai-reference'),file:q('[data-file]'),clearReference:q('[data-clear-reference]'),useReference:q('[data-use-reference]'),retryCutout:q('[data-retry-cutout]'),type:q('[data-type]'),model:q('[data-model]'),style:q('[data-style]'),layout:q('[data-layout]'),prompt:q('[data-prompt]'),state:q('[data-state]'),preview:q('.ai-result'),add:q('[data-add]'),newProject:q('[data-new]'),generate:q('[data-generate]'),cancel:q('[data-cancel]'),remove:q('[data-remove]'),fields:q('fieldset'),controller:null,status:'idle',result:null};
    for(const preset of F.presets)card.layout.append(option(preset.id,preset.name));
    card.type.value=type;card.prompt.value=prompt;models(card);
    card.name.value='Capa '+n;
    card.mode.onchange=()=>{models(card);markDirty(card)};card.type.onchange=()=>{models(card);markDirty(card)};card.prompt.oninput=()=>markDirty(card);card.model.onchange=()=>markDirty(card);card.layout.onchange=()=>markDirty(card);card.generate.onclick=()=>start([card]);
    card.cancel.onclick=()=>card.controller?.abort();
    const updateMetadata=()=>{if(card.result){showResult(card,card.result);if(card.status!=='completed')markDirty(card)}persist()};card.name.oninput=updateMetadata;card.role.onchange=updateMetadata;card.cutout.onchange=persist;
    q('[data-upload]').onclick=()=>card.file.click();card.clearReference.onclick=()=>setReference(card,null);
    card.file.onchange=async()=>{const file=card.file.files?.[0];card.file.value='';if(!file||card.controller||card.importing)return;card.importing=true;card.fields.disabled=card.generate.disabled=card.remove.disabled=true;try{if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>15*1024*1024)throw Error('Usa PNG, JPG o WEBP de hasta 15 MB.');const data=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(Error('No se pudo leer la referencia.'));r.readAsDataURL(file)});setReference(card,await A.request('/assets','POST',{name:file.name,data}));window.dispatchEvent(new Event('unes:assets'))}catch(error){E.toast(error.message)}finally{card.importing=false;card.fields.disabled=card.generate.disabled=card.remove.disabled=false}};
    q('[data-selection]').onclick=async()=>{if(card.controller||card.importing)return;card.importing=true;card.fields.disabled=card.generate.disabled=card.remove.disabled=true;try{const selected=E.selected?.();if(selected?.type!=='image')throw Error('Selecciona una imagen del lienzo.');const asset=/^\/api\/assets\/[a-f0-9-]+\/content$/.test(selected.src)?{name:selected.name,type:'image',url:selected.src}:await A.request('/assets','POST',{name:selected.name,data:await dataUrl(selected.src)});setReference(card,asset)}catch(error){E.toast(error.message)}finally{card.importing=false;card.fields.disabled=card.generate.disabled=card.remove.disabled=false}};
    card.useReference.onclick=()=>{showResult(card,{asset:card.reference});state(card,'completed','Referencia preparada como resultado. Puedes recortarla o añadirla.');persist()};
    card.retryCutout.onclick=async()=>{if(card.controller||!card.result?.asset)return;const value=card.result;card.controller=new AbortController();card.fields.disabled=true;card.generate.disabled=true;card.cancel.hidden=false;card.remove.disabled=true;try{const result=await cutout(card,value,card.controller.signal);card.controller.signal.throwIfAborted();showResult(card,result);state(card,'completed','Fondo eliminado localmente. Original conservado.');persist()}catch(error){state(card,card.controller.signal.aborted?'cancelled':'failed',error.message)}finally{card.controller=null;card.fields.disabled=false;card.generate.disabled=false;card.cancel.hidden=true;card.remove.disabled=false}};
    card.remove.onclick=()=>{if(card.controller)return;cards.splice(cards.indexOf(card),1);node.remove();persist()};
    card.add.onclick=()=>{try{addResult(card).catch(error=>E.toast(error.message))}catch(error){E.toast(error.message)}};
    card.newProject.onclick=async()=>{
      card.newProject.disabled=true;try{
        if(E.running)throw Error('Espera a que termine el flujo activo.');
        await E.save();const store=window.UnesStore,recovered=await store.preservePending?.();if(recovered)E.replace(recovered);
        if(!await store.flush())throw Error('No se pudieron guardar los cambios pendientes.');
        E.replace(await store.create(card.result.document));E.toast('Nuevo proyecto creado con capas editables.');
      }catch(error){E.toast(error.message)}finally{card.newProject.disabled=false}
    };
    cards.push(card);$('#aiCards').append(node);return card;
  }
  $('#addAiCard').onclick=()=>{const c=addCard();if(c&&scope.value==='scene'&&currentScene){c.role.value='detail';c.scene={id:currentScene,brief:$('#aiSceneBrief').value.slice(0,3000),placement:{x:.3,y:.3,w:.4,h:.5},order:2}}syncScope();persist()};
  $('#generateAiCards').onclick=async()=>{
    if(batching)return;const pending=cards.filter(c=>(scope.value!=='scene'||c.scene?.id===currentScene)&&!c.controller&&!['completed','planned'].includes(c.status)&&c.prompt.value.trim());
    if(!pending.length){message.textContent='Escribe un prompt en las tarjetas pendientes.';return}
    batching=true;$('#generateAiCards').disabled=true;message.textContent='Procesando '+pending.length+' tarjetas; puedes seguir editando el lienzo.';
    try{await start(pending);message.textContent=pending.filter(c=>c.status==='completed').length+' completadas · '+pending.filter(c=>c.status==='failed').length+' con error · '+pending.filter(c=>c.status==='cancelled').length+' canceladas · '+pending.filter(c=>c.status==='planned').length+' por capas preparadas.'}finally{batching=false;$('#generateAiCards').disabled=false}
  };
  let restored=[];try{const raw=localStorage.getItem(storageKey);if(raw&&raw.length<2*1024*1024){const parsed=JSON.parse(raw);if(Array.isArray(parsed))restored=parsed.slice(0,16)}}catch{}
  for(const item of restored){
    if(!item||!['image','text','design'].includes(item.type)||typeof item.prompt!=='string'||item.prompt.length>4000)continue;
    const c=addCard(item.type,item.prompt);c.mode.value=item.mode==='layers'?'layers':'complete';c.planId=typeof item.planId==='string'?item.planId:null;models(c);if([...c.model.options].some(o=>!o.disabled&&o.value===item.model))c.model.value=item.model;
    if(typeof item.name==='string')c.name.value=item.name.slice(0,100);
    if(S.roles.includes(item.role))c.role.value=item.role;c.cutout.checked=item.cutout===true;
    if(item.reference?.type==='image'&&window.UnesCore.validSource(item.reference.url))setReference(c,{type:'image',url:item.reference.url,name:String(item.reference.name||'Referencia').slice(0,200)});
    if([...c.model.options].some(o=>!o.disabled&&o.value===item.model))c.model.value=item.model;
    if(item.scene&&typeof item.scene.id==='string'&&item.scene.id.length<100&&item.scene.placement){c.scene={id:item.scene.id,brief:typeof item.scene.brief==='string'?item.scene.brief.slice(0,3000):'',placement:item.scene.placement,order:c.role.value==='background'?0:1};currentScene=item.scene.id;$('#aiSceneBrief').value=c.scene.brief}
    if(F.presets.some(p=>p.id===item.layout))c.layout.value=item.layout;
    const r=item.result;let value=null;
    if(r?.document&&window.UnesCore.validProject(r.document))value={document:r.document};
    else if(r?.asset&&r.asset.type==='image'&&typeof r.asset.name==='string'&&r.asset.name.length<=200&&window.UnesCore.validSource(r.asset.url)){value={asset:r.asset};if(r.originalAsset?.type==='image'&&window.UnesCore.validSource(r.originalAsset.url))value.originalAsset={...r.originalAsset};if(typeof r.cutoutError==='string')value.cutoutError=r.cutoutError.slice(0,300)}
    else if(typeof r?.text==='string'&&r.text.length<=10000)value={text:r.text};
    if(value){showResult(c,value);state(c,'completed','Resultado recuperado · listo para añadir');if(item.stale)markDirty(c)}
  }
  for(const c of cards)if(c.mode.value==='layers'&&c.planId&&cards.some(other=>other.scene?.id===c.planId))state(c,'planned','Capas preparadas recuperadas. Selecciona la escena para continuar.');
  if(!cards.length){addCard();addCard();addCard()}
  if(currentScene){scope.value='scene';syncScope();$('#aiSceneStatus').textContent='Escena recuperada · '+cards.filter(c=>c.scene?.id===currentScene).length+' bloques editables.'}
  const refreshProviders=()=>{for(const card of cards){models(card);if(card.status==='idle'&&!card.result&&card.model.options.length)card.state.textContent='Lista para crear.';}};
  window.addEventListener('unes:providers',refreshProviders);
  window.addEventListener('pagehide',()=>window.removeEventListener('unes:providers',refreshProviders),{once:true});
})();
