import {softenPelvicSurface} from './teaching-skin';
import {publicAssetUrl} from './public-assets';
import {useEffect,useImperativeHandle,useRef,type Ref} from 'react';
import * as T from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {createExplosionLayout} from './explosion-layout';
import {decodeModelResponse} from './model-download';
import {organColors, softTissue, tissueTexture} from './organ-materials';
import {PointerTap} from './pointer-tap';
import {visibleAcupoint} from './acupoint-visibility';
import {createAcupointLabels} from './acupoint-labels';
import {createTeachingOverlay} from './teaching-overlay';
import {installSurfaceToolInput} from './surface-tool-input';
import type {SimulationState,SurfaceTarget,ToolDragPhase} from './teaching';
import {partNames, SYSTEMS,type Atlas,type Part,type SystemId,type SceneState} from './anatomy';
export interface CameraActions {zoom: (factor: number) => void}
interface Props {selectedPart?:Part;ref?:Ref<CameraActions>;atlas:Atlas;state:SceneState;onSelect:(id:string)=>void;onProgress:(n:number)=>void;onError:(s:string)=>void;simulation:SimulationState;onPoint:(code:string,side:1|-1)=>void;onSurface:(target:SurfaceTarget)=>void;onBodyFocus?:()=>void;onToolDrag:(target:SurfaceTarget|null,phase:ToolDragPhase)=>void}
export default function AnatomyScene({ref,atlas,state,selectedPart,onSelect,onProgress,onError,simulation,onPoint,onSurface,onBodyFocus,onToolDrag}:Props){
 const zoomAction=useRef<CameraActions['zoom'] | null>(null);
 useImperativeHandle(ref, () => ({zoom: factor => zoomAction.current?.(factor)}), []);
 const host=useRef<HTMLDivElement>(null),latest=useRef(state),select=useRef(onSelect);
 const partLabel=useRef<HTMLSpanElement>(null);
 const bodyFocus=useRef(onBodyFocus);bodyFocus.current=onBodyFocus;
 const sim=useRef(simulation),pointSelect=useRef(onPoint),surfaceSelect=useRef(onSurface),toolDrag=useRef(onToolDrag);
 latest.current=state;select.current=onSelect;sim.current=simulation;pointSelect.current=onPoint;surfaceSelect.current=onSurface;toolDrag.current=onToolDrag;
 useEffect(()=>{
  const el=host.current!;let disposed=false,frame=0,dirty=true,ready=false,lastView='',lastReset=-1,lastIsolate='',layoutKey='',amount=0;
  let lastState:SceneState|null=null;
  const abort=new AbortController();
  const studyMode=!!sim.current.studyOnly;
  let renderer:T.WebGLRenderer;
  try{renderer=new T.WebGLRenderer({antialias:true,alpha:studyMode,powerPreference:'high-performance'});}catch{onError('无法启动 3D 视图，请使用支持 WebGL 的浏览器。');return;}
  renderer.setPixelRatio(Math.min(devicePixelRatio,innerWidth<768?1.5:2));renderer.setClearColor('#f2f3f3',studyMode?0:1);renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=studyMode?1.02:1.12;el.appendChild(renderer.domElement);
  renderer.domElement.setAttribute('aria-label','人体 3D 图谱：拖动旋转，双指或滚轮缩放，点击查看解剖结构或穴位。');
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(34,1,.005,100),controls=new OrbitControls(camera,renderer.domElement);
  camera.position.set(1.4,1.05,3.6);controls.target.set(0,.85,0);controls.enableDamping=true;controls.dampingFactor=.085;controls.minDistance=.07;controls.maxDistance=40;controls.maxPolarAngle=Math.PI*.96;controls.addEventListener('change',()=>{dirty=true;});
  zoomAction.current = factor => {
   const offset = camera.position.clone().sub(controls.target);
   const distance = T.MathUtils.clamp(offset.length() * factor, controls.minDistance, controls.maxDistance);
   camera.position.copy(controls.target).add(offset.setLength(distance));
   controls.update();
   dirty = true;
  };
  const pmrem=new T.PMREMGenerator(renderer),room=new RoomEnvironment(),env=pmrem.fromScene(room,.04);scene.environment=env.texture;room.dispose();pmrem.dispose();
  scene.add(new T.HemisphereLight(0xffffff,0x8b9ca5,studyMode?.76:1.05));
  const key=new T.DirectionalLight(0xfff5e7,studyMode?2.15:2.3);key.position.set(-2,4,3);scene.add(key);
  const rim=new T.DirectionalLight(0xe9f0ff,studyMode?.94:1.8);rim.position.set(2,2,-3);scene.add(rim);
  const shadowDirection = new T.Vector3(-2, 3, 2).normalize();
  if (studyMode) {
   renderer.shadowMap.enabled = true;
   renderer.shadowMap.type = T.PCFSoftShadowMap;
   renderer.shadowMap.autoUpdate = false;
   key.castShadow = true;
   key.shadow.mapSize.set(1024, 1024);
   key.shadow.bias = -.00025;
   scene.add(key.target);
  }
  // Frame the shadow map around the current specimen, including small isolated joints.
  const fitShadow = (box: T.Box3) => {
   if (box.isEmpty()) return;
   const radius = Math.max(.015, box.getSize(new T.Vector3()).length() * .53);
   box.getCenter(key.target.position);
   key.position.copy(key.target.position).addScaledVector(shadowDirection, 3 * radius);
   const shadowCamera = key.shadow.camera;
   Object.assign(shadowCamera, {left: -radius, right: radius, top: radius, bottom: -radius, near: radius, far: 5 * radius});
   key.shadow.normalBias = radius * .0015;
   shadowCamera.updateProjectionMatrix();
  };
  const soleFill=new T.DirectionalLight(0xfff4e8,1.8);soleFill.position.set(0,-2,1);scene.add(soleFill);
  const ground=new T.Mesh(new T.CircleGeometry(30,96),new T.MeshStandardMaterial({color:0xd5d9dc,roughness:1}));ground.rotation.x=-Math.PI/2;ground.position.y=-.019;scene.add(ground);
  const platform=new T.Mesh(new T.CylinderGeometry(.68,.7,.028,100),new T.MeshStandardMaterial({color:0xeeeeec,metalness:.12,roughness:.67}));platform.position.y=-.016;scene.add(platform);
  const ring=new T.Mesh(new T.RingGeometry(.63,.632,128),new T.MeshBasicMaterial({color:0x8c969f,transparent:true,opacity:.4,side:T.DoubleSide}));ring.rotation.x=-Math.PI/2;ring.position.y=.001;scene.add(ring);
  const innerRing=new T.Mesh(new T.RingGeometry(.55,.551,128),new T.MeshBasicMaterial({color:0xa4aeb8,transparent:true,opacity:.16,side:T.DoubleSide}));innerRing.rotation.x=-Math.PI/2;innerRing.position.y=.001;scene.add(innerRing);
  const teaching=createTeachingOverlay(scene);el.appendChild(teaching.label);
  const names=studyMode ? createAcupointLabels(el,teaching.markers,teaching.resolvePoint) : null;
  const effect={target:{value:new T.Vector3(100,100,100)},normal:{value:new T.Vector3(0,0,1)},deform:{value:0},activity:{value:0},mark:{value:0},color:{value:new T.Color('#5c9c91')},tool:{value:0},time:{value:0},tangent:{value:new T.Vector3(1,0,0)},bitangent:{value:new T.Vector3(0,1,0)}};
  let lastSimulation:SimulationState|null=null;
  let overlayReady = false;
  const width=T.MathUtils.ceilPowerOfTwo(atlas.parts.length),data=new Float32Array(width*4),partTexture=new T.DataTexture(data,width,1,T.RGBAFormat,T.FloatType);partTexture.needsUpdate=true;
  const selectedData=new Uint8Array(width*4),selectionTexture=new T.DataTexture(selectedData,width,1);selectionTexture.needsUpdate=true;
  const tissueGrain = studyMode ? tissueTexture() : null;
  if (studyMode) {
   const colors = organColors(atlas);
   const swatches = new Map(SYSTEMS.map(s => [s.id,s.color]));
   const color = new T.Color();
   atlas.parts.forEach((p,i) => {
    color.set(colors.get(p.id) ?? swatches.get(p.system)!);
    // The red channel handles selection. Store linear RGB in the unused channels.
    selectedData.set([color.r,color.g,color.b].map(v => Math.round(v*255)),i*4+1);
   });
  }
  const materials:T.Material[]=[],geometries:T.BufferGeometry[]=[],pickers:(T.Mesh|undefined)[]=[],centers=atlas.parts.map(p=>new T.Vector3().fromArray(p.bounds[0]).add(new T.Vector3().fromArray(p.bounds[1])).multiplyScalar(.5));
  const batches:{mesh:T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>;indices:number[]}[]=[];
  const offsets:T.Vector3[]=[],bounds=atlas.parts.map(p=>new T.Box3(new T.Vector3().fromArray(p.bounds[0]),new T.Vector3().fromArray(p.bounds[1])));
  let packingWidth=1,packingHeight=1;
  const markerPositions=new Float32Array(atlas.parts.length*3),markerGeometry=new T.BufferGeometry();markerGeometry.setAttribute('position',new T.BufferAttribute(markerPositions,3));
  const markerMaterial=new T.PointsMaterial({color:0x64748b,size:5,sizeAttenuation:false,transparent:true,opacity:.72,depthTest:false});
  markerMaterial.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\nif (distance(gl_PointCoord, vec2(0.5)) > 0.5) discard;');};
  const markers=new T.Points(markerGeometry,markerMaterial);markers.frustumCulled=false;markers.renderOrder=10;markers.visible=false;scene.add(markers);
  const hover=document.createElement('div');hover.className='part-hover';hover.setAttribute('role','tooltip');hover.hidden=true;el.appendChild(hover);
  type Target={index:number;x:number;y:number;left:number;right:number;top:number;bottom:number};let targets:Target[]=[];
  const projected=new T.Vector3();
  const findTarget=(x:number,y:number,radius:number)=>{
   let best=-1,score=Infinity;
   for(const t of targets){const dx=Math.max(t.left-x,0,x-t.right),dy=Math.max(t.top-y,0,y-t.bottom),distance=Math.hypot(dx,dy);if(distance>radius)continue;const candidate=distance+Math.hypot(t.x-x,t.y-y)*.025;if(candidate<score){score=candidate;best=t.index;}}
   return best;
  };
  // Use the same per-part transforms in the colour and shadow passes so hidden anatomy
  // cannot cast shadows into an isolated lesson.
  const transformAtlasVertices = (shader: Parameters<T.Material['onBeforeCompile']>[0]) => {
   shader.uniforms.partState = {value: partTexture};
   shader.uniforms.stateWidth = {value: width};
   shader.vertexShader = 'attribute float partIndex; uniform sampler2D partState; uniform float stateWidth;\n' + shader.vertexShader;
   shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    vec2 stateUv = vec2((partIndex + 0.5) / stateWidth, 0.5);
    vec4 part = texture2D(partState, stateUv);
    transformed += part.xyz;`);
   shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
    if (part.w < 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);`);
  };
  const depthMaterial = new T.MeshDepthMaterial({depthPacking: T.RGBADepthPacking});
  depthMaterial.onBeforeCompile = transformAtlasVertices;
  materials.push(depthMaterial);
  const tissueRoughness: Record<string, number> = {
   skeletal: .77, muscular: .49, integumentary: .72, connective: .58,
   arterial: .44, venous: .44, cardiac: .47, nervous: .64,
  };
  const materialFor=(system:SystemId)=>{
   const m=new T.MeshStandardMaterial({color:system==='integumentary'?'#cda78e':SYSTEMS.find(s=>s.id===system)?.color??'#aebbb8',metalness:system==='integumentary'?0:.08,roughness:system==='integumentary'?.7:.53,side:T.DoubleSide,transparent:false,opacity:1,depthWrite:true});
   if(studyMode){
    m.metalness=0;
    m.roughness=tissueRoughness[system] ?? .55;
    const isOrgan = softTissue.has(system);
    m.envMapIntensity=isOrgan ? .34 : .55;
    if (isOrgan) m.roughness=system==='cardiac' || system==='urinary' ? .4 : .48;
    m.onBeforeCompile=shader=>{
     transformAtlasVertices(shader);
     shader.uniforms.selectionState={value:selectionTexture};
     shader.vertexShader='uniform sampler2D selectionState; varying float partSelected;\n'+shader.vertexShader;
     shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>', 'partSelected = texture2D(selectionState, stateUv).r;\n#include <project_vertex>');
     shader.fragmentShader='varying float partSelected;\n'+shader.fragmentShader;
     shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      ${isOrgan
       ? 'diffuseColor.rgb *= 1.0 + partSelected * 0.33;'
       : 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05, 0.57, 0.42), partSelected * 0.65);'}`);
     if (isOrgan) {
      shader.uniforms.tissueGrain={value:tissueGrain};
      const varyings='varying vec3 organColor; varying vec3 tissuePosition;\n';
      shader.vertexShader=varyings+shader.vertexShader.replace('partSelected = texture2D(selectionState, stateUv).r;', `
       vec4 partStyle = texture2D(selectionState, stateUv);
       organColor = partStyle.gba;
       partSelected = partStyle.r;
       tissuePosition = position;`);
      shader.fragmentShader=varyings+'uniform sampler2D tissueGrain;\n'+shader.fragmentShader;
      shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
       vec2 grainUV = vec2(dot(tissuePosition, vec3(.83,.37,.45)), dot(tissuePosition,vec3(-.24,.91,.34)));
       float mottling = texture2D(tissueGrain,grainUV * .9).r - .5;
       float grain = texture2D(tissueGrain,grainUV * 9.).r - .5;
       diffuseColor.rgb = organColor * (1. + mottling * .14 + grain * .06);`);
      shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
       roughnessFactor = clamp(roughnessFactor + grain * .09, .28, .7);`);
     }
    };
    m.customProgramCacheKey=()=>isOrgan ? 'study-organ' : 'study-anatomy';
    materials.push(m);
    return m;
   }
   m.onBeforeCompile=shader=>{
    shader.uniforms.teachTarget=effect.target;shader.uniforms.teachNormal=effect.normal;shader.uniforms.teachDeform=system==='integumentary'?effect.deform:{value:0};shader.uniforms.teachActivity=effect.activity;shader.uniforms.teachMark=effect.mark;shader.uniforms.teachColor=effect.color;shader.uniforms.teachTool=effect.tool;shader.uniforms.teachTime=effect.time;shader.uniforms.teachTangent=effect.tangent;shader.uniforms.teachBitangent=effect.bitangent;
    shader.uniforms.partState={value:partTexture};shader.uniforms.selectionState={value:selectionTexture};shader.uniforms.stateWidth={value:width};
    shader.vertexShader='varying vec3 teachPosition; uniform float teachTool; uniform vec3 teachTarget; uniform vec3 teachNormal; uniform float teachDeform; varying float teachInfluence; attribute float partIndex; uniform sampler2D partState; uniform sampler2D selectionState; uniform float stateWidth; varying float partVisible; varying float partSelected;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvec3 contactDelta=position-teachTarget;vec3 tangentDelta=contactDelta-teachNormal*dot(contactDelta,teachNormal);float normalRadius=teachTool>4.5?0.021:0.018;float normalProfile=exp(-pow(length(contactDelta)/normalRadius,2.0));objectNormal=normalize(objectNormal+2.0*teachDeform*normalProfile*tangentDelta/(normalRadius*normalRadius));');
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvec2 stateUv = vec2((partIndex + 0.5) / stateWidth, 0.5); vec4 state = texture2D(partState, stateUv); teachPosition=transformed; teachInfluence = exp(-pow(distance(transformed, teachTarget) / 0.036, 2.0)); float skinProfile=exp(-pow(distance(transformed,teachTarget)/(teachTool>4.5?0.021:0.018),2.0)); transformed += teachNormal * skinProfile * teachDeform; transformed += state.xyz; partVisible = state.w; partSelected = texture2D(selectionState, stateUv).r;');
    shader.fragmentShader='varying vec3 teachPosition; uniform vec3 teachTarget; uniform vec3 teachTangent; uniform vec3 teachBitangent; uniform float teachTime; uniform float teachTool; uniform float teachActivity; uniform float teachMark; uniform vec3 teachColor; varying float teachInfluence; varying float partVisible; varying float partSelected;\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\nif (partVisible < 0.5) discard;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.85, 0.78), partSelected * 0.75); diffuseColor.rgb = mix(diffuseColor.rgb, teachColor, teachInfluence * teachActivity * 0.5);');
    if(system==='integumentary')shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float skinGrain=fract(sin(dot(floor(teachPosition*2800.0),vec3(12.9898,78.233,35.425)))*43758.5453);
      diffuseColor.rgb*=0.976+skinGrain*0.043;
      vec3 localDelta=teachPosition-teachTarget;
      vec2 skinUV=vec2(dot(localDelta,teachTangent),dot(localDelta,teachBitangent));
      float radius=length(skinUV);float skinDepth=exp(-pow(length(localDelta)/0.09,4.0));
      float buildup=1.0-exp(-teachTime*0.5);
      if(teachTool>3.5&&teachTool<4.5){
       float trace=exp(-pow(skinUV.y/0.012,4.0))*(1.0-smoothstep(0.023,0.044,abs(skinUV.x)))*skinDepth;
       float flecks=0.6+0.4*fract(sin(dot(floor(teachPosition*950.0),vec3(3.8,73.1,36.7)))*43758.54);
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.66,0.22,0.19),trace*buildup*flecks*teachMark*0.67);
      }else if(teachTool>4.5){
       float cupRim=exp(-pow((radius-0.027)/0.003,2.0));float cupCenter=exp(-pow(radius/0.024,4.0));
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.56,0.23,0.24),skinDepth*(cupRim*0.55+cupCenter*0.27)*buildup*teachMark);
      }else if(teachTool>2.5&&teachTool<3.5){
       float pressure=exp(-pow(radius/0.012,2.0))*skinDepth;
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.94,0.79,0.65),pressure*teachActivity*0.35);
      }
    `);
   };materials.push(m);return m;
  };
  const mats=new Map(SYSTEMS.map(s=>[s.id,materialFor(s.id)]));
  let loaded=0;
  const loadChunk=async(ci:number)=>{
   const chunk=atlas.chunks[ci],compressed=!!chunk.gzip&&typeof DecompressionStream!=='undefined';const response=await fetch(publicAssetUrl(compressed?chunk.gzip!:chunk.url),{signal:abort.signal});const buffer=await decodeModelResponse(response,chunk.bytes,compressed);if(disposed)return;
   const groups=new Map<string,T.BufferGeometry[]>();
   atlas.parts.forEach((p,i)=>{
    // Scalp anchors sit on Skin; the separate hair shell otherwise hides crown points.
    if(p.chunk!==ci||p.id==='FJ2815'||p.id==='FJ2813')return;
    const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(buffer,p.positions,p.vertexCount*3),3));
    // GPU normalized signed-short normals keep the complete atlas compact in memory.
    g.setAttribute('normal',new T.BufferAttribute(new Int16Array(buffer,p.normals,p.vertexCount*3),3,true));g.setIndex(new T.BufferAttribute(new Uint32Array(buffer,p.indices,p.indexCount),1));
    if(p.id==='FJ2810')softenPelvicSurface(g);else if(p.system==='integumentary'){g.deleteAttribute('normal');g.computeVertexNormals();}
    g.boundingBox=bounds[i].clone();g.computeBoundingSphere();const pick=new T.Mesh(g);pick.matrixAutoUpdate=false;pickers[i]=pick;geometries.push(g);
    g.setAttribute('partIndex',new T.BufferAttribute(new Float32Array(g.getAttribute('position').count).fill(i),1));
    const list=groups.get(p.system)??[];list.push(g);groups.set(p.system,list);
   });
   groups.forEach((gs,system)=>{const geometry=mergeGeometries(gs,false);if(!geometry)throw new Error('Could not assemble anatomy geometry.');geometries.push(geometry);const mesh=new T.Mesh(geometry,mats.get(system as never));mesh.frustumCulled=false;mesh.receiveShadow=studyMode;mesh.customDepthMaterial=depthMaterial;scene.add(mesh);batches.push({mesh,indices:atlas.parts.flatMap((p,i)=>p.chunk===ci&&p.system===system?[i]:[])});});
   lastState=null;loaded++;onProgress(Math.round(loaded/atlas.chunks.length*100));dirty=true;
  };
  (async()=>{try{let cursor=0;await Promise.all(Array.from({length:3},async()=>{while(cursor<atlas.chunks.length){const i=cursor++;await loadChunk(i);}}));if(!disposed){ready=true;dirty=true;}}catch(e){if(!disposed)onError(e instanceof Error?e.message:'Could not load the anatomy.');}})();
  let inspectingBody = false;
  const fittedEye=new T.Vector3(), fittedTarget=new T.Vector3();
  const fit=(view:string,extent=0)=>{
   inspectingBody = false;
   // Flush pending drag and pan deltas before assigning the requested camera pose.
   if (controls.enableDamping) {
    controls.enableDamping = false;
    controls.update();
    controls.enableDamping = true;
   }
   camera.clearViewOffset();
   const study=sim.current.studyOnly,aspect=camera.aspect,mobile=el.clientWidth<768||(el.clientWidth<=1100&&el.clientHeight<=500),reserved=study?24:el.clientWidth>el.clientHeight?110:220,normalDistance=mobile||study?Math.max(1.85*el.clientHeight/Math.max(150,el.clientHeight-reserved),.8/aspect)/(2*Math.tan(T.MathUtils.degToRad(camera.fov/2))):4;
   const reservedHeight=mobile?reserved:270;const availableAspect=Math.max(.35,(el.clientWidth-(mobile?40:340))/Math.max(160,el.clientHeight-reservedHeight));const atlasDistance=Math.max(packingHeight,packingWidth/availableAspect)/(2*Math.tan(T.MathUtils.degToRad(camera.fov/2)))*(el.clientHeight/Math.max(160,el.clientHeight-reservedHeight))*1.08;
   const distance=T.MathUtils.lerp(normalDistance,Math.max(.2,atlasDistance),extent);if(extent>.8)view='front';
   const direction=view==='front'?new T.Vector3(0,.02,1):view==='back'?new T.Vector3(0,.02,-1):view==='side'?new T.Vector3(1,.02,0):new T.Vector3(.35,.06,1).normalize();
   controls.target.set(extent>.1&&el.clientWidth>767?-packingWidth*.12:0,extent>.1||mobile||study?.85:.68,0);camera.position.copy(controls.target).addScaledVector(direction,distance);controls.update();dirty=true;
   fittedEye.copy(camera.position);
   fittedTarget.copy(controls.target);
  };
  const resize = () => {
   const {clientWidth: w, clientHeight: h} = el;
   if (!w || !h) return;
   layoutKey = '';
   lastState = null;
   const compact = w < 768 || h < 600;
   const pixelLimit = studyMode && compact ? Math.sqrt(1_000_000 / (w * h)) : compact ? 1.5 : 2;
   renderer.setPixelRatio(Math.min(devicePixelRatio, 2, pixelLimit));
   camera.aspect = w / h;
   camera.updateProjectionMatrix();
   renderer.setSize(w, h);
   // Resizing the reading pane must preserve the selected point's close-up.
   const atOverview = fittedEye.distanceToSquared(camera.position)<1e-8 && fittedTarget.distanceToSquared(controls.target)<1e-8;
   const shouldRefit = !studyMode || (atOverview && !inspectingBody && !sim.current.pointCode);
   if (shouldRefit) {
    if (latest.current.isolate) lastIsolate = '';
    else fit(latest.current.view, amount);
   }
   dirty = true;
  };
  const observer = new ResizeObserver(resize);
  observer.observe(el);
  const skinIndex=atlas.parts.findIndex(p=>p.id==='FJ2810');
  const raycaster=new T.Raycaster(),pointer=new T.Vector2(),tap=new PointerTap(),worldBox=new T.Box3(),hitPoint=new T.Vector3();
  const down=(e:PointerEvent)=>{hover.hidden=true;tap.down(e.pointerId,e.clientX,e.clientY,e.pointerType==='touch'?12:5);};
  const move=(e:PointerEvent)=>{tap.move(e.pointerId,e.clientX,e.clientY);if(e.buttons||amount<.5||e.pointerType==='touch'){hover.hidden=true;return;}const rect=el.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top,index=findTarget(x,y,12);hover.hidden=index<0;renderer.domElement.style.cursor=index<0?'grab':'pointer';if(index>=0){hover.textContent=partNames[atlas.parts[index].id];hover.style.left=`${Math.max(8,Math.min(x+14,el.clientWidth-260))}px`;hover.style.top=`${Math.max(8,Math.min(y+18,el.clientHeight-55))}px`;}};
  const cancel=(e:PointerEvent)=>tap.cancel(e.pointerId);
  const focusBody = (point: T.Vector3) => {
   const direction = camera.position.clone().sub(point).normalize();
   // Keep a hand or foot in context on the first tap. A second tap can inspect a smaller area.
   const distance = T.MathUtils.clamp(camera.position.distanceTo(point) * .6, .16, .78);
   camera.clearViewOffset();
   controls.target.copy(point);
   camera.position.copy(point).addScaledVector(direction,distance);
   controls.update();
   inspectingBody = true;
   dirty = true;
  };
  const labelAnchor = new T.Vector3();
  let anchorIndex = -1;
  function pickAnatomy() {
   let distance = Infinity;
   let picked: {index: number; point: T.Vector3} | null = null;
   const hasSolid = atlas.parts.some((p,i) => p.system !== 'integumentary' && data[i*4+3] > .5);
   for (const [i, mesh] of pickers.entries()) {
    if (!mesh || data[i*4+3] < .5 || (hasSolid && atlas.parts[i].system === 'integumentary')) continue;
    worldBox.copy(bounds[i]).translate(mesh.position);
    if (!raycaster.ray.intersectBox(worldBox,hitPoint)) continue;
    const hit = raycaster.intersectObject(mesh,false)[0];
    if (hit && hit.distance < distance) {
     distance = hit.distance;
     picked = {index: i, point: hit.point};
    }
   }
   return picked;
  }
  function placePartLabel() {
   const label = partLabel.current;
   if (!label || anchorIndex < 0) return;
   projected.copy(labelAnchor).project(camera);
   const inView = Math.abs(projected.x) < 1 && Math.abs(projected.y) < 1 && Math.abs(projected.z) < 1;
   if (inView) {
    pointer.set(projected.x, projected.y);
    raycaster.setFromCamera(pointer, camera);
   }
   label.hidden = !inView || atlas.parts[anchorIndex].id !== label.dataset.part || pickAnatomy()?.index !== anchorIndex;
   if (label.hidden) return;
   const x = (projected.x + 1) * el.clientWidth / 2;
   const y = (1 - projected.y) * el.clientHeight / 2;
   const rightLimit = el.clientWidth - (y > el.clientHeight - 112 ? 66 : 6);
   const onLeft = x + 12 + label.offsetWidth > rightLimit;
   label.classList.toggle('on-left', onLeft);
   label.style.left = (onLeft ? x - 12 - label.offsetWidth : x + 12) + 'px';
   label.style.top = Math.max(2, Math.min(y - label.offsetHeight / 2, el.clientHeight - label.offsetHeight - 2)) + 'px';
  }
  const up=(e:PointerEvent)=>{
   const validTap=tap.up(e.pointerId,e.clientX,e.clientY);if(!validTap||!ready)return;const rect=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);raycaster.setFromCamera(pointer,camera);
   if(amount<.002&&sim.current.pickMode!=='anatomy'){
    const nameHit=names?.hit(e.clientX-rect.left,e.clientY-rect.top);
    if(nameHit){pointSelect.current(nameHit.code,nameHit.side);return;}
    const skin=pickers[skinIndex];const skinHit=skin?raycaster.intersectObject(skin,false)[0]:undefined;
    if(sim.current.pickMode==='pain'){if(skinHit){const normal=(skinHit.face?.normal.clone()??new T.Vector3(0,0,1)).transformDirection(skin!.matrixWorld);if(normal.dot(raycaster.ray.direction)>0)normal.negate();surfaceSelect.current({position:skinHit.point.toArray() as [number,number,number],normal:normal.toArray() as [number,number,number],meshId:'FJ2810',faceIndex:skinHit.faceIndex});}return;}
    if(sim.current.showPoints){
     const hits=raycaster.intersectObjects(teaching.markers.filter(m=>m.visible),false);
     const dot=hits.find(hit=>{
      if(skinHit && hit.distance>skinHit.distance+.025)return false;
      if(!studyMode || !skin)return true;
      const {point,side}=hit.object.userData;
      return visibleAcupoint(skin.geometry,camera.position,hit.object.position,teaching.resolvePoint(point,side).normal);
     })?.object;
     if(dot){pointSelect.current(dot.userData.point,dot.userData.side);return;}
    }
    if(studyMode && skinHit){
     focusBody(skinHit.point);
     if(sim.current.pointCode)bodyFocus.current?.();
    }
    return;
   }
   const picked = pickAnatomy();
   let found = picked?.index ?? -1;
   if(found<0&&amount>.45)found=findTarget(e.clientX-rect.left,e.clientY-rect.top,e.pointerType==='touch'?24:16);
   if(found>=0){
    if(studyMode && amount===0 && picked){
     labelAnchor.copy(picked.point);
     anchorIndex = found;
     focusBody(picked.point);
    }
    hover.hidden=true;
    select.current(atlas.parts[found].id);
   }
  };
  renderer.domElement.addEventListener('pointerdown',down);renderer.domElement.addEventListener('pointermove',move);renderer.domElement.addEventListener('pointerup',up);renderer.domElement.addEventListener('pointercancel',cancel);
  const toolInput=installSurfaceToolInput({canvas:renderer.domElement,handle:teaching.label,camera,controls,getSkin:()=>pickers[skinIndex],getSimulation:()=>sim.current,getState:()=>latest.current,isReady:()=>ready,getAmount:()=>amount,getTarget:teaching.getTarget,getDraggables:teaching.getDraggables,snapTarget:teaching.snapTarget,onDrag:(target,phase)=>toolDrag.current(target,phase),invalidate:()=>{dirty=true;}});
  const clock=new T.Clock();let lastExtent=-1;
  const animate=()=>{
   if(disposed)return;frame=requestAnimationFrame(animate);const dt=Math.min(clock.getDelta(),.05),s=latest.current;toolInput.update();
   const changed=lastState?.visible!==s.visible||lastState?.selected!==s.selected||lastState?.highlighted!==s.highlighted||lastState?.isolate!==s.isolate;
   const moving=Math.abs(amount-s.explode)>.0001;
   if(moving){amount=T.MathUtils.damp(amount,s.explode,8,dt);dirty=true;}
   if(changed||moving||lastExtent<0){
    const visible=new Set(s.visible),selection=new Set(s.selected);
    const skinMaterial=mats.get('integumentary')!;const reference=s.visible.some(id=>id!=='integumentary');if(skinMaterial.transparent!==reference){skinMaterial.transparent=reference;skinMaterial.depthWrite=!reference;skinMaterial.needsUpdate=true;}skinMaterial.opacity=reference?.20:1;
    const visibleParts=atlas.parts.filter(p=>s.isolate?selection.has(p.id):visible.has(p.system)||selection.has(p.id));
    const nextLayoutKey=visibleParts.map(p=>p.id).join(',')+':'+camera.aspect.toFixed(3);
    if (studyMode && amount === 0 && nextLayoutKey !== layoutKey) {
     const shadowBounds = new T.Box3();
     visibleParts.forEach(part => {
      shadowBounds.expandByPoint(new T.Vector3().fromArray(part.bounds[0]));
      shadowBounds.expandByPoint(new T.Vector3().fromArray(part.bounds[1]));
     });
     fitShadow(shadowBounds);
    }
    if(nextLayoutKey!==layoutKey){const layout=createExplosionLayout(visibleParts,camera.aspect);packingWidth=layout.width;packingHeight=layout.height;atlas.parts.forEach((p,i)=>{const cell=layout.cells.get(p.id);offsets[i]=cell?new T.Vector3(cell.x,cell.y+.85,0):centers[i].clone();});layoutKey=nextLayoutKey;if(amount>.05&&!s.isolate)fit(s.view,Math.max(0,(amount-.3)/.7));}

    atlas.parts.forEach((p,i)=>{
     const c=centers[i],destination=offsets[i];let dx=0,dy=0,dz=0;
     if(amount<=.45){const t=amount/.45;const group=SYSTEMS.findIndex(sys=>sys.id===p.system);const angle=group/SYSTEMS.length*Math.PI*2;dx=Math.sin(angle)*t*.48;dy=(c.y-.85)*t*.28;dz=Math.cos(angle)*t*.48;}
     else {const t=(amount-.45)/.55,group=SYSTEMS.findIndex(sys=>sys.id===p.system),angle=group/SYSTEMS.length*Math.PI*2;dx=T.MathUtils.lerp(Math.sin(angle)*.48,destination.x-c.x,t);dy=T.MathUtils.lerp((c.y-.85)*.28,destination.y-c.y,t);dz=T.MathUtils.lerp(Math.cos(angle)*.48,-c.z,t);}
     const selected=selection.has(p.id);data.set([dx,dy,dz,(s.isolate?selected:visible.has(p.system)||selected)?1:0],i*4);const highlighted=s.highlighted ? p.id===s.highlighted : selected&&!(studyMode&&s.isolate&&s.selected.length>1);
     selectedData[i*4]=highlighted?255:0;
     markerPositions.set(data[i*4+3]>.5?[c.x+dx,c.y+dy,c.z+dz]:[10000,10000,10000],i*3);const mesh=pickers[i];if(mesh){mesh.position.set(dx,dy,dz);mesh.updateMatrix();mesh.updateMatrixWorld(true);}
    });batches.forEach(batch=>{
     batch.mesh.visible=batch.indices.some(i=>data[i*4+3]>.5);
     batch.mesh.castShadow=studyMode && amount === 0 && !batch.mesh.material.transparent;
    });
    if (studyMode) renderer.shadowMap.needsUpdate = true;
    partTexture.needsUpdate=true;selectionTexture.needsUpdate=true;markerGeometry.attributes.position.needsUpdate=true;lastState=s;lastExtent=amount;dirty=true;
   }
   if(s.view!==lastView||s.reset!==lastReset){fit(s.view,amount);lastView=s.view;lastReset=s.reset;}
   if(moving&&!s.isolate)fit(amount>.5?'front':s.view,Math.max(0,(amount-.3)/.7));
   const isolateKey=s.isolate?s.selected.join(',')+':'+s.reset+':'+s.inspectorOpen:'';
   if(isolateKey!==lastIsolate||(s.isolate&&moving)){
    if(s.isolate){const box=new T.Box3();atlas.parts.forEach((p,i)=>{if(s.selected.includes(p.id))box.union(bounds[i].clone().translate(new T.Vector3(data[i*4],data[i*4+1],data[i*4+2])));});
     if(studyMode&&!box.isEmpty()){
     const center=box.getCenter(new T.Vector3());
     const direction=(s.view==='back'?new T.Vector3(0,.02,-1):s.view==='side'?new T.Vector3(1,.02,0):s.view==='front'?new T.Vector3(0,.02,1):new T.Vector3(.2,.12,1)).normalize();
     const right=new T.Vector3().crossVectors(camera.up,direction).normalize();
     const up=new T.Vector3().crossVectors(direction,right);
     const slope=Math.tan(T.MathUtils.degToRad(camera.fov/2))*.78;
     const corner=new T.Vector3();
     let distance=.07;
     for(let i=0;i<8;i++){
      corner.set(i&1?box.max.x:box.min.x,i&2?box.max.y:box.min.y,i&4?box.max.z:box.min.z).sub(center);
      const span=Math.max(Math.abs(corner.dot(up)),Math.abs(corner.dot(right))/camera.aspect);
      distance=Math.max(distance,corner.dot(direction)+span/slope);
     }
     camera.clearViewOffset();
     controls.target.copy(center);
     camera.position.copy(center).addScaledVector(direction,distance);
     controls.update();
     fittedEye.copy(camera.position);
     fittedTarget.copy(controls.target);
     dirty=true;
    }else if(!box.isEmpty()){const center=box.getCenter(new T.Vector3()),size=box.getSize(new T.Vector3());const w=el.clientWidth,h=el.clientHeight,mobile=w<768,landscape=w>h&&h<=600;let left=20,right=w-20,top=sim.current.studyOnly?28:mobile?175:110,bottom=h-(sim.current.studyOnly?28:170);if(s.inspectorOpen){if(landscape){right=w-335;top=100;bottom=h-125;}else if(mobile){const sheet=document.querySelector('.detail-sheet')?.getBoundingClientRect(),header=document.querySelector('.identity')?.getBoundingClientRect();top=(header?.bottom??94)+16;bottom=(sheet?.top??h*.58-139)-16;}else{right=w-370;left=w>1100?285:25;}}const availableWidth=Math.max(150,right-left),availableHeight=Math.max(40,bottom-top);camera.setViewOffset(w,h,w/2-(left+right)/2,h/2-(top+bottom)/2,w,h);const distance=Math.max(.07,Math.max(size.y*h/availableHeight,size.x*w/availableWidth/camera.aspect,size.z)/(2*Math.tan(T.MathUtils.degToRad(camera.fov/2)))*1.35);controls.maxDistance=Math.max(40,distance*2);controls.target.copy(center);const direction=s.view==='back'?new T.Vector3(0,.02,-1):s.view==='side'?new T.Vector3(1,.02,0):s.view==='front'?new T.Vector3(0,.02,1):new T.Vector3(.2,.1,1);camera.position.copy(center).add(direction.normalize().multiplyScalar(distance));controls.update();dirty=true;}
    }else if(lastIsolate){camera.clearViewOffset();fit(s.view,amount);}
    lastIsolate=isolateKey;
   }
   controls.enableRotate=amount<.8;controls.mouseButtons.LEFT=amount<.8?T.MOUSE.ROTATE:T.MOUSE.PAN;controls.touches.ONE=amount<.8?T.TOUCH.ROTATE:T.TOUCH.PAN;markers.visible=amount>.75;controls.autoRotate=s.rotate&&!s.isolate&&amount<.4&&!toolInput.isDragging();controls.autoRotateSpeed=.65;if(!toolInput.isDragging())controls.update();if(controls.autoRotate)dirty=true;
   if(ready&&pickers[skinIndex]&&amount<.002)teaching.anchor(pickers[skinIndex]!);
   if(teaching.focus(sim.current,camera,controls,amount)){inspectingBody=false;dirty=true;}
   // Hide the display plinth for plantar views, after both orbit and focus updates.
   const showStage=!studyMode&&amount<.5&&!s.isolate&&camera.position.y>.012;
   soleFill.visible=camera.position.y<=.012;
   if(platform.visible!==showStage){ground.visible=platform.visible=ring.visible=innerRing.visible=showStage;dirty=true;}
   // In reading mode the anchored markers only change with the lesson, not the camera.
   const refreshOverlay = !studyMode || lastSimulation !== sim.current || overlayReady !== ready || moving;
   const response = refreshOverlay ? teaching.update(sim.current,amount,camera,el.clientWidth,el.clientHeight) : null;
   overlayReady = ready;
   if(response){effect.target.value.fromArray(response.target.position);effect.normal.value.fromArray(response.target.normal);effect.deform.value=response.deform;effect.activity.value=response.activity;effect.mark.value=response.mark;effect.color.value.set(response.color);effect.tool.value=['needle','moxa','stone','finger','scraper','cup'].indexOf(sim.current.tool);effect.time.value=sim.current.elapsed;effect.tangent.value.set(1,0,0).applyQuaternion(teaching.root.children[1].quaternion);effect.bitangent.value.set(0,1,0).applyQuaternion(teaching.root.children[1].quaternion);}else {effect.deform.value=0;effect.activity.value=0;effect.mark.value=0;}
   if(lastSimulation!==sim.current||sim.current.running||response?.settling){dirty=true;lastSimulation=sim.current;}
   if(dirty){
    renderer.render(scene,camera);
    placePartLabel();
    names?.update(sim.current,camera,ready && amount<.002 ? pickers[skinIndex]?.geometry : undefined,el.clientWidth,el.clientHeight);
    targets=[];if(amount>.45){const hasSolid=atlas.parts.some((p,i)=>p.system!=='integumentary'&&data[i*4+3]>.5);atlas.parts.forEach((p,i)=>{if(data[i*4+3]<.5||(hasSolid&&p.system==='integumentary'))return;let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;for(let corner=0;corner<8;corner++){projected.set(p.bounds[(corner&1)?1:0][0]+data[i*4],p.bounds[(corner&2)?1:0][1]+data[i*4+1],p.bounds[(corner&4)?1:0][2]+data[i*4+2]).project(camera);const x=(projected.x+1)*el.clientWidth/2,y=(1-projected.y)*el.clientHeight/2;left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}projected.copy(centers[i]).add(new T.Vector3(data[i*4],data[i*4+1],data[i*4+2])).project(camera);if(projected.z< -1||projected.z>1)return;targets.push({index:i,x:(projected.x+1)*el.clientWidth/2,y:(1-projected.y)*el.clientHeight/2,left,right,top,bottom});});}dirty=false;}

  };animate();
  const contextLost=(e:Event)=>{e.preventDefault();onError('设备暂停了 3D 显示，请重新载入页面。');};renderer.domElement.addEventListener('webglcontextlost',contextLost);
  return()=>{zoomAction.current=null;key.shadow.dispose();disposed=true;abort.abort();cancelAnimationFrame(frame);observer.disconnect();toolInput.dispose();names?.dispose();teaching.dispose();controls.dispose();geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());scene.traverse(o=>{if(o instanceof T.Mesh&&!geometries.includes(o.geometry)){o.geometry.dispose();const ms=Array.isArray(o.material)?o.material:[o.material];ms.forEach(m=>m.dispose());}});env.dispose();tissueGrain?.dispose();partTexture.dispose();selectionTexture.dispose();markerGeometry.dispose();markerMaterial.dispose();hover.remove();teaching.label.remove();renderer.dispose();renderer.domElement.remove();};
 },[atlas]);
 return <div className="scene" ref={host}>
  {selectedPart && <span ref={partLabel} className="anatomy-part-name" data-part={selectedPart.id} role="status" hidden>
   {partNames[selectedPart.id]}
  </span>}
 </div>;
}
