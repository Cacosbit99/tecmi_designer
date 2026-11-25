(function(root,factory){
 'use strict';
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else {root.UnesDesignAids=api;api.ready=api.mount(root).catch(error=>root.UnesEditor?.toast(error.message||'No se pudieron abrir las ayudas del lienzo.'));}
})(typeof window!=='undefined'?window:globalThis,()=>{
 'use strict';
 const defaults=Object.freeze({enabled:false,horizontal:5,vertical:5,centers:false});
 function percent(value,fallback=5){const n=Number(value);return Number.isFinite(n)?Math.max(0,Math.min(25,Math.round(n*10)/10)):fallback;}
 function margins(width,height,horizontal=5,vertical=5){
  if(!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0)throw Error('El lienzo debe tener un tamaño válido.');
  const x=width*percent(horizontal)/100,y=height*percent(vertical)/100;
  return {x,y,width:width-2*x,height:height-2*y};
 }
 async function mount(w){
  const E=w.UnesEditor;if(!E)return;
  await E.ready;await w.UnesPanelsReady;
  const document=w.document,board=document.querySelector('#artboard'),toolbar=document.querySelector('.editor-toolbar>div:last-child');
  if(!board||!toolbar||document.querySelector('#safeAreaTool'))return;
  // This is editor chrome. It is never a layer, a page field, or an export input.
  const state={...defaults},overlay=document.createElement('div');overlay.id='safeAreaOverlay';overlay.hidden=true;overlay.setAttribute('aria-hidden','true');
  const area=document.createElement('div');area.className='safe-area-boundary';
  const xCenter=document.createElement('span'),yCenter=document.createElement('span');xCenter.className='safe-area-center vertical';yCenter.className='safe-area-center horizontal';overlay.append(area,xCenter,yCenter);board.append(overlay);
  const tool=document.createElement('details');tool.id='safeAreaTool';tool.className='safe-area-tool';
  tool.innerHTML='<summary title="Referencias visuales que no se exportan">▧ Área segura</summary><div class="safe-area-panel"><label class="safe-area-toggle"><input id="safeAreaEnabled" type="checkbox">Mostrar área segura</label><p>Mantén textos y logotipos dentro de la guía. Ajusta el margen según tu diseño.</p><label>Referencia<select id="safeAreaPreset" aria-label="Referencia de márgenes"><option value="5">General · 5 %</option><option value="8">Presentación · 8 %</option><option value="3">Margen estrecho · 3 %</option><option value="custom">Personalizado</option></select></label><label for="safeAreaHorizontal">Laterales <output id="safeAreaHorizontalValue">5 %</output></label><input id="safeAreaHorizontal" type="range" min="0" max="25" step="0.5" value="5" aria-label="Margen lateral (%)"><label for="safeAreaVertical">Superior e inferior <output id="safeAreaVerticalValue">5 %</output></label><input id="safeAreaVertical" type="range" min="0" max="25" step="0.5" value="5" aria-label="Margen superior e inferior (%)"><label class="safe-area-toggle"><input id="safeAreaCenters" type="checkbox">Mostrar ejes centrales</label><output id="safeAreaDimensions"></output><small>Solo una referencia visual: no recorta, no ajusta elementos y no aparece en las exportaciones. No equivale al sangrado de imprenta.</small></div>';
  toolbar.append(tool);const $=selector=>tool.querySelector(selector);
  function paint(){
   overlay.hidden=!state.enabled;tool.dataset.active=String(state.enabled);
   area.style.left=area.style.right=state.horizontal+'%';area.style.top=area.style.bottom=state.vertical+'%';
   xCenter.hidden=yCenter.hidden=!state.centers;
   $('#safeAreaEnabled').checked=state.enabled;$('#safeAreaCenters').checked=state.centers;
   $('#safeAreaHorizontalValue').value=state.horizontal+' %';$('#safeAreaVerticalValue').value=state.vertical+' %';
   $('#safeAreaHorizontal').setAttribute('aria-valuetext',state.horizontal+' por ciento');$('#safeAreaVertical').setAttribute('aria-valuetext',state.vertical+' por ciento');
  }
  function dimensions(){
   const d=E.document(),r=margins(d.width,d.height,state.horizontal,state.vertical),round=n=>Math.round(n);
   $('#safeAreaDimensions').value='Margen: '+round(r.x)+' px laterales · '+round(r.y)+' px verticales. Interior: '+round(r.width)+' × '+round(r.height)+' px.';
  }
  function update(){paint();dimensions();}
  $('#safeAreaEnabled').onchange=event=>{state.enabled=event.target.checked;paint();};
  $('#safeAreaCenters').onchange=event=>{state.centers=event.target.checked;paint();};
  for(const [selector,key] of [['#safeAreaHorizontal','horizontal'],['#safeAreaVertical','vertical']])$(selector).oninput=event=>{state[key]=percent(event.target.value);$('#safeAreaPreset').value='custom';update();};
  $('#safeAreaPreset').onchange=event=>{if(event.target.value==='custom')return;state.horizontal=state.vertical=percent(event.target.value);$('#safeAreaHorizontal').value=state.horizontal;$('#safeAreaVertical').value=state.vertical;update();};
  document.addEventListener('pointerdown',event=>{if(tool.open&&!tool.contains(event.target))tool.open=false;});
  tool.addEventListener('keydown',event=>{if(event.key==='Escape'&&tool.open){event.preventDefault();event.stopPropagation();tool.open=false;tool.querySelector('summary').focus();}});
  // Percentage insets follow the artboard's CSS size at every zoom, without
  // reading layout, re-rendering layers, or installing another resize observer.
  w.addEventListener('unes:document',dimensions);update();
  if(w.UnesTools){
   const shortcut=document.createElement('button');shortcut.type='button';shortcut.textContent='Abrir área segura y márgenes';
   shortcut.onclick=()=>{tool.open=true;tool.querySelector('summary').focus();tool.scrollIntoView?.({block:'nearest'});};
   w.UnesTools.add('Lienzo','Área segura y márgenes','margen area segura guias zona centro presentacion',shortcut,'any',{icon:'canvas',description:'Referencias visuales · no se exportan'});
  }
  return {state:()=>({...state})};
 }
 return {defaults,percent,margins,mount};
});
