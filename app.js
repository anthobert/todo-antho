// DEBUG
console.log("APP JS LOADED");

// CONFIG
const STORAGE_KEY = "todo-state-v1";

const LIST_TEMPLATES = [
  {
    title: "Courses de base",
    items: ["Pain", "Lait", "Œufs", "Pâtes", "Fruits"],
  },
  {
    title: "Week-end à la mer",
    items: [
      "Serviette",
      "Maillot de bain",
      "Crème solaire",
      "Lunettes de soleil",
      "Chargeur téléphone",
    ],
  },
  {
    title: "Anniversaire",
    items: [
      "Acheter le gâteau",
      "Préparer les boissons",
      "Envoyer les invitations",
      "Décorer la salle",
      "Préparer la musique",
    ],
  },
  {
    title: "Vacances",
    items: [
      "Passeport / papiers",
      "Chargeurs",
      "Vêtements",
      "Trousse de toilette",
      "Réservations",
    ],
  },
];

// STATE
let state = {
  userName: "Anthony",
  inbox: [],
  lists: [],
  currentView: "home",
  currentListId: null,
};

let createDraft = [];

// ELEMENTS
let els = {};

// UTIL
const uid = () =>
  window.crypto?.randomUUID
    ? window.crypto.randomUUID()
    : `id-${Date.now().toString(16)}-${Math.random().toString(16).slice(2)}`;
const now = () => Date.now();
const formatDateTimeFR = () => {
  const date = new Intl.DateTimeFormat("fr-FR", {
    weekday: "long",
    day: "2-digit",
    month: "long",
  }).format(new Date());
  const time = new Intl.DateTimeFormat("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date());
  return `${date} • ${time}`;
};

// STORAGE
const loadState = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      state = {
        userName: parsed.userName || "Anthony",
        inbox: Array.isArray(parsed.inbox) ? parsed.inbox : [],
        lists: Array.isArray(parsed.lists) ? parsed.lists : [],
        currentView: parsed.currentView === "list" ? "list" : "home",
        currentListId: parsed.currentListId || null,
      };
      return;
    }
  } catch {
    // ignore
  }
};

const saveState = () => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
};

// HELPERS
const getCurrentList = () =>
  state.lists.find((l) => l.id === state.currentListId);

const parseLines = (text, allowSections) => {
  const lines = text.split(/\r?\n/);
  const items = [];
  let offset = 0;

  lines.forEach((line) => {
    const trimmed = line.trim();
    if (!trimmed) return;

    if (/^#{1,2}\s+/.test(trimmed)) {
      if (!allowSections) return;
      const title = trimmed.replace(/^#{1,2}\s+/, "").trim();
      if (!title) return;
      items.push({
        id: uid(),
        type: "section",
        text: title,
        createdAt: now() + offset++,
      });
      return;
    }

    let textValue = trimmed;
    let done = false;

    const mdMatch = trimmed.match(/^\[(x| )\]\s+/i);
    if (mdMatch) {
      done = mdMatch[1].toLowerCase() === "x";
      textValue = trimmed.replace(/^\[(x| )\]\s+/i, "");
    } else if (/^[-*]\s+/.test(trimmed)) {
      textValue = trimmed.replace(/^[-*]\s+/, "");
    } else if (/^\d+[.)]\s+/.test(trimmed)) {
      textValue = trimmed.replace(/^\d+[.)]\s+/, "");
    }

    if (!textValue.trim()) return;
    items.push({
      id: uid(),
      type: "task",
      text: textValue.trim(),
      done,
      createdAt: now() + offset++,
    });
  });

  return items;
};

const sortItems = (items) =>
  items.slice().sort((a, b) => {
    const aDone = a.type === "task" && a.done ? 1 : 0;
    const bDone = b.type === "task" && b.done ? 1 : 0;
    if (aDone !== bDone) return aDone - bDone;
    return (a.createdAt || 0) - (b.createdAt || 0);
  });

const withTapGuard = (button, action, delay = 300) => {
  if (!button) return;
  button.addEventListener("click", (event) => {
    if (button.disabled) return;
    button.disabled = true;
    button.classList.add("btn-loading");
    try {
      action(event);
    } finally {
      window.setTimeout(() => {
        button.disabled = false;
        button.classList.remove("btn-loading");
      }, delay);
    }
  });
};

