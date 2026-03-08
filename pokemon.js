// ── CONFIG ─────────────────────────────────────────────────────
const PHYSICAL_ATTRS = [
  { key: 'strength',   label: 'Strength',  color: '#ff7043', skills: [] },
  { key: 'dexterity',  label: 'Dexterity', color: '#fdd835', skills: [] },
  { key: 'vitality',   label: 'Vitality',  color: '#66bb6a', skills: [] },
  { key: 'special',    label: 'Special',   color: '#42a5f5', skills: [] },
  { key: 'insight',    label: 'Insight',   color: '#ab47bc', skills: [] },
];

// Skill groups — separati dagli attributi, con la loro logica
const SKILL_GROUPS = [
  { key: 'fight',    label: 'Fight',    color: '#ff7043', skills: ['Brawl', 'Channel', 'Clash', 'Evasion'] },
  { key: 'survival', label: 'Survival', color: '#66bb6a', skills: ['Alert', 'Athletic', 'Nature', 'Stealth'] },
  { key: 'social',   label: 'Social',   color: '#f48fb1', skills: ['Allure', 'Etiquette', 'Intimidate', 'Perform'] },
];

const SOCIAL_ATTRS = [
  { key: 'tough',   label: 'Tough',  color: '#ef5350' },
  { key: 'cool',    label: 'Cool',   color: '#42a5f5' },
  { key: 'beauty',  label: 'Beauty', color: '#f48fb1' },
  { key: 'cute',    label: 'Cute',   color: '#ffcc80' },
  { key: 'clever',  label: 'Clever', color: '#80cbc4' },
];

const TYPE_COLORS = {
  Normal:'#bdbdbd', Fire:'#ff7043', Water:'#42a5f5', Electric:'#fdd835',
  Grass:'#43a047', Ice:'#80deea', Fighting:'#e53935', Poison:'#ab47bc',
  Ground:'#d7ccc8', Flying:'#90caf9', Psychic:'#ec407a', Bug:'#8bc34a',
  Rock:'#8d6e63', Ghost:'#7b1fa2', Dragon:'#5c6bc0', Dark:'#37474f',
  Steel:'#90a4ae', Fairy:'#f48fb1',
};
const LIGHT_TYPES = ['Electric', 'Ground', 'Ice', 'Normal', 'Steel', 'Flying', 'Fairy'];

// ── STATE ──────────────────────────────────────────────────────
let MOVES_DATA = null;
let NATURES_DATA = null;
let pokemons = JSON.parse(localStorage.getItem('pokerole_pokemons') || '[]');
let editingId = null;
let assignedMoves = [];  // [{id, name, type, category, power, accuracy, damagePool, addedEffect}]
let searchTerm = '';
let currentSprites = null;   // sprites fetched from PokeAPI
let selectedSprite = null;   // URL of the chosen sprite

// ── EXPORT / IMPORT ──────────────────────────────────────────
function exportPokemons() {
  const json = JSON.stringify(pokemons, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `pokerole-pokemon-${new Date().toISOString().slice(0,10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

function importPokemons(file) {
  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const imported = JSON.parse(e.target.result);
      if (!Array.isArray(imported)) { alert('File non valido: deve contenere un array di Pokémon.'); return; }

      // Modal di scelta: aggiungere o sostituire
      showImportModal(imported);
    } catch {
      alert('Errore nella lettura del file JSON.');
    }
  };
  reader.readAsText(file);
}

function showImportModal(imported) {
  const existing = document.getElementById('importModal');
  if (existing) existing.remove();

  const modal = document.createElement('div');
  modal.id = 'importModal';
  modal.className = 'modal-overlay';
  modal.innerHTML = `
    <div class="modal-box">
      <div class="modal-title">📥 Importa Pokémon</div>
      <div class="modal-body">
        Trovati <strong>${imported.length}</strong> Pokémon nel file.<br>
        Hai attualmente <strong>${pokemons.length}</strong> Pokémon salvati.<br><br>
        Come vuoi procedere?
      </div>
      <div class="modal-actions">
        <button class="btn-secondary" id="modalCancel">Annulla</button>
        <button class="btn-secondary" id="modalAdd">➕ Aggiungi agli esistenti</button>
        <button class="btn-danger" id="modalReplace">🔄 Sostituisci tutto</button>
      </div>
    </div>
  `;
  document.body.appendChild(modal);

  document.getElementById('modalCancel').onclick = () => modal.remove();
  document.getElementById('modalAdd').onclick = () => {
    // Evita duplicati per id
    const existingIds = new Set(pokemons.map(p => p.id));
    const toAdd = imported.filter(p => !existingIds.has(p.id));
    pokemons = [...pokemons, ...toAdd];
    savePoke();
    renderList();
    modal.remove();
    showToast(`✅ Aggiunti ${toAdd.length} Pokémon!`);
  };
  document.getElementById('modalReplace').onclick = () => {
    pokemons = imported;
    savePoke();
    renderList();
    modal.remove();
    showToast(`✅ Importati ${imported.length} Pokémon!`);
  };
}

function showToast(msg) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.classList.add('toast-visible'), 10);
  setTimeout(() => { t.classList.remove('toast-visible'); setTimeout(() => t.remove(), 400); }, 2800);
}

// ── SAVE / LOAD ────────────────────────────────────────────────
function savePoke() {
  localStorage.setItem('pokerole_pokemons', JSON.stringify(pokemons));
}

// ── POKEAPI ───────────────────────────────────────────────────
async function fetchPokeData(nameOrId) {
  if (!nameOrId) return null;
  try {
    const r = await fetch(`https://pokeapi.co/api/v2/pokemon/${nameOrId.toLowerCase().trim()}`);
    if (!r.ok) return null;
    return await r.json();
  } catch { return null; }
}

