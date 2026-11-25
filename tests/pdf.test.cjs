const {test}=require('node:test');const assert=require('node:assert/strict');const {jpegPdf}=require('../dist/pdf.js');
test('PDF uses actual byte offsets and preserves landscape dimensions',async()=>{
 const bytes=Uint8Array.from([255,216,0,128,255,217]);const blob=jpegPdf(bytes,1920,1080);assert.equal(blob.type,'application/pdf');
 const data=Buffer.from(await blob.arrayBuffer());const text=data.toString('latin1');assert.ok(text.startsWith('%PDF-1.4'));assert.ok(text.includes('/MediaBox [0 0 1440 810]'));
 const start=Number(text.match(/startxref\n(\d+)/)[1]);assert.equal(text.slice(start,start+4),'xref');
 const offsets=text.slice(start).split('\n').slice(3,8);offsets.forEach((line,i)=>assert.ok(text.slice(Number(line.slice(0,10))).startsWith((i+1)+' 0 obj')));
 assert.ok(data.includes(Buffer.from(bytes)));
});
