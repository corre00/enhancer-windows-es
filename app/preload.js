const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('enh', {
  config: () => ipcRenderer.invoke('config'),
  cor: () => ipcRenderer.invoke('cor'),
  lerBarra: () => ipcRenderer.invoke('barra:ler'),
  salvarBarra: (c) => ipcRenderer.invoke('barra:salvar', c),
  salvarApp: (c) => ipcRenderer.invoke('app:salvar', c),
  fundos: () => ipcRenderer.invoke('fundos:listar'),
  aplicarFundo: (n) => ipcRenderer.invoke('fundo:aplicar', n),
  estado: () => ipcRenderer.invoke('estado'),
  religar: () => ipcRenderer.invoke('religar'),
  restaurar: () => ipcRenderer.invoke('restaurar'),
  // menu iniciar
  aoAbrir: (f) => ipcRenderer.on('menu:abrir', (_e, d) => f(d)),
  aoFechar: (f) => ipcRenderer.on('menu:fechar', () => f()),
  menuFechar: () => ipcRenderer.send('menu:fechar'),
  menuSalvar: (d) => ipcRenderer.send('menu:salvar', d),
  menuAcao: (a, x) => ipcRenderer.send('menu:acao', a, x),
  // central de controle
  centralCmd: (q) => ipcRenderer.invoke('central:cmd', q),
  centralAcao: (a) => ipcRenderer.send('central:acao', a),
  centralAltura: (h) => ipcRenderer.send('central:altura', h),
  centralFechar: () => ipcRenderer.send('central:fechar'),
  notifAcao: (a, x) => ipcRenderer.send('notif:acao', a, x),
  // widgets
  sistema: () => ipcRenderer.invoke('sistema'),
  aoConfig: (f) => ipcRenderer.on('config:mudou', (_e, c) => f(c)),
  widgetsMouse: (s) => ipcRenderer.send('widgets:mouse', s),
  widgetsMenu: (t) => ipcRenderer.send('widgets:menu', t),
  widgetsEditar: (s) => ipcRenderer.send('widgets:editar', s),
  widgetsOrdem: (l) => ipcRenderer.send('widgets:ordem', l),
  aoEditar: (f) => ipcRenderer.on('widgets:editar', (_e, s) => f(s)),
  noticias: (preferencias) => ipcRenderer.invoke('noticias', preferencias),
  internet: () => ipcRenderer.invoke('internet'),
  tocando: () => ipcRenderer.invoke('tocando'),
  midia: (v) => ipcRenderer.invoke('midia', v),
  abrirLink: (u) => ipcRenderer.send('abrir:link', u),
  aoIr: (f) => ipcRenderer.on('painel:ir', (_e, p) => f(p))
});
