#!/usr/bin/env node
import {Client} from '@modelcontextprotocol/client';
import {StdioClientTransport,getDefaultEnvironment} from '@modelcontextprotocol/client/stdio';
import {fileURLToPath} from 'node:url';
const args=process.argv.slice(2);
if(args.length!==2||!['--url','--desktop-profile'].includes(args[0]))throw Error('Usa --url ORIGEN o --desktop-profile RUTA_ABSOLUTA.');
const client=new Client({name:'unes-connection-check',version:'1.1.0'});
const transport=new StdioClientTransport({command:process.execPath,args:[fileURLToPath(new URL('../server.mjs',import.meta.url)),...args],env:getDefaultEnvironment(),stderr:'pipe'});
let errors='';transport.stderr.on('data',data=>{errors+=data.toString().slice(0,1000)});
try{
 await client.connect(transport);
 const tools=await client.listTools(),result=await client.callTool({name:'unes_describe_operations',arguments:{}});
 const info=result.structuredContent||JSON.parse(result.content[0].text);
 if(result.isError)throw Error(info.error||'El backend no está disponible.');
 const report={status:'ok',adapterVersion:info.adapterVersion,tools:tools.tools.map(t=>t.name),backendOperations:info.backend.operations,activeEditors:info.backend.editors?.length||0,newOperationsAvailable:['layer_action','resize_canvas'].every(op=>info.backend.operations?.includes(op))};
 console.log(JSON.stringify(report,null,2));
}catch(error){console.error('UNES MCP: '+error.message+(errors?' · '+errors.slice(0,500):''));process.exitCode=1}
finally{await client.close()}
