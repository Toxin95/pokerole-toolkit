// ── DATA ──────────────────────────────────────────────────────────
let MOVES_DATA = null;

// Load JSON data from file
async function loadMovesData() {
  try {
    const response = await fetch('moves.json');
    if (!response.ok) throw new Error(`Failed to load moves.json: ${response.statusText}`);
    MOVES_DATA = await response.json();
    console.log('Moves data loaded successfully!');
    initializeApp();
  } catch (error) {
    console.error('Error loading moves data:', error);
    document.getElementById('grid').innerHTML = '<div class="empty">Errore nel caricamento dei dati</div>';
  }
}


// ── STATE ─────────────────────────────────────────────────────────
let activeType = 'all';
let activeCat  = 'all';
let searchTerm = '';

// ── TYPE COLOR HELPER ─────────────────────────────────────────────
function typeColor(t) {
  const map = {
    Bug:'#8bc34a',Dark:'#37474f',Dragon:'#5c6bc0',Electric:'#fdd835',
    Fairy:'#f48fb1',Fighting:'#e53935',Fire:'#ff7043',Flying:'#90caf9',
    Ghost:'#7b1fa2',Grass:'#43a047',Ground:'#d7ccc8',Ice:'#80deea',
    Normal:'#bdbdbd',Poison:'#ab47bc',Psychic:'#ec407a',Rock:'#8d6e63',
    Steel:'#90a4ae',Water:'#42a5f5',Typeless:'#78909c'
  };
  return map[t] || '#888';
}

// ── BUILD SIDEBAR ─────────────────────────────────────────────────
function buildSidebar() {
  const list = document.getElementById('typeList');

  // Count moves per type
  const counts = {};
  MOVES_DATA.moves.forEach(m => { counts[m.type] = (counts[m.type]||0)+1; });

  // "All" button
  const allBtn = document.createElement('button');
  allBtn.className = 'type-btn active';
  allBtn.dataset.type = 'all';
  allBtn.innerHTML = `
    <span class="type-dot" style="background:#e94560;box-shadow:0 0 6px #e94560"></span>
    Tutti i tipi
    <span class="type-count">${MOVES_DATA.moves.length}</span>`;
  allBtn.addEventListener('click', () => setType('all'));
  list.appendChild(allBtn);

  MOVES_DATA.types.forEach(t => {
    const cnt = counts[t] || 0;
    const btn = document.createElement('button');
    btn.className = 'type-btn';
    btn.dataset.type = t;
    btn.innerHTML = `
      <span class="type-dot" style="background:${typeColor(t)}"></span>
      ${t}
      <span class="type-count">${cnt}</span>`;
    btn.addEventListener('click', () => setType(t));
    list.appendChild(btn);
  });
}

function setType(t) {
  activeType = t;
  document.querySelectorAll('.type-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.type === t);
  });
  render();
}

// ── CAT FILTER ────────────────────────────────────────────────────
document.querySelectorAll('.cat-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    activeCat = btn.dataset.cat;
    document.querySelectorAll('.cat-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    render();
  });
});

document.getElementById('searchInput').addEventListener('input', e => {
  searchTerm = e.target.value.toLowerCase();
  render();
});

