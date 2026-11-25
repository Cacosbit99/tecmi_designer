(async()=>{
 'use strict';
 const E=window.UnesEditor,C=window.UnesCore;await E.ready;await window.UnesPanelsReady;
 const $=s=>document.querySelector(s),app=$('.app'),stage=$('#stageWrap');
 const button=(label,id,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.id=id;b.onclick=fn;return b};
 const preview=button('▷ Vista previa','previewCurrent',()=>window.UnesPlayback.open(E.document().pageId||'page-1'));
 preview.title='Ver la página actual y sus animaciones sin editar (Ctrl+Alt+P)';$('.editor-toolbar>div').append(preview);
 const zoom=document.createElement('input');zoom.id='canvasZoom';zoom.type='range';zoom.min='50';zoom.max='400';zoom.step='5';zoom.setAttribute('aria-label','Ampliación del lienzo');zoom.title='Ampliación respecto a Encajar · 50–400 %';
 zoom.oninput=()=>E.setZoom(Number(zoom.value)/100);$('#zoomLabel').after(zoom);
 const syncZoom=()=>{zoom.value=Math.round(E.view().zoom*100)};window.addEventListener('unes:view',syncZoom);syncZoom();
 const detail=button('Enfocar selección','zoomSelection',()=>E.zoomSelection());$('#zoomFit').after(detail);detail.title='Acercar los elementos seleccionados sin cambiar su tamaño';
 const selection=()=>{detail.disabled=!E.selection().length};window.addEventListener('unes:selection',selection);selection();
 // A read-only overview; entering edit mode is always a separate explicit action.
 const overview=document.createElement('dialog');overview.id='pageOverview';overview.className='experience-dialog';overview.setAttribute('aria-label','Vista general de páginas');overview.innerHTML='<header><div><h2>Todas las páginas</h2><p>Revisa el conjunto y previsualiza sin cambiar la página del editor.</p></div><button id="closePageOverview" aria-label="Cerrar vista de páginas">×</button></header><div id="pageOverviewGrid"></div>';
 document.body.append(overview);
 const closeOverview=()=>overview.close();$('#closePageOverview').onclick=closeOverview;overview.addEventListener('keydown',e=>e.stopPropagation());
 function openOverview(){
  const grid=$('#pageOverviewGrid'),d=E.document();grid.replaceChildren();
  C.projectPages(d).forEach((page,i)=>{
   const card=document.createElement('article'),thumb=document.createElement('div'),name=document.createElement('strong');thumb.className='overview-thumb';window.UnesPreviews?.document(thumb,page);name.textContent=(i+1)+'. '+page.name;card.dataset.active=String(page.id===(d.pageId||'page-1'));card.append(thumb,name);
   card.append(button('Previsualizar','preview-page-'+i,()=>{closeOverview();window.UnesPlayback.open(page.id)}),button('Editar página','edit-page-'+i,()=>{try{if(E.running)throw Error('Espera a que termine la generación.');if(page.id!==(E.document().pageId||'page-1'))E.applyDocument(window.UnesProject.switchPage(E.document(),page.id));closeOverview()}catch(error){E.toast(error.message)}}));grid.append(card);
  });overview.showModal();
 }
 $('#projectPages')?.append(button('▦ Ver páginas','openPageOverview',openOverview));
 // List-based selection avoids accidentally dragging a small or overlapping object.
 const picker=document.createElement('dialog');picker.id='elementPicker';picker.className='experience-dialog element-picker';picker.setAttribute('aria-label','Elegir elemento');picker.innerHTML='<header><div><h2>Elegir elemento</h2><p>Selecciona sin mover. Puedes elegir el grupo o solo uno de sus elementos.</p></div><button id="closeElementPicker" aria-label="Cerrar selector de elementos">×</button></header><input id="elementPickerSearch" type="search" aria-label="Buscar elemento de la página" placeholder="Buscar por nombre o tipo…"><label class="picker-individual"><input type="checkbox" id="elementPickerIndividual"> Solo este elemento, sin seleccionar su grupo</label><div id="elementPickerList"></div>';
 document.body.append(picker);let candidates=[];const kinds={text:'Texto',image:'Imagen foto',rect:'Forma rectángulo',circle:'Forma círculo',video:'Vídeo'};const normalize=value=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase();
 function renderPicker(){const q=normalize($('#elementPickerSearch').value),root=$('#elementPickerList');root.replaceChildren();for(const l of candidates.filter(l=>normalize(l.name+' '+l.type+' '+(kinds[l.type]||'')).includes(q))){const b=button(l.name+' · '+({text:'Texto',image:'Imagen',rect:'Forma',circle:'Círculo',video:'Vídeo'}[l.type])+(l.locked?' · Bloqueado':''),'pick-'+l.id,()=>{E.selectLayers([l.id],{individual:$('#elementPickerIndividual').checked});picker.close();stage.focus({preventScroll:true})});b.disabled=l.locked;root.append(b)}if(!root.children.length)root.textContent='No hay elementos con esta búsqueda.'}
 function openPicker(ids){candidates=E.document().layers.filter(l=>l.visible&&(!ids||ids.includes(l.id))).reverse();$('#elementPickerSearch').value='';renderPicker();picker.showModal();$('#elementPickerSearch').focus()}
 $('#elementPickerSearch').oninput=renderPicker;$('#closeElementPicker').onclick=()=>picker.close();picker.addEventListener('keydown',e=>e.stopPropagation());
 $('.studio-footer-actions')?.prepend(button('▤ Elegir elemento','openElementPicker',()=>openPicker()));
 const help=document.createElement('span');help.className='experience-hint';help.textContent='Alt + clic: elegir superpuesto · Espacio + arrastrar: recorrer';$('.stage-footer').append(help);
 const blocked=target=>app.hidden||!!document.querySelector('dialog[open],.ai-workbench.is-studio')||!!target.closest?.('input,textarea,select,[contenteditable=true]')||!$('#exportBackdrop').hidden||!$('#modalBackdrop').hidden;
 let space=false,pan=null,altPick=null;stage.tabIndex=0;stage.setAttribute('aria-label','Área de trabajo del lienzo');
 function clearPan(){space=false;pan=null;stage.classList.remove('canvas-hand','canvas-panning')}
 window.addEventListener('keydown',e=>{
  if(blocked(e.target))return;
  if((e.ctrlKey||e.metaKey)&&e.altKey&&e.code==='KeyP'){e.preventDefault();e.stopImmediatePropagation();preview.click();return}
  if(e.key==='Escape'&&app.classList.contains('flyer-focus')){e.preventDefault();e.stopImmediatePropagation();$('#flyerFocus').click();return}
  if(!stage.contains(document.activeElement))return;
  if(e.code==='Space'&&!e.ctrlKey&&!e.altKey&&!e.metaKey){e.preventDefault();e.stopImmediatePropagation();space=true;stage.classList.add('canvas-hand')}
  if(e.key==='Tab'&&!e.ctrlKey&&!e.altKey&&!e.metaKey){const layers=E.document().layers.filter(l=>l.visible&&!l.locked);if(!layers.length)return;const ids=E.selection().map(l=>l.id),at=layers.findIndex(l=>ids.includes(l.id)),next=at<0?(e.shiftKey?layers.length-1:0):at+(e.shiftKey?-1:1);if(next<0||next>=layers.length)return;e.preventDefault();e.stopImmediatePropagation();E.selectLayers([layers[next].id])}
 },true);
 window.addEventListener('keyup',e=>{if(e.code==='Space')clearPan()},true);window.addEventListener('blur',clearPan);
 window.addEventListener('pointerdown',e=>{
  if(e.button!==0||!stage.contains(e.target)||blocked(e.target)||$('#layerSurface').matches('.photo-brushing,.crop-mode'))return;
  stage.focus({preventScroll:true});
  if(space){e.preventDefault();e.stopImmediatePropagation();pan={id:e.pointerId,x:e.clientX,y:e.clientY,left:stage.scrollLeft,top:stage.scrollTop};stage.setPointerCapture?.(e.pointerId);stage.classList.add('canvas-panning');return}
  altPick=null;if(e.altKey&&!e.shiftKey&&!e.ctrlKey&&!e.metaKey){const ids=[...stage.querySelectorAll('.design-layer')].filter(node=>{const r=node.getBoundingClientRect();return e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom}).map(node=>node.dataset.id);if(ids.length){altPick={ids,x:e.clientX,y:e.clientY};e.preventDefault();e.stopImmediatePropagation()}}
 },true);
 window.addEventListener('pointermove',e=>{if(altPick&&Math.hypot(e.clientX-altPick.x,e.clientY-altPick.y)>4)altPick=null},true);
 window.addEventListener('click',e=>{if(!altPick)return;const pick=altPick;altPick=null;if(e.altKey&&stage.contains(e.target)&&!blocked(e.target)){e.preventDefault();e.stopImmediatePropagation();openPicker(pick.ids)}},true);
 stage.addEventListener('pointermove',e=>{if(!pan||e.pointerId!==pan.id)return;e.preventDefault();e.stopImmediatePropagation();stage.scrollLeft=pan.left+pan.x-e.clientX;stage.scrollTop=pan.top+pan.y-e.clientY},true);
 for(const type of ['pointerup','pointercancel','lostpointercapture'])stage.addEventListener(type,e=>{if(pan?.id===e.pointerId){pan=null;stage.classList.remove('canvas-panning')}},true);
})();
