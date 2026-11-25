(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.UnesMotion=api})(globalThis,function(){
 'use strict';
 // Consecutive static layers share one bitmap; animated layers retain their z-order.
 function segments(page){
  const result=[];
  for(const layer of page.layers.filter(l=>l.visible)){
   if(layer.animation)result.push({layers:[layer],animation:layer.animation,origin:[(layer.x+layer.w/2)/page.width*100,(layer.y+layer.h/2)/page.height*100]});
   else if(result.length&&!result.at(-1).animation)result.at(-1).layers.push(layer);
   else result.push({layers:[layer]});
  }
  return result;
 }
 function keyframes(preset,depth=.5){
  if(preset==='parallax')return [{transform:`translate(${-2*depth}%,${-1.2*depth}%)`},{transform:`translate(${2*depth}%,${1.2*depth}%)`}];
  const transforms={rise:'translateY(5%)',slide:'translateX(-6%)',zoom:'scale(.82)'};
  return[{opacity:0,transform:transforms[preset]||'none'},{opacity:1,transform:'none'}];
 }
 function duration(page){return Math.max(page.pageMotion?.transition==='none'?0:(page.pageMotion?.duration||0),...page.layers.filter(l=>l.visible&&l.animation).map(l=>l.animation.delay+l.animation.duration),0)}
 return{segments,keyframes,duration};
});
