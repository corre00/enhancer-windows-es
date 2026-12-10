# Enhancer WinOS: aplica los cambios visuales. Cada componente se puede desactivar desde las opciones del instalador.
param(
  [string]$Fundo = 'gamer-guerreiro-cyberpunk',
  [switch]$SemFundo,        # não troca o plano de fundo
  [switch]$SemTema,         # não liga modo escuro/transparência
  [switch]$SemBarra,        # não mexe na barra de tarefas
  [switch]$SemWidgets,      # não mostra os widgets
  [switch]$EsconderVisao,   # esconde o botão Visão de Tarefas
  [switch]$SemIniciar,      # não inicia junto com o Windows
  [switch]$SemMenu,         # mantém o Menu Iniciar do Windows
  [switch]$SemCentral       # mantém a central de controle do Windows
)
$ErrorActionPreference = 'Continue'
$raiz = $PSScriptRoot
$bin = Join-Path $raiz 'bin'
$app = Join-Path $raiz 'app'
$electron = Join-Path $app 'node_modules\electron\dist\electron.exe'

# 1) Copia de seguridad de los ajustes que se modificarán (solo la primera vez)
$bk = Join-Path $raiz 'backup'
if (-not (Test-Path (Join-Path $bk 'personalize.reg'))) {
  New-Item -ItemType Directory -Force $bk | Out-Null
  reg export 'HKCU\Software\Microsoft\Windows\CurrentVersion\Themes\Personalize' (Join-Path $bk 'personalize.reg') /y | Out-Null
  reg export 'HKCU\Software\Microsoft\Windows\CurrentVersion\Explorer\StuckRects3' (Join-Path $bk 'stuckrects3.reg') /y | Out-Null
  reg export 'HKCU\Software\Microsoft\Windows\CurrentVersion\Explorer\Advanced' (Join-Path $bk 'explorer-advanced.reg') /y | Out-Null
  reg export 'HKCU\Software\Microsoft\Windows\CurrentVersion\Search' (Join-Path $bk 'search.reg') /y | Out-Null
  reg export 'HKCU\Control Panel\Desktop' (Join-Path $bk 'desktop.reg') /y | Out-Null
}

Add-Type -Name W -Namespace EnhA -MemberDefinition '[DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int SystemParametersInfo(int a, int b, string c, int d);'

# 2) Fondo de pantalla
if (-not $SemFundo) {
  $png = @('.jpg', '.png') | ForEach-Object { Join-Path $raiz "fundos\$Fundo$_" } | Where-Object { Test-Path $_ } | Select-Object -First 1
  if (Test-Path $png) { [EnhA.W]::SystemParametersInfo(20, 0, $png, 3) | Out-Null }
}

# 3) Modo oscuro y transparencia (el efecto acrílico de Windows requiere la transparencia activada)
if (-not $SemTema) {
  $p = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Themes\Personalize'
  Set-ItemProperty $p AppsUseLightTheme 0 -Type DWord; Set-ItemProperty $p SystemUsesLightTheme 0 -Type DWord; Set-ItemProperty $p EnableTransparency 1 -Type DWord
}

# 4) Configuración de la barra (el módulo vuelve a leer este archivo en tiempo real)
$cfgDir = Join-Path $raiz 'config'; New-Item -ItemType Directory -Force $cfgDir | Out-Null
$cfgBarra = Join-Path $cfgDir 'barra.json'
if (-not (Test-Path $cfgBarra)) {
  [ordered]@{ lupa = $true; lupa_max = 1.4; lupa_raio = 120; afastar = $true; subir = 2; pulo = $true; animar_icones = $true; vidro = 'windows';
    ponto_discreto = $true; esconder_pesquisa = $true; esconder_visao_tarefas = [bool]$EsconderVisao; esconder_widgets = $true; auto_esconder = $false; menu_iniciar = -not $SemMenu; central = -not $SemCentral } |
    ConvertTo-Json | Set-Content $cfgBarra -Encoding ASCII
}
$cfgApp = Join-Path $app 'config.json'
$c = if (Test-Path $cfgApp) { Get-Content $cfgApp -Raw -Encoding UTF8 | ConvertFrom-Json } else { [pscustomobject]@{ cidade = @{ nome = 'Sao Paulo'; lat = -23.55; lon = -46.63 } } }
$c | Add-Member -NotePropertyName widgets -NotePropertyValue (-not $SemWidgets) -Force
[IO.File]::WriteAllText($cfgApp, ($c | ConvertTo-Json -Depth 4))

# 5) Barra de Windows estilo Dock: iconos centrados y módulo cargado en la barra original
Get-Process enhancer-barra -ErrorAction SilentlyContinue | Stop-Process -Force
if (-not $SemBarra) {
  $adv = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\Advanced'
  Set-ItemProperty $adv TaskbarAl 1 -Type DWord
  Stop-Process -Name explorer -Force; Start-Sleep 2; if (-not (Get-Process explorer -ErrorAction SilentlyContinue)) { Start-Process explorer.exe }
  Remove-Item (Join-Path $cfgDir 'desligado-por-seguranca.txt') -ErrorAction SilentlyContinue
  Start-Process (Join-Path $bin 'enhancer-barra.exe') -ArgumentList '--vigiar'   # carrega agora e sempre que a barra reiniciar
}

# 6) Inicio automático con Windows
$run = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run'
Remove-ItemProperty $run -Name 'EnhancerWinOS','EnhancerWinOS-Widgets' -ErrorAction SilentlyContinue
if (-not $SemIniciar) {
  if (-not $SemBarra) { Set-ItemProperty $run 'EnhancerWinOS' ('"' + (Join-Path $bin 'enhancer-barra.exe') + '" --vigiar') }
  if (-not $SemWidgets -or -not $SemMenu -or -not $SemCentral) { Set-ItemProperty $run 'EnhancerWinOS-Widgets' ('"' + $electron + '" "' + $app + '"') }
}

# 7) Widgets
Get-Process electron -ErrorAction SilentlyContinue | Where-Object { $_.Path -like "$raiz*" } | Stop-Process -Force
if (-not $SemWidgets -or -not $SemMenu -or -not $SemCentral) { Start-Process -FilePath $electron -ArgumentList "`"$app`"" -WindowStyle Hidden }
Write-Output "OK: Enhancer WinOS aplicado"
