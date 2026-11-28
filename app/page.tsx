import {useEffect, useMemo, useRef, useState} from 'react';
import {Bone, ChevronLeft, ChevronRight, Focus, Info, Layers3, MapPin, Minus, Plus, RotateCcw, Search, X} from 'lucide-react';
import AnatomyScene, {type CameraActions} from './scene';
import {RegionGuide, regions} from './region-guide';
import {regionPartNames} from './region-part-names';
import {publicAssetUrl} from './public-assets';
import {SYSTEMS, type Atlas, type SceneState, type SystemId, type View} from './anatomy';
import {initialSimulation, LOCATION, MERIDIANS, POINTS, STANDARD, SYSTEM_ZH, type SimulationState} from './teaching';

const defaultScene: SceneState = {
 explode: 0, visible: ['skeletal'], selected: [], isolate: false, view: 'three-quarter', rotate: false, reset: 0,
};
const atlasModes = [
 {id: 'anatomy', title: '人体解剖', description: '按系统查看人体结构', Icon: Layers3},
 {id: 'point', title: '经穴图谱', description: '查找经穴和经脉', Icon: MapPin},
 {id: 'region', title: '部位图谱', description: '按部位观察与阅读', Icon: Focus},
] as const;
type Mode = typeof atlasModes[number]['id'];

const views: {id: View; name: string}[] = [
 {id: 'front', name: '正面'}, {id: 'back', name: '背面'},
 {id: 'side', name: '侧面'}, {id: 'three-quarter', name: '斜视'},
];
const normalize = (value: string) => value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\s_\-]/g, '');
const noAction = () => {};

