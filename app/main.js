// Enhancer WinOS — widgets da área de trabalho + painel de configurações
// (a barra de tarefas é a do próprio Windows, modificada pelo módulo em bin\)
const { app, BrowserWindow, ipcMain, screen, nativeTheme, systemPreferences, Menu, net, shell } = require('electron');
const { spawn, execFile } = require('child_process');
const os = require('os');
const path = require('path');
const fs = require('fs');

const RAIZ = path.join(__dirname, '..');
const CONFIG = path.join(__dirname, 'config.json');
const CONFIG_BARRA = path.join(RAIZ, 'config', 'barra.json');
const TRAVA = path.join(RAIZ, 'config', 'desligado-por-seguranca.txt');
const FUNDOS = path.join(RAIZ, 'fundos');
const querPainel = process.argv.includes('--painel');

if (!app.requestSingleInstanceLock()) { app.quit(); }
app.on('second-instance', (_e, argv) => { if (argv.includes('--painel')) abrirPainel(); if (argv.includes('--menu')) alternarMenu(); if (argv.includes('--central')) alternarCentral(); });

const lerJson = (f, padrao = {}) => { try { return JSON.parse(fs.readFileSync(f, 'utf8').replace(/^﻿/, '')); } catch { return padrao; } };
const lerConfig = () => lerJson(CONFIG, { widgets: true });

let widgets, painel;
function area() {
  const { workArea } = screen.getPrimaryDisplay();
  const c = lerConfig(), W = Math.round(300 * Math.max(.8, Math.min(1.4, +c.widgets_escala || 1)));
  const columnas = Math.max(1, Math.min(3, Number(c.widgets_columnas) || 3));
  const ancho = Math.min(workArea.width - 28, columnas * W + (columnas - 1) * 10);
  const x = c.widgets_lado === 'esquerda' ? workArea.x + 14 : workArea.x + workArea.width - ancho - 14;
  return { x, y: workArea.y + 14, width: ancho, height: workArea.height - 28 };
}

function criarWidgets() {
  if (lerConfig().widgets === false) return;
  widgets = new BrowserWindow({
    ...area(),
    frame: false, transparent: true, backgroundColor: '#00000000', roundedCorners: false, thickFrame: false,
    resizable: false, minimizable: false, skipTaskbar: true, hasShadow: false, show: false, alwaysOnTop: true, focusable: false,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false }
  });
  widgets.setIgnoreMouseEvents(true, { forward: true });
  widgets.loadFile('widgets.html');
  widgets.once('ready-to-show', () => {
    widgets.showInactive();
    // Mantiene el comportamiento original de la versión base.
    setTimeout(() => { widgets.setAlwaysOnTop(false); mandarParaTras(widgets); }, 400);
  });
  widgets.on('closed', () => { widgets = null; });
}

function mandarParaTras(win) {
  if (!win || win.isDestroyed()) return;
  const h = win.getNativeWindowHandle().readBigUInt64LE(0).toString();
  ps(['-File', path.join(__dirname, 'tras.ps1'), '-Handle', h]);
}

function ps(args) {
  return new Promise(res => {
    const p = spawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', ...args], { windowsHide: true });
    let saida = ''; p.stdout.on('data', d => saida += d); p.on('close', () => res(saida.trim())); p.on('error', () => res(''));
  });
}

function abrirPainel() {
  if (painel && !painel.isDestroyed()) { painel.show(); painel.focus(); return; }
  nativeTheme.themeSource = 'dark';
  painel = new BrowserWindow({
    width: 980, height: 680, minWidth: 760, minHeight: 520, title: 'Enhancer WinOS',
    backgroundMaterial: 'mica', backgroundColor: '#00000000', autoHideMenuBar: true,
    titleBarStyle: 'hidden', titleBarOverlay: { color: '#00000000', symbolColor: '#ffffff', height: 40 },
    icon: path.join(__dirname, 'icone.ico'), show: false,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false }
  });
  painel.loadFile('painel.html');
  painel.once('ready-to-show', () => painel.show());
  painel.on('closed', () => { painel = null; if (!widgets && !menu && !central) app.quit(); });
}

