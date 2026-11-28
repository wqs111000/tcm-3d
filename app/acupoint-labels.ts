import {Vector3, type BufferGeometry, type Camera, type Mesh} from 'three';
import {visibleAcupoint} from './acupoint-visibility';
import {LOCATION, POINT_BY_CODE, type SimulationState, type SurfaceTarget} from './teaching';

interface Rect {x: number; y: number; w: number; h: number}
interface PlacedLabel extends Rect {code: string; side: 1 | -1}
const overlaps = (a: Rect, b: Rect) =>
 a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

export function createAcupointLabels(host: HTMLElement, markers: Mesh[], resolve: (code: string, side: 1 | -1) => SurfaceTarget) {
 const layer = document.createElement('div');
 layer.className = 'acupoint-labels';
 layer.setAttribute('aria-hidden', 'true'); // The searchable list provides the keyboard-accessible equivalent.
 const ring = document.createElement('i');
 ring.className = 'acupoint-ring';
 ring.hidden = true;
 layer.appendChild(ring);
 const status = document.createElement('span');
 status.className = 'acupoint-view-status';
 status.hidden = true;
 layer.appendChild(status);
 host.appendChild(layer);

 // Prefer points with a reading entry in a crowded whole-body view.
 const ordered = [...markers].sort((a,b) => Number(b.userData.point in LOCATION) - Number(a.userData.point in LOCATION));
 const pool: HTMLSpanElement[] = [];
 const placed: PlacedLabel[] = [];
 const projected = new Vector3();

 function update(state: SimulationState, camera: Camera, skin: BufferGeometry | undefined, width: number, height: number) {
  placed.length = 0;
  ring.hidden = true;
  status.hidden = true;
  const enabled = skin && state.pickMode === 'point' && state.showPoints;
  const selected = POINT_BY_CODE.get(state.pointCode ?? '');
  const selectedSide = selected?.midline ? 1 : state.side;
  if (enabled && (state.showPointNames || selected)) {
   let hiddenReason = '已移出视野';
   const zoomControls = {x: width - 61, y: height - 106, w: 61, h: 106};
   for (const marker of ordered) {
    const {point: code, side} = marker.userData;
    const active = code === state.pointCode && side === selectedSide;
    // Once focused, identify only the requested point, even in the all-meridians view.
    if (!marker.visible || (selected && !active) || placed.some(p => p.code === code)) continue;
    projected.copy(marker.position).project(camera);
    if (Math.abs(projected.x) > 1 || Math.abs(projected.y) > 1 || Math.abs(projected.z) > 1) continue;
    const x = Math.round((projected.x + 1) * width / 2), y = Math.round((1 - projected.y) * height / 2);
    const name = POINT_BY_CODE.get(code)!.name;
    const w = name.length * 12 + 8, h = 18, gap = active ? 12 : 7;
    const left = x > width / 2 ? x + gap : x - gap - w;
    const rect = {x: left, y: y - h / 2, w, h};
    if (rect.x < 2 || rect.x + w > width - 2) rect.x = left > x ? x - gap - w : x + gap;
    rect.y = Math.max(2, Math.min(rect.y, height - h - 2));
    if (!active && (overlaps(rect, zoomControls) || placed.some(p =>
     overlaps({x: rect.x - 22, y: rect.y - 12, w: w + 44, h: h + 24}, p)))) continue;
    if (!visibleAcupoint(skin, camera.position, marker.position, resolve(code, side).normal)) {
     if (active) hiddenReason = '当前视角受遮挡';
     continue;
    }
    if (active) {
     ring.hidden = false;
     ring.style.left = x + 'px';
     ring.style.top = y + 'px';
    }
    if (!state.showPointNames || overlaps(rect, zoomControls)) continue;
    let label = pool[placed.length];
    if (!label) {
     label = document.createElement('span');
     label.className = 'acupoint-name';
     layer.appendChild(label);
     pool.push(label);
    }
    label.hidden = false;
    label.textContent = name;
    label.dataset.code = code;
    label.dataset.side = String(side);
    label.classList.toggle('is-selected', active);
    label.classList.toggle('on-left', rect.x < x);
    label.style.transform = 'translate(' + rect.x + 'px,' + rect.y + 'px)';
    label.style.width = w + 'px';
    placed.push({...rect, code, side});
   }
   if (selected && !selected.surfaceUnavailable && state.showPointNames && ring.hidden) {
    status.textContent = selected.name + ' · ' + hiddenReason;
    status.hidden = false;
   }
  }
  for (let i = placed.length; i < pool.length; i++) pool[i].hidden = true;
 }

 return {update, hit: (x: number, y: number) => placed.find(p =>
  x >= p.x && x <= p.x + p.w && y >= p.y && y <= p.y + p.h), dispose: () => layer.remove()};
}
