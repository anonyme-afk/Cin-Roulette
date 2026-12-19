/* ==========================================================================
   CinéRoulette — logique de l'application
   Catalogue : addon public Cinemeta (v3-cinemeta.strem.io), sans clé d'API.
   Interface : adaptation du template Halide (8B, MIT).
   ========================================================================== */
(function () {
  "use strict";

  /* ------------------------------------------------------------------------
     Constantes
     ------------------------------------------------------------------------ */

  const API_BASE = "https://v3-cinemeta.strem.io";
  const YEAR_FLOOR = 1920;
  const YEAR_CEIL = Math.max(new Date().getFullYear(), 2026);
  const RUNTIME_OPTIONS = [0, 90, 120, 150, 180];
  const HISTORY_MAX = 12;
  const PAGE_SIZE = 50;
  const MAX_SKIP = { movie: 1550, series: 400 };
  const FRESH_WAIT_MS = 650;
  const ROULETTE_MS = 1650;

  const MOVIE_GENRES = [
    "Action", "Adventure", "Animation", "Biography", "Comedy", "Crime", "Documentary",
    "Drama", "Family", "Fantasy", "History", "Horror", "Mystery", "Romance", "Sci-Fi",
    "Sport", "Thriller", "War", "Western",
  ];
  const SERIES_GENRES = [...MOVIE_GENRES, "Reality-TV", "Talk-Show", "Game-Show"];

  const GENRE_FR = {
    Action: "Action",
    Adventure: "Aventure",
    Animation: "Animation",
    Biography: "Biographie",
    Comedy: "Comédie",
    Crime: "Policier",
    Documentary: "Documentaire",
    Drama: "Drame",
    Family: "Famille",
    Fantasy: "Fantastique",
    History: "Histoire",
    Horror: "Horreur",
    Mystery: "Mystère",
    Romance: "Romance",
    "Sci-Fi": "Science-fiction",
    Sport: "Sport",
    Thriller: "Thriller",
    War: "Guerre",
    Western: "Western",
    "Reality-TV": "Téléréalité",
    "Talk-Show": "Talk-show",
    "Game-Show": "Jeu",
  };

  const STATUS_FR = {
    Continuing: "En cours",
    Ended: "Terminée",
    Canceled: "Annulée",
    Cancelled: "Annulée",
    "In Production": "En production",
    Planned: "Annoncée",
    "Returning Series": "En cours",
  };

  const CATALOG_NOTE = {
    top: "Les titres les plus populaires du moment.",
    year: "Les ajouts récents, filtrables par année de sortie.",
    imdbRating: "Le catalogue « Featured » de Cinemeta, mis en avant.",
  };

  const TYPE_NOTE = {
    movie: "Films : 19 genres, du western au documentaire.",
    series: "Séries : 22 genres, dont téléréalité, talk-show et jeu.",
  };

  const STORAGE_KEYS = {
    settings: "cineroulette.v1.settings",
    watchlist: "cineroulette.v1.watchlist",
    seen: "cineroulette.v1.seen",
    history: "cineroulette.v1.history",
  };

  /* ------------------------------------------------------------------------
     État
     ------------------------------------------------------------------------ */

  const state = {
    type: "movie",
    catalog: "top",
    genres: new Set(),
    year: null,
    minRating: 0,
    minYear: YEAR_FLOOR,
    maxRuntime: 0,
    skipSeen: true,
    drawing: false,
    currentId: null,
  };

  let currentItem = null;
  let watchlist = [];
  let seen = [];
  let seenSet = new Set();
  let history = [];
  let manifestCache = null;
  let manifestPromise = null;
  let pools = new Map();

  let openModalEl = null;
  let lastFocusedBeforeModal = null;
  let activeTab = "watchlist";
  let drawingToken = 0;
  let lastScrollY = 0;

  const els = {};

  /* ------------------------------------------------------------------------
     Petits utilitaires
     ------------------------------------------------------------------------ */

  function $(id) {
    return document.getElementById(id);
  }

  function readJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (raw == null) return fallback;
      const value = JSON.parse(raw);
      return value == null ? fallback : value;
    } catch (err) {
      return fallback;
    }
  }

  function writeJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (err) {
      /* stockage indisponible : on continue sans persistance */
    }
  }

  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function prefersReducedMotion() {
    return (
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  }

  function shuffle(list) {
    const arr = list.slice();
    for (let i = arr.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function formatRating(value) {
    return value.toFixed(1).replace(".", ",");
  }

  function formatRuntime(minutes) {
    if (minutes == null || !Number.isFinite(minutes)) return "";
    if (minutes < 60) return `${minutes} min`;
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return m ? `${h} h ${String(m).padStart(2, "0")}` : `${h} h`;
  }

  function genreLabel(raw) {
    return GENRE_FR[raw] || raw;
  }

  function svgIcon(name, className) {
    const NS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("class", className || "m-icon");
    svg.setAttribute("aria-hidden", "true");
    const use = document.createElementNS(NS, "use");
    use.setAttribute("href", `#i-${name}`);
    svg.appendChild(use);
    return svg;
  }

  function strongText(text) {
    const el = document.createElement("strong");
    el.textContent = text;
    return el;
  }

  /* ------------------------------------------------------------------------
     Réglages persistants
     ------------------------------------------------------------------------ */

  function loadSettings() {
    const saved = readJSON(STORAGE_KEYS.settings, null);
    if (!saved || typeof saved !== "object") return;

    if (saved.type === "movie" || saved.type === "series") state.type = saved.type;
    if (["top", "year", "imdbRating"].includes(saved.catalog)) state.catalog = saved.catalog;

    if (Array.isArray(saved.genres)) {
      state.genres = new Set(saved.genres.filter((g) => typeof g === "string" && g));
    }
    if (typeof saved.year === "string" && /^\d{4}$/.test(saved.year)) state.year = saved.year;

    const rating = Number(saved.minRating);
    if (Number.isFinite(rating)) state.minRating = Math.min(9, Math.max(0, Math.round(rating * 2) / 2));

    const minYear = Number(saved.minYear);
    if (Number.isFinite(minYear)) {
      state.minYear = Math.min(YEAR_CEIL, Math.max(YEAR_FLOOR, Math.round(minYear)));
    }

    const runtime = Number(saved.maxRuntime);
    if (RUNTIME_OPTIONS.includes(runtime)) state.maxRuntime = runtime;

    if (typeof saved.skipSeen === "boolean") state.skipSeen = saved.skipSeen;

    if (state.catalog !== "year") state.year = null;
  }

  function saveSettings() {
    writeJSON(STORAGE_KEYS.settings, {
      type: state.type,
      catalog: state.catalog,
      genres: [...state.genres],
      year: state.year,
      minRating: state.minRating,
      minYear: state.minYear,
      maxRuntime: state.maxRuntime,
      skipSeen: state.skipSeen,
    });
  }

  function dedupeById(list) {
    const out = [];
    const ids = new Set();
    for (const it of list) {
      if (ids.has(it.id)) continue;
      ids.add(it.id);
      out.push(it);
    }
    return out;
  }

  function loadLists() {
    const clean = (value) =>
      Array.isArray(value)
        ? value.filter((it) => it && typeof it.id === "string" && typeof it.name === "string")
        : [];
    watchlist = dedupeById(clean(readJSON(STORAGE_KEYS.watchlist, [])));
    seen = dedupeById(clean(readJSON(STORAGE_KEYS.seen, [])));
    history = dedupeById(clean(readJSON(STORAGE_KEYS.history, []))).slice(0, HISTORY_MAX);
    seenSet = new Set(seen.map((it) => it.id));
  }

  function persistWatchlist() {
    writeJSON(STORAGE_KEYS.watchlist, watchlist);
  }

  function persistSeen() {
    writeJSON(STORAGE_KEYS.seen, seen);
    seenSet = new Set(seen.map((it) => it.id));
  }

  function persistHistory() {
    writeJSON(STORAGE_KEYS.history, history);
  }

  /* ------------------------------------------------------------------------
     Manifest Cinemeta et options de genres
     ------------------------------------------------------------------------ */

  function fallbackYears(startYear) {
    const out = [];
    for (let y = YEAR_CEIL; y >= startYear; y -= 1) out.push(String(y));
    return out;
  }

  function fallbackGenres(type, catalog) {
    if (catalog === "year") return fallbackYears(type === "series" ? 1960 : YEAR_FLOOR);
    return (type === "series" ? SERIES_GENRES : MOVIE_GENRES).slice();
  }

  function catalogOptions() {
    const fromManifest =
      manifestCache && Array.isArray(manifestCache.catalogs)
        ? manifestCache.catalogs.find((c) => c.type === state.type && c.id === state.catalog)
        : null;
    if (fromManifest && Array.isArray(fromManifest.genres) && fromManifest.genres.length) {
      return fromManifest.genres.map(String);
    }
    return fallbackGenres(state.type, state.catalog);
  }

  function fetchManifest() {
    if (manifestCache) return Promise.resolve(manifestCache);
    if (manifestPromise) return manifestPromise;
    manifestPromise = (async () => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 9000);
      try {
        const res = await fetch(`${API_BASE}/manifest.json`, {
          signal: controller.signal,
          headers: { Accept: "application/json" },
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        manifestCache = data;
        return data;
      } finally {
        clearTimeout(timer);
        manifestPromise = null;
      }
    })();
    return manifestPromise;
  }

  async function loadCatalogOptions() {
    try {
      await fetchManifest();
      renderGenreControls();
    } catch (err) {
      /* le manifest est facultatif : les listes de secours prennent le relais */
    }
  }

  /* ------------------------------------------------------------------------
     Normalisation d'une fiche Cinemeta
     ------------------------------------------------------------------------ */

  function normalize(raw, fallbackType) {
    if (!raw || typeof raw !== "object") return null;
    const id = raw.id || raw.imdb_id;
    if (typeof id !== "string" || !id) return null;

    const rawGenres = Array.isArray(raw.genres) ? raw.genres : Array.isArray(raw.genre) ? raw.genre : [];
    const genres = [...new Set(rawGenres.filter((g) => typeof g === "string" && g.trim()))];

    const yearStr = String(raw.releaseInfo || raw.year || "").trim();
    const yearMatch = yearStr.match(/\d{4}/);
    const yearNum = yearMatch ? parseInt(yearMatch[0], 10) : null;

    let rating = parseFloat(raw.imdbRating);
    if (!Number.isFinite(rating)) rating = null;

    let runtimeMin = parseInt(raw.runtime, 10);
    if (!Number.isFinite(runtimeMin)) runtimeMin = null;

    const trailer =
      (Array.isArray(raw.trailerStreams) && raw.trailerStreams.find((t) => t && t.ytId)?.ytId) ||
      (Array.isArray(raw.trailers) && raw.trailers.find((t) => t && t.source)?.source) ||
      null;

    const cast = (Array.isArray(raw.cast) ? raw.cast : [])
      .filter((s) => typeof s === "string" && s.trim())
      .slice(0, 5);
    const director = (Array.isArray(raw.director) ? raw.director : [])
      .filter((s) => typeof s === "string" && s.trim())
      .slice(0, 3);

    let poster = null;
    let posterLarge = null;
    if (typeof raw.poster === "string" && raw.poster) {
      poster = raw.poster.replace("/poster/small/", "/poster/medium/");
      posterLarge = poster.replace("/poster/medium/", "/poster/large/");
    } else if (/^tt\d+$/.test(id)) {
      poster = `https://images.metahub.space/poster/medium/${id}/img`;
      posterLarge = `https://images.metahub.space/poster/large/${id}/img`;
    }

    const background =
      typeof raw.background === "string" && raw.background
        ? raw.background.replace("/background/medium/", "/background/large/")
        : null;

    return {
      id,
      type: raw.type === "series" ? "series" : fallbackType === "series" ? "series" : "movie",
      name: String(raw.name || "Sans titre").trim(),
      year: yearStr,
      yearNum,
      rating,
      genres,
      description: typeof raw.description === "string" ? raw.description.trim() : "",
      poster,
      posterLarge,
      background,
      runtime: typeof raw.runtime === "string" ? raw.runtime.trim() : "",
      runtimeMin,
      cast,
      director,
      trailer,
      status: typeof raw.status === "string" ? raw.status : "",
    };
  }

  /* ------------------------------------------------------------------------
     Réservoir de titres (pools) et requêtes Cinemeta
     ------------------------------------------------------------------------ */

  function neededPoolDefs() {
    const { type, catalog } = state;
    if (catalog === "year") {
      const year = state.year || null;
      return [{ key: `${type}|year|${year || ""}`, type, catalog, genre: year }];
    }
    const genres = [...state.genres];
    if (!genres.length) {
      return [{ key: `${type}|${catalog}|`, type, catalog, genre: null }];
    }
    return genres.map((g) => ({ key: `${type}|${catalog}|${g}`, type, catalog, genre: g }));
  }

  function getPool(def) {
    let pool = pools.get(def.key);
    if (!pool) {
      pool = {
        key: def.key,
        type: def.type,
        catalog: def.catalog,
        genre: def.genre || null,
        items: new Map(),
        pagesFetched: new Set(),
        inflight: new Map(),
        upperBound: (MAX_SKIP[def.type] || 400) + PAGE_SIZE,
      };
      pools.set(def.key, pool);
    }
    return pool;
  }

  function getActivePools() {
    return neededPoolDefs().map((def) => getPool(def));
  }

  function catalogUrl(def, skip) {
    const params = [];
    if (def.genre) params.push(`genre=${encodeURIComponent(def.genre)}`);
    if (skip > 0) params.push(`skip=${skip}`);
    const suffix = params.length ? `/${params.join("&")}` : "";
    return `${API_BASE}/catalog/${def.type}/${def.catalog}${suffix}.json`;
  }

  function fetchPage(def, skip, options) {
    const pool = getPool(def);
    const timeoutMs = (options && options.timeoutMs) || 12000;

    if (pool.pagesFetched.has(skip)) return Promise.resolve({ ok: true, cached: true, added: 0 });
    if (pool.inflight.has(skip)) return pool.inflight.get(skip);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    const promise = (async () => {
      try {
        const res = await fetch(catalogUrl(def, skip), {
          signal: controller.signal,
          headers: { Accept: "application/json" },
        });
        if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };
        const data = await res.json();
        const metas = data && Array.isArray(data.metas) ? data.metas : [];
        pool.pagesFetched.add(skip);

        if (metas.length === 0) {
          pool.upperBound = Math.min(pool.upperBound, Math.max(skip, PAGE_SIZE));
          return { ok: true, added: 0, count: 0 };
        }

        let added = 0;
        for (const raw of metas) {
          const item = normalize(raw, def.type);
          if (item && !pool.items.has(item.id)) {
            pool.items.set(item.id, item);
            added += 1;
          }
        }
        return { ok: true, added, count: metas.length };
      } catch (err) {
        const reason = err && err.name === "AbortError" ? "timeout" : "network";
        return { ok: false, error: reason };
      } finally {
        clearTimeout(timer);
        pool.inflight.delete(skip);
      }
    })();

    pool.inflight.set(skip, promise);
    return promise;
  }

  function availableSkips(pool) {
    const skips = [];
    for (let s = 0; s < pool.upperBound; s += PAGE_SIZE) {
      if (!pool.pagesFetched.has(s) && !pool.inflight.has(s)) skips.push(s);
    }
    return skips;
  }

  function pickRandomSkip(pool, biased) {
    const skips = availableSkips(pool);
    if (!skips.length) return null;
    if (!biased) return skips[Math.floor(Math.random() * skips.length)];
    const t = Math.pow(Math.random(), 1.9);
    return skips[Math.min(skips.length - 1, Math.floor(t * skips.length))];
  }

  /* ------------------------------------------------------------------------
     Filtres côté client
     ------------------------------------------------------------------------ */

  function matchesFilters(item) {
    if (state.skipSeen && seenSet.has(item.id)) return false;

    if (state.minRating > 0) {
      if (item.rating == null || item.rating < state.minRating) return false;
    }

    if (state.minYear > YEAR_FLOOR) {
      if (item.yearNum == null || item.yearNum < state.minYear) return false;
    }

    if (state.maxRuntime > 0) {
      if (item.runtimeMin == null || item.runtimeMin > state.maxRuntime) return false;
    }

    if (state.catalog === "year") {
      if (state.year && String(item.yearNum) !== String(state.year)) return false;
    } else if (state.genres.size > 0) {
      if (!item.genres.some((g) => state.genres.has(g))) return false;
    }

    return true;
  }

  function collectEligible(poolList) {
    const map = new Map();
    for (const pool of poolList) {
      for (const item of pool.items.values()) {
        if (map.has(item.id)) continue;
        if (matchesFilters(item)) map.set(item.id, item);
      }
    }
    return [...map.values()];
  }

  function countExplored(poolList) {
    const ids = new Set();
    for (const pool of poolList) {
      for (const id of pool.items.keys()) ids.add(id);
    }
    return ids.size;
  }

  async function collectCandidates() {
    const defs = neededPoolDefs();
    const poolList = defs.map((def) => getPool(def));
    const anySeeded = poolList.some((pool) => pool.pagesFetched.size > 0);

    if (!anySeeded) {
      const toSeed = defs
        .filter((def) => {
          const pool = getPool(def);
          return pool.pagesFetched.size === 0 && !pool.inflight.has(0);
        })
        .slice(0, 6);

      const firstResults = await Promise.all(
        toSeed.map((def) => fetchPage(def, 0, { timeoutMs: 15000 }))
      );
      if (toSeed.length && firstResults.every((r) => !r.ok)) {
        throw new Error("network");
      }
      if (state.type === "movie" && toSeed.length) {
        await Promise.race([
          Promise.all(toSeed.map((def) => fetchPage(def, PAGE_SIZE, { timeoutMs: 15000 }))),
          sleep(2500),
        ]);
      }
    } else {
      const refreshDefs = shuffle(defs).slice(0, 3);
      const jobs = [];
      for (const def of refreshDefs) {
        const pool = getPool(def);
        const skip = pickRandomSkip(pool);
        if (skip !== null) jobs.push(fetchPage(def, skip, { timeoutMs: 15000 }));
      }
      if (jobs.length) {
        await Promise.race([Promise.allSettled(jobs), sleep(FRESH_WAIT_MS)]);
      }
    }

    const target = state.type === "movie" ? 60 : 24;
    const maxExtra = state.type === "movie" ? 5 : 2;
    let eligible = collectEligible(poolList);
    let tries = 0;
    let cursor = Math.floor(Math.random() * Math.max(1, defs.length));

    while (eligible.length < target && tries < maxExtra) {
      let job = null;
      for (let k = 0; k < defs.length; k += 1) {
        const def = defs[(cursor + k) % defs.length];
        const pool = getPool(def);
        const skip = pickRandomSkip(pool, true);
        if (skip !== null) {
          job = { def, skip };
          cursor = (cursor + k + 1) % defs.length;
          break;
        }
      }
      if (!job) break;

      const result = await fetchPage(job.def, job.skip, {
        timeoutMs: state.type === "series" ? 15000 : 10000,
      });
      tries += 1;
      if (result.ok) {
        eligible = collectEligible(poolList);
      } else if (tries >= 2 && eligible.length === 0) {
        break;
      }
    }

    if (eligible.length === 0) {
      const anyAnswered = poolList.some((pool) => pool.pagesFetched.size > 0);
      if (!anyAnswered) throw new Error("network");
    }

    return { eligible, poolList };
  }

  /* ------------------------------------------------------------------------
     Interface : filtres
     ------------------------------------------------------------------------ */

  function syncSegmented() {
    for (const btn of els.typeGroup.querySelectorAll("[data-type]")) {
      const on = btn.dataset.type === state.type;
      btn.setAttribute("aria-checked", String(on));
      btn.tabIndex = on ? 0 : -1;
    }
    for (const btn of els.catalogGroup.querySelectorAll("[data-catalog]")) {
      const on = btn.dataset.catalog === state.catalog;
      btn.setAttribute("aria-checked", String(on));
      btn.tabIndex = on ? 0 : -1;
    }
    els.typeNote.textContent = TYPE_NOTE[state.type];
    els.catalogNote.textContent = CATALOG_NOTE[state.catalog];
  }

  function syncInputs() {
    els.minRating.value = String(state.minRating);
    els.minRatingOut.textContent = state.minRating <= 0 ? "Toutes" : `${formatRating(state.minRating)}+`;

    els.minYear.min = String(YEAR_FLOOR);
    els.minYear.max = String(YEAR_CEIL);
    els.minYear.value = String(state.minYear);
    els.minYearOut.textContent = state.minYear <= YEAR_FLOOR ? "Toutes" : `depuis ${state.minYear}`;

    els.maxRuntime.value = String(state.maxRuntime);
    els.skipSeen.checked = state.skipSeen;
  }

  function updateGenreHint() {
    if (state.catalog === "year") {
      els.genreHint.textContent = state.year ? `Année ${state.year}` : "Toutes les années";
      return;
    }
    const n = state.genres.size;
    if (!n) {
      els.genreHint.textContent = "Aucun sélectionné : tous les genres";
      return;
    }
    const names = [...state.genres].map(genreLabel);
    const shown = names.slice(0, 4).join(", ");
    els.genreHint.textContent = `${n} genre${n > 1 ? "s" : ""} : ${shown}${names.length > 4 ? "…" : ""}`;
  }

  function renderGenreControls() {
    const isYear = state.catalog === "year";
    const options = catalogOptions();

    els.genreLabel.textContent = isYear ? "Année" : "Genres";

    if (isYear) {
      els.genreChips.hidden = true;
      els.genreChips.replaceChildren();
      els.yearWrap.hidden = false;

      if (state.year && !options.includes(String(state.year))) state.year = null;

      els.yearSelect.replaceChildren();
      const all = document.createElement("option");
      all.value = "";
      all.textContent = "Toutes les années";
      els.yearSelect.appendChild(all);
      for (const y of options) {
        const opt = document.createElement("option");
        opt.value = y;
        opt.textContent = y;
        els.yearSelect.appendChild(opt);
      }
      els.yearSelect.value = state.year || "";
    } else {
      els.yearWrap.hidden = true;
      els.yearSelect.replaceChildren();
      els.genreChips.hidden = false;

      for (const g of [...state.genres]) {
        if (!options.includes(g)) state.genres.delete(g);
      }

      const frag = document.createDocumentFragment();
      for (const g of options) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "chip";
        btn.dataset.genre = g;
        btn.textContent = genreLabel(g);
        btn.setAttribute("aria-pressed", state.genres.has(g) ? "true" : "false");
        frag.appendChild(btn);
      }
      els.genreChips.replaceChildren(frag);
    }

    updateGenreHint();
  }

  function setType(type) {
    if (type === state.type) return;
    state.type = type;
    state.genres.clear();
    state.year = null;
    syncSegmented();
    renderGenreControls();
    saveSettings();
    updatePoolInfo();
    loadCatalogOptions();
  }

  function setCatalog(catalog) {
    if (catalog === state.catalog) return;
    state.catalog = catalog;
    if (catalog !== "year") state.year = null;
    syncSegmented();
    renderGenreControls();
    saveSettings();
    updatePoolInfo();
    loadCatalogOptions();
  }

  function resetFilters(keepSkippingSeen) {
    state.genres.clear();
    state.year = null;
    state.minRating = 0;
    state.minYear = YEAR_FLOOR;
    state.maxRuntime = 0;
    state.skipSeen = Boolean(keepSkippingSeen);
    syncInputs();
    renderGenreControls();
    saveSettings();
    updatePoolInfo();
  }

  function updatePoolInfo(poolList) {
    const list = poolList || getActivePools();
    const explored = countExplored(list);
    els.poolInfo.replaceChildren();
    if (!explored) return;

    const eligible = collectEligible(list).length;
    const frag = document.createDocumentFragment();
    frag.append(
      "Réserve : ",
      strongText(`${explored} titre${explored > 1 ? "s" : ""} exploré${explored > 1 ? "s" : ""}`),
      " · ",
      strongText(`${eligible} compatible${eligible > 1 ? "s" : ""}`),
      " avec vos filtres"
    );
    els.poolInfo.appendChild(frag);
  }

  /* ------------------------------------------------------------------------
     Interface : la séance (ouverture)
     ------------------------------------------------------------------------ */

  function renderMeta(items) {
    const frag = document.createDocumentFragment();
    for (const t of items) {
      const li = document.createElement("li");
      li.textContent = t;
      frag.appendChild(li);
    }
    els.openingMeta.replaceChildren(frag);
  }

  function renderIdle() {
    currentItem = null;
    state.currentId = null;
    els.opening.dataset.state = "idle";
    els.openingTitle.textContent = "Qu'est-ce qu'on regarde ce soir ?";
    renderMeta(["Cinemeta", "Films & séries", "Sans compte"]);

    els.openingBackdrop.hidden = true;
    els.openingBackdrop.removeAttribute("src");
    els.openingPlaceholder.hidden = false;
    els.openingType.hidden = true;
    els.openingPosterWrap.hidden = true;
    els.openingPoster.removeAttribute("src");
    els.openingLoader.hidden = true;

    els.tileRatingMain.textContent = "Gratuit";
    els.tileRatingSub.textContent = "Sans compte, sans pub";
    els.tileInfoMain.textContent = "Cinemeta";
    els.tileInfoSub.textContent = "Catalogue public, films et séries";
    els.tileCtaMain.textContent = "Prêt à tirer ?";
    els.tileCtaSub.textContent = "La roulette choisit pour vous";
    els.rerollLabel.textContent = "Lancer la roulette";

    els.openingDetails.hidden = true;
    els.statusBox.hidden = true;

    els.criteresPoster.hidden = true;
    els.criteresPoster.removeAttribute("src");
    els.criteresPh.hidden = false;

    document.title = "CinéRoulette — Quel film regarder ce soir ? Tirage au sort gratuit";
  }

  function renderLoading(hadResult) {
    if (hadResult) return;
    els.opening.dataset.state = "loading";
    els.openingLoaderText.textContent =
      state.type === "series"
        ? "Exploration du catalogue de séries Cinemeta…"
        : "Exploration du catalogue de films Cinemeta…";
    els.openingLoader.hidden = false;
    els.openingPlaceholder.hidden = false;
    els.openingBackdrop.hidden = true;
    els.openingPosterWrap.hidden = true;
    els.openingType.hidden = true;
    els.openingDetails.hidden = true;
    els.statusBox.hidden = true;
    els.openingTitle.textContent = "Recherche dans le catalogue…";
    renderMeta(["Cinemeta", "Un instant"]);
    els.tileRatingMain.textContent = "…";
    els.tileRatingSub.textContent = "Note IMDb";
    els.tileInfoMain.textContent = "…";
    els.tileInfoSub.textContent = "Le tirage arrive";
  }

  function renderStatus(kind, text) {
    currentItem = null;
    state.currentId = null;
    els.opening.dataset.state = kind;
    els.openingTitle.textContent = kind === "error" ? "Connexion impossible" : "Aucun titre ne correspond";
    renderMeta(kind === "error" ? ["Cinemeta", "Hors ligne"] : ["Filtres", "Trop stricts"]);

    els.openingLoader.hidden = true;
    els.openingBackdrop.hidden = true;
    els.openingBackdrop.removeAttribute("src");
    els.openingPlaceholder.hidden = false;
    els.openingType.hidden = true;
    els.openingPosterWrap.hidden = true;
    els.openingDetails.hidden = true;

    els.statusBox.hidden = false;
    els.statusText.textContent = text;
    els.retryBtn.hidden = kind !== "error";
    els.relaxFiltersBtn.hidden = kind !== "empty";

    els.tileRatingMain.textContent = "—";
    els.tileRatingSub.textContent = "Note IMDb";
    els.tileInfoMain.textContent = "—";
    els.tileInfoSub.textContent = "Aucun titre";
    els.tileCtaMain.textContent = kind === "error" ? "Réessayer ?" : "Élargir les filtres ?";
    els.tileCtaSub.textContent = kind === "error" ? "Le catalogue est peut-être momentanément indisponible" : "Retirez un critère ou deux";
    els.rerollLabel.textContent = "Relancer";
  }

  function renderResult(item) {
    currentItem = item;
    state.currentId = item.id;
    const isSeries = item.type === "series";

    els.opening.dataset.state = "result";
    els.openingLoader.hidden = true;
    els.statusBox.hidden = true;

    els.openingTitle.textContent = item.name;
    document.title = `${item.name} · CinéRoulette`;

    /* Pills de résumé : le type en premier (pastille blanche) */
    const meta = [isSeries ? "Série" : "Film"];
    if (item.year) meta.push(item.year);
    if (item.runtimeMin != null) {
      meta.push(isSeries ? `${formatRuntime(item.runtimeMin)} / ép.` : formatRuntime(item.runtimeMin));
    }
    if (item.rating != null) meta.push(`IMDb ${formatRating(item.rating)}`);
    if (isSeries && item.status) meta.push(STATUS_FR[item.status] || item.status);
    for (const g of (item.genres || []).slice(0, 3)) meta.push(genreLabel(g));
    renderMeta(meta);

    /* Fenêtre : fond large en noir et blanc, affiche en couleur */
    const backdrop = item.background || item.posterLarge || item.poster;
    if (backdrop) {
      els.openingBackdrop.src = backdrop;
      els.openingBackdrop.hidden = false;
      els.openingPlaceholder.hidden = true;
    } else {
      els.openingBackdrop.hidden = true;
      els.openingBackdrop.removeAttribute("src");
      els.openingPlaceholder.hidden = false;
    }

    const poster = item.posterLarge || item.poster;
    if (poster) {
      els.openingPoster.src = poster;
      els.openingPoster.alt = `Affiche de ${item.name}`;
      els.openingPosterWrap.hidden = false;
    } else {
      els.openingPoster.removeAttribute("src");
      els.openingPoster.alt = "";
      els.openingPosterWrap.hidden = true;
    }

    els.openingType.hidden = false;
    els.openingType.textContent = isSeries ? "Série" : "Film";

    /* Tuiles */
    els.tileRatingMain.textContent = item.rating != null ? formatRating(item.rating) : "—";
    els.tileRatingSub.textContent = item.rating != null ? "Note IMDb" : "Pas de note IMDb";

    const infoBits = [];
    if (item.year) infoBits.push(item.year);
    if (item.runtimeMin != null) {
      infoBits.push(isSeries ? `${formatRuntime(item.runtimeMin)} / ép.` : formatRuntime(item.runtimeMin));
    }
    els.tileInfoMain.textContent = infoBits.join(" · ") || "—";
    els.tileInfoSub.textContent = (item.genres || []).slice(0, 3).map(genreLabel).join(" · ") || "Genre non précisé";

    els.tileCtaMain.textContent = isSeries ? "Une autre série ?" : "Un autre film ?";
    els.tileCtaSub.textContent = "La roulette retente sa chance";
    els.rerollLabel.textContent = isSeries ? "Une autre série" : "Un autre film";

    /* Fiche */
    els.openingDetails.hidden = false;
    els.resultDesc.textContent = item.description
      ? item.description
      : "Pas de synopsis disponible pour ce titre.";
    els.resultDesc.style.color = item.description ? "" : "var(--color-6)";

    els.resultCredits.replaceChildren();
    const rows = [];
    if (item.director && item.director.length) {
      rows.push([isSeries ? "Création" : "Réalisation", item.director.join(", ")]);
    }
    if (item.cast && item.cast.length) {
      rows.push(["Casting", item.cast.slice(0, 4).join(", ")]);
    }
    for (const [term, value] of rows) {
      const dt = document.createElement("dt");
      dt.textContent = term;
      const dd = document.createElement("dd");
      dd.textContent = value;
      els.resultCredits.append(dt, dd);
    }
    els.resultCredits.hidden = rows.length === 0;

    els.trailerBtn.hidden = !item.trailer;
    els.imdbLink.href = `https://www.imdb.com/title/${encodeURIComponent(item.id)}/`;
    updateResultButtons();

    /* Affiche de la section critères */
    if (poster) {
      els.criteresPoster.src = poster;
      els.criteresPoster.hidden = false;
      els.criteresPh.hidden = true;
    } else {
      els.criteresPoster.hidden = true;
      els.criteresPoster.removeAttribute("src");
      els.criteresPh.hidden = false;
    }
  }

  function updateResultButtons() {
    if (!currentItem) return;
    const inList = watchlist.some((it) => it.id === currentItem.id);
    els.watchlistBtn.setAttribute("aria-pressed", String(inList));
    els.watchlistBtnLabel.textContent = inList ? "Dans ma liste" : "À voir";

    const isSeen = seenSet.has(currentItem.id);
    els.seenBtn.setAttribute("aria-pressed", String(isSeen));
    els.seenBtnLabel.textContent = isSeen ? "Vu" : "Déjà vu";
  }

  function updateBadges() {
    els.watchlistBadge.textContent = String(watchlist.length);
    els.watchlistBadge.hidden = watchlist.length === 0;
    els.seenBadge.textContent = String(seen.length);
    els.seenBadge.hidden = seen.length === 0;
    els.tabWatchlistCount.textContent = String(watchlist.length);
    els.tabSeenCount.textContent = String(seen.length);
    els.tiragesListCount.textContent = String(watchlist.length);
    els.tiragesSeenCount.textContent = String(seen.length);
  }

  function setDrawingUI(on) {
    for (const btn of els.drawButtons) btn.disabled = on;
  }

  function revealOpening() {
    try {
      els.opening.scrollIntoView({
        behavior: prefersReducedMotion() ? "auto" : "smooth",
        block: "start",
      });
    } catch (err) {
      /* pas de scrollIntoView : rien à faire */
    }
  }

  function showToast(message, iconName) {
    const toast = document.createElement("div");
    toast.className = "toast";
    toast.appendChild(svgIcon(iconName || "circle-check", "m-icon"));
    const span = document.createElement("span");
    span.textContent = message;
    toast.appendChild(span);
    els.toastRegion.appendChild(toast);

    while (els.toastRegion.children.length > 3) {
      els.toastRegion.firstElementChild.remove();
    }

    setTimeout(() => {
      toast.classList.add("is-leaving");
      setTimeout(() => toast.remove(), 260);
    }, 3200);
  }

  /* ------------------------------------------------------------------------
     Roulette plein écran
     ------------------------------------------------------------------------ */

  function runRoulette(pool, winner) {
    return new Promise((resolve) => {
      if (prefersReducedMotion() || pool.length < 2) {
        resolve();
        return;
      }

      const overlay = els.reelOverlay;
      const windowEl = els.reelWindow;
      const img = els.reelImg;
      const caption = els.reelCaption;

      overlay.hidden = false;
      windowEl.classList.add("is-rolling");
      caption.textContent = "La roulette tourne…";
      syncBodyLock();

      const preview = new Image();
      preview.src = winner.posterLarge || winner.poster || "";

      let elapsed = 0;
      let lastSrc = "";

      function pickPoster() {
        for (let i = 0; i < 6; i += 1) {
          const candidate = pool[Math.floor(Math.random() * pool.length)];
          const src = candidate.poster || "";
          if (src && src !== lastSrc) return src;
        }
        return (pool[Math.floor(Math.random() * pool.length)] || {}).poster || "";
      }

      function finish() {
        const finalSrc = winner.posterLarge || winner.poster || "";
        if (finalSrc) img.src = finalSrc;
        windowEl.classList.remove("is-rolling");
        caption.textContent = "C'est trouvé !";
        setTimeout(() => {
          overlay.hidden = true;
          syncBodyLock();
          resolve();
        }, 260);
      }

      function step() {
        if (elapsed >= ROULETTE_MS) {
          finish();
          return;
        }
        const src = pickPoster();
        if (src) {
          lastSrc = src;
          img.src = src;
        }
        const t = Math.min(1, elapsed / ROULETTE_MS);
        const delay = 48 + Math.pow(t, 3.2) * 280;
        elapsed += delay;
        setTimeout(step, delay);
      }

      step();
    });
  }

  /* ------------------------------------------------------------------------
     Tirage
     ------------------------------------------------------------------------ */

  async function handleDraw() {
    if (state.drawing) return;
    const myToken = (drawingToken += 1);

    state.drawing = true;
    setDrawingUI(true);

    const hadResult = els.opening.dataset.state === "result";
    renderLoading(hadResult);

    let candidates;
    try {
      candidates = await collectCandidates();
    } catch (err) {
      if (myToken !== drawingToken) return;
      state.drawing = false;
      setDrawingUI(false);
      if (hadResult) {
        showToast("Catalogue Cinemeta injoignable. Vérifiez votre connexion, puis réessayez.", "circle-alert");
      } else {
        renderStatus(
          "error",
          "Impossible de joindre le catalogue Cinemeta. Vérifiez votre connexion Internet, puis réessayez."
        );
      }
      return;
    }

    if (myToken !== drawingToken) return;

    const pool = candidates.eligible;
    updatePoolInfo(candidates.poolList);

    if (!pool.length) {
      state.drawing = false;
      setDrawingUI(false);
      renderStatus(
        "empty",
        "Vos filtres sont un peu trop stricts pour la réserve explorée. Retirez-en un ou deux, ou élargissez la sélection."
      );
      return;
    }

    let drawPool = pool;
    if (state.currentId && pool.length > 1) {
      const withoutCurrent = pool.filter((it) => it.id !== state.currentId);
      if (withoutCurrent.length) drawPool = withoutCurrent;
    }
    const winner = drawPool[Math.floor(Math.random() * drawPool.length)];

    try {
      await runRoulette(pool, winner);
    } catch (err) {
      /* l'animation ne doit jamais empêcher l'affichage du résultat */
    }

    if (myToken !== drawingToken) return;

    state.drawing = false;
    setDrawingUI(false);

    pushHistory(winner);
    renderResult(winner);
    revealOpening();
  }

  /* ------------------------------------------------------------------------
     Liste « À voir », « Déjà vus » et historique
     ------------------------------------------------------------------------ */

  function toggleWatchlist() {
    if (!currentItem) return;
    const id = currentItem.id;
    const index = watchlist.findIndex((it) => it.id === id);
    if (index >= 0) {
      watchlist.splice(index, 1);
      persistWatchlist();
      showToast(`« ${currentItem.name} » retiré de votre liste.`, "trash-2");
    } else {
      watchlist.unshift({ ...currentItem });
      persistWatchlist();
      showToast(`« ${currentItem.name} » ajouté à votre liste.`, "bookmark-check");
    }
    updateBadges();
    updateResultButtons();
    if (openModalEl === els.listModal) renderListBody();
  }

  function toggleSeen() {
    if (!currentItem) return;
    const id = currentItem.id;
    const index = seen.findIndex((it) => it.id === id);
    if (index >= 0) {
      seen.splice(index, 1);
      showToast(`« ${currentItem.name} » retiré des déjà vus.`, "rotate-ccw");
    } else {
      seen.unshift({ ...currentItem });
      showToast(`« ${currentItem.name} » marqué comme vu.`, "eye");
    }
    persistSeen();
    updateBadges();
    updateResultButtons();
    updatePoolInfo();
    if (openModalEl === els.listModal) renderListBody();
  }

  function pushHistory(item) {
    history = [{ ...item }, ...history.filter((it) => it.id !== item.id)].slice(0, HISTORY_MAX);
    persistHistory();
    renderHistory();
  }

  function renderHistory() {
    if (!history.length) {
      els.tirages.hidden = true;
      els.historyStrip.replaceChildren();
      return;
    }
    els.tirages.hidden = false;
    const frag = document.createDocumentFragment();
    for (const item of history) {
      const li = document.createElement("li");
      li.className = "m-surface tirages__note";

      const img = document.createElement("img");
      img.src = item.background || item.poster || "";
      img.alt = "";
      img.loading = "lazy";
      img.addEventListener("error", () => img.remove());

      const title = document.createElement("h3");
      title.className = "m-text-4";
      title.textContent = item.name;

      const metaBits = [];
      if (item.year) metaBits.push(item.year);
      metaBits.push(item.type === "series" ? "Série" : "Film");
      if (item.rating != null) metaBits.push(`IMDb ${formatRating(item.rating)}`);
      const meta = document.createElement("p");
      meta.className = "m-text-5";
      meta.textContent = metaBits.join(" · ");

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "tirages__by";
      btn.dataset.historyId = item.id;
      btn.setAttribute("aria-label", `Revoir ${item.name}`);
      btn.append(svgIcon("monitor-play", "m-icon m-icon--sm"), document.createTextNode("Revoir"));

      li.append(img, title, meta, btn);
      frag.appendChild(li);
    }
    els.historyStrip.replaceChildren(frag);
  }

  /* ------------------------------------------------------------------------
     Modales et menu mobile
     ------------------------------------------------------------------------ */

  function syncBodyLock() {
    const locked = Boolean(openModalEl) || !els.navMenu.hidden || !els.reelOverlay.hidden;
    document.body.classList.toggle("modal-open", locked);
  }

  /* La barre se range quand on descend (elle recouvrait le contenu) et revient dès qu'on remonte. */
  function handleNavScroll() {
    const y = Math.max(0, window.scrollY || 0);
    const nav = els.siteNav;
    const down = y > lastScrollY + 4;
    const up = y < lastScrollY - 4;
    if (y <= 120) {
      nav.classList.remove("is-hidden", "is-compact");
    } else if (down) {
      nav.classList.add("is-hidden", "is-compact");
    } else if (up) {
      nav.classList.remove("is-hidden");
      nav.classList.add("is-compact");
    }
    lastScrollY = y;
  }

  function revealNav() {
    els.siteNav.classList.remove("is-hidden");
  }

  function getFocusable(root) {
    return [...root.querySelectorAll(
      'button:not([disabled]), [href], iframe, input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )].filter((el) => el.getClientRects().length > 0);
  }

  function openModal(modal) {
    if (openModalEl === modal) return;
    if (openModalEl) closeModal(openModalEl);
    lastFocusedBeforeModal = document.activeElement;
    openModalEl = modal;
    modal.hidden = false;
    syncBodyLock();

    const target =
      modal === els.listModal
        ? modal.querySelector('[role="tab"][aria-selected="true"]')
        : modal.querySelector("[data-close]");
    requestAnimationFrame(() => {
      if (target && typeof target.focus === "function") target.focus();
    });
  }

  function closeModal(modal) {
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    if (modal === els.trailerModal) {
      els.trailerFrame.removeAttribute("src");
    }
    if (openModalEl === modal) {
      openModalEl = null;
      syncBodyLock();
      if (lastFocusedBeforeModal && lastFocusedBeforeModal.isConnected) {
        const target = lastFocusedBeforeModal;
        lastFocusedBeforeModal = null;
        if (typeof target.focus === "function") target.focus();
      }
    }
  }

  function openNavMenu() {
    if (!els.navMenu.hidden) return;
    revealNav();
    els.navMenu.hidden = false;
    els.navMenuBtn.setAttribute("aria-expanded", "true");
    syncBodyLock();
    const first = els.navMenu.querySelector("a, button");
    if (first) first.focus();
  }

  function closeNavMenu(restoreFocus) {
    if (els.navMenu.hidden) return;
    els.navMenu.hidden = true;
    els.navMenuBtn.setAttribute("aria-expanded", "false");
    syncBodyLock();
    if (restoreFocus) els.navMenuBtn.focus();
  }

  function openTrailer() {
    if (!currentItem || !currentItem.trailer) return;
    els.trailerTitle.textContent = `Bande-annonce · ${currentItem.name}`;
    els.trailerFrame.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(
      currentItem.trailer
    )}?autoplay=1&rel=0&modestbranding=1`;
    openModal(els.trailerModal);
  }

  function openList(which) {
    closeNavMenu(false);
    revealNav();
    activeTab = which === "seen" ? "seen" : "watchlist";
    renderListBody();
    openModal(els.listModal);
  }

  function renderListBody() {
    updateBadges();
    els.tabWatchlist.setAttribute("aria-selected", String(activeTab === "watchlist"));
    els.tabSeen.setAttribute("aria-selected", String(activeTab === "seen"));

    const list = activeTab === "watchlist" ? watchlist : seen;
    els.listBody.replaceChildren();

    if (!list.length) {
      const empty = document.createElement("div");
      empty.className = "list-empty";
      empty.appendChild(svgIcon(activeTab === "watchlist" ? "bookmark" : "eye", "m-icon"));
      const p = document.createElement("p");
      p.textContent =
        activeTab === "watchlist"
          ? "Votre liste est vide. Lancez la roulette, puis touchez « À voir » sur un titre qui vous tente."
          : "Aucun titre marqué comme vu pour l'instant. Touchez « Déjà vu » sur un résultat pour le retrouver ici.";
      empty.appendChild(p);
      els.listBody.appendChild(empty);
      return;
    }

    const grid = document.createElement("div");
    grid.className = "list-grid";
    const frag = document.createDocumentFragment();

    for (const item of list) {
      const tile = document.createElement("article");
      tile.className = "m-surface list-tile";
      tile.dataset.id = item.id;

      const openBtn = document.createElement("button");
      openBtn.type = "button";
      openBtn.className = "tile-open";
      openBtn.dataset.action = "view";
      openBtn.setAttribute("aria-label", `Afficher ${item.name}`);
      if (item.poster) {
        const img = document.createElement("img");
        img.src = item.poster;
        img.alt = "";
        img.loading = "lazy";
        img.addEventListener("error", () => img.remove());
        openBtn.appendChild(img);
      }
      if (item.rating != null) {
        const rate = document.createElement("span");
        rate.className = "tile-rate";
        rate.appendChild(svgIcon("star", "m-icon m-icon--sm"));
        rate.appendChild(document.createTextNode(formatRating(item.rating)));
        openBtn.appendChild(rate);
      }

      const name = document.createElement("h3");
      name.className = "tile-name";
      name.textContent = item.name;

      const meta = document.createElement("p");
      meta.className = "tile-meta";
      const bits = [];
      if (item.year) bits.push(item.year);
      bits.push(item.type === "series" ? "Série" : "Film");
      meta.textContent = bits.join(" · ");

      const actions = document.createElement("div");
      actions.className = "tile-actions";

      const viewBtn = document.createElement("button");
      viewBtn.type = "button";
      viewBtn.dataset.action = "view";
      viewBtn.append(svgIcon("monitor-play", "m-icon m-icon--sm"), document.createTextNode("Voir"));

      const removeBtn = document.createElement("button");
      removeBtn.type = "button";
      removeBtn.className = "tile-remove";
      removeBtn.dataset.action = "remove";
      removeBtn.append(svgIcon("trash-2", "m-icon m-icon--sm"), document.createTextNode("Retirer"));

      actions.append(viewBtn, removeBtn);
      tile.append(openBtn, name, meta, actions);
      frag.appendChild(tile);
    }

    grid.appendChild(frag);
    els.listBody.appendChild(grid);
  }

  function removeFromList(which, id) {
    const list = which === "watchlist" ? watchlist : seen;
    const index = list.findIndex((it) => it.id === id);
    if (index < 0) return;
    const [removed] = list.splice(index, 1);
    if (which === "watchlist") persistWatchlist();
    else {
      persistSeen();
      updatePoolInfo();
    }
    updateBadges();
    updateResultButtons();
    renderListBody();
    showToast(
      `« ${removed.name} » retiré ${which === "watchlist" ? "de votre liste" : "des déjà vus"}.`,
      "trash-2"
    );
  }

  function showItemFromList(item) {
    closeModal(els.listModal);
    renderResult(item);
    revealOpening();
  }

  /* ------------------------------------------------------------------------
     Événements
     ------------------------------------------------------------------------ */

  function wireRadioGroup(group, attr, apply) {
    group.addEventListener("click", (e) => {
      const btn = e.target.closest(`[data-${attr}]`);
      if (!btn || !group.contains(btn)) return;
      apply(btn.dataset[attr]);
    });
    group.addEventListener("keydown", (e) => {
      if (!["ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp"].includes(e.key)) return;
      const btns = [...group.querySelectorAll(`[data-${attr}]`)];
      const current = btns.indexOf(document.activeElement);
      if (current < 0) return;
      e.preventDefault();
      const dir = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : -1;
      const next = btns[(current + dir + btns.length) % btns.length];
      next.focus();
      next.click();
    });
  }

  function bindEvents() {
    /* Tirage : tous les boutons data-draw */
    els.drawButtons = [...document.querySelectorAll("[data-draw]")];
    for (const btn of els.drawButtons) {
      btn.addEventListener("click", () => {
        closeNavMenu(false);
        revealNav();
        handleDraw();
      });
    }

    els.relaxFiltersBtn.addEventListener("click", () => {
      resetFilters(false);
      handleDraw();
    });

    /* Filtres */
    wireRadioGroup(els.typeGroup, "type", setType);
    wireRadioGroup(els.catalogGroup, "catalog", setCatalog);

    els.genreChips.addEventListener("click", (e) => {
      const btn = e.target.closest(".chip[data-genre]");
      if (!btn) return;
      const g = btn.dataset.genre;
      if (state.genres.has(g)) state.genres.delete(g);
      else state.genres.add(g);
      btn.setAttribute("aria-pressed", state.genres.has(g) ? "true" : "false");
      saveSettings();
      updateGenreHint();
      updatePoolInfo();
    });

    els.yearSelect.addEventListener("change", () => {
      state.year = els.yearSelect.value || null;
      saveSettings();
      updateGenreHint();
      updatePoolInfo();
    });

    els.minRating.addEventListener("input", () => {
      state.minRating = Number(els.minRating.value) || 0;
      els.minRatingOut.textContent =
        state.minRating <= 0 ? "Toutes" : `${formatRating(state.minRating)}+`;
      saveSettings();
      updatePoolInfo();
    });

    els.minYear.addEventListener("input", () => {
      state.minYear = Number(els.minYear.value) || YEAR_FLOOR;
      els.minYearOut.textContent =
        state.minYear <= YEAR_FLOOR ? "Toutes" : `depuis ${state.minYear}`;
      saveSettings();
      updatePoolInfo();
    });

    els.maxRuntime.addEventListener("change", () => {
      const value = Number(els.maxRuntime.value);
      state.maxRuntime = RUNTIME_OPTIONS.includes(value) ? value : 0;
      saveSettings();
      updatePoolInfo();
    });

    els.skipSeen.addEventListener("change", () => {
      state.skipSeen = els.skipSeen.checked;
      saveSettings();
      updatePoolInfo();
    });

    els.resetFilters.addEventListener("click", () => {
      resetFilters(true);
      showToast("Filtres réinitialisés.", "rotate-ccw");
    });

    /* Résultat */
    els.trailerBtn.addEventListener("click", openTrailer);
    els.watchlistBtn.addEventListener("click", toggleWatchlist);
    els.seenBtn.addEventListener("click", toggleSeen);

    /* Historique */
    els.historyStrip.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-history-id]");
      if (!btn) return;
      const item = history.find((it) => it.id === btn.dataset.historyId);
      if (item && !state.drawing) {
        renderResult(item);
        revealOpening();
      }
    });

    els.clearHistoryBtn.addEventListener("click", () => {
      history = [];
      persistHistory();
      renderHistory();
      showToast("Historique des tirages effacé.", "trash-2");
    });

    /* Listes : tous les déclencheurs data-open-list */
    for (const btn of document.querySelectorAll("[data-open-list]")) {
      btn.addEventListener("click", () => openList(btn.dataset.openList));
    }

    els.tabWatchlist.addEventListener("click", () => {
      activeTab = "watchlist";
      renderListBody();
    });
    els.tabSeen.addEventListener("click", () => {
      activeTab = "seen";
      renderListBody();
    });

    els.listBody.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-action]");
      if (!btn) return;
      const tile = btn.closest("[data-id]");
      if (!tile) return;
      const id = tile.dataset.id;
      const action = btn.dataset.action;
      if (action === "view") {
        const list = activeTab === "watchlist" ? watchlist : seen;
        const item = list.find((it) => it.id === id);
        if (item) showItemFromList(item);
      } else if (action === "remove") {
        removeFromList(activeTab, id);
      }
    });

    /* Fermeture des modales */
    for (const modal of [els.trailerModal, els.listModal]) {
      modal.addEventListener("click", (e) => {
        if (e.target.closest("[data-close]")) closeModal(modal);
      });
    }

    /* Menu mobile */
    els.navMenuBtn.addEventListener("click", openNavMenu);
    els.navMenuClose.addEventListener("click", () => closeNavMenu(true));
    for (const link of els.navMenu.querySelectorAll("[data-nav-link]")) {
      link.addEventListener("click", () => closeNavMenu(false));
    }

    /* Barre de navigation qui s'effface au défilement vers le bas */
    window.addEventListener("scroll", handleNavScroll, { passive: true });
    els.siteNav = document.getElementById("site-nav");
    els.siteNav.addEventListener("focusin", revealNav);
    for (const link of els.siteNav.querySelectorAll('a[href^="#"], button[data-draw]')) {
      link.addEventListener("click", () => {
        if (link.matches('a[href^="#"]')) {
          revealNav();
          els.siteNav.classList.remove("is-compact");
        }
      });
    }

    /* Pied de page */
    els.backToTop.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" });
    });

    /* Clavier global */
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if (openModalEl) {
          e.preventDefault();
          closeModal(openModalEl);
          return;
        }
        if (!els.navMenu.hidden) {
          e.preventDefault();
          closeNavMenu(true);
          return;
        }
      }

      if (openModalEl) {
        if (e.key === "Tab") {
          const focusable = getFocusable(openModalEl);
          if (!focusable.length) return;
          const first = focusable[0];
          const last = focusable[focusable.length - 1];
          if (
            e.shiftKey &&
            (document.activeElement === first || !openModalEl.contains(document.activeElement))
          ) {
            e.preventDefault();
            last.focus();
          } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first.focus();
          }
        }
        return;
      }

      if (!els.navMenu.hidden) return;

      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key.toLowerCase() !== "r") return;
      const target = e.target;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "SELECT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }
      e.preventDefault();
      handleDraw();
    });
  }

  /* ------------------------------------------------------------------------
     Initialisation
     ------------------------------------------------------------------------ */

  function cacheElements() {
    const ids = [
      "site-nav", "opening", "openingTitle", "openingMeta", "openingScreen", "openingBackdrop",
      "openingPlaceholder", "openingType", "openingPosterWrap", "openingPoster", "openingLoader",
      "openingLoaderText", "tileRatingMain", "tileRatingSub", "tileInfoMain", "tileInfoSub",
      "tileCtaMain", "tileCtaSub", "rerollBtn", "rerollLabel", "openingDetails", "resultDesc",
      "resultCredits", "trailerBtn", "imdbLink", "watchlistBtn", "watchlistBtnLabel", "seenBtn",
      "seenBtnLabel", "statusBox", "statusText", "retryBtn", "relaxFiltersBtn", "criteres",
      "criteresPoster", "criteresPh", "typeGroup", "typeNote", "catalogGroup", "catalogNote",
      "genreLabel", "genreHint", "genreChips", "yearWrap", "yearSelect", "minRating",
      "minRatingOut", "minYear", "minYearOut", "maxRuntime", "skipSeen", "resetFilters",
      "poolInfo", "critDrawBtn", "tirages", "historyStrip", "tiragesListCount",
      "tiragesSeenCount", "clearHistoryBtn", "navDrawBtn", "navMenuBtn", "navMenu", "navMenuClose",
      "navDrawBtn2", "openListBtn", "openSeenBtn", "watchlistBadge", "seenBadge", "trailerModal",
      "trailerTitle", "trailerFrame", "listModal", "listBody", "tabWatchlist", "tabSeen",
      "tabWatchlistCount", "tabSeenCount", "reelOverlay", "reelWindow", "reelImg", "reelCaption",
      "toastRegion", "backToTop",
    ];
    for (const id of ids) els[id] = $(id);
    els.drawButtons = [];
  }

  function init() {
    cacheElements();
    loadSettings();
    loadLists();

    syncSegmented();
    syncInputs();
    renderGenreControls();
    updateBadges();
    renderHistory();
    renderIdle();
    bindEvents();

    loadCatalogOptions();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
