Add-Type -AssemblyName System.Drawing
Add-Type @"
using System;
using System.Runtime.InteropServices;
public struct MODSTACK_RECT { public int Left; public int Top; public int Right; public int Bottom; }
public class MODSTACK_CAPTURE {
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hWnd, out MODSTACK_RECT lpRect);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);
}
"@

$process = Get-Process electron -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 -and $_.MainWindowTitle -like '*MODSTACK*' } | Select-Object -First 1
if (-not $process) { Write-Error "No Electron window found"; exit 1 }

[MODSTACK_CAPTURE]::ShowWindow($process.MainWindowHandle, 9) | Out-Null
[MODSTACK_CAPTURE]::SetForegroundWindow($process.MainWindowHandle) | Out-Null
Start-Sleep -Milliseconds 700

$rect = New-Object MODSTACK_RECT
[MODSTACK_CAPTURE]::GetWindowRect($process.MainWindowHandle, [ref]$rect) | Out-Null
$width = $rect.Right - $rect.Left
$height = $rect.Bottom - $rect.Top
if ($width -le 0 -or $height -le 0) { Write-Error "Bad window rectangle"; exit 1 }

$bitmap = New-Object System.Drawing.Bitmap($width, $height)
$graphics = [System.Drawing.Graphics]::FromImage($bitmap)
$graphics.CopyFromScreen($rect.Left, $rect.Top, 0, 0, $bitmap.Size)
$output = Join-Path (Get-Location) "artifacts\desktop-window.png"
New-Item -ItemType Directory -Force -Path (Split-Path $output) | Out-Null
$bitmap.Save($output, [System.Drawing.Imaging.ImageFormat]::Png)
$graphics.Dispose()
$bitmap.Dispose()
Write-Output "$output|${width}x${height}"
