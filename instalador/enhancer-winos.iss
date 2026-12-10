; Enhancer WinOS - instalador (Inno Setup)
#define Versao "0.5.2"
#define Raiz ".."

[Setup]
AppId={{A7C9E2D1-4B63-48F0-9A25-6D8E1F3B7C40}
AppName=Enhancer WinOS
AppVersion={#Versao}
AppPublisher=Xerife Tech
DefaultDirName={localappdata}\Programs\Enhancer WinOS
DefaultGroupName=Enhancer WinOS
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
OutputDir={#Raiz}\dist
OutputBaseFilename=Enhancer-WinOS-{#Versao}-Instalador
SetupIconFile={#Raiz}\app\icone.ico
UninstallDisplayIcon={app}\app\icone.ico
Compression=lzma2/ultra64
SolidCompression=yes
WizardStyle=modern
MinVersion=10.0.22000
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
CloseApplications=yes
RestartApplications=no

[Languages]
Name: "es"; MessagesFile: "compiler:Languages\Spanish.isl"

[Messages]
es.SelectTasksLabel2=Elige qué cambios aplicará Enhancer WinOS en Windows. Podrás modificarlos después desde el panel y revertirlos con un clic.

[Tasks]
Name: "barra"; Description: "Barra de tareas estilo Dock (efecto lupa, cristal y animaciones)"; GroupDescription: "Barra de tareas:"
Name: "barra\visao"; Description: "Ocultar el botón Vista de tareas"; GroupDescription: "Barra de tareas:"; Flags: unchecked
Name: "menu"; Description: "Nuevo menú Inicio a pantalla completa, con aplicaciones por categorías (botón Inicio y tecla Windows)"; GroupDescription: "Menú Inicio y centros:"
Name: "central"; Description: "Nuevos Centro de control y Centro de notificaciones (Wi-Fi, sonido, música, notificaciones y calendario; área de notificación, reloj, Win+A y Win+N)"; GroupDescription: "Menú Inicio y centros:"
Name: "tema"; Description: "Modo oscuro y transparencia"; GroupDescription: "Apariencia:"
Name: "fundo"; Description: "Fondo gaming de Enhancer (16 fondos 4K para elegir desde el panel)"; GroupDescription: "Apariencia:"
Name: "widgets"; Description: "Widgets en el escritorio (hora, tiempo, cotizaciones y otros; puedes añadir más desde el panel)"; GroupDescription: "Widgets:"
Name: "iniciar"; Description: "Iniciar con Windows"; GroupDescription: "Otros:"
Name: "atalho"; Description: "Acceso directo al panel en el escritorio"; GroupDescription: "Otros:"; Flags: unchecked

[Files]
Source: "{#Raiz}\barra\target\release\enhancer-barra.exe"; DestDir: "{app}\bin"; Flags: ignoreversion
; cada versão do módulo tem um nome próprio (a anterior pode estar em uso pela barra)
Source: "{#Raiz}\barra\target\release\enhancer_barra.dll"; DestDir: "{app}\bin"; DestName: "enhancer_barra_{#Versao}.dll"; Flags: ignoreversion
Source: "{#Raiz}\app\main.js"; DestDir: "{app}\app"; Flags: ignoreversion
Source: "{#Raiz}\app\preload.js"; DestDir: "{app}\app"; Flags: ignoreversion
Source: "{#Raiz}\app\package.json"; DestDir: "{app}\app"; Flags: ignoreversion
Source: "{#Raiz}\app\widgets.html"; DestDir: "{app}\app"; Flags: ignoreversion
Source: "{#Raiz}\app\painel.html"; DestDir: "{app}\app"; Flags: ignoreversion
Source: "{#Raiz}\app\menu.html"; DestDir: "{app}\app"; Flags: ignoreversion
Source: "{#Raiz}\app\apps.ps1"; DestDir: "{app}\app"; Flags: ignoreversion
Source: "{#Raiz}\app\central.html"; DestDir: "{app}\app"; Flags: ignoreversion
Source: "{#Raiz}\app\central.ps1"; DestDir: "{app}\app"; Flags: ignoreversion
Source: "{#Raiz}\app\notificacoes.html"; DestDir: "{app}\app"; Flags: ignoreversion
Source: "{#Raiz}\app\aparencia-central.js"; DestDir: "{app}\app"; Flags: ignoreversion
Source: "{#Raiz}\app\tras.ps1"; DestDir: "{app}\app"; Flags: ignoreversion
Source: "{#Raiz}\app\fundo.ps1"; DestDir: "{app}\app"; Flags: ignoreversion
Source: "{#Raiz}\app\sistema.ps1"; DestDir: "{app}\app"; Flags: ignoreversion
Source: "{#Raiz}\app\icone.ico"; DestDir: "{app}\app"; Flags: ignoreversion
Source: "{#Raiz}\app\icone.png"; DestDir: "{app}\app"; Flags: ignoreversion
Source: "{#Raiz}\app\node_modules\electron\dist\*"; DestDir: "{app}\app\node_modules\electron\dist"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "{#Raiz}\fundos\*.png"; DestDir: "{app}\fundos"; Flags: ignoreversion skipifsourcedoesntexist
Source: "{#Raiz}\fundos\*.jpg"; DestDir: "{app}\fundos"; Flags: ignoreversion
Source: "{#Raiz}\aplicar.ps1"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#Raiz}\restaurar.ps1"; DestDir: "{app}"; Flags: ignoreversion

[InstallDelete]
Type: files; Name: "{app}\bin\enhancer_barra_*.dll"

[Icons]
Name: "{group}\Enhancer WinOS"; Filename: "{app}\app\node_modules\electron\dist\electron.exe"; Parameters: """{app}\app"" --painel"; IconFilename: "{app}\app\icone.ico"; Comment: "Configuración de Enhancer WinOS"
Name: "{group}\Volver a Windows original"; Filename: "powershell.exe"; Parameters: "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File ""{app}\restaurar.ps1"""; IconFilename: "{app}\app\icone.ico"
Name: "{autodesktop}\Enhancer WinOS"; Filename: "{app}\app\node_modules\electron\dist\electron.exe"; Parameters: """{app}\app"" --painel"; IconFilename: "{app}\app\icone.ico"; Tasks: atalho

[Run]
Filename: "powershell.exe"; Parameters: "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File ""{app}\aplicar.ps1"" {code:Opcoes}"; StatusMsg: "Aplicando los cambios visuales en Windows..."; Flags: runhidden waituntilterminated
Filename: "{app}\app\node_modules\electron\dist\electron.exe"; Parameters: """{app}\app"" --painel"; Description: "Abrir el panel de Enhancer WinOS"; Flags: postinstall nowait skipifsilent

[UninstallRun]
Filename: "powershell.exe"; Parameters: "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File ""{app}\restaurar.ps1"""; RunOnceId: "Restaurar"; Flags: runhidden waituntilterminated

[UninstallDelete]
Type: filesandordirs; Name: "{app}"
Type: filesandordirs; Name: "{userappdata}\Enhancer WinOS"

[Code]
function PrepararCierreAplicacion(): Boolean;
var
  Codigo: Integer;
  Resultado: Boolean;
begin
  Resultado := Exec(
    'powershell.exe',
    '-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -Command "$base = [Environment]::ExpandEnvironmentVariables(''{LOCALAPPDATA}\\Programs\\Enhancer WinOS''); Get-CimInstance Win32_Process | Where-Object { ($_.ExecutablePath -and $_.ExecutablePath.StartsWith($base, [StringComparison]::OrdinalIgnoreCase)) -or ($_.CommandLine -and $_.CommandLine.Contains($base)) } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }; Get-Process enhancer-barra -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue; Start-Sleep -Milliseconds 1200"',
    '',
    SW_HIDE,
    ewWaitUntilTerminated,
    Codigo
  );
  Result := Resultado and (Codigo = 0);
end;

function PrepareToInstall(var NeedsRestart: Boolean): String;
begin
  Result := '';
  PrepararCierreAplicacion();
end;

function Opcoes(P: String): String;
begin
  Result := '';
  if not WizardIsTaskSelected('barra') then Result := Result + ' -SemBarra';
  if WizardIsTaskSelected('barra\visao') then Result := Result + ' -EsconderVisao';
  if not WizardIsTaskSelected('tema') then Result := Result + ' -SemTema';
  if not WizardIsTaskSelected('fundo') then Result := Result + ' -SemFundo';
  if not WizardIsTaskSelected('widgets') then Result := Result + ' -SemWidgets';
  if not WizardIsTaskSelected('iniciar') then Result := Result + ' -SemIniciar';
  if not WizardIsTaskSelected('menu') then Result := Result + ' -SemMenu';
  if not WizardIsTaskSelected('central') then Result := Result + ' -SemCentral';
end;