// Auto-fill name when Pokédex number is entered
async function onPokedexNumChange() {
  const numVal = document.getElementById('fPokedexNum')?.value.trim();
  const nameField = document.getElementById('fName');
  if (!numVal || !nameField || nameField.value.trim()) return; // don't overwrite existing name
  const data = await fetchPokeData(numVal);
  if (data?.name) {
    // Capitalize first letter
    nameField.value = data.name.charAt(0).toUpperCase() + data.name.slice(1);
  }
}

// Build the sprite picker UI inside the form — shows ALL available sprites grouped by gender
function renderSpritePicker(sprites, currentUrl) {
  const wrap = document.getElementById('spritePicker');
  if (!wrap) return;
  if (!sprites) {
    wrap.innerHTML = '<div class="sprite-no-data">Nessuno sprite trovato su PokéAPI</div>';
    return;
  }

  const gender = document.getElementById('fGender')?.value || 'unknown';

  const allGroups = [
    {
      key: 'male',
      label: '♂ Maschio',
      color: '#64b5f6',
      options: [
        { url: sprites.front_default, label: 'Front' },
        { url: sprites.front_shiny,   label: 'Front Shiny' },
      ].filter(o => o.url),
    },
    {
      key: 'female',
      label: '♀ Femmina',
      color: '#f48fb1',
      options: [
        { url: sprites.front_female,       label: 'Front' },
        { url: sprites.front_shiny_female, label: 'Front Shiny' },
      ].filter(o => o.url),
    },
  ];

  // Se sesso specificato, mostra solo quel gruppo; altrimenti tutti
  const groups = allGroups
    .filter(g => gender === 'unknown' ? true : g.key === gender)
    .filter(g => g.options.length);

  if (!groups.length) {
    wrap.innerHTML = '<div class="sprite-no-data">Nessuno sprite disponibile</div>';
    return;
  }

  wrap.innerHTML = groups.map(g => `
    <div class="sprite-group">
      <div class="sprite-group-label" style="color:${g.color}">${g.label}</div>
      <div class="sprite-group-options">
        ${g.options.map(o => `
          <div class="sprite-option ${currentUrl === o.url ? 'selected' : ''}" data-url="${o.url}">
            <img src="${o.url}" alt="${o.label}" loading="lazy">
            <span class="sprite-label">${o.label}</span>
          </div>
        `).join('')}
      </div>
    </div>
  `).join('');

  wrap.querySelectorAll('.sprite-option').forEach(el => {
    el.addEventListener('click', () => {
      selectedSprite = el.dataset.url;
      wrap.querySelectorAll('.sprite-option').forEach(x => x.classList.remove('selected'));
      el.classList.add('selected');
      updateSpritePreview(selectedSprite);
    });
  });
}

function updateSpritePreview(url) {
  const prev = document.getElementById('spritePreview');
  if (!prev) return;
  if (url) {
    prev.innerHTML = `<img src="${url}" alt="sprite" style="image-rendering:pixelated;width:96px;height:96px">`;
    prev.style.display = 'flex';
  } else {
    prev.innerHTML = '?';
    prev.style.display = 'flex';
  }
}

async function triggerSpriteFetch() {
  const numVal  = document.getElementById('fPokedexNum')?.value.trim();
  const nameVal = document.getElementById('fName')?.value.trim();
  const nameOrId = numVal || nameVal;
  const statusEl = document.getElementById('spriteFetchStatus');

  if (!nameOrId) { if (statusEl) statusEl.textContent = 'Inserisci numero o nome Pokémon'; return; }
  if (statusEl) statusEl.textContent = '⏳ Caricamento...';

  const data = await fetchPokeData(nameOrId);
  currentSprites = data?.sprites || null;

  if (!currentSprites) {
    if (statusEl) statusEl.textContent = '❌ Pokémon non trovato';
    document.getElementById('spritePicker').innerHTML = '<div class="sprite-no-data">Nessuno sprite trovato</div>';
    return;
  }
  if (statusEl) statusEl.textContent = '✅ Sprite caricati!';
  setTimeout(() => { if (statusEl) statusEl.textContent = ''; }, 2000);

  renderSpritePicker(currentSprites, selectedSprite);
}

// Re-render picker al cambio sesso (se gli sprite sono già stati caricati)
function onGenderChange() {
  if (currentSprites) renderSpritePicker(currentSprites, selectedSprite);
}

// ── LOAD MOVES ─────────────────────────────────────────────────
async function loadMovesData() {
  try {
    const r = await fetch('moves.json');
    MOVES_DATA = await r.json();
  } catch(e) {
    console.error('Could not load moves.json', e);
  }
}

async function loadNaturesData() {
  try {
    const r = await fetch('natures.json');
    NATURES_DATA = await r.json();
    populateNatureSelect();
  } catch(e) {
    console.error('Could not load natures.json', e);
  }
}

function populateNatureSelect() {
  const sel = document.getElementById('fNature');
  if (!sel || !NATURES_DATA) return;
  sel.innerHTML = NATURES_DATA
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name))
    .map(n => `<option value="${n.name}">${n.name} – ${n.nameIt} &nbsp; [${n.confidence}]</option>`)
    .join('');
  updateNatureTooltip(sel.value);
}

function updateNatureTooltip(natureName) {
  if (!NATURES_DATA) return;
  const nature = NATURES_DATA.find(n => n.name === natureName);
  const shortEl = document.getElementById('natureTooltipShort');
  const descEl  = document.getElementById('natureTooltipDesc');
  if (!nature) return;
  shortEl.innerHTML = `${nature.shortDescription} <span class="nature-tooltip-confidence">Confidence: ${nature.confidence}</span>`;
  descEl.textContent = nature.description;
}

