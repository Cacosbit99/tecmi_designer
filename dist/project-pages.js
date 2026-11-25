(async()=>{
 'use strict';const E=window.UnesEditor,C=window.UnesCore,P=window.UnesProject,A=window.UnesBackend;await E.ready;await window.UnesPanelsReady;
 const el=(tag,text)=>{const n=document.createElement(tag);if(text)n.textContent=text;return n},button=(text,action)=>{const b=el('button',text);b.type='button';b.onclick=async()=>{b.disabled=true;try{await action()}catch(error){E.toast(error.message)}finally{b.disabled=false}};return b};
 const pages=el('section');pages.id='projectPages';pages.setAttribute('aria-label','Páginas del proyecto');pages.innerHTML='<div id="pageTabs" role="group" aria-label="Páginas"></div><details class="project-page-actions"><summary>＋ Páginas y carrusel</summary><div><input id="pageName" aria-label="Nombre de la página" maxlength="100"><div id="pageCommands"></div><label>Páginas del carrusel <input id="carouselCount" aria-label="Páginas del carrusel" type="number" min="2" max="10" value="3"></label><button id="createCarousel">Crear carrusel con esta página</button><small>Duplica la base como páginas independientes. Todas se exportan juntas en PDF o ZIP.</small></div></details>';
 document.querySelector('.stage-footer').before(pages);const tabs=pages.querySelector('#pageTabs'),name=pages.querySelector('#pageName'),commands=pages.querySelector('#pageCommands');
 function applyPage(fn){if(E.running)throw Error('Espera a que termine la generación antes de cambiar de página.');E.applyDocument(fn(E.document()))}
 const pageButtons=[['Añadir página',d=>P.addPage(d)],['Duplicar página',d=>P.addPage(d,true)],['Renombrar',d=>P.renamePage(d,name.value)],['← Página',d=>P.movePage(d,-1)],['Página →',d=>P.movePage(d,1)],['Eliminar página',d=>P.removePage(d,d.pageId||'page-1')]];
 for(const [label,fn] of pageButtons){const b=button(label,()=>applyPage(fn));if(label==='Eliminar página')b.id='deletePage';commands.append(b)}
 pages.querySelector('#createCarousel').onclick=()=>{try{const count=Number(pages.querySelector('#carouselCount').value);if(!Number.isInteger(count)||count<2||count>10)throw Error('Elige entre 2 y 10 páginas.');applyPage(d=>{const first=d.pageId||'page-1';for(let i=1;i<count;i++)d=P.addPage(d,true);return P.switchPage(d,first)})}catch(error){E.toast(error.message)}};
 // Keep unchanged thumbnail nodes, decoded images and keyboard focus in place.
 const cards=new Map();
 function equal(a,b){if(a===b)return true;if(!a||!b||typeof a!=='object'||typeof b!=='object')return false;const keys=Object.keys(a);return keys.length===Object.keys(b).length&&keys.every(k=>Object.prototype.hasOwnProperty.call(b,k)&&equal(a[k],b[k]))}
 function samePreview(a,b){return a&&a.width===b.width&&a.height===b.height&&a.background===b.background&&equal(a.layers,b.layers)}
 function renderPages(){
  const d=E.document(),all=C.projectPages(d),ids=new Set(all.map(p=>p.id));
  for(const [id,card] of cards)if(!ids.has(id)){card.button.remove();cards.delete(id)}
  all.forEach((p,i)=>{
   let card=cards.get(p.id);
   if(!card){const b=button('',()=>applyPage(d=>P.switchPage(d,p.id))),preview=el('span'),label=el('span');b.className='project-page-tab';b.dataset.pageId=p.id;preview.className='project-page-preview';b.append(preview,label);card={button:b,preview,label};cards.set(p.id,card)}
   card.button.setAttribute('aria-label','Abrir página '+(i+1)+' · '+p.name);card.button.setAttribute('aria-current',String(p.id===(d.pageId||'page-1')));card.label.textContent=(i+1)+'. '+p.name;
   if(!samePreview(card.page,p)){if(window.UnesPreviews)window.UnesPreviews.document(card.preview,p);else card.preview.style.background=p.background;card.page=p}
   if(tabs.children[i]!==card.button)tabs.insertBefore(card.button,tabs.children[i]||null);
  });
  if(document.activeElement!==name)name.value=d.pageName||'Página 1';pages.querySelector('#deletePage').disabled=all.length===1;
 }
 window.addEventListener('unes:document',renderPages);renderPages();
})();