const buildTemplateItems = (items) =>
  items.map((text, index) => ({
    id: uid(),
    type: "task",
    text,
    done: false,
    createdAt: now() + index,
  }));

const openTemplateModal = () => {
  if (!els.templateModal) return;
  els.templateModal.hidden = false;
};

const closeTemplateModal = () => {
  if (!els.templateModal) return;
  els.templateModal.hidden = true;
};

const renderTemplateButtons = () => {
  if (!els.templateList) return;
  els.templateList.innerHTML = "";
  LIST_TEMPLATES.forEach((template) => {
    const button = document.createElement("button");
    button.className = "btn ghost";
    button.type = "button";
    button.textContent = template.title;
    button.addEventListener("click", () => {
      els.newListTitle.value = template.title;
      createDraft = buildTemplateItems(template.items);
      renderCreatePreview();
      closeTemplateModal();
    });
    els.templateList.appendChild(button);
  });
};

// DICTATION
const SpeechRecognition =
  window.SpeechRecognition || window.webkitSpeechRecognition;
let recognition = null;
let dictationState = {
  active: false,
  target: null,
  statusEl: null,
  startBtn: null,
  stopBtn: null,
  pulseEl: null,
};

const applyVoiceCommands = (text) => {
  let result = text;
  result = result.replace(/\bnouvelle ligne\b/gi, "\n");
  result = result.replace(/\bvirgule\b/gi, ",");
  result = result.replace(/\bpoint\b/gi, ".");
  return result;
};

const stopDictation = (message = "Dictée arrêtée.") => {
  if (recognition) recognition.stop();
  if (dictationState.startBtn) dictationState.startBtn.hidden = false;
  if (dictationState.stopBtn) dictationState.stopBtn.hidden = true;
  if (dictationState.pulseEl) dictationState.pulseEl.hidden = true;
  if (dictationState.statusEl) dictationState.statusEl.textContent = message;
  dictationState.active = false;
};

const setupDictation = (startBtn, stopBtn, statusEl, targetTextarea, pulseEl) => {
  if (!startBtn || !stopBtn || !statusEl || !targetTextarea) return;
  if (!SpeechRecognition) {
    startBtn.disabled = true;
    statusEl.textContent = "Dictée non supportée sur ce navigateur.";
    return;
  }

  startBtn.disabled = false;
  statusEl.textContent = "";

  startBtn.addEventListener("click", () => {
    try {
      recognition = new SpeechRecognition();
      recognition.lang = "fr-FR";
      recognition.continuous = true;
      recognition.interimResults = true;

      dictationState = {
        active: true,
        target: targetTextarea,
        statusEl,
        startBtn,
        stopBtn,
        pulseEl,
      };

      statusEl.textContent = "Écoute en cours...";
      startBtn.hidden = true;
      stopBtn.hidden = false;
      if (pulseEl) pulseEl.hidden = false;

      recognition.onresult = (event) => {
        let finalText = "";
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const res = event.results[i];
          if (res.isFinal) finalText += res[0].transcript;
        }
        if (finalText) {
          const processed = applyVoiceCommands(finalText.trim());
          const prefix = dictationState.target.value.length ? " " : "";
          dictationState.target.value += `${prefix}${processed}`;
          dictationState.target.focus();
        }
      };

      recognition.onerror = (event) => {
        const msg =
          event.error === "not-allowed"
            ? "Permission micro refusée."
            : event.error === "no-speech"
            ? "Aucune voix détectée."
            : "Erreur de dictée.";
        statusEl.textContent = msg;
      };

      recognition.onend = () => {
        if (dictationState.startBtn) dictationState.startBtn.hidden = false;
        if (dictationState.stopBtn) dictationState.stopBtn.hidden = true;
        if (dictationState.pulseEl) dictationState.pulseEl.hidden = true;
        if (
          dictationState.statusEl &&
          dictationState.statusEl.textContent === "Écoute en cours..."
        ) {
          dictationState.statusEl.textContent = "Dictée arrêtée.";
        }
        dictationState.active = false;
      };

      recognition.start();
    } catch {
      statusEl.textContent = "Dictée indisponible.";
      startBtn.hidden = false;
      stopBtn.hidden = true;
    }
  });

  stopBtn.addEventListener("click", () => {
    stopDictation();
  });
};