// ---- comunicação com as telas ----
ipcMain.handle('config', () => lerConfig());
ipcMain.handle('cor', () => '#' + systemPreferences.getAccentColor().slice(0, 6));
ipcMain.handle('barra:ler', () => lerJson(CONFIG_BARRA));
ipcMain.handle('barra:salvar', (_e, c) => {
  fs.mkdirSync(path.dirname(CONFIG_BARRA), { recursive: true });
  fs.writeFileSync(CONFIG_BARRA, JSON.stringify(c, null, 2));   // o módulo da barra relê sozinho em ~1 s
  return true;
});
ipcMain.handle('app:salvar', (_e, mudancas) => salvarApp(mudancas));
function salvarApp(mudancas) {
  const c = { ...lerConfig(), ...mudancas };
  fs.writeFileSync(CONFIG, JSON.stringify(c, null, 2));
  if (c.widgets === false && widgets) widgets.close();
  else if (c.widgets !== false && !widgets) criarWidgets();
  else if (widgets) { const lado = widgets.getBounds().x; widgets.setBounds(area()); if (widgets.getBounds().x !== lado) mandarParaTras(widgets); widgets.webContents.send('config:mudou', c); }
  if (painel && !painel.isDestroyed()) painel.webContents.send('config:mudou', c);
  if ('central_aparencia' in mudancas) [central, notif].forEach(j => { if (j && !j.isDestroyed()) { aplicarEfeito(j, c); j.webContents.send('config:mudou', c); } });
  return c;
}
ipcMain.handle('fundos:listar', () => fs.readdirSync(FUNDOS).filter(f => /\.(png|jpe?g)$/i.test(f))
  .sort((a, b) => /\.jpe?g$/i.test(b) - /\.jpe?g$/i.test(a) || a.localeCompare(b))
  .map(f => ({ nome: f.replace(/\.(png|jpe?g)$/i, ''), arquivo: 'file:///' + path.join(FUNDOS, f).replace(/\\/g, '/') })));
const arquivoFundo = nome => ['.jpg', '.jpeg', '.png'].map(x => path.join(FUNDOS, nome + x)).find(p => fs.existsSync(p));
ipcMain.handle('fundo:aplicar', async (_e, nome) => {
  if (!/^[\w-]+$/.test(nome)) return false;
  const arq = arquivoFundo(nome); if (!arq) return false;
  await ps(['-File', path.join(__dirname, 'fundo.ps1'), '-Arquivo', arq]);
  return true;
});
ipcMain.handle('estado', async () => {
  const vigia = await ps(['-Command', "if (Get-Process enhancer-barra -ErrorAction SilentlyContinue) { 'sim' } else { 'nao' }"]);
  return { desligado: fs.existsSync(TRAVA) ? fs.readFileSync(TRAVA, 'utf8') : null, vigia: vigia === 'sim' };
});
ipcMain.handle('religar', () => {
  try { fs.unlinkSync(TRAVA); } catch {}
  spawn(path.join(RAIZ, 'bin', 'enhancer-barra.exe'), ['--vigiar'], { detached: true, stdio: 'ignore' }).unref();
  return true;
});
ipcMain.handle('restaurar', async () => {
  await ps(['-File', path.join(RAIZ, 'restaurar.ps1')]);
  app.quit();
});

