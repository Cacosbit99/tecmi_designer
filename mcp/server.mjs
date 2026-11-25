#!/usr/bin/env node
import { serveStdio, StdioServerTransport } from '@modelcontextprotocol/server/stdio';
import { createUnesMcp } from './tools.mjs';
import { localOrigin } from './backend.mjs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

try {
  const args = process.argv.slice(2);
  if (args.includes('--help')) {
    process.stdout.write('Tecmilenio Designer MCP · stdio\nUso: node mcp/server.mjs --url http://127.0.0.1:PUERTO\nTambién admite TECMI_MCP_URL, TECMI_MCP_PROFILE o --desktop-profile RUTA_ABSOLUTA. Con perfil vuelve a leer el puerto si la app se reinicia. Requiere el backend local de Tecmilenio Designer abierto.\n');
  } else {
    let origin = process.env.TECMI_MCP_URL || process.env.UNES_MCP_URL, profile = process.env.TECMI_MCP_PROFILE || process.env.UNES_MCP_PROFILE || null;
    if (args.length) {
      if (args.length !== 2 || !['--url','--desktop-profile'].includes(args[0])) throw new Error('Argumentos no válidos. Usa --help.');
      if(args[0]==='--desktop-profile')profile=args[1];else origin = args[1];
    }
    // Con un perfil de escritorio el puerto se vuelve a leer si la app se reinicia en otro.
    const fromProfile = async () => {
      if(!path.isAbsolute(profile))throw Error('El perfil debe ser una ruta absoluta.');
      const settings=JSON.parse(await readFile(path.join(profile,'desktop-settings.json'),'utf8'));
      if(!Number.isInteger(settings.port)||settings.port<1024||settings.port>65535)throw Error('El perfil no contiene un puerto válido. Abre Tecmilenio Designer primero.');
      return 'http://127.0.0.1:'+settings.port;
    };
    if (profile && !origin) origin = await fromProfile();
    origin = localOrigin(origin);
    const resolveOrigin = profile ? fromProfile : null;
    // Content packs embed their media. Keep a bounded envelope above the 32 MB pack limit.
    const handle = serveStdio(() => createUnesMcp({ origin, resolveOrigin }), { transport: new StdioServerTransport(undefined, undefined, { maxBufferSize: 40 * 1024 * 1024 }), onerror: error => process.stderr.write('Tecmilenio Designer MCP: ' + String(error.message).slice(0, 500) + '\n') });
    for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => { handle.close().catch(() => {}); });
  }
} catch (error) {
  process.stderr.write('Tecmilenio Designer MCP: ' + String(error.message).slice(0, 500) + '\n');
  process.exitCode = 1;
}