function setupNatureTooltip() {
  const btn     = document.getElementById('btnNatureInfo');
  const tooltip = document.getElementById('natureTooltip');
  const closeBtn = document.getElementById('btnNatureTooltipClose');
  const select  = document.getElementById('fNature');
  if (!btn || !tooltip) return;

  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    const isOpen = tooltip.classList.contains('visible');
    if (!isOpen) updateNatureTooltip(select?.value);
    tooltip.classList.toggle('visible', !isOpen);
  });

  closeBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    tooltip.classList.remove('visible');
  });

  // Chiudi cliccando fuori
  document.addEventListener('click', (e) => {
    if (!tooltip.contains(e.target) && e.target !== btn) {
      tooltip.classList.remove('visible');
    }
  });

  // Aggiorna contenuto al cambio natura (se tooltip è aperto)
  select?.addEventListener('change', () => {
    if (tooltip.classList.contains('visible')) {
      updateNatureTooltip(select.value);
    }
  });
}

// ── TYPE COLOR ─────────────────────────────────────────────────
function tc(t) { return TYPE_COLORS[t] || '#888'; }
function textColor(t) { return LIGHT_TYPES.includes(t) ? '#111' : '#fff'; }

// ── VIEWS ──────────────────────────────────────────────────────
function showView(id) {
  ['pokemonListView','pokemonFormView','pokemonDetailView'].forEach(v => {
    document.getElementById(v).classList.toggle('hidden', v !== id);
  });
}

// ── POKEMON LIST ───────────────────────────────────────────────
function renderList() {
  const grid = document.getElementById('pokemonGrid');
  const empty = document.getElementById('emptyState');
  const badge = document.getElementById('countBadge');
  let list = pokemons;
  if (searchTerm) {
    list = list.filter(p => p.name.toLowerCase().includes(searchTerm));
  }
  badge.textContent = `${list.length} Pokémon`;

  // Remove old cards (keep emptyState)
  Array.from(grid.children).forEach(c => { if(c.id !== 'emptyState') c.remove(); });

  if (!list.length) {
    empty.style.display = '';
    return;
  }
  empty.style.display = 'none';

  list.forEach(p => {
    const card = document.createElement('div');
    card.className = 'poke-card';
    const color1 = p.type1 ? tc(p.type1) : '#e94560';
    const genderIcon = { male: '♂', female: '♀', unknown: '⚲' }[p.gender] || '';
    const genderColor = { male: '#64b5f6', female: '#f48fb1', unknown: '#90a4ae' }[p.gender] || '';
    card.innerHTML = `
      <div class="poke-card-stripe" style="background:linear-gradient(90deg,${color1},${p.type2 ? tc(p.type2) : color1})"></div>
      <div class="poke-card-header">
        ${p.sprite ? `<div class="poke-card-sprite"><img src="${p.sprite}" alt="${p.name}" style="image-rendering:pixelated"></div>` : ''}
        <div style="flex:1">
          <div class="poke-num">${p.pokedexNum || '#???'} ${genderIcon ? `<span style="color:${genderColor};font-size:.9rem">${genderIcon}</span>` : ''}</div>
          <div class="poke-name">${p.name || 'Senza nome'}</div>
          <div class="poke-types">
            ${p.type1 ? `<span class="type-tag" style="background:${tc(p.type1)};color:${textColor(p.type1)}">${p.type1}</span>` : ''}
            ${p.type2 ? `<span class="type-tag" style="background:${tc(p.type2)};color:${textColor(p.type2)}">${p.type2}</span>` : ''}
          </div>
        </div>
        <span class="poke-rank-badge">${p.rank || 'Starter'}</span>
      </div>
      <div class="poke-card-stats">
        <div class="poke-stat-item"><span class="poke-stat-label">HP</span><span class="poke-stat-val">${p.hp || '–'}</span></div>
        <div class="poke-stat-item"><span class="poke-stat-label">STR</span><span class="poke-stat-val">${p.strength || '–'}</span></div>
        <div class="poke-stat-item"><span class="poke-stat-label">DEX</span><span class="poke-stat-val">${p.dexterity || '–'}</span></div>
        <div class="poke-stat-item"><span class="poke-stat-label">VIT</span><span class="poke-stat-val">${p.vitality || '–'}</span></div>
        <div class="poke-stat-item"><span class="poke-stat-label">SPE</span><span class="poke-stat-val">${p.special || '–'}</span></div>
        <div class="poke-stat-item"><span class="poke-stat-label">INS</span><span class="poke-stat-val">${p.insight || '–'}</span></div>
      </div>
      <div class="poke-card-moves">
        ${(p.moves || []).slice(0,4).map(m => `<span class="move-chip ${m.category}">${m.name}</span>`).join('')}
        ${(p.moves||[]).length > 4 ? `<span class="move-chip status">+${p.moves.length-4}</span>` : ''}
        ${!(p.moves||[]).length ? '<span style="font-size:.75rem;color:var(--muted);font-style:italic">Nessuna mossa</span>' : ''}
      </div>
    `;
    card.addEventListener('click', () => openDetail(p.id));
    grid.appendChild(card);
  });
}

// ── DOTS WIDGET ────────────────────────────────────────────────
function makeDots(containerId, attrKey, max, color, isSkill = false) {
  const container = document.getElementById(containerId);
  if (!container) return;
  const dots = container.querySelectorAll('.dot, .skill-dot');
  dots.forEach((dot, i) => {
    dot.addEventListener('click', () => {
      const current = parseInt(container.dataset.value || '0');
      // clicking same value resets to 0, else sets to i+1
      const newVal = (current === i + 1) ? 0 : i + 1;
      container.dataset.value = newVal;
      updateDots(container, newVal, color, isSkill ? 'skill-dot' : 'dot');
    });
  });
}

function updateDots(container, value, color, cls = 'dot') {
  container.querySelectorAll('.' + cls).forEach((d, i) => {
    d.classList.toggle('filled', i < value);
    if (i < value) d.style.setProperty('--dot-color', color);
    else d.style.removeProperty('--dot-color');
  });
}

