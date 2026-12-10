# Enhancer WinOS: revierte los cambios, cierra el Dock y restaura la barra, el fondo y el tema anteriores.
$raiz = $PSScriptRoot
$app = Join-Path $raiz 'app'
Get-Process electron -ErrorAction SilentlyContinue | Where-Object { $_.Path -like "$raiz*" } | Stop-Process -Force
Get-Process enhancer-barra -ErrorAction SilentlyContinue | Stop-Process -Force
Start-Sleep -Milliseconds 800   # espera a que Windows libere los archivos antes de que el desinstalador elimine la carpeta
Remove-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run' -Name 'EnhancerWinOS','EnhancerWinOS-Widgets' -ErrorAction SilentlyContinue

Add-Type @'
using System; using System.Runtime.InteropServices;
public class EnhWinR {
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int SystemParametersInfo(int a, int b, string c, int d);
  [StructLayout(LayoutKind.Sequential)] public struct APPBARDATA { public int cbSize; public IntPtr hWnd; public uint cb; public uint edge; public int l,t,r,b; public IntPtr lParam; }
  [DllImport("shell32.dll")] public static extern IntPtr SHAppBarMessage(uint msg, ref APPBARDATA d);
  [DllImport("user32.dll")] public static extern IntPtr FindWindow(string c, string w);
  public static void Mostrar() { APPBARDATA d = new APPBARDATA(); d.cbSize = Marshal.SizeOf(d); d.hWnd = FindWindow("Shell_TrayWnd", null); d.lParam = (IntPtr)2; SHAppBarMessage(10, ref d); }
}
'@
[EnhWinR]::Mostrar()

$bk = Join-Path $raiz 'backup'
if (Test-Path (Join-Path $bk 'personalize.reg')) { reg import (Join-Path $bk 'personalize.reg') 2>$null }
# Barra de tareas: restaura los valores de la copia de seguridad (las claves inexistentes vuelven al valor predeterminado de Windows)
$adv = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\Advanced'
foreach ($n in 'TaskbarAl','ShowTaskViewButton','TaskbarDa') { Remove-ItemProperty $adv $n -ErrorAction SilentlyContinue }
if (Test-Path (Join-Path $bk 'explorer-advanced.reg')) { reg import (Join-Path $bk 'explorer-advanced.reg') 2>$null }
if (Test-Path (Join-Path $bk 'search.reg')) { reg import (Join-Path $bk 'search.reg') 2>$null }
Stop-Process -Name explorer -Force; Start-Sleep 2; if (-not (Get-Process explorer -ErrorAction SilentlyContinue)) { Start-Process explorer.exe }
$wp = (Get-Content (Join-Path $bk 'desktop.reg') -Encoding Unicode | Select-String '^"WallPaper"=').ToString() -replace '^"WallPaper"="(.*)"$', '$1' -replace '\\\\', '\'
if ($wp) { [EnhWinR]::SystemParametersInfo(20, 0, $wp, 3) | Out-Null }
Write-Output "OK: se ha restaurado la apariencia original"
