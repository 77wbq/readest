Unicode true
!include "MUI2.nsh"
!include "x64.nsh"
!include "LogicLib.nsh"
!define APP "Readest Study"
!define OWNER "77wbq"
!define ROOT "$LOCALAPPDATA\Programs\ReadestStudy"
!define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\77wbq.ReadestStudy"
!define WEBVIEW "Software\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}"
!define SITE "https://github.com/77wbq/readest"
Name "${APP}"
OutFile "Readest-Study-v1.0.0-Windows-x64-Setup.exe"
InstallDir "${ROOT}"
RequestExecutionLevel user
ManifestDPIAware true
SetCompressor zlib
SetOverwrite on
VIProductVersion "1.0.0.0"
VIAddVersionKey /LANG=1033 "ProductName" "${APP}"
VIAddVersionKey /LANG=1033 "ProductVersion" "1.0.0"
VIAddVersionKey /LANG=1033 "FileVersion" "1.0.0.0"
VIAddVersionKey /LANG=1033 "FileDescription" "Readest Study - Windows x64 Setup (unofficial)"
VIAddVersionKey /LANG=1033 "CompanyName" "${OWNER}"
VIAddVersionKey /LANG=1033 "LegalCopyright" "Readest: Bilingify LLC and contributors. Unofficial edition: 77wbq. AGPL-3.0-or-later."
!define MUI_ICON "reader.ico"
!define MUI_UNICON "reader.ico"
!define MUI_ABORTWARNING
!define MUI_WELCOMEPAGE_TEXT "$(Intro)"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_RUN "$INSTDIR\readest.exe"
!define MUI_FINISHPAGE_SHOWREADME "$INSTDIR\ABOUT.txt"
!define MUI_FINISHPAGE_SHOWREADME_NOTCHECKED
!insertmacro MUI_PAGE_FINISH
!define MUI_UNCONFIRMPAGE_TEXT_TOP "$(KeepData)"
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_UNPAGE_FINISH
!insertmacro MUI_LANGUAGE "English"
!insertmacro MUI_LANGUAGE "SimpChinese"
!insertmacro MUI_LANGUAGE "TradChinese"

LangString Intro ${LANG_ENGLISH} "Readest Study 1.0.0 adds offline Japanese readings and selection chat to Readest 0.12.26.$\r$\n$\r$\nOriginal reader: Bilingify LLC and contributors. Unofficial edition by 77wbq, AGPL-3.0-or-later.$\r$\n$\r$\nClose Readest first. Setup installs for your account, with Start menu and desktop shortcuts.$\r$\n$\r$\n$INSTDIR"
LangString Intro ${LANG_SIMPCHINESE} "Readest AI 日语阅读增强版 1.0.0$\r$\n离线假名注音 · 选文对话$\r$\n$\r$\n原作 Readest 0.12.26 由 Bilingify LLC 及贡献者开发。非官方增强版由 77wbq 维护，沿用 AGPL-3.0-or-later 许可。$\r$\n$\r$\n请先关闭 Readest。程序将为当前用户创建桌面和开始菜单快捷方式，安装位置为$\r$\n$INSTDIR"
LangString Intro ${LANG_TRADCHINESE} "Readest AI 日語閱讀增強版 1.0.0$\r$\n離線假名注音 · 選文對話$\r$\n$\r$\n原作 Readest 0.12.26 由 Bilingify LLC 及貢獻者開發。非官方增強版由 77wbq 維護，沿用 AGPL-3.0-or-later 授權。$\r$\n$\r$\n請先關閉 Readest。程式將為目前使用者建立桌面和開始功能表捷徑，安裝位置為$\r$\n$INSTDIR"
LangString KeepData ${LANG_ENGLISH} "Close Readest Study first. Uninstall removes the app and its shortcuts. Books, annotations and settings (including saved keys) will remain in the user folder."
LangString KeepData ${LANG_SIMPCHINESE} "请先关闭 Readest Study。卸载将删除程序和快捷方式，保留书籍、批注和设置（包括已保存的密钥）。"
LangString KeepData ${LANG_TRADCHINESE} "請先關閉 Readest Study。解除安裝將移除程式和捷徑，保留書籍、註記和設定（包含已儲存的金鑰）。"
LangString NeedWeb ${LANG_ENGLISH} "Microsoft Edge WebView2 Runtime is required. Open the Microsoft download page? Then run Setup again."
LangString NeedWeb ${LANG_SIMPCHINESE} "需先安装 Microsoft Edge WebView2 运行时。是否打开微软下载页面？安装完成后请重新运行此安装包。"
LangString NeedWeb ${LANG_TRADCHINESE} "需先安裝 Microsoft Edge WebView2 執行階段。是否開啟微軟下載頁面？安裝完成後請重新執行此安裝檔。"