app.whenReady().then(() => {
  // Migración única: añade el monitor completo justo debajo de Cotizaciones.
  const cfgInicial = lerConfig();
  // Migra las tareas antiguas con marcas Markdown a proyectos y subtareas reales.
  if (!cfgInicial.tareas_estructura_v1 && Array.isArray(cfgInicial.tarefas)) {
    let proyectoActual = '';
    cfgInicial.tarefas = cfgInicial.tarefas.map((entrada, i) => {
      const item = typeof entrada === 'string' ? { texto: entrada } : { ...(entrada || {}) };
      const original = String(item.texto || '').trim();
      const marca = original.match(/^[-*]\s*\[([ x])\]\s*/i);
      const esProyecto = !marca && (/^\d+[.)]\s+/.test(original) || /lista de proyectos pendientes/i.test(original));
      const texto = original.replace(/^[-*]\s*\[[ x]\]\s*/i, '').replace(/^\d+[.)]\s+/, '').replace(/^[-*]\s+/, '').trim();
      const id = String(item.id || ('legacy-' + i));
      const tipo = item.tipo || (esProyecto ? 'proyecto' : 'tarea');
      if (tipo === 'proyecto') proyectoActual = id;
      return { ...item, id, texto, tipo, proyecto: item.proyecto || (tipo === 'tarea' ? proyectoActual : ''),
        prioridad: ['alta','media','baja'].includes(item.prioridad) ? item.prioridad : 'media',
        feita: item.feita !== undefined ? !!item.feita : !!(marca && marca[1].toLowerCase() === 'x') };
    }).filter(x => x.texto);
    cfgInicial.tareas_estructura_v1 = true;
    fs.writeFileSync(CONFIG, JSON.stringify(cfgInicial, null, 2));
  }
  if (!cfgInicial.sistema_completo_v1) {
    if (Array.isArray(cfgInicial.widgets_columnas_lista)) {
      const grupos = [0, 1, 2].map(i => Array.isArray(cfgInicial.widgets_columnas_lista[i]) ? cfgInicial.widgets_columnas_lista[i].slice() : []);
      if (!grupos.flat().includes('sistema')) {
        const cot = grupos[0].indexOf('cotacoes');
        grupos[0].splice(cot >= 0 ? cot + 1 : grupos[0].length, 0, 'sistema');
      }
      cfgInicial.widgets_columnas_lista = grupos;
      cfgInicial.widgets_lista = grupos.flat();
    } else {
      const lista = Array.isArray(cfgInicial.widgets_lista) ? cfgInicial.widgets_lista.slice() : ['relogio', 'semana', 'clima', 'cotacoes'];
      if (!lista.includes('sistema')) {
        const cot = lista.indexOf('cotacoes');
        lista.splice(cot >= 0 ? cot + 1 : lista.length, 0, 'sistema');
      }
      cfgInicial.widgets_lista = lista;
    }
    cfgInicial.sistema_completo_v1 = true;
    fs.writeFileSync(CONFIG, JSON.stringify(cfgInicial, null, 2));
  }
  // La versión española habilita las tres columnas de forma predeterminada,
  // conservando todos los widgets existentes en su orden y sin redistribuirlos.
  if (!cfgInicial.widgets_tres_columnas_v1) {
    cfgInicial.widgets_columnas = 3;
    const grupos = Array.isArray(cfgInicial.widgets_columnas_lista)
      ? [0, 1, 2].map(i => Array.isArray(cfgInicial.widgets_columnas_lista[i]) ? cfgInicial.widgets_columnas_lista[i].slice() : [])
      : [Array.isArray(cfgInicial.widgets_lista) ? cfgInicial.widgets_lista.slice() : ['relogio', 'semana', 'clima', 'cotacoes', 'sistema'], [], []];
    // Recupera el widget completo de rendimiento si la lista agrupada quedó incompleta.
    if (!grupos.flat().includes('sistema')) {
      const cot = grupos[0].indexOf('cotacoes');
      grupos[0].splice(cot >= 0 ? cot + 1 : grupos[0].length, 0, 'sistema');
    }
    cfgInicial.widgets_columnas_lista = grupos;
    cfgInicial.widgets_lista = grupos.flat();
    cfgInicial.widgets_tres_columnas_v1 = true;
    fs.writeFileSync(CONFIG, JSON.stringify(cfgInicial, null, 2));
  }
  criarWidgets();
  if (menuLigado()) criarMenu();
  if (centralLigada()) { criarCentral(); criarNotif(); }
  fs.watchFile(CONFIG_BARRA, { interval: 1500 }, () => {
    if (menuLigado() && !menu) criarMenu(); else if (!menuLigado() && menu) { menu.destroy(); menu = null; }
    if (centralLigada() && !central) criarCentral(); else if (!centralLigada() && central) { central.destroy(); central = null; }
    if (centralLigada() && !notif) criarNotif(); else if (!centralLigada() && notif) { notif.destroy(); notif = null; }
  });
  if (querPainel) abrirPainel();
  // quando a barra do Windows reinicia, a tela "muda" e a janela perde as opções: reaplica
  screen.on('display-metrics-changed', () => {
    if (!widgets) return;
    widgets.setBounds(area()); widgets.setSkipTaskbar(true); mandarParaTras(widgets);
  });
  setInterval(() => {
    if (!widgets || widgets.isDestroyed()) return;
    widgets.setSkipTaskbar(true);
    // El sistema puede minimizar la ventana al reiniciar la barra o al usar Win+D.
    if (widgets.isMinimized() || !widgets.isVisible()) { widgets.restore(); widgets.showInactive(); widgets.setBounds(area()); mandarParaTras(widgets); }
  }, 3000);
});

// ================= Menu Iniciar (Modelo A, estilo Launchpad) =================
const MENU_SALVO = path.join(RAIZ, 'config', 'menu.json');
const WM_ENHANCER_MENU = 0x8045;   // a barra (botão Iniciar) e o vigia (tecla Windows) mandam esta mensagem
let menu = null, listaApps = null, listaEm = 0, atualizando = null, fundoAtual = '', fechadoEm = 0;
const menuLigado = () => lerJson(CONFIG_BARRA).menu_iniciar !== false;

function atualizarApps() {
  if (atualizando) return atualizando;
  atualizando = new Promise(res => {
    execFile('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, 'apps.ps1')],
      { windowsHide: true, maxBuffer: 16 * 1024 * 1024, encoding: 'utf8' }, (err, saida) => {
        try { const l = JSON.parse(saida.trim()); listaApps = Array.isArray(l) ? l : [l]; listaEm = Date.now(); } catch {}
        atualizando = null; res(listaApps);
      });
  });
  return atualizando;
}

function lerFundo() {
  return new Promise(res => execFile('reg', ['query', 'HKCU\\Control Panel\\Desktop', '/v', 'WallPaper'], { windowsHide: true }, (e, s) => {
    const m = /WallPaper\s+REG_SZ\s+(.+)/i.exec(s || ''); res(m ? m[1].trim() : '');
  }));
}

function criarMenu() {
  const { workArea } = screen.getPrimaryDisplay();
  menu = new BrowserWindow({
    ...workArea, frame: false, show: false, skipTaskbar: true, resizable: false, movable: false, minimizable: false, maximizable: false,
    backgroundColor: '#0b0f2a', title: 'Enhancer WinOS - Menu Iniciar', alwaysOnTop: true, roundedCorners: false, thickFrame: false,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, backgroundThrottling: false }
  });
  menu.on('page-title-updated', e => e.preventDefault());
  menu.loadFile('menu.html');
  menu.hookWindowMessage(WM_ENHANCER_MENU, () => alternarMenu());
  menu.on('blur', () => fecharMenu());
  menu.on('closed', () => { menu = null; });
  atualizarApps();
  lerFundo().then(f => fundoAtual = f);
}

