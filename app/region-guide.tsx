import {useEffect, useRef, useState} from 'react';
import {X} from 'lucide-react';
import type {View} from './anatomy';

type Lesson = {title: string; ids: string[]; text: string; view?: View};
type Source = {label: string; url: string};
type Region = {
 name: string;
 lessons: Lesson[];
 context: string;
 massage: string;
 activity: string;
 seekCare: string;
 sources: Source[];
};

const regions: Region[] = [
 {
  name: '肩颈',
  lessons: [
   {title: '肩部骨架', ids: ['FJ3237', 'FJ3262', 'FJ3279'], text: '比较锁骨、肩胛骨和肱骨的位置。抬臂时，肩胛骨也会参与运动。'},
   {title: '肩袖肌群', ids: ['FJ1500M', 'FJ1504M', 'FJ1506M', 'FJ1508M'], text: '冈上肌、冈下肌、小圆肌和肩胛下肌及其肌腱共同组成肩袖，参与稳定肩关节。', view: 'back'},
   {title: '三角肌', ids: ['FJ1467M', 'FJ1468M', 'FJ1513M'], text: '三角肌覆盖肩部外侧，不同部分参与抬臂、前举和后伸。'},
   {title: '斜方肌', ids: ['FJ1520M', 'FJ1521M', 'FJ1554M'], text: '斜方肌连接颈背与肩带，参与肩胛骨的上提、内收和旋转。', view: 'back'},
   {title: '颈椎', ids: ['FJ3176', 'FJ3177', 'FJ3161', 'FJ3164', 'FJ3167', 'FJ3170', 'FJ3172'], text: '比较七节颈椎。最上方的两节叫寰椎和枢椎。'},
  ],
  context: '久坐或长时间保持同一姿势后，肩颈可能感到僵硬。肩部疼痛的来源也可能在关节、肌腱或颈部。',
  massage: '无外伤的轻微肌肉酸紧，可用手掌轻揉肩背的肌肉。避开颈前、颈侧和脊柱骨突，出现刺痛、麻木或头晕就停下。',
  activity: '先换姿势、短走动，尝试舒适范围内轻轻转头或活动肩部。侧平举涉及三角肌与肩袖，肩外旋涉及冈下肌和小圆肌，划船涉及肩胛周围肌群。',
  seekCare: '外伤后抬不起手臂或出现新的麻木、无力，应尽快就医。肩痛同时伴胸部压迫感、气短或出汗，应立即求助急救。',
  sources: [
   {label: 'NHS 颈痛', url: 'https://www.nhs.uk/symptoms/neck-pain-and-stiff-neck/'},
   {label: 'MedlinePlus 肩痛', url: 'https://medlineplus.gov/ency/article/003171.htm'},
   {label: 'AAOS 肩部活动', url: 'https://www.orthoinfo.org/bodypart/shoulder/rotator-cuff-and-shoulder-conditioning-program/'},
  ],
 },
 {
  name: '下背',
  lessons: [
   {title: '腰椎', ids: ['FJ3157', 'FJ3159', 'FJ3162', 'FJ3165', 'FJ3168'], text: '五块腰椎位于胸椎和骶骨之间。切到侧面可以观察椎体与后方骨突的相对位置。', view: 'side'},
   {title: '腰背肌', ids: ['FJ1527', 'FJ1527M', 'FJ1535', 'FJ1535M'], text: '腰髂肋肌和胸最长肌是竖脊肌的一部分，位于脊柱两侧。', view: 'back'},
  ],
  context: '下背部酸痛有多种原因。用模型认识腰椎与周围肌肉的位置即可，单凭酸痛位置很难确定具体组织。',
  massage: '无外伤、无腿麻腿弱的轻微酸紧，可轻揉脊柱两旁的肌肉。避开正中的骨突，放射到腿部或越按越痛就停下。',
  activity: '在能耐受的范围内保持日常活动，先从短距离步行和经常换姿势开始，再逐渐恢复平时的活动量。避免长时间卧床。',
  seekCare: '若出现会阴麻木、新发大小便控制异常，或双腿麻木无力，应立即急诊。严重事故后出现腰痛也需急诊评估。',
  sources: [{label: 'NHS 下背痛', url: 'https://www.nhs.uk/conditions/back-pain/'}],
 },
 {
  name: '膝部',
  lessons: [
   {title: '膝部骨骼', ids: ['FJ3259', 'FJ3275', 'FJ3282'], text: '观察左侧股骨下端、胫骨上端和位于膝前的髌骨。可双指放大膝部。', view: 'front'},
   {title: '大腿前侧肌群', ids: ['FJ1433M', 'FJ1441M', 'FJ1442M', 'FJ1443M'], text: '股四头肌位于大腿前侧，参与伸直膝关节。', view: 'front'},
  ],
  context: '下蹲、上下楼或运动后的膝痛可能有不同来源。肿胀、卡住和打软腿是就医时值得说明的线索。',
  massage: '若只是大腿前侧的轻微肌肉酸紧，可轻揉这一区域。避开髌骨、膝窝，以及红、热、肿或刚受伤的部位。',
  activity: '先减少会加重不适的负荷，比如跑跳或久站。症状缓解且能承重后，可从轻柔屈伸及短距离平地走路逐步恢复。',
  seekCare: '膝部无法承重或活动、明显肿胀变形、卡住或反复打软腿，应尽快就医。关节红热并伴发热或寒战也需及时就医。',
  sources: [{label: 'NHS 膝痛', url: 'https://www.nhs.uk/symptoms/knee-pain/'}],
 },
 {
  name: '小腿与脚踝',
  lessons: [
   {title: '小腿后侧肌群', ids: ['FJ1394M', 'FJ1397M', 'FJ1437M'], text: '左侧腓肠肌和比目鱼肌位于小腿后侧，参与踮脚和步行时的蹬地。', view: 'back'},
   {title: '跟腱与跟骨', ids: ['FJ1405M', 'FJ3256'], text: '跟腱把小腿后侧肌肉的力量传到跟骨。切到侧面可观察跟腱的走向。', view: 'side'},
  ],
  context: '运动后的小腿肌肉酸紧与突然拉伤可能表现不同。突然的锐痛、肿胀或走路明显困难应先评估。',
  massage: '仅在确认是日常活动后的轻微肌肉酸紧、没有肿热或外伤时，可浅揉小腿后侧。新拉伤初期避免按摩。单侧小腿新发肿痛、发热或发红时不要揉按。',
  activity: '如无下方警讯，且症状正在缓解，可先轻轻上下活动脚踝，再逐步恢复短距离步行。待力量、活动范围和走路能力恢复后，再考虑跑跳。',
  seekCare: '单侧小腿新发肿痛、发热或发红，应尽快就医排查血栓。若同时气短或胸痛，应立即求助急救。受伤时有爆裂感且随后难以蹬地，应尽快评估跟腱。',
  sources: [
   {label: 'NHS 小腿拉伤', url: 'https://www.hey.nhs.uk/patient-leaflet/soft-tissue-injury-calf-strain/'},
   {label: 'NHS 深静脉血栓', url: 'https://www.nhs.uk/conditions/deep-vein-thrombosis-dvt/'},
   {label: 'NHS 扭伤与拉伤', url: 'https://www.nhs.uk/conditions/sprains-and-strains/'},
  ],
 },
 {
  name: '髋臀',
  lessons: [
   {title: '髋关节骨架', ids: ['FJ3288', 'FJ3259'], text: '左侧髋臼位于髋骨外侧，容纳股骨头。旋转模型可观察这个球窝关节的位置关系。'},
   {title: '臀肌', ids: ['FJ1418M', 'FJ1419M', 'FJ1420M'], text: '左侧臀大肌参与髋伸展，臀中肌和臀小肌参与髋外展，并在单腿支撑时帮助稳定骨盆。', view: 'back'},
  ],
  context: '髋部不适可能出现在腹股沟、髋外侧或臀部。用图谱认识这些区域，不能仅凭位置判断是关节还是周围肌腱引起的疼痛。',
  massage: '无外伤的轻微臀肌酸紧，可用手掌轻揉臀部肌肉。避开明显红、热、肿的区域。疼痛向腿部扩散或出现麻木时停下。',
  activity: '在能承重、没有急性警讯的情况下，可先在平地短距离走动。暂时减少引起疼痛的长距离步行、负重或过深的蹲坐，舒适后再逐步恢复。',
  seekCare: '跌倒后髋痛剧烈、不能承重或走路，应立即急诊。突然出现严重髋痛，或关节红热肿胀并伴发热，也需尽快就医。',
  sources: [{label: 'NHS 成人髋痛', url: 'https://www.nhs.uk/symptoms/hip-pain/'}],
 },
 {
  name: '肘与前臂',
  lessons: [
   {title: '肘部骨架', ids: ['FJ3262', 'FJ3277', 'FJ3286'], text: '左侧肱骨在肘部与尺骨和桡骨相接。屈伸肘部与翻转手掌时，这些结构的作用不同。'},
   {title: '前臂外侧肌群', ids: ['FJ1487M', 'FJ1489M', 'FJ1490M'], text: '肱桡肌参与屈肘，桡侧腕长伸肌和短伸肌参与伸腕。点选模型可查看单块肌肉。', view: 'front'},
  ],
  context: '反复握持、提物或伸腕时，肘外侧与前臂可能酸痛。活动时的疼痛只是线索，单凭症状无法确定是否为网球肘。',
  massage: '无外伤、无红肿的轻微前臂肌肉酸紧，可轻揉肌腹。避开肘尖、肘内侧以及明显压痛的骨性突起。出现麻刺感时停下。',
  activity: '适当减少反复用力握持和提重物，尝试在舒适范围内轻柔地弯曲和伸直手肘。日常活动耐受后，再逐步恢复原有负荷。',
  seekCare: '外伤后肘部变形、剧痛或明显无法活动，应尽快就医。关节突然红热肿胀且伴发热，也应尽快就医。',
  sources: [
   {label: 'NHS 网球肘', url: 'https://www.nhs.uk/conditions/tennis-elbow/'},
   {label: 'NHS 扭伤与拉伤', url: 'https://www.nhs.uk/conditions/sprains-and-strains/'},
   {label: 'NHS 感染性关节炎', url: 'https://www.nhs.uk/conditions/septic-arthritis/'},
  ],
 },
];

