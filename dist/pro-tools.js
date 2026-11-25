(async()=>{
 const E=window.UnesEditor,C=window.UnesCore,P=window.UnesPro;await E.ready;
 const $=s=>document.querySelector(s);let cropMode=false,cropDrag=null;
 const menus=document.createElement('div');menus.className='pro-controls';menus.innerHTML=`
 <details id="proType" class="toolbar-menu"><summary>Texto avanzado</summary><div class="toolbar-popover pro-popover">
 <label>Interlineado <input id="proLine" type="number" min="0.7" max="3" step="0.05"></label>
 <label>Espaciado (px) <input id="proSpacing" type="number" min="0" max="50" step="0.5"></label>
 <label><input id="proItalic" type="checkbox"> Cursiva</label><label><input id="proUnderline" type="checkbox"> Subrayado</label>
 <label>Alineación <select id="proAlign"><option value="left">Izquierda</option><option value="center">Centro</option><option value="right">Derecha</option></select></label>
 </div></details>
 <details id="proGradient" class="toolbar-menu"><summary>Degradado</summary><div class="toolbar-popover pro-popover">
 <label><input id="proGradientOn" type="checkbox"> Activar degradado</label>
 <label>Color inicial <input id="proStart" type="color"></label><label>Opacidad inicial % <input id="proStartAlpha" type="number" min="0" max="100"></label>
 <label>Color final <input id="proEnd" type="color"></label><label>Opacidad final % <input id="proEndAlpha" type="number" min="0" max="100"></label>
 <label>Ángulo <input id="proAngle" type="number" min="-360" max="360"></label><button id="proFade">Oscuro → transparente</button>
 </div></details>
 <details id="proCrop" class="toolbar-menu"><summary>Encuadrar foto</summary><div class="toolbar-popover pro-popover">
 <button id="proCropDrag" aria-pressed="false">Arrastrar foto dentro del marco</button>
 <label>Ampliación <input id="proZoom" type="range" min="1" max="5" step="0.05"></label>
 <label>Horizontal <input id="proCropX" type="range" min="0" max="1" step="0.01"></label>
 <label>Vertical <input id="proCropY" type="range" min="0" max="1" step="0.01"></label>
 <button id="proCropReset">Restablecer encuadre</button><small>El marco conserva su posición. Escape termina el ajuste.</small>
 </div></details><button id="proEditQr">Editar QR</button>`;
 $('#toolsAdvanced').append(menus);
 const addButton=document.createElement('button');addButton.id='addQr';addButton.className='btn primary wide';addButton.textContent='▦ Código QR · gratis';$('#toolsQr').append(addButton);
 const dialog=document.createElement('dialog');dialog.className='canvas-format-dialog';dialog.innerHTML=`<header><h2>Código QR</h2><button id="closeQr" aria-label="Cerrar QR">✕</button></header><p>Generación local. Sin cuenta, sin facturación y sin caducidad del código.</p>
 <label>Tipo<select id="qrKind"><option value="url">Enlace web</option><option value="whatsapp">WhatsApp</option><option value="email">Correo</option><option value="text">Texto</option></select></label>
 <label>Contenido<input id="qrValue" maxlength="1500" placeholder="https://…"></label><label id="qrMessageWrap">Mensaje opcional<textarea id="qrMessage" maxlength="500"></textarea></label>
 <div class="canvas-format-dimensions"><label>Módulos<input id="qrDark" type="color" value="#062c3c"></label><label>Fondo<input id="qrLight" type="color" value="#ffffff"></label></div>
 <p>Se incluye un margen de seguridad. Prueba el QR con tu teléfono antes de imprimir.</p><p id="qrStatus" role="status"></p><button id="applyQr" class="btn primary wide">Insertar en el lienzo</button>`;document.body.append(dialog);let qrId=null;
 const single=()=>E.selection().length===1?E.selected():null;
 function change(patch){const l=single();if(!l)return;try{E.updateLayer(l.id,patch)}catch(e){E.toast(e.message);sync()}}
 function sync(){const l=single();$('#proType').hidden=!l||l.type!=='text';$('#proGradient').hidden=!l||!['rect','circle'].includes(l.type);$('#proCrop').hidden=!l||l.type!=='image'||!!l.qr;$('#proEditQr').hidden=!l?.qr;
 for(const id of ['proType','proGradient','proCrop'])$('#'+id).querySelectorAll('input,select,button').forEach(e=>e.disabled=!l||l.locked);$('#proEditQr').disabled=!l||l.locked;
 if(!l||l.type!=='image'||!l.crop||l.qr||l.locked){cropMode=false;$('#layerSurface').classList.remove('crop-mode')}
 $('#proCropDrag').setAttribute('aria-pressed',String(cropMode));
 if(!l)return;$('#proLine').value=l.lineHeight||1.14;$('#proSpacing').value=l.letterSpacing||0;$('#proItalic').checked=!!l.italic;$('#proUnderline').checked=!!l.underline;$('#proAlign').value=l.textAlign||'left';
 const g=l.gradientOptions||{angle:180,startOpacity:1,endOpacity:1};$('#proGradientOn').checked=!!l.gradient;$('#proStart').value=l.color||'#062c3c';$('#proEnd').value=l.gradient||'#062c3c';$('#proAngle').value=g.angle;$('#proStartAlpha').value=g.startOpacity*100;$('#proEndAlpha').value=g.endOpacity*100;
 $('#proZoom').value=l.crop?.zoom||1;$('#proCropX').value=l.crop?.x??.5;$('#proCropY').value=l.crop?.y??.5;
 }
 const stopCrop=()=>{cropMode=false;cropDrag=null;$('#layerSurface').classList.remove('crop-mode');sync()};
 window.addEventListener('unes:photo-brush-start',stopCrop);window.addEventListener('unes:selection-tool-start',stopCrop);
 window.addEventListener('unes:selection',sync);sync();
 for(const [id,key] of [['proLine','lineHeight'],['proSpacing','letterSpacing']])$('#'+id).onchange=e=>change({[key]:Number(e.target.value)});
 for(const [id,key] of [['proItalic','italic'],['proUnderline','underline']])$('#'+id).onchange=e=>change({[key]:e.target.checked});$('#proAlign').onchange=e=>change({textAlign:e.target.value});
 function applyGradient(){change({color:$('#proStart').value,gradient:$('#proGradientOn').checked?$('#proEnd').value:undefined,gradientOptions:$('#proGradientOn').checked?{angle:Number($('#proAngle').value),startOpacity:Number($('#proStartAlpha').value)/100,endOpacity:Number($('#proEndAlpha').value)/100}:undefined})}
 for(const id of ['proGradientOn','proStart','proEnd','proAngle','proStartAlpha','proEndAlpha'])$('#'+id).onchange=applyGradient;
 $('#proFade').onclick=()=>change({color:'#062c3c',gradient:'#062c3c',gradientOptions:{angle:0,startOpacity:1,endOpacity:0}});
 async function cropFor(l){if(l.crop)return {...l.crop};const image=new Image();image.src=l.src;await image.decode();return{x:.5,y:.5,zoom:1,sourceWidth:image.naturalWidth,sourceHeight:image.naturalHeight}}
 async function cropChange(key,value){const l=single();if(!l||l.locked)return;try{const crop=await cropFor(l);crop[key]=value;E.updateLayer(l.id,{crop,fit:'cover'})}catch(e){E.toast('No se pudo encuadrar: '+e.message)}}
 for(const [id,key] of [['proZoom','zoom'],['proCropX','x'],['proCropY','y']])$('#'+id).onchange=e=>cropChange(key,Number(e.target.value));
 $('#proCropReset').onclick=()=>{cropMode=false;change({crop:undefined,fit:'cover'});$('#layerSurface').classList.remove('crop-mode')};
 $('#proCropDrag').onclick=async()=>{const l=single();if(!l||l.locked)return;try{if(!l.crop)E.updateLayer(l.id,{crop:await cropFor(l),fit:'cover'});cropMode=!cropMode;if(cropMode)window.dispatchEvent(new Event('unes:crop-start'));$('#layerSurface').classList.toggle('crop-mode',cropMode);sync();$('#proCrop').open=false;E.toast(cropMode?'Arrastra la foto dentro del marco. Escape para terminar.':'Encuadre terminado.')}catch(e){E.toast(e.message)}};
 const surface=$('#layerSurface');
 surface.addEventListener('pointerdown',e=>{if(!cropMode)return;const l=single(),node=e.target.closest('.design-layer');if(!l||l.locked||!node||node.dataset.id!==l.id||e.target.closest('.resize-handle'))return;e.stopImmediatePropagation();e.preventDefault();cropDrag={id:l.id,node,start:{x:e.clientX,y:e.clientY},crop:{...l.crop},next:{...l.crop},scale:parseFloat(node.style.width)/l.w,rotation:(l.rotation||0)*Math.PI/180};node.setPointerCapture(e.pointerId);},true);
 surface.addEventListener('pointermove',e=>{if(!cropDrag)return;e.stopImmediatePropagation();const d=cropDrag,l=E.selected();if(!l||l.id!==d.id)return;const dx=(e.clientX-d.start.x)/d.scale,dy=(e.clientY-d.start.y)/d.scale,localX=dx*Math.cos(d.rotation)+dy*Math.sin(d.rotation),localY=-dx*Math.sin(d.rotation)+dy*Math.cos(d.rotation),c=d.crop,b=C.mediaRect(c.sourceWidth,c.sourceHeight,l.w,l.h,'cover',c),ratio=l.w/b.sw;
 d.next={...c,x:Math.max(0,Math.min(1,c.x-localX/Math.max(1,(c.sourceWidth-b.sw)*ratio))),y:Math.max(0,Math.min(1,c.y-localY/Math.max(1,(c.sourceHeight-b.sh)*ratio)))};
 const next=C.mediaRect(c.sourceWidth,c.sourceHeight,l.w,l.h,'cover',d.next),img=d.node.querySelector('img');img.style.left=-next.sx/next.sw*100+'%';img.style.top=-next.sy/next.sh*100+'%';},true);
 function finishCrop(cancel=false){if(!cropDrag)return;const d=cropDrag;cropDrag=null;if(!cancel&&(d.next.x!==d.crop.x||d.next.y!==d.crop.y))E.updateLayer(d.id,{crop:d.next});else E.refresh()}
 surface.addEventListener('pointerup',e=>{if(cropDrag){e.stopImmediatePropagation();finishCrop()}},true);surface.addEventListener('pointercancel',()=>finishCrop(true),true);
 window.addEventListener('keydown',e=>{if(e.key==='Escape'&&cropMode){e.stopImmediatePropagation();finishCrop(true);cropMode=false;surface.classList.remove('crop-mode');sync()}},true);
 function openQr(l){qrId=l?.id||null;const q=l?.qr||{kind:'url',value:'',message:'',dark:'#062c3c',light:'#ffffff'};for(const [id,key] of [['qrKind','kind'],['qrValue','value'],['qrMessage','message'],['qrDark','dark'],['qrLight','light']])$('#'+id).value=q[key];$('#qrStatus').textContent='';$('#applyQr').textContent=qrId?'Actualizar QR':'Insertar en el lienzo';$('#qrMessageWrap').hidden=!['whatsapp','email'].includes(q.kind);dialog.showModal()}
 addButton.onclick=()=>openQr();$('#proEditQr').onclick=()=>openQr(single());$('#closeQr').onclick=()=>dialog.close();$('#qrKind').onchange=()=>{$('#qrMessageWrap').hidden=!['whatsapp','email'].includes($('#qrKind').value);$('#qrValue').placeholder={url:'https://…',whatsapp:'526181234567',email:'correo@ejemplo.com',text:'Tu texto'}[$('#qrKind').value]};
 $('#applyQr').onclick=()=>{try{const q={kind:$('#qrKind').value,value:$('#qrValue').value,message:$('#qrMessage').value,dark:$('#qrDark').value,light:$('#qrLight').value};const content=P.payload(q);if(P.contrast(q.dark,q.light)<4.5)throw Error('Usa módulos oscuros sobre un fondo claro con más contraste.');const code=qrcode(0,'M');code.addData(content);code.make();const n=code.getModuleCount(),unit=8,canvas=document.createElement('canvas');canvas.width=canvas.height=(n+8)*unit;const ctx=canvas.getContext('2d');ctx.fillStyle=q.light;ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle=q.dark;for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(code.isDark(y,x))ctx.fillRect((x+4)*unit,(y+4)*unit,unit,unit);const src=canvas.toDataURL('image/png');if(qrId)E.updateLayer(qrId,{src,qr:q,crop:undefined,fit:'contain'});else{const d=E.document(),size=Math.round(Math.min(d.width,d.height)*.25);E.addLayer({type:'image',name:'Código QR',src,qr:q,fit:'contain',x:(d.width-size)/2,y:(d.height-size)/2,w:size,h:size})}dialog.close();E.toast('QR listo. Comprueba su lectura antes de publicar.')}catch(e){$('#qrStatus').textContent=e.message.includes('overflow')?'El contenido es demasiado largo. Reduce el texto.':e.message}};
})();
