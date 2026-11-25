(async()=>{
 const E=window.UnesEditor;await E.ready;const $=s=>document.querySelector(s),panel=$('#panel-tools');
 const browser=document.createElement('section');browser.className='tool-browser';browser.innerHTML='<label class="icon-search-label">Buscar herramienta<input id="toolSearch" type="search" placeholder="Fondo, pincel, QR, alinear…"></label><div id="toolCategories" class="catalog-types" role="group" aria-label="Categorías de herramientas"></div><p id="toolResults" role="status"></p><section id="toolPhotoPicker" hidden aria-label="Elegir foto para la herramienta"></section><div id="toolGallery" class="tool-icon-gallery" role="group" aria-label="Galería de herramientas"></div><div id="toolGroups"></div>';
 panel.querySelector('.panel-heading').after(browser);let category='Todas';const normalize=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const catalog=[
  ['Foto','Ajustar foto','#photoTools','brillo contraste saturacion color imagen','image'],
  ['Foto','Quitar fondo','#backgroundTools','recorte remover eliminar fondo transparente restaurar original imagen','image'],
  ['Foto','Pincel de recorte','#photoBrush','borrar restaurar cabello suavidad opacidad','image'],
  ['Foto','Encuadrar foto','#proCrop','recortar encuadre zoom desplazar imagen','image'],
  ['Texto','Texto avanzado','#proType','tipografia interlineado espaciado cursiva subrayado','text'],
  ['Formas','Degradado','#proGradient','color transparencia fondo forma','shape'],
  ['QR','Crear código QR','#addQr','enlace whatsapp correo codigo generar','any'],
  ['QR','Editar código QR','#proEditQr','cambiar enlace whatsapp codigo','qr']
 ];
 const records=[];
 const glyphs={
  photo:'M3 4h18v16H3z M3 15l5-5 5 5 3-3 5 5 M16 7h.01',
  background:'M4 4h7 M4 4v7 M20 13v7h-7 M15 3l6 6-10 10H5v-6z M13 5l6 6',
  brush:'m15 3 6 6-9 9-6-6z M6 12c-4 0 0 8-4 9 4 1 9-1 10-3',
  crop:'M6 3v15h15 M3 6h15v15 M3 21l18-18',
  text:'M4 5h16 M12 5v15 M8 20h8 M4 5v4 M20 5v4',
  gradient:'M3 5h18v14H3z M7 5v14 M11 5v14 M15 5v14 M19 5v14',
  qr:'M3 3h6v6H3z M15 3h6v6h-6z M3 15h6v6H3z M13 13h3v3h-3z M18 13h3v4 M13 19v2h4 M19 19h2v2',
  gallery:'M3 3h18v18H3z M3 9h18 M9 9v12 M12 17l3-4 3 3 3-2',
  scale:'M4 4h16v16H4z M9 15l6-6 M10 9h5v5',
  align:'M4 3v18 M7 6h13v4H7z M7 14h8v4H7z',
  shadow:'M15 8h6v13H8v-6 M3 3h12v12H3z',
  canvas:'M4 4h16v16H4z M9 1v6 M1 9h6 M17 23v-6 M23 17h-6',
  export:'M12 3v12 M7 8l5-5 5 5 M4 14v7h16v-7',
  lasso:'M7 18c-8-3-5-15 6-15 12 0 13 13 2 15-8 2-11-5-5-6 7-1 5 9 1 10',
  marquee:'M3 8V3h5 M16 3h5v5 M21 16v5h-5 M8 21H3v-5 M11 3h2 M3 11v2 M11 21h2 M21 11v2',
  move:'m12 2 3 3 M12 2v20 M12 22l-3-3 M2 12h20 M2 12l3-3 M22 12l-3 3',
  invert:'M12 3a9 9 0 1 0 0 18V3a9 9 0 0 1 0 18 M12 3v18 M16 5l3 3 M16 10l5 5 M16 16l2 2',
  color:'m14 3 7 7 M16 5l3 3-10 10-5 2 2-5z M3 21h7',
  copy:'M8 8h13v13H8z M4 16H3V3h13v1',
  paste:'M8 5H4v16h16V5h-4 M8 3h8v5H8z M8 12h8 M8 16h6'
 };
 function icon(name){const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');path.setAttribute('d',glyphs[name]||glyphs.gallery);svg.append(path);return svg}
 function iconFor(r){return r.icon||({'Ajustar foto':'photo','Quitar fondo':'background','Pincel de recorte':'brush','Encuadrar foto':'crop','Texto avanzado':'text','Subir tipografía':'text','Degradado':'gradient','Crear código QR':'qr','Editar código QR':'qr','Galería de plantillas':'gallery','Tamaño y escala':'scale','Alinear y distribuir':'align','Sombras y efectos':'shadow','Redimensionar lienzo':'canvas','Formatos rápidos':'canvas','Exportar diseño':'export','Lazo, marco y estilos':'lasso'}[r.name]||'gallery')}
 function addTile(r){const b=document.createElement('button');b.type='button';b.className='tool-tile';b.dataset.tool=r.element.id||r.name;b.setAttribute('aria-label','Abrir herramienta '+r.name);const title=document.createElement('b'),small=document.createElement('small'),label=document.createElement('span');label.textContent=r.cat;title.textContent=r.name;small.textContent=r.description||'Abrir herramienta';b.append(icon(iconFor(r)),label,title,small);b.onclick=()=>launch(r);r.tile=b;$('#toolGallery').append(b)}
 function reveal(r){for(const other of records){other.item.classList.toggle('is-open',other===r);if(!other.pressed)other.tile.setAttribute('aria-pressed',String(other===r))}if(r.element.matches('details')){r.element.open=true;r.element.querySelector('summary')?.focus()}r.item.scrollIntoView?.({block:'nearest'})}
 function launch(r){$('#toolPhotoPicker').hidden=true;if(!available(r)){if(r.required==='image'){choosePhoto(r);return}reveal(r);E.toast(r.unavailable.querySelector('small').textContent);return}if(r.action){r.action();return}reveal(r);if(r.element.matches('button'))r.element.click();else if(!r.element.matches('details'))r.element.querySelector('button,input,select')?.focus()}
 function choosePhoto(r){const root=$('#toolPhotoPicker');root.replaceChildren();root.hidden=false;const heading=document.createElement('b');heading.textContent=r.name+' · elige una foto del lienzo';root.append(heading);const photos=E.document().layers.filter(l=>l.type==='image'&&l.visible&&!l.locked&&!l.qr);for(const l of photos){const b=document.createElement('button'),img=document.createElement('img'),name=document.createElement('span');b.type='button';img.src=l.src;img.alt='';img.loading='lazy';name.textContent=l.name;b.setAttribute('aria-label','Usar foto '+l.name);b.append(img,name);b.onclick=()=>{E.selectLayers([l.id]);if(available(r))launch(r);else E.toast('Selecciona una foto individual fuera del grupo para editarla.')};root.append(b)}if(!photos.length){const note=document.createElement('p');note.textContent='Añade una foto al lienzo para usar esta herramienta.';root.append(note)}const library=document.createElement('button');library.textContent='Abrir Biblioteca';library.onclick=()=>document.querySelector('[data-panel=assets]').click();const close=document.createElement('button');close.textContent='Cerrar selección de foto';close.onclick=()=>root.hidden=true;root.append(library,close);root.scrollIntoView?.({block:'nearest'})}

 function wrap(cat,name,tags,element,required,options={}){
  const item=document.createElement('div');item.className='tool-item';const unavailable=document.createElement('div');unavailable.className='tool-unavailable';const title=document.createElement('b');title.textContent=name;const note=document.createElement('small');note.textContent={image:'Selecciona una foto desbloqueada.',text:'Selecciona un texto desbloqueado.',shape:'Selecciona una forma desbloqueada.',qr:'Selecciona un código QR desbloqueado.',selection:'Selecciona elementos desbloqueados.'}[required]||'';unavailable.append(title,note);item.append(element,unavailable);const r={cat,name,tags,item,element,unavailable,required,...options};records.push(r);addTile(r);const back=document.createElement('button');back.type='button';back.className='tool-gallery-back';back.textContent='← Volver a la galería';back.onclick=()=>{item.classList.remove('is-open');r.tile.setAttribute('aria-pressed','false');r.tile.focus();r.tile.scrollIntoView?.({block:'center'})};item.prepend(back);return item;
 }
 for(const [cat,name,selector,tags,required] of catalog){const element=$(selector);if(element)wrap(cat,name,tags,element,required)}
 const gallery=document.createElement('button');gallery.className='tool-shortcut tool-gallery';gallery.id='toolsGallery';gallery.type='button';gallery.setAttribute('aria-label','Abrir galería de plantillas');
 gallery.innerHTML='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M3 9h18M9 9v12"/><path d="m12 17 2.5-3 2 2 1.5-1.5 3 3.5"/><circle cx="16.5" cy="11.8" r=".8"/></svg><span><b>Galería de plantillas</b><small>Explora categorías y abre una copia editable</small></span><span aria-hidden="true">↗</span>';
 gallery.onclick=()=>{if(window.UnesGallery)window.UnesGallery.open();else E.toast('La galería se está cargando. Inténtalo en unos momentos.')};
 wrap('Generales','Galería de plantillas','galeria plantillas categorias ejemplos diseños publicidad',gallery,'any');
 const shortcut=(cat,name,tags,target,required='any',menu=false)=>{if(!$(target))return;const b=document.createElement('button');b.className='tool-shortcut';b.textContent=name;b.onclick=()=>{const element=$(target);if(menu){element.open=true;element.scrollIntoView({block:'nearest'})}else{element.click();element.focus()}};wrap(cat,name,tags,b,required)};
 shortcut('Texto','Subir tipografía','fuente ttf otf woff font','#uploadFontBtn');
 shortcut('Organizar','Tamaño y escala','agrandar reducir estirar rotar','#selectionScale', 'selection');
 // Toolbar menus retain their original listeners and canvas context.
 const scale=$('#selectionScale')?.closest('details'),arrange=$('#applyArrange')?.closest('details'),shadow=$('#applyShadow')?.closest('details');
 function menuShortcut(name,tags,element){if(!element)return;const b=document.createElement('button');b.textContent=name;b.className='tool-shortcut';b.onclick=()=>{element.open=true;element.querySelector('input,select,button')?.focus()};wrap('Organizar',name,tags,b,'selection')}
 // Replace the scale focus shortcut with an actual opening action.
 const scaleRecord=records.find(r=>r.name==='Tamaño y escala');if(scaleRecord&&scale)scaleRecord.element.onclick=()=>{scale.open=true;$('#selectionScale').focus()};
 menuShortcut('Alinear y distribuir','posicion centro rotacion distancia ordenar',arrange);menuShortcut('Sombras y efectos','efectos sombra desenfoque opacidad',shadow);
 shortcut('Lienzo','Redimensionar lienzo','formatos redes sociales miniatura carrusel historia','#openCanvasFormats');
 shortcut('Lienzo','Exportar diseño','pdf png jpg descargar','#exportBtn');
 const presets=$('#panel-elements .preset-list');if(presets){presets.hidden=false;const details=document.createElement('details');details.className='toolbar-menu';const summary=document.createElement('summary');summary.textContent='Formatos rápidos';const content=document.createElement('div');content.className='toolbar-popover';content.append(presets);details.append(summary,content);wrap('Lienzo','Formatos rápidos','youtube video historia publicacion 16:9 9:16 1:1',details,'any')}
 for(const id of ['toolsQr','toolsPhoto','toolsAdvanced'])$('#'+id).hidden=true;
 const categories=['Todas','Generales','Selección','Foto','Texto','Formas','Organizar','Lienzo','QR'];
 for(const name of categories){const b=document.createElement('button');b.textContent=name;b.onclick=()=>{category=name;sync()};$('#toolCategories').append(b)}
 function available(r){const selection=E.selection(),l=selection.length===1?E.selected():null;if(r.required==='any')return true;if(r.required==='selection')return selection.length>0&&selection.every(i=>!i.locked);if(!l||l.locked)return false;return r.required==='image'?l.type==='image'&&!l.qr:r.required==='shape'?['rect','circle'].includes(l.type):r.required==='qr'?!!l.qr:l.type==='text'}
 function sync(){
  const words=normalize($('#toolSearch').value.trim()).split(/\s+/).filter(Boolean);let count=0;
  $('#toolCategories').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.textContent===category)));
  for(const r of records){const matches=(category==='Todas'||r.cat===category)&&words.every(word=>normalize(r.cat+' '+r.name+' '+r.tags).includes(word));r.item.hidden=!matches;r.tile.hidden=!matches;if(matches)count++;r.tile.querySelector('small').textContent=available(r)?(r.description||'Abrir herramienta'):(r.required==='image'?'Elegir una foto':'Selecciona un elemento');r.tile.setAttribute('data-available',String(available(r)));if(r.pressed)r.tile.setAttribute('aria-pressed',String(r.pressed()));const enabled=available(r);r.unavailable.hidden=enabled;
   if(r.element.matches('.toolbar-menu')){if(!enabled)r.element.hidden=true;else r.element.hidden=false;}else{r.element.hidden=!enabled;}
  }
  $('#toolGroups').querySelectorAll('.tool-group').forEach(group=>group.hidden=![...group.querySelectorAll('.tool-item')].some(item=>!item.hidden));
  $('#toolResults').textContent=count?count+(count===1?' herramienta':' herramientas')+' · elige una tarjeta para empezar.':'No hay herramientas con esta búsqueda.';
 }
 for(const name of categories.slice(1)){const group=document.createElement('section');group.className='tool-group';const heading=document.createElement('h3');heading.textContent=name;group.append(heading);for(const r of records.filter(r=>r.cat===name))group.append(r.item);$('#toolGroups').append(group)}
 window.UnesTools={refresh:sync,add:(cat,name,tags,element,required='any',options={})=>{const item=wrap(cat,name,tags,element,required,options);const group=[...$('#toolGroups').children].find(g=>g.querySelector('h3').textContent===cat);if(group)group.append(item);sync()}};
 for(const name of ['Crear código QR','Quitar fondo']){const r=records.find(r=>r.name===name);if(r)$('#toolGallery').prepend(r.tile)}
 $('#toolSearch').oninput=sync;window.addEventListener('unes:selection',sync);sync();
})();
