(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.UnesCanvas=api})(typeof globalThis!=='undefined'?globalThis:this,()=>{
  'use strict';
  // Render to a Blob without selecting pages, mutating layers, saving or downloading.
  function create({env,Core,Pro,media}){
    const document=env.document;
    function pageBackgroundLayer(page){return page.layers.find(l=>l.visible&&l.type==='rect'&&l.x<=0&&l.y<=0&&l.x+l.w>=page.width&&l.y+l.h>=page.height&&(l.isBackground||/^fondo\b/i.test(l.name)))}
    const loadMedia=layer=>media.load(layer),loadOutlinedMedia=layer=>media.outlined(layer,Pro);
    async function render(exportDoc,{format='png',transparent=false,keepBackgroundLayers=false,maxDimension=null}={}){
    const ratio=Number.isFinite(maxDimension)?Math.min(1,Math.max(32,Math.min(1024,maxDimension))/Math.max(exportDoc.width,exportDoc.height)):1;
    const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(exportDoc.width*ratio));canvas.height=Math.max(1,Math.round(exportDoc.height*ratio));let ctx=canvas.getContext('2d');const output=ctx;if(ratio!==1)ctx.scale(ratio,ratio);
    if(!transparent||format!=='png'){ctx.fillStyle=exportDoc.background;ctx.fillRect(0,0,exportDoc.width,exportDoc.height)}
    await env.UnesFonts?.ensure(exportDoc.layers);
    await document.fonts.ready;
    const backgroundLayer=transparent&&format==='png'&&!keepBackgroundLayers?pageBackgroundLayer(exportDoc):null;
    for(const l of exportDoc.layers){
      if(!l.visible||l===backgroundLayer)continue;let shadowCanvas=null;if(l.shadow?.enabled){shadowCanvas=document.createElement('canvas');shadowCanvas.width=canvas.width;shadowCanvas.height=canvas.height;ctx=shadowCanvas.getContext('2d');if(ratio!==1)ctx.scale(ratio,ratio)}ctx.save();ctx.globalAlpha=shadowCanvas?1:l.opacity;
      ctx.translate(l.x+l.w/2,l.y+l.h/2);ctx.rotate((l.rotation||0)*Math.PI/180);ctx.translate(-l.w/2,-l.h/2);
      if(l.vector){ctx.save();ctx.scale(l.w/l.vector.width,l.h/l.vector.height);const path=new env.Path2D(l.vector.d);ctx.fillStyle=l.gradient?Pro.canvasGradient(ctx,{...l,w:l.vector.width,h:l.vector.height}):l.color;ctx.fill(path);if(l.outline?.enabled){ctx.strokeStyle=Pro.outlineColor(l);ctx.lineWidth=Pro.outlineWidth(l)*Math.min(l.vector.width/l.w,l.vector.height/l.h);ctx.stroke(path);}ctx.restore();
      }else if(l.type==='rect'||l.type==='circle'){
        ctx.beginPath();if(l.type==='circle')ctx.ellipse(l.w/2,l.h/2,l.w/2,l.h/2,0,0,Math.PI*2);else if(l.radius)ctx.roundRect(0,0,l.w,l.h,Math.min(l.radius,l.w/2,l.h/2));else ctx.rect(0,0,l.w,l.h);ctx.clip();
        ctx.fillStyle=l.gradient?Pro.canvasGradient(ctx,l):l.color;ctx.fillRect(0,0,l.w,l.h);
      }else if(l.type==='text'){
        ctx.beginPath();ctx.rect(0,0,l.w,l.h);ctx.clip();ctx.fillStyle=l.color;ctx.font=`${l.italic?'italic ':''}${l.weight||700} ${l.fontSize||50}px ${Core.fontFamily(l.fontFamily)}`;ctx.letterSpacing=(l.letterSpacing||0)+'px';ctx.textBaseline='top';ctx.textAlign=l.textAlign||'left';const x=ctx.textAlign==='center'?l.w/2:ctx.textAlign==='right'?l.w:0;
        if(l.text3d?.enabled){ctx.translate(l.w/2,l.h/2);ctx.transform(1,0,Math.tan(l.text3d.skew*Math.PI/180),1,0,0);ctx.translate(-l.w/2,-l.h/2)}
        if(l.textRuns?.length&&!Pro.curved(l)){
          const glyphs=[];let x=0,y=0;const lineHeight=l.fontSize*(l.lineHeight||1.14);
          for(const r of Core.textFragments(l)){const font=`${(r.italic??l.italic)?'italic ':''}${r.weight||l.weight||700} ${l.fontSize}px ${Core.fontFamily(l.fontFamily)}`;ctx.font=font;for(const char of r.text){if(char==='\n'){x=0;y+=lineHeight;continue;}const width=ctx.measureText(char).width;if(x+width>l.w&&x>0){x=0;y+=lineHeight;}glyphs.push({char,x,y,width,font,color:r.color||l.color,underline:r.underline??l.underline});x+=width;}}
          for(const row of [...new Set(glyphs.map(g=>g.y))]){const line=glyphs.filter(g=>g.y===row),end=line.at(-1),width=end?end.x+end.width:0;for(const g of line){const dx=l.textAlign==='center'?(l.w-width)/2:l.textAlign==='right'?l.w-width:0;ctx.font=g.font;ctx.textAlign='left';ctx.fillStyle=g.color;ctx.fillText(g.char,g.x+dx,g.y);if(g.underline)ctx.fillRect(g.x+dx,g.y+l.fontSize*1.02,g.width,Math.max(1,l.fontSize/18));}}
        }else if(Pro.curved(l)){
          ctx.letterSpacing='0px';const layout=Pro.curveLayout(l,c=>ctx.measureText(c).width);ctx.font=`${l.italic?'italic ':''}${l.weight||700} ${layout.size}px ${Core.fontFamily(l.fontFamily)}`;ctx.letterSpacing='0px';ctx.textBaseline='alphabetic';ctx.textAlign='center';
          function glyphs(dx=0,dy=0,stroke=false){for(const p of layout.glyphs){ctx.save();ctx.translate(p.x+dx,p.y+dy);ctx.rotate(p.rotation*Math.PI/180);if(stroke)ctx.strokeText(p.char,0,0);else ctx.fillText(p.char,0,0);if(l.underline&&!stroke)ctx.fillRect(-p.width/2,layout.size*.1,p.width,Math.max(1,layout.size/18));ctx.restore()}}
          for(const step of Pro.textSteps(l)){ctx.fillStyle=step.color;glyphs(step.x,step.y)}
          ctx.fillStyle=l.gradient?Pro.canvasGradient(ctx,l):l.color;
          if(Pro.outlineWidth(l)){ctx.lineWidth=Pro.outlineWidth(l)*2;ctx.lineJoin='round';ctx.strokeStyle=Pro.outlineColor(l);glyphs(0,0,true)}glyphs();
        }else{
        const textLines=Core.textLines(l.text,l.w,t=>ctx.measureText(t).width);
        for(const step of Pro.textSteps(l)){ctx.fillStyle=step.color;textLines.forEach((line,index)=>ctx.fillText(line,x+step.x,index*l.fontSize*(l.lineHeight||1.14)+step.y))}
        ctx.fillStyle=l.gradient?Pro.canvasGradient(ctx,l):l.color;
        textLines.forEach((line,index)=>{const y=index*(l.fontSize||50)*(l.lineHeight||1.14);if(l.outline?.enabled&&l.outline.width){ctx.lineWidth=Pro.outlineWidth(l)*2;ctx.lineJoin='round';ctx.strokeStyle=Pro.outlineColor(l);ctx.strokeText(line,x,y)}ctx.fillText(line,x,y);if(l.underline){const width=ctx.measureText(line).width,left=x-(ctx.textAlign==='center'?width/2:ctx.textAlign==='right'?width:0);ctx.fillRect(left,y+l.fontSize*1.02,width,Math.max(1,l.fontSize/18))}});
        }
      }else{
        try{if(l.mask&&!Pro.silhouetteImage(l))Pro.clipMask(ctx,l);if(l.type==='image')ctx.filter=Pro.imageFilter(l);if(Pro.silhouetteImage(l)){const image=await loadOutlinedMedia(l),p=Pro.outlineWidth(l)+1;ctx.filter='none';ctx.drawImage(image,-p,-p,l.w+2*p,l.h+2*p)}else{const media=await loadMedia(l);const bounds=Core.mediaRect(media.naturalWidth||media.videoWidth,media.naturalHeight||media.videoHeight,l.w,l.h,l.fit||'cover',l.crop);ctx.drawImage(media,bounds.sx,bounds.sy,bounds.sw,bounds.sh,bounds.dx,bounds.dy,bounds.dw,bounds.dh)}}catch{ctx.restore();throw new Error('No se pudo incluir el recurso: '+l.name)}
      }
      if(!l.vector)Pro.drawOutline(ctx,l);ctx.restore();if(shadowCanvas){ctx=output;ctx.save();ctx.globalAlpha=l.opacity;const s=l.shadow;ctx.shadowColor=s.color+Math.round(s.opacity*255).toString(16).padStart(2,'0');ctx.shadowBlur=s.blur*ratio;const angle=(l.rotation||0)*Math.PI/180;ctx.shadowOffsetX=(s.x*Math.cos(angle)-s.y*Math.sin(angle))*ratio;ctx.shadowOffsetY=(s.x*Math.sin(angle)+s.y*Math.cos(angle))*ratio;if(ratio===1)ctx.drawImage(shadowCanvas,0,0);else ctx.drawImage(shadowCanvas,0,0,exportDoc.width,exportDoc.height);ctx.restore()}
    }
    let blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/'+(format==='pdf'?'jpeg':format),.95));if(!blob)throw new Error('No se pudo exportar el diseño.');
      return blob;
    }
    async function renderProject(source,{format='png',transparent=false,onProgress=()=>{}}={}){
      const pages=Core.projectPages(source),frames=[];
      for(const [i,page] of pages.entries()){
        onProgress(i+1,pages.length);
        const blob=await render(page,{format:format==='pdf'?'jpeg':format,transparent});
        frames.push({bytes:new Uint8Array(await blob.arrayBuffer()),width:page.width,height:page.height,name:String(i+1).padStart(2,'0')+'_'+page.name.replace(/[^a-zA-Z0-9_-]+/g,'_')+(format==='jpeg'?'.jpg':'.png')});
      }
      return format==='pdf'?env.UnesPdf.jpegPages(frames):env.UnesArchive.zip(frames);
    }
    return {render,renderProject};
  }
  return {create};
});
