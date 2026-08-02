const REEL_TILE_W  = 108;   // must match --reel-tile-w in style.css
const REEL_GAP     = 12;    // must match --reel-gap in style.css
const REEL_PITCH   = REEL_TILE_W + REEL_GAP;
const REEL_FILLER_TILES   = 28;   // how many tiles scroll past before landing on the winner
const REEL_TRAILING_TILES = 6;    // extra tiles kept visible after the winner so it doesn't look like the strip ran out

const WTW_PRESETS = [
  "Netflix", "Hulu", "Disney+", "Max", "Prime Video",
  "Apple TV+", "Peacock", "Paramount+", "Plex", "Jellyfin", "Emby",
];

const TMDB_IMG_SMALL = "https://image.tmdb.org/t/p/w92";
const TMDB_IMG_MEDIUM = "https://image.tmdb.org/t/p/w185";

// Inline icons (stroke uses currentColor, so they pick up theme colors and
// the .icon-btn hover state instead of rendering as fixed-color emoji).
const ICON_EDIT =
  '<svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="8.8" width="15" height="8.2" rx="1.1"/><g transform="rotate(-9 2.7 8.6)"><rect x="2.5" y="3.3" width="15" height="4.2" rx="1"/><path d="M4.5 3.3L6.5 7.5"/><path d="M9 3.3L11 7.5"/><path d="M13.5 3.3L15.5 7.5"/></g></svg>';
const ICON_DELETE =
  '<svg viewBox="0 0 20 20" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><line x1="4.5" y1="4.5" x2="15.5" y2="15.5"/><line x1="15.5" y1="4.5" x2="4.5" y2="15.5"/></svg>';
const ICON_SAVE =
  '<svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 10.3l4 4 9-9"/></svg>';

// Type-indicator icons (movie / TV), sized in em so they scale with whatever
// text or placeholder box they're dropped into.
const ICON_MOVIE =
  '<svg viewBox="0 0 20 20" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-0.15em"><rect x="3.5" y="2.5" width="13" height="15" rx="1.3"/><line x1="3.5" y1="7.2" x2="16.5" y2="7.2"/><line x1="3.5" y1="12.8" x2="16.5" y2="12.8"/><rect x="8.7" y="4" width="2.6" height="1.6" rx="0.4"/><rect x="8.7" y="14.4" width="2.6" height="1.6" rx="0.4"/></svg>';
const ICON_TV =
  '<svg viewBox="0 0 20 20" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-0.15em"><rect x="6" y="3.5" width="11" height="8" rx="1.3"/><rect x="3" y="8" width="11" height="8" rx="1.3"/></svg>';

// TMDB's terms prohibit caching API data for more than 6 months — nudge a
// refresh well before that limit rather than right up against it.
const TMDB_STALE_DAYS = 150;

function posterUrl(posterPath, base) {
  return posterPath ? `${base}${posterPath}` : null;
}

function isTmdbDataStale(entry) {
  if (!entry.tmdbId) return false;
  if (!entry.tmdbFetchedAt) return true;
  const ageDays = (Date.now() - new Date(entry.tmdbFetchedAt)) / 86400000;
  return ageDays > TMDB_STALE_DAYS;
}