async function alternarMenu() {
  if (!menu) { if (!menuLigado()) return; criarMenu(); await new Promise(r => menu.webContents.once('did-finish-load', r)); }
  if (menu.isVisible()) return fecharMenu();
  if (Date.now() - fechadoEm < 350) return;   // o clique no botão Iniciar que acabou de fechar o menu
  if (!listaApps) await atualizarApps();
  else if (Date.now() - listaEm > 5 * 60 * 1000) atualizarApps().then(l => { if (menu && menu.isVisible()) menu.webContents.send('menu:abrir', { lista: l, salvo: lerJson(MENU_SALVO, null) }); });
  const { workArea } = screen.getPrimaryDisplay();
  menu.setBounds(workArea);
  fundoAtual = (await lerFundo()) || fundoAtual;
  menu.webContents.send('menu:abrir', { lista: listaApps || [], salvo: lerJson(MENU_SALVO, null), fundo: fundoAtual,
    cor: '#' + systemPreferences.getAccentColor().slice(0, 6), usuario: os.userInfo().username, escala: lerConfig().menu_escala || 1, estiloFundo: lerConfig().menu_fundo || 'desfocado', recentes: await arquivosRecentes() });
  menu.show(); menu.moveTop(); menu.focus(); menu.webContents.focus();
}

function fecharMenu() {
  if (!menu || !menu.isVisible()) return;
  fechadoEm = Date.now();
  menu.webContents.send('menu:fechar');
  setTimeout(() => { if (menu && !menu.isDestroyed()) menu.hide(); }, 170);
}

const PASTAS_CONHECIDAS = {
  '{6D809377-6AF0-444B-8957-A3773F02200E}': process.env.ProgramW6432 || process.env.ProgramFiles,
  '{7C5A40EF-A0FB-4BFC-874A-C0F2E0B9FA8E}': process.env['ProgramFiles(x86)'],
  '{1AC14E77-02E7-4E5D-B744-2EB1AE5198B7}': path.join(process.env.windir || 'C:\\Windows', 'System32'),
  '{F38BF404-1D43-42F2-9305-67DE0B28FC23}': process.env.windir,
  '{D65231B0-B2F1-4857-A4CE-A8E7C6EA7D27}': path.join(process.env.windir || 'C:\\Windows', 'SysWOW64'),
};
function caminhoDoApp(id) {
  const m = /^(\{[0-9A-F-]+\})\\(.+)$/i.exec(id);
  if (m && PASTAS_CONHECIDAS[m[1].toUpperCase()]) return path.join(PASTAS_CONHECIDAS[m[1].toUpperCase()], m[2]);
  if (/^[a-z]:\\/i.test(id)) return id;
  return null;
}
const rodar = (exe, args) => spawn(exe, args, { detached: true, stdio: 'ignore', windowsHide: false }).unref();

const PASTA_RECENTES = path.join(process.env.APPDATA || '', 'Microsoft', 'Windows', 'Recent');
async function arquivosRecentes() {
  try {
    const nomes = (await fs.promises.readdir(PASTA_RECENTES)).filter(n => n.toLowerCase().endsWith('.lnk'));
    const comData = await Promise.all(nomes.map(async n => ({ n, t: (await fs.promises.stat(path.join(PASTA_RECENTES, n))).mtimeMs })));
    return comData.sort((a, b) => b.t - a.t).slice(0, 40).map(x => x.n.slice(0, -4));
  } catch { return []; }
}
ipcMain.on('menu:fechar', () => fecharMenu());
ipcMain.on('menu:salvar', (_e, dados) => { try { fs.writeFileSync(MENU_SALVO, JSON.stringify(dados)); } catch {} });
ipcMain.on('menu:acao', (_e, acao, arg) => {
  const id = typeof arg === 'string' ? arg : '';
  switch (acao) {
    case 'abrir': if (id) rodar('explorer.exe', ['shell:AppsFolder\\' + id]); break;
    case 'admin': if (id) ps(['-Command', `Start-Process -Verb RunAs -FilePath '${(caminhoDoApp(id) || 'shell:AppsFolder\\' + id).replace(/'/g, "''")}'`]); break;
    case 'local': { const c = caminhoDoApp(id); if (c) rodar('explorer.exe', ['/select,', c]); else rodar('explorer.exe', ['shell:AppsFolder']); fecharMenu(); break; }
    case 'desinstalar': rodar('explorer.exe', ['ms-settings:appsfeatures']); break;
    case 'pesquisar': rodar('explorer.exe', ['search-ms:query=' + encodeURIComponent(id) + '&crumb=location:' + encodeURIComponent(os.homedir())]); fecharMenu(); break;
    case 'config': rodar('explorer.exe', ['ms-settings:']); break;
    case 'ajuste': if (/^ms-settings:[a-z0-9-]*$/i.test(id)) rodar('explorer.exe', [id]); break;
    case 'arquivo': if (id && !/[\\/]/.test(id)) rodar('explorer.exe', [path.join(PASTA_RECENTES, id + '.lnk')]); break;
    case 'bloquear': rodar('rundll32.exe', ['user32.dll,LockWorkStation']); break;
    case 'suspender': ps(['-Command', "Add-Type -AssemblyName System.Windows.Forms; [void][System.Windows.Forms.Application]::SetSuspendState('Suspend', $false, $false)"]); break;
    case 'reiniciar': rodar('shutdown.exe', ['/r', '/t', '0']); break;
    case 'desligar': rodar('shutdown.exe', ['/s', '/t', '0']); break;
  }
});
// ================= Central de Controle =================
const WM_ENHANCER_CENTRAL = 0x8046;   // botão da bandeja (Wi‑Fi/som/bateria) e Win+A
const CENTRAL_W = 360;
let central = null, centralFechadaEm = 0, ajudante = null, filaAjudante = [], bufAjudante = '';
const centralLigada = () => lerJson(CONFIG_BARRA).central !== false;