export default function Home() {
 const [atlas, setAtlas] = useState<Atlas | null>(null);
 const [scene, setScene] = useState(defaultScene);
 const [sim, setSim] = useState<SimulationState>({
  ...initialSimulation, studyOnly: true, pointCode: null, showPoints: false, showMeridians: false, pickMode: 'anatomy',
 });
 const [progress, setProgress] = useState(0);
 const [error, setError] = useState('');
 const [query, setQuery] = useState('');
 const [mode, setMode] = useState<Mode>('anatomy');
 const [regionIndex, setRegionIndex] = useState(0);
 const [lessonIndex, setLessonIndex] = useState(0);
 const region = regions[regionIndex];
 const lesson = region.lessons[lessonIndex];
 const inRegion = mode === 'region';
 const cameraActions = useRef<CameraActions>(null);
 const sourceDialog = useRef<HTMLDialogElement>(null);
 const panel = useRef<HTMLElement>(null);
 const acupointSearch = useRef<HTMLInputElement>(null);
 const isAnatomy = mode === 'anatomy';
 const selectedParts = useMemo(() => scene.selected.map(id => atlas?.parts.find(part => part.id === id)).filter(part => part != null), [atlas, scene.selected]);
 const point = POINTS.find(item => item.code === sim.pointCode);
 const location = point && LOCATION[point.code];
 const selectedName = scene.highlighted ? regionPartNames[scene.highlighted] : undefined;
 const results = useMemo(() => POINTS.filter(item =>
  (sim.meridianFilter === 'all' || item.meridianId === sim.meridianFilter) &&
  normalize(`${item.code} ${item.name} ${item.pinyin}`).includes(normalize(query)),
 ), [query, sim.meridianFilter]);

 useEffect(() => {
  const abort = new AbortController();
  fetch(publicAssetUrl('/models/atlas.json'), {signal: abort.signal})
   .then(response => {
    if (!response.ok) throw new Error('人体模型目录加载失败。');
    return response.json();
   })
   .then(data => setAtlas(data as Atlas))
   .catch(error => { if (error.name !== 'AbortError') setError('人体模型目录加载失败，请重新加载。'); });
  return () => abort.abort();
 }, []);

 const resetScene = (update: Partial<SceneState>) => {
  setScene(current => ({...current, ...update, reset: current.reset + 1}));
 };

 const showLesson = (nextRegion: number, nextLesson: number) => {
  const selectedLesson = regions[nextRegion].lessons[nextLesson];
  setRegionIndex(nextRegion);
  setLessonIndex(nextLesson);
  resetScene({visible: ['skeletal'], selected: selectedLesson.ids, highlighted: undefined,
   isolate: true, view: selectedLesson.view ?? 'three-quarter'});
 };

 const switchMode = (nextMode: typeof mode) => {
  if (nextMode === mode) return;
  setMode(nextMode);
  if (nextMode === 'region') showLesson(regionIndex, lessonIndex);
  else resetScene({visible: nextMode === 'anatomy' ? ['skeletal'] : ['integumentary'],
   selected: [], highlighted: undefined, isolate: false});
  const points = nextMode === 'point';
  setSim(current => ({...current, pickMode: points ? 'point' : 'anatomy',
   pointCode: null, showPoints: points}));
 };

 const selectStructure = (id: string) => {
  if (!inRegion) {
   setScene(current => ({...current, selected: [id]}));
   return;
  }
  if (lesson.ids.includes(id)) setScene(current => ({
   ...current, highlighted: current.highlighted === id ? undefined : id,
  }));
 };

 const selectPoint = (code: string, side: 1 | -1 = sim.side) => {
  if (sim.pointCode !== code) panel.current?.scrollTo({top: 0});
  const next = POINTS.find(item => item.code === code);
  setSim(current => ({...current, pointCode: code, side: next?.midline ? 1 : side, showPoints: true, focus: current.focus + 1}));
 };

 const toggleLayer = (id: SystemId) => {
  setScene(current => ({
   ...current, isolate: false, selected: [],
   visible: !current.isolate && current.visible.includes(id)
    ? current.visible.filter(system => system !== id)
    : [...(current.isolate ? [] : current.visible), id],
  }));
 };

 return <main className="study">
  <a href="#study-model" className="study-skip">跳到三维模型</a>
  <header className="study-header">
   <div className="study-brand"><span className="study-brand-icon"><Bone aria-hidden="true" size={25}/></span>
    <h1>人体 3D 图谱</h1>
   </div>
   <button className="study-button" onClick={() => sourceDialog.current?.showModal()}><Info aria-hidden="true" size={16}/>资料来源</button>
  </header>

  <nav className="study-nav" aria-label="学习内容">
   {atlasModes.map(({id, title, description, Icon}) => <button key={id} aria-pressed={mode === id}
    aria-label={title} onClick={() => switchMode(id)}>
    <span className="study-nav-icon"><Icon aria-hidden="true" size={19}/></span>
    <span className="study-nav-copy"><strong>{title}</strong><small>{description}</small></span>
   </button>)}
  </nav>

  <div className={`study-layout ${mode}-layout`}>
   <section className="study-view" id="study-model" aria-labelledby="study-model-title" tabIndex={-1}>
    <div className="study-view-heading">
     <h2 id="study-model-title">三维模型</h2>
     {inRegion ? <span>{scene.isolate ? '局部观察' : '全身定位'}</span> : <span>成人男性参考模型</span>}
    </div>
    <div className="study-stage">
     {atlas && <AnatomyScene ref={cameraActions} atlas={atlas} state={scene} simulation={sim}
      onSelect={selectStructure}
      onPoint={selectPoint} onSurface={noAction} onToolDrag={noAction}
      onProgress={setProgress} onError={setError}/>}
     {progress === 100 && !error && <div className="study-zoom" role="group" aria-label="模型缩放">
      <button aria-label="放大模型" title="放大模型" onClick={() => cameraActions.current?.zoom(1 / 1.3)}><Plus size={18}/></button>
      <button aria-label="缩小模型" title="缩小模型" onClick={() => cameraActions.current?.zoom(1.3)}><Minus size={18}/></button>
     </div>}
     {isAnatomy && progress === 100 && !error && scene.visible.length === 0 && !scene.selected.length &&
      <p className="study-empty-model">勾选解剖图层即可显示模型</p>}
     {(progress < 100 || error) && <div className="study-loading" role="status">
      <p>{error || '正在加载人体模型…'}</p>
      {error ? <button className="study-button" onClick={() => window.location.reload()}>重新加载</button> : <progress aria-label="人体模型加载进度" value={progress} max={100}/>}
     </div>}
    </div>
    <nav className="study-camera" aria-label="模型视角">
     {views.map(view => <button key={view.id} aria-pressed={scene.view === view.id}
      onClick={() => resetScene({view: view.id})}>{view.name}</button>)}
     <button onClick={() => inRegion ? resetScene({isolate: !scene.isolate}) : resetScene({isolate: false, selected: []})}>
      <RotateCcw aria-hidden="true" size={15}/>{inRegion && !scene.isolate ? '局部' : '全身'}
     </button>
    </nav>
   </section>

   <section key={mode} ref={panel} className="study-panel" id="study-panel" tabIndex={-1}
    aria-label={inRegion ? '部位与结构' : undefined} aria-labelledby={inRegion ? undefined : 'study-panel-title'}>
    {inRegion ? <>
     <div className="atlas-filters">
      <label className="study-field">身体部位
       <select value={regionIndex} onChange={event => showLesson(Number(event.target.value), 0)}>
        {regions.map((item, index) => <option key={item.name} value={index}>{item.name}</option>)}
       </select>
      </label>
      <label className="study-field">观察结构
       <select value={lessonIndex} onChange={event => showLesson(regionIndex, Number(event.target.value))}>
        {region.lessons.map((item, index) => <option key={item.title} value={index}>{item.title}</option>)}
       </select>
      </label>
     </div>
     <div className="lesson-reading">
      <div className="lesson-step">
       <span>结构 {lessonIndex + 1} / {region.lessons.length}</span>
       <div className="lesson-pager" role="group" aria-label="切换观察结构">
        <button aria-label="上一个结构" disabled={lessonIndex === 0} onClick={() => showLesson(regionIndex, lessonIndex - 1)}><ChevronLeft size={19}/></button>
        <button aria-label="下一个结构" disabled={lessonIndex === region.lessons.length - 1} onClick={() => showLesson(regionIndex, lessonIndex + 1)}><ChevronRight size={19}/></button>
       </div>
      </div>
      <div aria-live="polite" aria-atomic="true"><p>{lesson.text}</p>
       {selectedName && <p className="study-highlight">当前高亮：{selectedName}</p>}
      </div>
     </div>
     <div className="region-part-selector">
      <h3 id="region-parts-title">高亮结构</h3>
      <div className="region-parts" role="group" aria-labelledby="region-parts-title">
       {lesson.ids.map(id => <button key={id} className="study-button" aria-pressed={scene.highlighted === id}
        onClick={() => selectStructure(id)}>{regionPartNames[id]}</button>)}
      </div>
     </div>
     <RegionGuide key={region.name} region={region}/>
    </> : isAnatomy ? <>
     <div className="study-panel-heading">
      <h2 id="study-panel-title">解剖图层</h2>
      <span className="layer-status" role="status">{scene.isolate ? '单独观察中' : `已显示 ${scene.visible.length} / ${SYSTEMS.length} 层`}</span>
     </div>
     {selectedParts.length > 0 && <div className="study-detail" aria-live="polite">
      <strong>{selectedParts.length === 1 ? (regionPartNames[selectedParts[0].id] ?? selectedParts[0].name) : `已选中 ${selectedParts.length} 个结构`}</strong>
      {selectedParts.length > 1 && <ul>{selectedParts.map(part => <li key={part.id}>{regionPartNames[part.id] ?? part.name}{regionPartNames[part.id] && <small lang="en">{part.name}</small>}</li>)}</ul>}
      <button className="study-button" onClick={() => resetScene({isolate: !scene.isolate})}>{scene.isolate ? '恢复解剖层' : '单独观察'}</button>
     </div>}
     <div className="study-layers" role="group" aria-labelledby="study-panel-title">
      {SYSTEMS.map(system => <label key={system.id}>
       <input type="checkbox" checked={!scene.isolate && scene.visible.includes(system.id)} onChange={() => toggleLayer(system.id)}/>
       <span style={{background: system.color}} className="study-swatch"/>{SYSTEM_ZH[system.id]}
      </label>)}
     </div>
    </> : <>
     <div className="atlas-filters">
      <div className="study-field">
       <label id="study-panel-title" htmlFor="acupoint-search">搜索穴位</label>
       <div className="study-search">
        <Search aria-hidden="true" size={17}/>
        <input ref={acupointSearch} id="acupoint-search" type="search" name="acupoint" autoComplete="off" spellCheck={false}
         value={query} onChange={event => setQuery(event.target.value)} placeholder="穴名、拼音或编号"/>
        {query && <button className="study-button" aria-label="清空搜索" onClick={() => {
         setQuery('');
         acupointSearch.current?.focus();
        }}><X aria-hidden="true" size={16}/></button>}
       </div>
      </div>
      <label className="study-field">经脉<select name="meridian" value={sim.meridianFilter} onChange={event => {
       const meridianFilter = event.target.value;
       if (sim.pointCode) resetScene({});
       setSim(current => ({...current, meridianFilter, pointCode: null}));
      }}><option value="all">全部经脉</option>{MERIDIANS.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
     </div>
     <div className="point-options">
      <label className="study-meridian"><input type="checkbox" checked={!!sim.showMeridians} onChange={event => {
       const showMeridians = event.target.checked;
       setSim(current => ({...current, showMeridians}));
      }}/>显示经脉体表示意线</label>
      <p className="study-results-count" role="status">共 {results.length} 个经穴</p>
     </div>
     <p className="study-note">穴位坐标待专业审校，仅作体表区域示意。</p>
     {point && <div className="study-detail" aria-live="polite">
      <h3>{point.name} · {point.code}</h3><p>{point.meridian} · {point.pinyin}</p>
      <p>{location?.text ?? '定位文字请查阅标准原文。'}</p>
      {point.surfaceUnavailable && <p>该穴位未在体表模型上标记。</p>}
      <a href={STANDARD} target="_blank" rel="noreferrer">查阅经穴定位标准</a>
      {!point.midline && !point.surfaceUnavailable && <div className="study-sides">
       <button aria-pressed={sim.side === 1} onClick={() => selectPoint(point.code, 1)}>人体左侧</button>
       <button aria-pressed={sim.side === -1} onClick={() => selectPoint(point.code, -1)}>人体右侧</button>
      </div>}
     </div>}
     <ul className="study-results" aria-label="穴位搜索结果">{results.map(item => <li key={item.code}>
      <button aria-pressed={item.code === point?.code} onClick={() => selectPoint(item.code)}><strong>{item.name}</strong><span>{item.code} · {item.meridian}</span></button>
     </li>)}</ul>
     {!results.length && <p>没有匹配的穴位。</p>}
    </>}
   </section>
  </div>

  <dialog ref={sourceDialog} className="study-dialog" aria-labelledby="source-title">
   <div className="study-dialog-heading"><h2 id="source-title">资料来源与许可</h2><button className="study-button" aria-label="关闭资料来源" onClick={() => sourceDialog.current?.close()}><X aria-hidden="true" size={18}/></button></div>
   <h3>人体解剖</h3><p>模型来自 BodyParts3D，© The Database Center for Life Science，采用 CC BY 4.0 许可。模型基于成人男性参考解剖。</p>
   <a href={publicAssetUrl('/ATTRIBUTION.md')} target="_blank" rel="noreferrer">完整署名与改编记录</a>
   <h3>经穴图谱</h3><p>主要参考 GB/T 12346—2021《经穴名称与定位》。体表标记为待审校的工程坐标，经脉体表示意线按穴序分段绘制。</p>
   <a href={STANDARD} target="_blank" rel="noreferrer">查阅经穴定位标准</a>
  </dialog>
 </main>;
}