const setupInboxDictation = (startBtn, statusEl, targetInput, pulseEl) => {
  if (!startBtn || !statusEl || !targetInput) return;
  if (!SpeechRecognition) {
    startBtn.disabled = true;
    statusEl.textContent = "Dictée non supportée sur ce navigateur.";
    return;
  }

  startBtn.disabled = false;
  statusEl.textContent = "";

  startBtn.addEventListener("click", () => {
    try {
      recognition = new SpeechRecognition();
      recognition.lang = "fr-FR";
      recognition.continuous = true;
      recognition.interimResults = true;

      dictationState = {
        active: true,
        target: targetInput,
        statusEl,
        startBtn,
        stopBtn: null,
        pulseEl,
      };

      statusEl.textContent = "Écoute en cours...";
      startBtn.textContent = "🎤 En cours...";
      if (pulseEl) pulseEl.hidden = false;

      recognition.onresult = (event) => {
        let finalText = "";
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const res = event.results[i];
          if (res.isFinal) finalText += res[0].transcript;
        }
        if (finalText) {
          const processed = applyVoiceCommands(finalText.trim());
          const prefix = dictationState.target.value.length ? " " : "";
          dictationState.target.value += `${prefix}${processed}`;
          dictationState.target.focus();
        }
      };

      recognition.onerror = (event) => {
        const msg =
          event.error === "not-allowed"
            ? "Permission micro refusée."
            : event.error === "no-speech"
            ? "Aucune voix détectée."
            : "Erreur de dictée.";
        statusEl.textContent = msg;
      };

      recognition.onend = () => {
        startBtn.textContent = "🎤";
        if (pulseEl) pulseEl.hidden = true;
        if (statusEl.textContent === "Écoute en cours...") {
          statusEl.textContent = "Dictée arrêtée.";
        }
        dictationState.active = false;
      };

      recognition.start();
    } catch {
      statusEl.textContent = "Dictée indisponible.";
      startBtn.textContent = "🎤";
    }
  });
};

// NAVIGATION
const showPage = (pageName) => {
  if (dictationState.active) stopDictation();
  const pages = {
    home: els.pageHome,
    create: els.pageCreate,
    list: els.pageList,
  };
  const nextPage = pages[pageName];
  if (!nextPage) return;
  Object.values(pages).forEach((page) => {
    page.classList.remove("is-active", "is-visible");
  });
  nextPage.classList.add("is-active");
  requestAnimationFrame(() => {
    nextPage.classList.add("is-visible");
  });
};

// RENDER HOME
const renderHome = () => {
  els.helloTitle.textContent = `Bonjour ${state.userName || "Anthony"}`;
  els.datetime.textContent = formatDateTimeFR();

  els.inboxList.innerHTML = "";
  const inboxSorted = sortItems(state.inbox);
  inboxSorted.forEach((task) => {
    const li = document.createElement("li");
    li.className = `item${task.done ? " done" : ""}`;
    li.classList.add("new");
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = task.done;
    checkbox.addEventListener("change", () => toggleInbox(task.id));
    const title = document.createElement("div");
    title.className = "title";
    title.textContent = task.text;
    title.addEventListener("dblclick", () => editInbox(task.id));
    const deleteBtn = document.createElement("button");
    deleteBtn.className = "delete";
    deleteBtn.textContent = "Supprimer";
    deleteBtn.addEventListener("click", () => removeInbox(task.id));
    li.append(checkbox, title, deleteBtn);
    els.inboxList.appendChild(li);
    requestAnimationFrame(() => li.classList.remove("new"));
  });
  els.inboxEmpty.hidden = state.inbox.length !== 0;

  els.listsGrid.innerHTML = "";
  state.lists.forEach((list) => {
    const card = document.createElement("div");
    card.className = "list-card";
    const title = document.createElement("h4");
    title.textContent = list.title;
    const meta = document.createElement("div");
    meta.className = "meta";
    const items = Array.isArray(list.items) ? list.items : [];
    const total = items.filter((i) => i.type === "task").length;
    const done = items.filter((i) => i.type === "task" && i.done).length;
    meta.textContent = `${done} / ${total}`;
    const progress = total > 0 ? done / total : 0;
    if (total === 0) {
      meta.classList.add("status-none");
    } else if (progress < 0.75) {
      meta.classList.add("status-low");
    } else if (progress < 1) {
      meta.classList.add("status-mid");
    } else {
      meta.classList.add("status-high");
    }
    card.append(title, meta);
    card.addEventListener("click", () => {
      state.currentListId = list.id;
      renderListPage(list.id);
      showPage("list");
    });
    els.listsGrid.appendChild(card);
  });
  els.listsEmpty.hidden = state.lists.length !== 0;
};

