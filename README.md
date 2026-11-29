# ColorCard · 科研配色速查与 Excel 科研绘图工具

一个**纯前端、零外部依赖、离线可用**的科研论文配色速查与数据绘图工作台。支持快速挑选顶刊与色盲友好配色、上传 Excel/CSV 数据绘制出版级科研图表、渲染 LaTeX 数学公式、一键导出多语言绘图代码及高清多格式图像。

---

## 核心功能

### 1. 科研配色方案库（39 套内置方案）
数据定义于 [src/data/palettes.js](src/data/palettes.js)，涵盖四大科研常用类别：
- **定性分类**：Nature (NPG)、Science (AAAS)、The Lancet、NEJM、JAMA、JCO、Okabe-Ito、Paul Tol Bright / Muted、IBM Design Colorblind、Tableau 10、Cell / Bio-Cluster、Analogous Cerulean、Jungle Teal & Indigo、Analogous Magenta、Tetra OkLab Nature。
- **连续渐变**：Viridis、Plasma、Cividis、Mako、Rocket、YlGnBu、Academic Blues、Tropical Forest Ramp、Tetra OKLCH Ocean。
- **发散对比**：RdBu、Coolwarm (Moreland)、Vik (Crameri)、BrBG、PiYG、Tetra Horizon (Phase/Diverging)、Tetra Earth Geo。
- **论文框图**：Nature Reviews Pastel、Academic Slate & Accent、BioSchematic Soft、Mineral & Earth、Morandi Blue & Ochre、Botanical Sage & Blush、Tetra Pastel Schematic。

### 2. 快速筛选、3 秒场景速配与视觉安全检查
- 支持按类别、关键词 / 期刊名 / HEX 色号检索、`仅色盲友好` 筛选以及统一提取指定颜色数量（3–10 色）。
- **⚡ 场景速配**：选择图表类型与所需色数即可自动推荐最优科研方案。
- **实时图表预览与无障碍检查**：支持柱状图、折线图、散点图、热力图、机理框图五类 SVG 预览；支持 **白底论文 / 深色汇报** 切换，以及 **正常视觉 / 绿色盲 / 红色盲 / 蓝色盲 / 黑白打印（灰度）** 实时模拟。

### 3. 📊 Excel 数据导入与科研绘图工作台
- **数据解析**：基于浏览器原生能力零依赖解析 `.xlsx`、`.xlsm`（支持多工作表切换）以及 `.csv`、`.tsv`（支持 UTF-8 / GBK 自动识别）。*注：若为旧版二进制 `.xls` 文件，请在 Excel/WPS 中另存为 `.xlsx` 或 `.csv` 后上传。*
- **灵活映射**：支持指定 X 轴列、多选 Y 轴列（多系列对比），并支持长表分组列（Group）与误差棒列（Error）。
- **智能配色匹配**：点击 **「✨ 自动匹配科研配色」** 或切换图型（分组柱状图 / 多组折线图 / 散点分布图 / 热力矩阵图 / 箱线分布图）时，自动从配色库挑选最合适的学术配色。
- **出版级细节全手动精调**：
  - 图表主标题、X/Y 轴标题
  - X/Y 轴范围（`Min` / `Max`）、期望刻度数、自定义 X 轴刻度标签与旋转角度（`0° / 30° / 45°`）
  - 刻度朝向（向内 `in` / 向外 `out`）、框线风格（L 型半框 / 全封闭方框）、辅助网格、图例位置、数据标签开关及小数精度
  - **字体与字号修改**：支持切换 Arial、Times New Roman、Calibri、微软雅黑、Consolas 等字体及独立设置标题/轴题/刻度/数据标签字号
  - **LaTeX 公式渲染**：支持在标题、坐标轴及图例中使用 `$...$`（如 `$R^2$`、`$\Delta T\ (^\circ\text{C})$`、`$\mu\text{g/mL}$`、`$\alpha + \beta_1$`、`$\text{CO}_2$`），直接以原生 SVG `<tspan>` 渲染，不依赖外部 CDN 且导出位图不失真。
- **多格式图像下载 & 代码同步导出**：
  - **图像格式**：`SVG`（矢量）、`PNG`（300 DPI 高清）、`JPG`、`WebP`、`PDF`。
  - **代码格式**：实时同步当前数据、配色与全部坐标轴设置，生成可运行代码，支持 **Python (Matplotlib)**、**R (ggplot2)**、**MATLAB**、**LaTeX (TikZ / PGFPlots)** 与 **HEX / 配置 JSON**，支持一键复制与下载脚本文件。

### 4. 自定义工坊 & 本地 IndexedDB 持久化
- **🎨 自定义与渐变工坊**：支持 **OKLab 感知均匀双端/三端渐变插值** 与 **主色一键和谐配色生成**（类比色、互补对比、三角平衡、同色阶梯）。
- **IndexedDB 存储与 JSON 备份**：
  - 方案与收藏保存在浏览器 `IndexedDB`（`ColorCardDB`）中，并自动迁移旧版 `localStorage` 数据。
  - 支持手动 **导入 / 导出 `.json` 备份**；开启「关闭时自动保存 JSON」且会话内发生修改时，离开/关闭页面会自动导出备份；在 `http://localhost` 下使用 Chrome/Edge 时还可通过 **「🔗 绑定本地文件」** 实现修改与关闭时静默覆写。

---

## 目录结构

```text
ColorCard/
├── index.html                  # 应用入口页（兼容离线直接打开与 GitHub Pages）
├── README.md                   # 项目说明文档
├── LICENSE                     # MIT 开源协议
├── .gitignore                  # Git 忽略规则（含本地备份 colorcard-backup*.json）
├── .prettierrc                 # 代码格式化配置
├── assets/
│   └── css/
│       └── styles.css          # 全局与工作台样式表
└── src/
    ├── app.js                  # 主应用控制器（方案库、场景速配、工坊、模式切换）
    ├── data/
    │   └── palettes.js         # 39 套学术科研配色数据集
    ├── storage/
    │   └── db.js               # IndexedDB 持久化与 JSON 备份层
    ├── utils/
    │   ├── excel-parser.js     # 零依赖 Excel (.xlsx/.xlsm) & CSV/TSV 解析器
    │   └── svg-latex.js        # SVG 原生 LaTeX 公式渲染器 ($...$)
    └── plotter/
        ├── exporter.js         # 多格式图像下载 (SVG/PNG/JPG/WebP/PDF) & 代码生成
        └── plotter.js          # Excel 科研绘图工作台与 SVG 渲染引擎
```

---

## 快速使用

- **方式一（离线直接打开）**：直接用现代浏览器打开根目录的 `index.html` 即可使用全部功能。
- **方式二（推荐，支持绑定本地 JSON 文件）**：在项目根目录启动本地静态 HTTP 服务，例如：

```bash
python -m http.server 8765
```

然后在浏览器访问 `http://localhost:8765/`。

---

## 参考与致谢

本项目内置的配色数据与色彩算法灵感参考自以下公开学术资源与开源工具：
- 期刊与学术标准配色：`ggsci` (NPG / AAAS / Lancet / NEJM / JAMA / JCO)、Okabe & Ito、Paul Tol (SRON)、ColorBrewer 2.0、Matplotlib / Seaborn、Scientific Colour Maps (Fabio Crameri)。
- 调色工具参考：[Palette Studio](https://palettes.web.app)（和谐配色思路）与 [Tetra](https://tetra.noisedeck.app)（OkLab / OKLCH 感知空间插值思路）。

## 开源协议

基于 [MIT License](LICENSE) 开源。
