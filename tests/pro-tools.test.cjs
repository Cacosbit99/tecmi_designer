const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const C=require('../dist/core.js'),P=require('../dist/pro-core.js'),{preview}=require('../server/preview.cjs'),jsQR=require('jsqr');
test('Local QR payloads round trip through an independent decoder including UTF-8',()=>{
 const sandbox={};vm.createContext(sandbox);for(const file of ['qrcode.js','qrcode_UTF8.js'])vm.runInContext(fs.readFileSync('dist/vendor/'+file,'utf8'),sandbox);
 for(const q of [{kind:'url',value:'https://example.org/inscripciones',message:''},{kind:'text',value:'Inscripción · España 💙',message:''},{kind:'whatsapp',value:'+52 618 123 4567',message:'Quiero información'},{kind:'email',value:'hola@example.org',message:'Becas'}]){
 const payload=P.payload(q),code=sandbox.qrcode(0,'M');code.addData(payload);code.make();const n=code.getModuleCount(),unit=8,w=(n+8)*unit,pixels=new Uint8ClampedArray(w*w*4).fill(255);for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(code.isDark(y,x))for(let dy=0;dy<unit;dy++)for(let dx=0;dx<unit;dx++){const i=(((y+4)*unit+dy)*w+(x+4)*unit+dx)*4;pixels[i]=pixels[i+1]=pixels[i+2]=0}assert.equal(jsQR(pixels,w,w).data,payload);
 }
 assert.throws(()=>P.payload({kind:'url',value:'javascript:alert(1)',message:''}));assert.throws(()=>P.payload({kind:'whatsapp',value:'not a phone',message:''}));assert.equal(P.contrast('#ffffff','#000000'),0);assert.ok(P.contrast('#062c3c','#ffffff')>4.5);
});
test('Crop remains within source, preserves proportions and SVG thumbnail framing',()=>{
 const crop={x:1,y:0,zoom:2,sourceWidth:1200,sourceHeight:800};const b=C.mediaRect(1200,800,300,300,'cover',crop);assert.deepEqual(b,{sx:800,sy:0,sw:400,sh:400,dx:0,dy:0,dw:300,dh:300});
 const doc={version:1,name:'Crop',width:600,height:600,background:'#ffffff',flow:[],layers:[{id:'i',type:'image',name:'Foto',x:0,y:0,w:300,h:300,opacity:1,visible:true,locked:false,src:'data:image/png;base64,AAAA',crop}]};assert.ok(C.validProject(doc));assert.match(preview(doc,()=>null),/x="-600" y="0" width="900" height="600"/);doc.layers[0].crop.zoom=6;assert.equal(C.validProject(doc),false);
});
test('Transparent gradient directions and advanced text persist in SVG previews',()=>{
 const layer={id:'g',type:'rect',name:'Degradado',x:0,y:0,w:400,h:200,color:'#062c3c',gradient:'#062c3c',gradientOptions:{angle:180,startOpacity:0,endOpacity:1},opacity:1,visible:true,locked:false};const g=P.gradient(layer);assert.ok(Math.abs(g.points[1])<.001);assert.ok(Math.abs(g.points[3]-200)<.001);assert.ok(g.start.endsWith('00'));
 const doc={version:1,name:'Texto',width:600,height:600,background:'#ffffff',flow:[],layers:[layer,{...layer,id:'t',type:'text',text:'Hola\nmundo',fontSize:50,weight:700,lineHeight:1.5,letterSpacing:3,italic:true,underline:true}]};assert.ok(C.validProject(doc));const svg=preview(doc,()=>null);assert.match(svg,/stop-opacity="0"/);assert.match(svg,/letter-spacing="3"/);assert.match(svg,/y="125"/);assert.match(svg,/font-style="italic"/);doc.layers[1].lineHeight=10;assert.equal(C.validProject(doc),false);
});