function debounce(fn, delay) {
  let timer = null;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

// ── DOM refs ──────────────────────────────────────────────────────────────────

const reelViewport        = document.getElementById("reel-viewport");
const reelTrack           = document.getElementById("reel-track");
const spinBtn             = document.getElementById("spin-btn");
const resultText          = document.getElementById("result-text");
const markWatchedBtn      = document.getElementById("mark-watched-btn");
const helpToggle          = document.getElementById("help-toggle");
const helpModal           = document.getElementById("help-modal");
const helpCloseBtn        = document.getElementById("help-close-btn");
const addToggleBtn        = document.getElementById("add-toggle-btn");
const addEntryPanel       = document.getElementById("add-entry-panel");
const addBtn              = document.getElementById("add-btn");
const addCancelBtn        = document.getElementById("add-cancel-btn");
const entryListEl         = document.getElementById("entry-list");
const entrySearchInput    = document.getElementById("entry-search-input");
const entrySearchCount    = document.getElementById("entry-search-count");
const historyListEl       = document.getElementById("history-list");
const addHistoryToggleBtn     = document.getElementById("add-history-toggle-btn");
const addHistoryModal         = document.getElementById("add-history-modal");
const addHistoryCloseBtn      = document.getElementById("add-history-close-btn");
const addHistoryCancelBtn     = document.getElementById("add-history-cancel-btn");
const addHistorySaveBtn       = document.getElementById("add-history-save-btn");
const addHistoryEntrySelect   = document.getElementById("add-history-entry-select");
const addHistoryDatetimeInput = document.getElementById("add-history-datetime-input");
const filterChipsEl       = document.getElementById("filter-chips");
const listSelectEl        = document.getElementById("list-select");
const manageListsBtn      = document.getElementById("manage-lists-btn");
const listsModal          = document.getElementById("lists-modal");
const listsCloseBtn       = document.getElementById("lists-close-btn");
const listsDoneBtn        = document.getElementById("lists-done-btn");
const listsManageListEl   = document.getElementById("lists-manage-list");
const newListNameInput    = document.getElementById("new-list-name-input");
const newListAddBtn       = document.getElementById("new-list-add-btn");
const addListsMount       = document.getElementById("add-lists-mount");
const settingsToggle      = document.getElementById("settings-toggle");
const settingsPanel       = document.getElementById("settings-panel");
const weightingEnabledEl  = document.getElementById("weighting-enabled");
const reductionPercentEl  = document.getElementById("reduction-percent");
const withinDaysEl        = document.getElementById("within-days");
const weightingOptionsEl  = document.getElementById("weighting-options");
const saveSettingsBtn     = document.getElementById("save-settings-btn");
const tmdbKeyStatus       = document.getElementById("tmdb-key-status");
const tmdbKeyInput        = document.getElementById("tmdb-key-input");
const tmdbKeySaveBtn      = document.getElementById("tmdb-key-save-btn");
const tmdbKeyRemoveBtn    = document.getElementById("tmdb-key-remove-btn");
const refreshAllBtn       = document.getElementById("refresh-all-btn");
const refreshAllStatus    = document.getElementById("refresh-all-status");

// Media servers (settings panel)
const plexStatus          = document.getElementById("plex-status");
const plexUrlInput        = document.getElementById("plex-url-input");
const plexTokenInput      = document.getElementById("plex-token-input");
const plexTestBtn         = document.getElementById("plex-test-btn");
const plexSaveBtn         = document.getElementById("plex-save-btn");
const plexRemoveBtn       = document.getElementById("plex-remove-btn");
const jellyfinStatus      = document.getElementById("jellyfin-status");
const jellyfinUrlInput    = document.getElementById("jellyfin-url-input");
const jellyfinKeyInput    = document.getElementById("jellyfin-key-input");
const jellyfinTestBtn     = document.getElementById("jellyfin-test-btn");
const jellyfinSaveBtn     = document.getElementById("jellyfin-save-btn");
const jellyfinRemoveBtn   = document.getElementById("jellyfin-remove-btn");
const importMediaBtn      = document.getElementById("import-media-btn");

// Import media modal
const importModal              = document.getElementById("import-modal");
const importCloseBtn           = document.getElementById("import-close-btn");
const importSourceStep         = document.getElementById("import-source-step");
const importSourcePlexBtn      = document.getElementById("import-source-plex-btn");
const importSourceJellyfinBtn  = document.getElementById("import-source-jellyfin-btn");
const importFetchBtn           = document.getElementById("import-fetch-btn");
const importLibraryListEl      = document.getElementById("import-library-list");
const importFetchStatus        = document.getElementById("import-fetch-status");
const importReviewStep         = document.getElementById("import-review-step");
const importListSelect         = document.getElementById("import-list-select");
const importNewListRow         = document.getElementById("import-new-list-row");
const importNewListInput       = document.getElementById("import-new-list-input");
const importNewListCreateBtn   = document.getElementById("import-new-list-create-btn");
const importSelectAllBtn       = document.getElementById("import-select-all-btn");
const importSelectNoneBtn      = document.getElementById("import-select-none-btn");
const importSummary            = document.getElementById("import-summary");
const importCandidateListEl    = document.getElementById("import-candidate-list");
const importCommitBtn          = document.getElementById("import-commit-btn");
const importCancelBtn          = document.getElementById("import-cancel-btn");

// Add-title panel
const addSearchSection    = document.getElementById("add-search-section");
const searchTypeMovieBtn  = document.getElementById("search-type-movie-btn");
const searchTypeTvBtn     = document.getElementById("search-type-tv-btn");
const addSearchInput      = document.getElementById("add-search-input");
const addSearchResults    = document.getElementById("add-search-results");
const addSearchStatus     = document.getElementById("add-search-status");
const addManualToggleBtn  = document.getElementById("add-manual-toggle-btn");
const addReviewSection    = document.getElementById("add-review-section");
const addPosterPreview    = document.getElementById("add-poster-preview");
const addTitleInput       = document.getElementById("add-title-input");
const addTypeMovieBtn     = document.getElementById("add-type-movie-btn");
const addTypeTvBtn        = document.getElementById("add-type-tv-btn");
const addCategoryInput    = document.getElementById("add-category-input");
const addGenresInput      = document.getElementById("add-genres-input");
const addYearInput        = document.getElementById("add-year-input");
const addRuntimeInput     = document.getElementById("add-runtime-input");
const addWeightInput      = document.getElementById("add-weight-input");
const addWtwMount         = document.getElementById("add-wtw-mount");

// ── State ─────────────────────────────────────────────────────────────────────

let entries          = [];
let history           = [];
let settings          = { weightingEnabled: false, reductionPercent: 50, withinDays: 7 };
let lists             = [];
let activeListId      = null;   // null = "All Titles"
let addListEditor     = null;   // { getList(), setList() } for the add-panel list-membership editor

let activeType        = null;   // null | "movie" | "tv"
let activeGenres      = new Set();
let activeProviders   = new Set();
let filtersExpanded   = false;  // whether the genre/streaming rows are shown below the type row

let spinning         = false;
let lastPickEntry    = null;

let searchType       = "movie";   // type currently being searched for in the add panel
let addSelectedTmdb  = null;      // the TMDB result object chosen (or null for manual entry)
let addWtwEditor     = null;      // { getList(), setList() } for the current add-panel wtw editor

let importSource     = "plex";    // "plex" | "jellyfin" -- which source the import modal is fetching from
let importCandidates = [];        // [{ ...candidate from /api/import/preview, selected: bool }]
let importLibraries  = [];        // [{ id, name, type }] -- collections/sections for the current source

// ── API helper ────────────────────────────────────────────────────────────────

async function api(path, opts = {}) {
  const { body, ...rest } = opts;
  const res = await fetch(path, {
    ...rest,
    headers: body ? { "Content-Type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `Request failed (${res.status})`);
  }
  return res.json();
}

// ── Init ──────────────────────────────────────────────────────────────────────

async function init() {
  [entries, history, settings, lists] = await Promise.all([
    api("/api/entries"),
    api("/api/history"),
    api("/api/settings"),
    api("/api/lists"),
  ]);

  try { activeListId = localStorage.getItem("watchWheelActiveListId") || null; } catch (e) { activeListId = null; }
  if (activeListId && !lists.some(l => l.id === activeListId)) {
    activeListId = null;
    try { localStorage.removeItem("watchWheelActiveListId"); } catch (e) {}
  }

  applySettingsToPanel();
  renderListSelect();
  render();
}

// ── Settings ──────────────────────────────────────────────────────────────────

function applySettingsToPanel() {
  weightingEnabledEl.checked = settings.weightingEnabled;
  reductionPercentEl.value   = settings.reductionPercent;
  withinDaysEl.value         = settings.withinDays;
  weightingOptionsEl.classList.toggle("hidden", !settings.weightingEnabled);
  updateTmdbKeyStatus();
  updateMediaServerStatus();
}

function updateTmdbKeyStatus() {
  tmdbKeyInput.value = "";
  const source = settings.tmdbApiKeySource;
  if (source === "settings") {
    tmdbKeyStatus.textContent = "✓ Key configured";
    tmdbKeyRemoveBtn.classList.remove("hidden");
  } else if (source === "env") {
    tmdbKeyStatus.textContent = "✓ Key configured via environment variable";
    tmdbKeyRemoveBtn.classList.add("hidden");
  } else {
    tmdbKeyStatus.textContent = "Not configured — search & auto-fill are disabled until a key is added";
    tmdbKeyRemoveBtn.classList.add("hidden");
  }
}

settingsToggle.addEventListener("click", () => settingsPanel.classList.toggle("hidden"));

// ── Theme picker ──────────────────────────────────────────────────────────────
// The saved theme is applied to <html data-theme> by an inline script in <head>
// (before paint); here we just sync the dropdown and persist changes.
const themeSelect = document.getElementById("theme-select");
if (themeSelect) {
  themeSelect.value = document.documentElement.dataset.theme || "carbon";
  themeSelect.addEventListener("change", () => {
    document.documentElement.dataset.theme = themeSelect.value;
    try { localStorage.setItem("watchWheelTheme", themeSelect.value); } catch (e) {}
  });
}

// ── Lists ─────────────────────────────────────────────────────────────────────

function renderListSelect() {
  listSelectEl.innerHTML = "";
  listSelectEl.append(new Option("All Titles", ""));
  for (const l of lists) listSelectEl.append(new Option(l.name, l.id));
  listSelectEl.value = activeListId || "";
}

listSelectEl.addEventListener("change", () => {
  activeListId = listSelectEl.value || null;
  try {
    if (activeListId) localStorage.setItem("watchWheelActiveListId", activeListId);
    else localStorage.removeItem("watchWheelActiveListId");
  } catch (e) {}
  render();
});

function openListsModal() {
  renderListsManageUI();
  listsModal.classList.remove("hidden");
  newListNameInput.focus();
}
function closeListsModal() { listsModal.classList.add("hidden"); }

manageListsBtn.addEventListener("click", openListsModal);
listsCloseBtn.addEventListener("click", closeListsModal);
listsDoneBtn.addEventListener("click", closeListsModal);
listsModal.addEventListener("click", e => { if (e.target === listsModal) closeListsModal(); });

function renderListsManageUI() {
  listsManageListEl.innerHTML = "";
  if (lists.length === 0) {
    listsManageListEl.innerHTML = '<li class="empty-msg">No lists yet. Add one below.</li>';
    return;
  }
  for (const l of lists) listsManageListEl.appendChild(makeListManageItem(l));
}

function makeListManageItem(l) {
  const li = document.createElement("li");
  li.className = "list-manage-item";

  const nameInput = document.createElement("input");
  nameInput.type      = "text";
  nameInput.value     = l.name;
  nameInput.maxLength = 40;
  nameInput.className = "edit-input";
  nameInput.addEventListener("keydown", e => { if (e.key === "Enter") nameInput.blur(); });
  nameInput.addEventListener("blur", () => {
    const newName = nameInput.value.trim();
    if (newName && newName !== l.name) renameList(l.id, newName);
    else nameInput.value = l.name;
  });

  const delBtn = document.createElement("button");
  delBtn.className   = "icon-btn del";
  delBtn.title       = "Delete list";
  delBtn.innerHTML   = ICON_DELETE;
  delBtn.addEventListener("click", () => deleteList(l.id));

  li.append(nameInput, delBtn);
  return li;
}

newListAddBtn.addEventListener("click", async () => {
  const name = newListNameInput.value.trim();
  if (!name) return;
  try {
    lists = await api("/api/lists", { method: "POST", body: { name } });
    newListNameInput.value = "";
    renderListSelect();
    renderListsManageUI();
  } catch (e) { alert(e.message); }
});
newListNameInput.addEventListener("keydown", e => { if (e.key === "Enter") newListAddBtn.click(); });

async function renameList(listId, newName) {
  try {
    const updated = await api(`/api/lists/${listId}`, { method: "PUT", body: { name: newName } });
    const idx = lists.findIndex(l => l.id === updated.id);
    if (idx !== -1) lists[idx] = updated;
    renderListSelect();
    renderListsManageUI();
    renderEntryList();
  } catch (e) { alert(e.message); }
}

async function deleteList(listId) {
  const l = lists.find(x => x.id === listId);
  if (!l) return;
  if (!confirm(`Delete the list "${l.name}"?\n\nTitles in it will not be deleted — only removed from this list.`)) return;
  try {
    const result = await api(`/api/lists/${listId}`, { method: "DELETE" });
    lists   = result.lists;
    entries = result.entries;
    if (activeListId === listId) {
      activeListId = null;
      try { localStorage.removeItem("watchWheelActiveListId"); } catch (e) {}
    }
    renderListSelect();
    renderListsManageUI();
    render();
  } catch (e) { alert(e.message); }
}

weightingEnabledEl.addEventListener("change", () => {
  weightingOptionsEl.classList.toggle("hidden", !weightingEnabledEl.checked);
});

saveSettingsBtn.addEventListener("click", async () => {
  try {
    settings = await api("/api/settings", {
      method: "PUT",
      body: {
        weightingEnabled: weightingEnabledEl.checked,
        reductionPercent: parseInt(reductionPercentEl.value, 10),
        withinDays:       parseInt(withinDaysEl.value, 10),
      },
    });
    settingsPanel.classList.add("hidden");
    renderReel();
  } catch (e) { alert(e.message); }
});

tmdbKeySaveBtn.addEventListener("click", async () => {
  const key = tmdbKeyInput.value.trim();
  if (!key) { alert("Paste a key first, or use Remove Key to clear a saved one."); return; }
  try {
    settings = await api("/api/settings", { method: "PUT", body: { tmdbApiKey: key } });
    updateTmdbKeyStatus();
  } catch (e) { alert(e.message); }
});
tmdbKeyInput.addEventListener("keydown", e => { if (e.key === "Enter") tmdbKeySaveBtn.click(); });

tmdbKeyRemoveBtn.addEventListener("click", async () => {
  if (!confirm("Remove the saved TMDB API key? Search and auto-fill will stop working unless a key is set another way (e.g. the TMDB_API_KEY environment variable).")) return;
  try {
    settings = await api("/api/settings", { method: "PUT", body: { tmdbApiKey: "" } });
    updateTmdbKeyStatus();
  } catch (e) { alert(e.message); }
});

// ── Refresh all TMDB data ─────────────────────────────────────────────────────

function updateRefreshAllStatus() {
  const withTmdb = entries.filter(e => e.tmdbId);
  if (withTmdb.length === 0) {
    refreshAllStatus.textContent = "No TMDB-linked titles yet.";
    return;
  }
  const stale = withTmdb.filter(isTmdbDataStale);
  refreshAllStatus.textContent = stale.length > 0
    ? `${stale.length} of ${withTmdb.length} TMDB-linked titles may be out of date.`
    : `${withTmdb.length} TMDB-linked title${withTmdb.length === 1 ? "" : "s"}, all up to date.`;
}

refreshAllBtn.addEventListener("click", async () => {
  const targets = entries.filter(e => e.tmdbId);
  if (targets.length === 0) {
    refreshAllStatus.textContent = "No TMDB-linked titles to refresh.";
    return;
  }
  refreshAllBtn.disabled = true;
  let done = 0, failed = 0;
  for (const entry of targets) {
    refreshAllStatus.textContent = `Refreshing ${done + failed + 1} of ${targets.length}…`;
    try {
      const updated = await refreshSingleEntryFromTmdb(entry);
      const idx = entries.findIndex(e => e.id === updated.id);
      if (idx !== -1) entries[idx] = updated;
      done++;
    } catch (e) {
      failed++;
    }
  }
  refreshAllStatus.textContent = failed > 0
    ? `Refreshed ${done} of ${targets.length} (${failed} failed).`
    : `Refreshed ${done} title${done === 1 ? "" : "s"}.`;
  refreshAllBtn.disabled = false;
  renderEntryList();
});

// ── Media servers (Plex / Jellyfin) ──────────────────────────────────────────

function updateMediaServerStatus() {
  plexUrlInput.value   = settings.plexUrl || "";
  plexTokenInput.value = "";
  plexStatus.textContent = settings.plexConfigured ? "✓ Connected" : "Not configured";
  plexRemoveBtn.classList.toggle("hidden", !settings.plexConfigured);

  jellyfinUrlInput.value = settings.jellyfinUrl || "";
  jellyfinKeyInput.value = "";
  jellyfinStatus.textContent = settings.jellyfinConfigured ? "✓ Connected" : "Not configured";
  jellyfinRemoveBtn.classList.toggle("hidden", !settings.jellyfinConfigured);

  importMediaBtn.classList.toggle("hidden", !(settings.plexConfigured || settings.jellyfinConfigured));
}

async function testMediaServer(source, url, token, testBtn, formatSuccess) {
  if (!url || !token) { alert("Enter both a URL and a token/key first."); return; }
  testBtn.disabled = true;
  const original = testBtn.textContent;
  testBtn.textContent = "Testing…";
  try {
    const result = await api("/api/media-servers/test", { method: "POST", body: { source, url, token } });
    alert(formatSuccess(result));
  } catch (e) {
    alert(`Test failed: ${e.message}`);
  } finally {
    testBtn.disabled = false;
    testBtn.textContent = original;
  }
}

plexTestBtn.addEventListener("click", () => testMediaServer(
  "plex", plexUrlInput.value.trim(), plexTokenInput.value.trim(), plexTestBtn,
  r => `Connected! Libraries found: ${(r.libraries || []).join(", ") || "(none)"}`
));

jellyfinTestBtn.addEventListener("click", () => testMediaServer(
  "jellyfin", jellyfinUrlInput.value.trim(), jellyfinKeyInput.value.trim(), jellyfinTestBtn,
  r => `Connected to ${r.serverName || "Jellyfin server"}!`
));

plexSaveBtn.addEventListener("click", async () => {
  const url = plexUrlInput.value.trim();
  if (!url) { alert("Enter a Plex server URL."); return; }
  const body = { plexUrl: url };
  const token = plexTokenInput.value.trim();
  if (token) body.plexToken = token;
  try {
    settings = await api("/api/settings", { method: "PUT", body });
    updateMediaServerStatus();
  } catch (e) { alert(e.message); }
});

plexRemoveBtn.addEventListener("click", async () => {
  if (!confirm("Remove the saved Plex connection?")) return;
  try {
    settings = await api("/api/settings", { method: "PUT", body: { plexUrl: "", plexToken: "" } });
    updateMediaServerStatus();
  } catch (e) { alert(e.message); }
});

jellyfinSaveBtn.addEventListener("click", async () => {
  const url = jellyfinUrlInput.value.trim();
  if (!url) { alert("Enter a Jellyfin server URL."); return; }
  const body = { jellyfinUrl: url };
  const token = jellyfinKeyInput.value.trim();
  if (token) body.jellyfinApiKey = token;
  try {
    settings = await api("/api/settings", { method: "PUT", body });
    updateMediaServerStatus();
  } catch (e) { alert(e.message); }
});

jellyfinRemoveBtn.addEventListener("click", async () => {
  if (!confirm("Remove the saved Jellyfin connection?")) return;
  try {
    settings = await api("/api/settings", { method: "PUT", body: { jellyfinUrl: "", jellyfinApiKey: "" } });
    updateMediaServerStatus();
  } catch (e) { alert(e.message); }
});

// ── Import media modal ───────────────────────────────────────────────────────

function setImportSource(source) {
  importSource = source;
  importSourcePlexBtn.classList.toggle("mode-btn-active", source === "plex");
  importSourceJellyfinBtn.classList.toggle("mode-btn-active", source === "jellyfin");
  loadImportLibraries(source);
}

importSourcePlexBtn.addEventListener("click", () => setImportSource("plex"));
importSourceJellyfinBtn.addEventListener("click", () => setImportSource("jellyfin"));

async function loadImportLibraries(source) {
  importLibraries = [];
  importFetchBtn.disabled = true;
  importLibraryListEl.innerHTML = '<li class="empty-msg">Loading collections…</li>';
  try {
    importLibraries = await api("/api/media-servers/libraries", { method: "POST", body: { source } });
    renderImportLibraryList();
    importFetchBtn.disabled = importLibraries.length === 0;
  } catch (e) {
    importLibraryListEl.innerHTML = `<li class="empty-msg">Could not load collections: ${e.message}</li>`;
  }
}

const LIBRARY_TYPE_LABELS = { movie: "Movies", tv: "TV", mixed: "Mixed" };

function renderImportLibraryList() {
  importLibraryListEl.innerHTML = "";
  if (importLibraries.length === 0) {
    importLibraryListEl.innerHTML = '<li class="empty-msg">No collections found.</li>';
    return;
  }
  for (const lib of importLibraries) {
    const li = document.createElement("li");
    li.className = "list-manage-item";

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = true;
    checkbox.dataset.libId = lib.id;

    const label = document.createElement("span");
    label.style.flex = "1";
    label.textContent = lib.name;

    const typeBadge = document.createElement("span");
    typeBadge.className = "cat-badge";
    typeBadge.textContent = LIBRARY_TYPE_LABELS[lib.type] || lib.type;

    li.append(checkbox, label, typeBadge);
    importLibraryListEl.appendChild(li);
  }
}

function getSelectedLibraryIds() {
  return [...importLibraryListEl.querySelectorAll('input[type="checkbox"]:checked')].map(cb => cb.dataset.libId);
}

function openImportModal() {
  importCandidates = [];
  importSourceStep.classList.remove("hidden");
  importReviewStep.classList.add("hidden");
  importCommitBtn.classList.add("hidden");
  importFetchStatus.classList.add("hidden");
  importSourcePlexBtn.disabled     = !settings.plexConfigured;
  importSourceJellyfinBtn.disabled = !settings.jellyfinConfigured;
  setImportSource(settings.plexConfigured ? "plex" : "jellyfin");
  importModal.classList.remove("hidden");
}
function closeImportModal() { importModal.classList.add("hidden"); }

importMediaBtn.addEventListener("click", openImportModal);
importCloseBtn.addEventListener("click", closeImportModal);
importCancelBtn.addEventListener("click", closeImportModal);
importModal.addEventListener("click", e => { if (e.target === importModal) closeImportModal(); });

importFetchBtn.addEventListener("click", async () => {
  const libraryIds = getSelectedLibraryIds();
  if (libraryIds.length === 0) { alert("Select at least one collection."); return; }
  importFetchBtn.disabled = true;
  importFetchStatus.textContent = "Fetching and matching titles… this can take a minute for large libraries.";
  importFetchStatus.classList.remove("hidden");
  try {
    const candidates = await api("/api/import/preview", {
      method: "POST",
      body: { source: importSource, libraries: libraryIds },
    });
    importCandidates = candidates.map(c => ({
      ...c,
      // Only pre-check high-confidence exact matches -- "best guess" search
      // fallbacks can be badly wrong (e.g. an untagged home video matching an
      // unrelated obscure TMDB title by name alone), so make the user
      // actively confirm those rather than accidentally importing garbage.
      selected: c.matchConfidence === "exact" && !c.alreadyExists,
    }));
    renderImportListSelect();
    renderImportCandidates();
    importSourceStep.classList.add("hidden");
    importReviewStep.classList.remove("hidden");
    importCommitBtn.classList.remove("hidden");
  } catch (e) {
    importFetchStatus.textContent = `Fetch failed: ${e.message}`;
    importFetchBtn.disabled = false;
  }
});

function syncImportNewListRow() {
  importNewListRow.classList.toggle("hidden", importListSelect.value !== "__new__");
}

function renderImportListSelect() {
  importListSelect.innerHTML = "";
  for (const l of lists) importListSelect.append(new Option(l.name, l.id));
  importListSelect.append(new Option("+ New List…", "__new__"));
  if (lists.length > 0) importListSelect.value = lists[0].id;
  // The select's value is already "__new__" by default when it's the only
  // option (no lists exist yet) -- that doesn't fire a "change" event, so
  // the reveal has to be synced explicitly here too, not just on change.
  syncImportNewListRow();
}

importListSelect.addEventListener("change", syncImportNewListRow);

importNewListCreateBtn.addEventListener("click", async () => {
  const name = importNewListInput.value.trim();
  if (!name) return;
  try {
    lists = await api("/api/lists", { method: "POST", body: { name } });
    renderListSelect();
    renderImportListSelect();
    const created = lists.find(l => l.name === name);
    if (created) importListSelect.value = created.id;
    importNewListRow.classList.add("hidden");
    importNewListInput.value = "";
  } catch (e) { alert(e.message); }
});
importNewListInput.addEventListener("keydown", e => { if (e.key === "Enter") importNewListCreateBtn.click(); });

function updateImportSummary() {
  const selectedCount = importCandidates.filter(c => c.selected).length;
  importSummary.textContent = `${selectedCount} of ${importCandidates.length} selected`;
}

function renderImportCandidates() {
  importCandidateListEl.innerHTML = "";
  if (importCandidates.length === 0) {
    importCandidateListEl.innerHTML = '<li class="empty-msg">No titles found.</li>';
    updateImportSummary();
    return;
  }
  importCandidates.forEach((c, idx) => importCandidateListEl.appendChild(makeImportCandidateItem(c, idx)));
  updateImportSummary();
}

const MATCH_BADGE_LABELS = { exact: "✓ TMDB match", search: "≈ best guess", none: "✕ no match" };

function makeImportCandidateItem(candidate, idx) {
  const li = document.createElement("li");
  li.className = "import-candidate-item";

  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.checked = candidate.selected;
  checkbox.addEventListener("change", () => {
    importCandidates[idx].selected = checkbox.checked;
    updateImportSummary();
  });

  const poster = makePosterEl(
    { posterPath: candidate.posterPath, type: candidate.type },
    "import-candidate-poster", "import-candidate-poster-placeholder"
  );

  const title = document.createElement("span");
  title.className = "import-candidate-title";
  title.textContent = candidate.title || candidate.sourceTitle;

  const displayYear = candidate.releaseYear || candidate.sourceYear;
  const year = document.createElement("span");
  year.className   = "year-badge";
  year.textContent = displayYear || "";
  year.hidden      = !displayYear;

  const badge = document.createElement("span");
  badge.className   = "match-badge match-" + candidate.matchConfidence;
  badge.textContent = MATCH_BADGE_LABELS[candidate.matchConfidence] || "";

  li.append(checkbox, poster, title, year, badge);

  if (candidate.alreadyExists) {
    const already = document.createElement("span");
    already.className   = "cat-badge";
    already.textContent = "already in list";
    li.appendChild(already);
  }

  return li;
}

importSelectAllBtn.addEventListener("click", () => {
  importCandidates.forEach(c => c.selected = true);
  renderImportCandidates();
});
importSelectNoneBtn.addEventListener("click", () => {
  importCandidates.forEach(c => c.selected = false);
  renderImportCandidates();
});

importCommitBtn.addEventListener("click", async () => {
  const selected = importCandidates.filter(c => c.selected);
  if (selected.length === 0) { alert("Select at least one title to import."); return; }
  const listId = importListSelect.value;
  if (!listId || listId === "__new__") { alert("Choose or create a destination list first."); return; }

  importCommitBtn.disabled = true;
  try {
    const items = selected.map(c => ({
      type:           c.type,
      tmdbId:         c.tmdbId,
      title:          c.title || c.sourceTitle,
      posterPath:     c.posterPath,
      overview:       c.overview,
      releaseYear:    c.releaseYear,
      runtimeMinutes: c.runtimeMinutes,
      genres:         c.genres,
      voteAverage:    c.voteAverage,
      whereToWatch:   c.whereToWatch,
    }));
    entries = await api("/api/import/commit", { method: "POST", body: { items, listIds: [listId] } });
    closeImportModal();
    render();
  } catch (e) {
    alert(`Import failed: ${e.message}`);
  } finally {
    importCommitBtn.disabled = false;
  }
});

// ── Help modal ────────────────────────────────────────────────────────────────

helpToggle.addEventListener("click", () => helpModal.classList.toggle("hidden"));
helpCloseBtn.addEventListener("click", () => helpModal.classList.add("hidden"));
helpModal.addEventListener("click", e => { if (e.target === helpModal) helpModal.classList.add("hidden"); });

document.addEventListener("keydown", e => {
  if (e.key === "Escape") {
    helpModal.classList.add("hidden");
    document.getElementById("add-history-modal").classList.add("hidden");
    closeListsModal();
    closeImportModal();
  }
});

// ── Render orchestration ──────────────────────────────────────────────────────

function render() {
  renderFilters();
  renderEntryList();
  renderHistory();
  renderReel();
  updateSpinBtn();
  updateRefreshAllStatus();
}

function getFilteredEntries() {
  let result = entries;

  if (activeListId) result = result.filter(e => (e.listIds || []).includes(activeListId));
  if (activeType) result = result.filter(e => e.type === activeType);
  if (activeGenres.size > 0)
    result = result.filter(e => (e.genres || []).some(g => activeGenres.has(g)));
  if (activeProviders.size > 0)
    result = result.filter(e => (e.whereToWatch || []).some(w => activeProviders.has(w.name)));

  return result;
}

// ── Filter chips (type / genre / where-to-watch) ─────────────────────────────

function renderFilters() {
  filterChipsEl.innerHTML = "";
  if (entries.length === 0) return;

  // Row 1: type — always visible, on its own single line.
  const typeRow = document.createElement("div");
  typeRow.className = "filter-row";
  typeRow.appendChild(makeChip("All", activeType === null, () => {
    activeType = null; renderFilters(); renderReel(); updateSpinBtn();
  }));
  const movieChip = makeChip("Movies", activeType === "movie", () => {
    activeType = activeType === "movie" ? null : "movie"; renderFilters(); renderReel(); updateSpinBtn();
  });
  movieChip.innerHTML = ICON_MOVIE + " Movies";
  typeRow.appendChild(movieChip);

  const tvChip = makeChip("TV Shows", activeType === "tv", () => {
    activeType = activeType === "tv" ? null : "tv"; renderFilters(); renderReel(); updateSpinBtn();
  });
  tvChip.innerHTML = ICON_TV + " TV Shows";
  typeRow.appendChild(tvChip);

  const listScoped = activeListId ? entries.filter(e => (e.listIds || []).includes(activeListId)) : entries;
  const typeScoped = listScoped.filter(e => !activeType || e.type === activeType);
  const genres    = [...new Set(typeScoped.flatMap(e => e.genres || []))].sort();
  const providers = [...new Set(typeScoped.flatMap(e => (e.whereToWatch || []).map(w => w.name)))].sort();
  const hasMoreFilters = genres.length > 0 || providers.length > 0;

  if (hasMoreFilters) {
    const toggleBtn = document.createElement("button");
    toggleBtn.type      = "button";
    toggleBtn.className = "filter-toggle-btn";
    toggleBtn.title     = filtersExpanded ? "Hide genre & streaming filters" : "Show genre & streaming filters";
    toggleBtn.textContent = filtersExpanded ? "▴" : "▾";
    toggleBtn.addEventListener("click", () => { filtersExpanded = !filtersExpanded; renderFilters(); });
    typeRow.appendChild(toggleBtn);
  }

  filterChipsEl.appendChild(typeRow);

  if (!hasMoreFilters || !filtersExpanded) return;

  const moreWrap = document.createElement("div");
  moreWrap.className = "filter-more";

  // Row 2: genres
  if (genres.length > 0) {
    const row = document.createElement("div");
    row.className = "filter-row";
    row.appendChild(makeChip("All genres", activeGenres.size === 0, () => {
      activeGenres.clear(); renderFilters(); renderReel(); updateSpinBtn();
    }));
    for (const g of genres) {
      row.appendChild(makeChip(g, activeGenres.has(g), () => {
        if (activeGenres.has(g)) activeGenres.delete(g); else activeGenres.add(g);
        renderFilters(); renderReel(); updateSpinBtn();
      }));
    }
    moreWrap.appendChild(row);
  }

  // Row 3: where to watch
  if (providers.length > 0) {
    const row = document.createElement("div");
    row.className = "filter-row";
    row.appendChild(makeChip("Any service", activeProviders.size === 0, () => {
      activeProviders.clear(); renderFilters(); renderReel(); updateSpinBtn();
    }));
    for (const p of providers) {
      row.appendChild(makeChip(p, activeProviders.has(p), () => {
        if (activeProviders.has(p)) activeProviders.delete(p); else activeProviders.add(p);
        renderFilters(); renderReel(); updateSpinBtn();
      }));
    }
    moreWrap.appendChild(row);
  }

  filterChipsEl.appendChild(moreWrap);
}

function makeChip(label, active, onClick) {
  const btn = document.createElement("button");
  btn.className   = "chip" + (active ? " chip-active" : "");
  btn.textContent = label;
  btn.addEventListener("click", onClick);
  return btn;
}

// ── Where-to-watch editor (shared by add panel & inline edit) ───────────────

function createWtwEditor(initialList) {
  let list = (initialList || []).map(w => ({ ...w }));

  const root = document.createElement("div");
  root.className = "wtw-editor-inner";

  const quickadd = document.createElement("div");
  quickadd.className = "wtw-quickadd";

  const addRow = document.createElement("div");
  addRow.className = "add-food-row";
  const input = document.createElement("input");
  input.type = "text";
  input.placeholder = "Add a service (e.g. Plex, Jellyfin)...";
  const addBtnEl = document.createElement("button");
  addBtnEl.type = "button";
  addBtnEl.textContent = "+ Add";
  addRow.append(input, addBtnEl);

  const chips = document.createElement("div");
  chips.className = "wtw-chips";

  const attribution = document.createElement("div");
  attribution.className = "wtw-attribution hidden";
  attribution.textContent = "Streaming availability powered by JustWatch";

  root.append(quickadd, addRow, chips, attribution);

  function addName(name, source) {
    name = name.trim();
    if (!name) return;
    if (list.some(w => w.name.toLowerCase() === name.toLowerCase())) return;
    list.push({ name, source: source || "custom" });
    renderInner();
  }

  function removeName(name) {
    list = list.filter(w => w.name !== name);
    renderInner();
  }

  function renderInner() {
    quickadd.innerHTML = "";
    for (const preset of WTW_PRESETS) {
      const active = list.some(w => w.name === preset);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = preset;
      btn.className = active ? "wtw-active" : "";
      btn.addEventListener("click", () => active ? removeName(preset) : addName(preset, "custom"));
      quickadd.appendChild(btn);
    }

    chips.innerHTML = "";
    for (const w of list) {
      const chip = document.createElement("span");
      chip.className = "wtw-chip" + (w.source === "tmdb" ? " tmdb-source" : "");
      const label = document.createElement("span");
      label.textContent = w.name;
      const rm = document.createElement("button");
      rm.type = "button";
      rm.textContent = "✕";
      rm.addEventListener("click", () => removeName(w.name));
      chip.append(label, rm);
      chips.appendChild(chip);
    }

    attribution.classList.toggle("hidden", !list.some(w => w.source === "tmdb"));
  }

  addBtnEl.addEventListener("click", () => { addName(input.value); input.value = ""; input.focus(); });
  input.addEventListener("keydown", e => {
    if (e.key === "Enter") { e.preventDefault(); addName(input.value); input.value = ""; }
  });

  renderInner();

  return {
    el: root,
    getList: () => list.map(w => ({ ...w })),
    setList: (newList) => { list = (newList || []).map(w => ({ ...w })); renderInner(); },
  };
}

// ── List-membership editor (shared by add panel & inline edit) ──────────────
// Lists are many-to-many "tags," not folders — this lets a title be toggled
// into any number of the lists that currently exist.

function createListMembershipEditor(initialListIds) {
  let selected = new Set(initialListIds || []);

  const root = document.createElement("div");
  root.className = "list-membership-editor";

  function renderInner() {
    root.innerHTML = "";
    if (lists.length === 0) {
      const msg = document.createElement("p");
      msg.className = "list-membership-empty";
      msg.textContent = "No lists yet — create one from the ticket icon above the wheel.";
      root.appendChild(msg);
      return;
    }
    for (const l of lists) {
      const chip = document.createElement("button");
      chip.type      = "button";
      chip.className = "chip" + (selected.has(l.id) ? " chip-active" : "");
      chip.textContent = l.name;
      chip.addEventListener("click", () => {
        if (selected.has(l.id)) selected.delete(l.id); else selected.add(l.id);
        renderInner();
      });
      root.appendChild(chip);
    }
  }

  renderInner();

  return {
    el: root,
    getList: () => [...selected],
    setList: (ids) => { selected = new Set(ids || []); renderInner(); },
  };
}

// ── Entry list ────────────────────────────────────────────────────────────────

let entrySearchQuery = "";

entrySearchInput.addEventListener("input", () => {
  entrySearchQuery = entrySearchInput.value.trim().toLowerCase();
  renderEntryList();
});

function renderEntryList() {
  entryListEl.innerHTML = "";
  let scoped = activeListId ? entries.filter(e => (e.listIds || []).includes(activeListId)) : entries;
  const preSearchCount = scoped.length;
  if (entrySearchQuery) scoped = scoped.filter(e => e.title.toLowerCase().includes(entrySearchQuery));

  entrySearchCount.textContent = entrySearchQuery ? `${scoped.length} of ${preSearchCount}` : "";

  if (scoped.length === 0) {
    entryListEl.innerHTML = entrySearchQuery
      ? '<li class="empty-msg">No titles match your search.</li>'
      : activeListId
        ? '<li class="empty-msg">No titles in this list yet.</li>'
        : '<li class="empty-msg">No titles yet. Add some above!</li>';
    return;
  }
  for (const entry of scoped) entryListEl.appendChild(makeEntryItem(entry));
}

function makePosterEl(entry, className, placeholderClassName) {
  const url = posterUrl(entry.posterPath, TMDB_IMG_SMALL);
  if (url) {
    const img = document.createElement("img");
    img.className = className;
    img.src = url;
    img.alt = "";
    return img;
  }
  const div = document.createElement("div");
  div.className = placeholderClassName;
  div.innerHTML = entry.type === "tv" ? ICON_TV : ICON_MOVIE;
  return div;
}

function makeEntryItem(entry) {
  const li = document.createElement("li");

  const poster = makePosterEl(entry, "entry-poster", "entry-poster-placeholder");

  const titleSpan = document.createElement("span");
  titleSpan.className   = "entry-title";
  titleSpan.textContent = entry.title;

  const catBadge = document.createElement("span");
  catBadge.className   = "cat-badge";
  catBadge.textContent = entry.category || "";
  catBadge.hidden      = !entry.category;

  const yearBadge = document.createElement("span");
  yearBadge.className   = "year-badge";
  yearBadge.textContent = entry.releaseYear || "";
  yearBadge.hidden      = !entry.releaseYear;

  // Only show list membership when viewing "All Titles" — when a specific
  // list is active, membership in it is already implied by being visible.
  const listBadges = [];
  if (!activeListId) {
    for (const listId of entry.listIds || []) {
      const list = lists.find(l => l.id === listId);
      if (!list) continue;
      const badge = document.createElement("span");
      badge.className   = "list-badge";
      badge.textContent = list.name;
      listBadges.push(badge);
    }
  }

  const editBtn = document.createElement("button");
  editBtn.className   = "icon-btn";
  editBtn.title       = "Edit";
  editBtn.innerHTML   = ICON_EDIT;
  editBtn.addEventListener("click", () => enterEditMode(li, entry));

  const delBtn = document.createElement("button");
  delBtn.className   = "icon-btn del";
  delBtn.title       = "Delete";
  delBtn.innerHTML   = ICON_DELETE;
  delBtn.addEventListener("click", () => removeEntry(entry.id));

  li.append(poster, titleSpan, catBadge, yearBadge, ...listBadges);

  const entryWeight = entry.weight ?? 100;
  if (entryWeight !== 100) {
    const wb = document.createElement("span");
    wb.className   = "weight-badge";
    wb.title       = "Spin weight";
    wb.textContent = `${entryWeight}%`;
    li.appendChild(wb);
  }

  li.append(editBtn, delBtn);
  return li;
}

// Re-fetches one entry's poster/genres/overview/rating/streaming providers
// from TMDB. Used only by the bulk "Refresh All TMDB Data" settings action
// now -- there's no more per-entry refresh icon in the title list.
async function refreshSingleEntryFromTmdb(entry) {
  const details = await api(`/api/tmdb/details/${entry.type}/${entry.tmdbId}`);
  return api(`/api/entries/${entry.id}`, {
    method: "PUT",
    body: {
      posterPath:     details.posterPath,
      overview:       details.overview,
      genres:         details.genres,
      releaseYear:    details.releaseYear,
      runtimeMinutes: entry.type === "movie" ? details.runtimeMinutes : entry.runtimeMinutes,
      voteAverage:    details.voteAverage,
      whereToWatch:   details.whereToWatch,
      tmdbFetchedAt:  new Date().toISOString(),
    },
  });
}

function enterEditMode(li, entry) {
  const nameInput = document.createElement("input");
  nameInput.value = entry.title; nameInput.maxLength = 120; nameInput.className = "edit-input";

  const catInput = document.createElement("input");
  catInput.value = entry.category || ""; catInput.maxLength = 30;
  catInput.placeholder = "Category"; catInput.className = "edit-input edit-cat";

  const genresInput = document.createElement("input");
  genresInput.value = (entry.genres || []).join(", ");
  genresInput.placeholder = "Genres, comma-separated"; genresInput.className = "edit-input edit-genres";

  const yearInput = document.createElement("input");
  yearInput.type = "number"; yearInput.value = entry.releaseYear || "";
  yearInput.placeholder = "Year"; yearInput.className = "edit-input edit-year";

  const runtimeInput = document.createElement("input");
  runtimeInput.type = "number"; runtimeInput.value = entry.runtimeMinutes || "";
  runtimeInput.placeholder = "Runtime (min)"; runtimeInput.className = "edit-input edit-runtime";

  const saveBtn = document.createElement("button");
  saveBtn.className = "icon-btn"; saveBtn.title = "Save"; saveBtn.innerHTML = ICON_SAVE;

  const cancelBtn = document.createElement("button");
  cancelBtn.className = "icon-btn del"; cancelBtn.title = "Cancel"; cancelBtn.innerHTML = ICON_DELETE;

  const typeToggle = document.createElement("div");
  typeToggle.className = "search-type-toggle";
  const movieBtn = document.createElement("button");
  movieBtn.type = "button"; movieBtn.textContent = "Movie";
  const tvBtn = document.createElement("button");
  tvBtn.type = "button"; tvBtn.textContent = "TV Show";
  let editType = entry.type === "tv" ? "tv" : "movie";
  function syncTypeBtns() {
    movieBtn.className = "mode-btn" + (editType === "movie" ? " mode-btn-active" : "");
    tvBtn.className     = "mode-btn" + (editType === "tv" ? " mode-btn-active" : "");
  }
  movieBtn.addEventListener("click", () => { editType = "movie"; syncTypeBtns(); });
  tvBtn.addEventListener("click", () => { editType = "tv"; syncTypeBtns(); });
  syncTypeBtns();
  typeToggle.append(movieBtn, tvBtn);

  const wLabel = document.createElement("label"); wLabel.className = "weight-label";
  const wInput = document.createElement("input");
  wInput.type = "number"; wInput.min = "1"; wInput.max = "999";
  wInput.value = entry.weight ?? 100; wInput.className = "edit-input edit-weight-input";
  wLabel.append("Weight: ", wInput, "%");

  const wtwWrap = document.createElement("div");
  wtwWrap.className = "wtw-editor";
  const wtwEditor = createWtwEditor(entry.whereToWatch || []);
  wtwWrap.appendChild(wtwEditor.el);

  const listsWrap = document.createElement("div");
  listsWrap.className = "wtw-editor";
  const listsLabel = document.createElement("div");
  listsLabel.className = "wtw-label";
  listsLabel.textContent = "Lists";
  const listEditor = createListMembershipEditor(entry.listIds || []);
  listsWrap.append(listsLabel, listEditor.el);

  const topRow = document.createElement("div");
  topRow.className = "edit-checks";
  topRow.append(nameInput, catInput, genresInput, yearInput, runtimeInput, typeToggle, wLabel);

  li.innerHTML = "";
  li.style.flexWrap = "wrap";
  li.append(saveBtn, cancelBtn, topRow, wtwWrap, listsWrap);

  async function doSave() {
    const title = nameInput.value.trim();
    if (!title) { alert("Title cannot be empty"); return; }
    const body = {
      title,
      category: catInput.value.trim(),
      genres: genresInput.value.split(",").map(g => g.trim()).filter(Boolean),
      releaseYear: parseInt(yearInput.value) || null,
      runtimeMinutes: parseInt(runtimeInput.value) || null,
      type: editType,
      weight: Math.max(1, Math.min(999, parseInt(wInput.value) || 100)),
      whereToWatch: wtwEditor.getList(),
      listIds: listEditor.getList(),
    };
    try {
      const updated = await api(`/api/entries/${entry.id}`, { method: "PUT", body });
      const idx = entries.findIndex(e => e.id === updated.id);
      if (idx !== -1) entries[idx] = updated;
      render();
    } catch (e) { alert(e.message); }
  }

  nameInput.addEventListener("keydown", e => {
    if (e.key === "Enter")  doSave();
    if (e.key === "Escape") renderEntryList();
  });
  saveBtn.addEventListener("click", doSave);
  cancelBtn.addEventListener("click", () => renderEntryList());
  nameInput.focus();
}

async function removeEntry(id) {
  try {
    entries = await api(`/api/entries/${id}`, { method: "DELETE" });
    render();
  } catch (e) { alert(e.message); }
}

// ── Add title panel ───────────────────────────────────────────────────────────

function setSearchType(type) {
  searchType = type;
  searchTypeMovieBtn.classList.toggle("mode-btn-active", type === "movie");
  searchTypeTvBtn.classList.toggle("mode-btn-active", type === "tv");
  addSearchResults.classList.add("hidden");
  addSearchResults.innerHTML = "";
  if (addSearchInput.value.trim()) runSearch();
}
searchTypeMovieBtn.addEventListener("click", () => setSearchType("movie"));
searchTypeTvBtn.addEventListener("click", () => setSearchType("tv"));

function setAddType(type) {
  addTypeMovieBtn.classList.toggle("mode-btn-active", type === "movie");
  addTypeTvBtn.classList.toggle("mode-btn-active", type === "tv");
  addTypeMovieBtn.dataset.selected = type === "movie" ? "1" : "";
  addTypeTvBtn.dataset.selected    = type === "tv" ? "1" : "";
}
addTypeMovieBtn.addEventListener("click", () => setAddType("movie"));
addTypeTvBtn.addEventListener("click", () => setAddType("tv"));

function getAddType() {
  return addTypeTvBtn.classList.contains("mode-btn-active") ? "tv" : "movie";
}

const runSearch = debounce(async () => {
  const query = addSearchInput.value.trim();
  if (!query) {
    addSearchResults.classList.add("hidden");
    addSearchResults.innerHTML = "";
    addSearchStatus.classList.add("hidden");
    return;
  }
  addSearchStatus.textContent = "Searching…";
  addSearchStatus.classList.remove("hidden");
  try {
    const results = await api(`/api/tmdb/search?query=${encodeURIComponent(query)}&type=${searchType}`);
    renderSearchResults(results);
  } catch (e) {
    addSearchResults.classList.add("hidden");
    addSearchResults.innerHTML = "";
    addSearchStatus.textContent = e.message.includes("not configured")
      ? "TMDB search isn't set up on this server — use “Add manually” below."
      : `Search failed: ${e.message}`;
    addSearchStatus.classList.remove("hidden");
  }
}, 300);

addSearchInput.addEventListener("input", runSearch);

function renderSearchResults(results) {
  addSearchResults.innerHTML = "";
  if (results.length === 0) {
    addSearchStatus.textContent = "No results — try “Add manually” below.";
    addSearchStatus.classList.remove("hidden");
    addSearchResults.classList.add("hidden");
    return;
  }
  addSearchStatus.classList.add("hidden");
  for (const r of results) {
    const li = document.createElement("li");
    const posterEl = (() => {
      const url = posterUrl(r.posterPath, TMDB_IMG_SMALL);
      if (url) {
        const img = document.createElement("img");
        img.className = "search-result-poster"; img.src = url; img.alt = "";
        return img;
      }
      const div = document.createElement("div");
      div.className = "search-result-poster-placeholder";
      div.innerHTML = r.type === "tv" ? ICON_TV : ICON_MOVIE;
      return div;
    })();
    const title = document.createElement("span");
    title.className = "search-result-title";
    title.textContent = r.title;
    const year = document.createElement("span");
    year.className = "search-result-year";
    year.textContent = r.releaseYear || "";
    li.append(posterEl, title, year);
    li.addEventListener("click", () => selectSearchResult(r));
    addSearchResults.appendChild(li);
  }
  addSearchResults.classList.remove("hidden");
}

async function selectSearchResult(result) {
  addSearchStatus.textContent = "Loading details…";
  addSearchStatus.classList.remove("hidden");
  try {
    const details = await api(`/api/tmdb/details/${result.type}/${result.tmdbId}`);
    addSelectedTmdb = details;
    openReviewSection(details);
  } catch (e) {
    alert(`Couldn't load details: ${e.message}`);
  } finally {
    addSearchStatus.classList.add("hidden");
  }
}

function openReviewSection(details) {
  addSearchSection.classList.add("hidden");
  addReviewSection.classList.remove("hidden");

  const type = details.type || "movie";
  setAddType(type);
  addTitleInput.value    = details.title || "";
  addCategoryInput.value = "";
  addGenresInput.value   = (details.genres || []).join(", ");
  addYearInput.value     = details.releaseYear || "";
  addRuntimeInput.value  = details.runtimeMinutes || "";
  addWeightInput.value   = "100";

  const posterSrc = posterUrl(details.posterPath, TMDB_IMG_MEDIUM);
  if (posterSrc) {
    addPosterPreview.src = posterSrc;
    addPosterPreview.classList.remove("hidden");
  } else {
    addPosterPreview.classList.add("hidden");
  }

  addWtwMount.innerHTML = "";
  addWtwEditor = createWtwEditor(details.whereToWatch || []);
  addWtwMount.appendChild(addWtwEditor.el);

  addListsMount.innerHTML = "";
  addListEditor = createListMembershipEditor(activeListId ? [activeListId] : []);
  addListsMount.appendChild(addListEditor.el);

  addTitleInput.focus();
}

function openManualEntry() {
  addSelectedTmdb = null;
  addSearchSection.classList.add("hidden");
  addReviewSection.classList.remove("hidden");

  setAddType(searchType);
  addTitleInput.value    = addSearchInput.value.trim();
  addCategoryInput.value = "";
  addGenresInput.value   = "";
  addYearInput.value     = "";
  addRuntimeInput.value  = "";
  addWeightInput.value   = "100";
  addPosterPreview.classList.add("hidden");

  addWtwMount.innerHTML = "";
  addWtwEditor = createWtwEditor([]);
  addWtwMount.appendChild(addWtwEditor.el);

  addListsMount.innerHTML = "";
  addListEditor = createListMembershipEditor(activeListId ? [activeListId] : []);
  addListsMount.appendChild(addListEditor.el);

  addTitleInput.focus();
}

addManualToggleBtn.addEventListener("click", openManualEntry);

function openAddPanel() {
  addEntryPanel.classList.remove("hidden");
  addToggleBtn.classList.add("hidden");
  addSearchSection.classList.remove("hidden");
  addReviewSection.classList.add("hidden");
  addSearchInput.value = "";
  addSearchResults.classList.add("hidden");
  addSearchResults.innerHTML = "";
  addSearchStatus.classList.add("hidden");
  setSearchType("movie");
  addSelectedTmdb = null;
  addSearchInput.focus();
}

function closeAddPanel() {
  addEntryPanel.classList.add("hidden");
  addToggleBtn.classList.remove("hidden");
}

addToggleBtn.addEventListener("click", openAddPanel);
addCancelBtn.addEventListener("click", closeAddPanel);
addBtn.addEventListener("click", submitAddEntry);
addTitleInput.addEventListener("keydown", e => { if (e.key === "Enter") submitAddEntry(); });

async function submitAddEntry() {
  const title = addTitleInput.value.trim();
  if (!title) { alert("Title is required"); return; }
  addBtn.disabled = true;
  try {
    const body = {
      title,
      type:           getAddType(),
      category:       addCategoryInput.value.trim(),
      genres:         addGenresInput.value.split(",").map(g => g.trim()).filter(Boolean),
      releaseYear:    parseInt(addYearInput.value) || null,
      runtimeMinutes: parseInt(addRuntimeInput.value) || null,
      weight:         Math.max(1, Math.min(999, parseInt(addWeightInput.value) || 100)),
      whereToWatch:   addWtwEditor ? addWtwEditor.getList() : [],
      listIds:        addListEditor ? addListEditor.getList() : [],
      tmdbId:         addSelectedTmdb ? addSelectedTmdb.tmdbId : null,
      posterPath:     addSelectedTmdb ? addSelectedTmdb.posterPath : "",
      overview:       addSelectedTmdb ? addSelectedTmdb.overview : "",
      voteAverage:    addSelectedTmdb ? addSelectedTmdb.voteAverage : null,
      tmdbFetchedAt:  addSelectedTmdb ? new Date().toISOString() : null,
    };
    entries = await api("/api/entries", { method: "POST", body });
    closeAddPanel();
    render();
  } catch (e) {
    alert(e.message);
  } finally {
    addBtn.disabled = false;
  }
}

// ── History ───────────────────────────────────────────────────────────────────

function renderHistory() {
  historyListEl.innerHTML = "";
  if (history.length === 0) {
    historyListEl.innerHTML = '<li class="empty-msg">No picks yet — spin the wheel!</li>';
    return;
  }
  for (const entry of history) historyListEl.appendChild(makeHistoryItem(entry));
}

function makeHistoryItem(entry) {
  const li = document.createElement("li");
  li.classList.toggle("confirmed", entry.confirmed);

  const checkbox   = document.createElement("input");
  checkbox.type    = "checkbox";
  checkbox.checked = entry.confirmed;
  checkbox.title   = "Mark as watched";
  checkbox.addEventListener("change", async () => {
    try {
      const updated = await api(`/api/history/${entry.id}`, {
        method: "PATCH",
        body: { confirmed: checkbox.checked },
      });
      entry.confirmed = updated.confirmed;
      li.classList.toggle("confirmed", entry.confirmed);
      if (lastPickEntry && lastPickEntry.id === entry.id) {
        lastPickEntry.confirmed = entry.confirmed;
        syncMarkWatchedBtn();
      }
    } catch (e) { checkbox.checked = !checkbox.checked; }
  });

  const label      = document.createElement("span");
  label.className  = "history-label";
  label.textContent = entry.title;

  const dateSpan     = document.createElement("span");
  dateSpan.className = "history-date";
  dateSpan.textContent = (entry.source === "manual" ? "✎ " : "") + formatDate(entry.watchedAt);
  if (entry.source === "manual") dateSpan.title = "Added manually";

  const delBtn     = document.createElement("button");
  delBtn.className = "icon-btn del";
  delBtn.title     = "Remove entry";
  delBtn.innerHTML = ICON_DELETE;
  delBtn.addEventListener("click", async () => {
    try {
      history = await api(`/api/history/${entry.id}`, { method: "DELETE" });
      renderHistory();
    } catch (e) { alert(e.message); }
  });

  li.append(checkbox, label, dateSpan, delBtn);
  return li;
}

function formatDate(iso) {
  const d        = new Date(iso);
  const diffDays = Math.floor((Date.now() - d) / 86400000);
  const time     = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  if (diffDays === 0) return `Today ${time}`;
  if (diffDays === 1) return `Yesterday ${time}`;
  return d.toLocaleDateString([], { month: "short", day: "numeric" }) + ` ${time}`;
}

// ── Add past history entry ───────────────────────────────────────────────────

function toLocalDatetimeInputValue(date) {
  const pad = n => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
         `T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function populateAddHistoryEntrySelect() {
  const sorted = entries.slice().sort((a, b) => a.title.localeCompare(b.title));
  addHistoryEntrySelect.innerHTML = "";
  for (const entry of sorted) {
    const option = document.createElement("option");
    option.value = entry.id;
    option.textContent = entry.title;
    addHistoryEntrySelect.appendChild(option);
  }
}

addHistoryToggleBtn.addEventListener("click", () => {
  if (entries.length === 0) {
    alert("Add at least one title before logging a past pick.");
    return;
  }
  populateAddHistoryEntrySelect();
  const now = toLocalDatetimeInputValue(new Date());
  addHistoryDatetimeInput.value = now;
  addHistoryDatetimeInput.max   = now;
  addHistoryModal.classList.remove("hidden");
});

function closeAddHistoryModal() { addHistoryModal.classList.add("hidden"); }
addHistoryCloseBtn.addEventListener("click", closeAddHistoryModal);
addHistoryCancelBtn.addEventListener("click", closeAddHistoryModal);
addHistoryModal.addEventListener("click", e => { if (e.target === addHistoryModal) closeAddHistoryModal(); });

addHistorySaveBtn.addEventListener("click", async () => {
  const entryId = addHistoryEntrySelect.value;
  const entry   = entries.find(e => e.id === entryId);
  if (!entry) { alert("Choose a title."); return; }
  if (!addHistoryDatetimeInput.value) { alert("Choose a date and time."); return; }

  const watchedAt = new Date(addHistoryDatetimeInput.value).toISOString();
  try {
    const historyEntry = await api("/api/history", {
      method: "POST",
      body: {
        entryId:   entry.id,
        title:     entry.title,
        type:      entry.type,
        watchedAt,
        confirmed: true,
        source:    "manual",
      },
    });
    history.push(historyEntry);
    history.sort((a, b) => new Date(b.watchedAt) - new Date(a.watchedAt));
    closeAddHistoryModal();
    renderHistory();
  } catch (e) { alert(e.message); }
});

// ── Mark as watched (result shortcut) ────────────────────────────────────────

markWatchedBtn.addEventListener("click", async () => {
  if (!lastPickEntry || lastPickEntry.confirmed) return;
  try {
    const updated = await api(`/api/history/${lastPickEntry.id}`, {
      method: "PATCH",
      body: { confirmed: true },
    });
    lastPickEntry.confirmed = updated.confirmed;
    history = history.map(e => e.id === updated.id ? updated : e);
    renderHistory();
    syncMarkWatchedBtn();
  } catch (e) { alert(e.message); }
});

function syncMarkWatchedBtn() {
  if (!lastPickEntry) return;
  if (lastPickEntry.confirmed) {
    markWatchedBtn.textContent = "✓ Watched";
    markWatchedBtn.disabled    = true;
  } else {
    markWatchedBtn.textContent = "Mark as Watched";
    markWatchedBtn.disabled    = false;
  }
}

// ── Poster reel ───────────────────────────────────────────────────────────────

function computeWeights(wheelEntries) {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - settings.withinDays);
  return wheelEntries.map(entry => {
    const base = (entry.weight ?? 100) / 100;
    if (!settings.weightingEnabled) return base;
    const recentlyWatched = history.some(
      h => h.entryId === entry.id && h.confirmed && new Date(h.watchedAt) > cutoff
    );
    return recentlyWatched ? Math.max(0.01, base * (1 - settings.reductionPercent / 100)) : base;
  });
}

function weightedRandom(weights) {
  const total = weights.reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (let i = 0; i < weights.length; i++) {
    r -= weights[i];
    if (r <= 0) return i;
  }
  return weights.length - 1;
}

function makeReelTile(entry) {
  const tile = document.createElement("div");
  tile.className = "reel-tile";
  tile.appendChild(makePosterEl(entry, "", "reel-tile-placeholder"));
  const caption = document.createElement("div");
  caption.className = "reel-tile-caption";
  caption.textContent = entry.title;
  tile.appendChild(caption);
  return tile;
}

// Builds a shuffled bag of entries where each one appears roughly proportional
// to its spin weight — used only for the reel's visual filler, not for the
// actual winner selection (that's weightedRandom, same as before).
function buildWeightedBag(pool, weights, targetSize) {
  const total = weights.reduce((a, b) => a + b, 0) || 1;
  const bag = [];
  pool.forEach((entry, i) => {
    const count = Math.max(1, Math.round((weights[i] / total) * targetSize));
    for (let n = 0; n < count; n++) bag.push(entry);
  });
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
  return bag;
}

// Positions the track so tile `index` is centered under the markers.
// animate=false snaps instantly (no transition); animate=true relies on
// .reel-track's CSS transition to glide there.
function centerReelOn(index, animate) {
  const tileCenter = index * REEL_PITCH + REEL_TILE_W / 2 + 6; // +6 = track's horizontal padding
  const tx = reelViewport.clientWidth / 2 - tileCenter;
  if (!animate) {
    reelTrack.style.transition = "none";
    reelTrack.style.transform  = `translateX(${tx}px)`;
    reelTrack.getBoundingClientRect(); // force reflow so the next transition isn't skipped
    reelTrack.style.transition = "";
  } else {
    reelTrack.style.transform = `translateX(${tx}px)`;
  }
}

function renderReel() {
  if (spinning) return;
  reelTrack.innerHTML = "";
  reelViewport.querySelectorAll(".reel-empty-msg").forEach(el => el.remove());

  const wheelEntries = getFilteredEntries();
  if (wheelEntries.length === 0) {
    const msg = document.createElement("div");
    msg.className = "reel-empty-msg";
    msg.textContent = "Add movies or shows below";
    reelViewport.appendChild(msg);
    return;
  }

  // Always build a full-width preview bag (buildWeightedBag repeats entries
  // as needed for small lists) and center on its middle tile, so the reel
  // shows posters edge-to-edge at rest instead of starting on tile 0 with
  // nothing but blank space to its left.
  const weights = computeWeights(wheelEntries);
  const preview = buildWeightedBag(wheelEntries, weights, 12);
  preview.forEach(entry => reelTrack.appendChild(makeReelTile(entry)));
  centerReelOn(Math.floor(preview.length / 2), false);
}

window.addEventListener("resize", debounce(() => { if (!spinning) renderReel(); }, 150));

// ── Spin ──────────────────────────────────────────────────────────────────────

function updateSpinBtn() {
  spinBtn.disabled = getFilteredEntries().length < 2 || spinning;
}

spinBtn.addEventListener("click", async () => {
  if (spinning) return;
  const wheelEntries = getFilteredEntries();
  if (wheelEntries.length < 2) return;

  spinning = true;
  updateSpinBtn();

  resultText.textContent     = "";
  markWatchedBtn.textContent = "Mark as Watched";
  markWatchedBtn.disabled    = false;
  markWatchedBtn.classList.add("hidden");
  lastPickEntry = null;

  const weights     = computeWeights(wheelEntries);
  const winnerIndex = weightedRandom(weights);
  const winner      = wheelEntries[winnerIndex];

  // Build a shuffled run of filler tiles for visual suspense, then land on the
  // winner — the winner was already chosen above with the exact same fairness
  // as before; the reel is just how it's revealed. A short run of trailing
  // tiles after the winner keeps the strip from looking like it just ran out
  // of options once it stops.
  const filler = buildWeightedBag(wheelEntries, weights, REEL_FILLER_TILES);
  while (filler.length && filler[filler.length - 1].id === winner.id) filler.pop();

  const trailing = buildWeightedBag(wheelEntries, weights, REEL_TRAILING_TILES);
  while (trailing.length && trailing[0].id === winner.id) trailing.shift();

  const sequence       = [...filler, winner, ...trailing];
  const winnerSeqIndex = filler.length;

  reelTrack.innerHTML = "";
  sequence.forEach(entry => reelTrack.appendChild(makeReelTile(entry)));

  // Snap the whole track off-screen to the right (no transition), then glide
  // it leftward past every filler tile to land on the winner, centered. The
  // sprocket-hole strip above/below gets the same reset-then-glide treatment
  // via --sprocket-shift, so it reads as scrolling along with the posters.
  reelTrack.style.transition = "none";
  reelTrack.style.transform  = `translateX(${reelViewport.clientWidth}px)`;
  reelViewport.classList.remove("spinning");
  reelViewport.style.setProperty("--sprocket-shift", "0px");
  reelTrack.getBoundingClientRect(); // force reflow
  reelTrack.style.transition = "";

  requestAnimationFrame(() => {
    centerReelOn(winnerSeqIndex, true);
    reelViewport.classList.add("spinning");
    reelViewport.style.setProperty("--sprocket-shift", "-1200px");
  });

  reelTrack.addEventListener("transitionend", async function onEnd() {
    reelTrack.removeEventListener("transitionend", onEnd);
    spinning = false;
    updateSpinBtn();
    reelViewport.classList.remove("spinning");

    resultText.textContent = "";
    const resultIcon = document.createElement("span");
    resultIcon.innerHTML = winner.type === "tv" ? ICON_TV : ICON_MOVIE;
    resultText.append(resultIcon, " " + winner.title);

    try {
      const entry = await api("/api/history", {
        method: "POST",
        body: { entryId: winner.id, title: winner.title, type: winner.type },
      });
      history.push(entry);
      history.sort((a, b) => new Date(b.watchedAt) - new Date(a.watchedAt));
      lastPickEntry = entry;
      renderHistory();
      markWatchedBtn.classList.remove("hidden");
    } catch (_) { /* non-fatal */ }
  });
});

// ── Backup & Restore ─────────────────────────────────────────────────────────

const importBtn         = document.getElementById("import-btn");
const importFile        = document.getElementById("import-file");
const importHistoryBtn  = document.getElementById("import-history-btn");
const importHistoryFile = document.getElementById("import-history-file");
const clearBtn          = document.getElementById("clear-btn");
const clearHistoryBtn   = document.getElementById("clear-history-btn");
const loadDefaultsBtn   = document.getElementById("load-defaults-btn");
const exportBtn         = document.getElementById("export-btn");

importBtn.addEventListener("click", () => importFile.click());
importHistoryBtn.addEventListener("click", () => importHistoryFile.click());

loadDefaultsBtn.addEventListener("click", async () => {
  if (!confirm("Load the default title list?\n\nThis will replace your current titles and settings.")) return;

  if (confirm("Would you like to export a backup of your current config first?")) {
    exportBtn.click();
    await new Promise(r => setTimeout(r, 400));
  }

  try {
    const config = await api("/api/config/default");
    const result = await api("/api/config/import", { method: "POST", body: config });
    entries  = result.entries;
    settings = result.settings;
    lists    = result.lists;
    activeListId = null;
    try { localStorage.removeItem("watchWheelActiveListId"); } catch (e) {}
    applySettingsToPanel();
    renderListSelect();
    settingsPanel.classList.add("hidden");
    render();
  } catch (e) {
    alert(`Failed to load defaults: ${e.message}`);
  }
});

clearHistoryBtn.addEventListener("click", async () => {
  if (!confirm("Are you sure you want to clear all watch history?\n\nThis cannot be undone.")) return;
  try {
    history = await api("/api/history/clear", { method: "POST" });
    renderHistory();
    settingsPanel.classList.add("hidden");
  } catch (e) {
    alert(`Clear failed: ${e.message}`);
  }
});

clearBtn.addEventListener("click", async () => {
  if (!confirm("Are you sure you want to clear all titles and settings?\n\nThis cannot be undone.")) return;

  if (confirm("Would you like to export a backup before clearing?")) {
    exportBtn.click();
    await new Promise(r => setTimeout(r, 400));
  }

  try {
    const result = await api("/api/config/clear", { method: "POST" });
    entries  = result.entries;
    settings = result.settings;
    lists    = result.lists;
    activeListId = null;
    try { localStorage.removeItem("watchWheelActiveListId"); } catch (e) {}
    applySettingsToPanel();
    renderListSelect();
    settingsPanel.classList.add("hidden");
    render();
  } catch (e) {
    alert(`Clear failed: ${e.message}`);
  }
});

importFile.addEventListener("change", async () => {
  const file = importFile.files[0];
  if (!file) return;

  const confirmed = confirm(
    `Import "${file.name}"?\n\nThis will replace your current title list and settings. Watch history will not be affected.`
  );
  if (!confirmed) { importFile.value = ""; return; }

  const formData = new FormData();
  formData.append("file", file);

  try {
    const result = await fetch("/api/config/import", { method: "POST", body: formData });
    const data   = await result.json();
    if (!result.ok) throw new Error(data.error || "Import failed");
    entries  = data.entries;
    settings = data.settings;
    lists    = data.lists;
    if (activeListId && !lists.some(l => l.id === activeListId)) {
      activeListId = null;
      try { localStorage.removeItem("watchWheelActiveListId"); } catch (e) {}
    }
    applySettingsToPanel();
    renderListSelect();
    render();
  } catch (e) {
    alert(`Import failed: ${e.message}`);
  } finally {
    importFile.value = "";
  }
});

importHistoryFile.addEventListener("change", async () => {
  const file = importHistoryFile.files[0];
  if (!file) return;

  const confirmed = confirm(
    `Import "${file.name}"?\n\nThis will replace your current watch history. Titles and settings will not be affected.`
  );
  if (!confirmed) { importHistoryFile.value = ""; return; }

  const formData = new FormData();
  formData.append("file", file);

  try {
    const result = await fetch("/api/history/import", { method: "POST", body: formData });
    const data   = await result.json();
    if (!result.ok) throw new Error(data.error || "Import failed");
    history = data;
    renderHistory();
    settingsPanel.classList.add("hidden");
  } catch (e) {
    alert(`Import failed: ${e.message}`);
  } finally {
    importHistoryFile.value = "";
  }
});

// ── Boot ──────────────────────────────────────────────────────────────────────

init();
