import {useEffect, useMemo, useRef, useState} from 'react';
import {Activity, Box, Info, Layers3, MapPin, RotateCcw, X} from 'lucide-react';
import AnatomyScene from './scene';
import {RegionGuide} from './region-guide';
import {regionPartNames} from './region-part-names';
import {publicAssetUrl} from './public-assets';
import {SYSTEMS, type Atlas, type SceneState, type SystemId, type View} from './anatomy';
import {initialSimulation, LOCATION, MERIDIANS, POINTS, STANDARD, SYSTEM_ZH, type SimulationState} from './teaching';

const defaultScene: SceneState = {
 explode: 0, visible: ['skeletal'], selected: [], isolate: false, view: 'three-quarter', rotate: false, reset: 0,
};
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
 const [regionOpen, setRegionOpen] = useState(false);
 const [activeLesson, setActiveLesson] = useState('');
 const sourceDialog = useRef<HTMLDialogElement>(null);
 const modelSection = useRef<HTMLElement>(null);
 const isAnatomy = sim.pickMode === 'anatomy';
 const selectedParts = useMemo(() => scene.selected.map(id => atlas?.parts.find(part => part.id === id)).filter(part => part != null), [atlas, scene.selected]);
 const point = POINTS.find(item => item.code === sim.pointCode);
 const location = point && LOCATION[point.code];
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

 const switchMode = (mode: 'anatomy' | 'point') => {
  setActiveLesson('');
  resetScene({visible: mode === 'anatomy' ? ['skeletal'] : ['integumentary'], selected: [], isolate: false});
  setSim(current => ({...current, pickMode: mode, pointCode: null, showPoints: mode === 'point'}));
 };

 const selectPoint = (code: string, side: 1 | -1 = sim.side) => {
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
   <div className="study-brand"><span className="study-brand-icon"><Box aria-hidden="true" size={25}/></span>
    <div><h1>人体 3D 图谱</h1><p>学习人体结构、经穴与运动恢复</p></div>
   </div>
   <button className="study-button" onClick={() => sourceDialog.current?.showModal()}><Info aria-hidden="true" size={16}/>资料来源</button>
  </header>

  <nav className="study-nav" aria-label="学习内容">
   <button aria-pressed={isAnatomy && !regionOpen} onClick={() => switchMode('anatomy')}><Layers3 aria-hidden="true" size={16}/>人体解剖</button>
   <button aria-pressed={!isAnatomy && !regionOpen} onClick={() => switchMode('point')}><MapPin aria-hidden="true" size={16}/>经穴图谱</button>
   <button aria-haspopup="dialog" onClick={() => setRegionOpen(true)}><Activity aria-hidden="true" size={16}/>酸痛与恢复</button>
  </nav>

  <div className="study-layout">
   <section className="study-view" id="study-model" aria-label="人体三维模型" ref={modelSection} tabIndex={-1}>
    <div className="study-view-heading"><h2>三维模型</h2><span>{activeLesson && scene.isolate ? activeLesson : isAnatomy ? '解剖视图' : '经穴视图'}</span></div>
    <div className="study-stage">
     {atlas && <AnatomyScene atlas={atlas} state={scene} simulation={sim}
      onSelect={id => setScene(current => ({...current, selected: [id]}))}
      onPoint={selectPoint} onSurface={noAction} onToolDrag={noAction}
      onProgress={setProgress} onError={setError}/>}
     {(progress < 100 || error) && <div className="study-loading" role="status">
      <p>{error || '正在加载人体模型…'}</p>
      {error ? <button className="study-button" onClick={() => window.location.reload()}>重新加载</button> : <progress aria-label="人体模型加载进度" value={progress} max={100}/>}
     </div>}
    </div>
    <nav className="study-camera" aria-label="模型视角">
     {views.map(view => <button key={view.id} aria-pressed={scene.view === view.id}
      onClick={() => resetScene({view: view.id})}>{view.name}</button>)}
     <button onClick={() => resetScene({isolate: false, selected: []})}><RotateCcw aria-hidden="true" size={15}/>全身</button>
    </nav>
    <p className="study-help">拖动旋转 · 双指或滚轮缩放 · 成人男性参考模型</p>
    {activeLesson && scene.isolate && <div className="study-lesson"><span>{activeLesson}</span><button className="study-button" onClick={() => setRegionOpen(true)}>返回专题</button></div>}
   </section>

   <section className="study-panel" aria-label={isAnatomy ? '解剖结构' : '穴位索引'}>
    {isAnatomy ? <>
     <h2>解剖结构</h2>
     {selectedParts.length > 0 ? <div className="study-detail">
      <strong>{selectedParts.length === 1 ? (regionPartNames[selectedParts[0].id] ?? selectedParts[0].name) : `已选中 ${selectedParts.length} 个结构`}</strong>
      {selectedParts.length > 1 && <ul>{selectedParts.map(part => <li key={part.id}>{regionPartNames[part.id] ?? part.name}{regionPartNames[part.id] && <small lang="en">{part.name}</small>}</li>)}</ul>}
      <button className="study-button" onClick={() => resetScene({isolate: !scene.isolate})}>{scene.isolate ? '恢复解剖层' : '单独观察'}</button>
     </div> : <p className="study-help">选择解剖层，或点按模型查看结构名称。</p>}
     <div className="study-layers">
      {SYSTEMS.map(system => <label key={system.id}>
       <input type="checkbox" checked={!scene.isolate && scene.visible.includes(system.id)} onChange={() => toggleLayer(system.id)}/>
       <span style={{background: system.color}} className="study-swatch"/>{SYSTEM_ZH[system.id]}
      </label>)}
     </div>
    </> : <>
     <h2>经穴图谱</h2>
     <p className="study-note">模型坐标尚未经专业审校，仅用于认识穴名、经脉和大致区域。</p>
     {point && <div className="study-detail" aria-live="polite">
      <h3>{point.name} · {point.code}</h3><p>{point.meridian} · {point.pinyin}</p>
      <p>{location?.text ?? '定位文字请查阅标准原文。'}</p>
      {point.surfaceUnavailable && <p>该穴位未在体表模型上标记。</p>}
      <a href={STANDARD} target="_blank" rel="noreferrer">查阅经穴定位标准</a>
      {!point.midline && !point.surfaceUnavailable && <div className="study-sides">
       <button aria-pressed={sim.side === 1} onClick={() => selectPoint(point.code, 1)}>人体左侧</button>
       <button aria-pressed={sim.side === -1} onClick={() => selectPoint(point.code, -1)}>人体右侧</button>
      </div>}
      {!point.surfaceUnavailable && <a className="study-return" href="#study-model">查看模型 ↑</a>}
     </div>}
     <label className="study-field">搜索穴位<input type="search" name="acupoint" autoComplete="off" spellCheck={false} value={query} onChange={event => setQuery(event.target.value)} placeholder="例如肩井、jianjing 或 GB21…"/></label>
     <label className="study-field">经脉<select name="meridian" value={sim.meridianFilter} onChange={event => {
      const meridianFilter = event.target.value;
      setSim(current => ({...current, meridianFilter, pointCode: null}));
     }}><option value="all">全部经脉</option>{MERIDIANS.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
     <label className="study-meridian"><input type="checkbox" checked={!!sim.showMeridians} onChange={event => {
      const showMeridians = event.target.checked;
      setSim(current => ({...current, showMeridians}));
     }}/>显示经脉体表示意线</label>
     <ul className="study-results" aria-label="穴位搜索结果">{results.map(item => <li key={item.code}>
      <button aria-pressed={item.code === point?.code} onClick={() => selectPoint(item.code)}><strong>{item.name}</strong><span>{item.code} · {item.meridian}</span></button>
     </li>)}</ul>
     {!results.length && <p>没有匹配的穴位。</p>}
    </>}
   </section>
  </div>

  <RegionGuide open={regionOpen} onClose={() => setRegionOpen(false)} onShow={(lesson, region) => {
   setSim(current => ({...current, pickMode: 'anatomy', pointCode: null, showPoints: false}));
   resetScene({visible: ['skeletal', 'muscular', 'connective'], selected: lesson.ids, isolate: true, view: lesson.view ?? 'three-quarter'});
   setActiveLesson(`${region} · ${lesson.title}`);
   modelSection.current?.focus({preventScroll: true});
   const top = modelSection.current?.getBoundingClientRect().top ?? 0;
   if (top < 0 || top >= window.innerHeight) modelSection.current?.scrollIntoView({block: 'start'});
  }}/>

  <dialog ref={sourceDialog} className="study-dialog" aria-labelledby="source-title">
   <div className="study-dialog-heading"><h2 id="source-title">资料来源与许可</h2><button className="study-button" aria-label="关闭资料来源" onClick={() => sourceDialog.current?.close()}><X aria-hidden="true" size={18}/></button></div>
   <h3>人体解剖</h3><p>模型来自 BodyParts3D，© The Database Center for Life Science，采用 CC BY 4.0 许可。模型基于成人男性参考解剖。</p>
   <a href={publicAssetUrl('/ATTRIBUTION.md')} target="_blank" rel="noreferrer">完整署名与改编记录</a>
   <h3>经穴图谱</h3><p>主要参考 GB/T 12346—2021《经穴名称与定位》。体表标记为待审校的工程坐标，经脉体表示意线按穴序分段绘制。</p>
   <a href={STANDARD} target="_blank" rel="noreferrer">查阅经穴定位标准</a>
  </dialog>
 </main>;
}
