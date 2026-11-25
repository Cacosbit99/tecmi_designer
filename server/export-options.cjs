'use strict';
// Validación de las opciones de exportación (páginas, escala, tamaño máximo y
// calidad) antes de encolar un proceso del motor aislado.
const Core = require('../dist/core.js');
const {fail} = require('./database.cjs');

const MAX_PIXELS_SIDE = 8192;

function invalid(message, field) {
  const error = fail(400, message);
  error.details = {code: 'invalid_export_option', retryable: false, field};
  return error;
}

function exportOptions(input, document) {
  const options = {};
  const pages = Core.projectPages(document);
  if (input.pageIds !== undefined) {
    if (!Array.isArray(input.pageIds) || !input.pageIds.length || input.pageIds.length > 50 || input.pageIds.some(id => typeof id !== 'string')) throw invalid('pageIds debe ser una lista de 1 a 50 páginas.', 'pageIds');
    const known = new Set(pages.map(p => p.id)), missing = input.pageIds.filter(id => !known.has(id));
    if (missing.length) throw invalid('Página no encontrada: ' + missing.slice(0, 3).join(', ') + '.', 'pageIds');
    options.pageIds = [...new Set(input.pageIds)];
  }
  const selected = options.pageIds ? pages.filter(p => options.pageIds.includes(p.id)) : pages;
  if (input.scale !== undefined) {
    if (![1, 2, 3].includes(input.scale)) throw invalid('scale debe ser 1, 2 o 3.', 'scale');
    if (input.format === 'png' || input.format === 'jpeg') {
      const largest = Math.max(...selected.map(p => Math.max(p.width, p.height)));
      if (largest * input.scale > MAX_PIXELS_SIDE && input.maxDimension === undefined) throw invalid(`A ${input.scale}× la página supera ${MAX_PIXELS_SIDE} px por lado. Usa una escala menor o maxDimension.`, 'scale');
    }
    options.scale = input.scale;
  }
  if (input.maxDimension !== undefined) {
    if (!Number.isInteger(input.maxDimension) || input.maxDimension < 64 || input.maxDimension > MAX_PIXELS_SIDE) throw invalid('maxDimension debe ser un entero entre 64 y 8192.', 'maxDimension');
    options.maxDimension = input.maxDimension;
  }
  if (input.quality !== undefined) {
    if (input.format !== 'jpeg' || !Number.isInteger(input.quality) || input.quality < 1 || input.quality > 100) throw invalid('quality solo aplica a JPEG y va de 1 a 100.', 'quality');
    options.quality = input.quality;
  }
  return options;
}

module.exports = {exportOptions, MAX_PIXELS_SIDE};
