(function(root){
 function jpegPages(pages){
  if(!Array.isArray(pages)||!pages.length)throw Error('El PDF necesita páginas.');
  const enc=new TextEncoder(),parts=[],offsets=[0];let size=0;
  const put=value=>{const part=typeof value==='string'?enc.encode(value):value;parts.push(part);size+=part.length};
  const object=(id,body)=>{offsets[id]=size;put(id+' 0 obj\n'+body+'\nendobj\n')};
  put('%PDF-1.4\n');object(1,'<< /Type /Catalog /Pages 2 0 R >>');object(2,`<< /Type /Pages /Kids [${pages.map((_,i)=>(3+i*3)+' 0 R').join(' ')}] /Count ${pages.length} >>`);
  pages.forEach(({bytes,width,height},i)=>{const page=3+i*3,image=page+1,contentId=page+2,w=width*.75,h=height*.75;object(page,`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /Im0 ${image} 0 R >> >> /Contents ${contentId} 0 R >>`);offsets[image]=size;put(`${image} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${bytes.length} >>\nstream\n`);put(bytes);put('\nendstream\nendobj\n');const content=`q ${w} 0 0 ${h} 0 0 cm /Im0 Do Q\n`;object(contentId,`<< /Length ${enc.encode(content).length} >>\nstream\n${content}endstream`)});
  const xref=size;put(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);for(let i=1;i<offsets.length;i++)put(String(offsets[i]).padStart(10,'0')+' 00000 n \n');put(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);return new Blob(parts,{type:'application/pdf'});
 }
 const jpegPdf=(bytes,width,height)=>jpegPages([{bytes,width,height}]);
 if(typeof module==='object'&&module.exports)module.exports={jpegPdf,jpegPages};else root.UnesPdf={jpegPdf,jpegPages};
})(globalThis);