// CREATE PAGE
const renderCreatePreview = () => {
  els.createPreview.innerHTML = "";
  createDraft.forEach((item) => {
    const li = document.createElement("li");
    if (item.type === "section") {
      li.className = "section";
      const h4 = document.createElement("h4");
      h4.textContent = item.text;
      li.appendChild(h4);
    } else {
      li.className = `item${item.done ? " done" : ""}`;
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.checked = item.done;
      checkbox.addEventListener("change", () => {
        item.done = !item.done;
        renderCreatePreview();
      });
      const title = document.createElement("div");
      title.className = "title";
      title.textContent = item.text;
      li.append(checkbox, title);
    }
    els.createPreview.appendChild(li);
  });
  els.createPreviewEmpty.hidden = createDraft.length !== 0;
};

const resetCreatePage = () => {
  els.newListTitle.value = "";
  els.microToggle.checked = false;
  els.createItemInput.value = "";
  els.createBulkInput.value = "";
  createDraft = [];
  renderCreatePreview();
};

// LIST PAGE
const renderListPage = (listId) => {
  const list = state.lists.find((l) => l.id === listId);
  if (!list) return;

  els.listTitle.textContent = list.title;
  els.composeBlock.hidden = list.isMicro;

  els.taskList.innerHTML = "";
  const filtered = list.items.filter((item) => {
    if (item.type === "section") return true;
    if (filter === "active") return !item.done;
    if (filter === "done") return item.done;
    return true;
  });

  const sorted = sortItems(filtered);
  sorted.forEach((item) => {
    if (item.type === "section") {
      const li = document.createElement("li");
      li.className = "section";
      const h4 = document.createElement("h4");
      h4.textContent = item.text;
      const deleteBtn = document.createElement("button");
      deleteBtn.className = "delete";
      deleteBtn.textContent = "Supprimer";
      deleteBtn.addEventListener("click", () => removeItem(item.id));
      li.append(h4, deleteBtn);
      li.addEventListener("dblclick", () => editItem(item.id));
      els.taskList.appendChild(li);
      return;
    }

    const li = document.createElement("li");
    li.className = `item${item.done ? " done" : ""}`;
    li.classList.add("new");
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = item.done;
    checkbox.addEventListener("change", () => toggleItem(item.id));
    const title = document.createElement("div");
    title.className = "title";
    title.textContent = item.text;
    title.addEventListener("dblclick", () => editItem(item.id));
    const deleteBtn = document.createElement("button");
    deleteBtn.className = "delete";
    deleteBtn.textContent = "Supprimer";
    deleteBtn.addEventListener("click", () => removeItem(item.id));
    li.append(checkbox, title, deleteBtn);
    els.taskList.appendChild(li);
    requestAnimationFrame(() => li.classList.remove("new"));
  });

  els.taskEmpty.hidden = list.items.length !== 0 && filtered.length !== 0;
  const total = list.items.filter((t) => t.type === "task").length;
  const done = list.items.filter((t) => t.type === "task" && t.done).length;
  els.count.textContent = `${total} tâche(s), ${done} faite(s)`;
};

