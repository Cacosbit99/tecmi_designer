(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./core.js'), require('./pro-core.js'));
  else root.UnesProjectSvg = factory(root.UnesCore, root.UnesPro);
})(globalThis, function (Core, Pro) {
  'use strict';
  const {textLines, fontFamily, validFontSource, customFont, mediaRect, textFragments} = Core;
  const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
  function preview(document,assetData) {
    const styles=[...new Map(document.layers.filter(l=>customFont(l.fontFamily)&&validFontSource(l.fontSource)).map(l=>[l.fontFamily,l])).values()].map(l=>`@font-face{font-family:${l.fontFamily};src:url('${l.fontSource}');}`).join('');
    const layers=document.layers.filter(l=>l.visible).map((l,index)=>{
      const transform=`translate(${l.x} ${l.y}) rotate(${l.rotation||0} ${l.w/2} ${l.h/2})`;
      let content='';
      if(l.vector){const v=l.vector;let fill=escape(l.color);if(l.gradient){content='<defs>'+Pro.gradientSvg({...l,w:v.width,h:v.height},'v'+index)+'</defs>';fill='url(#v'+index+')';}const stroke=l.outline?.enabled?' stroke="'+escape(l.outline.color)+'" stroke-opacity="'+l.outline.opacity+'" stroke-width="'+Pro.outlineWidth(l)+'" vector-effect="non-scaling-stroke"':'';content+='<svg width="'+l.w+'" height="'+l.h+'" viewBox="0 0 '+v.width+' '+v.height+'" preserveAspectRatio="none"><path d="'+escape(v.d)+'" fill="'+fill+'"'+stroke+'/></svg>';
      }else if(l.type==='rect'||l.type==='circle'){
        let fill=escape(l.color);
        if(l.gradient){content+=`<defs>${Pro.gradientSvg(l,'g'+index)}</defs>`;fill=`url(#g${index})`;}
        content+=l.type==='circle'?`<ellipse cx="${l.w/2}" cy="${l.h/2}" rx="${l.w/2}" ry="${l.h/2}" fill="${fill}"/>`:`<rect width="${l.w}" height="${l.h}" rx="${l.radius||0}" fill="${fill}"/>`;
      }else if(l.type==='text'){
        const align=l.textAlign||'left',x=align==='center'?l.w/2:align==='right'?l.w:0,anchor=align==='center'?'middle':align==='right'?'end':'start';
        const lines=textLines(l.text,l.w,text=>text.length*(l.fontSize*.54+(l.letterSpacing||0)));
        const textStroke=l.outline?.enabled?`stroke="${escape(l.outline.color)}" stroke-opacity="${l.outline.opacity}" stroke-width="${Pro.outlineWidth(l)*2}" stroke-linejoin="round" paint-order="stroke fill"`:'';
        content=`<text ${textStroke} x="${x}" fill="${escape(l.color)}" font-family="${escape(fontFamily(l.fontFamily))},Arial,sans-serif" font-size="${l.fontSize}" font-weight="${l.weight}" font-style="${l.italic?'italic':'normal'}" text-decoration="${l.underline?'underline':'none'}" letter-spacing="${l.letterSpacing||0}" text-anchor="${anchor}">${lines.map((line,i)=>`<tspan x="${x}" y="${l.fontSize+i*l.fontSize*(l.lineHeight||1.14)}">${escape(line)}</tspan>`).join('')}</text>`;
        if(l.textRuns?.length){let cursor=0;content=lines.map((line,i)=>{const at=Math.max(cursor,l.text.indexOf(line,cursor));cursor=at+line.length;const layer={...l,text:line,textRuns:l.textRuns.filter(r=>r.end>at&&r.start<cursor).map(r=>({...r,start:Math.max(0,r.start-at),end:Math.min(line.length,r.end-at)}))};return '<text x="'+x+'" y="'+(l.fontSize+i*l.fontSize*(l.lineHeight||1.14))+'" fill="'+escape(l.color)+'" font-family="'+escape(fontFamily(l.fontFamily))+'" font-size="'+l.fontSize+'" font-weight="'+l.weight+'" text-anchor="'+anchor+'">'+textFragments(layer).map(r=>'<tspan'+(r.color?' fill="'+escape(r.color)+'"':'')+(r.weight?' font-weight="'+r.weight+'"':'')+(r.italic?' font-style="italic"':'')+(r.underline?' text-decoration="underline"':'')+'>'+escape(r.text)+'</tspan>').join('')+'</text>';}).join('');}
        const face=content;let defs='',fill=l.color;
        if(l.gradient){defs=`<defs>${Pro.gradientSvg(l,'tg'+index)}</defs>`;fill=`url(#tg${index})`}
        const depth=Pro.textSteps(l).map(p=>`<g transform="translate(${p.x} ${p.y})">${face.replace(textStroke,'').replace(`fill="${escape(l.color)}"`,`fill="${p.color}"`)}</g>`).join('');
        const front=face.replace(`fill="${escape(l.color)}"`,`fill="${fill}"`),skew=l.text3d?.enabled?l.text3d.skew:0;
        content=defs+`<g transform="translate(${l.w/2} ${l.h/2}) skewX(${skew}) translate(${-l.w/2} ${-l.h/2})">${depth}${front}</g>`;
        if(Pro.curved(l))content=Pro.curveMarkup(l,'curved'+index);
      }else if(l.type==='image'){
        const src=l.src.startsWith('data:image/')?l.src:assetData(l.src);
        if(src){if(l.crop){const c=l.crop,b=mediaRect(c.sourceWidth,c.sourceHeight,l.w,l.h,'cover',c),scale=l.w/b.sw;content=`<image href="${escape(src)}" x="${-b.sx*scale}" y="${-b.sy*scale}" width="${c.sourceWidth*scale}" height="${c.sourceHeight*scale}"/>`}else content=`<image href="${escape(src)}" width="${l.w}" height="${l.h}" preserveAspectRatio="xMidYMid ${l.fit==='contain'?'meet':'slice'}"/>`;}
      }else content=`<rect width="${l.w}" height="${l.h}" fill="#12345b"/><text x="${l.w/2}" y="${l.h/2}" fill="white" text-anchor="middle" font-size="40">▶</text>`;
      if(l.type==='image'&&l.adjustments){const a=l.adjustments,b=a.brightness/100,c=a.contrast/100,intercept=.5-.5*c;const transfer=(slope,offset)=>'<feComponentTransfer>'+['R','G','B'].map(channel=>`<feFunc${channel} type="linear" slope="${slope}" intercept="${offset}"/>`).join('')+'</feComponentTransfer>';content=`<defs><filter id="photo${index}" color-interpolation-filters="sRGB">${transfer(b,0)}${transfer(c,intercept)}<feColorMatrix type="saturate" values="${a.saturation/100}"/></filter></defs><g filter="url(#photo${index})">${content}</g>`;}
      if(l.mask)content=`<defs><clipPath id="frame${index}"><path d="${Pro.maskGeometry(l).path}"/></clipPath></defs><g clip-path="url(#frame${index})">${content}</g>`;
      if(Pro.silhouetteImage(l)){const id='outline'+index;content=`<defs>${Pro.silhouetteDefinition(id,l)}</defs><g filter="url(#${id})"><svg width="${l.w}" height="${l.h}" overflow="hidden">${content}</svg></g>`;}
      if(!l.vector&&l.type!=='text'&&!Pro.silhouetteImage(l)&&Pro.outlineWidth(l)){const w=Pro.outlineWidth(l),stroke=`fill="none" stroke="${escape(l.outline.color)}" stroke-width="${w}" stroke-opacity="${l.outline.opacity}"`;content+=l.type==='circle'?`<ellipse cx="${l.w/2}" cy="${l.h/2}" rx="${(l.w-w)/2}" ry="${(l.h-w)/2}" ${stroke}/>`:`<rect x="${w/2}" y="${w/2}" width="${l.w-w}" height="${l.h-w}" rx="${Math.max(0,(l.radius||0)-w/2)}" ${stroke}/>`;}
      let effect='';if(l.shadow?.enabled){const s=l.shadow;effect='<defs><filter id="s'+index+'" x="-100%" y="-100%" width="300%" height="300%"><feDropShadow dx="'+s.x+'" dy="'+s.y+'" stdDeviation="'+s.blur/2+'" flood-color="'+escape(s.color)+'" flood-opacity="'+s.opacity+'"/></filter></defs>';}
      return effect+`<g filter="${l.shadow?.enabled?'url(#s'+index+')':'none'}" transform="${transform}" opacity="${l.opacity}"><svg width="${l.w}" height="${l.h}" overflow="${Pro.silhouetteImage(l)?'visible':'hidden'}">${content}</svg></g>`;
    }).join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${document.width}" height="${document.height}" viewBox="0 0 ${document.width} ${document.height}" overflow="hidden"><style>${styles}</style><rect width="100%" height="100%" fill="${escape(document.background)}"/>${layers}</svg>`;
  }
  return {preview};
});
