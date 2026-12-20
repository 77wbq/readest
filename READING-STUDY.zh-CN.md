# Readest AI 日语阅读增强版 v1.0.2

读到「学校の前で待つ。」时，可以在正文里看「学校」的读音，也可以划选整句，在右侧问「这里的で表示什么？」。切换选文会保留已经输入的问题。

**[下载 Windows x64 安装版](https://github.com/77wbq/readest/releases/download/v1.0.2/Readest-Study-v1.0.2-Windows-x64-Setup.exe)** · [下载便携版](https://github.com/77wbq/readest/releases/download/v1.0.2/Readest-Study-v1.0.2-Windows-x64.zip) · [版本说明与校验文件](https://github.com/77wbq/readest/releases/tag/v1.0.2) · [对应源码](https://github.com/77wbq/readest/tree/v1.0.2)

原版 [Readest 0.12.26](https://github.com/readest/readest) 由 Bilingify LLC 及项目贡献者开发。77wbq 维护和发布这个非官方增强版。保留上游 AI 助手和整书检索。程序内仍显示 Readest 的原版本号。

## 安装与更新

- **安装版**　完全退出正在运行的 Readest，双击 `Readest-Study-v1.0.2-Windows-x64-Setup.exe`。原先用 v1.0.0 或 v1.0.1 安装版的读者可直接覆盖安装，无需卸载。安装后在开始菜单搜索 **Readest Study**。
- **便携版**　解压到独立可写文件夹，双击 `readest.exe`。如从旧便携版升级，请先退出并备份原目录，再将新版的 `readest.exe` 放回原目录。便携版与安装版不会自动互相迁移数据。
- **卸载**　从 Windows 设置的应用列表卸载 Readest Study。书籍、批注和设置会留在原目录，其中可能含 API Key。分享时只转发原始下载链接，避免打包自己的目录。

本版本未进行数字签名。可用发布页的 SHA256SUMS.txt 核对文件。旧版 [v1.0.1](https://github.com/77wbq/readest/releases/tag/v1.0.1) 和 [v1.0.0](https://github.com/77wbq/readest/releases/tag/v1.0.0) 仍可下载。

## v1.0.2 的注音逻辑

竖排假名显示在对应汉字的右侧，横排假名显示在上方。程序按当前画面里每个词的位置放置读音，保留原书自带的假名。遇到跨行复合词，读音按字数分段，分界处可能与单字读音不同，请连起来读。为避免翻页时正文跳动，开启假名会预留行距，原来排得紧的书每页会少显示几行。关闭后恢复原来的行距。

打开假名后，阅读器只把当前画面内的文本交给日语词典。翻页、滚动或改变窗口后，等画面短暂停稳再更新注音。早先页面晚到的结果会被忽略。每个章节最多缓存四个已读画面的分析结果，翻回去时可以复用。首次开启仍需要加载内置词典。滚动阅读跨章时，以阅读器判定的当前章节为准。

![中文界面。日文 EPUB、汉字注音与右侧选文对话](docs/study/zh-CN.png)

## 第一次使用

1. 打开一本可重排的日文 EPUB，将鼠标移到阅读页顶部，点「AI」。桌面会在右侧固定「选文对话」，可以拖动面板边缘调整宽度。窄窗口可用笔记本底部的对话气泡图标进入。
2. 点侧栏上方的齿轮，开启「AI 助手」。使用 DeepSeek 时选择「OpenAI 兼容」，再点 DeepSeek，确认地址后填写自己的 API Key，选择或输入模型名。也可选择 OpenAI、OpenRouter、其他兼容地址，或使用 Readest 原有的 Ollama 与 AI Gateway。自定义地址填写服务根路径，不带 /chat/completions。更换兼容地址前先清空原密钥。
3. 在正文中划选文字。选文自动出现在输入框上方，换一段选文会保留已输入的问题。点 × 移除引用。点击常用问题会填入输入框。点「发送」或按 Ctrl + Enter（macOS 为 ⌘ + Enter）提交，可中途停止、追问或清空。
4. 点顶部「假名」或侧栏「显示假名」即可给当前书注音。再次点击可隐藏新增注音。即使没有配置 AI 也可以使用。

## 使用边界

- 划选不会触发本功能的模型请求。发送时会提交引用、问题及该书同一模型和地址下最近四轮对话，无需整书索引。对话仅保留在当前阅读会话中，关书后清除。连接配置沿用 Readest 的 AI 设置，请勿把密钥放进仓库。
- 假名使用跟随构建打包的 Kuromoji.js 与 IPADIC，在后台按当前可见范围分析，不上传正文。自动注音保留原书 ruby，开启期间暂时代替 Word Lens 词义提示，关掉后恢复原设置。专名、多音词和未收录词可能读错或缺注。图片、扫描 PDF 和固定版式无法自动重排注音。
- 切换假名时如果仍在选中文字，松开选区后再查看排版。改变行高可能改变页数。

![Windows 实测。右侧引用只保留选中的原文](docs/study/portable-selection.png)

## 源码与许可

本版以 [AGPL-3.0-or-later](LICENSE) 发布，保留 Readest 及各依赖的原作者署名。增加选文对话、服务商预设及离线日语注音。分词器和词典的许可及权利声明见随包的 `licenses` 目录。本版不附送 AI 服务或密钥，使用第三方服务可能产生费用。

[发布页](https://github.com/77wbq/readest/releases/tag/v1.0.2) 中的 `Readest-Study-v1.0.2-source.tar.gz` 包含构建所用代码及其 Git 子模块。也可以用 Git 获取该版本。

```sh
git clone --recursive --branch v1.0.2 https://github.com/77wbq/readest.git
cd readest
```

## Windows x64 构建

开发环境沿用上游的 Node 24、pnpm 和 Rust / Tauri Windows 前置依赖。运行以下命令准备资源并检查功能。

```powershell
git submodule update --init --recursive  # 适用于 Git 克隆
pnpm install --frozen-lockfile
pnpm --filter @readest/readest-app setup-vendors
cd apps/readest-app
pnpm test --run src/__tests__/app/reader/furigana-page.test.ts src/__tests__/app/reader/selection-study.test.ts src/__tests__/app/reader/wordlens-section.test.ts src/__tests__/app/reader/components/notebook/NotebookTabNavigation.design.test.tsx
pnpm exec tsc --noEmit
# PowerShell 下构建便携版
$env:NEXT_PUBLIC_PORTABLE_APP = 'true'
$env:NEXT_PUBLIC_APP_PLATFORM = 'tauri'
pnpm tauri build --target x86_64-pc-windows-msvc --no-bundle
```

构建阶段从 [Kuromoji.js](https://github.com/takuyaa/kuromoji.js/tree/71ea8473bd119546977f22c61e4d52da28ac30a6) 取固定版本的分词器、词典及许可文件。随包的 public/vendor/kuromoji 目录含 LICENSE-2.0.txt 和 NOTICE.md。

## 制作 Windows 安装包

可参考 [v1.0.2 的打包和升级测试流程](.github/workflows/study-dist-102.yml)。在 Ubuntu 安装 NSIS，将上一步构建的 `readest.exe` 和许可证、文档放入 `packaging/study-windows/payload`，目录结构与便携包相同。将 `apps/readest-app/src-tauri/icons/icon.ico` 复制为 `packaging/study-windows/reader.ico`，在该目录运行 `makensis -INPUTCHARSET UTF8 setup.nsi`。打包流程会核对程序源码与 Windows 构建使用的提交，随后在独立 Windows 测试环境验证从 v1.0.1 覆盖安装、翻阅样书、划选正文及卸载保留数据。