// INBOX ACTIONS
const addInbox = () => {
  const text = els.inboxInput.value.trim();
  if (!text) return;
  state.inbox.unshift({
    id: uid(),
    text,
    done: false,
    createdAt: now(),
  });
  els.inboxInput.value = "";
  els.inboxInput.focus();
  saveState();
  renderHome();
};

const toggleInbox = (id) => {
  const task = state.inbox.find((t) => t.id === id);
  if (!task) return;
  task.done = !task.done;
  saveState();
  renderHome();
};

const editInbox = (id) => {
  const task = state.inbox.find((t) => t.id === id);
  if (!task) return;
  const value = prompt("Modifier la tâche", task.text);
  if (value === null) return;
  const trimmed = value.trim();
  if (!trimmed) return;
  task.text = trimmed;
  saveState();
  renderHome();
};

const removeInbox = (id) => {
  const task = state.inbox.find((t) => t.id === id);
  if (!task) return;
  const ok = confirm(`Supprimer "${task.text}" ?`);
  if (!ok) return;
  state.inbox = state.inbox.filter((t) => t.id !== id);
  saveState();
  renderHome();
};

// LIST ACTIONS
const createList = () => {
  if (dictationState.active) stopDictation();
  const title = els.newListTitle.value.trim();
  if (!title) return;
  state.lists.unshift({
    id: uid(),
    title,
    isMicro: els.microToggle.checked,
    items: createDraft.map((item) => ({
      ...item,
      type: item.type || "task",
    })),
    createdAt: now(),
  });
  saveState();
  resetCreatePage();
  renderHome();
  showPage("home");
};

const renameList = () => {
  const list = getCurrentList();
  if (!list) return;
  const value = prompt("Renommer la liste", list.title);
  if (value === null) return;
  const trimmed = value.trim();
  if (!trimmed) return;
  list.title = trimmed;
  saveState();
  renderHome();
  renderListPage(list.id);
};

const deleteList = () => {
  const list = getCurrentList();
  if (!list) return;
  const ok = confirm(`Supprimer la liste "${list.title}" ?`);
  if (!ok) return;
  state.lists = state.lists.filter((l) => l.id !== list.id);
  saveState();
  showPage("home");
  renderHome();
};

// ITEM ACTIONS
const addItem = () => {
  const list = getCurrentList();
  if (!list) return;
  const text = els.taskInput.value.trim();
  if (!text) return;
  list.items.unshift({
    id: uid(),
    type: "task",
    text,
    done: false,
    createdAt: now(),
  });
  els.taskInput.value = "";
  els.taskInput.focus();
  saveState();
  renderListPage(list.id);
  renderHome();
};

const toggleItem = (id) => {
  const list = getCurrentList();
  if (!list) return;
  const item = list.items.find((i) => i.id === id);
  if (!item || item.type === "section") return;
  item.done = !item.done;
  saveState();
  renderListPage(list.id);
  renderHome();
};

const editItem = (id) => {
  const list = getCurrentList();
  if (!list) return;
  const item = list.items.find((i) => i.id === id);
  if (!item) return;
  const label =
    item.type === "section" ? "Modifier la section" : "Modifier la tâche";
  const value = prompt(label, item.text);
  if (value === null) return;
  const trimmed = value.trim();
  if (!trimmed) return;
  item.text = trimmed;
  saveState();
  renderListPage(list.id);
};

const removeItem = (id) => {
  const list = getCurrentList();
  if (!list) return;
  const item = list.items.find((i) => i.id === id);
  if (!item) return;
  const ok = confirm(`Supprimer "${item.text}" ?`);
  if (!ok) return;
  list.items = list.items.filter((i) => i.id !== id);
  saveState();
  renderListPage(list.id);
  renderHome();
};

const clearDone = () => {
  const list = getCurrentList();
  if (!list) return;
  list.items = list.items.filter((i) => i.type === "section" || !i.done);
  saveState();
  renderListPage(list.id);
  renderHome();
};

const uncheckAll = () => {
  const list = getCurrentList();
  if (!list) return;
  list.items.forEach((item) => {
    if (item.type === "task") item.done = false;
  });
  saveState();
  renderListPage(list.id);
  renderHome();
};

