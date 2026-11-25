(function(root){
 'use strict';
 const kinds={text:'Texto',image:'Imagen',video:'Video',rect:'Forma',circle:'Forma'};
 const normalize=value=>String(value).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 function create({env,getDocument,getSelection,select,update,writeText,canEdit=()=>true,edit,focus,bindDrag,bindDrop}){
  const D=env.document,list=D.querySelector('#layerList'),rows=new Map(),groups=new Map(),expanded=new Set();
  let ordered=[],matchingIds=[],anchor=null,renaming=null,textEditing=null,pageKey=null;
  const tools=D.createElement('section');tools.className='layer-block-tools';tools.setAttribute('aria-label','Organizar bloques del diseño');
  tools.innerHTML='<input id="layerBlockSearch" type="search" placeholder="Buscar nombre o contenido…" aria-label="Buscar capas por nombre o contenido"><div class="layer-block-filters"><select id="layerBlockType" aria-label="Tipo de capa"><option value="">Todos los tipos</option><option value="text">Textos</option><option value="image">Imágenes</option><option value="shape">Formas</option><option value="video">Videos</option></select><select id="layerBlockState" aria-label="Estado de capa"><option value="">Todos los estados</option><option value="visible">Visibles</option><option value="hidden">Ocultos</option><option value="locked">Bloqueados</option></select></div><div class="layer-block-actions"><button id="layerBlockEdit">Editar</button><button id="layerBlockCanvasEdit" title="Editar el texto directamente en el lienzo">En lienzo</button><button id="layerBlockRename">Renombrar</button><button id="layerBlockFocus">Enfocar</button><button id="layerBlockAll">Todos</button><button id="layerBlockClear">Limpiar</button></div><small id="layerBlockStatus" role="status"></small>';
  list.before(tools);list.parentElement.classList.add('has-layer-blocks');
  const $=id=>tools.querySelector('#'+id),button=(label,title,action)=>{const b=D.createElement('button');b.type='button';b.textContent=label;b.title=title;b.setAttribute('aria-label',title);b.onclick=e=>{e.stopPropagation();action(e)};return b};
  const current=id=>getDocument().layers.find(l=>l.id===id);
  const selected=()=>new Set(getSelection());
  const clearHover=()=>D.querySelectorAll('.layer-block-hover').forEach(n=>n.classList.remove('layer-block-hover'));
  function hover(ids){clearHover();const set=new Set(ids);D.querySelectorAll('.design-layer').forEach(n=>n.classList.toggle('layer-block-hover',set.has(n.dataset.id)));}
  function choose(ids,event={},individual=true){
   const prior=selected();
   if(event.shiftKey&&anchor&&ordered.includes(anchor)&&ordered.includes(ids[0])){const a=ordered.indexOf(anchor),b=ordered.indexOf(ids[0]);for(const id of ordered.slice(Math.min(a,b),Math.max(a,b)+1))prior.add(id);ids=[...prior];}
   else if(event.ctrlKey||event.metaKey||event.toggle){for(const id of ids)if(prior.has(id))prior.delete(id);else prior.add(id);ids=[...prior];}
   else anchor=ids[0]||null;
   select(ids,{individual,includeHidden:true,includeLocked:true});
   const row=rows.get(ids[0]);if(row?.isConnected)row.scrollIntoView?.({block:'nearest',inline:'nearest'});
  }
  function finishText(save){return textEditing?.finish?textEditing.finish(save):true;}
  function startRename(id){
   const l=current(id);if(!l||l.locked||!canEdit()||!finishText(true))return false;
   if(renaming&&renaming!==id)rows.get(renaming)?.querySelector('.layer-block-name')?.blur();
   if(l.groupId)expanded.add(l.groupId);renaming=id;choose([id]);render();
   const input=rows.get(id)?.querySelector('.layer-block-name');input?.focus();input?.select();return !!input;
  }
  function startBlockText(id){
   const l=current(id);if(!l||l.type!=='text'||l.locked||!canEdit())return false;
   if(textEditing?.id===id){rows.get(id)?.querySelector('.layer-block-text-input')?.focus();return true;}
   if(!finishText(true))return false;
   if(renaming){rows.get(renaming)?.querySelector('.layer-block-name')?.blur();renaming=null;}
   if(l.groupId)expanded.add(l.groupId);textEditing={id,before:l.text};choose([id]);render();
   const input=rows.get(id)?.querySelector('.layer-block-text-input');input?.focus();input?.select();return !!input;
  }
  function textEditor(row,l){
   const draft=textEditing;
   if(draft?.id!==l.id){row.querySelector('.layer-block-text-editor')?.remove();return;}
   if(row.querySelector('.layer-block-text-editor'))return;
   const editor=D.createElement('section');editor.className='layer-block-text-editor';editor.setAttribute('aria-label','Editar texto del bloque');
   const input=D.createElement('textarea');input.className='layer-block-text-input';input.value=draft.before;input.maxLength=10000;input.rows=3;input.setAttribute('aria-label','Texto de '+l.name);input.spellcheck=true;
   const actions=D.createElement('div');actions.className='layer-block-text-actions';
   const status=D.createElement('small');status.className='layer-block-text-status';status.setAttribute('role','status');status.textContent='Ctrl+Enter: guardar · Esc: cancelar';
   let finished=false,composing=false;
   const finish=save=>{
    if(finished)return true;
    const value=input.value;finished=true;if(textEditing===draft)textEditing=null;
    try{
     if(save&&value!==draft.before){if(writeText)writeText(l.id,value,draft.before);else update([l.id],{text:value,textRuns:undefined});}
     render();return true;
    }catch(error){
     finished=false;textEditing=draft;status.textContent=error.message||'No se pudo guardar el texto.';status.classList.add('is-error');return false;
    }
   };
   draft.finish=finish;
   const save=button('Guardar','Guardar texto',()=>finish(true));save.className='layer-block-text-save';
   const cancel=button('Cancelar','Cancelar cambios de texto',()=>finish(false));cancel.className='layer-block-text-cancel';
   const canvas=button('En lienzo','Guardar y editar en el lienzo',()=>{if(finish(true))edit(l.id)});canvas.className='layer-block-text-canvas';canvas.disabled=!l.visible;
   for(const b of [save,cancel,canvas])b.onpointerdown=e=>{e.preventDefault();e.stopPropagation()};
   actions.append(save,cancel,canvas);editor.append(input,actions,status);row.append(editor);
   editor.onclick=e=>e.stopPropagation();editor.onpointerdown=e=>e.stopPropagation();
   editor.ondragstart=e=>{e.preventDefault();e.stopPropagation()};
   input.oncompositionstart=()=>{composing=true};input.oncompositionend=()=>{composing=false};
   input.onkeydown=e=>{e.stopPropagation();if(composing||e.isComposing)return;if(e.key==='Escape'){e.preventDefault();finish(false)}else if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();finish(true)}};
   editor.onfocusout=e=>{if(e.relatedTarget&&editor.contains(e.relatedTarget))return;finish(true)};
  }
  function rowFor(l){
   let row=rows.get(l.id);
   if(!row){
    row=D.createElement('div');row.className='layer-row layer-block';row.dataset.id=l.id;
    const check=D.createElement('input');check.type='checkbox';check.className='layer-block-check';check.onclick=e=>{e.stopPropagation();choose([l.id],{toggle:true})};
    const pick=button('','Seleccionar '+l.name,e=>choose([l.id],e));pick.className='layer-block-pick';
    const thumb=D.createElement('span');thumb.className='layer-block-thumb';const detail=D.createElement('span');detail.className='layer-detail';const title=D.createElement('b'),info=D.createElement('small');detail.append(title,info);pick.append(thumb,detail);
    pick.ondblclick=e=>{e.preventDefault();e.stopPropagation();startBlockText(l.id)};
    const text=button('✎','Editar texto en este bloque',()=>startBlockText(l.id));text.className='layer-block-text-action';
    const eye=button('','',()=>{if(!finishText(true))return;const now=current(l.id);if(now)update([l.id],{visible:!now.visible})});eye.className='layer-block-eye';
    const lock=button('','',()=>{if(!finishText(true))return;const now=current(l.id);if(now)update([l.id],{locked:!now.locked})});lock.className='layer-block-lock';
    row.append(check,pick,text,eye,lock);row.onclick=e=>choose([l.id],e);row.onpointerenter=()=>hover([l.id]);row.onpointerleave=clearHover;
    row.ondblclick=e=>{if(e.target.closest('input,textarea,.layer-block-text-editor,button:not(.layer-block-pick)'))return;e.preventDefault();e.stopPropagation();startBlockText(l.id)};
    row.onkeydown=e=>{if(e.target.closest('input,textarea,.layer-block-text-editor'))return;if(e.key==='F2'){e.preventDefault();startRename(l.id)}else if(e.key==='Enter'&&e.target.closest('.layer-block-pick')&&current(l.id)?.type==='text'){e.preventDefault();e.stopPropagation();startBlockText(l.id)}else if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();const index=ordered.indexOf(l.id)+(e.key==='ArrowDown'?1:-1),id=ordered[index];if(id){choose([id],e);rows.get(id)?.querySelector('.layer-block-pick')?.focus()}}};
    bindDrop(row,l.id);bindDrag(row,{kind:'layer',id:l.id},true);rows.set(l.id,row);
   }
   const ids=selected(),pick=row.querySelector('.layer-block-pick'),thumb=row.querySelector('.layer-block-thumb');
   row.classList.toggle('selected',ids.has(l.id));row.classList.toggle('is-hidden',!l.visible);row.classList.toggle('is-child',!!l.groupId);row.classList.toggle('is-text',l.type==='text');row.classList.toggle('is-text-editing',textEditing?.id===l.id);
   const check=row.querySelector('.layer-block-check');check.checked=ids.has(l.id);check.setAttribute('aria-label','Seleccionar '+l.name);pick.setAttribute('aria-label','Seleccionar '+l.name);pick.setAttribute('aria-pressed',String(ids.has(l.id)));
   row.querySelector('b').textContent=l.name;row.querySelector('.layer-detail small').textContent=(kinds[l.type]||'Elemento')+(!l.visible?' · Oculto':l.locked?' · Bloqueado':l.positionLocked?' · Posición fija':'')+(l.groupId?' · Dentro del grupo':'');
   if(l.type==='image'){let img=thumb.querySelector('img');if(!img){thumb.replaceChildren();img=D.createElement('img');img.alt='';img.loading='lazy';thumb.append(img)}if(img.getAttribute('src')!==l.src)img.src=l.src;}
   else{thumb.textContent={text:'T',rect:'▭',circle:'●',video:'▶'}[l.type]||'◇';thumb.style.color=l.type==='text'?'#385581':l.color||'';}
   const text=row.querySelector('.layer-block-text-action');text.hidden=l.type!=='text';text.disabled=l.locked;text.title='Editar texto de '+l.name+' en este bloque';text.setAttribute('aria-label',text.title);
   for(const [className,label,glyph]of [['eye',l.visible?'Ocultar':'Mostrar',l.visible?'◉':'◌'],['lock',l.locked?'Desbloquear':'Bloquear',l.locked?'▣':'♧']]){const b=row.querySelector('.layer-block-'+className);b.textContent=glyph;b.title=label+' '+l.name;b.setAttribute('aria-label',b.title);}
   row.draggable=!l.locked&&renaming!==l.id&&textEditing?.id!==l.id;
   let input=row.querySelector('.layer-block-name');
   if(renaming===l.id&&!input){input=D.createElement('input');input.className='layer-block-name';input.value=l.name;input.maxLength=200;input.setAttribute('aria-label','Nuevo nombre de '+l.name);row.append(input);let finished=false,composing=false;const finish=save=>{if(finished)return;finished=true;renaming=null;const value=input.value.trim();if(save&&value&&value!==current(l.id)?.name)update([l.id],{name:value});else render();};input.onclick=e=>e.stopPropagation();input.oncompositionstart=()=>{composing=true};input.oncompositionend=()=>{composing=false};input.onkeydown=e=>{e.stopPropagation();if(composing||e.isComposing)return;if(e.key==='Enter'){e.preventDefault();finish(true)}if(e.key==='Escape'){e.preventDefault();finish(false)}};input.onblur=()=>finish(true);}
   else if(renaming!==l.id&&input)input.remove();
   textEditor(row,l);return row;
  }
  function groupFor(id,members,index,filtered){
   let row=groups.get(id);if(!row){row=D.createElement('div');row.className='layer-group-block';const expand=button('','',()=>{if(!finishText(true))return;if(expanded.has(id))expanded.delete(id);else expanded.add(id);render()});expand.className='layer-group-expand';const pick=button('','',e=>choose(getDocument().layers.filter(l=>l.groupId===id).map(l=>l.id),e));pick.className='layer-group-pick';row.append(expand,pick);groups.set(id,row);}row.dataset.groupId=id;
   const open=expanded.has(id)||filtered,ids=selected(),all=members.every(l=>ids.has(l.id));row.classList.toggle('selected',all);row.classList.toggle('partial',!all&&members.some(l=>ids.has(l.id)));
   const expand=row.firstChild,pick=row.lastChild;expand.textContent=open?'▾':'▸';expand.setAttribute('aria-label',(open?'Contraer':'Expandir')+' grupo '+index);expand.setAttribute('aria-expanded',String(open));pick.textContent='▧ Grupo '+index+' · '+members.length+' elementos';pick.setAttribute('aria-label','Seleccionar grupo '+index);pick.setAttribute('aria-pressed',String(all));row.onpointerenter=()=>hover(members.map(l=>l.id));row.onpointerleave=clearHover;
   return row;
  }
  function render(){
   const doc=getDocument(),key=(doc.pageId||'page-1')+':'+(doc.layers[0]?.id||'empty');if(pageKey!==key){pageKey=key;anchor=null;renaming=null;textEditing=null;expanded.clear();}
   const live=new Set(doc.layers.map(l=>l.id));if(textEditing&&(!live.has(textEditing.id)||current(textEditing.id)?.locked))textEditing=null;for(const [id,row]of rows)if(!live.has(id)){row.remove();rows.delete(id)}
   const q=normalize($('layerBlockSearch').value),type=$('layerBlockType').value,state=$('layerBlockState').value,filtered=!!(q||type||state);
   const matches=l=>textEditing?.id===l.id||renaming===l.id||(!q||normalize(l.name+' '+(l.text||'')+' '+kinds[l.type]).includes(q))&&(!type||(type==='shape'?['rect','circle'].includes(l.type):l.type===type))&&(!state||(state==='visible'?l.visible:state==='hidden'?!l.visible:l.locked));
   const reverse=[...doc.layers].reverse(),allGroups=new Map();for(const l of reverse)if(l.groupId){if(!allGroups.has(l.groupId))allGroups.set(l.groupId,[]);allGroups.get(l.groupId).push(l)}
   const visible=reverse.filter(matches),seen=new Set(),nodes=[];ordered=[];matchingIds=visible.map(l=>l.id);for(const [id,node]of groups)if(!allGroups.has(id)){node.remove();groups.delete(id);expanded.delete(id)}
   for(const l of visible){if(l.groupId){if(seen.has(l.groupId))continue;seen.add(l.groupId);const members=allGroups.get(l.groupId),index=[...allGroups.keys()].indexOf(l.groupId)+1;nodes.push(groupFor(l.groupId,members,index,filtered));if(!filtered&&!expanded.has(l.groupId))continue;for(const member of members.filter(matches)){ordered.push(member.id);nodes.push(rowFor(member))}}
    else{ordered.push(l.id);nodes.push(rowFor(l));}}
   const keep=new Set(nodes);for(const child of [...list.children])if(!keep.has(child))child.remove();let cursor=list.firstChild;for(const node of nodes){if(node!==cursor)list.insertBefore(node,cursor);cursor=node.nextSibling;}
   if(!nodes.length){const empty=D.createElement('p');empty.className='layer-block-empty';empty.textContent='No hay capas con estos filtros.';list.append(empty)}
   const ids=selected(),single=doc.layers.find(l=>ids.size===1&&ids.has(l.id));$('layerBlockStatus').textContent=visible.length+' de '+doc.layers.length+' capas · '+ids.size+' seleccionadas';$('layerBlockEdit').disabled=!single||single.locked;$('layerBlockEdit').textContent=single?.type==='text'?'Editar texto':'Editar';$('layerBlockCanvasEdit').hidden=single?.type!=='text';$('layerBlockCanvasEdit').disabled=!single||single.locked||!single.visible;$('layerBlockRename').disabled=!single||single.locked;$('layerBlockFocus').disabled=!ids.size;$('layerBlockClear').disabled=!ids.size;
   D.querySelector('#layerCount').textContent=doc.layers.length;
  }
  for(const id of ['layerBlockSearch','layerBlockType','layerBlockState'])$(id).addEventListener(id==='layerBlockSearch'?'input':'change',render);
  $('layerBlockClear').onclick=()=>select([],{});$('layerBlockAll').onclick=()=>{const doc=getDocument();select(doc.layers.filter(l=>matchingIds.includes(l.id)&&l.visible&&!l.locked).map(l=>l.id),{individual:true})};
  $('layerBlockEdit').onclick=()=>{const ids=[...selected()];if(ids.length===1){if(current(ids[0])?.type==='text')startBlockText(ids[0]);else edit(ids[0])}};
  $('layerBlockCanvasEdit').onclick=()=>{const id=[...selected()][0],l=current(id);if(l?.type==='text'&&l.visible&&!l.locked&&finishText(true))edit(id)};
  $('layerBlockRename').onclick=()=>startRename([...selected()][0]);$('layerBlockFocus').onclick=focus;
  env.addEventListener('blur',clearHover);return {render,editText:startBlockText,rename:startRename,get editing(){return !!textEditing||!!renaming}};
 }
 root.UnesLayerBlocks={create};
})(window);
