(function(root){
 'use strict';
 const cross=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
 function on(a,b,p){return Math.abs(cross(a,b,p))<1e-7&&p.x>=Math.min(a.x,b.x)-1e-7&&p.x<=Math.max(a.x,b.x)+1e-7&&p.y>=Math.min(a.y,b.y)-1e-7&&p.y<=Math.max(a.y,b.y)+1e-7}
 function inside(p,poly){let hit=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[j],b=poly[i];if(on(a,b,p))return true;if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)hit=!hit}return hit}
 function intersect(a,b,c,d){return on(a,b,c)||on(a,b,d)||on(c,d,a)||on(c,d,b)||(cross(a,b,c)*cross(a,b,d)<0&&cross(c,d,a)*cross(c,d,b)<0)}
 function corners(l){const a=(l.rotation||0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a),cx=l.x+l.w/2,cy=l.y+l.h/2;return[[-l.w/2,-l.h/2],[l.w/2,-l.h/2],[l.w/2,l.h/2],[-l.w/2,l.h/2]].map(([x,y])=>({x:cx+x*c-y*s,y:cy+x*s+y*c}))}
 function overlaps(poly,shape){return poly.some(p=>inside(p,shape))||shape.some(p=>inside(p,poly))||poly.some((a,i)=>shape.some((c,j)=>intersect(a,poly[(i+1)%poly.length],c,shape[(j+1)%shape.length])))}
 function select(layers,poly){if(poly.length<3||poly.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y)))return[];const eligible=layers.filter(l=>l.visible&&!l.locked),hits=eligible.filter(l=>overlaps(poly,corners(l))),groups=new Set(hits.map(l=>l.groupId).filter(Boolean));return eligible.filter(l=>hits.includes(l)||groups.has(l.groupId)).map(l=>l.id)}
 const api={inside,corners,overlaps,select};if(typeof module==='object')module.exports=api;else root.UnesSelection=api;
})(typeof window==='object'?window:globalThis);
