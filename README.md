# 论文格式与排版实操调查问卷

> 一份开箱即用的静态问卷，用来调研大家在**写论文时"动手做格式"**上踩过的坑：字体字号、页边距、多级标题、目录页码、三线表、公式编号、参考文献、PDF 导出……

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Node](https://img.shields.io/badge/Node-%3E%3D18-brightgreen.svg)](https://nodejs.org/)
[![No Dependencies](https://img.shields.io/badge/dependencies-0-success.svg)](./package.json)

---

## 这是什么

一份针对**论文排版实操痛点**的问卷，包含 6 个部分、49 道题，覆盖：

- 写作工具与熟练度
- 页面、字体、行距、粘贴格式
- 多级标题、样式、目录、分节页码、页眉
- 图片、表格（三线表）、图表编号与交叉引用、公式
- 参考文献格式与文献管理软件
- 学校模板、格式自查、修订批注、版本管理
- PDF 导出、查重提交、打印装订
- 耗时分布、求助方式、AI 使用、工具需求

项目本身是**纯静态页面**：不依赖后端、不依赖第三方服务、不收集数据，填写内容只存在浏览器本地内存与 `localStorage` 中，提交后由填答者自己导出 CSV / JSON。

适合：

- 学位论文/课程作业的问卷调研
- 学院或课题组的排版痛点摸底
- 做"论文格式工具"前的需求验证
- 直接 fork 改题库，复用到其他主题的问卷

## 功能特性

| 特性 | 说明 |
|---|---|
| 零依赖 | 原生 HTML + CSS + JavaScript，没有构建步骤，没有 npm 依赖 |
| 离线可用 | 双击 `index.html` 就能填，也可以起本地服务器 |
| 分页问卷 | 6 个部分分页展示，带进度条 |
| 题型完整 | 单选、多选（支持限选）、5 级量表、填空、简答 |
| 必填校验 | 未答题目红框高亮并自动滚动定位 |
| “其他”输入 | 选中“其他”后自动展开输入框 |
| 草稿保存 | 自动写入 `localStorage`，关掉页面可续填 |
| 多格式导出 | 逐题 CSV、一行一份 CSV（带 BOM，Excel 不乱码）、JSON |
| 响应式 | 手机、平板、桌面均可填写 |
| 可测试 | 核心逻辑与 DOM 解耦，附带 16 个单元测试 |

## 快速开始

### 方式一：直接打开

下载或克隆仓库后，双击 `index.html` 即可。

```bash
git clone https://github.com/YouliGit/thesis-format-survey.git
cd thesis-format-survey
```

### 方式二：本地服务器（推荐）

```bash
npm start
# 或
node scripts/serve.mjs
```

打开 <http://localhost:8787/>。

指定端口：

```bash
node scripts/serve.mjs 9000
```

### 方式三：GitHub Pages

在仓库 `Settings → Pages` 中选择 `Deploy from a branch`，分支选 `main`、目录选 `/ (root)`，保存后即可通过
`https://youligit.github.io/thesis-format-survey/` 访问。

## 目录结构

```
thesis-format-survey/
├── index.html              # 页面骨架
├── assets/
│   ├── styles.css          # 样式（含响应式与打印友好配色）
│   ├── app.js              # 渲染、校验、草稿、导出
│   └── survey-core.js      # 纯逻辑，浏览器与 Node 通用
├── data/
│   └── questions.js        # 题库（改这里就能复用到别的主题）
├── scripts/
│   └── serve.mjs           # 零依赖静态服务器
├── test/
│   └── core.test.mjs       # 单元测试（node:test）
├── docs/
│   └── USAGE.md            # 填答者与研究者使用说明
├── CHANGELOG.md
├── LICENSE
└── package.json
```

## 问卷结构

| 部分 | 主题 | 题号 |
|---|---|---|
| 1 | 基本信息 | Q1–Q5 |
| 2 | 页面与字体格式 | Q6–Q10 |
| 3 | 标题、目录与页码 | Q11–Q20 |
| 4 | 图表、公式与参考文献 | Q21–Q30 |
| 5 | 模板规范与版本管理 | Q31–Q38 |
| 6 | 定稿输出与工具 | Q39–Q49 |

其中 Q10、Q20、Q30、Q42 为 5 级量表；Q43 为最多选 3 项的多选；Q47–Q49 为选填的填空/简答题。

## 数据导出

提交后页面提供三种导出：

1. **逐题 CSV**：一行一题（题号、题目、答案），适合逐题统计。
2. **一行一份 CSV**：整个答卷压成一行，适合把多人的文件纵向合并后做透视表。
3. **JSON**：带题号、题干、答案的结构化数据，适合程序处理。

导出的 CSV 带 UTF-8 BOM，用 Excel 直接打开不会中文乱码。多选题答案用中文分号 `；` 分隔。

> 项目没有后端，**数据不会上传**。收集方式是把填答者导出的文件汇总，或让他们把 CSV 发给你。

## 自定义题库

编辑 `data/questions.js`，保持结构即可：

```js
{
  id: 'q1',
  type: 'single',            // single | multi | scale | text | longtext
  title: '题干写在这里',
  required: true,            // 设为 false 即为选填
  max: 3,                    // 仅 multi 有效，不填表示不限
  options: [
    '选项一',
    '选项二',
    { label: '其他', allowInput: true }   // 选中后可填写补充内容
  ]
}
```

只改题库、不改代码，页面会自动按新的部分与题目渲染。

## 开发与测试

```bash
npm test
```

测试覆盖：题库完整性、题型与必填标记、空值判断、单选/多选/填空校验、限选上限、缺失题号收集、CSV 转义（逗号/引号/换行）、长表与宽表导出、多选分隔符、“其他”文本导出、进度统计、JSON 结构。

手动验收清单：

- [ ] 未答必答题时点“下一页”，出现红框与提示
- [ ] 选中“其他”后输入框展开，并随答案一起导出
- [ ] Q43 勾选第 4 项时被拦截并提示
- [ ] 刷新页面后草稿仍在，进度可恢复
- [ ] 三种导出文件均能正常打开，中文无乱码
- [ ] 手机宽度下排版不错位

## 浏览器支持

Chrome / Edge / Firefox / Safari 的近两年版本。使用了 `:has()` 做量表选中态，旧浏览器会退化为无色高亮，不影响填写与导出。

## 已知限制

- 纯静态方案，**无法自动汇总多人答卷**，需要人工合并 CSV。
- 跳题逻辑未实现，所有题目按顺序展示。
- 草稿存在 `localStorage`，清除浏览器数据会丢失。

## 贡献

欢迎提 Issue 或 PR：

1. Fork 并新建分支：`git checkout -b feat/your-feature`
2. 提交前跑 `npm test`
3. 提交信息请说明改了什么、为什么改
4. 发起 Pull Request

## License

[MIT](./LICENSE) © 2026 YouliGit