function iniciarAjudante() {
  if (ajudante) return;
  ajudante = spawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', path.join(__dirname, 'central.ps1')], { windowsHide: true });
  ajudante.stdout.setEncoding('utf8');
  ajudante.stdout.on('data', d => {
    bufAjudante += d; let i;
    while ((i = bufAjudante.indexOf('\n')) >= 0) {
      const linha = bufAjudante.slice(0, i).trim(); bufAjudante = bufAjudante.slice(i + 1);
      const p = filaAjudante.shift(); if (!p) continue;
      try { p(JSON.parse(linha)); } catch { p({}); }
    }
  });
  ajudante.on('exit', () => { ajudante = null; filaAjudante.splice(0).forEach(p => p({ erro: 'ajudante fechou' })); });
}
function pedir(q) {
  iniciarAjudante();
  return new Promise(res => {
    const t = setTimeout(() => res({ erro: 'demorou' }), 8000);
    filaAjudante.push(r => { clearTimeout(t); res(r); });
    ajudante.stdin.write(JSON.stringify(q) + '\n');
  });
}

function posCentral(h) {
  const { workArea } = screen.getPrimaryDisplay();
  const alt = Math.min(h || 470, workArea.height - 24);
  return { x: workArea.x + workArea.width - CENTRAL_W - 12, y: workArea.y + workArea.height - alt - 12, width: CENTRAL_W, height: alt };
}

function criarCentral() {
  central = new BrowserWindow({
    ...posCentral(), frame: false, show: false, skipTaskbar: true, resizable: false, movable: false, minimizable: false, maximizable: false,
    backgroundMaterial: efeitoCentral(), backgroundColor: '#00000000', title: 'Enhancer WinOS - Central', alwaysOnTop: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, backgroundThrottling: false }
  });
  central.on('page-title-updated', e => e.preventDefault());
  central.loadFile('central.html');
  central.hookWindowMessage(WM_ENHANCER_CENTRAL, () => alternarCentral());
  central.on('blur', () => fecharCentral());
  central.on('closed', () => { central = null; });
  iniciarAjudante();
}

async function alternarCentral() {
  if (!central) { if (!centralLigada()) return; criarCentral(); await new Promise(r => central.webContents.once('did-finish-load', r)); }
  if (central.isVisible()) return fecharCentral();
  if (Date.now() - centralFechadaEm < 350) return;
  central.setBounds(posCentral(central.getBounds().height));
  central.webContents.send('menu:abrir', { cor: '#' + systemPreferences.getAccentColor().slice(0, 6) });
  central.show(); central.moveTop(); central.focus(); central.webContents.focus();
}
function fecharCentral() {
  if (!central || !central.isVisible()) return;
  centralFechadaEm = Date.now();
  central.webContents.send('menu:fechar');
  setTimeout(() => { if (central && !central.isDestroyed()) central.hide(); }, 120);
}

ipcMain.handle('central:cmd', (_e, q) => pedir(q));
ipcMain.on('central:fechar', () => fecharCentral());
ipcMain.on('central:altura', (_e, h) => { if (central && h > 100) central.setBounds(posCentral(h)); });
ipcMain.on('central:acao', (_e, a) => {
  switch (a) {
    case 'captura': fecharCentral(); setTimeout(() => shell.openExternal('ms-screenclip:').catch(err => console.error('No se pudo abrir Recortes:', err)), 250); break;
    case 'projetar': fecharCentral(); setTimeout(() => pedir({ c: 'teclas', v: [0x5B, 0x50] }), 200); break;
    case 'notificacoes': fecharCentral(); setTimeout(() => alternarNotif(), 150); break;
    case 'emoji': fecharCentral(); setTimeout(() => pedir({ c: 'teclas', v: [0x5B, 0xBE] }), 250); break;
    case 'suspender': fecharCentral(); setTimeout(() => ps(['-Command', "Add-Type -AssemblyName System.Windows.Forms; [void][System.Windows.Forms.Application]::SetSuspendState('Suspend', $false, $false)"]), 300); break;
    case 'bloquear': fecharCentral(); rodar('rundll32.exe', ['user32.dll,LockWorkStation']); break;
    case 'painel': fecharCentral(); abrirPainel(); break;
    case 'config': fecharCentral(); rodar('explorer.exe', ['ms-settings:']); break;
  }
});