Function .onInit
  SetShellVarContext current
  StrCpy $INSTDIR "${ROOT}"
  ${IfNot} ${RunningX64}
    MessageBox MB_ICONSTOP "Readest Study requires Windows x64." /SD IDOK
    SetErrorLevel 10
    Abort
  ${EndIf}
  SetRegView 32
  ReadRegStr $0 HKLM "${WEBVIEW}" "pv"
  ${If} $0 == ""
  ${OrIf} $0 == "0.0.0.0"
    ReadRegStr $0 HKCU "${WEBVIEW}" "pv"
    ${If} $0 == ""
    ${OrIf} $0 == "0.0.0.0"
      MessageBox MB_YESNO|MB_ICONQUESTION "$(NeedWeb)" /SD IDNO IDNO noWeb
      ExecShell "open" "https://developer.microsoft.com/microsoft-edge/webview2/"
      noWeb:
      SetErrorLevel 11
      Abort
    ${EndIf}
  ${EndIf}
  SetRegView 64
  IfFileExists "$INSTDIR\readest.exe" 0 ready
  ReadRegStr $0 HKCU "${KEY}" "InstallLocation"
  StrCmp $0 "$INSTDIR" ready
  MessageBox MB_ICONSTOP "Another reader already exists in $INSTDIR." /SD IDOK
  SetErrorLevel 12
  Abort
  ready:
FunctionEnd

Section "Readest Study"
  SetOutPath "$INSTDIR"
  File "payload/readest.exe"
  File "payload/LICENSE"
  File "payload/READING-STUDY.zh-CN.md"
  File "ABOUT.txt"
  SetOutPath "$INSTDIR\licenses"
  File "payload/licenses/Readest.md"
  File "payload/licenses/Kuromoji-LICENSE-2.0.txt"
  File "payload/licenses/Kuromoji-NOTICE.md"
  SetOutPath "$INSTDIR\docs\study"
  File "payload/docs/study/zh-CN.png"
  File "payload/docs/study/portable-selection.png"
  SetOutPath "$INSTDIR"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortCut "$SMPROGRAMS\${APP}.lnk" "$INSTDIR\readest.exe"
  CreateShortCut "$DESKTOP\${APP}.lnk" "$INSTDIR\readest.exe"
  WriteRegStr HKCU "${KEY}" "DisplayName" "${APP} (AI · 日本語)"
  WriteRegStr HKCU "${KEY}" "DisplayVersion" "1.0.0"
  WriteRegStr HKCU "${KEY}" "Publisher" "${OWNER}"
  WriteRegStr HKCU "${KEY}" "URLInfoAbout" "${SITE}"
  WriteRegStr HKCU "${KEY}" "HelpLink" "${SITE}/blob/v1.0.0/READING-STUDY.zh-CN.md"
  WriteRegStr HKCU "${KEY}" "DisplayIcon" "$INSTDIR\readest.exe,0"
  WriteRegStr HKCU "${KEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${KEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegStr HKCU "${KEY}" "QuietUninstallString" '"$INSTDIR\Uninstall.exe" /S'
  WriteRegDWORD HKCU "${KEY}" "NoModify" 1
  WriteRegDWORD HKCU "${KEY}" "NoRepair" 1
SectionEnd

Function un.onInit
  SetShellVarContext current
  SetRegView 64
  StrCmp $INSTDIR "${ROOT}" valid
  SetErrorLevel 13
  Abort
  valid:
FunctionEnd

Section "Uninstall"
  ClearErrors
  Delete "$INSTDIR\readest.exe"
  IfErrors 0 closed
  MessageBox MB_ICONSTOP "Please close Readest Study and try again." /SD IDOK
  SetErrorLevel 14
  Abort
  closed:
  Delete "$SMPROGRAMS\${APP}.lnk"
  Delete "$DESKTOP\${APP}.lnk"
  Delete "$INSTDIR\ABOUT.txt"
  Delete "$INSTDIR\LICENSE"
  Delete "$INSTDIR\READING-STUDY.zh-CN.md"
  Delete "$INSTDIR\licenses\Readest.md"
  Delete "$INSTDIR\licenses\Kuromoji-LICENSE-2.0.txt"
  Delete "$INSTDIR\licenses\Kuromoji-NOTICE.md"
  Delete "$INSTDIR\docs\study\zh-CN.png"
  Delete "$INSTDIR\docs\study\portable-selection.png"
  Delete "$INSTDIR\Uninstall.exe"
  DeleteRegKey HKCU "${KEY}"
  RMDir "$INSTDIR\docs\study"
  RMDir "$INSTDIR\docs"
  RMDir "$INSTDIR\licenses"
  RMDir "$INSTDIR"
SectionEnd
