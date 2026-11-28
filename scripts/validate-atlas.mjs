import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
const filename=process.argv[2]??'atlas.json';
const base=new URL('../public/models/',import.meta.url),atlas=JSON.parse(fs.readFileSync(new URL(filename,base)));
assert.equal(atlas.parts.length,2234);assert.equal(atlas.concepts.length,3432);
const ids=new Set(atlas.parts.map(p=>p.id));assert.equal(ids.size,2234);
const names = JSON.parse(fs.readFileSync(new URL('../app/part-names.zh.json', import.meta.url)));
assert.deepEqual(new Set(Object.keys(names)), ids, 'Chinese names must cover the atlas');
for (const part of atlas.parts) {
 const label = names[part.id];
 assert.ok(/\p{Script=Han}/u.test(label) && !/[a-z]|第$/i.test(label), part.id + ': ' + label);
 for (const [side, word] of [['left', '左'], ['right', '右']]) {
  if (part.name.toLowerCase().startsWith(side + ' ')) assert.ok(label.includes(word), part.name + ': ' + label);
 }
}
const files = atlas.chunks.map(chunk => {
 const read = url => fs.readFileSync(new URL(url.split('/').pop(), base));
 const buffer = read(chunk.url);
 assert.equal(buffer.length, chunk.bytes);
 if (chunk.gzip) {
  const compressed = read(chunk.gzip);
  assert.equal(compressed.length, chunk.gzipBytes);
  assert.ok(gunzipSync(compressed).equals(buffer), chunk.gzip);
 }
 return buffer;
});
let tris=0;
for(const p of atlas.parts){assert.ok(p.name.trim()&&p.name!=='-'&&!p.name.includes('Bounds('));assert.ok(p.conceptId!=='-');assert.ok(p.system);const b=files[p.chunk];assert.ok(p.indices+p.indexCount*4<=b.length);const pos=new Float32Array(b.buffer,b.byteOffset+p.positions,p.vertexCount*3),indices=new Uint32Array(b.buffer,b.byteOffset+p.indices,p.indexCount);assert.ok(indices.length>=3);for(const i of indices)assert.ok(i<p.vertexCount,`${p.id}: invalid vertex`);for(const value of pos)assert.ok(Number.isFinite(value));tris+=p.indexCount/3;}
for(const c of atlas.concepts){assert.ok(c.elements.length);for(const id of c.elements)assert.ok(ids.has(id),`${c.id}: missing ${id}`);}
const concepts = new Map(atlas.concepts.map(c => [c.id, new Set(c.elements)]));
for (const part of atlas.parts) {
 assert.ok(concepts.get(part.conceptId)?.has(part.id), `${part.id}: unrelated FMA concept`);
}
assert.equal(tris,atlas.triangles);
console.log(`Verified ${ids.size} individually indexed meshes, ${atlas.concepts.length} complete concept mappings, ${tris.toLocaleString()} triangles, and every binary buffer.`);
