$ErrorActionPreference = 'Stop'
$dir = Join-Path $env:LOCALAPPDATA 'Programs\ReadestStudy'
$app = Join-Path $dir 'readest.exe'
$uninstaller = Join-Path $dir 'Uninstall.exe'
$key = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\77wbq.ReadestStudy'
$setup = (Resolve-Path 'dist\Readest-Study-v1.0.2-Windows-x64-Setup.exe').Path
$start = Join-Path ([Environment]::GetFolderPath('Programs')) 'Readest Study.lnk'
$desktop = Join-Path ([Environment]::GetFolderPath('DesktopDirectory')) 'Readest Study.lnk'
if ((Test-Path -LiteralPath $dir) -or (Test-Path -LiteralPath $key)) { throw 'Requires a fresh test VM' }
function Install-StudyReader {
  $installer = Start-Process -FilePath $setup -ArgumentList '/S' -WindowStyle Hidden -Wait -PassThru
  if ($installer.ExitCode -ne 0) { throw "Install failed: $($installer.ExitCode)" }
  if ((Get-FileHash -LiteralPath $app).Hash -ne $env:READER_SHA) { throw 'Reader changed' }
  $entry = Get-ItemProperty -LiteralPath $key
  if ($entry.DisplayVersion -ne '1.0.2' -or $entry.Publisher -ne '77wbq' -or $entry.InstallLocation -ne $dir -or $entry.UninstallString -ne ('"' + $uninstaller + '"')) { throw 'Incorrect installation metadata' }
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
  for ($i=0;$i -lt 45;$i++) {
    Start-Sleep -Seconds 1
    if ((Get-ReaderElements | Where-Object { $_.Current.Name -eq 'Selection chat' })) { break }
  }
  Start-Sleep -Seconds 2
  Save-ReaderFrame 'opened'
  Get-ReaderElements | ForEach-Object { if ($_.Current.Name) { $_.Current.LocalizedControlType + ' ' + $_.Current.Name } } | Select-Object -First 100
  Invoke-ReaderAction 'Selection chat'
  Invoke-ReaderAction 'Show furigana'
  Start-Sleep -Seconds 4
  Save-ReaderFrame 'study'
  $names = (Get-ReaderElements | ForEach-Object { $_.Current.Name }) -join '|'
  $count = [regex]::Matches($names, '\|学校\|').Count
  Write-Output "WINDOWS_HINTS number of annotated school tokens in the chapter: $count"
  if ($count -lt 1 -or $count -gt 60) { throw 'Expected page-local readings' }
  if (!$names.Contains('Hide furigana')) { throw 'No active switch' }
  # Chromium omits rt elements from its accessibility tree (including the
  # publisher's original ruby). The base words become separate text nodes.
  if (!$names.Contains('がっこう') -and !($names.Contains('|学校|') -and $names.Contains('|待|'))) {
    throw 'The words were not wrapped in ruby.'
  }
  Write-Output 'Packaged dictionary split ruby bases and the Selection chat tab opened.'
  $words = Get-ReaderElements | Where-Object { $_.Current.LocalizedControlType -eq 'text' }
  $first = ($words | Where-Object { $_.Current.Name -eq '学校' } | Select-Object -First 1).Current.BoundingRectangle
  $last = ($words | Where-Object { $_.Current.Name -eq 'つ。' } | Select-Object -First 1).Current.BoundingRectangle
  if (!$first -or !$last) { throw 'Missing word bounds' }
  Write-Output "Selection bounds $first to $last"
  [void][StudyWindow]::SetForegroundWindow($reader.MainWindowHandle)
  $y = [int]($first.Top + $first.Height/2)
  $start = [int]($first.Left + 1)
  $end = [int]($last.Right - 1)
  [void][StudyWindow]::SetCursorPos($start,$y)
  Start-Sleep -Milliseconds 200
  [StudyWindow]::mouse_event(2,0,0,0,0)
  try {
    for ($i=1; $i -le 20; $i++) {
      [void][StudyWindow]::SetCursorPos([int]($start + ($end-$start)*$i/20),$y)
      Start-Sleep -Milliseconds 30
    }
  } finally { [StudyWindow]::mouse_event(4,0,0,0,0) }
  Start-Sleep -Seconds 2
  Save-ReaderFrame 'selection'
  $newNames = (Get-ReaderElements | ForEach-Object { $_.Current.Name }) -join '|'
  Write-Output ($newNames -split 'Resize Notebook')[-1]
  if (!$newNames.Contains('学校の前で待つ。') -or !$newNames.Contains('Explain the grammar.')) {
    throw 'No clean selection in chat'
  }
  Write-Output 'A physical drag placed the original sentence in chat without ruby text.'
  # Dismiss the selection popover, then click inside the page to collapse
  # the DOM range. The reader defers layout changes for active selections.
  (New-Object -ComObject WScript.Shell).SendKeys('{ESC}')
  Start-Sleep -Milliseconds 500
  Invoke-ReaderAction 'Hide furigana'
  foreach ($x in @(($start+42), ($start+25), ($start+53))) {
    [void][StudyWindow]::SetCursorPos($x,$y)
    Start-Sleep -Milliseconds 200
    [StudyWindow]::mouse_event(2,0,0,0,0)
    Start-Sleep -Milliseconds 100
    [StudyWindow]::mouse_event(4,0,0,0,0)
    Start-Sleep -Seconds 1
    $texts = (Get-ReaderElements | ForEach-Object { $_.Current.Name })
    if ($texts -notcontains '学校' -and $texts -contains '学校の前で待つ。') { break }
  }
  Write-Output "Restored node count: $($texts.Count)"
  if ($texts -contains '学校' -or $texts -notcontains '学校の前で待つ。') { throw 'Did not restore plain text' }
  Write-Output 'Plain text restored.'
} finally {
  if (!$reader.HasExited) { $reader.Kill($true) }
}

}
Get-FileHash -LiteralPath $setup -Algorithm SHA256 | Format-List
if ((Get-Item -LiteralPath $setup).VersionInfo.CompanyName -ne '77wbq') { throw 'Missing installer attribution' }
$v1 = Join-Path $env:RUNNER_TEMP 'Readest-v1.0.1-Setup.exe'
Invoke-WebRequest -Uri 'https://github.com/77wbq/readest/releases/download/v1.0.1/Readest-Study-v1.0.1-Windows-x64-Setup.exe' -OutFile $v1
if ((Get-FileHash -LiteralPath $v1).Hash -ne '76ea89643025a1d7b6677aac0292f8a7db71c869c270e26f32b5b941c35ba23d') { throw 'Invalid v1.0.1 installer' }
$previous = Start-Process -FilePath $v1 -ArgumentList '/S' -WindowStyle Hidden -Wait -PassThru
if ($previous.ExitCode -ne 0 -or (Get-ItemProperty -LiteralPath $key).DisplayVersion -ne '1.0.1') { throw 'Failed to install previous version' }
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
Write-Output 'Upgrade and uninstall passed. User data preserved.'
