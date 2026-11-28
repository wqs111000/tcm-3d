# Anatomy data attribution

BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International.

- License: https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html (updated 2025-02-27)
- Dataset: https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html
- License terms: https://creativecommons.org/licenses/by/4.0/
- Source geometry: `isa_BP3D_4.0_obj_99.zip`, BodyParts3D 4.0.
- English names and relationships: IS-A and PART-OF concept, element, and inclusion tables from the same archive.
- Publication: Mitsuhashi et al. (2009), BodyParts3D: 3D structure database for anatomical concepts. https://doi.org/10.1093/nar/gkn613

Adaptations: axes and units converted from millimeters/Z-up to meters/Y-up; translated to rest at the stage; geometry simplified using meshoptimizer with 0.2% relative error limit per structure; normals quantized to signed 16-bit; packed into binary chunks; curated display system groupings and colors. The source contains 2,234 individual OBJ meshes; all remain represented. The combined hierarchy contains 3,432 named FMA concepts, which may reference multiple meshes. Original source identity is preserved in the manifest.

Local learning edition: 33 shoulder and cervical meshes use the topology and normals from the official BodyParts3D 4.0 IS-A OBJ archive without the viewer's second simplification pass. The same axis and unit conversion and signed 16-bit normal storage apply. The subscapularis is grouped with muscle. The rest of the atlas, including the skin mesh used by the acupoint layer, retains its existing geometry. This change improves visual fidelity to the reference meshes. It does not establish clinical accuracy. See `scripts/restore-shoulder-detail.py` for the import.

本地解剖图层使用 FMA 概念与构成网格清单归类。心腔、瓣膜、心壁和乳头肌归入心脏，冠状血管按动脉和静脉分别显示。感觉器官展示眼球、眼睑、泪器与外耳。口腔的牙齿与牙龈归入消化系统，鼻软骨与喉软骨归入呼吸系统。导入器与校验命令共用 `scripts/anatomy_layers.py` 中的归类规则。

Source OBJ comments mention an older CC BY-SA 2.1 Japan license. The official current database license linked above supersedes that legacy text and explicitly permits redistribution and adaptation under CC BY 4.0.

BodyParts3D represents an adult male reference anatomy based on TARO MRI and anatomical illustration refinements. It is not a complete model of every possible human anatomical structure or variation. This interface is educational and is not a clinical tool.

## Historical assets (not included in the current release)

Earlier repository revisions included female reference anatomy: Kristen Browne and Heidi Schlehlein, Human Reference Atlas / HuBMAP, *3D Reference Organ Set for Female v1.5* (2023). CC BY 4.0. Geometry adapted for this viewer.

- Source DOI: https://doi.org/10.48539/HBM352.BTSQ.586
- Dataset: https://lod.humanatlas.io/ref-organ/united-female/v1.5
- Original GLB: https://cdn.humanatlas.io/digital-objects/ref-organ/united-female/v1.5/assets/3d-vh-f-united.glb
- License: https://creativecommons.org/licenses/by/4.0/

Adaptations: translated native meter/Y-up coordinates onto the stage, coincident vertices welded and source normals averaged, geometry simplified with a 0.2% per-structure relative error bound, and normals quantized. Colors and display systems are curated for this interface. All 888 source meshes are represented, with 1,073 source nodes available as selectable individual or compound concepts.

This is a reference assembly with whole-body surface and selected organs, including female reproductive anatomy. Its skeleton and muscle coverage is partial. It is not a complete model of every human structure or a single-person scan. Eight placenta/umbilical structures are classified under Pregnancy reference and hidden by default.

## 中医教学台的代码适配

头皮取穴展示隐藏独立头发网格（FJ2813），露出原有头皮及其穴位标记；原始模型资产不变。

本地中医教学界面基于 ashemag / Human Atlas（MIT）改编。原始代码版权声明和许可全文见 [CODE-LICENSE.txt](CODE-LICENSE.txt)，代码来源：https://github.com/ashemag/human-atlas 。

本项目新增中文界面、穴位工程覆盖层、六种工具几何、肤色/程序纹理、皮肤接触反应示意及教学控制。上述视觉适配没有完成医学逐穴定位校核，也没有改变人体数据的独立 CC BY 4.0 许可。

2026-09-07：增加十四经穴目录与分段体表经脉示意。种子坐标来自本项目旧 PressPoints 铜人，经区域参考适配及几何吸附；未经医学逐穴审核。课堂体表移除男性外生殖器区域的原表面及独立阴毛网格，以与边界连接的平滑皮肤曲面替换，并重新计算浮点法线，原始模型资产保持不变；简化区域不用于精细解剖或取穴。龈交仅收录目录，不放置外皮肤标记。

## 穴位坐标的来源与权利

十四经穴的三维坐标种子（`data/legacy-meridians.mjs`）由 JIC 在早前的 PressPoints 铜人项目中自行标定：在人体模型表面由人工目测点取，并非从任何第三方穴位数据集、商业素材或开源坐标表复制而来。权利归属 © JIC contributors，随本项目以 MIT 发布。

`app/teaching-points.json` 中的最终位置由上述种子经区域参考适配与几何吸附生成，每条记录的 `positionProvenance` 字段说明该点参照了 BodyParts3D 的哪些骨性或肌性标志。参照解剖模型定位这一行为不使 BodyParts3D 的 CC BY 4.0 许可扩展到坐标本身；模型几何文件的许可见本文件开头。

穴位名称与编号采用 GB/T 12346—2021（362 穴，含 GV24+ 印堂）。标准文本本身的权利归属发布机构，本项目仅使用其名称与编号体系。

全部坐标标记 `reviewed: false`，是教学显示用的工程值，未经执业医师逐穴校核，不代表标准取穴精度。复用者请保留这一限制说明。

## 中文结构名称

本地中文名称表取自 [undergravity/human-atlas 的中英术语表](https://github.com/undergravity/human-atlas/blob/main/app/dict.json)，按本图谱的结构编号匹配，沿用部位课程名称，并订正了部分眼球、血管和足部结构译名。原项目采用 [MIT 许可](https://github.com/undergravity/human-atlas/blob/main/LICENSE)。
