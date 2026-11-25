(async()=>{
 const E=window.UnesEditor;await E.ready;
 const panel=document.querySelector('#panel-tools'),hint=document.querySelector('#toolsSelectionHint');let lastSelection='';
 const menus=()=>[...panel.querySelectorAll('.toolbar-menu')].filter(menu=>!menu.hidden&&!menu.closest('.tool-item[hidden]'));
 panel.addEventListener('toggle',event=>{
  const menu=event.target;if(!menu.matches('.toolbar-menu')||!menu.open||menu.hidden)return;
  for(const other of menus())if(other!==menu)other.open=false;
 },true);
 function sync(){
  const selection=E.selection(),l=selection.length===1?E.selected():null,key=selection.map(item=>item.id).join('|');
  hint.textContent=!selection.length?'Selecciona una foto, texto o forma del lienzo.':selection.length>1?'Selecciona un solo elemento para ver sus herramientas.':l.locked?'Elemento bloqueado. Desbloquéalo para editar.':l.qr?'Código QR seleccionado. Puedes editar su contenido.':l.type==='image'?'Foto seleccionada · color, recorte y retoque.':l.type==='text'?'Texto seleccionado · ajusta su tipografía.':['rect','circle'].includes(l.type)?'Forma seleccionada · color y degradado.':'Selecciona una foto, texto o forma del lienzo.';
  if(key!==lastSelection){lastSelection=key;const visible=menus();if(!visible.some(menu=>menu.open)&&visible[0])visible[0].open=true;}
 }
 window.addEventListener('unes:selection',sync);sync();
})();