// ── ICON RENDERER ───────────────────────────────────────────────
const ICON_CONFIG = {
  // STATUS CONDITIONS → colori per ogni ailment
  status: {
    'Paralyze':  { color: '#fdd835', bg: 'rgba(253,216,53,0.18)',  emoji: '⚡' },
    'Burn':      { color: '#ff7043', bg: 'rgba(255,112,67,0.18)',  emoji: '🔥' },
    'Burn 1':    { color: '#ff7043', bg: 'rgba(255,112,67,0.18)',  emoji: '🔥' },
    'Burn 2':    { color: '#ff8c66', bg: 'rgba(255,112,67,0.20)',  emoji: '🔥' },
    'Burn 3':    { color: '#ff5722', bg: 'rgba(255,87,34,0.22)',   emoji: '🔥' },
    'Frozen':    { color: '#80deea', bg: 'rgba(128,222,234,0.18)', emoji: '❄️' },
    'Sleep':     { color: '#b0bec5', bg: 'rgba(176,190,197,0.18)', emoji: '💤' },
    'Poison':    { color: '#ce93d8', bg: 'rgba(206,147,216,0.18)', emoji: '☠️' },
    'Poison+':   { color: '#ab47bc', bg: 'rgba(171,71,188,0.22)',  emoji: '☣️' },
    'Confuse':   { color: '#4dd0e1', bg: 'rgba(77,208,225,0.18)',  emoji: '😵' },
    'Flinch':    { color: '#f48fb1', bg: 'rgba(244,143,177,0.18)', emoji: '😨' },
    'Love':      { color: '#f06292', bg: 'rgba(240,98,146,0.18)',  emoji: '💕' },
    '_default':  { color: '#ce93d8', bg: 'rgba(206,147,216,0.15)', emoji: '◆' },
  },
  // BUFF → stat aumentata (utente)
  buff: { color: '#81c784', bg: 'rgba(129,199,132,0.15)', arrow: '▲' },
  // DEBUFF → stat ridotta (nemico)
  debuff: { color: '#ef9a9a', bg: 'rgba(239,154,154,0.15)', arrow: '▼' },
  // PRIORITY
  priority: { color: '#ffb74d', bg: 'rgba(255,183,77,0.15)', symbol: '⚑' },
  // HEAL
  heal: { color: '#4fc3f7', bg: 'rgba(79,195,247,0.15)', symbol: '♥' },
  // MECHANIC FLAGS
  mechanic: {
    'Never Fail':         { color: '#ffd54f', bg: 'rgba(255,213,79,0.15)',  symbol: '★' },
    'Lethal':             { color: '#ef5350', bg: 'rgba(239,83,80,0.18)',   symbol: '💀' },
    'Must Recharge':      { color: '#90a4ae', bg: 'rgba(144,164,174,0.15)', symbol: '⟳' },
    'Recoil':             { color: '#ff8a65', bg: 'rgba(255,138,101,0.15)', symbol: '↩' },
    'Rampage':            { color: '#ef5350', bg: 'rgba(239,83,80,0.15)',   symbol: '💢' },
    'Charge':             { color: '#42a5f5', bg: 'rgba(66,165,245,0.15)',  symbol: '◉' },
    'Shield':             { color: '#26c6da', bg: 'rgba(38,198,218,0.15)',  symbol: '🛡' },
    'Sound Based':        { color: '#ab47bc', bg: 'rgba(171,71,188,0.15)', symbol: '♪' },
    'Fist Based':         { color: '#ff8a65', bg: 'rgba(255,138,101,0.15)', symbol: '✊' },
    'Ranged':             { color: '#4db6ac', bg: 'rgba(77,182,172,0.15)', symbol: '◎' },
    'High Crit':          { color: '#ffd54f', bg: 'rgba(255,213,79,0.18)',  symbol: '⚡' },
    'Block':              { color: '#ef9a9a', bg: 'rgba(239,154,154,0.15)', symbol: '⊗' },
    'Switcher':           { color: '#80cbc4', bg: 'rgba(128,203,196,0.15)', symbol: '⇌' },
    'Double Action':      { color: '#fff176', bg: 'rgba(255,241,118,0.15)', symbol: '»' },
    'Successive Actions': { color: '#fff176', bg: 'rgba(255,241,118,0.15)', symbol: '»»' },
    '_default':           { color: '#90a4ae', bg: 'rgba(144,164,174,0.12)', symbol: '◆' },
  },
  // TARGET
  target: {
    'All':        { color: '#ef5350', bg: 'rgba(239,83,80,0.18)',   symbol: '◉◉' },
    'All Allies': { color: '#81c784', bg: 'rgba(129,199,132,0.18)', symbol: '◉◉' },
    'Ally':       { color: '#81c784', bg: 'rgba(129,199,132,0.15)', symbol: '◉' },
    'Random':     { color: '#ffb74d', bg: 'rgba(255,183,77,0.15)',  symbol: '?' },
    'Battlefield':{ color: '#90a4ae', bg: 'rgba(144,164,174,0.15)', symbol: '◈' },
    'Area':       { color: '#ff8a65', bg: 'rgba(255,138,101,0.15)', symbol: '◎' },
    '_default':   { color: '#ef5350', bg: 'rgba(239,83,80,0.15)',   symbol: '▸' },
  },
  // WEATHER
  weather: {
    'Sunny':     { color: '#fdd835', bg: 'rgba(253,216,53,0.15)',  symbol: '☀' },
    'Rain':      { color: '#42a5f5', bg: 'rgba(66,165,245,0.15)',  symbol: '🌧' },
    'Hail':      { color: '#80deea', bg: 'rgba(128,222,234,0.15)', symbol: '🌨' },
    'Sandstorm': { color: '#d7ccc8', bg: 'rgba(215,204,200,0.15)', symbol: '🌪' },
    '_default':  { color: '#90a4ae', bg: 'rgba(144,164,174,0.12)', symbol: '◆' },
  },
};

