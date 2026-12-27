# Study Reader · iPhone 和 iPad 测试及发布指南

本开发分支从 Readest Study v1.0.2 分出。暂用名 Study Reader，候选版本 1.1.0，目标为 iOS 和 iPadOS 16.4 及以上。名称、标识符和商店素材均待确认。这个分支不会向苹果上传或发布应用。

## 第一步　验证增强版

先查看 [GitHub Actions](https://github.com/77wbq/readest/actions?query=branch%3Afeat%2Fstudy-ios)。[Study iOS 工作流](.github/workflows/study-ios.yml) 中，touch 用 WebKit 跑选文、假名及布局测试，simulator 用 macOS 编译并尝试启动两种模拟器。没有运行记录就无法确认编译成功。模拟器产物不能直接安装到真机。

在可重排的日文 EPUB 中轻点正文中间，点顶部「あ」切换假名。原书自带的读音应保留。检查竖排是否贴在对应汉字右侧，横排是否在上方。连续翻页、改变字号并切换方向，检查注音位置与阅读进度。

长按并调整选区，点对话气泡。检查引用里只有原文。iPhone、竖屏 iPad 和窄分屏使用底部面板，拖动把手可调高度。横屏 iPad 可用宽度达到 960 点时使用侧栏。在输入半句话后旋转设备，检查草稿和引用是否保留。请分别测试屏幕键盘和外接键盘。

在 AI 设置中选择服务商和模型，填入自己的 API Key。核对服务地址后再发送。选文对话会向配置的服务商提交引用、问题及同一本书同一模型目标下最近最多四轮对话。假名使用内置词典，可以单独离线使用。

## 第二步　注册个人开发者

以中国大陆个人注册为例。全程使用同一台 iPhone 或 iPad，启用锁屏密码，登录 iCloud，开启 Apple 账户双重认证，安装最新版 [Apple Developer](https://apps.apple.com/cn/app/apple-developer/id640199958)。

1. 在“账户”中登录，查看协议，点“现在注册”，查看权益和要求后继续。
2. 按照证件填写姓名、身份证号和电话，按提示自拍验证。用英文字母填写要求的姓名及地址。选“个人”。个人账户的法定姓名会公开显示为供应商。若希望以公司名发布，先核对[组织注册条件](https://developer.apple.com/cn/programs/enroll/)。
3. 自行阅读许可协议，确认年度订阅。中国大陆通过 App 注册的年费为 688 元，自动续订，以实际结算页为准。其他地区按当地流程和价格办理。建议先确认工程能编译再决定是否付款。

[苹果官方注册说明](https://developer.apple.com/cn/help/account/membership/enrolling-in-the-app/)。证件、自拍、密码、验证码和支付信息只在官方界面填写。不要在聊天、代码、Issue 或构建日志中公开签名私钥及服务商密钥。

## 第三步　会员生效后

1. 在[标识符](https://developer.apple.com/account/resources/identifiers/list)中点加号，选 App IDs 和 App，注册精确的 Bundle ID。拟用 `io.github.77wbq.studyreader`，须由 Apple 确认可用。若换用其他值，工程的 STUDY_BUNDLE_ID 同步修改。
2. 进入 [App Store Connect](https://appstoreconnect.apple.com/apps)，在“App”中点加号，选“新建 App”。平台选择 iOS，iPhone 与 iPad 使用同一条记录。选择主要语言、名称和刚注册的套装 ID，内部 SKU 可用 STUDY-IOS-001。
3. 在自己的团队下配置签名和描述文件。用 Xcode 或 Transporter [上传真机构建](https://developer.apple.com/cn/help/app-store-connect/manage-builds/upload-builds/)，完成出口合规信息，等苹果处理完成。用 [TestFlight](https://developer.apple.com/cn/testflight/) 做内部测试。邀请外部测试员时需填写测试信息，首个外部构建需要 Beta 审核。
4. 核对真机表现后准备截图、年龄分级、隐私政策、支持链接和审核体验说明，选中正确的构建并[提交审核](https://developer.apple.com/cn/help/app-store-connect/manage-submissions-to-app-review/submit-an-app/)。

## 上架前检查

- 保留上游署名、[许可证](LICENSE)和对应版本的源码。核实 AGPL-3.0-or-later、依赖许可与 Apple 分发条款的兼容性。为增强版准备独立图标和名称，核对登录、同步、付费和更新入口，避免与原版混淆。
- 检查所有第三方服务，明确披露发送给 AI 的数据范围和接收方，涉及个人数据时应在共享前取得明确许可。核对 [App 审核指南](https://developer.apple.com/cn/app-store/review/guidelines/)。计划在中国大陆上架时按 [App 信息](https://developer.apple.com/cn/help/app-store-connect/reference/app-information/app-information/) 核实备案和资质要求。
- [工程准备脚本](apps/readest-app/scripts/study-ios.mjs) 仅在干净的一次性 macOS 检出中使用。它重建苹果工程，移除原团队配置及共享扩展、小组件、CarPlay、Apple 登录授权、关联域、iCloud 和原版第三方 OAuth 回调。正式构建须独立核对功能及权限，不能直接运行上游的发布脚本。STUDY_TEAM_ID 仅指定团队，签名仍需正确的凭据。
