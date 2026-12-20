# Readest 选文对话与日语假名

本分支把两个功能集成到 Readest 阅读页。原版的「AI 助手」和整书检索仍可单独使用。

## 下载试用

登录 GitHub 后下载 [Windows x64 便携版](https://github.com/77wbq/readest/actions/runs/50607903039/artifacts/17359706370)，解压到一个独立、可写的文件夹，再运行 `readest.exe`。这是基于 Readest 0.12.26 的未签名个人构建，请保留原版安装目录。功能已内置，无需另装插件。

这次构建对应 [7b08a60](https://github.com/77wbq/readest/commit/7b08a600af9a4bc9f144f86cfc3c54ce9acdcd56)。GitHub 标注下载包到期时间为北京时间 2027 年 1 月 3 日 17 时 51 分。ZIP 校验值（SHA-256）为 `111d2fed6b34825a468bcec0b0d95f3dad7ea5b8a647fd0a0e8e7046ef073b87`。

## 第一次使用

1. 打开一本可重排的日文 EPUB，将鼠标移到阅读页顶部，点「AI」。桌面会在右侧固定「选文对话」，可以拖动面板边缘调整宽度。窄窗口可用笔记本底部的对话气泡图标进入。
2. 点侧栏上方的齿轮，开启「AI 助手」。使用 DeepSeek 时选择「OpenAI 兼容」，再点 DeepSeek，确认地址后填写自己的 API Key，选择或输入模型名。也可选择 OpenAI、OpenRouter、其他兼容地址，或使用 Readest 原有的 Ollama 与 AI Gateway。自定义地址填写服务根路径，不带 /chat/completions。更换兼容地址前先清空原密钥。
3. 在正文中划选文字。选文自动出现在输入框上方，换一段选文会保留已输入的问题。点 × 移除引用。点击常用问题会填入输入框。点「发送」或按 Ctrl + Enter（macOS 为 ⌘ + Enter）提交，可中途停止、追问或清空。
4. 点顶部「假名」或侧栏「显示假名」即可给当前书注音。再次点击可隐藏新增注音。即使没有配置 AI 也可以使用。

## 使用边界

- 划选不会触发本功能的模型请求。发送时会提交引用、问题及该书同一模型和地址下最近四轮对话，无需整书索引。对话仅保留在当前阅读会话中，关书后清除。连接配置沿用 Readest 的 AI 设置，请勿把密钥放进仓库。
- 假名使用跟随构建打包的 Kuromoji.js 与 IPADIC，在后台按章节分析，不上传正文。自动注音保留原书 ruby，开启期间暂时代替 Word Lens 词义提示，关掉后恢复原设置。专名、多音词和未收录词可能读错或缺注。图片、扫描 PDF 和固定版式无法自动重排注音。
- 切换假名时如果仍在选中文字，松开选区后再查看排版。改变行高可能改变页数。

## Windows x64 构建

GitHub Actions 的 **Readest Study Windows** 工作流在本分支推送时运行。通过后在该次运行的 Artifacts 下载 **Readest-Study-Windows-x64**，解压到独立文件夹再运行 readest.exe。

开发环境沿用上游的 Node 24、pnpm 和 Rust / Tauri Windows 前置依赖。运行以下命令准备资源并检查功能。

```sh
git submodule update --init --recursive
pnpm install --frozen-lockfile
pnpm --filter @readest/readest-app setup-vendors
cd apps/readest-app
pnpm test --run src/__tests__/app/reader/selection-study.test.ts src/__tests__/app/reader/wordlens-section.test.ts src/__tests__/app/reader/components/notebook/NotebookTabNavigation.design.test.tsx
pnpm exec tsc --noEmit
pnpm exec playwright install chromium
pnpm build-web
pnpm exec playwright test selection-study.spec.ts --workers=1
```

构建阶段从 [Kuromoji.js](https://github.com/takuyaa/kuromoji.js/tree/71ea8473bd119546977f22c61e4d52da28ac30a6) 取固定版本的分词器、词典及许可文件。随包的 public/vendor/kuromoji 目录含 LICENSE-2.0.txt 和 NOTICE.md。
