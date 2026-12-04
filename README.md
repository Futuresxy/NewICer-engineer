# NewICer-engineer

面向 IC 设计工程师和芯片架构师的知识库。首页提供专题地图，可以从一个感兴趣的主题开始，记录学习笔记，并在核实后把知识点整理进 Git。

| 领域 | 专题入口 |
| --- | --- |
| 模型与系统 | 常见模型结构、并行技术、大模型推理、大模型训练 |
| 芯片架构 | CPU、NPU、GPU、Core、Cache、Compute、SoC、NoC、SoC 调度 |
| IC 前端 | RTL 设计、功能验证、形式验证、CDC/RDC、DFT |
| IC 后端 | 综合、布局布线、ICC/ICC2、STA、版图与物理签核 |
| 半导体工艺 | 器件、工艺模块、FEOL/MOL/BEOL、良率与可靠性 |
| 半导体材料 | 衬底、介质、互连与封装材料 |
| 存储介质 | SRAM、DRAM、DDR、HBM、Flash、新型非易失存储 |
| 封装与集成 | 封装结构、Chiplet、2.5D/3D、Die-to-Die 与可靠性 |

完整分类和专题间的关联维护在 [knowledge/topics.json](knowledge/topics.json)。例如 GPU 关联 Cache 和计算数据通路，HBM 关联 Chiplet 与 2.5D/3D 集成。

## 打开网站

需要 Python 3.10 或更高版本，无需安装第三方依赖。

```bash
python3 tools/build.py
python3 -m http.server 8000 --directory dist
```

打开 [本地知识库](http://localhost:8000/)。部署到 GitHub Pages 时，在 [仓库 Pages 设置](https://github.com/Futuresxy/NewICer-engineer/settings/pages) 选择 **GitHub Actions**，然后在 Actions 页运行 **Knowledge site**。此后 main 上的提交会重新构建网站。GitHub Pages 上提交的正式知识会公开。

## 记录与核实

1. 打开感兴趣的专题，选择「新增」，记录学习笔记或知识点草稿。正文支持 Markdown 标题、列表、代码块和链接。
2. 在「我的记录」中搜索、编辑或删除记录。数据保存在当前浏览器和站点地址下。使用「导出」备份，或在另一设备「导入」以合并记录。导入时，同 ID 的本地记录优先。
3. 准备发布时，在知识点草稿中填写适用范围和来源。来源包含可访问链接及页码、章节、规范条款或实验位置。核实后选择「准备提交」，复制 Markdown 并按页面提示在 GitHub 创建文件。
4. 已发布的知识点可从网站打开 GitHub 编辑页或源文件；在源文件菜单选择 **Delete file** 可删除。改动进入 main 后，网站随下一次部署更新。

正式知识按 `knowledge/entries/<领域>/<专题>/<slug>.md` 存放，每个文件对应一个可独立核实的知识点。采用 Markdown 正文和 JSON 格式的 front matter，页面可以生成这个格式。构建检查已核实状态、来源、核实日期、范围和正文是否齐备。内容准确性由作者核实。定量或实现相关结论应注明规格版本、硬件、工具和实验条件等适用范围，并区分规格、实测、推断。

网站初始提供学习目录，正式知识点由维护者逐步补充。

## 维护目录

- `knowledge/topics.json` 保存领域、专题、学习范围和关联专题。已有 ID 用于链接和存放条目。
- `knowledge/entries/` 保存你核实过的知识点。
- `web/` 保存网站界面及浏览器编辑器。
- `tools/build.py` 校验目录和知识点，并生成网站目录 `dist/`。
