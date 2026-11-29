# ColorCard · 科研配色速查与方案生成

一个纯前端、零外部依赖的科研论文配色速查、实时图表预览与方案生成工具，帮助科研绘图快速选色、检查色觉障碍安全性，并一键导出常用绘图代码。

## 主要功能

- **39 套内置科研配色**（见 [palettes.js](palettes.js)）
  - **定性分类**：Nature (NPG)、Science (AAAS)、The Lancet、NEJM、JAMA、JCO、Okabe-Ito、Paul Tol Bright/Muted、IBM Colorblind、Tableau 10、Cell / Bio-Cluster、Analogous Cerulean、Tetra OkLab Nature 等。
  - **连续渐变**：Viridis、Plasma、Cividis、Mako、Rocket、YlGnBu、Academic Blues、Tropical Forest Ramp、Tetra OKLCH Ocean 等。
  - **发散对比**：RdBu、Coolwarm、Vik (Crameri)、BrBG、PiYG、Tetra Horizon、Tetra Earth Geo 等。
  - **论文框图**：Nature Reviews Pastel、Academic Slate & Accent、BioSchematic Soft、Mineral & Earth、Morandi Blue & Ochre、Botanical Sage & Blush 等。
- **快速筛选与 3 秒场景速配**：支持按分类、关键词/期刊/色号检索、`仅色盲友好` 过滤、统一输出色数（3–10 色），以及「⚡ 场景速配」一键推荐。
- **实时科研图表预览与视觉安全检查**：支持柱状图、折线图、散点图、热力图、机理框图五类 SVG 实时预览；支持白底论文/深色汇报背景切换，以及正常视觉、绿色盲、红色盲、蓝色盲和黑白打印模拟。
- **多格式一键复制导出**：支持单色 HEX 点击复制，以及整套方案导出为 **HEX/RGB**、**Python (Matplotlib)**、**R (ggplot2)**、**MATLAB**、**LaTeX (TikZ)** 与 **CSS 变量**。
- **自定义与渐变工坊**：内置 **OKLab 感知均匀渐变插值** 与 **主色和谐配色生成**（类比色、互补对比、三角平衡、同色阶梯），可自由增删微调颜色并保存。
- **本地存储与 JSON 备份**：
  - 所有配色与收藏持久化在浏览器 **IndexedDB**（`ColorCardDB`）中，并兼容迁移旧版 `localStorage`。
  - 支持 **导入 / 导出 `.json` 备份**；当启用「关闭时自动保存 JSON」且存在未导出更改时，离开/关闭页面会自动导出 JSON 备份；在 `http://localhost` 下使用 Chrome/Edge 时还可通过 **「绑定本地文件」** 实现静默覆写。

## 目录结构

```text
ColorCard/
├── index.html   # 页面结构与弹窗
├── styles.css   # 响应式样式
├── palettes.js  # 39 套内置科研配色数据
├── db.js        # IndexedDB 持久化与 JSON 导入/导出层
├── app.js       # 筛选、OKLab 插值、色盲模拟、SVG 预览与代码生成
└── README.md    # 项目说明
```

## 快速使用

- **方式一（离线直接打开）**：直接用浏览器打开 `index.html` 即可使用。
- **方式二（推荐，支持绑定本地 JSON 文件）**：在项目根目录启动任意本地静态服务，例如：

```bash
python -m http.server 8765
```

然后在浏览器访问 `http://localhost:8765/`。
