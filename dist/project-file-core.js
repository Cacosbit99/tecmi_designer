(function(root,factory){const core=typeof module==='object'&&module.exports?require('./core.js'):root.UnesCore;const value=factory(core);if(typeof module==='object'&&module.exports)module.exports=value;else root.UnesProjectFile=value;})(typeof window!=='undefined'?window:globalThis,function(Core){
  'use strict';
  const MAX_BYTES=64*1024*1024;
  const extension='.tecmi',readExtensions=['tecmi','unes','json'];
  const isProjectFilename=name=>typeof name==='string'&&/[^\\/]+\.(tecmi|unes|json)$/i.test(name);
  const allowed=source=>/^\/(?:assets\/[\w-]+\.png|icons\/[\w-]+\.png|template-gallery\/assets\/[\w-]+\.png|api\/assets\/[a-f0-9-]+\/content)(?:\?[^#]*)?$/.test(source);
  const bytes=text=>new TextEncoder().encode(text).byteLength;
  function parse(text){if(typeof text!=='string'||bytes(text)>MAX_BYTES)throw new Error('El proyecto supera 64 MB.');let doc;try{doc=JSON.parse(text)}catch{throw new Error('El archivo no contiene JSON válido.')}if(!Core.validProject(doc))throw new Error('El archivo no es un proyecto editable compatible.');return doc;}
  async function portable(document,load){
    if(!Core.validProject(document))throw new Error('El proyecto no es válido.');
    const copy=JSON.parse(JSON.stringify(document)),cache=new Map();
    for(const layer of Core.projectPages(copy).flatMap(page=>page.layers))for(const field of ['src','originalSrc']){
      const source=layer[field];if(!source||source.startsWith('data:'))continue;
      if(!allowed(source))throw new Error('El proyecto contiene un recurso externo no compatible.');
      if(!cache.has(source))cache.set(source,await load(source));layer[field]=cache.get(source);
    }
    if(!Core.validProject(copy))throw new Error('Un recurso del proyecto no tiene un formato compatible.');
    if(bytes(JSON.stringify(copy))>MAX_BYTES)throw new Error('El archivo editable supera 64 MB. Divide el proyecto antes de exportarlo.');
    return copy;
  }
  function stringify(document){if(!Core.validProject(document))throw new Error('El proyecto no es válido.');const compact=JSON.stringify(document);if(bytes(compact)>MAX_BYTES)throw new Error('El proyecto supera 64 MB.');const readable=JSON.stringify(document,null,2);return bytes(readable)<=MAX_BYTES?readable:compact;}
  function filename(name){let value=String(name||'Proyecto').replace(/[<>:"/\\|?*\x00-\x1f]/g,'_').replace(/[. ]+$/,'').slice(0,100)||'Proyecto';if(/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(value))value='_'+value;return value+extension;}
  return {MAX_BYTES,extension,readExtensions,isProjectFilename,parse,portable,filename,stringify};
});