// aparência da Central e das Notificações (botão direito nelas): acrílico, mica ou sólido
const EFEITOS = { acrilico: 'acrylic', mica: 'mica', solido: 'none' };
const efeitoCentral = () => EFEITOS[(lerConfig().central_aparencia || {}).efeito] || 'acrylic';
function aplicarEfeito(j, c) { try { j.setBackgroundMaterial(EFEITOS[(c.central_aparencia || {}).efeito] || 'acrylic'); } catch { } }

// ================= Central de notificações (relógio da barra e Win+N) =================
const WM_ENHANCER_NOTIF = 0x8047;
const NOTIF_W = 380;
let notif = null, notifFechadaEm = 0;
function posNotif() {
  const { workArea } = screen.getPrimaryDisplay();
  return { x: workArea.x + workArea.width - NOTIF_W - 12, y: workArea.y + 12, width: NOTIF_W, height: workArea.height - 24 };
}
function criarNotif() {
  notif = new BrowserWindow({
    ...posNotif(), frame: false, show: false, skipTaskbar: true, resizable: false, movable: false, minimizable: false, maximizable: false,
    backgroundMaterial: efeitoCentral(), backgroundColor: '#00000000', title: 'Enhancer WinOS - Notificações', alwaysOnTop: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, backgroundThrottling: false }
  });
  notif.on('page-title-updated', e => e.preventDefault());
  notif.loadFile('notificacoes.html');
  notif.hookWindowMessage(WM_ENHANCER_NOTIF, () => alternarNotif());
  notif.on('blur', () => { if (!notifSegura) fecharNotif(); });
  notif.on('closed', () => { notif = null; });
  iniciarAjudante();
}
let notifSegura = false;
async function alternarNotif() {
  if (!notif) { if (!centralLigada()) return; criarNotif(); await new Promise(r => notif.webContents.once('did-finish-load', r)); }
  if (notif.isVisible()) return fecharNotif();
  if (Date.now() - notifFechadaEm < 350) return;
  notif.setBounds(posNotif());
  notif.webContents.send('menu:abrir', { cor: '#' + systemPreferences.getAccentColor().slice(0, 6) });
  notif.show(); notif.moveTop(); notif.focus(); notif.webContents.focus();
}
function fecharNotif() {
  if (!notif || !notif.isVisible()) return;
  notifFechadaEm = Date.now();
  notif.webContents.send('menu:fechar');
  setTimeout(() => { if (notif && !notif.isDestroyed()) notif.hide(); }, 160);
}
ipcMain.on('notif:acao', (_e, a, x) => {
  switch (a) {
    case 'fechar': fecharNotif(); break;
    case 'app': if (typeof x === 'string' && x && !/["\r\n]/.test(x)) { fecharNotif(); rodar('explorer.exe', ['shell:AppsFolder\\' + x]); } break;
    case 'config': fecharNotif(); rodar('explorer.exe', ['ms-settings:notifications']); break;
    case 'windows': fecharNotif(); setTimeout(() => pedir({ c: 'teclas', v: [0x5B, 0x4E] }), 200); break;
    case 'central': fecharNotif(); setTimeout(() => alternarCentral(), 150); break;
    case 'segurar': notifSegura = !!x; break;
  }
});

// ================= Widgets: botão direito, edição e dados =================
const TIPOS_WIDGET = {
  relogio: 'Hora y fecha', semana: 'Semana', calendario: 'Calendario del mes', clima: 'Clima', cotacoes: 'Cotizaciones',
  sistema: 'Rendimiento del PC', bateria: 'Bateria', mundial: 'Reloj mundial', nota: 'Recordatorio', contagem: 'Cuenta atrás',
  noticias: 'Noticias', tocando: 'Reproducción actual', tarefas: 'Tareas', internet: 'Internet',
};
const PADRAO_WIDGETS = ['relogio', 'semana', 'clima', 'cotacoes'];
const columnasConfig = () => {
  const c = lerConfig();
  if (Array.isArray(c.widgets_columnas_lista)) return [0,1,2].map(i => Array.isArray(c.widgets_columnas_lista[i]) ? c.widgets_columnas_lista[i].filter(t => TIPOS_WIDGET[t]) : []);
  const l = Array.isArray(c.widgets_lista) ? c.widgets_lista.filter(t => TIPOS_WIDGET[t]) : PADRAO_WIDGETS.slice();
  return [l, [], []];
};
const listaWidgets = () => columnasConfig().flat();

let editandoWidgets = false;
ipcMain.on('widgets:mouse', (_e, sobre) => { if (widgets && !widgets.isDestroyed() && !editandoWidgets) widgets.setIgnoreMouseEvents(!sobre, { forward: true }); });
ipcMain.on('widgets:ordem', (_e, dados) => {
  if (dados && Array.isArray(dados.columnas)) {
    const grupos = [0,1,2].map(i => Array.isArray(dados.columnas[i]) ? dados.columnas[i].filter(t => TIPOS_WIDGET[t]) : []);
    salvarApp({ widgets_columnas_lista: grupos, widgets_lista: grupos.flat() });
  } else if (Array.isArray(dados)) salvarApp({ widgets_lista: dados.filter(t => TIPOS_WIDGET[t]) });
});
function editarWidgets(sim) {
  editandoWidgets = sim;
  if (!widgets || widgets.isDestroyed()) return;
  widgets.setIgnoreMouseEvents(!sim, { forward: true });
  if (sim) { widgets.setAlwaysOnTop(true); widgets.moveTop(); } else { widgets.setAlwaysOnTop(false); mandarParaTras(widgets); }
  widgets.webContents.send('widgets:editar', sim);
}
ipcMain.on('widgets:editar', (_e, sim) => editarWidgets(!!sim));
ipcMain.on('widgets:menu', (_e, tipo) => {
  const c = lerConfig(), grupos = columnasConfig(), lista = grupos.flat(), livres = Object.keys(TIPOS_WIDGET).filter(t => !lista.includes(t));
  const radio = (rot, chave, valor, atual) => ({ label: rot, type: 'radio', checked: atual === valor, click: () => salvarApp({ [chave]: valor }) });
  const guardarGrupos = g => salvarApp({ widgets_columnas_lista: g, widgets_lista: g.flat() });
  const m = Menu.buildFromTemplate([
    { label: 'Editar y mover widgets', click: () => editarWidgets(true) },
    ...(tipo && TIPOS_WIDGET[tipo] ? [{ label: `Eliminar "${TIPOS_WIDGET[tipo]}"`, click: () => guardarGrupos(grupos.map(g => g.filter(t => t !== tipo))) }] : []),
    { label: 'Añadir widget a…', enabled: livres.length > 0, submenu: livres.length ? [0, 1, 2].map(ci => ({ label: 'Columna ' + (ci + 1), submenu: livres.map(t => ({ label: TIPOS_WIDGET[t], click: () => { const g = grupos.map(x => x.slice()); g[ci].push(t); guardarGrupos(g); } })) })) : [{ label: 'Todos los widgets ya están en pantalla', enabled: false }] },
    { type: 'separator' },
    { label: 'Estilo', submenu: [radio('Oscuro', 'widgets_estilo', 'escuro', c.widgets_estilo || 'escuro'), radio('Cristal claro', 'widgets_estilo', 'vidro', c.widgets_estilo), radio('Colorido', 'widgets_estilo', 'colorido', c.widgets_estilo)] },
    { label: 'Tamaño', submenu: [['Pequeño', .85], ['Normal', 1], ['Grande', 1.2], ['Muy grande', 1.4]].map(([r, v]) => radio(r, 'widgets_escala', v, +(c.widgets_escala || 1))) },
    { label: 'Lado de la pantalla', submenu: [radio('Derecha', 'widgets_lado', 'direita', c.widgets_lado || 'direita'), radio('Izquierda', 'widgets_lado', 'esquerda', c.widgets_lado)] },
    { type: 'separator' },
    { label: 'Más opciones de los widgets…', click: () => { abrirPainel(); setTimeout(() => painel?.webContents.send('painel:ir', 'widgets'), 600); } },
    { label: 'Ocultar todos los widgets', click: () => salvarApp({ widgets: false }) },
  ]);
  m.popup({ window: widgets });
});

// Noticias configurables: titulares por país/temática y fuentes RSS añadidas por el usuario.
// El contenido informativo se solicita en español; el país solo determina la región de noticias.
const NOTICIAS_PAISES = Object.fromEntries(['ES','US','GB','FR','DE','PT','MX','AR','BR'].map(gl => [gl, { hl: 'es-ES', gl, lang: 'es' }]));
let noticiasCache = { em: 0, clave: '', itens: [] };
const decodificarXml = valor => String(valor || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  .replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  .replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).trim();
function analizarFeed(xml, origen) {
  const bloques = [...String(xml).matchAll(/<(item|entry)\b[\s\S]*?<\/\1>/gi)].map(m => m[0]);
  return bloques.map(b => {
    const titulo = decodificarXml((b.match(/<(?:[\w.-]+:)?title(?:\s[^>]*)?>([\s\S]*?)<\/(?:[\w.-]+:)?title>/i) || [])[1]);
    const links = [...b.matchAll(/<(?:[\w.-]+:)?link\b([^>]*)\/?\s*>/gi)];
    const alternativo = links.find(m => /\brel=["']alternate["']/i.test(m[1])) || links.find(m => /\bhref=["']/i.test(m[1]));
    const href = alternativo && (alternativo[1].match(/\bhref=["']([^"']+)["']/i) || [])[1];
    const linkTexto = (b.match(/<(?:[\w.-]+:)?link(?:\s[^>]*)?>([\s\S]*?)<\/(?:[\w.-]+:)?link>/i) || [])[1];
    const link = decodificarXml(href || linkTexto);
    const fuente = decodificarXml((b.match(/<(?:[\w.-]+:)?source(?:\s[^>]*)?>([\s\S]*?)<\/(?:[\w.-]+:)?source>/i) || [])[1]) || origen;
    return titulo && /^https:\/\//i.test(link) ? { titulo, link, fuente } : null;
  }).filter(Boolean);
}
ipcMain.handle('noticias', async (_e, preferencias = {}) => {
  const pais = NOTICIAS_PAISES[preferencias.pais] ? preferencias.pais : 'ES';
  const region = NOTICIAS_PAISES[pais];
  const temas = String(preferencias.temas || '').split(',').map(x => x.trim()).filter(Boolean).slice(0, 5);
    const medios = (Array.isArray(preferencias.medios) ? preferencias.medios : []).filter(x => typeof x === 'string' && /^[a-z0-9.-]+$/i.test(x)).slice(0, 10);
  const feeds = (Array.isArray(preferencias.feeds) ? preferencias.feeds : []).filter(u => typeof u === 'string' && /^https:\/\//i.test(u)).slice(0, 8);
  const clave = JSON.stringify({ pais, temas, medios, feeds });
  if (Date.now() - noticiasCache.em < 10 * 60000 && noticiasCache.clave === clave) return noticiasCache.itens;
  const urls = [];
  // Si el usuario añade RSS propios, se muestran exclusivamente esas fuentes.
  // Las noticias generales de Google solo se usan cuando no hay RSS personalizados.
  if (feeds.length) {
    feeds.forEach(url => { try { const u = new URL(url); if (u.protocol === 'https:') urls.push({ url: u.href, nombre: u.hostname.replace(/^www\./, '') }); } catch {} });
  } else {
    const consulta = [];
    if (temas.length) consulta.push('(' + temas.map(x => '"' + x.replace(/"/g, '') + '"').join(' OR ') + ')');
    if (medios.length) consulta.push('(' + medios.map(x => 'site:' + x).join(' OR ') + ')');
    if (consulta.length) {
      const q = consulta.join(' ');
      urls.push({ url: 'https://news.google.com/rss/search?q=' + encodeURIComponent(q) + '&hl=' + region.hl + '&gl=' + region.gl + '&ceid=' + region.gl + ':' + region.lang, nombre: medios.length ? 'Medios seleccionados' : 'Noticias por temática' });
    } else {
      urls.push({ url: 'https://news.google.com/rss?hl=' + region.hl + '&gl=' + region.gl + '&ceid=' + region.gl + ':' + region.lang, nombre: 'Noticias destacadas' });
    }
  }
  const respuestas = await Promise.allSettled(urls.map(async fuente => {
    const r = await net.fetch(fuente.url);
    if (!r.ok) throw new Error('Fuente no disponible: ' + fuente.nombre);
    return analizarFeed(await r.text(), fuente.nombre);
  }));
  const vistos = new Set(), items = [];
  for (const r of respuestas) if (r.status === 'fulfilled') for (const item of r.value) {
    if (!vistos.has(item.link)) { vistos.add(item.link); items.push(item); }
    if (items.length >= 12) break;
  }
  if (items.length) noticiasCache = { em: Date.now(), clave, itens: items };
  else if (noticiasCache.clave !== clave) noticiasCache = { em: Date.now(), clave, itens: [] };
  return noticiasCache.itens;
});
ipcMain.on('abrir:link', (_e, url) => { if (/^https:\/\//.test(url)) rodar('explorer.exe', [url]); });
ipcMain.handle('internet', async () => {
  const t = Date.now();
  try { const r = await net.fetch('https://www.google.com/generate_204', { cache: 'no-store' }); return { online: r.status === 204 || r.ok, ms: Date.now() - t }; }
  catch { return { online: false, ms: null }; }
});
ipcMain.handle('tocando', () => pedir({ c: 'tocando' }));
ipcMain.handle('midia', (_e, v) => pedir({ c: 'midia', v }));

// ---- datos ampliados del PC para el widget "Sistema" ----
ipcMain.handle('sistema', async () => {
  return new Promise(resolve => {
    execFile('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', path.join(__dirname, 'sistema.ps1')],
      { windowsHide: true, timeout: 12000, maxBuffer: 2 * 1024 * 1024, encoding: 'utf8' }, (err, salida) => {
        try {
          const s = JSON.parse((salida || '').trim());
          if (!s || typeof s.cpu !== 'number') throw new Error('Telemetría incompleta');
          resolve(s);
        } catch {
          const total = os.totalmem(), libre = os.freemem();
          resolve({ host: os.hostname(), os: 'Windows', version: '', arch: process.arch, uptime: os.uptime(),
            cpu: 0, cores: [], cpuName: '', memUsed: total-libre, memTotal: total,
            swapUsed: 0, swapTotal: 0, temps: [], gpuNames: [], gpu: null, gpuMem: null,
            gpuMemTotal: null, disks: [], processes: [], networkName: '', networkBps: 0, error: true });
        }
      });
  });
});

app.on('window-all-closed', () => app.quit());
app.on('will-quit', () => { app.isQuitting = true; try { ajudante?.kill(); } catch {} });