function buildDotRow(key, label, color, max, skills, gridId) {
  const grid = document.getElementById(gridId);
  const row = document.createElement('div');
  row.className = 'attr-row';

  let dotsHtml = '';
  for (let i = 0; i < max; i++) {
    dotsHtml += `<div class="dot" title="${i+1}"></div>`;
  }

  let skillsHtml = '';
  (skills || []).forEach(s => {
    let sdots = '';
    for (let i = 0; i < 5; i++) sdots += `<div class="skill-dot" title="${i+1}"></div>`;
    skillsHtml += `
      <div class="skill-entry">
        <span class="skill-name">${s}</span>
        <div class="skill-dots" id="skill_${key}_${s.toLowerCase().replace(/\s/g,'_')}" data-value="0">${sdots}</div>
      </div>`;
  });

  row.innerHTML = `
    <span class="attr-name">${label}</span>
    <div class="dots-input" id="attr_${key}" data-value="0">${dotsHtml}</div>
    ${skillsHtml ? `<div class="attr-skills">${skillsHtml}</div>` : ''}
  `;
  grid.appendChild(row);

  // Attach events
  const attrContainer = row.querySelector(`#attr_${key}`);
  attrContainer.querySelectorAll('.dot').forEach((dot, i) => {
    dot.addEventListener('click', () => {
      const cur = parseInt(attrContainer.dataset.value || '0');
      const nv = cur === i+1 ? 0 : i+1;
      attrContainer.dataset.value = nv;
      updateDots(attrContainer, nv, color, 'dot');
    });
  });

  (skills || []).forEach(s => {
    const sid = `skill_${key}_${s.toLowerCase().replace(/\s/g,'_')}`;
    const sc = row.querySelector('#' + sid);
    if (!sc) return;
    sc.querySelectorAll('.skill-dot').forEach((dot, i) => {
      dot.addEventListener('click', () => {
        const cur = parseInt(sc.dataset.value || '0');
        const nv = cur === i+1 ? 0 : i+1;
        sc.dataset.value = nv;
        updateDots(sc, nv, color, 'skill-dot');
      });
    });
  });
}

// Build dot row for attrs tab — skills shown inline (compact)
function buildDotRow(key, label, color, max, skills, gridId) {
  const grid = document.getElementById(gridId);
  if (!grid) return;
  const row = document.createElement('div');
  row.className = 'attr-row';

  let dotsHtml = '';
  for (let i = 0; i < max; i++) dotsHtml += `<div class="dot" title="${i+1}"></div>`;

  row.innerHTML = `
    <span class="attr-name">${label}</span>
    <div class="dots-input" id="attr_${key}" data-value="0">${dotsHtml}</div>
  `;
  grid.appendChild(row);

  const attrContainer = row.querySelector(`#attr_${key}`);
  attrContainer.querySelectorAll('.dot').forEach((dot, i) => {
    dot.addEventListener('click', () => {
      const cur = parseInt(attrContainer.dataset.value || '0');
      const nv = cur === i+1 ? 0 : i+1;
      attrContainer.dataset.value = nv;
      updateDots(attrContainer, nv, color, 'dot');
    });
  });
}

// Build skill rows in the dedicated skills grid
function buildSkillGrid(extraSkills) {
  const grid = document.getElementById('skillGrid');
  if (!grid) return;
  grid.innerHTML = '';

  // Fixed groups (Fight, Survival, Social)
  SKILL_GROUPS.forEach(g => {
    appendSkillGroupHeader(grid, g.label, g.color, g.key);
    g.skills.forEach(s => appendSkillRow(grid, s, g.key, g.color));
  });

  // Extra group
  appendSkillGroupHeader(grid, 'Extra', '#ab47bc', 'extra', true);
  (extraSkills || []).forEach((s, i) => appendExtraSkillRow(grid, s, i));
  appendAddExtraBtn(grid, extraSkills ? extraSkills.length : 0);
}

function appendSkillGroupHeader(grid, label, color, key, isExtra = false) {
  const header = document.createElement('div');
  header.className = 'skill-group-header';
  header.dataset.group = key;
  header.style.setProperty('--attr-color', color);
  header.innerHTML = `<span class="skill-group-name">${label}</span>`;
  grid.appendChild(header);
}

function appendSkillRow(grid, skillName, groupKey, color) {
  const sid = `skill_${groupKey}_${skillName.toLowerCase().replace(/\s/g,'_')}`;
  const row = document.createElement('div');
  row.className = 'skill-row-big';
  let sdots = '';
  for (let i = 0; i < 5; i++) sdots += `<div class="skill-dot-big" title="${i+1}"></div>`;
  row.innerHTML = `
    <span class="skill-label-big">${skillName}</span>
    <div class="skill-dots-big" id="${sid}" data-value="0">${sdots}</div>
  `;
  grid.appendChild(row);
  attachSkillDotEvents(row.querySelector('#' + sid), color);
}

function appendExtraSkillRow(grid, skill, idx) {
  // skill = { name, value }
  const sid = `skill_extra_${idx}`;
  const row = document.createElement('div');
  row.className = 'skill-row-big extra-skill-row';
  row.dataset.extraIdx = idx;
  let sdots = '';
  for (let i = 0; i < 5; i++) sdots += `<div class="skill-dot-big" title="${i+1}"></div>`;
  row.innerHTML = `
    <input class="extra-skill-name-input" type="text" value="${skill.name || ''}" placeholder="Nome skill..." data-extra-idx="${idx}">
    <div class="skill-dots-big" id="${sid}" data-value="${skill.value || 0}">${sdots}</div>
    <button class="extra-skill-remove" data-extra-idx="${idx}" title="Rimuovi">✕</button>
  `;
  grid.appendChild(row);
  const sc = row.querySelector('#' + sid);
  updateDots(sc, skill.value || 0, '#ab47bc', 'skill-dot-big');
  attachSkillDotEvents(sc, '#ab47bc');
  row.querySelector('.extra-skill-remove').addEventListener('click', () => removeExtraSkill(idx));
}

