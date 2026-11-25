'use strict';

const logoUrl = '/assets/tecmi-designer-icon.png';
const legacyLogoUrl = '/assets/unes-desing-logo.png';
const archivedLogoUrl = '/assets/legacy-institution-logo.png';
const defaultBrand = {name: 'Tecmilenio', colors: ['#064d38', '#78d744', '#13baa3', '#f8f7f1', '#ffffff'], logo: logoUrl, font: 'Inter'};

function bundledLogoPath(source) {
  const url = typeof source === 'string' ? source.split('?')[0] : '';
  if (url === legacyLogoUrl || url === archivedLogoUrl) return archivedLogoUrl;
  return url === logoUrl ? logoUrl : null;
}

const isBundledLogo = source => bundledLogoPath(source) !== null;
module.exports = {defaultBrand, logoUrl, legacyLogoUrl, archivedLogoUrl, bundledLogoPath, isBundledLogo};
