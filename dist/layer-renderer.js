(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.UnesLayers=api})(typeof globalThis!=='undefined'?globalThis:this,()=>{
  'use strict';
  function create({env,Core,Pro}){
    const document=env.document,nodes=new Map();let created=0,reused=0,fontSignature=null;
    const geometry=new Set(['x','y','opacity','rotation','visible','locked','positionLocked','groupId','animation']);
    function state(layer,scale){const value={scale};for(const key of Object.keys(layer)){if(geometry.has(key))continue;const item=layer[key];value[key]=item&&typeof item==='object'?JSON.stringify(item):item}return value}
    function same(a,b){const keys=Object.keys(a);return keys.length===Object.keys(b).length&&keys.every(key=>a[key]===b[key])}
    function fonts(layers){
      const required=layers.filter(l=>Core.customFont(l.fontFamily));
      const signature=new Map(required.map(l=>[l.fontFamily,l.fontSource]));
      // Compare source references instead of serializing large embedded font files.
      if(!env.UnesFonts||fontSignature&&signature.size===fontSignature.size&&[...signature].every(([family,source])=>fontSignature.get(family)===source))return;fontSignature=signature;
      Promise.resolve(env.UnesFonts.ensure(required)).catch(()=>{if(fontSignature===signature)fontSignature=null});
    }
    function dispose(node){for(const video of node.querySelectorAll('video'))if(!video.paused)video.pause();node.remove()}
    function restoreMedia(node,layer){
      const image=layer.type==='image'&&node.querySelector('img');if(!image)return;
      // Photo tools can temporarily edit DOM styles without changing the document.
      image.style.filter=Pro.imageFilter(layer);
      if(layer.crop){const c=layer.crop,b=Core.mediaRect(c.sourceWidth,c.sourceHeight,layer.w,layer.h,'cover',c);image.style.left=-b.sx/b.sw*100+'%';image.style.top=-b.sy/b.sh*100+'%'}
    }
    function createLayer(l,scale){
const el=document.createElement('div');el.className='design-layer';el.dataset.id=l.id;if(l.type==='rect'||l.type==='circle'){el.style.background=l.gradient?Pro.gradientCss(l):l.color;el.style.borderRadius=l.type==='circle'?'50%':(l.radius||0)*scale+'px'}
    if(l.vector){el.style.background='none';const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),p=document.createElementNS(svg.namespaceURI,'path');svg.setAttribute('viewBox','0 0 '+l.vector.width+' '+l.vector.height);svg.setAttribute('preserveAspectRatio','none');svg.style.cssText='width:100%;height:100%;overflow:visible';p.setAttribute('d',l.vector.d);p.setAttribute('fill',l.color);if(l.gradient){const id='vector-'+l.id.replace(/[^a-zA-Z0-9]/g,'');svg.innerHTML='<defs>'+Pro.gradientSvg({...l,w:l.vector.width,h:l.vector.height},id)+'</defs>';p.setAttribute('fill','url(#'+id+')');}if(l.outline?.enabled){p.setAttribute('stroke',l.outline.color);p.setAttribute('stroke-width',Pro.outlineWidth(l)*scale);p.setAttribute('vector-effect','non-scaling-stroke');p.setAttribute('stroke-opacity',l.outline.opacity);}svg.append(p);el.append(svg);}
    if(l.type==='text'){el.style.alignItems='flex-start';const t=document.createElement('div');t.className='text-content';t.textContent=l.text||'';if(l.textRuns?.length){t.replaceChildren();for(const r of Core.textFragments(l)){const span=document.createElement('span');span.textContent=r.text;Object.assign(span.style,{color:r.color||'',fontWeight:r.weight||'',fontStyle:r.italic===undefined?'':r.italic?'italic':'normal',textDecoration:r.underline?'underline':''});t.append(span);}}Object.assign(t.style,{color:l.color,fontSize:(l.fontSize||50)*scale+'px',fontWeight:l.weight||700,fontFamily:Core.fontFamily(l.fontFamily),textAlign:l.textAlign||'left',lineHeight:String(l.lineHeight||1.14),letterSpacing:(l.letterSpacing||0)*scale+'px',fontStyle:l.italic?'italic':'normal',textDecoration:l.underline?'underline':'none'});el.append(t)}
    if(l.type==='image'||l.type==='video'){const media=document.createElement(l.type==='image'?'img':'video');media.src=l.src||'';if(l.type==='video'){media.muted=true;media.loop=true;media.autoplay=true;media.playsInline=true;media.play().catch(()=>{})}else media.alt=l.name;if(l.type==='image')media.style.filter=Pro.imageFilter(l);if(l.crop){const wrap=document.createElement('div');Object.assign(wrap.style,{position:'absolute',inset:'0',overflow:'hidden',pointerEvents:'none'});const c=l.crop,b=Core.mediaRect(c.sourceWidth,c.sourceHeight,l.w,l.h,'cover',c);Object.assign(media.style,{position:'absolute',maxWidth:'none',width:c.sourceWidth/b.sw*100+'%',height:c.sourceHeight/b.sh*100+'%',left:-b.sx/b.sw*100+'%',top:-b.sy/b.sh*100+'%'});wrap.append(media);el.append(wrap)}else el.append(media)}
    if(l.type==='image'||l.type==='video')el.querySelector(l.type==='image'?'img':'video').style.objectFit=l.fit||'cover';
    if(l.mask)Pro.wrapImageMask(el,l,scale);paintEffects(el,l,scale);return el;
    }
  function paintEffects(el,l,scale){
    const image=el.querySelector(':scope > .image-silhouette');if(image){el.append(...image.childNodes);image.remove()}el.querySelector(':scope > .silhouette-definitions')?.remove();el.querySelector(':scope > .layer-outline')?.remove();el.style.overflow='';el.style.filter='';const text=el.querySelector('.text-content');if(text){text.style.webkitTextStroke='';text.style.paintOrder=''}
    if(l.shadow?.enabled){const s=l.shadow;el.style.filter='drop-shadow('+s.x*scale+'px '+s.y*scale+'px '+s.blur*scale/2+'px '+s.color+Math.round(s.opacity*255).toString(16).padStart(2,'0')+')'}
    if(text)Pro.decorateText(text,l,scale);
    const ow=Pro.outlineWidth(l)*scale;if(ow&&!l.vector){const color=Pro.outlineColor(l);if(Pro.silhouetteImage(l))Pro.wrapImageOutline(el,l,scale);else if(l.type==='text')Object.assign(el.querySelector('.text-content').style,{webkitTextStroke:(ow*2)+'px '+color,paintOrder:'stroke fill'});else{const border=document.createElement('div');border.className='layer-outline';Object.assign(border.style,{position:'absolute',inset:'0',pointerEvents:'none',boxSizing:'border-box',border:ow+'px solid '+color,borderRadius:l.type==='circle'?'50%':(l.radius||0)*scale+'px'});el.append(border)}}
  }

    function render(surface,layers,scale,selectedIds=new Set(),invalidEffects=new Set()){
      fonts(layers);
      const visible=new Set(layers.filter(l=>l.visible).map(l=>l.id));
      for(const [id,entry] of nodes)if(!visible.has(id)||entry.node.parentElement!==surface){dispose(entry.node);nodes.delete(id)}
      let cursor=surface.firstChild;
      layers.forEach((layer,index)=>{
        if(!layer.visible)return;const visual=state(layer,scale);let entry=nodes.get(layer.id);
        if(!entry||!same(entry.visual,visual)){
          const node=createLayer(layer,scale);created++;
          if(entry){const old=entry.node;old.replaceWith(node);dispose(old);if(cursor===old)cursor=node}
          entry={node,visual};nodes.set(layer.id,entry);
        }else{reused++;restoreMedia(entry.node,layer);if(invalidEffects.has(layer.id))paintEffects(entry.node,layer,scale)}
        const node=entry.node;
        node.classList.toggle('selected',selectedIds.has(layer.id));node.classList.toggle('locked',!!layer.locked);
        Object.assign(node.style,{left:layer.x*scale+'px',top:layer.y*scale+'px',width:layer.w*scale+'px',height:layer.h*scale+'px',opacity:layer.opacity,zIndex:index+1,transform:`rotate(${layer.rotation||0}deg)`});
        if(node!==cursor)surface.insertBefore(node,cursor);cursor=node.nextSibling;
      });
    }
    function invalidate(id){const entry=nodes.get(id);if(entry)entry.visual={invalid:Symbol()}}
    function clear(){for(const entry of nodes.values())dispose(entry.node);nodes.clear();fontSignature=null}
    return {render,paintEffects,invalidate,clear,stats:()=>({created,reused,entries:nodes.size})};
  }
  return {create};
});