function appendAddExtraBtn(grid, currentCount) {
  const btn = document.createElement('button');
  btn.className = 'btn-add-extra-skill';
  btn.id = 'btnAddExtraSkill';
  btn.textContent = '+ Aggiungi skill extra';
  btn.addEventListener('click', () => addExtraSkill());
  grid.appendChild(btn);
}

function attachSkillDotEvents(sc, color) {
  if (!sc) return;
  sc.querySelectorAll('.skill-dot-big').forEach((dot, i) => {
    dot.addEventListener('click', () => {
      const cur = parseInt(sc.dataset.value || '0');
      const nv = cur === i+1 ? 0 : i+1;
      sc.dataset.value = nv;
      updateDots(sc, nv, color, 'skill-dot-big');
    });
  });
}

function readExtraSkills() {
  const rows = document.querySelectorAll('.extra-skill-row');
  return Array.from(rows).map((row, i) => ({
    name: row.querySelector('.extra-skill-name-input')?.value.trim() || '',
    value: parseInt(document.getElementById(`skill_extra_${i}`)?.dataset.value || '0'),
  })).filter(s => s.name);
}

function addExtraSkill() {
  const currentExtras = readExtraSkillsRaw();
  currentExtras.push({ name: '', value: 0 });
  rebuildExtraSection(currentExtras);
}

function removeExtraSkill(idx) {
  const currentExtras = readExtraSkillsRaw();
  currentExtras.splice(idx, 1);
  rebuildExtraSection(currentExtras);
}

function readExtraSkillsRaw() {
  const rows = document.querySelectorAll('.extra-skill-row');
  return Array.from(rows).map((row, i) => ({
    name: row.querySelector('.extra-skill-name-input')?.value || '',
    value: parseInt(document.getElementById(`skill_extra_${i}`)?.dataset.value || '0'),
  }));
}

function rebuildExtraSection(extras) {
  // Remove all extra rows and add btn, then rebuild
  document.querySelectorAll('.extra-skill-row').forEach(r => r.remove());
  document.getElementById('btnAddExtraSkill')?.remove();
  const grid = document.getElementById('skillGrid');
  extras.forEach((s, i) => appendExtraSkillRow(grid, s, i));
  appendAddExtraBtn(grid, extras.length);
}

function buildAttrGrids(extraSkills) {
  const attrGrid = document.getElementById('attrGrid');
  const socialGrid = document.getElementById('socialGrid');
  if (attrGrid) attrGrid.innerHTML = '';
  if (socialGrid) socialGrid.innerHTML = '';

  PHYSICAL_ATTRS.forEach(a => buildDotRow(a.key, a.label, a.color, 6, [], 'attrGrid'));
  SOCIAL_ATTRS.forEach(a => buildDotRow(a.key, a.label, a.color, 5, [], 'socialGrid'));
  buildSkillGrid(extraSkills || []);
}

// ── POPULATE FORM FROM POKEMON DATA ───────────────────────────
function populateForm(p) {
  document.getElementById('fPokedexNum').value = p.pokedexNum || '';
  document.getElementById('fName').value = p.name || '';
  document.getElementById('fTrainer').value = p.trainer || '';
  document.getElementById('fAbility').value = p.ability || '';
  document.getElementById('fRank').value = p.rank || 'Starter';
  document.getElementById('fType1').value = p.type1 || '';
  document.getElementById('fType2').value = p.type2 || '';
  document.getElementById('fNature').value = p.nature || 'Hardy';
  updateNatureTooltip(p.nature || 'Hardy');
  document.getElementById('fSize').value = p.size || 'Medium';
  document.getElementById('fWeight').value = p.weight || 'Medium';
  document.getElementById('fHP').value = p.hp || 1;
  document.getElementById('fWill').value = p.will || 2;
  document.getElementById('fItem').value = p.item || '';
  document.getElementById('fGender').value = p.gender || 'unknown';
  document.getElementById('fNotes').value = p.notes || '';

  // Skill groups fissi
  SKILL_GROUPS.forEach(g => {
    g.skills.forEach(s => {
      const sid = `skill_${g.key}_${s.toLowerCase().replace(/\s/g,'_')}`;
      const sc = document.getElementById(sid);
      if (!sc) return;
      const skillVal = (p.skills || {})[s] || 0;
      sc.dataset.value = skillVal;
      updateDots(sc, skillVal, g.color, 'skill-dot-big');
    });
  });
  // Extra skills già caricate in buildAttrGrids

  // Sprite
  selectedSprite = p.sprite || null;
  currentSprites = null;
  updateSpritePreview(selectedSprite);
  document.getElementById('spritePicker').innerHTML = '<div class="sprite-no-data">Clicca "Cerca sprite" per caricare</div>';

  // Physical attrs
  PHYSICAL_ATTRS.forEach(a => {
    const el = document.getElementById(`attr_${a.key}`);
    if (!el) return;
    const val = p[a.key] || 0;
    el.dataset.value = val;
    updateDots(el, val, a.color, 'dot');
  });

  // Social attrs
  SOCIAL_ATTRS.forEach(a => {
    const el = document.getElementById(`attr_${a.key}`);
    if (!el) return;
    const val = p[a.key] || 0;
    el.dataset.value = val;
    updateDots(el, val, a.color, 'dot');
  });

  // Moves
  assignedMoves = [...(p.moves || [])];
  renderAssignedMoves();
}

