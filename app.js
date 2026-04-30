(function () {
  'use strict';

  const BASE = 'https://pokeapi.co/api/v2';
  const MAX_POKEMON = 1025;

  const TYPE_MAP = {
    normal:   { color: '#9199a1', ja: 'ノーマル' },
    fire:     { color: '#ff6434', ja: 'ほのお' },
    water:    { color: '#4d90d5', ja: 'みず' },
    grass:    { color: '#5fbc51', ja: 'くさ' },
    electric: { color: '#f4d23c', ja: 'でんき', dark: true },
    ice:      { color: '#74cec0', ja: 'こおり' },
    fighting: { color: '#ce4069', ja: 'かくとう' },
    poison:   { color: '#ab6ac8', ja: 'どく' },
    ground:   { color: '#d97845', ja: 'じめん' },
    flying:   { color: '#8fa8dd', ja: 'ひこう' },
    psychic:  { color: '#f97176', ja: 'エスパー' },
    bug:      { color: '#90c12c', ja: 'むし' },
    rock:     { color: '#c7b78b', ja: 'いわ' },
    ghost:    { color: '#5269ac', ja: 'ゴースト' },
    dragon:   { color: '#0a6dc4', ja: 'ドラゴン' },
    dark:     { color: '#5a5366', ja: 'あく' },
    steel:    { color: '#5a8ea1', ja: 'はがね' },
    fairy:    { color: '#ec8fe6', ja: 'フェアリー' },
  };

  const STAT_LABELS = {
    'hp':              'HP',
    'attack':          'こうげき',
    'defense':         'ぼうぎょ',
    'special-attack':  'とくこう',
    'special-defense': 'とくぼう',
    'speed':           'すばやさ',
  };

  // ── DOM refs ──────────────────────────────────────────
  const heroEl         = document.getElementById('hero');
  const mainEl         = document.getElementById('main');
  const loadingEl      = document.getElementById('loading');
  const errorStateEl   = document.getElementById('error-state');
  const errorMsgEl     = document.getElementById('error-msg');
  const pokemonCardEl  = document.getElementById('pokemon-card');
  const evoSectionEl   = document.getElementById('evolution-section');
  const evoChainEl     = document.getElementById('evolution-chain');
  const artworkEl      = document.getElementById('pokemon-artwork');
  const numberEl       = document.getElementById('pokedex-number');
  const nameJaEl       = document.getElementById('pokemon-name-ja');
  const nameEnEl       = document.getElementById('pokemon-name-en');
  const typeBadgesEl   = document.getElementById('type-badges');
  const statsListEl    = document.getElementById('stats-list');

  // ── State ─────────────────────────────────────────────
  const state = { currentId: null, loading: false };

  // ── API layer ─────────────────────────────────────────
  async function fetchJSON(url) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${url}`);
    return res.json();
  }

  async function fetchPokemon(id) {
    return fetchJSON(`${BASE}/pokemon/${id}`);
  }

  async function fetchSpecies(id) {
    return fetchJSON(`${BASE}/pokemon-species/${id}`);
  }

  async function fetchEvolutionChain(url) {
    return fetchJSON(url);
  }

  async function fetchPokemonMini(id) {
    const data = await fetchJSON(`${BASE}/pokemon/${id}`);
    return {
      id: data.id,
      name: data.name,
      sprite: data.sprites.front_default,
    };
  }

  async function fetchSpeciesMini(id) {
    const data = await fetchJSON(`${BASE}/pokemon-species/${id}`);
    return { id: data.id, jaName: getJaName(data.names) };
  }

  // ── Helpers ───────────────────────────────────────────
  function extractId(url) {
    return parseInt(url.split('/').filter(Boolean).pop(), 10);
  }

  function getRandomId() {
    return Math.floor(Math.random() * MAX_POKEMON) + 1;
  }

  function artworkUrl(id) {
    return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${id}.png`;
  }

  function capitalize(str) {
    return str.charAt(0).toUpperCase() + str.slice(1);
  }

  function getJaName(names) {
    return (
      names.find(n => n.language.name === 'ja')?.name ??
      names.find(n => n.language.name === 'ja-Hrkt')?.name ??
      null
    );
  }

  // ── Evolution tree parsing ─────────────────────────────
  function parseEvoCondition(details) {
    if (!details) return null;
    return {
      minLevel:  details.min_level  || null,
      trigger:   details.trigger?.name || null,
      item:      details.item?.name || null,
      happiness: details.min_happiness || null,
      timeOfDay: details.time_of_day || null,
    };
  }

  function formatConditionJa(cond) {
    if (!cond) return '';
    if (cond.minLevel)  return `Lv.${cond.minLevel}`;
    if (cond.item)      return itemNameJa(cond.item);
    if (cond.trigger === 'trade') return 'こうかん';
    if (cond.happiness) return 'なつき度';
    if (cond.timeOfDay === 'day')   return '昼';
    if (cond.timeOfDay === 'night') return '夜';
    return '';
  }

  function itemNameJa(name) {
    const map = {
      'fire-stone':    'ほのおのいし',
      'water-stone':   'みずのいし',
      'thunder-stone': 'かみなりのいし',
      'leaf-stone':    'くさのいし',
      'moon-stone':    'つきのいし',
      'sun-stone':     'たいようのいし',
      'shiny-stone':   'ひかりのいし',
      'dusk-stone':    'やみのいし',
      'dawn-stone':    'めざめのいし',
      'ice-stone':     'こおりのいし',
      'kings-rock':    'おうじゃのしるし',
      'metal-coat':    'メタルコート',
      'dragon-scale':  'りゅうのウロコ',
      'upgrade':       'アップグレード',
      'dubious-disc':  'あやしいパッチ',
      'oval-stone':    'まんまるいし',
      'prism-scale':   'プリズムスケール',
      'whipped-dream': 'ホイップポップ',
      'sachet':        'かおりぶくろ',
    };
    return map[name] || name;
  }

  function parseEvolutionTree(node) {
    const id = extractId(node.species.url);
    return {
      species: { name: node.species.name, id },
      evolvesTo: node.evolves_to.map(child => ({
        ...parseEvolutionTree(child),
        condition: parseEvoCondition(child.evolution_details[0] || null),
      })),
    };
  }

  function collectAllIds(tree) {
    const ids = [tree.species.id];
    for (const child of tree.evolvesTo) {
      ids.push(...collectAllIds(child));
    }
    return [...new Set(ids)];
  }

  function attachMinis(tree, miniMap) {
    const mini = miniMap[tree.species.id];
    if (mini) {
      tree.species.sprite  = mini.sprite;
      tree.species.jaName  = mini.jaName || null;
    }
    for (const child of tree.evolvesTo) {
      attachMinis(child, miniMap);
    }
  }

  // ── Render helpers ────────────────────────────────────
  function renderTypes(types) {
    typeBadgesEl.innerHTML = types.map(t => {
      const info = TYPE_MAP[t.type.name] || { color: '#888', ja: t.type.name };
      const darkClass = info.dark ? ' dark-text' : '';
      return `<span class="type-badge${darkClass}" style="background:${info.color}">${info.ja}</span>`;
    }).join('');
  }

  function renderStats(stats) {
    statsListEl.innerHTML = stats.map(s => {
      const label = STAT_LABELS[s.stat.name] || s.stat.name;
      const val   = s.base_stat;
      const pct   = ((val / 255) * 100).toFixed(1);
      const cls   = val >= 100 ? 'high' : val >= 60 ? 'mid' : 'low';
      return `
        <li class="stat-row" data-pct="${pct}" data-cls="${cls}">
          <span class="stat-label">${label}</span>
          <span class="stat-value">${val}</span>
          <div class="stat-bar-track">
            <div class="stat-bar-fill ${cls}" style="width:0"></div>
          </div>
        </li>`;
    }).join('');

    // Animate bars after paint
    requestAnimationFrame(() => requestAnimationFrame(() => {
      statsListEl.querySelectorAll('.stat-row').forEach(row => {
        const fill = row.querySelector('.stat-bar-fill');
        if (fill) fill.style.width = row.dataset.pct + '%';
      });
    }));
  }

  function renderCard(pokemon, species) {
    const jaName = getJaName(species.names) || capitalize(pokemon.name);
    const primaryType = pokemon.types[0]?.type.name;
    const typeInfo = TYPE_MAP[primaryType] || {};

    pokemonCardEl.style.setProperty('--type-color', typeInfo.color ? typeInfo.color + '55' : '');

    numberEl.textContent  = `#${String(pokemon.id).padStart(3, '0')}`;
    nameJaEl.textContent  = jaName;
    nameEnEl.textContent  = capitalize(pokemon.name);

    artworkEl.src = artworkUrl(pokemon.id);
    artworkEl.alt = jaName;
    artworkEl.onerror = () => {
      artworkEl.onerror = null;
      artworkEl.src = pokemon.sprites.front_default || '';
    };

    renderTypes(pokemon.types);
    renderStats(pokemon.stats);

    // Re-trigger card animation
    pokemonCardEl.style.animation = 'none';
    void pokemonCardEl.offsetHeight;
    pokemonCardEl.style.animation = '';
  }

  function makeEvoStageEl(species, isCurrent) {
    const el = document.createElement('div');
    el.className = 'evo-stage' + (isCurrent ? ' current' : '');
    el.dataset.pokemonId = species.id;

    const imgWrap = document.createElement('div');
    imgWrap.className = 'evo-img-wrap';

    if (species.sprite) {
      const img = document.createElement('img');
      img.className = 'evo-img';
      img.src = species.sprite;
      img.alt = species.name;
      img.loading = 'lazy';
      imgWrap.appendChild(img);
    } else {
      const placeholder = document.createElement('div');
      placeholder.className = 'evo-img-placeholder';
      imgWrap.appendChild(placeholder);
    }

    const nameEl = document.createElement('span');
    nameEl.className = 'evo-name';
    nameEl.textContent = species.jaName || capitalize(species.name);

    const noEl = document.createElement('span');
    noEl.className = 'evo-no';
    noEl.textContent = `#${String(species.id).padStart(3, '0')}`;

    el.appendChild(imgWrap);
    el.appendChild(nameEl);
    el.appendChild(noEl);
    return el;
  }

  function makeArrowEl(condition) {
    const el = document.createElement('div');
    el.className = 'evo-arrow';
    el.innerHTML = '&#x2192;';
    if (condition) {
      const cond = document.createElement('span');
      cond.className = 'evo-condition';
      cond.textContent = formatConditionJa(condition);
      el.appendChild(cond);
    }
    return el;
  }

  function renderLinear(node, container, currentId) {
    const stageEl = makeEvoStageEl(node.species, node.species.id === currentId);
    container.appendChild(stageEl);

    if (node.evolvesTo.length === 0) return;

    if (node.evolvesTo.length === 1) {
      container.appendChild(makeArrowEl(node.evolvesTo[0].condition));
      renderLinear(node.evolvesTo[0], container, currentId);
      return;
    }

    // Branching evolutions
    const arrowEl = makeArrowEl(null);
    container.appendChild(arrowEl);

    const branchGroup = document.createElement('div');
    branchGroup.className = 'evo-branch-group';

    for (const child of node.evolvesTo) {
      const branchRow = document.createElement('div');
      branchRow.className = 'evo-branch-row';

      const condArrow = makeArrowEl(child.condition);
      branchRow.appendChild(condArrow);

      renderLinear(child, branchRow, currentId);
      branchGroup.appendChild(branchRow);
    }

    container.appendChild(branchGroup);
  }

  function renderEvolutionChain(tree, currentId) {
    evoChainEl.innerHTML = '';

    const allIds = collectAllIds(tree);
    if (allIds.length <= 1) {
      evoSectionEl.classList.add('hidden');
      return;
    }

    evoSectionEl.classList.remove('hidden');
    renderLinear(tree, evoChainEl, currentId);
  }

  // ── UI state ──────────────────────────────────────────
  function showLoading()  { loadingEl.classList.remove('hidden'); }
  function hideLoading()  { loadingEl.classList.add('hidden'); }
  function showError(msg) {
    errorMsgEl.textContent = msg;
    errorStateEl.classList.remove('hidden');
    pokemonCardEl.classList.add('hidden');
    evoSectionEl.classList.add('hidden');
  }
  function hideError() { errorStateEl.classList.add('hidden'); }

  function revealMain() {
    heroEl.classList.add('fade-out');
    setTimeout(() => heroEl.classList.add('hidden'), 500);
    mainEl.classList.remove('hidden');
    requestAnimationFrame(() => mainEl.classList.add('visible'));
  }

  function returnToHero() {
    mainEl.classList.remove('visible');
    pokemonCardEl.classList.add('hidden');
    evoSectionEl.classList.add('hidden');
    errorStateEl.classList.add('hidden');
    setTimeout(() => {
      mainEl.classList.add('hidden');
      heroEl.classList.remove('hidden', 'fade-out');
      window.scrollTo({ top: 0, behavior: 'instant' });
    }, 300);
  }

  function revealCard() {
    pokemonCardEl.classList.remove('hidden');
  }

  // ── Main orchestrator ─────────────────────────────────
  async function loadPokemon(idOrName) {
    if (state.loading) return;
    state.loading = true;
    showLoading();
    hideError();

    try {
      const pokemon = await fetchPokemon(idOrName);
      state.currentId = pokemon.id;

      const species = await fetchSpecies(pokemon.id);

      renderCard(pokemon, species);
      revealCard();
      hideLoading();

      // Fetch evolution chain independently (don't block card display)
      const chainData = await fetchEvolutionChain(species.evolution_chain.url);
      const tree = parseEvolutionTree(chainData.chain);

      const allIds = collectAllIds(tree);
      const [minis, speciesMinis] = await Promise.all([
        Promise.all(allIds.map(id => fetchPokemonMini(id).catch(() => null))),
        Promise.all(allIds.map(id => fetchSpeciesMini(id).catch(() => null))),
      ]);

      const miniMap = {};
      for (const mini of minis) {
        if (mini) miniMap[mini.id] = mini;
      }
      for (const sm of speciesMinis) {
        if (sm && miniMap[sm.id]) miniMap[sm.id].jaName = sm.jaName;
      }
      attachMinis(tree, miniMap);

      renderEvolutionChain(tree, state.currentId);

    } catch (err) {
      hideLoading();
      showError(`データの読み込みに失敗しました。(${err.message})`);
    } finally {
      state.loading = false;
      hideLoading();
    }
  }

  // ── Event binding ─────────────────────────────────────
  function init() {
    document.getElementById('hero-btn').addEventListener('click', () => {
      revealMain();
      loadPokemon(getRandomId());
    });

    document.getElementById('random-btn').addEventListener('click', () => {
      returnToHero();
    });

    document.getElementById('retry-btn').addEventListener('click', () => {
      loadPokemon(state.currentId || getRandomId());
    });

    evoChainEl.addEventListener('click', e => {
      const stage = e.target.closest('.evo-stage');
      if (!stage) return;
      const id = parseInt(stage.dataset.pokemonId, 10);
      if (id && id !== state.currentId) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        loadPokemon(id);
      }
    });
  }

  init();
})();
