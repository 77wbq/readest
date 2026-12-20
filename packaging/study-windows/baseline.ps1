$ErrorActionPreference = 'Stop'
$dir = Join-Path $env:LOCALAPPDATA 'Programs\ReadestStudy'
$app = Join-Path $dir 'readest.exe'
$uninstaller = Join-Path $dir 'Uninstall.exe'
$key = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\77wbq.ReadestStudy'
$setup = (Resolve-Path 'dist\Readest-Study-v1.0.0-Windows-x64-Setup.exe').Path
$start = Join-Path ([Environment]::GetFolderPath('Programs')) 'Readest Study.lnk'
$desktop = Join-Path ([Environment]::GetFolderPath('DesktopDirectory')) 'Readest Study.lnk'
if ((Test-Path -LiteralPath $dir) -or (Test-Path -LiteralPath $key)) { throw 'Requires a fresh test VM' }
function Install-StudyReader {
  $installer = Start-Process -FilePath $setup -ArgumentList '/S' -WindowStyle Hidden -Wait -PassThru
  if ($installer.ExitCode -ne 0) { throw "Install failed: $($installer.ExitCode)" }
  if ((Get-FileHash -LiteralPath $app).Hash -ne 'E13FC1BD88FDE561A975D09BDDC7E1812D09BAE93DC0972A9F1D539FE1AA03CB') { throw 'Reader changed' }
  $entry = Get-ItemProperty -LiteralPath $key
  if ($entry.Publisher -ne '77wbq' -or $entry.InstallLocation -ne $dir -or $entry.UninstallString -ne ('"' + $uninstaller + '"')) { throw 'Incorrect installation metadata' }
  $shell = New-Object -ComObject WScript.Shell
  foreach ($link in @($start, $desktop)) {
    if (!(Test-Path -LiteralPath $link) -or $shell.CreateShortcut($link).TargetPath -ne $app) { throw "Broken shortcut: $link" }
  }
  foreach ($file in @('ABOUT.txt','LICENSE','licenses\Kuromoji-NOTICE.md','licenses\Kuromoji-LICENSE-2.0.txt','Uninstall.exe')) {
    if (!(Test-Path -LiteralPath (Join-Path $dir $file))) { throw "Missing $file" }
  }
  Write-Output "Verified application, publisher, uninstall entry, licenses and shortcuts"
}
function Read-InstalledBook {
# Run against the isolated, generated sample on a fresh Windows runner.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName UIAutomationClient,UIAutomationTypes,System.Drawing
Add-Type @'
using System;
using System.Runtime.InteropServices;
public static class StudyWindow {
    [DllImport("user32.dll")] public static extern bool SetCursorPos(int x,int y);
    [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hwnd);
    [DllImport("user32.dll")] public static extern void mouse_event(uint flags,uint dx,uint dy,uint data,UIntPtr extra);
    [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr hwnd,IntPtr hdc,uint flags);
    [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr hwnd,int command);
}
'@
$exe = $app
$book = Join-Path (Get-Location) 'sample.epub'
$zip = [IO.Compression.ZipFile]::Open($book,[IO.Compression.ZipArchiveMode]::Create)
try {
  $fixture = Get-Content -LiteralPath './apps/readest-app/e2e/fixtures/studyBook.ts' -Encoding utf8 -Raw
  $entries = [regex]::Matches($fixture, "(?:'([^']+)'|(mimetype)): strToU8\('([^']+)'\)")
  if ($entries.Count -ne 4) { throw 'Missing sample files' }
  foreach ($entry in $entries) {
    $name = $entry.Groups[1].Value + $entry.Groups[2].Value
    $stream = $zip.CreateEntry($name, [IO.Compression.CompressionLevel]::NoCompression).Open()
    $data = $entry.Groups[3].Value
    if ($name -eq 'a.xhtml') {
      $extra = (0..419 | ForEach-Object { "<p>第$($_)話　学校の前で待つ。明日は図書館に行きます。</p>" }) -join ''
      $data = $data.Replace('</body>', $extra+'</body>')
    }
    try { $stream.Write([Text.Encoding]::UTF8.GetBytes($data)) }
    finally { $stream.Dispose() }
  }
} finally { $zip.Dispose() }

function Get-ReaderElements {
  $appWindow.FindAll([System.Windows.Automation.TreeScope]::Descendants,[System.Windows.Automation.Condition]::TrueCondition)
}
function Save-ReaderFrame([string] $label) {
  $rect = $appWindow.Current.BoundingRectangle
  $frame = [Drawing.Bitmap]::new([int]$rect.Width,[int]$rect.Height)
  $g = [Drawing.Graphics]::FromImage($frame)
  $hdc = $g.GetHdc()
  try { [void][StudyWindow]::PrintWindow($reader.MainWindowHandle,$hdc,2) }
  finally { $g.ReleaseHdc($hdc); $g.Dispose() }
  $frame.Save((Join-Path (Get-Location) "portable-$label.png"), [Drawing.Imaging.ImageFormat]::Png)
  $frame.Dispose()
}
function Invoke-ReaderAction([string] $label) {
  $btn = Get-ReaderElements | Where-Object { $_.Current.Name -eq $label -and $_.Current.ControlType.ProgrammaticName -eq 'ControlType.Button' } | Select-Object -First 1
  if (!$btn) { throw "Cannot find $label" }
  $patterns = $btn.GetSupportedPatterns().ProgrammaticName
  Write-Output "Activating $label with $patterns"
  if ($patterns -contains 'TogglePatternIdentifiers.Pattern') {
    $btn.GetCurrentPattern([System.Windows.Automation.TogglePattern]::Pattern).Toggle()
  } elseif ($patterns -contains 'InvokePatternIdentifiers.Pattern') {
    $btn.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern).Invoke()
  } else {
    $btn.SetFocus()
    Start-Sleep -Milliseconds 300
    (New-Object -ComObject WScript.Shell).SendKeys('{ENTER}')
  }
  Start-Sleep -Seconds 2
}
$env:WEBVIEW2_USER_DATA_FOLDER = Join-Path $env:RUNNER_TEMP 'readest-study-webview'
Get-FileHash -LiteralPath $exe -Algorithm SHA256 | Format-List
$reader = Start-Process -FilePath $exe -ArgumentList ('"' + $book + '"') -WorkingDirectory (Split-Path $exe) -WindowStyle Hidden -PassThru
try {
  for ($i=0;$i -lt 45;$i++) {
    Start-Sleep -Seconds 1
    $reader.Refresh()
    if ($reader.HasExited) { throw 'Exited during startup' }
    if ($reader.MainWindowTitle -like '*雨の日*') { break }
  }
  if ($reader.MainWindowTitle -notlike '*雨の日*') { throw 'No reader title' }
  Write-Output $reader.MainWindowTitle
  [void][StudyWindow]::ShowWindow($reader.MainWindowHandle,3)
  $appWindow = [System.Windows.Automation.AutomationElement]::FromHandle($reader.MainWindowHandle)
  [void](Get-ReaderElements)
  Start-Sleep -Seconds 4
  Save-ReaderFrame 'opened'
  Get-ReaderElements | ForEach-Object { if ($_.Current.Name) { $_.Current.LocalizedControlType + ' ' + $_.Current.Name } } | Select-Object -First 100
  Invoke-ReaderAction 'Selection chat'
  Invoke-ReaderAction 'Show furigana'
  Start-Sleep -Seconds 4
  Save-ReaderFrame 'study'
  $names = (Get-ReaderElements | ForEach-Object { $_.Current.Name }) -join '|'
  $count = [regex]::Matches($names, '\|学校\|').Count
  Write-Output "WINDOWS_HINTS visible and hidden school readings: $count"
  if ($count -lt 1) { throw 'Expected visible readings' }
  if (!$names.Contains('Hide furigana')) { throw 'No active switch' }
  # Chromium omits rt elements from its accessibility tree (including the
  # publisher's original ruby). The base words become separate text nodes.
  if (!$names.Contains('がっこう') -and !($names.Contains('|学校|') -and $names.Contains('|待|'))) {
    throw 'The words were not wrapped in ruby.'
  }
  Write-Output 'Packaged dictionary split ruby bases and the Selection chat tab opened.'

} finally {
  if (!$reader.HasExited) { $reader.Kill($true) }
}

}
Get-FileHash -LiteralPath $setup -Algorithm SHA256 | Format-List
if ((Get-Item -LiteralPath $setup).VersionInfo.CompanyName -ne '77wbq') { throw 'Missing installer attribution' }
Install-StudyReader
$keep = Join-Path $dir 'test-book.txt'
Set-Content -LiteralPath $keep -Value 'my books' -NoNewline
Install-StudyReader
if ((Get-Content -LiteralPath $keep -Raw) -ne 'my books') { throw 'Reinstall modified data' }
Read-InstalledBook
Start-Sleep -Seconds 2
$removal = Start-Process -FilePath $uninstaller -ArgumentList '/S' -WindowStyle Hidden -Wait -PassThru
if ($removal.ExitCode -ne 0) { throw "Uninstall failed: $($removal.ExitCode)" }
for ($i=0;$i -lt 20 -and (Test-Path -LiteralPath $uninstaller);$i++) { Start-Sleep -Seconds 1 }
foreach ($path in @($app, $uninstaller, $key, $start, $desktop)) {
  if (Test-Path -LiteralPath $path) { throw "Stale installation entry: $path" }
}
if ((Get-Content -LiteralPath $keep -Raw) -ne 'my books') { throw 'Uninstall modified user data' }
Write-Output 'Reinstall and uninstall passed. User data preserved.'
