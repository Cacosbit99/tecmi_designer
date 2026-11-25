'use strict';
const fs=require('node:fs/promises');
const path=require('node:path');
const {PNG}=require('pngjs');

async function writeIcon(input,destination) {
  const original=PNG.sync.read(await fs.readFile(input));
  const output=new PNG({width:256,height:256});
  const ratio=Math.min(232/original.width,232/original.height),width=Math.round(original.width*ratio),height=Math.round(original.height*ratio),ox=Math.floor((256-width)/2),oy=Math.floor((256-height)/2);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const src=(Math.min(original.height-1,Math.floor(y/ratio))*original.width+Math.min(original.width-1,Math.floor(x/ratio)))*4,target=((y+oy)*256+x+ox)*4;
    for(let c=0;c<4;c++)output.data[target+c]=original.data[src+c];
  }
  const png=PNG.sync.write(output),header=Buffer.alloc(22);header.writeUInt16LE(1,2);header.writeUInt16LE(1,4);header.writeUInt16LE(1,10);header.writeUInt16LE(32,12);header.writeUInt32LE(png.length,14);header.writeUInt32LE(22,18);
  await fs.mkdir(path.dirname(destination),{recursive:true});await fs.writeFile(destination,Buffer.concat([header,png]));
}

module.exports={writeIcon};
