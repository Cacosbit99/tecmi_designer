'use strict';
const path=require('node:path');
const {writeIcon}=require('../desktop/brand-icon.cjs');

const root=path.resolve(__dirname,'..');
writeIcon(path.join(root,'dist/assets/tecmi-designer-icon.png'),path.join(root,'build/icon.ico'))
  .then(()=>console.log('Icono de Tecmilenio Designer listo para Windows.'))
  .catch(error=>{console.error(error.message);process.exitCode=1;});
