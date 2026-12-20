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
$exe = (Resolve-Path 'reader/readest.exe').Path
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
    if ($name -eq 'book.opf') { $data = $data.Replace('<spine>', '<spine page-progression-direction="rtl">') }
    if ($name -eq 'a.xhtml') {
      $data = $data.Replace('</head>', '<style>html,body{writing-mode:vertical-rl!important;}p{font-size:23px!important;line-height:1.75!important;}</style></head>')
      $extra = (0..419 | ForEach-Object { "<p>第$($_)話　学校の前で待つ。明日は図書館に行きます。私の友達は朝早く小学校に通い、高校生の姉と駅前で買い物をした。静かな町で家族と一緒に暮らしている。</p>" }) -join ''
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
  Invoke-ReaderAction 'Furigana'
  Start-Sleep -Seconds 5
  Save-ReaderFrame 'vertical'
  $names = (Get-ReaderElements | ForEach-Object { $_.Current.Name }) -join '|'
  $count = [regex]::Matches($names, '\|学校\|').Count
  Write-Output "WINDOWS_HINTS number of annotated school tokens in the chapter: $count"
  if ($count -lt 1 -or $count -gt 60) { throw 'Expected page-local readings' }

  # Chromium omits rt elements from its accessibility tree (including the
  # publisher's original ruby). The base words become separate text nodes.
  if (!$names.Contains('がっこう') -and !($names.Contains('|学校|') -and $names.Contains('|待|'))) {
    throw 'The words were not wrapped in ruby.'
  }
  Write-Output 'Packaged dictionary split ruby bases in vertical writing.'
  $words = Get-ReaderElements | Where-Object { $_.Current.LocalizedControlType -eq 'text' }
  $first = ($words | Where-Object { $_.Current.Name -eq '学校' } | Select-Object -First 1).Current.BoundingRectangle
  $last = ($words | Where-Object { $_.Current.Name -eq 'つ。' } | Select-Object -First 1).Current.BoundingRectangle
  Write-Output "Vertical word coordinates $first and $last"
  if (!$first -or !$last -or $first.Height -lt $first.Width -or $last.Top -lt $first.Top) {
    throw 'Vertical Japanese layout not found'
  }
  [void][StudyWindow]::SetForegroundWindow($reader.MainWindowHandle)
  Invoke-ReaderAction 'Selection chat'
  Start-Sleep -Seconds 3
  Save-ReaderFrame 'wide'
  [void][StudyWindow]::SetForegroundWindow($reader.MainWindowHandle)
  (New-Object -ComObject WScript.Shell).SendKeys('{LEFT}')
  Start-Sleep -Seconds 3
  Save-ReaderFrame 'next'
  $final = (Get-ReaderElements | ForEach-Object { $_.Current.Name }) -join '|'
  if (!$final.Contains('Hide furigana') -or !$final.Contains('|学校|')) { throw 'No readings after resizing' }
} finally {
  if (!$reader.HasExited) { $reader.Kill($true) }
}
