(() => {
  const button=document.getElementById('designerLogoBtn');
  if(!button)return;
  // Embed the small bundled logo so save, backup and .tecmi portability use the
  // existing data-image path instead of introducing a new server file exception.
  button.disabled=true;
  fetch('/assets/tecmi-designer-icon.png').then(async response=>{
    if(!response.ok)throw Error('No se pudo cargar el logo de Tecmilenio Designer.');
    const blob=await response.blob();
    if(blob.type!=='image/png'||blob.size>1024*1024)throw Error('El archivo del logo no es válido.');
    const url=await new Promise((resolve,reject)=>{
      const reader=new FileReader();reader.onload=()=>resolve(reader.result);
      reader.onerror=()=>reject(Error('No se pudo leer el logo.'));reader.readAsDataURL(blob);
    });
    const asset={type:'image',url,name:'Tecmilenio Designer'};
    button.onclick=()=>window.UnesEditor?.addAsset(asset);
    window.UnesEditor?.bindDrag(button,{kind:'resource',asset});
    button.disabled=false;
  }).catch(error=>{
    button.title=error.message;
    const label=button.querySelector('span');if(label)label.textContent='Logo no disponible · Recarga para reintentar';
  });
})();
