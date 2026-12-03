param(
  [int]$X = 120,
  [int]$Y = 285
)
Add-Type @"
using System;
using System.Runtime.InteropServices;
public struct MODSTACK_RECT { public int Left; public int Top; public int Right; public int Bottom; }
public class MODSTACK_CLICK {
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hWnd, out MODSTACK_RECT lpRect);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int X, int Y);
  [DllImport("user32.dll")] public static extern void mouse_event(uint dwFlags, uint dx, uint dy, uint dwData, UIntPtr dwExtraInfo);
}
"@
$process = Get-Process electron -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 -and $_.MainWindowTitle -like '*MODSTACK*' } | Select-Object -First 1
if (-not $process) { Write-Error "No Electron window found"; exit 1 }
[MODSTACK_CLICK]::ShowWindow($process.MainWindowHandle, 9) | Out-Null
[MODSTACK_CLICK]::SetForegroundWindow($process.MainWindowHandle) | Out-Null
Start-Sleep -Milliseconds 500
$rect = New-Object MODSTACK_RECT
[MODSTACK_CLICK]::GetWindowRect($process.MainWindowHandle, [ref]$rect) | Out-Null
$absX = $rect.Left + $X
$absY = $rect.Top + $Y
[MODSTACK_CLICK]::SetCursorPos($absX, $absY) | Out-Null
Start-Sleep -Milliseconds 150
[MODSTACK_CLICK]::mouse_event(0x0002, 0, 0, 0, [UIntPtr]::Zero)
[MODSTACK_CLICK]::mouse_event(0x0004, 0, 0, 0, [UIntPtr]::Zero)
Start-Sleep -Milliseconds 900
Write-Output "clicked|$absX|$absY"
