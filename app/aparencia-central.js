// Apariencia del Centro de control y del Centro de notificaciones.
// El clic derecho en una zona vacía abre el panel «Apariencia»; los ajustes se guardan en central_aparencia.
(() => {
  const ESTILOS = {
    vidro:    { nome: 'Cristal',     efeito: 'acrilico', tom: '#0d0f1c', opac: 22, blocos: 9,  borda: 10 },
    escuro:   { nome: 'Oscuro',    efeito: 'acrilico', tom: '#07070c', opac: 68, blocos: 7,  borda: 8 },
    mica:     { nome: 'Suave',     efeito: 'mica',     tom: '#0d0f1c', opac: 12, blocos: 8,  borda: 9 },
    colorido: { nome: 'Colorido',  efeito: 'acrilico', tom: '#3b0764', opac: 48, blocos: 10, borda: 14 },
    solido:   { nome: 'Sólido',    efeito: 'solido',   tom: '#16171f', opac: 100, blocos: 7, borda: 8 },
  };
  const TONS = ['#0d0f1c', '#07070c', '#1e1b4b', '#3b0764', '#172554', '#042f2e', '#3f0d12', '#422006', '#831843', '#14532d'];
  const CORES = ['#3b82f6', '#8b5cf6', '#ec4899', '#ef4444', '#f97316', '#eab308', '#22c55e', '#14b8a6', '#06b6d4', '#ffffff'];
  const PADRAO = { ...ESTILOS.vidro, estilo: 'vidro', cores: 'coloridas', barras: 'branco' };
  let ap = { ...PADRAO };

  const css = document.createElement('style');
  css.textContent = `
  html { background: var(--fundo, rgba(13,15,28,.22)); transition: background .2s; }
  body.cores-unica * { --cor: var(--unica) !important; }
  body.cores-unica .fixo .bola { background: var(--unica) !important; color: #fff !important; }
  #apar { position: fixed; left: 50%; top: 10px; transform: translateX(-50%); width: 326px; max-height: calc(100vh - 20px); overflow: auto; display: none; z-index: 50;
    padding: 14px 14px 12px; border-radius: 16px; background: rgba(24,25,36,.97); border: 1px solid rgba(255,255,255,.12); box-shadow: 0 18px 44px rgba(0,0,0,.5);
    font: 12px "Segoe UI Variable Text", "Segoe UI", sans-serif; color: #fff; animation: aparAbre .18s cubic-bezier(.2,.9,.25,1); }
  #apar::-webkit-scrollbar { width: 0; }
  #apar.aberto { display: block; }
  @keyframes aparAbre { from { opacity: 0; transform: translateX(-50%) translateY(-6px) scale(.97); } }
  #apar h3 { margin: 0 0 10px; font: 600 14px "Segoe UI Variable Display", "Segoe UI", sans-serif; display: flex; justify-content: space-between; align-items: center; }
  #apar h3 span { font: 16px "Segoe Fluent Icons", "Segoe MDL2 Assets"; opacity: .7; cursor: default; padding: 2px 4px; border-radius: 6px; } #apar h3 span:hover { background: rgba(255,255,255,.1); opacity: 1; }
  #apar .rot { font-size: 11px; opacity: .6; margin: 12px 0 6px; text-transform: uppercase; letter-spacing: .04em; }
  #apar .estilos { display: grid; grid-template-columns: repeat(5, 1fr); gap: 6px; }
  #apar .estilos div { text-align: center; font-size: 10.5px; }
  #apar .estilos i { display: block; height: 38px; border-radius: 10px; margin-bottom: 4px; border: 1px solid rgba(255,255,255,.14); outline: 2px solid transparent; outline-offset: 1px; }
  #apar .estilos div.sel i { outline-color: #fff; } #apar .estilos div.sel { font-weight: 600; }
  #apar .seg { display: flex; background: rgba(255,255,255,.07); border-radius: 9px; padding: 2px; gap: 2px; }
  #apar .seg div { flex: 1; text-align: center; padding: 5px 0; border-radius: 7px; font-size: 11.5px; }
  #apar .seg div.sel { background: rgba(255,255,255,.16); font-weight: 600; }
  #apar .bolas { display: flex; flex-wrap: wrap; gap: 7px; }
  #apar .bolas div { width: 22px; height: 22px; border-radius: 50%; border: 1px solid rgba(255,255,255,.25); outline: 2px solid transparent; outline-offset: 2px; }
  #apar .bolas div.sel { outline-color: #fff; }
  #apar .bolas .multi { background: conic-gradient(#ef4444, #eab308, #22c55e, #06b6d4, #8b5cf6, #ec4899, #ef4444); }
  #apar .bolas .sistema { background: var(--acento); position: relative; } #apar .bolas .sistema::after { content: 'W'; position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; font: 700 10px "Segoe UI"; }
  #apar label { display: grid; grid-template-columns: 104px 1fr 36px; align-items: center; gap: 8px; margin: 7px 0; }
  #apar label em { font-style: normal; text-align: right; opacity: .7; }
  #apar input[type=range] { -webkit-appearance: none; height: 4px; border-radius: 2px; background: rgba(255,255,255,.25); margin: 0; }
  #apar input[type=range]::-webkit-slider-thumb { -webkit-appearance: none; width: 14px; height: 14px; border-radius: 50%; background: #fff; border: 3px solid var(--acento); }
  #apar .rod { display: flex; gap: 6px; margin-top: 12px; }
  #apar .rod div { flex: 1; text-align: center; padding: 7px 4px; border-radius: 9px; background: rgba(255,255,255,.08); }
  #apar .rod div:hover, #apar .seg div:hover:not(.sel) { background: rgba(255,255,255,.13); }
  #apar small { display: block; opacity: .5; font-size: 10.5px; margin-top: 4px; }`;
  document.head.appendChild(css);

  const el = document.createElement('div');
  el.id = 'apar';
  el.innerHTML = `
    <h3>Apariencia<span id="aparX">&#xE711;</span></h3>
    <div class="estilos" id="aparEstilos"></div>
    <div class="rot">Efecto del cristal</div>
    <div class="seg" id="aparEfeito"><div data-v="acrilico">Desenfocado</div><div data-v="mica">Suave</div><div data-v="solido">Sólido</div></div>
    <small id="aparDica"></small>
    <div class="rot">Tono del fondo</div>
    <div class="bolas" id="aparTons"></div>
    <label>Oscurecer<input type="range" min="0" max="100" data-k="opac"><em></em></label>
    <label>Brilho dos blocos<input type="range" min="2" max="24" data-k="blocos"><em></em></label>
    <label>Contorno<input type="range" min="0" max="30" data-k="borda"><em></em></label>
    <div class="rot">Color de los botones activados</div>
    <div class="bolas" id="aparCores"></div>
    <div class="rot">Barras de volumen y brillo</div>
    <div class="seg" id="aparBarras"><div data-v="branco">Blancas</div><div data-v="cor">Del color de los botones</div></div>
    <div class="rod"><div id="aparPadrao">Restaurar valores predeterminados</div></div>`;
  document.body.appendChild(el);
  const $a = s => el.querySelector(s);

  const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`; };
  function aplicar() {
    const st = document.documentElement.style;
    st.setProperty('--fundo', rgba(ap.tom, ap.efeito === 'solido' ? 1 : ap.opac / 100));
    st.setProperty('--bloco', `rgba(255,255,255,${(ap.blocos / 100).toFixed(3)})`);
    st.setProperty('--bloco2', `rgba(255,255,255,${(ap.blocos / 100 + .05).toFixed(3)})`);
    st.setProperty('--borda', `rgba(255,255,255,${(ap.borda / 100).toFixed(3)})`);
    const unica = ap.cores === 'coloridas' ? '' : ap.cores === 'sistema' ? getComputedStyle(document.documentElement).getPropertyValue('--acento').trim() : ap.cores;
    document.body.classList.toggle('cores-unica', !!unica);
    if (unica) st.setProperty('--unica', unica);
    st.setProperty('--barra', ap.barras === 'cor' ? (unica || getComputedStyle(document.documentElement).getPropertyValue('--acento').trim()) : '#fff');
    st.setProperty('--barra-ic', ap.barras === 'cor' ? '#fff' : '#222');
  }
  function pintar() {
    $a('#aparEstilos').innerHTML = Object.entries(ESTILOS).map(([k, e]) =>
      `<div data-e="${k}" class="${ap.estilo === k ? 'sel' : ''}"><i style="background:linear-gradient(160deg, ${rgba(e.tom, Math.max(.35, e.opac / 100))}, ${rgba(e.tom, Math.min(1, e.opac / 100 + .35))}), ${e.efeito === 'solido' ? e.tom : 'linear-gradient(135deg,#7c3aed,#06b6d4 60%,#f43f5e)'}"></i>${e.nome}</div>`).join('');
    el.querySelectorAll('#aparEstilos [data-e]').forEach(d => d.onclick = () => { ap = { ...ap, ...ESTILOS[d.dataset.e], estilo: d.dataset.e }; mudou(); });
    $a('#aparTons').innerHTML = TONS.map(c => `<div data-c="${c}" class="${ap.tom === c ? 'sel' : ''}" style="background:${c}"></div>`).join('');
    el.querySelectorAll('#aparTons [data-c]').forEach(d => d.onclick = () => { ap.tom = d.dataset.c; if (ap.opac < 30 && ap.efeito !== 'solido') ap.opac = 45; ap.estilo = ''; mudou(); });
    $a('#aparCores').innerHTML = `<div data-c="coloridas" class="multi ${ap.cores === 'coloridas' ? 'sel' : ''}" title="Cada botón con su color"></div><div data-c="sistema" class="sistema ${ap.cores === 'sistema' ? 'sel' : ''}" title="Color de Windows"></div>`
      + CORES.map(c => `<div data-c="${c}" class="${ap.cores === c ? 'sel' : ''}" style="background:${c}"></div>`).join('');
    el.querySelectorAll('#aparCores [data-c]').forEach(d => d.onclick = () => { ap.cores = d.dataset.c; mudou(); });
    el.querySelectorAll('#aparEfeito [data-v]').forEach(d => { d.classList.toggle('sel', ap.efeito === d.dataset.v); d.onclick = () => { ap.efeito = d.dataset.v; ap.estilo = ''; mudou(); }; });
    el.querySelectorAll('#aparBarras [data-v]').forEach(d => { d.classList.toggle('sel', ap.barras === d.dataset.v); d.onclick = () => { ap.barras = d.dataset.v; mudou(); }; });
    $a('#aparDica').textContent = { acrilico: 'Desenfoca lo que hay detrás de la ventana.', mica: 'Utiliza el color del fondo de pantalla sin desenfocar las ventanas.', solido: 'Fondo opaco con el tono elegido.' }[ap.efeito] || '';
    el.querySelectorAll('[data-k]').forEach(i => {
      i.value = ap[i.dataset.k]; i.nextElementSibling.textContent = ap[i.dataset.k] + '%';
      i.disabled = i.dataset.k === 'opac' && ap.efeito === 'solido'; i.parentElement.style.opacity = i.disabled ? .4 : 1;
      i.oninput = () => { ap[i.dataset.k] = +i.value; i.nextElementSibling.textContent = i.value + '%'; ap.estilo = ''; aplicar(); salvarDepois(); marcarEstilo(); };
    });
  }
  const marcarEstilo = () => el.querySelectorAll('#aparEstilos [data-e]').forEach(d => d.classList.toggle('sel', d.dataset.e === ap.estilo));
  let tSalvar;
  const salvarDepois = () => { clearTimeout(tSalvar); tSalvar = setTimeout(() => enh.salvarApp({ central_aparencia: ap }), 350); };
  function mudou() { aplicar(); pintar(); salvarDepois(); }

  // na Central de controle a janela tem a altura do conteúdo: cresce enquanto o painel está aberto
  const naCentral = document.title.endsWith('Central') && typeof ajustarAltura === 'function';
  const fechar = () => {
    if (!el.classList.contains('aberto')) return;
    el.classList.remove('aberto');
    if (naCentral) { ultimaAltura = 0; ajustarAltura(); }
  };
  $a('#aparX').onclick = fechar;
  $a('#aparPadrao').onclick = () => { ap = { ...PADRAO }; mudou(); };
  addEventListener('contextmenu', e => {
    e.preventDefault();
    if (e.target.closest && e.target.closest('#apar, input:not([type=range]), textarea')) return;
    pintar(); el.classList.add('aberto');
    if (naCentral) enh.centralAltura(Math.max(innerHeight, el.scrollHeight + 24));
  });
  addEventListener('pointerdown', e => { if (!e.target.closest('#apar')) fechar(); }, true);
  addEventListener('keydown', e => { if (e.key === 'Escape' && el.classList.contains('aberto')) { fechar(); e.stopImmediatePropagation(); } }, true);

  const carregar = c => { if (c && c.central_aparencia) ap = { ...PADRAO, ...c.central_aparencia }; aplicar(); if (el.classList.contains('aberto')) pintar(); };
  enh.config().then(carregar);
  enh.aoConfig(carregar);
  enh.aoFechar(fechar);
  enh.aoAbrir(() => setTimeout(aplicar, 0));
  window.aparenciaCentral = { aplicar };
})();