// FILTER
let filter = "all";
const setFilter = (nextFilter) => {
  filter = nextFilter;
  els.filterButtons.forEach((btn) => btn.classList.remove("active"));
  document
    .querySelector(`.filter[data-filter="${nextFilter}"]`)
    .classList.add("active");
  const list = getCurrentList();
  if (list) renderListPage(list.id);
};

// CREATE DRAFT
const addDraftItem = () => {
  const text = els.createItemInput.value.trim();
  if (!text) return;
  createDraft.push({
    id: uid(),
    type: "task",
    text,
    done: false,
    createdAt: now(),
  });
  els.createItemInput.value = "";
  els.createItemInput.focus();
  renderCreatePreview();
};

const importDraft = () => {
  const raw = els.createBulkInput.value || "";
  if (!raw.trim()) return;
  const imported = parseLines(raw, !els.microToggle.checked);
  createDraft = [...createDraft, ...imported];
  renderCreatePreview();
  els.createBulkInput.value = "";
  els.createBulkInput.focus();
};

// IMPORT TO LIST
const importToList = () => {
  const list = getCurrentList();
  if (!list) return;
  const raw = els.bulkInput.value || "";
  if (!raw.trim()) return;
  const imported = parseLines(raw, !list.isMicro);
  if (els.replaceToggle.checked) {
    list.items = imported;
  } else {
    list.items = [...list.items, ...imported];
  }
  saveState();
  renderListPage(list.id);
  els.bulkInput.value = "";
  els.bulkInput.focus();
};

// DATETIME
const updateDateTime = () => {
  els.datetime.textContent = formatDateTimeFR();
};

