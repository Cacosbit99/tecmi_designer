import { z } from 'zod';

const finite = z.number().finite();
const color = z.string().regex(/^#[a-f0-9]{6}$/i);
const id = z.string().min(1).max(100);
const layerIds = z.array(id).min(1).max(500);
const dimensions = finite.min(1).max(8192);
const opacity = finite.min(0).max(1);
const fontSource = z.string().max(7 * 1024 * 1024).regex(/^data:font\/(ttf|otf|woff|woff2);base64,[A-Za-z0-9+/=]+$/);
const source = z.string().max(24 * 1024 * 1024).regex(/^(?:data:(?:image\/(?:png|jpeg|webp)|video\/mp4);base64,[A-Za-z0-9+/=\s]+|\/(?!\/)[^\s]*)$/);
const gradientOptions = z.object({ angle: finite.min(-360).max(360), startOpacity: opacity, endOpacity: opacity, kind:z.enum(['linear','radial']).optional(),cx:opacity.optional(),cy:opacity.optional(),stops:z.array(z.object({offset:opacity,color,opacity}).strict()).min(2).max(5).refine(s=>s[0].offset===0&&s.at(-1).offset===1&&s.every((v,i)=>!i||v.offset>s[i-1].offset),'Ordena las paradas entre 0 y 1.').optional() }).strict();
const shadow = z.object({ enabled: z.boolean(), color, opacity, blur: finite.min(0).max(100), x: finite.min(-200).max(200), y: finite.min(-200).max(200) }).strict();
const outline = z.object({ enabled: z.boolean(), color, width: finite.min(0).max(50), opacity }).strict();
const mask = z.object({ shape: z.enum(['circle', 'rounded', 'diamond', 'hexagon']), roundness: finite.min(0).max(50) }).strict();
const textCurve = z.object({ mode: z.enum(['arc', 'circle']), amount: finite.min(-100).max(100) }).strict();
const text3d = z.object({ enabled: z.boolean(), color, depth: finite.min(0).max(40), angle: finite.min(-180).max(180), skew: finite.min(-30).max(30) }).strict();
const adjustments = z.object({ brightness: finite.min(0).max(200), contrast: finite.min(0).max(200), saturation: finite.min(0).max(200) }).strict();
const crop = z.object({ x: opacity, y: opacity, zoom: finite.min(1).max(5), sourceWidth: finite.min(1).max(50000), sourceHeight: finite.min(1).max(50000) }).strict();
const patchFields = {
  name: z.string().max(200).optional(), text: z.string().max(10000).optional(),
  x: finite.min(-32768).max(32768).optional(), y: finite.min(-32768).max(32768).optional(),
  w: dimensions.optional(), h: dimensions.optional(), color: color.optional(), gradient: color.optional(), gradientOptions: gradientOptions.optional(),
  fontSize: finite.min(1).max(600).optional(), fontFamily: z.string().max(150).optional(), fontSource: fontSource.optional(), fontLabel: z.string().max(200).optional(),
  weight: finite.min(400).max(900).optional(), opacity: opacity.optional(), rotation: finite.min(-3600).max(3600).optional(), visible: z.boolean().optional(),
  positionLocked: z.boolean().optional(), radius: finite.min(0).max(4096).optional(), shadow: shadow.optional(), outline: outline.optional(),
  italic: z.boolean().optional(), underline: z.boolean().optional(), lineHeight: finite.min(.7).max(3).optional(), letterSpacing: finite.min(0).max(50).optional(),
  textAlign: z.enum(['left', 'center', 'right']).optional(), text3d: text3d.optional(), textCurve: textCurve.optional(),
  textRuns:z.array(z.object({start:z.number().int().min(0).max(9999),end:z.number().int().min(1).max(10000),color:color.optional(),weight:z.number().int().min(400).max(900).optional(),italic:z.boolean().optional(),underline:z.boolean().optional()}).strict()).max(200).refine(r=>r.every((v,i)=>v.end>v.start&&(!i||v.start>=r[i-1].end))).optional(),
  vector:z.object({d:z.string().min(3).max(50000).regex(/^\s*[Mm][MmLlHhVvCcSsQqTtAaZz0-9eE.,+\s-]*$/),width:dimensions,height:dimensions}).strict().optional(),
  componentRef:z.object({id:z.string().uuid(),revision:z.number().int().min(1)}).strict().optional(),
  adjustments: adjustments.optional(), crop: crop.optional(), mask: mask.optional()
};
export const patchSchema = z.object(patchFields).strict().refine(patch => Object.keys(patch).length > 0, 'Incluye al menos una propiedad.');
export const layerSchema = z.object({ ...patchFields, id: id.optional(), type: z.enum(['text', 'rect', 'circle', 'image', 'video']),
  name: z.string().max(200), x: finite.min(-32768).max(32768), y: finite.min(-32768).max(32768), w: dimensions, h: dimensions,
  src: source.optional(), visible: z.boolean().optional(), opacity: opacity.optional(), locked: z.boolean().optional(), fit: z.enum(['cover', 'contain']).optional()
}).strict();
const page = { pageId: id.optional() };
export const operationSchema = z.discriminatedUnion('type', [
  z.object({type:z.literal('layer_action'),...page,layerIds,action:z.enum(['lock','unlock','hide','show','position-lock','position-unlock','front','back','forward','backward','align-left','align-center','align-right','align-top','align-middle','align-bottom'])}).strict(),
  z.object({type:z.literal('resize_canvas'),...page,width:z.number().int().min(100).max(8192),height:z.number().int().min(100).max(8192),mode:z.enum(['fit','fill','keep']).default('fit'),scope:z.enum(['current','all']).default('current')}).strict(),
  z.object({ type: z.literal('update_layer'), layerId: id, ...page, patch: patchSchema }).strict(),
  z.object({ type: z.literal('add_layer'), ...page, layer: layerSchema }).strict(),
  z.object({ type: z.literal('remove_layer'), layerId: id, ...page }).strict(),
  z.object({ type: z.literal('duplicate_layer'), layerId: id, ...page }).strict(),
  z.object({ type: z.literal('group_layers'), layerIds, ...page }).strict(),
  z.object({ type: z.literal('ungroup_layers'), layerIds, ...page }).strict(),
  z.object({ type: z.literal('set_canvas'), width: z.number().int().min(100).max(8192), height: z.number().int().min(100).max(8192), background: color.optional(), resizeContent: z.boolean().optional() }).strict(),
  z.object({ type: z.literal('insert_element'), packId: z.string().regex(/^[a-z0-9][a-z0-9-]{0,59}$/), itemId: z.string().regex(/^[a-z0-9][a-z0-9-]{0,59}$/), ...page, x: finite.optional(), y: finite.optional(), width: dimensions.optional() }).strict(),
  z.object({ type: z.literal('add_page'), name: z.string().max(100).optional(), duplicate: z.boolean().optional() }).strict(),
  z.object({ type: z.literal('arrange_layers'), layerIds, ...page, action: z.enum(['left','center','right','top','middle','bottom','horizontal','vertical']), reference: z.enum(['selection','canvas']).optional() }).strict(),
  z.object({ type: z.literal('rename_project'), name: z.string().min(1).max(150) }).strict()
]);
export const projectId = z.string().uuid();
export const requestId = z.string().uuid();
export const readProjectSchema = z.object({ projectId, includeMedia: z.boolean().default(false) }).strict();
export const layersSchema = z.object({ projectId, ...page, includeMedia: z.boolean().default(false) }).strict();
export const applySchema = z.object({ projectId, requestId, expectedRevision: z.number().int().min(1), operations: z.array(operationSchema).min(1).max(50), dryRun: z.boolean().default(false), waitMs: z.number().int().min(0).max(10000).default(10000) }).strict();
export const createProjectSchema = z.object({ requestId, name: z.string().min(1).max(150), width: z.number().int().min(100).max(8192), height: z.number().int().min(100).max(8192), background: color.default('#ffffff') }).strict().refine(p => p.width * p.height <= 32000000, 'El lienzo supera 32 millones de píxeles.');
