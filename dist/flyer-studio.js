(async()=>{
  const editor=window.UnesEditor,api=window.UnesBackend,store=window.UnesStore,F=window.UnesFlyers;
  await editor.ready;
  const panel=document.querySelector('#panel-templates');
  const studio=document.createElement('section');studio.className='flyer-studio';
  studio.innerHTML=`<div class="section-label">FLYERS EDITABLES</div><p>Composiciones listas para personalizar. Cada texto, forma e imagen es una capa.</p><div class="flyer-grid"></div>
    <button class="btn primary wide" id="openFlyerStudio">✦ Diseñar con una idea</button>`;
  panel.prepend(studio);
  const modal=document.createElement('dialog');modal.className='flyer-dialog';
  modal.innerHTML=`<header><div><small>ESTUDIO DE PUBLICIDAD</small><h2>De una idea al lienzo</h2></div><button id="closeFlyerStudio" aria-label="Cerrar estudio">✕</button></header>
    <p>Genera un flyer editable, o modifica la estructura del diseño actual. Los diseños nuevos se guardan como proyectos separados.</p>
    <label>Describe tu publicidad<textarea id="flyerBrief" rows="3" maxlength="2000" placeholder="Un flyer para un taller de fotografía, estilo editorial, tonos verdes, con el título Mira diferente…"></textarea></label>
    <div class="flyer-controls"><label>Estilo<select id="flyerStyle"></select></label><label>Motor<select id="flyerEngine"><option value="local">Composición local · sin API</option></select></label></div>
    <label class="flyer-check"><input id="flyerUseImage" type="checkbox">Usar la imagen seleccionada del lienzo</label>
    <div class="flyer-controls"><button id="buildFlyer" class="btn primary">Crear flyer editable</button><button id="cancelFlyer" class="btn" hidden>Cancelar generación</button></div>
    <p id="flyerStatus" role="status" aria-live="polite"></p>
    <details><summary>Editar estructura del lienzo · JSON</summary><p>Lee las capas actuales, modifica textos, colores o posiciones y aplica los cambios. Admite Deshacer. No ejecuta JavaScript.</p>
    <button id="readFlyerCode" class="btn">Leer lienzo actual</button><textarea id="flyerCode" rows="13" spellcheck="false" aria-label="Estructura JSON del lienzo"></textarea>
    <button id="applyFlyerCode" class="btn primary">Aplicar al lienzo</button></details>`;
  document.body.append(modal);
  const focusButton=document.createElement('button');focusButton.className='btn quiet';focusButton.id='flyerFocus';focusButton.textContent='Ampliar lienzo';
  document.querySelector('.top-actions').prepend(focusButton);
  function focusCanvas(value){document.querySelector('.app').classList.toggle('flyer-focus',value);focusButton.textContent=value?'Volver a paneles':'Ampliar lienzo';focusButton.setAttribute('aria-pressed',String(value));requestAnimationFrame(()=>window.UnesEditor.refresh());}
  focusButton.onclick=()=>focusCanvas(!document.querySelector('.app').classList.contains('flyer-focus'));
  const $=s=>modal.querySelector(s);let controller=null;
  const status=message=>$('#flyerStatus').textContent=message;
  function busy(value){for(const id of ['buildFlyer','readFlyerCode','applyFlyerCode','flyerEngine','flyerStyle'])$('#'+id).disabled=value;$('#cancelFlyer').hidden=!value;}
  async function newProject(doc){
    if(editor.running)throw new Error('Espera a que termine el bloque activo.');
    const saved=await editor.save();if(saved?.error)throw new Error(saved.error);
    if(api.available)editor.replace(await store.create(doc));
    else throw new Error('Inicia el servidor para crear otro proyecto sin sustituir el actual.');
    await editor.save();focusCanvas(true);editor.toast('Flyer creado: edita sus capas en el lienzo.');
  }
  for(const preset of F.presets){
    const option=document.createElement('option');option.value=preset.id;option.textContent=preset.name;$('#flyerStyle').append(option);
    const card=document.createElement('button');card.className='flyer-card';
    const preview=document.createElement('span');preview.className='flyer-preview';preview.style.background=preset.background;preview.style.color=preset.ink;
    const title=document.createElement('b');title.textContent=preset.title;const shape=document.createElement('i');shape.style.background=preset.accent;preview.append(title,shape);
    const name=document.createElement('span');name.textContent=preset.name;card.append(preview,name);
    card.onclick=async()=>{card.disabled=true;try{await newProject(F.compile(preset));}catch(error){editor.toast(error.message);}finally{card.disabled=false;}};
    studio.querySelector('.flyer-grid').append(card);
  }
  await api.ready;
  const google=api.providers.find(p=>p.id==='google'&&p.configured);
  for(const model of google?.models.filter(m=>m.types.includes('prompt'))||[]){
    const option=document.createElement('option');option.value=model.id;option.textContent='Gemini · '+model.name;$('#flyerEngine').append(option);
  }
  document.querySelector('#openFlyerStudio').onclick=()=>{status('');modal.showModal();};
  $('#closeFlyerStudio').onclick=()=>modal.close();
  $('#cancelFlyer').onclick=()=>controller?.abort();
  $('#readFlyerCode').onclick=()=>{$('#flyerCode').value=JSON.stringify(editor.document(),null,2);status('Estructura actual cargada.');};
  $('#applyFlyerCode').onclick=async()=>{try{
    if(editor.running||controller)throw new Error('Espera a que termine la generación.');
    const doc=F.parseCode($('#flyerCode').value);editor.applyDocument(doc);const saved=await editor.save();
    status(saved?.error||'Cambios aplicados. Puedes deshacerlos desde el editor.');
    if(!saved?.error)modal.close();
  }catch(error){status(error.message);}};
  $('#buildFlyer').onclick=async()=>{
    if(editor.running)return status('Espera a que termine el bloque activo.');
    const brief=$('#flyerBrief').value.trim();if(!brief)return status('Describe la publicidad que quieres crear.');
    const source=editor.selected();if($('#flyerUseImage').checked&&source?.type!=='image')return status('Selecciona una imagen del lienzo antes de abrir el estudio.');
    const sourceImage=$('#flyerUseImage').checked?source.src:null;
    const starting=store.current.id,revision=JSON.stringify(editor.document());
    busy(true);controller=new AbortController();status('Preparando composición…');
    try{
      let specification={layout:$('#flyerStyle').value,name:'Flyer · '+brief.slice(0,70),title:brief.slice(0,70),subtitle:brief.length>70?brief.slice(70,230):'Personaliza el mensaje, la oferta y los datos de tu campaña.'};
      if($('#flyerEngine').value!=='local'){
        const prompt=`Crea una dirección creativa de flyer en español. Devuelve SOLO JSON sin Markdown con layout (academy, sale, event o editorial), name (máx. 100 caracteres), kicker (65), title (70, usa \\n si conviene), subtitle (160), cta (45), footer (100), background, accent, ink (estos tres colores hex #RRGGBB, contraste legible). No inventes precios, fechas ni contactos ausentes: usa campos por completar. Estilo sugerido: ${$('#flyerStyle').value}. Petición del usuario: ${brief}`;
        const result=await api.generate({provider:'google',model:$('#flyerEngine').value,type:'prompt',prompt,document:{width:1080,height:1350}},controller.signal,status);
        specification=F.parseBrief(result.text||'');
      }
      if(controller.signal.aborted)throw new DOMException('Cancelado','AbortError');
      if(store.current.id!==starting||JSON.stringify(editor.document())!==revision)throw new Error('El lienzo cambió mientras generabas. Vuelve a generar para conservar tus cambios.');
      await newProject(F.compile({...specification,image:sourceImage}));
      status('Flyer creado.');modal.close();
    }catch(error){status(error.name==='AbortError'?'Generación cancelada.':error.message);}
    finally{controller=null;busy(false);}
  };
})();
