# Readest Study Windows 安装版

[下载 Windows x64 安装程序](https://github.com/77wbq/readest/releases/download/v1.0.0/Readest-Study-v1.0.0-Windows-x64-Setup.exe) · [发布说明](https://github.com/77wbq/readest/releases/tag/v1.0.0) · [安装器源码](https://github.com/77wbq/readest/tree/03b4dcd68d831436a6bd513b32969ca0c3b89c1f/packaging/study-windows) · [Windows 安装测试](https://github.com/77wbq/readest/actions/runs/50615819204)

请先退出 Readest，再双击下载的 `Readest-Study-v1.0.0-Windows-x64-Setup.exe`。安装向导会为当前用户创建 **Readest Study** 桌面和开始菜单快捷方式。无需提前下载 ZIP 或安装原版。若缺少 Microsoft Edge WebView2 Runtime，安装器会询问是否打开微软下载页面。

程序和个人数据默认存放在 `%LOCALAPPDATA%\Programs\ReadestStudy`。旧便携版的数据不会自动迁移。打开另一版本之前请先退出正在运行的 Readest。卸载时先关闭阅读器，在 Windows 设置的应用列表里搜索 Readest Study，选择卸载。程序会保留个人书籍、笔记和设置，其中可能有已保存的密钥。

## 署名和签名状态

Readest 0.12.26 的上游开发者为 Bilingify LLC 和 Readest 贡献者。77wbq 于 2026 年 12 月 20 日发布非官方 v1.0.0，增加选文对话、服务商预设、日语注音和独立 Windows 安装器。沿用 [AGPL-3.0-or-later](LICENSE)，第三方声明在安装目录的 licenses 中。安装程序和应用均未数字签名。安装器中的维护者信息不代表已通过证书验证。

本次安装器 SHA-256 为 `bac655d6b2f2b852693a4856381c80dfaa03c1aca54cb97b4d89d8452d7321c3`。使用 PowerShell 核对下载文件。

```powershell
Get-FileHash -Algorithm SHA256 -LiteralPath ".\Readest-Study-v1.0.0-Windows-x64-Setup.exe"
```

## 构建

安装器使用 NSIS 3。程序与 [v1.0.0 的便携包](https://github.com/77wbq/readest/releases/download/v1.0.0/Readest-Study-v1.0.0-Windows-x64.zip) 内的 readest.exe 完全一致。[原程序源码](https://github.com/77wbq/readest/tree/v1.0.0) 与含子模块的源码归档在发布页提供。构建对应的 [GitHub Actions 配置](https://github.com/77wbq/readest/blob/03b4dcd68d831436a6bd513b32969ca0c3b89c1f/.github/workflows/study-setup.yml) 记录了下载、校验、编译与 Windows 验证过程。可在此分支的干净工作区使用 Ubuntu 24.04 及 nsis、unzip、curl 执行以下命令。

```sh
set -eu
cd packaging/study-windows
curl -fLsS 'https://github.com/77wbq/readest/releases/download/v1.0.0/Readest-Study-v1.0.0-Windows-x64.zip' -o reader.zip
echo 'b2b91b5afcfdbfcf011b5c0ef8ace3bfcef0f98d99b57844c9d87af44bdda8c3  reader.zip' | sha256sum -c -
unzip -q reader.zip -d payload
cp ../../apps/readest-app/src-tauri/icons/icon.ico reader.ico
makensis -INPUTCHARSET UTF8 setup.nsi
```

重新编译可能改变安装包校验值。测试脚本仅适合一次性的 Windows 测试机，它会安装、重装、模拟鼠标操作并卸载应用。
