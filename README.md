# 人体 3D 图谱

面向手机与桌面的中文人体学习网站，基于 [JICio/tcm-3d](https://github.com/JICio/tcm-3d) 改编。支持在浏览器里观察解剖结构、查询经穴，并按部位学习常见酸痛和活动恢复。

- **人体解剖**。旋转、缩放成人男性参考模型，切换 15 个解剖层，点选结构即可放大并显示中文名称。
- **经穴图谱**。按名称、拼音、编号或经脉查找 362 个经穴，可分别开关穴名和经脉体表示意线。模型坐标尚未经专业审校。
- **部位图谱**。肩颈、下背、膝部、小腿与脚踝、髋臀、肘与前臂设有三维结构观察和带来源的科普说明。
- **局域网使用**。构建后可从同一网络的手机访问，见[运行说明](LOCAL-LAN.md)。

上游项目的制作背景见 [制作过程](docs/MAKING-OF.md)，模型许可与改编记录见 [NOTICE](NOTICE) 和 [模型署名](public/ATTRIBUTION.md)。

## 人体从哪里来

本项目不是从零生成的人体，也不是从零编写的解剖查看器。

| 层次 | 来源与贡献 |
| --- | --- |
| 人体数据 | [BodyParts3D 4.0](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/desc.html)，成人男性参考解剖，CC BY 4.0 |
| 查看器 | [ashemag / Human Atlas](https://github.com/ashemag/human-atlas)，React、Three.js，MIT；保留上游Git历史 |
| JICio 上游改编 | 中文界面、穴位覆盖层和教学工具 |
| 人体 3D 图谱 | 响应式学习界面、六部位专题、33 个肩颈结构的官方参考网格细节 |
| 人机协作 | 王斗提出目标并反馈体验；基于GPT‑6的Codex参与实现、调试与验证 |

上游起点：`1c38bf35c254a891200d3cedecfd57abebe83d8d`。原始项目说明见 [README-upstream.md](README-upstream.md)，模型处理与完整署名见 [ATTRIBUTION.md](public/ATTRIBUTION.md)。代码许可与人体数据许可分别适用。

运行 `python3 scripts/anatomy_layers.py` 可核对容易混淆的图层归属。运行 `node scripts/validate-atlas.mjs` 可检查索引、全部结构的 FMA 映射及压缩包内容。归类依据见 [BodyParts3D 官方结构与组成表](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html)。

## 当前边界

**这是教学交互工程预览，尚未完成专业医学审校。**

362个经穴名称均标记 `reviewed: false`。范围是十四经穴，不包含全部经外奇穴、耳穴、头针体系。旧铜人种子经过同区域姿态适配，再吸附皮肤；这只验证几何接触，不证明标准取穴精度。龈交不显示体表标记；简化后的会阴区不用于精细取穴。

彩色经脉线按穴序分段，在分支跳转或皮肤投射失败处断开，不代表完整传统循行、深部路线或现代解剖结构。不得作为针刺路线使用。国家标准采用 GB/T 12346—2021（362穴，含 GV24+ 印堂）；[WHO 361穴目录](https://www.who.int/publications/i/item/9290611057)不含该新增编号。

部位专题提供基础解剖和日常活动科普。专题列出的就医信号用于提示何时寻求专业评估。

## 本地运行

需要 Node.js 22.13 或更高版本，无需AI密钥或账号。

```sh
git clone https://github.com/wqs111000/tcm-3d.git
cd tcm-3d
npm ci
npm run dev
```

打开 http://127.0.0.1:3016/ 。端口占用时以终端输出为准。人体资源随仓库提供，首次加载需下载模型数据。该界面运行不调用GPT‑6；GPT‑6参与的是开发过程。

```sh
npm run check
node scripts/validate-tool-drag.mjs
node scripts/validate-teaching.mjs
npm run build
```

`npm run build` 输出独立静态站点到 `dist/`。可部署到支持静态文件的主机。

`npm run build:tcm` 输出 `/3d/` 前缀资源到 `dist-tcm/`，供已有站点集成；此目录不是原JIC全站，不可用它覆盖已有网站根目录。开发服务器默认只监听本机，不用于公网生产托管。

手机竖屏可直接在模型下方勾选解剖图层，滑动图层列表可查看其余系统。部位图谱可在模型下直接选择身体部位与结构，经穴图谱可直接搜索或筛选经脉。两页均可滚动下方资料并同时看模型。使用画面右下角的加减按钮缩放，或在部位讲解旁逐个切换结构。

浏览器回归测试使用 Python Playwright 和已安装的 Chrome。启动本地站点后，在虚拟环境中安装 `playwright`，再运行：

```sh
python scripts/test-browser.py http://127.0.0.1:3016/ --screenshots /tmp/atlas-browser-check
# 验证 WebKit 时先安装对应的 Playwright 浏览器
python -m playwright install webkit
python scripts/test-browser.py http://127.0.0.1:3016/ --browser webkit
```

脚本覆盖窄屏与宽屏布局、三维交互、经穴查找、六个部位的模型联动，以及模型目录加载失败后的重试。

## 一起来做

欢迎中医教师、解剖学与医学可视化研究者、前端和3D开发者、设计师及学习者参与。

优先方向：逐穴专业校核、体表标志与体位、可访问性、移动端交互、模型性能、工具外观与教学文案。提出定位修正时请给标准版本、条款与适用体位。

遇到问题可 [提交 Issue](https://github.com/JICio/tcm-3d/issues)，也欢迎到 **[discord.gg/jic](https://discord.gg/jic)** 展示你的改进、讨论教学用法、一起完成下一次迭代。

## 许可

- 应用代码：[MIT](LICENSE)，保留ashemag原版权声明；JIC改编同以MIT发布。
- BodyParts3D数据：[CC BY 4.0](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html)，© The Database Center for Life Science。
- 外部标准、论文与第三方依赖保留各自权利；代码MIT许可不覆盖它们。

## 全量数据维护

`data/legacy-meridians.mjs` 保存旧铜人原始种子；`scripts/expand-meridians.mjs` 扩展目录并保留原30点局部修正。更新坐标或教学皮肤变形后，运行 `node scripts/bake-meridian-surface.mjs`，再运行验证脚本。预计算结果包含皮肤三角面索引及26条左右/中线显示路径，页面加载时直接复用。算法不能替代教师逐穴校核。