function renderIcon(ic) {
  const type = ic.type;
  const label = ic.label;
  const value = ic.value;

  // Helpers
  const cfg = ICON_CONFIG;
  let color, bg, topLine, bottomLine;

  if (type === 'status') {
    const s = cfg.status[label] || cfg.status['_default'];
    color = s.color; bg = s.bg;
    topLine = `${s.emoji} ${label}`;
    bottomLine = value !== null && value !== undefined
      ? `<span class="ic-chance">${value}× 🎲</span>` : '';

  } else if (type === 'buff' || type === 'debuff') {
    const s = cfg[type];
    color = s.color; bg = s.bg;
    const arrow = type === 'buff' ? '▲' : '▼';
    const absVal = Math.abs(value);
    topLine = label;
    bottomLine = `<span class="ic-statval ${type}">${arrow}${absVal !== undefined && absVal !== null ? absVal : ''}</span>`;

  } else if (type === 'priority') {
    const s = cfg.priority;
    color = s.color; bg = s.bg;
    const sign = value >= 0 ? '+' : '';
    topLine = 'Priority';
    bottomLine = `<span class="ic-priorityval">${sign}${value}</span>`;

  } else if (type === 'heal') {
    const s = cfg.heal;
    color = s.color; bg = s.bg;
    topLine = '♥ Heal';
    bottomLine = value !== null && value !== undefined
      ? `<span class="ic-healval">${value} HP</span>` : '';

  } else if (type === 'mechanic') {
    const s = cfg.mechanic[label] || cfg.mechanic['_default'];
    color = s.color; bg = s.bg;
    topLine = `${s.symbol} ${label}`;
    bottomLine = '';

  } else if (type === 'target') {
    const s = cfg.target[label] || cfg.target['_default'];
    color = s.color; bg = s.bg;
    topLine = `${s.symbol} ${label}`;
    bottomLine = '';

  } else if (type === 'weather') {
    const s = cfg.weather[label] || cfg.weather['_default'];
    color = s.color; bg = s.bg;
    topLine = `${s.symbol} ${label}`;
    bottomLine = '';

  } else {
    color = '#90a4ae'; bg = 'rgba(144,164,174,0.12)';
    topLine = label;
    bottomLine = value !== null && value !== undefined ? String(value) : '';
  }

  return `<div class="icon-chip icon-${type}" style="--ic-color:${color};--ic-bg:${bg}">
    <span class="ic-main">${topLine}</span>
    ${bottomLine ? `<span class="ic-sub">${bottomLine}</span>` : ''}
  </div>`;
}

// ── RENDER GRID ───────────────────────────────────────────────────
function render() {
  const grid = document.getElementById('grid');
  grid.innerHTML = '';

  let moves = MOVES_DATA.moves;

  if (activeType !== 'all') moves = moves.filter(m => m.type === activeType);
  if (activeCat  !== 'all') moves = moves.filter(m => m.category === activeCat);
  if (searchTerm)           moves = moves.filter(m =>
    m.name.toLowerCase().includes(searchTerm) ||
    m.nameIT.toLowerCase().includes(searchTerm) ||
    m.addedEffect.toLowerCase().includes(searchTerm) ||
    m.description.toLowerCase().includes(searchTerm)
  );

  document.getElementById('countBadge').textContent =
    `${moves.length} moss${moves.length === 1 ? 'a' : 'e'}`;

  if (!moves.length) {
    grid.innerHTML = '<div class="empty">Nessuna mossa trovata</div>';
    return;
  }

  moves.forEach(m => {
    const card = document.createElement('div');
    card.className = 'card';
    card.style.setProperty('--type-color', typeColor(m.type));
    card.style.cssText += `--type-color:${typeColor(m.type)}`;
    card.querySelector ? null : null;

    // stripe color via pseudo
    const style = document.createElement('style');

    const catLabel = { physical:'PHY', special:'SPC', status:'STA' }[m.category];

    const iconsHtml = m.icons.map(ic => renderIcon(ic)).join('');

    card.innerHTML = `
      <div class="card-header" style="border-left: 4px solid ${typeColor(m.type)}">
        <div>
          <span class="type-tag" style="background:${typeColor(m.type)};color:${['Electric','Ground','Ice','Normal','Steel','Flying'].includes(m.type)?'#111':'#fff'}">${m.type}</span>
          <div class="card-name">${m.name} => ${m.nameIT}</div>
        </div>
        <div class="card-right">
          <div class="power-box">
            <span class="power-label">Power</span>
            <span class="power-value">${m.power ?? '–'}</span>
          </div>
          <div class="cat-icon cat-${m.category}" title="${m.category}"><img src="assets/${catLabel}.png" alt="${m.category}"></div>
        </div>
      </div>
      <div class="card-body">
        <div class="card-stats">
          <div class="stat-row">
            <span class="stat-label">Accuracy</span>
            <span class="stat-val">${m.accuracy}</span>
          </div>
          <div class="stat-row">
            <span class="stat-label">Damage Pool</span>
            <span class="stat-val">${m.damagePool}</span>
          </div>
          ${m.addedEffect && m.addedEffect !== '-' ? `<div class="effect-text">⚡ ${m.addedEffect}</div>` : ''}
        </div>
        ${iconsHtml ? `<div class="card-icons">${iconsHtml}</div>` : ''}
      </div>
      <div class="card-desc">${m.description}</div>`;

    // top stripe
    card.style.setProperty('--stripe', typeColor(m.type));
    card.style.cssText = card.style.cssText; // trigger repaint trick via before
    // direct style injection for ::before
    card.setAttribute('data-color', typeColor(m.type));

    grid.appendChild(card);
  });

  // Fix ::before stripes
  document.querySelectorAll('.card').forEach(c => {
    c.style.setProperty('--stripe-color', c.getAttribute('data-color'));
  });
}

// Inject dynamic stripe style
const dynStyle = document.createElement('style');
dynStyle.textContent = `.card::before { background: var(--stripe-color, #e94560); }`;
document.head.appendChild(dynStyle);

// ── INIT ──────────────────────────────────────────────────────────
function initializeApp() {
  buildSidebar();
  render();
}

// Load data and initialize when DOM is ready
document.addEventListener('DOMContentLoaded', loadMovesData);