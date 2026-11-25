(async()=>{
 'use strict';
 const E=window.UnesEditor;await E.ready;
 const $=s=>document.querySelector(s),app=$('.app'),inspector=$('.inspector');
 // Relocate the existing controls so their handlers, selected values and dialogs survive.
 const toolbar=$('.editor-toolbar');
 if($('#openCanvasFormats'))toolbar.firstElementChild.append($('#openCanvasFormats'));
 if($('#flyerFocus'))toolbar.lastElementChild.append($('#flyerFocus'));
 const actions=document.createElement('div');actions.className='studio-footer-actions';
 const shortcut=document.createElement('button');shortcut.id='studioAiShortcut';shortcut.type='button';shortcut.textContent='✦ IA Studio';
 shortcut.onclick=()=>{$('.rail-item[data-panel="ai"]').click();$('#openAiStudio')?.click()};actions.append(shortcut);$('.stage-footer').append(actions);
 const context=document.createElement('div');context.className='inspector-context';context.id='inspectorContext';context.setAttribute('aria-live','polite');$('#propertiesPane').prepend(context);
 const media=window.matchMedia?.('(min-width:1180px)');
 function inspectorLayout(){
  const stack=!!media?.matches;inspector.classList.toggle('stacked-inspector',stack);
  const active=$('.inspector-tabs button.active')?.dataset.inspector||'layers';
  $('#layersPane').hidden=!stack&&active!=='layers';$('#propertiesPane').hidden=!stack&&active!=='properties';
 }
 media?.addEventListener('change',inspectorLayout);inspectorLayout();
 function selection(){
  const items=E.selection(),l=items.length===1?items[0]:null;
  context.textContent=items.length>1?items.length+' elementos seleccionados':l?({text:'Texto',image:l.qr?'Código QR':'Foto',video:'Video',rect:'Forma',circle:'Forma'}[l.type]||'Elemento')+' · '+l.name:'Propiedades de la selección';
 }
 window.addEventListener('unes:selection',selection);selection();
 function leaveFocus(){if(!app.classList.contains('flyer-focus'))return;app.classList.remove('flyer-focus');const b=$('#flyerFocus');if(b){b.textContent='Ampliar lienzo';b.setAttribute('aria-pressed','false')}E.refresh()}
 for(const b of document.querySelectorAll('.rail-item[data-panel]'))b.addEventListener('click',leaveFocus);
 $('#toggleInspector').addEventListener('click',leaveFocus);
 // Small, consistent navigation glyphs. The approved brand image is deliberately not touched.
 const paths={effects:'m12 3 2 6 6 2-6 2-2 6-2-6-6-2 6-2z M20 2v5 M18 4h4',templates:'M3 3h18v18H3z M3 9h18 M9 9v12',elements:'M8 3 3 12h10z M15 14h6v7h-6z M7 16a3 3 0 1 0 0 6 3 3 0 0 0 0-6',tools:'M4 7h16 M4 17h16 M8 4v6 M16 14v6',ai:'m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5z',assets:'M4 4h16v16H4z M4 15l5-5 4 4 3-3 4 4 M16 7h.01',brand:'m12 3 9 9-9 9-9-9z M8 12l4-4 4 4-4 4z',projects:'M4 5h16v16H4z M8 3v4 M16 3v4 M8 11h8 M8 15h5'};
 for(const b of document.querySelectorAll('.rail-item[data-panel]')){
  const icon=b.querySelector('span');if(!icon||!paths[b.dataset.panel])continue;
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
  const path=document.createElementNS(svg.namespaceURI,'path');path.setAttribute('d',paths[b.dataset.panel]);svg.append(path);icon.replaceChildren(svg);
  if(b.dataset.panel==='ai'){b.lastChild.textContent='IA Studio';b.setAttribute('aria-label','IA Studio')}
 }
})();
