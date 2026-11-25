(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.UnesCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const color = v => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
  const fonts = ['Inter','Arial','Verdana','Trebuchet MS','Georgia','Times New Roman','Courier New','DM Sans','Tahoma','Segoe UI','Arial Black','Impact','Palatino Linotype','Book Antiqua','Lucida Console','Comic Sans MS'];
  const customFont = name => typeof name==='string' && /^UnesFont_[a-f0-9]{64}$/.test(name);
  const validFontSource = src => typeof src==='string' && src.length<=7*1024*1024 && /^data:font\/(ttf|otf|woff|woff2);base64,[A-Za-z0-9+/=]+$/.test(src);
  const fontFamily = name => (fonts.includes(name)||customFont(name)) ? name : 'Inter';
  const numeric = new Set(['x','y','w','h','fontSize','opacity','radius','weight','rotation']);
  function property(key, raw) {
    if (!numeric.has(key)) {
      const value = String(raw);
      if (key === 'fontFamily' && !fonts.includes(value)&&!customFont(value)) throw new Error('Fuente no válida.');
      if (key === 'color' && !color(value)) throw new Error('El color no es válido.');
      return value.slice(0,key==='text'?10000:200);
    }
    let value = Number(raw);
    if (!Number.isFinite(value)) throw new Error('Escribe un número válido.');
    if (key === 'w' || key === 'h') value = Math.max(10, Math.min(8192, value));
    if (key === 'fontSize') value = Math.max(8, Math.min(600, value));
    if (key === 'weight') value = Math.max(400, Math.min(900, value));
    if (key === 'radius') value = Math.max(0, Math.min(4096, value));
    if (key === 'opacity') value = Math.max(0, Math.min(1, value));
    if (key === 'rotation') value = ((value % 360) + 360) % 360;
    return value;
  }
  function validSource(src) {
    return typeof src === 'string' && src.length <= 24 * 1024 * 1024 &&
      (/^data:(image\/(png|jpeg|webp)|video\/mp4);base64,[a-z0-9+/=\s]+$/i.test(src) || /^\/(?!\/)[^\s]*$/.test(src));
  }
  function validProject(d) {
    if (!d || d.version !== 1 || typeof d.name !== 'string' || d.name.length > 150 ||
      !Number.isInteger(d.width) || !Number.isInteger(d.height) || d.width < 100 || d.height < 100 ||
      d.width > 8192 || d.height > 8192 || d.width * d.height > 32000000 || !color(d.background) ||
      !Array.isArray(d.layers) || d.layers.length > 500 || !Array.isArray(d.flow) || d.flow.length > 100) return false;
    if(d.pages!==undefined){
      if(!Array.isArray(d.pages)||d.pages.length>29||typeof d.pageId!=='string'||!d.pageId||d.pageId.length>100||typeof d.pageName!=='string'||d.pageName.length>100||!Array.isArray(d.pageOrder))return false;
      const pageIds=new Set([d.pageId]);
      for(const p of d.pages){if(!p||typeof p.id!=='string'||!p.id||p.id.length>100||pageIds.has(p.id)||p.pages!==undefined||!validProject({...p,version:1}))return false;pageIds.add(p.id)}
      if(d.pageOrder.length!==pageIds.size||new Set(d.pageOrder).size!==pageIds.size||d.pageOrder.some(id=>!pageIds.has(id)))return false;
    }
    if(d.schemaVersion!==undefined&&d.schemaVersion!==1)return false;
    if(d.pageMotion!==undefined&&(!d.pageMotion||!['none','fade','slide','zoom'].includes(d.pageMotion.transition)||!Number.isFinite(d.pageMotion.duration)||d.pageMotion.duration<.1||d.pageMotion.duration>3||!Number.isFinite(d.pageMotion.hold)||d.pageMotion.hold<1||d.pageMotion.hold>60))return false;
    const ids = new Set();
    for (const l of d.layers) {
      if (!l || !['text','rect','circle','image','video'].includes(l.type) || typeof l.id !== 'string' || ids.has(l.id) ||
        typeof l.name !== 'string' || l.name.length > 200 || !['x','y','w','h'].every(k=>Number.isFinite(l[k])) ||
        l.w < 1 || l.h < 1 || l.w > 8192 || l.h > 8192 || Math.abs(l.x) > 32768 || Math.abs(l.y) > 32768 ||
        !Number.isFinite(l.opacity) || l.opacity < 0 || l.opacity > 1 || typeof l.visible !== 'boolean' || typeof l.locked !== 'boolean') return false;
      if(l.animation!==undefined&&(!l.animation||!['fade','rise','slide','zoom','parallax'].includes(l.animation.preset)||!Number.isFinite(l.animation.duration)||l.animation.duration<.1||l.animation.duration>5||!Number.isFinite(l.animation.delay)||l.animation.delay<0||l.animation.delay>10||(l.animation.depth!==undefined&&(!Number.isFinite(l.animation.depth)||l.animation.depth<.05||l.animation.depth>1))))return false;
      if(l.mask!==undefined&&(l.type!=='image'||l.qr||!l.mask||!['circle','rounded','diamond','hexagon'].includes(l.mask.shape)||!Number.isFinite(l.mask.roundness)||l.mask.roundness<0||l.mask.roundness>50))return false;
      if(l.outline!==undefined&&(!l.outline||typeof l.outline.enabled!=='boolean'||!color(l.outline.color)||!Number.isFinite(l.outline.width)||l.outline.width<0||l.outline.width>50||!Number.isFinite(l.outline.opacity)||l.outline.opacity<0||l.outline.opacity>1))return false;
      if(l.shadow!==undefined&&(!l.shadow||typeof l.shadow.enabled!=='boolean'||!color(l.shadow.color)||!['x','y','blur','opacity'].every(k=>Number.isFinite(l.shadow[k]))||Math.abs(l.shadow.x)>200||Math.abs(l.shadow.y)>200||l.shadow.blur<0||l.shadow.blur>100||l.shadow.opacity<0||l.shadow.opacity>1))return false;
      if (l.fontFamily !== undefined && !fonts.includes(l.fontFamily)&&!customFont(l.fontFamily)) return false;
      if(customFont(l.fontFamily)&&!validFontSource(l.fontSource))return false;
      if(l.groupId!==undefined&&(typeof l.groupId!=='string'||l.groupId.length>100))return false;
      if (l.positionLocked !== undefined && typeof l.positionLocked !== 'boolean') return false;
      if (l.rotation !== undefined && (!Number.isFinite(l.rotation) || Math.abs(l.rotation) > 3600)) return false;
      if (l.radius !== undefined && (!Number.isFinite(l.radius) || l.radius < 0)) return false;
      if (['text','rect','circle'].includes(l.type) && !color(l.color)) return false;
      if (l.gradient !== undefined && !color(l.gradient)) return false;
      if(l.gradientOptions!==undefined&&(!l.gradientOptions||!['angle','startOpacity','endOpacity'].every(k=>Number.isFinite(l.gradientOptions[k]))||Math.abs(l.gradientOptions.angle)>360||[l.gradientOptions.startOpacity,l.gradientOptions.endOpacity].some(v=>v<0||v>1)))return false;
      if(l.gradientOptions){const g=l.gradientOptions;if(g.kind!==undefined&&!['linear','radial'].includes(g.kind)||['cx','cy'].some(k=>g[k]!==undefined&&(!Number.isFinite(g[k])||g[k]<0||g[k]>1)))return false;if(g.stops!==undefined&&(!Array.isArray(g.stops)||g.stops.length<2||g.stops.length>5||g.stops[0]?.offset!==0||g.stops.at(-1)?.offset!==1||g.stops.some((s,i)=>!s||!color(s.color)||!Number.isFinite(s.opacity)||s.opacity<0||s.opacity>1||!Number.isFinite(s.offset)||s.offset<0||s.offset>1||i>0&&s.offset<=g.stops[i-1].offset)))return false;}
      if(l.textCurve!==undefined&&(l.type!=='text'||!l.textCurve||!['arc','circle'].includes(l.textCurve.mode)||!Number.isFinite(l.textCurve.amount)||Math.abs(l.textCurve.amount)>100))return false;
      if(l.text3d!==undefined&&(l.type!=='text'||!l.text3d||typeof l.text3d.enabled!=='boolean'||!color(l.text3d.color)||!Number.isFinite(l.text3d.depth)||l.text3d.depth<0||l.text3d.depth>40||!Number.isFinite(l.text3d.angle)||Math.abs(l.text3d.angle)>180||!Number.isFinite(l.text3d.skew)||Math.abs(l.text3d.skew)>30))return false;
      if(l.adjustments!==undefined&&(l.type!=='image'||!l.adjustments||!['brightness','contrast','saturation'].every(k=>Number.isFinite(l.adjustments[k])&&l.adjustments[k]>=0&&l.adjustments[k]<=200)))return false;
      if(l.originalSrc!==undefined&&(l.type!=='image'||!validSource(l.originalSrc)||!/^data:image\/(png|jpeg|webp);base64,/i.test(l.originalSrc)))return false;
      if(l.crop!==undefined&&(l.type!=='image'||!l.crop||!['x','y','zoom','sourceWidth','sourceHeight'].every(k=>Number.isFinite(l.crop[k]))||l.crop.x<0||l.crop.x>1||l.crop.y<0||l.crop.y>1||l.crop.zoom<1||l.crop.zoom>5||l.crop.sourceWidth<1||l.crop.sourceHeight<1||l.crop.sourceWidth>50000||l.crop.sourceHeight>50000))return false;
      if(l.textRuns!==undefined){if(l.type!=='text'||!Array.isArray(l.textRuns)||l.textRuns.length>200)return false;let end=0;for(const r of l.textRuns){if(!r||!Number.isInteger(r.start)||!Number.isInteger(r.end)||r.start<end||r.end<=r.start||r.end>10000||r.color!==undefined&&!color(r.color)||r.weight!==undefined&&(!Number.isInteger(r.weight)||r.weight<400||r.weight>900)||['italic','underline'].some(k=>r[k]!==undefined&&typeof r[k]!=='boolean'))return false;end=r.end;}}
      if(l.vector!==undefined&&(l.type!=='rect'||!l.vector||typeof l.vector.d!=='string'||l.vector.d.length>50000||!/^\s*[Mm]/.test(l.vector.d)||!/^[MmLlHhVvCcSsQqTtAaZz0-9eE.,+\s-]+$/.test(l.vector.d)||!['width','height'].every(k=>Number.isFinite(l.vector[k])&&l.vector[k]>0&&l.vector[k]<=8192)))return false;
      if(l.componentRef!==undefined&&(!l.componentRef||typeof l.componentRef.id!=='string'||! /^[a-f0-9-]{36}$/i.test(l.componentRef.id)||!Number.isSafeInteger(l.componentRef.revision)||l.componentRef.revision<1))return false;
      if(l.lineHeight!==undefined&&(!Number.isFinite(l.lineHeight)||l.lineHeight<.7||l.lineHeight>3))return false;
      if(l.letterSpacing!==undefined&&(!Number.isFinite(l.letterSpacing)||l.letterSpacing<0||l.letterSpacing>50))return false;
      if(['italic','underline'].some(k=>l[k]!==undefined&&typeof l[k]!=='boolean'))return false;
      if(l.qr!==undefined&&(l.type!=='image'||!l.qr||!['url','whatsapp','email','text'].includes(l.qr.kind)||typeof l.qr.value!=='string'||l.qr.value.length>1500||typeof l.qr.message!=='string'||l.qr.message.length>500||!color(l.qr.dark)||!color(l.qr.light)))return false;
      if (l.type === 'text' && (typeof l.text !== 'string' || l.text.length > 10000 || !Number.isFinite(l.fontSize) ||
        l.fontSize < 1 || l.fontSize > 600 || !Number.isFinite(l.weight))) return false;
      if (l.textAlign !== undefined && !['left','center','right'].includes(l.textAlign)) return false;
      if (l.fit !== undefined && !['cover','contain'].includes(l.fit)) return false;
      if (['image','video'].includes(l.type) && !validSource(l.src)) return false;
      ids.add(l.id);
    }
    const blockIds = new Set();
    return d.flow.every(b=>b && typeof b.id === 'string' && !blockIds.has(b.id) &&
      ['prompt','image','edit','video','compose'].includes(b.type) && typeof b.prompt === 'string' && b.prompt.length <= 8000 &&
      (b.provider === undefined || ['aihorde','server','google','openai','higgsfield'].includes(b.provider)) &&
      (b.model === undefined || typeof b.model === 'string' && b.model.length < 200) &&
      (b.sourceId === undefined || b.sourceId === '' || ids.has(b.sourceId)) && (blockIds.add(b.id), true));
  }
  function projectPages(d){const active={version:1,id:d.pageId||'page-1',name:d.pageName||'Página 1',width:d.width,height:d.height,background:d.background,layers:d.layers,flow:d.flow,...(d.pageMotion?{pageMotion:d.pageMotion}:{})};const pages=[active,...(d.pages||[])];return d.pageOrder?d.pageOrder.map(id=>pages.find(p=>p.id===id)):pages}
  function mediaRect(sw, sh, dw, dh, fit = 'cover', crop) {
    if (![sw,sh,dw,dh].every(v=>Number.isFinite(v) && v > 0)) throw new Error('Dimensiones inválidas.');
    if (crop) {
      const ratio=Math.max(dw/sw,dh/sh)*crop.zoom,w=dw/ratio,h=dh/ratio;
      return {sx:(sw-w)*crop.x,sy:(sh-h)*crop.y,sw:w,sh:h,dx:0,dy:0,dw,dh};
    }
    if (fit === 'contain') {
      const ratio = Math.min(dw / sw, dh / sh), w = sw * ratio, h = sh * ratio;
      return {sx:0,sy:0,sw,sh,dx:(dw-w)/2,dy:(dh-h)/2,dw:w,dh:h};
    }
    const ratio = Math.max(dw / sw, dh / sh), w = dw / ratio, h = dh / ratio;
    return {sx:(sw-w)/2,sy:(sh-h)/2,sw:w,sh:h,dx:0,dy:0,dw,dh};
  }
  function align(l, width, height, action) {
    const result = {x:l.x,y:l.y};
    if (action === 'left') result.x = 0;
    if (action === 'center') result.x = (width-l.w)/2;
    if (action === 'right') result.x = width-l.w;
    if (action === 'top') result.y = 0;
    if (action === 'middle') result.y = (height-l.h)/2;
    if (action === 'bottom') result.y = height-l.h;
    return result;
  }
  function textLines(text, width, measure) {
    const lines = [];
    for (const paragraph of String(text).split('\n')) {
      let line = '';
      for (const word of paragraph.split(' ')) {
        const candidate = line ? line+' '+word : word;
        if (measure(candidate) > width && line) { lines.push(line); line = word; }
        else line = candidate;
      }
      lines.push(line);
    }
    return lines;
  }
  function selectionBounds(layers){
    const x=Math.min(...layers.map(l=>l.x)),y=Math.min(...layers.map(l=>l.y));
    return {x,y,w:Math.max(...layers.map(l=>l.x+l.w))-x,h:Math.max(...layers.map(l=>l.y+l.h))-y};
  }
  function resizeSelection(layers,sx,sy,proportional=true){
    if(layers.some(l=>l.qr)){if(sx===1)sx=sy;proportional=true;}
    if(!layers.length||layers.some(l=>l.locked||l.positionLocked)||![sx,sy].every(Number.isFinite))return layers.map(l=>({...l}));
    const bounds=selectionBounds(layers);
    let minX=Math.max(...layers.map(l=>10/l.w)),minY=Math.max(...layers.map(l=>10/l.h));
    let maxX=Math.min(8192/bounds.w,...layers.map(l=>8192/l.w)),maxY=Math.min(8192/bounds.h,...layers.map(l=>8192/l.h));
    if(proportional){
      const texts=layers.filter(l=>l.type==='text');
      const lo=Math.max(minX,minY,...texts.map(l=>8/l.fontSize)),hi=Math.min(maxX,maxY,...texts.map(l=>600/l.fontSize));
      sx=sy=Math.max(lo,Math.min(hi,sx));
    }else{sx=Math.max(minX,Math.min(maxX,sx));sy=Math.max(minY,Math.min(maxY,sy));}
    return layers.map(l=>({...l,x:bounds.x+(l.x-bounds.x)*sx,y:bounds.y+(l.y-bounds.y)*sy,w:l.w*sx,h:l.h*sy,
      ...(proportional&&l.type==='text'?{fontSize:l.fontSize*sx,...(l.letterSpacing!==undefined?{letterSpacing:Math.min(50,l.letterSpacing*sx)}:{})}:{}),...(l.radius!==undefined?{radius:l.radius*Math.min(sx,sy)}:{})}));
  }
  function visualBounds(layers){
    return selectionBounds(layers.map(l=>{const a=(l.rotation||0)*Math.PI/180,w=Math.abs(l.w*Math.cos(a))+Math.abs(l.h*Math.sin(a)),h=Math.abs(l.w*Math.sin(a))+Math.abs(l.h*Math.cos(a));return {x:l.x+l.w/2-w/2,y:l.y+l.h/2-h/2,w,h}}));
  }
  function rotateSelection(layers,degrees,pivot){
    if(!layers.length||!Number.isFinite(degrees)||layers.some(l=>l.locked||l.positionLocked))return layers.map(l=>({...l}));
    const b=selectionBounds(layers),cx=pivot?.x??b.x+b.w/2,cy=pivot?.y??b.y+b.h/2,a=degrees*Math.PI/180;
    return layers.map(l=>{const x=l.x+l.w/2-cx,y=l.y+l.h/2-cy;return {...l,x:cx+x*Math.cos(a)-y*Math.sin(a)-l.w/2,y:cy+x*Math.sin(a)+y*Math.cos(a)-l.h/2,rotation:((l.rotation||0)+degrees+3600)%360}});
  }
  function selectionUnits(layers){
    const groups=new Map();for(const l of layers){const key=l.groupId?'group:'+l.groupId:'layer:'+l.id;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(l)}
    return [...groups.values()].map(items=>({items,b:visualBounds(items)}));
  }
  function arrangeSelection(layers,action,width,height,reference='selection'){
    if(!layers.length||layers.some(l=>l.locked||l.positionLocked))return layers.map(l=>({...l}));
    const result=layers.map(l=>({...l})),units=selectionUnits(result),area=reference==='canvas'||units.length===1?{x:0,y:0,w:width,h:height}:visualBounds(result);
    const move=(u,dx,dy)=>u.items.forEach(l=>{l.x+=dx;l.y+=dy});
    if(action==='horizontal'||action==='vertical'){
      if(units.length<3)return result;
      const axis=action==='horizontal'?'x':'y',size=axis==='x'?'w':'h';units.sort((a,b)=>a.b[axis]-b.b[axis]);
      const first=units[0].b[axis],last=units.at(-1).b[axis]+units.at(-1).b[size];
      const gap=(last-first-units.reduce((sum,u)=>sum+u.b[size],0))/(units.length-1);let cursor=first;
      for(const u of units){const delta=cursor-u.b[axis];move(u,axis==='x'?delta:0,axis==='y'?delta:0);cursor+=u.b[size]+gap}
    }else for(const u of units){const b=u.b;let dx=0,dy=0;
      if(action==='left')dx=area.x-b.x;if(action==='center')dx=area.x+area.w/2-b.x-b.w/2;if(action==='right')dx=area.x+area.w-b.x-b.w;
      if(action==='top')dy=area.y-b.y;if(action==='middle')dy=area.y+area.h/2-b.y-b.h/2;if(action==='bottom')dy=area.y+area.h-b.y-b.h;
      move(u,dx,dy);
    }return result;
  }
  function smartMove(moving,others,dx,dy,width,height,tolerance=7){
    const original=visualBounds(moving),b={...original,x:original.x+dx,y:original.y+dy};
    const ids=new Set(moving.map(l=>l.id));
    const refs=selectionUnits(others.filter(l=>!ids.has(l.id)&&l.visible&&!(l.x<=0&&l.y<=0&&l.w>=width&&l.h>=height))).map(u=>u.b);
    const canvas={x:0,y:0,w:width,h:height},guides=[];
    for(const axis of ['x','y']){
      const size=axis==='x'?'w':'h',cross=axis==='x'?'y':'x',crossSize=axis==='x'?'h':'w';let best=null;
      for(const ref of [canvas,...refs])for(const target of [ref[axis],ref[axis]+ref[size]/2,ref[axis]+ref[size]])for(const anchor of [b[axis],b[axis]+b[size]/2,b[axis]+b[size]]){
        const delta=target-anchor;if(Math.abs(delta)<=tolerance&&(!best||Math.abs(delta)<Math.abs(best.delta)))best={delta,target,ref};
      }
      if(best){b[axis]+=best.delta;if(axis==='x')dx+=best.delta;else dy+=best.delta;guides.push({axis,at:best.target,from:Math.min(b[cross],best.ref[cross]),to:Math.max(b[cross]+b[crossSize],best.ref[cross]+best.ref[crossSize])})}
    }
    const distances=[];
    const overlap=(a,b,key,size)=>a[key]<b[key]+b[size]&&a[key]+a[size]>b[key];
    for(const axis of ['x','y']){
      const size=axis==='x'?'w':'h',cross=axis==='x'?'y':'x',crossSize=axis==='x'?'h':'w';
      let before=0,after=axis==='x'?width:height;
      for(const ref of refs){if(!overlap(b,ref,cross,crossSize))continue;if(ref[axis]+ref[size]<=b[axis])before=Math.max(before,ref[axis]+ref[size]);if(ref[axis]>=b[axis]+b[size])after=Math.min(after,ref[axis]);}
      const at=b[cross]+b[crossSize]/2;
      if(b[axis]>before)distances.push({axis,from:before,to:b[axis],at,value:b[axis]-before});
      if(after>b[axis]+b[size])distances.push({axis,from:b[axis]+b[size],to:after,at,value:after-b[axis]-b[size]});
    }
    return {dx,dy,guides,distances};
  }
  function textFragments(layer){const text=layer.text||'',parts=[];let at=0;for(const r of layer.textRuns||[]){const start=Math.min(text.length,r.start),end=Math.min(text.length,r.end);if(start>at)parts.push({text:text.slice(at,start)});if(end>start)parts.push({...r,text:text.slice(start,end)});at=end;}if(at<text.length)parts.push({text:text.slice(at)});return parts.length?parts:[{text}];}
  return {textFragments,projectPages,smartMove,visualBounds,rotateSelection,selectionUnits,arrangeSelection,selectionBounds,resizeSelection,validFontSource,customFont,fonts,fontFamily,property,validProject,validSource,mediaRect,align,textLines};
});
