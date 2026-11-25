(() => {
  const api=window.UnesBackend,entries=new Map(),loads=new Map();let refreshing=null;
  function load(font){
    entries.set(font.family,font);
    if(!loads.has(font.family)){
      const pending=new FontFace(font.family,`url("${font.source}")`).load().then(face=>{document.fonts.add(face);window.dispatchEvent(new Event('unes:fonts'));return face;});
      loads.set(font.family,pending);
      pending.catch(()=>{loads.delete(font.family);});
    }
    return loads.get(font.family);
  }
  function ensure(layers){
    return Promise.all(layers.filter(l=>UnesCore.customFont(l.fontFamily)).map(l=>load({
      family:l.fontFamily,source:l.fontSource,name:l.fontLabel||'Fuente personalizada'
    })));
  }
  function refresh(){
    if(!api?.available)return Promise.resolve();
    if(refreshing)return refreshing;
    refreshing=(async()=>{const result=await api.request('/fonts');await Promise.allSettled(result.items.map(load));window.dispatchEvent(new Event('unes:fonts'));})().finally(()=>{refreshing=null;});
    return refreshing;
  }
  const ready=(async()=>{await api?.ready;return refresh();})().catch(()=>{});
  async function upload(file){
    const ext=file.name.split('.').pop().toLowerCase();
    if(!['ttf','otf','woff','woff2'].includes(ext)||file.size>5*1024*1024||!file.size)throw Error('Usa TTF, OTF, WOFF o WOFF2, de hasta 5 MB.');
    if(!api?.available)await api?.reconnect?.();
    if(!api?.available)throw Error('Reconecta el servidor para guardar tus tipografías.');
    const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=reject;reader.readAsDataURL(file)});
    const source=`data:font/${ext};base64,${data}`;
    // Validate the complete font with the browser before saving it.
    await new FontFace('UnesUploadValidation',`url("${source}")`).load();
    const font=await api.request('/fonts','POST',{name:file.name.replace(/\.[^.]+$/,'').slice(0,100),source});
    await load(font);window.dispatchEvent(new Event('unes:fonts'));return font;
  }
  const connected=event=>{if(event.detail?.available)refresh().catch(()=>{});};
  window.addEventListener('unes:connection',connected);
  window.addEventListener('pagehide',()=>window.removeEventListener('unes:connection',connected),{once:true});
  window.UnesFonts={ready,ensure,upload,entries,refresh};
})();