// ── READ FORM ─────────────────────────────────────────────────
function readForm() {
  const p = {
    id: editingId || Date.now().toString(),
    pokedexNum: document.getElementById('fPokedexNum').value.trim(),
    name: document.getElementById('fName').value.trim(),
    ability: document.getElementById('fAbility').value.trim(),
    rank: document.getElementById('fRank').value,
    type1: document.getElementById('fType1').value,
    type2: document.getElementById('fType2').value,
    nature: document.getElementById('fNature').value,
    size: document.getElementById('fSize').value,
    weight: document.getElementById('fWeight').value,
    hp: parseInt(document.getElementById('fHP').value) || 1,
    will: parseInt(document.getElementById('fWill').value) || 2,
    item: document.getElementById('fItem').value.trim(),
    gender: document.getElementById('fGender').value,
    trainer: document.getElementById('fTrainer').value.trim(),
    sprite: selectedSprite || null,
    moves: [...assignedMoves],
    notes: document.getElementById('fNotes')?.value.trim() || '',
    skills: {},
    extraSkills: readExtraSkills(),
  };

  PHYSICAL_ATTRS.forEach(a => {
    p[a.key] = parseInt(document.getElementById(`attr_${a.key}`)?.dataset.value || '0');
  });

  SKILL_GROUPS.forEach(g => {
    g.skills.forEach(s => {
      const sid = `skill_${g.key}_${s.toLowerCase().replace(/\s/g,'_')}`;
      const sc = document.getElementById(sid);
      p.skills[s] = parseInt(sc?.dataset.value || '0');
    });
  });

  SOCIAL_ATTRS.forEach(a => {
    p[a.key] = parseInt(document.getElementById(`attr_${a.key}`)?.dataset.value || '0');
  });

  return p;
}

// ── OPEN FORM ─────────────────────────────────────────────────
function openForm(pokeId = null) {
  editingId = pokeId;
  const existingPoke = pokeId ? pokemons.find(x => x.id === pokeId) : null;
  buildAttrGrids(existingPoke?.extraSkills || []);
  assignedMoves = [];

  if (pokeId) {
    const p = existingPoke;
    document.getElementById('formTitle').textContent = `Modifica: ${p.name}`;
    populateForm(p);
  } else {
    document.getElementById('formTitle').textContent = 'Nuovo Pokémon';
    renderAssignedMoves();
  }

  document.getElementById('moveSearchInput').value = '';
  document.getElementById('moveSuggestions').classList.remove('visible');
  // Always open on first tab
  switchFormTab('identity');
  showView('pokemonFormView');
}

// ── SAVE POKEMON ──────────────────────────────────────────────
function savePokemon() {
  const p = readForm();
  if (!p.name) { alert('Inserisci almeno il nome del Pokémon!'); return; }

  if (editingId) {
    const idx = pokemons.findIndex(x => x.id === editingId);
    if (idx !== -1) pokemons[idx] = p;
  } else {
    pokemons.push(p);
  }
  savePoke();
  renderList();
  showView('pokemonListView');
}

// ── DELETE POKEMON ────────────────────────────────────────────
function deletePokemon(id) {
  if (!confirm('Sei sicuro di voler eliminare questo Pokémon?')) return;
  pokemons = pokemons.filter(p => p.id !== id);
  savePoke();
  renderList();
  showView('pokemonListView');
}

// ── MOVE SEARCH ───────────────────────────────────────────────
function setupMoveSearch() {
  const input = document.getElementById('moveSearchInput');
  const sug = document.getElementById('moveSuggestions');

  input.addEventListener('input', () => {
    const q = input.value.toLowerCase().trim();
    sug.innerHTML = '';
    if (!q || !MOVES_DATA) { sug.classList.remove('visible'); return; }

    const results = MOVES_DATA.moves.filter(m =>
      m.name.toLowerCase().includes(q) || (m.nameIT||'').toLowerCase().includes(q)
    ).slice(0, 8);

    if (!results.length) { sug.classList.remove('visible'); return; }

    results.forEach(m => {
      const item = document.createElement('div');
      item.className = 'move-suggestion-item';
      item.innerHTML = `
        <span class="type-tag" style="background:${tc(m.type)};color:${textColor(m.type)}">${m.type}</span>
        <span class="sug-name">${m.name}</span>
        <span class="sug-detail cat-${m.category}" style="font-size:.7rem;font-weight:700;text-transform:uppercase;color:${{physical:'#ff7043',special:'#42a5f5',status:'#8bc34a'}[m.category]}">${m.category}</span>
      `;
      item.addEventListener('click', () => {
        addMove(m);
        input.value = '';
        sug.classList.remove('visible');
      });
      sug.appendChild(item);
    });
    sug.classList.add('visible');
  });

  document.addEventListener('click', e => {
    if (!sug.contains(e.target) && e.target !== input) sug.classList.remove('visible');
  });
}

function addMove(m) {
  if (assignedMoves.length >= 6) { alert('Puoi assegnare al massimo 6 mosse!'); return; }
  if (assignedMoves.find(x => x.id === m.id)) return;
  assignedMoves.push({
    id: m.id, name: m.name, nameIT: m.nameIT, type: m.type,
    category: m.category, power: m.power, accuracy: m.accuracy,
    damagePool: m.damagePool, addedEffect: m.addedEffect,
    description: m.description || '',
    icons: m.icons || [],
  });
  renderAssignedMoves();
}

function removeMove(idx) {
  assignedMoves.splice(idx, 1);
  renderAssignedMoves();
}