const init = () => {
  els = {
    pageHome: document.querySelector("#page-home"),
    pageCreate: document.querySelector("#page-create"),
    pageList: document.querySelector("#page-list"),
    helloTitle: document.querySelector("#helloTitle"),
    editNameBtn: document.querySelector("#editNameBtn"),
    datetime: document.querySelector("#datetime"),
    inboxInput: document.querySelector("#inboxInput"),
    inboxAdd: document.querySelector("#inboxAdd"),
    inboxList: document.querySelector("#inboxList"),
    inboxEmpty: document.querySelector("#inboxEmpty"),
    inboxDictate: document.querySelector("#inboxDictate"),
    inboxDictationStatus: document.querySelector("#inboxDictationStatus"),
    inboxPulse: document.querySelector("#inboxPulse"),
    goCreateFromHome: document.querySelector("#goCreateFromHome"),
    listsGrid: document.querySelector("#listsGrid"),
    listsEmpty: document.querySelector("#listsEmpty"),
    backFromCreate: document.querySelector("#backFromCreate"),
    cancelCreate: document.querySelector("#cancelCreate"),
    newListTitle: document.querySelector("#newListTitle"),
    createList: document.querySelector("#createList"),
    microToggle: document.querySelector("#microToggle"),
    createItemInput: document.querySelector("#createItemInput"),
    createItemAdd: document.querySelector("#createItemAdd"),
    createBulkInput: document.querySelector("#createBulkInput"),
    createImport: document.querySelector("#createImport"),
    createPreview: document.querySelector("#createPreview"),
    createPreviewEmpty: document.querySelector("#createPreviewEmpty"),
    createDictate: document.querySelector("#createDictate"),
    createStop: document.querySelector("#createStop"),
    createPulse: document.querySelector("#createPulse"),
    createDictationStatus: document.querySelector("#createDictationStatus"),
    backBtn: document.querySelector("#backBtn"),
    listTitle: document.querySelector("#listTitle"),
    renameList: document.querySelector("#renameList"),
    deleteList: document.querySelector("#deleteList"),
    uncheckAll: document.querySelector("#uncheckAll"),
    taskInput: document.querySelector("#taskInput"),
    addBtn: document.querySelector("#addBtn"),
    bulkInput: document.querySelector("#bulkInput"),
    importBtn: document.querySelector("#importBtn"),
    replaceToggle: document.querySelector("#replaceToggle"),
    taskList: document.querySelector("#taskList"),
    taskEmpty: document.querySelector("#taskEmpty"),
    filterButtons: document.querySelectorAll(".filter"),
    clearDone: document.querySelector("#clearDone"),
    listDictate: document.querySelector("#listDictate"),
    listStop: document.querySelector("#listStop"),
    listPulse: document.querySelector("#listPulse"),
    listDictationStatus: document.querySelector("#listDictationStatus"),
    composeBlock: document.querySelector("#composeBlock"),
    count: document.querySelector("#count"),
    swStatus: document.querySelector("#swStatus"),
    jsStatus: document.querySelector("#jsStatus"),
    openTemplates: document.querySelector("#openTemplates"),
    closeTemplates: document.querySelector("#closeTemplates"),
    templateModal: document.querySelector("#templateModal"),
    templateList: document.querySelector("#templateList"),
  };

  const required = [
    "pageHome",
    "pageCreate",
    "pageList",
    "inboxInput",
    "inboxAdd",
    "listsGrid",
    "createList",
    "newListTitle",
    "taskInput",
    "addBtn",
  ];
  const missing = required.filter((key) => !els[key]);
  if (missing.length) {
    console.error("Init failed, missing elements:", missing);
    return;
  }

  // EVENTS
  els.editNameBtn.addEventListener("click", () => {
    const value = prompt("Votre prénom", state.userName);
    if (value === null) return;
    const trimmed = value.trim();
    state.userName = trimmed || "Anthony";
    saveState();
    renderHome();
  });

  withTapGuard(els.inboxAdd, addInbox);
  els.inboxInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") addInbox();
  });

  els.goCreateFromHome.addEventListener("click", () => {
    resetCreatePage();
    showPage("create");
  });
  els.backFromCreate.addEventListener("click", () => showPage("home"));
  els.cancelCreate.addEventListener("click", () => showPage("home"));

  withTapGuard(els.createList, createList);
  els.newListTitle.addEventListener("keydown", (event) => {
    if (event.key === "Enter") createList();
  });

  withTapGuard(els.createItemAdd, addDraftItem);
  els.createItemInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") addDraftItem();
  });
  withTapGuard(els.createImport, importDraft);

  els.backBtn.addEventListener("click", () => showPage("home"));
  els.renameList.addEventListener("click", renameList);
  els.deleteList.addEventListener("click", deleteList);
  els.uncheckAll.addEventListener("click", uncheckAll);

  withTapGuard(els.addBtn, addItem);
  els.taskInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") addItem();
  });
  els.clearDone.addEventListener("click", clearDone);
  withTapGuard(els.importBtn, importToList);

  els.filterButtons.forEach((btn) => {
    btn.addEventListener("click", () => setFilter(btn.dataset.filter));
  });

  // PWA
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker
        .register("sw.js")
        .then(() => navigator.serviceWorker.ready)
        .then(() => {
          if (els.swStatus) els.swStatus.textContent = "Mode hors-ligne prêt";
        })
        .catch(() => {
          if (els.swStatus) els.swStatus.textContent = "";
        });
    });
  }

  // INIT
  loadState();
  renderHome();
  updateDateTime();
  showPage("home");
  setInterval(updateDateTime, 60 * 1000);

  setupDictation(
    els.createDictate,
    els.createStop,
    els.createDictationStatus,
    els.createBulkInput,
    els.createPulse
  );
  setupDictation(
    els.listDictate,
    els.listStop,
    els.listDictationStatus,
    els.bulkInput,
    els.listPulse
  );
  setupInboxDictation(
    els.inboxDictate,
    els.inboxDictationStatus,
    els.inboxInput,
    els.inboxPulse
  );

  if (els.openTemplates) {
    els.openTemplates.addEventListener("click", openTemplateModal);
  }
  if (els.closeTemplates) {
    els.closeTemplates.addEventListener("click", closeTemplateModal);
  }
  if (els.templateModal) {
    els.templateModal.addEventListener("click", (event) => {
      if (event.target.classList.contains("modal-backdrop")) {
        closeTemplateModal();
      }
    });
  }

  renderTemplateButtons();

  if (els.jsStatus) els.jsStatus.textContent = "JS OK";
};

document.addEventListener("DOMContentLoaded", init);
