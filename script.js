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

    const iconsHtml = m.icons.map(ic => `
      <div class="icon-chip ${ic.type}">
        <span class="ic-label">${ic.label}</span>
        <span class="ic-val">${ic.value > 0 ? '▲'+ic.value : ic.value < 0 ? '▼'+Math.abs(ic.value) : ic.value}</span>
      </div>`).join('');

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