function renderMoveCard(m, i, removable = false) {
  const catIcon = { physical: 'assets/PHY.png', special: 'assets/SPC.png', status: 'assets/STA.png' }[m.category] || '';
  const catLabel = { physical: 'Physical', special: 'Special', status: 'Status' }[m.category] || m.category;
  const iconsHtml = (m.icons || []).filter(ic => ic.label).map(ic =>
    `<span class="move-card-icon">${ic.label}</span>`
  ).join('');
  return `
    <div class="move-full-card" style="--move-color:${tc(m.type)}" data-idx="${i}">
      <div class="mfc-header">
        <div class="mfc-title-block">
          <span class="mfc-name">${m.name}</span>
          ${m.nameIT ? `<span class="mfc-name-it">${m.nameIT}</span>` : ''}
        </div>
        <div class="mfc-badges">
          <span class="type-tag" style="background:${tc(m.type)};color:${textColor(m.type)}">${m.type}</span>
          <span class="mfc-cat-badge cat-${m.category}">
            ${catIcon ? `<img src="${catIcon}" alt="${catLabel}" class="mfc-cat-icon">` : ''}
            ${catLabel}
          </span>
        </div>
        ${removable ? `<button class="amr-remove" data-idx="${i}" title="Rimuovi">✕</button>` : ''}
      </div>
      <div class="mfc-stats">
        <div class="mfc-stat"><span class="mfc-stat-label">Power</span><span class="mfc-stat-val">${m.power ?? '–'}</span></div>
        <div class="mfc-stat"><span class="mfc-stat-label">Accuracy</span><span class="mfc-stat-val mfc-stat-small">${m.accuracy || '–'}</span></div>
        <div class="mfc-stat"><span class="mfc-stat-label">Damage Pool</span><span class="mfc-stat-val mfc-stat-small">${m.damagePool || '–'}</span></div>
      </div>
      ${iconsHtml ? `<div class="mfc-icons">${iconsHtml}</div>` : ''}
      ${m.addedEffect && m.addedEffect !== '-' ? `<div class="mfc-effect">⚡ ${m.addedEffect}</div>` : ''}
      ${m.description ? `<div class="mfc-description">${m.description}</div>` : ''}
    </div>
  `;
}

function renderAssignedMoves() {
  const container = document.getElementById('assignedMoves');
  const badge = document.getElementById('moveCountBadge');
  badge.textContent = `${assignedMoves.length}/6`;

  if (!assignedMoves.length) {
    container.innerHTML = '<div class="empty-moves">Nessuna mossa assegnata</div>';
    return;
  }
  container.innerHTML = assignedMoves.map((m, i) => renderMoveCard(m, i, true)).join('');

  container.querySelectorAll('.amr-remove').forEach(btn => {
    btn.addEventListener('click', () => removeMove(parseInt(btn.dataset.idx)));
  });
}

// ── DETAIL VIEW ───────────────────────────────────────────────
function openDetail(id) {
  const p = pokemons.find(x => x.id === id);
  if (!p) return;

  document.getElementById('detailTitle').textContent = p.name || 'Pokémon';
  document.getElementById('btnEditPokemon').onclick = () => openForm(id);
  document.getElementById('btnDeletePokemon').onclick = () => deletePokemon(id);

  const color1 = p.type1 ? tc(p.type1) : '#e94560';
  const color2 = p.type2 ? tc(p.type2) : color1;

  const physAttrsHtml = PHYSICAL_ATTRS.map(a => {
    const val = p[a.key] || 0;
    let dots = '';
    for (let i = 0; i < 6; i++) {
      dots += `<div class="detail-dot ${i < val ? 'filled' : ''}" style="${i < val ? `--dot-color:${a.color}` : ''}"></div>`;
    }
    return `<div class="detail-attr-row">
      <span class="detail-attr-name">${a.label}</span>
      <div class="detail-dots">${dots}</div>
    </div>`;
  }).join('');

  const socialAttrsHtml = SOCIAL_ATTRS.map(a => {
    const val = p[a.key] || 0;
    let dots = '';
    for (let i = 0; i < 5; i++) {
      dots += `<div class="detail-dot ${i < val ? 'filled' : ''}" style="${i < val ? `--dot-color:${a.color}` : ''}"></div>`;
    }
    return `<div class="detail-attr-row">
      <span class="detail-attr-name">${a.label}</span>
      <div class="detail-dots">${dots}</div>
    </div>`;
  }).join('');

  const movesHtml = (p.moves || []).length
    ? (p.moves || []).map((m, i) => renderMoveCard(m, i, false)).join('')
    : '<div style="color:var(--muted);font-style:italic;font-size:.85rem">Nessuna mossa assegnata</div>';

  const genderIcon = { male: '♂', female: '♀', unknown: '⚲' }[p.gender] || '–';
  const genderColor = { male: '#64b5f6', female: '#f48fb1', unknown: '#90a4ae' }[p.gender] || '#aaa';
  const genderLabel = { male: 'Maschio', female: 'Femmina', unknown: 'Sconosciuto' }[p.gender] || '–';

  document.getElementById('detailContent').innerHTML = `
    <div style="height:5px;background:linear-gradient(90deg,${color1},${color2});border-radius:4px;margin-bottom:20px"></div>
    <div class="detail-top">
      <div class="detail-section">
        <h4>🏷️ Identità</h4>
        <div style="display:flex;gap:16px;align-items:flex-start;margin-bottom:14px">
          ${p.sprite ? `
            <div class="detail-sprite-box">
              <img src="${p.sprite}" alt="${p.name}" style="image-rendering:pixelated;width:96px;height:96px">
            </div>` : ''}
          <div class="detail-info-grid" style="flex:1">
            <div class="detail-info-item"><span class="detail-info-label">Numero</span><span class="detail-info-val">${p.pokedexNum || '–'}</span></div>
            <div class="detail-info-item"><span class="detail-info-label">Rank</span><span class="detail-info-val">${p.rank || '–'}</span></div>
            <div class="detail-info-item"><span class="detail-info-label">Abilità</span><span class="detail-info-val">${p.ability || '–'}</span></div>
            <div class="detail-info-item"><span class="detail-info-label">Natura</span><span class="detail-info-val">${p.nature || '–'}</span></div>
            <div class="detail-info-item"><span class="detail-info-label">HP</span><span class="detail-info-val">${p.hp || '–'}</span></div>
            <div class="detail-info-item"><span class="detail-info-label">Will</span><span class="detail-info-val">${p.will || '–'}</span></div>
            <div class="detail-info-item"><span class="detail-info-label">Item</span><span class="detail-info-val">${p.item || '–'}</span></div>
            <div class="detail-info-item"><span class="detail-info-label">Size / Weight</span><span class="detail-info-val">${p.size || '–'} / ${p.weight || '–'}</span></div>
            <div class="detail-info-item"><span class="detail-info-label">Sesso</span><span class="detail-info-val" style="color:${genderColor}">${genderIcon} ${genderLabel}</span></div>
            ${p.trainer ? `<div class="detail-info-item"><span class="detail-info-label">🧑‍🤝 Allenatore</span><span class="detail-info-val">${p.trainer}</span></div>` : ''}
          </div>
        </div>
        <div class="poke-types">
          ${p.type1 ? `<span class="type-tag" style="background:${tc(p.type1)};color:${textColor(p.type1)}">${p.type1}</span>` : ''}
          ${p.type2 ? `<span class="type-tag" style="background:${tc(p.type2)};color:${textColor(p.type2)}">${p.type2}</span>` : ''}
        </div>
      </div>
      <div class="detail-section">
        <h4>📊 Attributi Fisici</h4>
        <div class="detail-attr-list">${physAttrsHtml}</div>
        <h4 style="margin-top:16px">🎭 Attributi Sociali</h4>
        <div class="detail-attr-list">${socialAttrsHtml}</div>
      </div>
    </div>
    <div class="detail-section">
      <h4>⚔️ Mosse (${(p.moves||[]).length}/6)</h4>
      <div class="detail-moves-grid">${movesHtml}</div>
    </div>
    ${buildDetailSkills(p)}
    ${p.notes ? `<div class="detail-section"><h4>📝 Note</h4><div class="detail-notes">${p.notes.replace(/\n/g,'<br>')}</div></div>` : ''}
  `;

  showView('pokemonDetailView');
}

