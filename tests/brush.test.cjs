const {test}=require('node:test'),assert=require('node:assert/strict');
const B=require('../dist/brush-core.js'),C=require('../dist/core.js');
test('Brush coordinates follow cover, contain, zoom, scale and rotation',()=>{
 const l={w:300,h:200,rotation:0},rect={left:100,top:100,width:150,height:100};
 const cover=C.mediaRect(1000,500,300,200,'cover');assert.deepEqual(B.point({x:175,y:150},rect,l,.5,cover),{x:500,y:250});
 const contain=C.mediaRect(1000,500,300,300,'contain');assert.equal(B.point({x:175,y:105},{...rect,height:150},{...l,h:300},.5,contain),null);
 const rotated={...l,rotation:90},r={left:100,top:100,width:100,height:150};const p=B.point({x:150,y:200},r,rotated,.5,cover);assert.ok(Math.abs(p.x-625)<.001);assert.ok(Math.abs(p.y-250)<.001);
 const crop=C.mediaRect(1000,500,300,200,'cover',{x:1,y:0,zoom:2,sourceWidth:1000,sourceHeight:500});const c=B.point({x:175,y:150},rect,l,.5,crop);assert.equal(c.x,crop.sx+crop.sw/2);assert.equal(c.y,crop.sy+crop.sh/2);
});

function pixels(width,height,rgba){
 const data=new Uint8ClampedArray(width*height*4);for(let i=0;i<data.length;i+=4)data.set(rgba,i);
 return {canvas:{width,height},data,getImageData(x,y,w,h){const out=new Uint8ClampedArray(w*h*4);for(let j=0;j<h;j++)for(let i=0;i<w;i++)out.set(data.slice(((y+j)*width+x+i)*4,((y+j)*width+x+i)*4+4),(j*w+i)*4);return{data:out,width:w,height:h}},putImageData(image,x,y){for(let j=0;j<image.height;j++)for(let i=0;i<image.width;i++)data.set(image.data.slice((j*image.width+i)*4,(j*image.width+i)*4+4),((y+j)*width+x+i)*4)}};
}
function stroke(current,original,softness,opacity){const before=pixels(current.canvas.width,current.canvas.height,[0,0,0,0]);before.data.set(current.data);return{before,original,mask:new Uint8Array(current.canvas.width*current.canvas.height),softness,opacity}}
test('Soft brush fades at the edge and caps opacity despite repeated pointer events',()=>{
 const c=pixels(21,21,[120,80,40,255]),original=pixels(21,21,[120,80,40,255]),s=stroke(c,original,1,.5),p={x:10.5,y:10.5};
 B.paint(c,p,p,10,'erase',s);const first=c.data.slice();assert.equal(c.data[(10*21+10)*4+3],127);assert.ok(c.data[(10*21+18)*4+3]>230);assert.equal(c.data[(10*21+20)*4+3],255);
 for(let i=0;i<10;i++)B.paint(c,p,p,10,'erase',s);assert.deepEqual(c.data,first);assert.deepEqual(original.data,pixels(21,21,[120,80,40,255]).data);
 B.paint(c,p,p,10,'erase',stroke(c,original,1,.5));assert.ok(c.data[(10*21+10)*4+3]<65);
});
test('Restore interpolates original alpha without dark halos and preserves original transparency',()=>{
 const c=pixels(5,5,[0,0,0,0]),original=pixels(5,5,[200,100,50,128]),p={x:2.5,y:2.5};B.paint(c,p,p,2,'restore',stroke(c,original,0,.5));assert.deepEqual([...c.data.slice(48,52)],[200,100,50,64]);
 B.paint(c,p,p,2,'restore',stroke(c,original,0,1));assert.deepEqual([...c.data.slice(48,52)],[200,100,50,128]);
 const empty=pixels(5,5,[0,0,0,0]);B.paint(c,p,p,2,'restore',stroke(c,empty,0,1));assert.equal(c.data[51],0);
});
test('Zero opacity leaves all pixels untouched and hard full opacity still erases completely',()=>{
 const c=pixels(5,5,[20,40,60,255]),o=pixels(5,5,[20,40,60,255]),p={x:2.5,y:2.5},before=c.data.slice();B.paint(c,p,p,2,'erase',stroke(c,o,.5,0));assert.deepEqual(c.data,before);B.paint(c,p,p,2,'erase',stroke(c,o,0,1));assert.equal(c.data[51],0);assert.equal(c.data[3],255);
});
