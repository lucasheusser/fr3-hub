
const DATA_FILES = {
  categories: "data/categories.json",
  tips: "data/tips.json",
  examples: "data/examples.json",
  errors: "data/errors.json",
  library: "data/library.json",
  glossary: "data/glossary.json",
  templates: "data/templates.json",
  tracks: "data/tracks.json",
  changelog: "data/changelog.json",
  diagnosis: "data/diagnosis.json",
  callouts: "data/callouts.json",
  communityFeatured: "data/community-featured.json"
};

const STORAGE_KEYS = {
  favorites: "fr3hub:favorites",
  history: "fr3hub:history",
  analytics: "fr3hub:analytics",
  community: "fr3hub:community",
  trackProgress: "fr3hub:track-progress"
};

const TOPIC_CONFIG = {
  todos: "Todos os temas",
  categorias: "Categorias",
  dicas: "Dicas rápidas",
  exemplos: "Exemplos práticos",
  erros: "Erros comuns",
  biblioteca: "Biblioteca",
  templates: "Templates",
  glossario: "Glossário",
  trilhas: "Trilhas"
};

const ICON_BY_TOPIC = {
  categorias: "fa-layer-group",
  dicas: "fa-bolt",
  exemplos: "fa-flask",
  erros: "fa-bug",
  biblioteca: "fa-book",
  templates: "fa-file-arrow-down",
  glossario: "fa-book-open",
  trilhas: "fa-road"
};

const FIXED_TAGS = ["script", "memo", "masterdata", "sum", "group header", "highlight", "variavel"];

const state = {
  data: {},
  query: "",
  selectedTipType: "todos",
  selectedLibraryCategory: "todos",
  libraryQuery: "",
  selectedTopic: "todos",
  selectedTag: "todos",
  selectedTemplateLevel: "todos",
  selectedSymptom: "todos",
  selectedContext: "todos",
  favorites: new Set(loadStorage(STORAGE_KEYS.favorites, [])),
  searchHistory: loadStorage(STORAGE_KEYS.history, []),
  trackProgress: new Set(loadStorage(STORAGE_KEYS.trackProgress, [])),
  communityUser: loadStorage(STORAGE_KEYS.community, []),
  analytics: loadStorage(STORAGE_KEYS.analytics, defaultAnalytics()),
  favoriteCatalog: new Map(),
  suggestionItems: []
};

state.analytics = {
  ...defaultAnalytics(),
  ...state.analytics,
  searchTerms: { ...(state.analytics?.searchTerms || {}) }
};

if (!Array.isArray(state.searchHistory)) state.searchHistory = [];
if (!Array.isArray(state.communityUser)) state.communityUser = [];

function defaultAnalytics() {
  return {
    visits: 0,
    searches: 0,
    favorites: 0,
    downloads: 0,
    diagnosisRuns: 0,
    submissions: 0,
    shares: 0,
    trackChecks: 0,
    accordionOpens: 0,
    filterChanges: 0,
    searchTerms: {}
  };
}

function loadStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) {
      return fallback;
    }
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function saveStorage(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function normalize(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function includesQuery(texts, query) {
  if (!query) {
    return true;
  }
  const stack = normalize(Array.isArray(texts) ? texts.join(" ") : texts);
  return stack.includes(normalize(query));
}

function highlightText(text, query) {
  const safe = escapeHtml(text);
  if (!query) {
    return safe;
  }
  const trimmed = String(query).trim();
  if (!trimmed) {
    return safe;
  }
  const pattern = new RegExp(`(${escapeRegExp(trimmed)})`, "ig");
  return safe.replace(pattern, "<mark>$1</mark>");
}

function scoreSearchItem(item, query) {
  const q = normalize(query);
  if (!q) {
    return 0;
  }
  const title = normalize(item.title);
  const text = normalize(item.text);
  const tags = normalize((item.tags || []).join(" "));
  let score = 0;

  if (title === q) score += 120;
  if (title.startsWith(q)) score += 95;
  if (title.includes(q)) score += 60;
  if (tags.includes(q)) score += 55;
  if (text.includes(q)) score += 35;

  const terms = q.split(" ").filter((term) => term.length > 2);
  for (const term of terms) {
    if (title.includes(term)) score += 12;
    if (tags.includes(term)) score += 8;
    if (text.includes(term)) score += 4;
  }

  return score;
}

function trackEvent(type, payload) {
  const analytics = state.analytics;

  if (type === "search") {
    analytics.searches += 1;
    if (payload?.term) {
      const term = normalize(payload.term).trim();
      if (term) {
        analytics.searchTerms[term] = (analytics.searchTerms[term] || 0) + 1;
      }
    }
  }
  if (type === "favorite") analytics.favorites += 1;
  if (type === "download") analytics.downloads += 1;
  if (type === "diagnosis") analytics.diagnosisRuns += 1;
  if (type === "submission") analytics.submissions += 1;
  if (type === "share") analytics.shares += 1;
  if (type === "track") analytics.trackChecks += 1;
  if (type === "accordion") analytics.accordionOpens += 1;
  if (type === "filter") analytics.filterChanges += 1;

  saveStorage(STORAGE_KEYS.analytics, analytics);
}

async function loadJson(path) {
  const response = await fetch(path, { cache: "no-store" });
  if (!response.ok) {
    throw new Error(`Falha ao carregar ${path}`);
  }
  return response.json();
}

async function loadData() {
  const entries = await Promise.all(
    Object.entries(DATA_FILES).map(async ([key, path]) => [key, await loadJson(path)])
  );
  state.data = Object.fromEntries(entries);
}

function showLoadError() {
  const main = document.querySelector("main");
  main.innerHTML = `
    <section class="panel section">
      <h2>Não foi possível carregar os dados do portal</h2>
      <p class="meta">Se estiver abrindo via arquivo local, rode com servidor HTTP (ex: Vercel, Live Server ou npx serve).</p>
    </section>
  `;
}

function saveSearchHistory(term) {
  const clean = String(term || "").trim();
  if (clean.length < 2) {
    return;
  }
  const withoutDuplicate = state.searchHistory.filter((item) => normalize(item) !== normalize(clean));
  state.searchHistory = [clean, ...withoutDuplicate].slice(0, 8);
  saveStorage(STORAGE_KEYS.history, state.searchHistory);
}

function updateUrlState() {
  const params = new URLSearchParams();
  if (state.query) params.set("q", state.query);
  if (state.selectedTopic !== "todos") params.set("topic", state.selectedTopic);
  if (state.selectedTag !== "todos") params.set("tag", state.selectedTag);
  if (state.selectedTipType !== "todos") params.set("tip", state.selectedTipType);
  if (state.selectedLibraryCategory !== "todos") params.set("libcat", state.selectedLibraryCategory);
  if (state.libraryQuery) params.set("libq", state.libraryQuery);
  if (state.selectedTemplateLevel !== "todos") params.set("tpl", state.selectedTemplateLevel);

  const search = params.toString();
  const base = `${window.location.pathname}${search ? `?${search}` : ""}${window.location.hash}`;
  history.replaceState(null, "", base);
}

function loadStateFromUrl() {
  const params = new URLSearchParams(window.location.search);
  state.query = params.get("q") || "";
  state.selectedTopic = params.get("topic") || "todos";
  state.selectedTag = params.get("tag") || "todos";
  state.selectedTipType = params.get("tip") || "todos";
  state.selectedLibraryCategory = params.get("libcat") || "todos";
  state.libraryQuery = params.get("libq") || "";
  state.selectedTemplateLevel = params.get("tpl") || "todos";
}

function syncSearchInputs() {
  const globalSearch = document.getElementById("globalSearch");
  const quickSearch = document.getElementById("quickSearch");
  if (globalSearch && globalSearch.value !== state.query) globalSearch.value = state.query;
  if (quickSearch && quickSearch.value !== state.query) quickSearch.value = state.query;
}

function buildSearchSource() {
  const source = [];

  state.data.categories.forEach((item) => {
    source.push({ id: item.id, topic: "categorias", title: item.title, text: item.description, tags: item.tags, link: "#categorias" });
  });

  state.data.tips.forEach((item) => {
    source.push({ id: item.id, topic: "dicas", title: item.title, text: item.text, tags: [...item.tags, item.type], link: "#dicas" });
  });

  state.data.examples.forEach((item) => {
    source.push({ id: item.id, topic: "exemplos", title: item.title, text: `${item.context} ${item.explanation}`, tags: [...item.tags, item.level], link: "#exemplos" });
  });

  state.data.errors.forEach((item) => {
    source.push({ id: item.id, topic: "erros", title: item.message, text: `${item.cause} ${item.fix}`, tags: item.tags, link: "#erros" });
  });

  state.data.library.forEach((item) => {
    source.push({ id: item.id, topic: "biblioteca", title: item.name, text: `${item.summary} ${item.details} ${item.usage}`, tags: [...item.tags, item.category], link: "#biblioteca" });
  });

  state.data.templates.forEach((item) => {
    source.push({ id: item.id, topic: "templates", title: item.name, text: item.description, tags: [...item.tags, item.domain, item.level], link: "#templates" });
  });

  state.data.glossary.forEach((item) => {
    source.push({ id: item.id, topic: "glossario", title: item.term, text: item.meaning, tags: item.tags, link: "#glossario" });
  });

  state.data.tracks.forEach((item) => {
    source.push({ id: item.id, topic: "trilhas", title: item.title, text: item.description, tags: [item.title], link: "#trilhas" });
  });

  return source;
}
function renderStats() {
  document.getElementById("statLibrary").textContent = String(state.data.library.length);
  document.getElementById("statTips").textContent = String(state.data.tips.length);
  document.getElementById("statErrors").textContent = String(state.data.errors.length);
  document.getElementById("statExamples").textContent = String(state.data.examples.length);
}

function renderCallouts() {
  const important = document.getElementById("calloutImportant");
  const warning = document.getElementById("calloutWarning");
  const data = state.data.callouts;

  important.querySelector("h2").textContent = data.important.title;
  important.querySelector("p:last-child").textContent = data.important.text;

  warning.querySelector("h2").textContent = data.warning.title;
  warning.querySelector("p:last-child").textContent = data.warning.text;
}

function renderHeroCategoryButtons() {
  const holder = document.getElementById("heroCategoryButtons");
  holder.innerHTML = state.data.categories
    .slice(0, 8)
    .map((item) => `<button class="filter-chip" type="button" data-preset-query="${escapeHtml(item.title)}" data-target="#categorias">${escapeHtml(item.title)}</button>`)
    .join("");
}

function renderSearchHistory() {
  const holder = document.getElementById("searchHistory");
  if (!state.searchHistory.length) {
    holder.innerHTML = "";
    return;
  }

  holder.innerHTML = state.searchHistory
    .map((item) => `<button class="filter-chip" type="button" data-history-query="${escapeHtml(item)}"><i class="fa-solid fa-clock-rotate-left"></i> ${escapeHtml(item)}</button>`)
    .join("");
}

function renderCategoryCards() {
  const holder = document.getElementById("categoryGrid");
  const items = state.data.categories.filter((item) => includesQuery([item.title, item.description, item.tags.join(" ")], state.query));

  if (!items.length) {
    holder.innerHTML = '<div class="empty">Nenhuma categoria encontrada com esse termo.</div>';
    return;
  }

  holder.innerHTML = items
    .map((item) => `
      <article class="card">
        <div class="card-head">
          <span class="icon-pill"><i class="fa-solid ${item.icon}"></i></span>
          <span class="pill">${escapeHtml(item.tags[0])}</span>
        </div>
        <h3>${highlightText(item.title, state.query)}</h3>
        <p>${highlightText(item.description, state.query)}</p>
        <p class="meta">Tags: ${highlightText(item.tags.join(" | "), state.query)}</p>
      </article>
    `)
    .join("");
}

function renderTipFilters() {
  const holder = document.getElementById("tipFilters");
  const options = [
    { value: "todos", label: "Todos" },
    { value: "atalho", label: "Atalhos" },
    { value: "cuidado", label: "Cuidados" },
    { value: "truque", label: "Truques" },
    { value: "pratica", label: "Boas práticas" }
  ];

  holder.innerHTML = options
    .map((option) => `<button class="filter-chip ${state.selectedTipType === option.value ? "active" : ""}" type="button" data-tip-filter="${option.value}">${option.label}</button>`)
    .join("");
}

function renderTips() {
  const holder = document.getElementById("tipsGrid");
  const items = state.data.tips.filter((item) => {
    const typeMatch = state.selectedTipType === "todos" || item.type === state.selectedTipType;
    const queryMatch = includesQuery([item.title, item.text, item.tags.join(" "), item.type], state.query);
    return typeMatch && queryMatch;
  });

  if (!items.length) {
    holder.innerHTML = '<div class="empty">Nenhuma dica encontrada para os filtros atuais.</div>';
    return;
  }

  holder.innerHTML = items
    .map((item) => {
      const key = `tip:${item.id}`;
      const active = state.favorites.has(key);
      return `
        <article class="card">
          <span class="type-badge ${item.type}">${escapeHtml(item.type)}</span>
          <h3>${highlightText(item.title, state.query)}</h3>
          <p>${highlightText(item.text, state.query)}</p>
          <div class="actions-row">
            <span class="pill">${escapeHtml(item.tags[0])}</span>
            <button class="icon-btn favorite ${active ? "active" : ""}" type="button" data-favorite-type="tip" data-favorite-id="${item.id}">
              <i class="fa-${active ? "solid" : "regular"} fa-star"></i> Favoritar
            </button>
          </div>
        </article>
      `;
    })
    .join("");
}

function renderExamples() {
  const holder = document.getElementById("exampleGrid");
  const items = state.data.examples.filter((item) => includesQuery([item.title, item.context, item.explanation, item.snippet, item.tags.join(" "), item.level], state.query));

  if (!items.length) {
    holder.innerHTML = '<div class="empty">Nenhum exemplo encontrado para a busca atual.</div>';
    return;
  }

  holder.innerHTML = items
    .map((item) => {
      const key = `example:${item.id}`;
      const active = state.favorites.has(key);
      const codeId = `snippet-${item.id}`;
      return `
        <article class="card">
          <span class="type-badge pratica">${escapeHtml(item.level)}</span>
          <h3>${highlightText(item.title, state.query)}</h3>
          <p><strong>Cenário:</strong> ${highlightText(item.context, state.query)}</p>
          <p class="meta">${highlightText(item.explanation, state.query)}</p>
          <pre class="code-block" id="${codeId}">${escapeHtml(item.snippet)}</pre>
          <div class="actions-row">
            <button class="icon-btn copy-snippet" type="button" data-copy-target="${codeId}"><i class="fa-regular fa-copy"></i> Copiar snippet</button>
            <button class="icon-btn favorite ${active ? "active" : ""}" type="button" data-favorite-type="example" data-favorite-id="${item.id}">
              <i class="fa-${active ? "solid" : "regular"} fa-star"></i> Favoritar
            </button>
          </div>
        </article>
      `;
    })
    .join("");
}

function renderErrorAccordion() {
  const holder = document.getElementById("errorAccordion");
  const items = state.data.errors.filter((item) => includesQuery([item.message, item.cause, item.fix, item.tip, item.tags.join(" ")], state.query));

  if (!items.length) {
    holder.innerHTML = '<div class="empty">Nenhum erro encontrado para essa busca.</div>';
    return;
  }

  holder.innerHTML = items
    .map((item) => `
      <article class="accordion-item" data-accordion-item>
        <button type="button" data-accordion-toggle>
          <div>
            <h3>${highlightText(item.message, state.query)}</h3>
            <p class="sub">Causa provável: ${highlightText(item.cause, state.query)}</p>
          </div>
          <i class="fa-solid fa-chevron-down chevron"></i>
        </button>
        <div class="accordion-content">
          <div class="accordion-content-inner">
            <p><strong>Como corrigir:</strong> ${highlightText(item.fix, state.query)}</p>
            <p><strong>Prevenção:</strong> ${highlightText(item.tip, state.query)}</p>
            <p class="meta">Severidade: ${escapeHtml(item.severity || "media")} | Tags: ${highlightText(item.tags.join(" | "), state.query)}</p>
          </div>
        </div>
      </article>
    `)
    .join("");
}

function renderLibraryCategorySelect() {
  const select = document.getElementById("libraryCategory");
  const categories = ["todos", ...new Set(state.data.library.map((item) => item.category))];

  select.innerHTML = categories
    .map((category) => {
      const label = category === "todos" ? "Todas as categorias" : category;
      const selected = category === state.selectedLibraryCategory ? "selected" : "";
      return `<option value="${escapeHtml(category)}" ${selected}>${escapeHtml(label)}</option>`;
    })
    .join("");
}

function renderLibraryAccordion() {
  const holder = document.getElementById("libraryAccordion");
  const items = state.data.library.filter((item) => {
    const categoryMatch = state.selectedLibraryCategory === "todos" || item.category === state.selectedLibraryCategory;
    const globalQueryMatch = includesQuery([item.name, item.summary, item.details, item.usage, item.tags.join(" "), item.category], state.query);
    const localQueryMatch = includesQuery([item.name, item.summary, item.details, item.usage, item.tags.join(" "), item.category], state.libraryQuery);
    return categoryMatch && globalQueryMatch && localQueryMatch;
  });

  if (!items.length) {
    holder.innerHTML = '<div class="empty">Nenhum item encontrado na biblioteca com os filtros atuais.</div>';
    return;
  }

  holder.innerHTML = items
    .map((item) => {
      const key = `library:${item.id}`;
      const active = state.favorites.has(key);
      return `
        <article class="accordion-item" data-accordion-item>
          <button type="button" data-accordion-toggle>
            <div>
              <h3>${highlightText(item.name, state.query || state.libraryQuery)}</h3>
              <p class="sub">${escapeHtml(item.category)} · ${highlightText(item.summary, state.query || state.libraryQuery)}</p>
            </div>
            <i class="fa-solid fa-chevron-down chevron"></i>
          </button>
          <div class="accordion-content">
            <div class="accordion-content-inner">
              <p>${highlightText(item.details, state.query || state.libraryQuery)}</p>
              <p><strong>Exemplo:</strong> <code>${escapeHtml(item.usage)}</code></p>
              <div class="actions-row">
                <span class="pill">${escapeHtml(item.tags[0])}</span>
                <button class="icon-btn favorite ${active ? "active" : ""}" type="button" data-favorite-type="library" data-favorite-id="${item.id}">
                  <i class="fa-${active ? "solid" : "regular"} fa-star"></i> Favoritar
                </button>
              </div>
            </div>
          </div>
        </article>
      `;
    })
    .join("");
}

function renderTemplateLevelFilter() {
  const select = document.getElementById("templateLevelFilter");
  const levels = ["todos", ...new Set(state.data.templates.map((item) => item.level))];
  select.innerHTML = levels
    .map((level) => {
      const label = level === "todos" ? "Todos os níveis" : level;
      const selected = level === state.selectedTemplateLevel ? "selected" : "";
      return `<option value="${escapeHtml(level)}" ${selected}>${escapeHtml(label)}</option>`;
    })
    .join("");
}

function renderTemplates() {
  const holder = document.getElementById("templateGrid");
  const items = state.data.templates.filter((item) => {
    const levelMatch = state.selectedTemplateLevel === "todos" || item.level === state.selectedTemplateLevel;
    const queryMatch = includesQuery([item.name, item.domain, item.description, item.tags.join(" "), item.level], state.query);
    return levelMatch && queryMatch;
  });

  if (!items.length) {
    holder.innerHTML = '<div class="empty">Nenhum template encontrado para esse filtro.</div>';
    return;
  }

  holder.innerHTML = items
    .map((item) => {
      const key = `template:${item.id}`;
      const active = state.favorites.has(key);
      return `
        <article class="card">
          <span class="type-badge pratica">${escapeHtml(item.level)}</span>
          <h3>${highlightText(item.name, state.query)}</h3>
          <p>${highlightText(item.description, state.query)}</p>
          <p class="meta">Domínio: ${escapeHtml(item.domain)} | Tags: ${escapeHtml(item.tags.join(" | "))}</p>
          <div class="actions-row">
            <a class="icon-btn" href="${escapeHtml(item.file)}" download data-template-download="${item.id}"><i class="fa-solid fa-file-arrow-down"></i> Baixar .fr3</a>
            <button class="icon-btn favorite ${active ? "active" : ""}" type="button" data-favorite-type="template" data-favorite-id="${item.id}">
              <i class="fa-${active ? "solid" : "regular"} fa-star"></i> Favoritar
            </button>
          </div>
        </article>
      `;
    })
    .join("");
}
function renderDiagnosisSelectors() {
  const symptomSelect = document.getElementById("diagSymptom");
  const contextSelect = document.getElementById("diagContext");

  symptomSelect.innerHTML = [
    '<option value="todos">Todos os sintomas</option>',
    ...state.data.diagnosis.symptoms.map((item) => `<option value="${escapeHtml(item.id)}" ${state.selectedSymptom === item.id ? "selected" : ""}>${escapeHtml(item.label)}</option>`)
  ].join("");

  contextSelect.innerHTML = [
    '<option value="todos">Todos os contextos</option>',
    ...state.data.diagnosis.contexts.map((item) => `<option value="${escapeHtml(item.id)}" ${state.selectedContext === item.id ? "selected" : ""}>${escapeHtml(item.label)}</option>`)
  ].join("");
}

function renderDiagnosisResults() {
  const holder = document.getElementById("diagnosisResults");
  const rules = state.data.diagnosis.rules.filter((rule) => {
    const symptomMatch = state.selectedSymptom === "todos" || rule.symptom === state.selectedSymptom;
    const contextMatch = state.selectedContext === "todos" || rule.context === state.selectedContext;
    const queryMatch = includesQuery([rule.title, rule.description, rule.steps.join(" ")], state.query);
    return symptomMatch && contextMatch && queryMatch;
  });

  if (!rules.length) {
    holder.innerHTML = '<div class="empty">Nenhum diagnóstico para os filtros atuais.</div>';
    return;
  }

  holder.innerHTML = rules
    .map((rule) => {
      const relatedErrors = state.data.errors.filter((error) => rule.errorRefs.includes(error.id));
      const relatedLabel = relatedErrors.length
        ? relatedErrors.map((error) => `<span class="pill">${escapeHtml(error.message)}</span>`).join(" ")
        : '<span class="pill">Sem erro específico vinculado</span>';
      return `
        <article class="card">
          <h3>${highlightText(rule.title, state.query)}</h3>
          <p>${highlightText(rule.description, state.query)}</p>
          <ol class="list-clean">
            ${rule.steps.map((step) => `<li>${highlightText(step, state.query)}</li>`).join("")}
          </ol>
          <div class="tag-list">${relatedLabel}</div>
        </article>
      `;
    })
    .join("");
}

function renderTracks() {
  const holder = document.getElementById("trackGrid");
  const tracks = state.data.tracks;

  const totalSteps = tracks.reduce((sum, track) => sum + track.steps.length, 0);
  const doneSteps = tracks.reduce(
    (sum, track) => sum + track.steps.filter((step) => state.trackProgress.has(step.id)).length,
    0
  );
  const progress = totalSteps ? Math.round((doneSteps / totalSteps) * 100) : 0;
  document.getElementById("trackProgressSummary").textContent = `${progress}% concluído`;

  holder.innerHTML = tracks
    .map((track) => {
      const done = track.steps.filter((step) => state.trackProgress.has(step.id)).length;
      const pct = Math.round((done / track.steps.length) * 100);
      return `
        <article class="card track-card">
          <div class="card-head">
            <span class="icon-pill"><i class="fa-solid ${track.icon}"></i></span>
            <span class="pill">${done}/${track.steps.length}</span>
          </div>
          <h3>${escapeHtml(track.title)}</h3>
          <p>${escapeHtml(track.description)}</p>
          <div class="progress-wrap"><span style="width:${pct}%"></span></div>
          <ul class="track-steps">
            ${track.steps
              .map(
                (step) => `
              <li>
                <label>
                  <input type="checkbox" data-track-step="${step.id}" ${state.trackProgress.has(step.id) ? "checked" : ""} />
                  <span><strong>${escapeHtml(step.title)}</strong> · ${escapeHtml(step.minutes)} min</span>
                </label>
                <a href="${step.target}" class="meta">Abrir</a>
              </li>
            `
              )
              .join("")}
          </ul>
        </article>
      `;
    })
    .join("");
}

function renderTopicFilter() {
  const select = document.getElementById("topicFilter");
  select.innerHTML = Object.entries(TOPIC_CONFIG)
    .map(([value, label]) => `<option value="${value}" ${state.selectedTopic === value ? "selected" : ""}>${label}</option>`)
    .join("");
}

function renderTagFilters() {
  const holder = document.getElementById("tagFilters");
  const dynamicTags = buildSearchSource().flatMap((item) => item.tags || []).map((tag) => String(tag).toLowerCase());
  const uniqueTags = ["todos", ...Array.from(new Set([...FIXED_TAGS, ...dynamicTags])).slice(0, 28)];

  holder.innerHTML = uniqueTags
    .map((tag) => `<button class="filter-chip ${state.selectedTag === tag ? "active" : ""}" type="button" data-tag-filter="${escapeHtml(tag)}">${escapeHtml(tag === "todos" ? "Todas as tags" : tag)}</button>`)
    .join("");
}

function renderSearchResults() {
  const holder = document.getElementById("searchResults");
  const summary = document.getElementById("searchSummary");
  const source = buildSearchSource();

  const filtered = source.filter((item) => {
    const topicMatch = state.selectedTopic === "todos" || item.topic === state.selectedTopic;
    const tagMatch = state.selectedTag === "todos" || (item.tags || []).map((tag) => normalize(tag)).includes(normalize(state.selectedTag));
    if (!topicMatch || !tagMatch) return false;
    if (!state.query) return true;
    return includesQuery([item.title, item.text, (item.tags || []).join(" "), item.topic], state.query);
  });

  const ordered = state.query
    ? filtered
        .map((item) => ({ ...item, score: scoreSearchItem(item, state.query) }))
        .sort((a, b) => b.score - a.score || a.title.localeCompare(b.title, "pt-BR"))
    : filtered.sort((a, b) => a.title.localeCompare(b.title, "pt-BR")).slice(0, 14);

  summary.textContent = `${ordered.length} resultado(s) encontrado(s)`;

  if (!ordered.length) {
    holder.innerHTML = '<div class="empty">Nenhum conteúdo encontrado. Tente outra tag ou termo.</div>';
    return;
  }

  holder.innerHTML = ordered
    .map(
      (item) => `
      <article class="card">
        <div class="card-head">
          <span class="pill"><i class="fa-solid ${ICON_BY_TOPIC[item.topic] || "fa-circle-info"}"></i> ${escapeHtml(TOPIC_CONFIG[item.topic] || item.topic)}</span>
          ${state.query ? `<span class="pill">Relevância ${scoreSearchItem(item, state.query)}</span>` : ""}
        </div>
        <h3>${highlightText(item.title, state.query)}</h3>
        <p>${highlightText(item.text, state.query)}</p>
        <div class="actions-row">
          <span class="pill">${escapeHtml((item.tags || ["geral"])[0])}</span>
          <a class="icon-btn" href="${item.link}"><i class="fa-solid fa-arrow-up-right-from-square"></i> Abrir seção</a>
        </div>
      </article>
    `
    )
    .join("");
}

function renderGlossary() {
  const holder = document.getElementById("glossaryGrid");
  const items = state.data.glossary.filter((item) => includesQuery([item.term, item.meaning, item.tags.join(" ")], state.query));

  if (!items.length) {
    holder.innerHTML = '<div class="empty">Nenhum termo encontrado no glossário.</div>';
    return;
  }

  holder.innerHTML = items
    .map(
      (item) => `
      <article class="card">
        <h3>${highlightText(item.term, state.query)}</h3>
        <p>${highlightText(item.meaning, state.query)}</p>
        <p class="meta">Tags: ${highlightText(item.tags.join(" | "), state.query)}</p>
      </article>
    `
    )
    .join("");
}

function buildFavoriteCatalog() {
  const map = new Map();
  state.data.tips.forEach((item) => map.set(`tip:${item.id}`, { type: "Dica", title: item.title, description: item.text, link: "#dicas" }));
  state.data.examples.forEach((item) => map.set(`example:${item.id}`, { type: "Exemplo", title: item.title, description: item.context, link: "#exemplos" }));
  state.data.library.forEach((item) => map.set(`library:${item.id}`, { type: "Biblioteca", title: item.name, description: item.summary, link: "#biblioteca" }));
  state.data.templates.forEach((item) => map.set(`template:${item.id}`, { type: "Template", title: item.name, description: item.description, link: "#templates" }));
  state.favoriteCatalog = map;
}

function renderFavorites() {
  const holder = document.getElementById("favoritesGrid");
  const items = Array.from(state.favorites)
    .map((key) => state.favoriteCatalog.get(key))
    .filter(Boolean);

  if (!items.length) {
    holder.innerHTML = '<div class="empty">Nenhum favorito ainda. Use o botão "Favoritar" para montar seu atalho pessoal.</div>';
    return;
  }

  holder.innerHTML = items
    .map(
      (item) => `
      <article class="card">
        <span class="type-badge pratica">${escapeHtml(item.type)}</span>
        <h3>${escapeHtml(item.title)}</h3>
        <p>${escapeHtml(item.description)}</p>
        <div class="actions-row"><a class="icon-btn" href="${item.link}"><i class="fa-solid fa-arrow-up-right-from-square"></i> Ver conteúdo</a></div>
      </article>
    `
    )
    .join("");
}
function renderCommunityFeatured() {
  const holder = document.getElementById("communityFeaturedGrid");
  holder.innerHTML = state.data.communityFeatured
    .map(
      (item) => `
      <article class="card">
        <span class="type-badge truque">${escapeHtml(item.category)}</span>
        <h3>${escapeHtml(item.title)}</h3>
        <p>${escapeHtml(item.text)}</p>
        <pre class="code-block">${escapeHtml(item.snippet)}</pre>
        <p class="meta">Fonte: ${escapeHtml(item.author)}</p>
      </article>
    `
    )
    .join("");
}

function renderCommunityUser() {
  const holder = document.getElementById("communityUserGrid");
  if (!state.communityUser.length) {
    holder.innerHTML = '<div class="empty">Nenhuma sugestão enviada neste navegador ainda.</div>';
    return;
  }

  holder.innerHTML = state.communityUser
    .slice()
    .reverse()
    .map(
      (item) => `
      <article class="card">
        <span class="type-badge pratica">${escapeHtml(item.category)}</span>
        <h3>${escapeHtml(item.title)}</h3>
        <p>${escapeHtml(item.text)}</p>
        ${item.snippet ? `<pre class="code-block">${escapeHtml(item.snippet)}</pre>` : ""}
        <p class="meta">Enviado em ${escapeHtml(item.date)}</p>
      </article>
    `
    )
    .join("");
}

function renderChangelog() {
  const holder = document.getElementById("changelogTimeline");
  const items = state.data.changelog.slice().sort((a, b) => b.date.localeCompare(a.date));

  document.getElementById("currentVersion").textContent = `Versão ${items[0]?.version || "--"}`;

  holder.innerHTML = items
    .map(
      (entry) => `
      <article class="timeline-item">
        <h3>${escapeHtml(entry.version)}</h3>
        <p class="meta">${escapeHtml(entry.date)}</p>
        <ul class="list-clean">
          ${entry.highlights.map((line) => `<li>${escapeHtml(line)}</li>`).join("")}
        </ul>
      </article>
    `
    )
    .join("");
}

function renderAnalytics() {
  const holder = document.getElementById("analyticsCards");
  const analytics = state.analytics;
  const cards = [
    { label: "Visitas", value: analytics.visits },
    { label: "Buscas", value: analytics.searches },
    { label: "Favoritos marcados", value: analytics.favorites },
    { label: "Downloads de template", value: analytics.downloads },
    { label: "Diagnósticos executados", value: analytics.diagnosisRuns },
    { label: "Sugestões enviadas", value: analytics.submissions },
    { label: "Links compartilhados", value: analytics.shares },
    { label: "Passos de trilha marcados", value: analytics.trackChecks }
  ];

  holder.innerHTML = cards
    .map(
      (item) => `
      <article class="card metric-card">
        <h3>${item.value}</h3>
        <p>${escapeHtml(item.label)}</p>
      </article>
    `
    )
    .join("");

  const topSearches = Object.entries(analytics.searchTerms || {})
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8);

  document.getElementById("topSearches").innerHTML = topSearches.length
    ? topSearches.map(([term, count]) => `<span class="pill">${escapeHtml(term)} · ${count}</span>`).join("")
    : '<span class="pill">Sem buscas registradas ainda</span>';
}

function renderSuggestions() {
  const box = document.getElementById("searchSuggestions");
  const q = state.query.trim();
  if (q.length < 2) {
    box.innerHTML = "";
    box.classList.remove("show");
    state.suggestionItems = [];
    return;
  }

  const source = buildSearchSource();
  const suggestions = source
    .filter((item) => includesQuery([item.title, item.text, (item.tags || []).join(" ")], q))
    .map((item) => ({ ...item, score: scoreSearchItem(item, q) }))
    .sort((a, b) => b.score - a.score || a.title.localeCompare(b.title, "pt-BR"));

  const unique = [];
  const seen = new Set();
  for (const item of suggestions) {
    const key = normalize(item.title);
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(item);
    if (unique.length === 7) break;
  }

  state.suggestionItems = unique;

  if (!unique.length) {
    box.innerHTML = "";
    box.classList.remove("show");
    return;
  }

  box.innerHTML = unique
    .map((item) => `<button type="button" data-suggestion-query="${escapeHtml(item.title)}"><strong>${highlightText(item.title, q)}</strong><span>${escapeHtml(TOPIC_CONFIG[item.topic] || item.topic)}</span></button>`)
    .join("");

  box.classList.add("show");
}

function applyQuery(value) {
  state.query = value || "";
  syncSearchInputs();
  renderAll();
}

function copyToClipboard(text, onSuccessLabel, button) {
  navigator.clipboard
    .writeText(text)
    .then(() => {
      const original = button.innerHTML;
      button.innerHTML = `<i class="fa-solid fa-check"></i> ${onSuccessLabel}`;
      setTimeout(() => {
        button.innerHTML = original;
      }, 1400);
    })
    .catch(() => {
      const original = button.innerHTML;
      button.innerHTML = '<i class="fa-solid fa-xmark"></i> Sem permissão';
      setTimeout(() => {
        button.innerHTML = original;
      }, 1400);
    });
}

function toggleFavorite(type, id) {
  const key = `${type}:${id}`;
  if (state.favorites.has(key)) {
    state.favorites.delete(key);
  } else {
    state.favorites.add(key);
    trackEvent("favorite");
  }
  saveStorage(STORAGE_KEYS.favorites, Array.from(state.favorites));
  renderAll();
}

function toggleAccordion(button) {
  const item = button.closest("[data-accordion-item]");
  if (!item) return;
  const content = item.querySelector(".accordion-content");
  const isOpen = item.classList.contains("open");

  if (isOpen) {
    item.classList.remove("open");
    content.style.maxHeight = "0px";
    return;
  }

  item.classList.add("open");
  content.style.maxHeight = `${content.scrollHeight}px`;
  trackEvent("accordion");
}

function runDiagnosis() {
  renderDiagnosisResults();
  trackEvent("diagnosis");
  renderAnalytics();
}

function updateOfflineStatus() {
  const node = document.getElementById("offlineStatus");
  if (!node) return;
  node.textContent = navigator.onLine ? "Status offline: online" : "Status offline: modo offline ativo";
}

function renderAll() {
  renderStats();
  renderCallouts();
  renderSearchHistory();
  renderHeroCategoryButtons();
  renderCategoryCards();
  renderTipFilters();
  renderTips();
  renderExamples();
  renderErrorAccordion();
  renderLibraryCategorySelect();
  renderLibraryAccordion();
  renderTemplateLevelFilter();
  renderTemplates();
  renderDiagnosisSelectors();
  renderDiagnosisResults();
  renderTracks();
  renderTopicFilter();
  renderTagFilters();
  renderSearchResults();
  renderGlossary();
  renderFavorites();
  renderCommunityFeatured();
  renderCommunityUser();
  renderChangelog();
  renderAnalytics();
  renderSuggestions();
  updateUrlState();
}
function bindEvents() {
  const globalSearch = document.getElementById("globalSearch");
  const quickSearch = document.getElementById("quickSearch");
  const librarySearch = document.getElementById("librarySearch");

  globalSearch.addEventListener("input", (event) => {
    applyQuery(event.target.value);
  });

  quickSearch.addEventListener("input", (event) => {
    applyQuery(event.target.value);
  });

  [globalSearch, quickSearch].forEach((input) => {
    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        saveSearchHistory(state.query);
        trackEvent("search", { term: state.query });
        renderSearchHistory();
        renderAnalytics();
        document.getElementById("searchSuggestions").classList.remove("show");
      }
    });
  });

  librarySearch.addEventListener("input", (event) => {
    state.libraryQuery = event.target.value;
    renderAll();
  });

  document.getElementById("libraryCategory").addEventListener("change", (event) => {
    state.selectedLibraryCategory = event.target.value;
    trackEvent("filter");
    renderAll();
  });

  document.getElementById("templateLevelFilter").addEventListener("change", (event) => {
    state.selectedTemplateLevel = event.target.value;
    trackEvent("filter");
    renderAll();
  });

  document.getElementById("topicFilter").addEventListener("change", (event) => {
    state.selectedTopic = event.target.value;
    trackEvent("filter");
    renderAll();
  });

  document.getElementById("diagSymptom").addEventListener("change", (event) => {
    state.selectedSymptom = event.target.value;
    renderDiagnosisResults();
  });

  document.getElementById("diagContext").addEventListener("change", (event) => {
    state.selectedContext = event.target.value;
    renderDiagnosisResults();
  });

  document.getElementById("runDiagnosis").addEventListener("click", () => {
    runDiagnosis();
  });

  document.getElementById("clearFavorites").addEventListener("click", () => {
    state.favorites.clear();
    saveStorage(STORAGE_KEYS.favorites, []);
    renderAll();
  });

  document.getElementById("clearSearchState").addEventListener("click", () => {
    state.query = "";
    state.selectedTopic = "todos";
    state.selectedTag = "todos";
    state.selectedTipType = "todos";
    state.selectedLibraryCategory = "todos";
    state.libraryQuery = "";
    state.selectedTemplateLevel = "todos";
    syncSearchInputs();
    librarySearch.value = "";
    renderAll();
  });

  document.getElementById("shareStateBtn").addEventListener("click", (event) => {
    const button = event.currentTarget;
    copyToClipboard(window.location.href, "Link copiado", button);
    trackEvent("share");
    renderAnalytics();
  });

  document.getElementById("communityForm").addEventListener("submit", (event) => {
    event.preventDefault();

    const title = document.getElementById("communityTitle").value.trim();
    const category = document.getElementById("communityCategory").value;
    const text = document.getElementById("communityText").value.trim();
    const snippet = document.getElementById("communitySnippet").value.trim();

    state.communityUser.push({
      id: `local-${Date.now()}`,
      title,
      category,
      text,
      snippet,
      date: new Date().toLocaleDateString("pt-BR")
    });

    saveStorage(STORAGE_KEYS.community, state.communityUser);
    trackEvent("submission");
    renderCommunityUser();
    renderAnalytics();
    event.target.reset();
  });

  window.addEventListener("online", updateOfflineStatus);
  window.addEventListener("offline", updateOfflineStatus);

  document.addEventListener("change", (event) => {
    const checkbox = event.target.closest("[data-track-step]");
    if (!checkbox) return;

    const stepId = checkbox.dataset.trackStep;
    if (checkbox.checked) {
      state.trackProgress.add(stepId);
      trackEvent("track");
    } else {
      state.trackProgress.delete(stepId);
    }

    saveStorage(STORAGE_KEYS.trackProgress, Array.from(state.trackProgress));
    renderTracks();
    renderAnalytics();
  });

  document.addEventListener("click", (event) => {
    const tipFilterButton = event.target.closest("[data-tip-filter]");
    if (tipFilterButton) {
      state.selectedTipType = tipFilterButton.dataset.tipFilter || "todos";
      trackEvent("filter");
      renderAll();
      return;
    }

    const presetQueryButton = event.target.closest("[data-preset-query]");
    if (presetQueryButton) {
      const query = presetQueryButton.dataset.presetQuery || "";
      applyQuery(query);
      saveSearchHistory(query);
      trackEvent("search", { term: query });
      renderSearchHistory();
      renderAnalytics();
      const target = presetQueryButton.dataset.target;
      if (target) document.querySelector(target)?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }

    const historyButton = event.target.closest("[data-history-query]");
    if (historyButton) {
      const query = historyButton.dataset.historyQuery || "";
      applyQuery(query);
      trackEvent("search", { term: query });
      renderAnalytics();
      return;
    }

    const suggestionButton = event.target.closest("[data-suggestion-query]");
    if (suggestionButton) {
      const query = suggestionButton.dataset.suggestionQuery || "";
      applyQuery(query);
      saveSearchHistory(query);
      trackEvent("search", { term: query });
      renderSearchHistory();
      renderAnalytics();
      document.getElementById("searchSuggestions").classList.remove("show");
      return;
    }

    const tagButton = event.target.closest("[data-tag-filter]");
    if (tagButton) {
      state.selectedTag = tagButton.dataset.tagFilter || "todos";
      trackEvent("filter");
      renderAll();
      return;
    }

    const favoriteButton = event.target.closest("[data-favorite-type][data-favorite-id]");
    if (favoriteButton) {
      const type = favoriteButton.dataset.favoriteType;
      const id = favoriteButton.dataset.favoriteId;
      if (type && id) toggleFavorite(type, id);
      return;
    }

    const copySnippetButton = event.target.closest("[data-copy-target]");
    if (copySnippetButton) {
      const targetId = copySnippetButton.dataset.copyTarget;
      const target = document.getElementById(targetId);
      if (target) copyToClipboard(target.textContent || "", "Copiado", copySnippetButton);
      return;
    }

    const accordionButton = event.target.closest("[data-accordion-toggle]");
    if (accordionButton) {
      toggleAccordion(accordionButton);
      return;
    }

    const templateDownload = event.target.closest("[data-template-download]");
    if (templateDownload) {
      trackEvent("download");
      renderAnalytics();
      return;
    }
  });

  document.addEventListener("click", (event) => {
    const clickedInsideSuggestions = event.target.closest(".search-with-autocomplete");
    if (!clickedInsideSuggestions) {
      document.getElementById("searchSuggestions").classList.remove("show");
    }
  });
}

function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) {
    return;
  }
  navigator.serviceWorker.register("sw.js").catch(() => {});
}

function initializeAnalyticsVisit() {
  state.analytics.visits += 1;
  saveStorage(STORAGE_KEYS.analytics, state.analytics);
}

function hydrateFavoriteCatalog() {
  buildFavoriteCatalog();
  const validKeys = new Set(state.favoriteCatalog.keys());
  state.favorites = new Set(Array.from(state.favorites).filter((key) => validKeys.has(key)));
  saveStorage(STORAGE_KEYS.favorites, Array.from(state.favorites));
}

function wireInitialInputs() {
  syncSearchInputs();
  document.getElementById("librarySearch").value = state.libraryQuery;
}

async function initialize() {
  try {
    loadStateFromUrl();
    await loadData();
    hydrateFavoriteCatalog();
    initializeAnalyticsVisit();
    wireInitialInputs();
    renderAll();
    bindEvents();
    registerServiceWorker();
    updateOfflineStatus();
  } catch (error) {
    showLoadError();
    console.error(error);
  }
}

initialize();
