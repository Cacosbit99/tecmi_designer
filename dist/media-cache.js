(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.UnesMedia=api})(typeof globalThis!=='undefined'?globalThis:this,()=>{
  'use strict';
  // A cache belongs to one editor instance. Failed loads are removed so retry works.
  function create(env,options={}){
    const images=new Map(),maxEntries=options.maxEntries??32,maxPixels=options.maxPixels??32000000;
    let pixels=0,hits=0,misses=0;
    function remove(key,entry){if(images.get(key)!==entry)return;images.delete(key);pixels-=entry.pixels}
    function trim(){for(const [key,entry] of images){if(images.size<=maxEntries&&pixels<=maxPixels)break;remove(key,entry)}}
    function image(src){
      const cached=images.get(src);
      if(cached){hits++;images.delete(src);images.set(src,cached);return cached.promise}
      misses++;
      const entry={pixels:0,promise:null};
      entry.promise=new Promise((resolve,reject)=>{
        const img=new env.Image(),timer=env.setTimeout(()=>finish(Error('No se pudo cargar la imagen.')),30000);
        function finish(error){env.clearTimeout(timer);img.onload=img.onerror=null;if(error)reject(error);else resolve(img)}
        img.onload=()=>finish();img.onerror=()=>finish(Error('No se pudo cargar la imagen.'));img.src=src;
      }).then(img=>{
        if(images.get(src)===entry){entry.pixels=(img.naturalWidth||0)*(img.naturalHeight||0);pixels+=entry.pixels;trim()}
        return img;
      },error=>{remove(src,entry);throw error});
      images.set(src,entry);trim();return entry.promise;
    }
    function video(layer){
      const current=[...env.document.querySelectorAll('.design-layer video')].find(node=>node.closest('.design-layer')?.dataset.id===layer.id&&node.getAttribute('src')===layer.src);
      if(current?.readyState>=2)return Promise.resolve(current);
      // Video frames are deliberately not cached: each export may request a new frame.
      return new Promise((resolve,reject)=>{
        const media=env.document.createElement('video');
        const timer=env.setTimeout(()=>finish(Error('No se pudo cargar el fotograma.')),10000);
        function finish(error){env.clearTimeout(timer);media.onloadeddata=media.onerror=null;if(error)reject(error);else resolve(media)}
        media.muted=true;media.preload='auto';media.onloadeddata=()=>finish();media.onerror=()=>finish(Error('No se pudo cargar el video.'));media.src=layer.src;media.load();
      });
    }
    async function outlined(layer,Pro){
      let src=layer.src;
      if(!src.startsWith('data:')){
        const response=await env.fetch(src);if(!response.ok)throw Error('No se pudo leer la imagen.');
        const blob=await response.blob();src=await new Promise((resolve,reject)=>{const reader=new env.FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(blob)});
      }
      const url=env.URL.createObjectURL(new env.Blob([Pro.silhouetteSvg(layer,src)],{type:'image/svg+xml'}));
      try{return await image(url)}finally{
        // Ephemeral SVG URLs must never occupy the reusable image cache.
        const entry=images.get(url);if(entry)remove(url,entry);env.URL.revokeObjectURL(url);
      }
    }
    return {
      load:layer=>layer.type==='video'?video(layer):image(layer.src),outlined,
      clear(){images.clear();pixels=0},
      stats:()=>({hits,misses,entries:images.size,pixels})
    };
  }
  return {create};
});
