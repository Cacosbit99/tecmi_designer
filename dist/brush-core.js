(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.UnesBrush=api})(typeof window==='undefined'?globalThis:window,()=>{
 function point(client,rect,layer,scale,bounds){
  const angle=-(layer.rotation||0)*Math.PI/180,dx=(client.x-rect.left-rect.width/2)/scale,dy=(client.y-rect.top-rect.height/2)/scale;
  const x=dx*Math.cos(angle)-dy*Math.sin(angle)+layer.w/2,y=dx*Math.sin(angle)+dy*Math.cos(angle)+layer.h/2;
  if(x<0||y<0||x>layer.w||y>layer.h||x<bounds.dx||y<bounds.dy||x>bounds.dx+bounds.dw||y>bounds.dy+bounds.dh)return null;
  return{x:bounds.sx+(x-bounds.dx)*bounds.sw/bounds.dw,y:bounds.sy+(y-bounds.dy)*bounds.sh/bounds.dh};
 }
 function coverage(distance,radius,softness){
  if(distance>=radius)return 0;
  const inner=radius*(1-softness);if(distance<=inner)return 1;
  const t=(radius-distance)/(radius-inner);return t*t*(3-2*t);
 }
 function paint(ctx,a,b,radius,mode,settings){
  const {before,original,mask,softness,opacity}=settings;if(opacity<=0)return;
  const width=ctx.canvas.width,height=ctx.canvas.height;
  const x0=Math.max(0,Math.floor(Math.min(a.x,b.x)-radius)),y0=Math.max(0,Math.floor(Math.min(a.y,b.y)-radius));
  const w=Math.min(width,Math.ceil(Math.max(a.x,b.x)+radius))-x0,h=Math.min(height,Math.ceil(Math.max(a.y,b.y)+radius))-y0;if(w<=0||h<=0)return;
  const base=before.getImageData(x0,y0,w,h).data,source=mode==='restore'?original.getImageData(x0,y0,w,h).data:null,result=ctx.getImageData(x0,y0,w,h);
  const dx=b.x-a.x,dy=b.y-a.y,length=dx*dx+dy*dy;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const px=x+x0+.5,py=y+y0+.5,t=length?Math.max(0,Math.min(1,((px-a.x)*dx+(py-a.y)*dy)/length)):0;
   const amount=Math.round(255*opacity*coverage(Math.hypot(px-a.x-dx*t,py-a.y-dy*t),radius,softness)),m=(y+y0)*width+x+x0;
   // Maximum coverage within a stroke prevents event rate or overlaps from amplifying opacity.
   if(amount<=mask[m])continue;mask[m]=amount;const i=(y*w+x)*4,blend=amount/255,ba=base[i+3],ta=source?source[i+3]:0,alpha=ba*(1-blend)+ta*blend;
   for(let c=0;c<3;c++)result.data[i+c]=alpha?(base[i+c]*ba*(1-blend)+(source?source[i+c]*ta*blend:0))/alpha:base[i+c];
   result.data[i+3]=alpha;
  }
  ctx.putImageData(result,x0,y0);
 }
 return{point,coverage,paint};
});