export function RegionGuide({open, onClose, onShow}: {
 open: boolean;
 onClose: () => void;
 onShow: (lesson: Lesson, region: string) => void;
}) {
 const dialog = useRef<HTMLDialogElement>(null);
 const [regionIndex, setRegionIndex] = useState(0);
 const [lessonIndex, setLessonIndex] = useState(0);
 const region = regions[regionIndex];
 const lesson = region.lessons[lessonIndex];

 useEffect(() => {
  const element = dialog.current;
  if (open && !element?.open) element?.showModal();
  if (!open && element?.open) element.close();
 }, [open]);

 const close = () => {
  dialog.current?.close();
  onClose();
 };

 return <dialog ref={dialog} className="study-dialog region-guide" aria-labelledby="region-title" onCancel={event => {
  event.preventDefault();
  close();
 }}>
  <div className="study-dialog-heading">
   <h2 id="region-title">酸痛与恢复</h2>
   <button className="study-button" type="button" onClick={close} aria-label="关闭专题"><X aria-hidden="true" size={20}/></button>
  </div>
  <div className="study-options region-selector" role="group" aria-label="选择部位">
   {regions.map((item, index) => <button key={item.name} aria-pressed={index === regionIndex} onClick={() => {
    setRegionIndex(index);
    setLessonIndex(0);
   }}>{item.name}</button>)}
  </div>
  <h3>在 3D 中认识{region.name}</h3>
  <div className="study-options" role="group" aria-label="选择解剖结构">
   {region.lessons.map((item, index) => <button key={item.title} aria-pressed={index === lessonIndex}
    onClick={() => setLessonIndex(index)}>{item.title}</button>)}
  </div>
  <div className="study-detail">
   <p>{lesson.text}</p>
   <button className="study-button study-primary" onClick={() => {
    close();
    onShow(lesson, region.name);
   }}>在 3D 中观察{lesson.title}</button>
  </div>
  <h3>认识酸痛</h3><p>{region.context}</p>
  <div className="study-note region-note"><h3>什么时候就医</h3><p>{region.seekCare}</p>
   <p>症状加重、反复或一直没有改善时，建议由医生或物理治疗师评估。</p>
  </div>
  <h3>轻柔按摩</h3><p>{region.massage}</p>
  <h3>逐步恢复活动</h3><p>{region.activity}</p>

  <p>按摩对部分疼痛可能有短期缓解作用。目前证据不足以支持用按摩修复肌腱、关节或其他受损组织。</p>
  <ul className="region-sources">
   {[...region.sources, {label: 'NCCIH 按摩的证据与风险', url: 'https://www.nccih.nih.gov/health/massage-therapy-what-you-need-to-know'}].map(source =>
    <li key={source.url}><a href={source.url} target="_blank" rel="noreferrer">{source.label}</a></li>,
   )}
  </ul>
 </dialog>;
}
