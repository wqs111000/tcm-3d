import * as T from 'three';
import type {Atlas, SystemId} from './anatomy';

// Teaching colours apply only to meshes of the listed system. Vessels running
// through an organ keep their arterial or venous colour.
const organPalette: [string, SystemId, string][] = [
 ['FMA7197', 'digestive', '#803e38'], ['FMA7148', 'digestive', '#cf8276'],
 ['FMA7198', 'digestive', '#d4a05f'], ['FMA7200', 'digestive', '#c67d70'],
 ['FMA7201', 'digestive', '#b97a80'], ['FMA54640', 'digestive', '#b65d69'],
 ['FMA14665', 'digestive', '#949b56'], ['FMA7202', 'digestive', '#68864c'],
 ['FMA7196', 'lymphatic', '#794860'], ['FMA7203', 'urinary', '#a24e42'],
 ['FMA15900', 'urinary', '#ce9b85'], ['FMA7131', 'digestive', '#ad746a'],
];

export const softTissue = new Set<SystemId>(['cardiac','digestive','urinary','reproductive','lymphatic','respiratory','endocrine']);

export function organColors(atlas: Atlas) {
 const colors = new Map<string, string>();
 const byId = new Map(atlas.parts.map(p => [p.id,p]));
 for (const [conceptId,system,color] of organPalette) {
  for (const id of atlas.concepts.find(c => c.id === conceptId)?.elements ?? []) {
   if (byId.get(id)?.system === system) colors.set(id,color);
  }
 }
 for (const p of atlas.parts) {
  if (p.system === 'digestive' && / tooth$/i.test(p.name)) colors.set(p.id,'#dfceac');
  if (p.system === 'respiratory' && /cartilage/i.test(p.name)) colors.set(p.id,'#c7b7a3');
  if (p.system === 'cardiac') {
   const name = p.name.toLowerCase();
   const valve = /valve/.test(name);
   colors.set(p.id, valve ? '#d9b89d' : name.startsWith('cavity') ? '#92464c' : '#ac514e');
  }
 }
 return colors;
}

// Shared, repeatable noise sampled in anatomical coordinates. It adds mild
// variations in colour and gloss without inventing vessels or relying on UVs.
export function tissueTexture() {
 const size = 64, pixels = new Uint8Array(size * size * 4);
 let seed = 12517;
 for (let i = 0; i < pixels.length; i+=4) {
  seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
  pixels[i] = seed >>> 24;
  pixels[i+3] = 255;
 }
 const texture = new T.DataTexture(pixels,size,size,T.RGBAFormat);
 texture.wrapS = texture.wrapT = T.RepeatWrapping;
 texture.magFilter = T.LinearFilter;
 texture.minFilter = T.LinearMipmapLinearFilter;
 texture.generateMipmaps = true;
 texture.needsUpdate = true;
 return texture;
}