// ── DETAIL SKILLS ────────────────────────────────────────────
function buildDetailSkills(p) {
  const groups = [];

  // Fixed skill groups
  SKILL_GROUPS.forEach(g => {
    const rows = g.skills.map(s => {
      const val = (p.skills || {})[s] || 0;
      if (!val) return '';
      let dots = '';
      for (let i = 0; i < 5; i++) {
        dots += `<div class="detail-dot ${i < val ? 'filled' : ''}" style="${i < val ? `--dot-color:${g.color}` : ''}"></div>`;
      }
      return `<div class="detail-attr-row"><span class="detail-attr-name">${s}</span><div class="detail-dots">${dots}</div></div>`;
    }).filter(Boolean).join('');
    if (rows) groups.push(`<div class="detail-skill-group"><div class="detail-skill-group-label" style="color:${g.color}">${g.label}</div>${rows}</div>`);
  });

  // Extra skills
  const extras = (p.extraSkills || []).filter(s => s.name && s.value > 0);
  if (extras.length) {
    const rows = extras.map(s => {
      let dots = '';
      for (let i = 0; i < 5; i++) {
        dots += `<div class="detail-dot ${i < s.value ? 'filled' : ''}" style="${i < s.value ? '--dot-color:#ab47bc' : ''}"></div>`;
      }
      return `<div class="detail-attr-row"><span class="detail-attr-name">${s.name}</span><div class="detail-dots">${dots}</div></div>`;
    }).join('');
    groups.push(`<div class="detail-skill-group"><div class="detail-skill-group-label" style="color:#ab47bc">Extra</div>${rows}</div>`);
  }

  if (!groups.length) return '';
  return `<div class="detail-section"><h4>🎯 Skill</h4><div class="detail-skills-grid">${groups.join('')}</div></div>`;
}

// ── FORM TABS ─────────────────────────────────────────────────
function switchFormTab(tabName) {
  document.querySelectorAll('.form-tab').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === tabName);
  });
  document.querySelectorAll('.form-tab-panel').forEach(panel => {
    panel.classList.toggle('hidden', panel.id !== `tab-${tabName}`);
  });
}

// ── INIT ──────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', async () => {
  await Promise.all([loadMovesData(), loadNaturesData()]);
  renderList();
  setupMoveSearch();

  document.getElementById('btnAddPokemon').addEventListener('click', () => openForm());
  document.getElementById('btnBack').addEventListener('click', () => { showView('pokemonListView'); renderList(); });
  document.getElementById('btnBackDetail').addEventListener('click', () => { showView('pokemonListView'); renderList(); });
  document.getElementById('btnSavePokemon').addEventListener('click', savePokemon);
  document.getElementById('searchInput').addEventListener('input', e => {
    searchTerm = e.target.value.toLowerCase();
    renderList();
  });
  document.getElementById('btnFetchSprite')?.addEventListener('click', triggerSpriteFetch);
  document.getElementById('fGender')?.addEventListener('change', onGenderChange);
  document.querySelectorAll('.form-tab').forEach(btn => {
    btn.addEventListener('click', () => switchFormTab(btn.dataset.tab));
  });
  setupNatureTooltip();
  document.getElementById('btnExport')?.addEventListener('click', exportPokemons);
  document.getElementById('btnImport')?.addEventListener('click', () => document.getElementById('importFileInput').click());
  document.getElementById('importFileInput')?.addEventListener('change', e => {
    if (e.target.files[0]) { importPokemons(e.target.files[0]); e.target.value = ''; }
  });
  // Auto-fill name on Pokédex number blur
  document.getElementById('fPokedexNum')?.addEventListener('blur', onPokedexNumChange);
});
