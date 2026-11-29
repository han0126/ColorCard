/**
 * Scientific Color Palettes Dataset (ColorCard)
 * Categories:
 *  - qualitative: 定性/分类对比 (Bar, Line, Scatter, Boxplot)
 *  - sequential: 连续渐变 (Heatmap, Density, Contour, Elevation)
 *  - diverging: 发散对比 (Correlation, Fold-change, Anomaly)
 *  - diagram: 论文机理图/流程图 (Architecture, Flowchart, Schematic)
 */

window.SCI_PALETTES = [
  // ==================== 期刊经典 & 定性分类 (Qualitative) ====================
  {
    id: 'npg',
    name: 'Nature (NPG)',
    subtitle: 'Nature Publishing Group 经典',
    category: 'qualitative',
    source: 'Nature / ggsci::pal_npg',
    colorblindSafe: false,
    recommendedCharts: ['柱状图', '折线图', '散点图', '箱线图'],
    tags: ['Nature', '顶刊', '生物医学', '高饱和对比', 'ggsci'],
    description: 'Nature 旗下期刊高频使用的 10 色分类方案，朱红与青蓝为主轴，印刷与屏幕对比度极佳。',
    colors: ['#E64B35', '#4DBBD5', '#00A087', '#3C5488', '#F39B7F', '#8491B4', '#91D1C2', '#DC0000', '#7E6148', '#B09C85']
  },
  {
    id: 'aaas',
    name: 'Science (AAAS)',
    subtitle: 'Science 期刊标准离散配色',
    category: 'qualitative',
    source: 'Science / ggsci::pal_aaas',
    colorblindSafe: false,
    recommendedCharts: ['折线图', '柱状图', '生存曲线', '多组对比'],
    tags: ['Science', '顶刊', '稳重', '经典', 'ggsci'],
    description: 'Science 杂志经典配色，沉稳的深海蓝搭配亮红、亮绿与紫调，适合多分组折线及统计对比图。',
    colors: ['#3B4992', '#EE0000', '#008B45', '#631879', '#008280', '#BB0021', '#5F559B', '#A20056', '#808180', '#1B1919']
  },
  {
    id: 'lancet',
    name: 'The Lancet',
    subtitle: '柳叶刀医学期刊官方风格',
    category: 'qualitative',
    source: 'Lancet / ggsci::pal_lancet',
    colorblindSafe: false,
    recommendedCharts: ['生存曲线', '森林图', '柱状图', '临床分组'],
    tags: ['Lancet', '医学', '临床', '严肃', 'ggsci'],
    description: '高辨识度的医学与流行病学图表配色，蓝红黄紫层次分明，适合 KM 曲线与多队列研究。',
    colors: ['#00468B', '#ED0000', '#42B540', '#0099B4', '#925E9F', '#FDAF91', '#AD002A', '#ADB6B6', '#1B1919']
  },
  {
    id: 'nejm',
    name: 'NEJM',
    subtitle: '新英格兰医学杂志',
    category: 'qualitative',
    source: 'NEJM / ggsci::pal_nejm',
    colorblindSafe: false,
    recommendedCharts: ['临床数据', '柱状图', '折线图', '饼图'],
    tags: ['NEJM', '医学', '高对比', '暖色调', 'ggsci'],
    description: '温暖且极具权威感的医学期刊配色，橙红与钴蓝形成清晰主次关系，适合 4–8 组以内数据。',
    colors: ['#BC3C29', '#0072B5', '#E18727', '#20854E', '#7876B1', '#6F99AD', '#FFDC91', '#EE4C97']
  },
  {
    id: 'jama',
    name: 'JAMA',
    subtitle: '美国医学会杂志',
    category: 'qualitative',
    source: 'JAMA / ggsci::pal_jama',
    colorblindSafe: false,
    recommendedCharts: ['分组柱状图', '箱线图', '折线图'],
    tags: ['JAMA', '医学', '低饱和', '典雅', 'ggsci'],
    description: '偏灰调的学院派质感配色，在多系列柱状图与期刊双栏排版中显得克制而高级。',
    colors: ['#374E55', '#DF8F44', '#00A1D5', '#B24745', '#79AF97', '#6A6599', '#80796B']
  },
  {
    id: 'jco',
    name: 'JCO',
    subtitle: 'Journal of Clinical Oncology',
    category: 'qualitative',
    source: 'JCO / ggsci::pal_jco',
    colorblindSafe: false,
    recommendedCharts: ['肿瘤临床', '散点图', '柱状图', '热图注释'],
    tags: ['JCO', '肿瘤学', '明快', '现代', 'ggsci'],
    description: '明快锐利的现代学术配色，亮蓝、金黄与灰蓝组合在投影仪和白底论文中都十分清晰。',
    colors: ['#0073C2', '#EFC000', '#868686', '#CD534C', '#7AA6DC', '#003C67', '#8F7700', '#3B3B3B', '#A73030', '#4A6990']
  },
  {
    id: 'okabe-ito',
    name: 'Okabe-Ito (Colorblind Safe)',
    subtitle: 'Nature Methods 推荐色盲绝对友好方案',
    category: 'qualitative',
    source: 'Okabe & Ito (2008)',
    colorblindSafe: true,
    recommendedCharts: ['通用图表', '散点图', '折线图', '论文首选'],
    tags: ['色盲友好', '无障碍', '通用推荐', 'Nature Methods', '印刷安全'],
    description: '学术界公认的色盲友好黄金标准，在红绿色盲、蓝黄色盲及黑白打印下均能稳定区分 8 个类别。',
    colors: ['#E69F00', '#56B4E9', '#009E73', '#F0E442', '#0072B2', '#D55E00', '#CC79A7', '#000000']
  },
  {
    id: 'tol-bright',
    name: 'Paul Tol Bright',
    subtitle: 'SRON 科研色盲友好高饱和方案',
    category: 'qualitative',
    source: 'Paul Tol (SRON)',
    colorblindSafe: true,
    recommendedCharts: ['折线图', '散点图', '地图分类'],
    tags: ['色盲友好', 'Paul Tol', '高辨识', 'IEEE', '物理化学'],
    description: '荷兰空间研究所 Paul Tol 设计的定性色板，专门优化过细折线与小散点的明暗对比度。',
    colors: ['#4477AA', '#EE6677', '#228833', '#CCBB44', '#66CCEE', '#AA3377', '#BBBBBB']
  },
  {
    id: 'tol-muted',
    name: 'Paul Tol Muted',
    subtitle: 'SRON 柔和耐看 9 色色盲友好方案',
    category: 'qualitative',
    source: 'Paul Tol (SRON)',
    colorblindSafe: true,
    recommendedCharts: ['多类别柱状图', '堆叠面积图', '饼图'],
    tags: ['色盲友好', 'Paul Tol', '柔和', '大面积填充', '9色'],
    description: '适合大面积色块填充（柱状图、面积图、小提琴图），色彩柔和不刺眼且保留色觉障碍区分度。',
    colors: ['#332288', '#88CCEE', '#44AA99', '#117733', '#999933', '#DDCC77', '#CC6677', '#882255', '#AA4499']
  },
  {
    id: 'ibm-colorblind',
    name: 'IBM Design Colorblind',
    subtitle: '工程与计算机论文常用 5 色方案',
    category: 'qualitative',
    source: 'IBM Design Library',
    colorblindSafe: true,
    recommendedCharts: ['IEEE/ACM', '柱状图', '系统性能对比', '折线图'],
    tags: ['色盲友好', 'IEEE', 'ACM', '计算机', '工程'],
    description: '在顶会论文（NeurIPS / ICML / CVPR / IEEE）中广受欢迎，色相跨度均衡，适合 2–5 组模型对比。',
    colors: ['#648FFF', '#785EF0', '#DC267F', '#FE6100', '#FFB000']
  },
  {
    id: 'tableau-10',
    name: 'Tableau 10 (Classic)',
    subtitle: '数据可视化经典 10 色平衡方案',
    category: 'qualitative',
    source: 'Tableau / Matplotlib tab10',
    colorblindSafe: false,
    recommendedCharts: ['聚类散点图', '折线图', '多类别对比'],
    tags: ['Matplotlib', 'Seaborn', '数据分析', '10色', '经典'],
    description: 'Matplotlib 默认 `tab10` 的现代优化版，明度均衡，非常适合 t-SNE / UMAP 降维散点聚类展示。',
    colors: ['#4E79A7', '#F28E2B', '#E15759', '#76B7B2', '#59A14F', '#EDC948', '#B07AA1', '#FF9DA7', '#9C755F', '#BAB0AC']
  },
  {
    id: 'cell-vibrant',
    name: 'Cell / Bio-Cluster',
    subtitle: '单细胞 / 组学研究常用高对比方案',
    category: 'qualitative',
    source: 'ScRNA-seq / Seurat Inspired',
    colorblindSafe: false,
    recommendedCharts: ['UMAP/t-SNE', '桑基图', '气泡图', '细胞亚群'],
    tags: ['Cell', '生信', '单细胞', 'UMAP', '高区分度'],
    description: '专为单细胞测序、流式分群或 8-12 个子类别设计的鲜明色系，即使密集散点也能一眼分清簇群边界。',
    colors: ['#1F77B4', '#FF7F0E', '#2CA02C', '#D62728', '#9467BD', '#8C564B', '#E377C2', '#17BECF', '#BCBD22', '#7F7F7F']
  },

  // ==================== 连续渐变 (Sequential) ====================
  {
    id: 'viridis',
    name: 'Viridis',
    subtitle: '感知均匀渐变黄金标准',
    category: 'sequential',
    source: 'Matplotlib / Smith & van der Walt',
    colorblindSafe: true,
    recommendedCharts: ['热图', '等高线图', '空间密度', '光谱图'],
    tags: ['色盲友好', '感知均匀', '灰度打印安全', 'Matplotlib', '热图'],
    description: '亮度严格单调递增的感知均匀色图，紫→蓝→绿→黄过渡自然，黑白打印依然保持完整数值梯度。',
    colors: ['#440154', '#482878', '#3E4989', '#31688E', '#26828E', '#1F9E89', '#35B779', '#6ECE58', '#B5DE2B', '#FDE725']
  },
  {
    id: 'plasma',
    name: 'Plasma',
    subtitle: '高饱和暖感感知均匀渐变',
    category: 'sequential',
    source: 'Matplotlib',
    colorblindSafe: true,
    recommendedCharts: ['热图', '荧光强度', '能量分布', 'PPT展示'],
    tags: ['色盲友好', '感知均匀', '高对比', '暖色调', '热图'],
    description: '深紫蓝到品红、亮橙与明黄的强烈视觉冲击渐变，适合强调高值热点区域。',
    colors: ['#0D0887', '#46039F', '#7201A8', '#9C179E', '#BD3786', '#D8576B', '#ED7953', '#FB9F3A', '#FDCA26', '#F0F921']
  },
  {
    id: 'cividis',
    name: 'Cividis',
    subtitle: '红绿色盲全兼容蓝色-金黄渐变',
    category: 'sequential',
    source: 'Nuñez et al. (PLOS ONE 2018)',
    colorblindSafe: true,
    recommendedCharts: ['热图', '地形图', '无障碍发表', 'MRI/成像'],
    tags: ['色盲友好', 'PLOS ONE', '严谨', '灰度安全', '医学影像'],
    description: '在 Viridis 基础上进一步去除红绿轴变化，确保各类色觉障碍者看到的亮度与色调完全一致。',
    colors: ['#00204C', '#00336F', '#23476F', '#4A5B6E', '#676E72', '#828075', '#9E9472', '#BCAA68', '#DCC354', '#FDE737']
  },
  {
    id: 'mako',
    name: 'Mako',
    subtitle: 'Seaborn 深邃海洋蓝绿渐变',
    category: 'sequential',
    source: 'Seaborn (crest / mako)',
    colorblindSafe: true,
    recommendedCharts: ['表达量热图', '海洋/气象', '矩阵图'],
    tags: ['Seaborn', '冷色调', '色盲友好', '优雅', '热图'],
    description: '黑紫→深蓝→青绿→浅薄荷的冷色系渐变，在深色或白底相关性热图中都极为精致。',
    colors: ['#0B0405', '#231424', '#362348', '#3E386E', '#385792', '#347A9D', '#359B9B', '#4BBB99', '#8CD9B2', '#DEF5E5']
  },
  {
    id: 'rocket',
    name: 'Rocket',
    subtitle: 'Seaborn 炽热紫红米白渐变',
    category: 'sequential',
    source: 'Seaborn (rocket)',
    colorblindSafe: true,
    recommendedCharts: ['基因表达热图', '注意力权重', '概率密度'],
    tags: ['Seaborn', '热图', '生物信息', '暖色调', '感知均匀'],
    description: 'Seaborn 默认高颜值连续色板，从深墨紫过渡到猩红、杏橙与浅米白，浅色端与白纸融合温和。',
    colors: ['#03051A', '#221331', '#451C47', '#6B2058', '#951F5B', '#BF1D52', '#DF3E44', '#F06F4B', '#F6A47B', '#FAEBDD']
  },
  {
    id: 'ylgnbu',
    name: 'YlGnBu (ColorBrewer)',
    subtitle: '白纸印刷最友好的浅黄-绿-深蓝渐变',
    category: 'sequential',
    source: 'ColorBrewer 2.0',
    colorblindSafe: true,
    recommendedCharts: ['白底热图', '地理填色', '混淆矩阵'],
    tags: ['ColorBrewer', '白底友好', '混淆矩阵', 'R', '色盲友好'],
    description: '高值呈深海蓝、低值呈浅鹅黄，数值越小越接近白纸底色，特别适合稀疏矩阵与地图填色。',
    colors: ['#FFFFD9', '#EDF8B1', '#C7E9B4', '#7FCDBB', '#41B6C4', '#1D91C0', '#225EA8', '#253494', '#081D58']
  },
  {
    id: 'blues-mono',
    name: 'Academic Blues',
    subtitle: '经典单色深蓝梯度',
    category: 'sequential',
    source: 'ColorBrewer Blues',
    colorblindSafe: true,
    recommendedCharts: ['混淆矩阵', '单色阶柱图', '显著性梯度'],
    tags: ['单色系', '混淆矩阵', '极简', 'IEEE', '黑白打印安全'],
    description: '纯净单色亮度阶梯，在仅允许单色印刷或极简机器学习论文的 Confusion Matrix 中最为稳妥。',
    colors: ['#F7FBFF', '#DEEBF7', '#C6DBEF', '#9ECAE1', '#6BAED6', '#4292C6', '#2171B5', '#08519C', '#08306B']
  },

  // ==================== 发散对比 (Diverging) ====================
  {
    id: 'rdbu',
    name: 'RdBu (Red-White-Blue)',
    subtitle: '相关性与正负差异标准发散色板',
    category: 'diverging',
    source: 'ColorBrewer RdBu',
    colorblindSafe: true,
    recommendedCharts: ['相关性矩阵', 'Z-score 热图', '正负差值'],
    tags: ['发散', '热图', '相关性', 'Z-score', '色盲友好'],
    description: '学术论文中相关性热图和差异表达图（Log2FC）的第一选择，红蓝两极分别对应正负显著变化，中心纯白。',
    colors: ['#67001F', '#B2182B', '#D6604D', '#F4A582', '#FDDBC7', '#F7F7F7', '#D1E5F0', '#92C5DE', '#4393C3', '#2166AC', '#053061']
  },
  {
    id: 'coolwarm',
    name: 'Coolwarm (Moreland)',
    subtitle: '流场与有限元仿真冷暖渐变',
    category: 'diverging',
    source: 'Kenneth Moreland / Matplotlib',
    colorblindSafe: true,
    recommendedCharts: ['有限元/CFD', '温度场', '误差分布', 'SHAP值'],
    tags: ['物理仿真', 'CFD', '温度场', 'Matplotlib', '色盲友好'],
    description: '专门替代传统失真 Rainbow/Jet 色图，以柔和灰白为中性点，避免高饱和绿黄造成虚假视觉边界。',
    colors: ['#3B4CC0', '#5977E3', '#7B9FF9', '#9EBFFF', '#C0D4F5', '#DDDCDC', '#F2CAB5', '#F7A889', '#EC7D61', '#D54B3E', '#B40426']
  },
  {
    id: 'vik',
    name: 'Vik (Crameri Scientific)',
    subtitle: 'Fabio Crameri 感知均匀发散色图',
    category: 'diverging',
    source: 'Scientific Colour Maps (Crameri)',
    colorblindSafe: true,
    recommendedCharts: ['地球物理', '神经影像', '差异地形'],
    tags: ['Crameri', '感知均匀', '色盲友好', '地球科学', '顶刊推荐'],
    description: '由地质科学家 Fabio Crameri 严格按感知色差计算，深海蓝到灰白再到赤陶棕，绝不引入人工假象。',
    colors: ['#001260', '#04377A', '#1B6699', '#5A9BB7', '#A5CBD8', '#ECE7E0', '#E0B99E', '#CD8764', '#B35535', '#8C2714', '#590007']
  },
  {
    id: 'brbg',
    name: 'BrBG (Brown-Teal)',
    subtitle: '生态与环境科学自然发散方案',
    category: 'diverging',
    source: 'ColorBrewer BrBG',
    colorblindSafe: true,
    recommendedCharts: ['生态指标', '干旱/降水指数', '土壤/遥感'],
    tags: ['生态', '遥感', '环境科学', '色盲友好', 'ColorBrewer'],
    description: '深褐到米白再到深青绿，高度契合自然地理、气象水文与生态环境差异分析，且对红绿色盲极度友好。',
    colors: ['#543005', '#8C510A', '#BF812D', '#DFC27D', '#F6E8C3', '#F5F5F5', '#C7EAE5', '#80CDC1', '#35978F', '#01665E', '#003C30']
  },
  {
    id: 'piyg',
    name: 'PiYG (Magenta-Green)',
    subtitle: '高分辨粉紫-草绿发散方案',
    category: 'diverging',
    source: 'ColorBrewer PiYG',
    colorblindSafe: false,
    recommendedCharts: ['生物调控', '甲基化/基因热图', '对比矩阵'],
    tags: ['生物信息', '粉绿对比', '热图', '高辨识'],
    description: '鲜明的洋红与草绿双向对比，在蛋白组学与表观遗传热图中用于区分上调与下调非常醒目。',
    colors: ['#8E0152', '#C51B7D', '#DE77AE', '#F1B6DA', '#FDE0EF', '#F7F7F7', '#E6F5D0', '#B8E186', '#7FBC41', '#4D9221', '#276419']
  },

  // ==================== 论文插图 / 机理框图 (Diagram & Accent) ====================
  {
    id: 'nature-reviews-pastel',
    name: 'Nature Reviews Pastel',
    subtitle: '顶刊综述流程图 / 机制图柔和高雅配色',
    category: 'diagram',
    source: 'Nature Reviews Style',
    colorblindSafe: false,
    recommendedCharts: ['模型架构图', '实验流程图', '细胞通路', '示意图'],
    tags: ['流程图', '架构图', '综述', '低饱和', '论文插图'],
    description: '低饱和度粉彩底色，搭配深灰或同色系深边线，放置黑色文字时阅读极其舒适，专为 Figure 1 概览图设计。',
    colors: ['#D6E6F2', '#DCECE3', '#F9E4D4', '#EAE2F3', '#FBE2E5', '#F5ECC9', '#E2E6EA', '#D4ECEA']
  },
  {
    id: 'academic-slate-accent',
    name: 'Academic Slate & Accent',
    subtitle: 'AI / 系统架构图模块配对方案',
    category: 'diagram',
    source: 'Curated Diagram Palette',
    colorblindSafe: true,
    recommendedCharts: ['神经网络框图', '系统架构', '模块图', 'TikZ'],
    tags: ['AI论文', '神经网络', '框图', 'TikZ', 'Visio', 'PPT'],
    description: '适合深度学习/系统结构图：浅冷底色用于 Encoder/Decoder/Backbone 容器，配合高对比强调色标出关键算子或 Loss。',
    colors: ['#E8EEF5', '#DCEAF7', '#E4F2EC', '#FDF0D5', '#F9E2DC', '#4A7298', '#2B937A', '#D97724', '#C44536', '#4A5568']
  },
  {
    id: 'biorender-soft',
    name: 'BioSchematic Soft',
    subtitle: '生物医学信号通路柔和色卡',
    category: 'diagram',
    source: 'Curated Bio-Diagram',
    colorblindSafe: false,
    recommendedCharts: ['信号通路', '分子机制', '实验分组卡片'],
    tags: ['生物机制', '通路图', 'BioRender风格', '柔和'],
    description: '模拟主流科研绘图软件的生物结构色系，区分细胞器、膜结构、配体与受体时视觉和谐不杂乱。',
    colors: ['#A8DADC', '#F4A261', '#E9C46A', '#90BE6D', '#B8B8FF', '#F28482', '#84A59D', '#F6BD60']
  },
  {
    id: 'mineral-earth',
    name: 'Mineral & Earth',
    subtitle: '材料科学 / 化学 / 地学高级莫兰迪色卡',
    category: 'diagram',
    source: 'Curated Materials Palette',
    colorblindSafe: true,
    recommendedCharts: ['材料配比', '桑基图', '饼图', '示意图'],
    tags: ['材料', '化学', '莫兰迪', '高级感', '低饱和'],
    description: '灵感来自矿石与矿物晶体，质感沉稳高级，避免高饱和纯色带来的视觉疲劳，适合综述与期刊封面元素。',
    colors: ['#264653', '#2A9D8F', '#E9C46A', '#F4A261', '#E76F51', '#6D597A', '#B56576', '#8AB17D']
  },

  // ==================== 灵感扩展：Palette Studio & Tetra (OkLab / OKLCH) ====================
  {
    id: 'ps-analogous-cerulean',
    name: 'Analogous Cerulean',
    subtitle: 'Palette Studio 碧青-钴蓝类比分组方案',
    category: 'qualitative',
    source: 'palettes.web.app (Joan Roig)',
    colorblindSafe: false,
    recommendedCharts: ['模型消融柱图', '折线图', '水文/海洋分组'],
    tags: ['Palette Studio', '冷色调', '类比色', '机器学习', '蓝色系'],
    description: '源自 Palette Studio 精选类比色，从青碧过渡至深钴蓝，同色系中保持清晰阶梯，适合消融实验与梯度对比。',
    colors: ['#1BA68C', '#21C2CC', '#25A1C8', '#3F6DAC', '#5476D9']
  },
  {
    id: 'ps-jungle-teal',
    name: 'Jungle Teal & Indigo',
    subtitle: 'Palette Studio 湖绿-天青-靛蓝科研组色',
    category: 'qualitative',
    source: 'palettes.web.app (Joan Roig)',
    colorblindSafe: false,
    recommendedCharts: ['多曲线对比', '箱线图', '散点图'],
    tags: ['Palette Studio', '工程', '高对比', '冷色调'],
    description: '明快的湖绿、浅天蓝与深靛蓝组合，适合计算机/工程类多组曲线或算法对比。',
    colors: ['#32AFA1', '#8CD2E1', '#297DAF', '#4976CC', '#2D39E4']
  },
  {
    id: 'ps-analogous-magenta',
    name: 'Analogous Magenta',
    subtitle: 'Palette Studio 品红-赤陶暖感配色',
    category: 'qualitative',
    source: 'palettes.web.app (Joan Roig / Yokky)',
    colorblindSafe: false,
    recommendedCharts: ['生物医学分组', '柱状图', '小提琴图'],
    tags: ['Palette Studio', '暖色调', '类比色', '医学'],
    description: '玫瑰粉、朱红、赤陶与琥珀橙构成和谐暖色族，适合对照组与多剂量梯度展示。',
    colors: ['#EF7CB8', '#DC2234', '#953C22', '#EBAB71', '#D76E89']
  },
  {
    id: 'tetra-oklab-nature',
    name: 'Tetra OkLab Nature',
    subtitle: 'Tetra OkLab 感知空间自然 7 色',
    category: 'qualitative',
    source: 'tetra.noisedeck.app (OkLab)',
    colorblindSafe: false,
    recommendedCharts: ['生态群落', '多类别散点', '折线图'],
    tags: ['Tetra', 'OkLab', '感知均衡', '生态', '7色'],
    description: '在 OkLab 感知均匀色彩空间生成的自然色系，覆盖金黄、叶绿、深海蓝与赭石，兼顾高辨识度与柔和观感。',
    colors: ['#CBB100', '#26B800', '#008A53', '#005078', '#233C74', '#8F514C', '#DB7E00']
  },
  {
    id: 'ps-tropical-forest',
    name: 'Tropical Forest Ramp',
    subtitle: 'Palette Studio 浅薄荷-森林绿单调渐变',
    category: 'sequential',
    source: 'palettes.web.app (Shade)',
    colorblindSafe: true,
    recommendedCharts: ['白底热图', 'NDVI/植被分布', '混淆矩阵'],
    tags: ['Palette Studio', '白底友好', '绿色渐变', '生态遥感', '色盲友好'],
    description: '亮度呈单调阶梯的森林绿渐变，低值接近白纸、高值沉稳厚重，非常适合遥感植被指数与密度热图。',
    colors: ['#C9EED2', '#7CE795', '#4AC467', '#1AA03A', '#0E581F']
  },
  {
    id: 'tetra-oklch-ocean',
    name: 'Tetra OKLCH Ocean',
    subtitle: 'Tetra OKLCH 感知空间深海青蓝渐变',
    category: 'sequential',
    source: 'tetra.noisedeck.app (OKLCH)',
    colorblindSafe: true,
    recommendedCharts: ['流体热图', '声学/海洋深度', '注意力图'],
    tags: ['Tetra', 'OKLCH', '感知均匀', '冷色调', '色盲友好'],
    description: '基于 OKLCH 圆柱感知空间采样的亮青至深海墨绿渐变，在深浅两端都保持干净纯正的色彩过渡。',
    colors: ['#00CBFF', '#00BCFF', '#0088A5', '#005247']
  },
  {
    id: 'tetra-horizon-cyclic',
    name: 'Tetra Horizon (Phase/Diverging)',
    subtitle: 'Tetra 余弦循环地平线色图',
    category: 'diverging',
    source: 'tetra.noisedeck.app (Cosine RGB)',
    colorblindSafe: true,
    recommendedCharts: ['相位/周期角图', '神经朝向图', '暗心对比矩阵'],
    tags: ['Tetra', '周期色图', '相位图', '发散', '色盲友好'],
    description: '由暖金、焦褐过渡至深邃夜蓝与冰青，首尾可无缝循环，适合风向/相位/昼夜节律等周期性数据及暗中心对比图。',
    colors: ['#FFE7A7', '#CF8539', '#631F01', '#0D0227', '#0D4391', '#63B2ED', '#CFFAF7']
  },
  {
    id: 'tetra-earth-geo',
    name: 'Tetra Earth Geo',
    subtitle: 'Tetra 地学沉积岩褐-橄榄灰发散渐变',
    category: 'diverging',
    source: 'tetra.noisedeck.app (Cosine Earth)',
    colorblindSafe: true,
    recommendedCharts: ['地形高程', '地质剖面', '土壤差异'],
    tags: ['Tetra', '地球科学', '低饱和', '色盲友好'],
    description: '砂岩暖褐与暗页岩、橄榄灰的克制过渡，呈现专业地质与自然地理论文的低饱和质感。',
    colors: ['#CCAF76', '#AF814F', '#6E3F26', '#3B1A1A', '#3B2F34', '#6E6D61', '#AFA67E']
  },
  {
    id: 'ps-morandi-blue',
    name: 'Morandi Blue & Ochre',
    subtitle: 'Palette Studio 莫兰迪灰蓝棕极简色卡',
    category: 'diagram',
    source: 'palettes.web.app (Yokky)',
    colorblindSafe: true,
    recommendedCharts: ['架构框图', '极简论文图表', '流程图'],
    tags: ['Palette Studio', '莫兰迪', '低饱和', '框图', '极简'],
    description: '克制的莫兰迪灰、暖褐与石板蓝灰组合，极适合学术综述流程图及高冷质感配图。',
    colors: ['#D9D6D3', '#8A6F60', '#3E515F', '#4A3B32', '#171515']
  },
  {
    id: 'ps-kitchen-plant',
    name: 'Botanical Sage & Blush',
    subtitle: 'Palette Studio 植物鼠尾草绿与浅陶粉',
    category: 'diagram',
    source: 'palettes.web.app (Kitchen Plant)',
    colorblindSafe: false,
    recommendedCharts: ['生物细胞通路', '生态流程图', '模块图'],
    tags: ['Palette Studio', '生物机制', '柔和', '植物学', '示意图'],
    description: '浅灰白、柔陶粉搭配多层次鼠尾草绿与深森林绿，用于生物/生态学机理示意图时层次柔和自然。',
    colors: ['#E6E7EB', '#F1C6B6', '#87A17A', '#67815A', '#749C91', '#377960', '#0F432D']
  },
  {
    id: 'tetra-hsv-pastel',
    name: 'Tetra Pastel Schematic',
    subtitle: 'Tetra 高明度柔彩框图方案',
    category: 'diagram',
    source: 'tetra.noisedeck.app (HSV Pastel)',
    colorblindSafe: false,
    recommendedCharts: ['神经网络模块图', '实验流程卡片', 'PPT配图'],
    tags: ['Tetra', '柔彩', '高明度', '框图', '黑字高对比'],
    description: '亮粉、薰衣草紫、薄荷绿与杏桃粉组合，底色明度高，直接叠加深色文字清晰易读。',
    colors: ['#FF7373', '#EE81FE', '#9EFABD', '#F5C7B4', '#94EAB1', '#D875E7']
  }
];
