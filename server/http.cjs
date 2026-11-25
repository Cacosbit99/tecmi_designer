'use strict';
const {readFile}=require('node:fs/promises');
const {resolve,extname,sep}=require('node:path');
const {fail}=require('./database.cjs');
const {archivedLogoUrl, legacyLogoUrl}=require('./brand.cjs');

const MAX_BODY=64*1024*1024;
function json(res,status,data) {
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
  res.end(JSON.stringify(data));
  return true;
}
async function body(req) {
  if(!req.headers['content-type']?.startsWith('application/json'))throw fail(415,'Envía JSON.');
  const chunks=[];let length=0;
  for await(const chunk of req) {
    length+=chunk.length;
    if(length>MAX_BODY)throw fail(413,'El contenido supera 64 MB.');
    chunks.push(chunk);
  }
  try {
    const value=JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if(!value||typeof value!=='object'||Array.isArray(value))throw Error();
    return value;
  }catch{throw fail(400,'JSON no válido.');}
}

// Every route passes this boundary, including read-only routes and static files.
function requestContext(req,server,token) {
  const port=server.address()?.port;
  if(![`127.0.0.1:${port}`,`localhost:${port}`].includes(req.headers.host))throw fail(403,'Host no autorizado.');
  const origin='http://'+req.headers.host;
  if(req.headers.origin&&req.headers.origin!==origin||req.headers['sec-fetch-site']==='cross-site')throw fail(403,'Origen no autorizado.');
  const path=new URL(req.url,origin).pathname,method=req.method;
  if(path.startsWith('/api/')&&!['GET','HEAD'].includes(method)&&req.headers['x-unes-token']!==token)throw fail(403,'Recarga el editor para renovar la sesión local.');
  return {path,method};
}
async function serveStatic(req,res,path,root) {
  if(!['GET','HEAD'].includes(req.method))throw fail(405,'Método no permitido.');
  let decoded;
  try{decoded=decodeURIComponent(path);}catch{throw fail(404,'Archivo no encontrado.');}
  const relative=decoded==='/'?'/index.html':decoded===legacyLogoUrl?archivedLogoUrl:decoded;
  const file=resolve(root,'.'+relative);
  if(!file.startsWith(root+sep)||decoded.includes('\\')||decoded.split('/').some(p=>p.startsWith('.')))throw fail(404,'Archivo no encontrado.');
  const content=await readFile(file).catch(()=>{throw fail(404,'Archivo no encontrado.');});
  const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.svg':'image/svg+xml','.json':'application/json; charset=utf-8','.ttf':'font/ttf','.otf':'font/otf','.woff':'font/woff','.woff2':'font/woff2'};
  res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream','Cache-Control':'no-cache'});
  res.end(req.method==='HEAD'?undefined:content);
  return true;
}
module.exports={MAX_BODY,body,json,requestContext,serveStatic};
