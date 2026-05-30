const STORAGE_KEY = "stellarflow-crm-state-v1";
const API_BASE = "/api";

const stages = ["New", "Qualified", "Proposal", "Won"];
const todayISO = () => new Date().toISOString().slice(0, 10);
const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

const seedData = {
  leads: [
    { id: "lead-1", name: "Alyssa Reyes", company: "BrightPath Logistics", email: "alyssa@brightpath.example", phone: "+1 415 010 8801", status: "Qualified", value: 42000, owner: "Mika", nextFollowUp: "2026-05-30", notes: "Needs fleet dashboard rollout by Q3." },
    { id: "lead-2", name: "Jordan Blake", company: "Northline Retail", email: "jordan@northline.example", phone: "+1 312 010 2239", status: "New", value: 18000, owner: "Rafa", nextFollowUp: "2026-06-02", notes: "Asked for a pricing comparison." },
    { id: "lead-3", name: "Priya Shah", company: "Civic Health Group", email: "priya@civichealth.example", phone: "+1 206 010 5540", status: "Proposal", value: 76000, owner: "Leah", nextFollowUp: "2026-05-29", notes: "Legal review in progress." }
  ],
  clients: [
    { id: "client-1", name: "Evergreen Studios", contact: "Mateo Cruz", email: "mateo@evergreen.example", health: 92, lastTouch: "2026-05-27", value: 118000, owner: "Leah", notes: "Expansion opportunity with media operations team." },
    { id: "client-2", name: "Atlas Foods", contact: "Nina Patel", email: "nina@atlasfoods.example", health: 76, lastTouch: "2026-05-22", value: 84000, owner: "Mika", notes: "Renewal due next quarter." },
    { id: "client-3", name: "Harbor Finance", contact: "Evan Miller", email: "evan@harbor.example", health: 58, lastTouch: "2026-05-16", value: 63000, owner: "Rafa", notes: "Needs faster monthly reporting." }
  ],
  deals: [
    { id: "deal-1", name: "BrightPath CRM rollout", company: "BrightPath Logistics", stage: "Qualified", value: 42000, owner: "Mika", closeDate: "2026-06-18" },
    { id: "deal-2", name: "Civic Health enterprise", company: "Civic Health Group", stage: "Proposal", value: 76000, owner: "Leah", closeDate: "2026-06-24" },
    { id: "deal-3", name: "Northline pilot", company: "Northline Retail", stage: "New", value: 18000, owner: "Rafa", closeDate: "2026-07-08" },
    { id: "deal-4", name: "Evergreen add-on", company: "Evergreen Studios", stage: "Won", value: 32000, owner: "Leah", closeDate: "2026-05-28" }
  ],
  tasks: [
    { id: "task-1", title: "Call Alyssa about stakeholder list", relation: "BrightPath Logistics", due: "2026-05-30", owner: "Mika", type: "Call", done: false },
    { id: "task-2", title: "Send proposal revision to Priya", relation: "Civic Health Group", due: "2026-05-29", owner: "Leah", type: "Email", done: false },
    { id: "task-3", title: "Renewal prep with Atlas Foods", relation: "Atlas Foods", due: "2026-06-03", owner: "Mika", type: "Meeting", done: false },
    { id: "task-4", title: "Close Evergreen add-on paperwork", relation: "Evergreen Studios", due: "2026-05-28", owner: "Leah", type: "Admin", done: true }
  ],
  contacts: [
    { id: "contact-1", name: "Alyssa Reyes", company: "BrightPath Logistics", role: "Operations Director", email: "alyssa@brightpath.example", phone: "+1 415 010 8801", owner: "Mika" },
    { id: "contact-2", name: "Mateo Cruz", company: "Evergreen Studios", role: "VP Production", email: "mateo@evergreen.example", phone: "+1 510 010 7730", owner: "Leah" },
    { id: "contact-3", name: "Nina Patel", company: "Atlas Foods", role: "Customer Success Lead", email: "nina@atlasfoods.example", phone: "+1 646 010 4491", owner: "Mika" },
    { id: "contact-4", name: "Priya Shah", company: "Civic Health Group", role: "Procurement Manager", email: "priya@civichealth.example", phone: "+1 206 010 5540", owner: "Leah" }
  ]
};

let state = structuredClone(seedData);
let currentView = "dashboard";
let leadFilter = "all";
let taskFilter = "open";
let searchTerm = "";
let modalMode = "lead";

const viewTitle = document.querySelector("#viewTitle");
const focusMetric = document.querySelector("#focusMetric");
const addRecordBtn = document.querySelector("#addRecordBtn");
const dialog = document.querySelector("#recordDialog");
const form = document.querySelector("#recordForm");
const formFields = document.querySelector("#formFields");
const toast = document.querySelector("#toast");
const dbStatus = document.querySelector("#dbStatus");
const deleteRecordBtn = document.querySelector("#deleteRecordBtn");
const refreshBtn = document.querySelector("#refreshBtn");
let databaseOnline = false;

function loadLocalState() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (!saved) return structuredClone(seedData);
  try {
    return { ...structuredClone(seedData), ...JSON.parse(saved) };
  } catch {
    return structuredClone(seedData);
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function setDatabaseStatus(online) {
  databaseOnline = online;
  dbStatus.textContent = online ? "Postgres connected" : "Browser storage";
  dbStatus.classList.toggle("online", online);
  dbStatus.classList.toggle("offline", !online);
}

async function apiFetch(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: "Request failed" }));
    throw new Error(error.error || "Request failed");
  }
  return response.json();
}

async function loadState() {
  try {
    state = await apiFetch("/data");
    setDatabaseStatus(true);
    saveState();
  } catch {
    state = loadLocalState();
    setDatabaseStatus(false);
  }
  render();
}

async function persistRecord(collection, record, editId = "") {
  if (!databaseOnline) {
    saveState();
    return record;
  }
  const path = editId
    ? `/records?collection=${encodeURIComponent(collection)}&id=${encodeURIComponent(editId)}`
    : `/records?collection=${encodeURIComponent(collection)}`;
  const method = editId ? "PUT" : "POST";
  return apiFetch(path, { method, body: JSON.stringify(record) });
}

async function removeRecord(collection, id) {
  if (!databaseOnline) {
    state[collection] = state[collection].filter((item) => item.id !== id);
    saveState();
    return;
  }
  await apiFetch(`/records?collection=${encodeURIComponent(collection)}&id=${encodeURIComponent(id)}`, { method: "DELETE" });
  state[collection] = state[collection].filter((item) => item.id !== id);
  saveState();
}

function matchesSearch(record) {
  if (!searchTerm) return true;
  return Object.values(record).join(" ").toLowerCase().includes(searchTerm);
}

function uid(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function h(value = "") {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function a(value = "") {
  return h(value);
}

function initials(name) {
  return name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase();
}

function isOverdue(date, done = false) {
  return !done && date < todayISO();
}

function dueBadge(date, done = false) {
  if (done) return '<span class="badge info">Done</span>';
  if (isOverdue(date)) return '<span class="badge danger">Overdue</span>';
  if (date === todayISO()) return '<span class="badge warn">Today</span>';
  return '<span class="badge">Upcoming</span>';
}

function statusBadge(status) {
  const tone = status === "Proposal" ? "warn" : status === "Won" ? "" : status === "New" ? "info" : "";
  return `<span class="badge ${tone}">${h(status)}</span>`;
}

function render() {
  renderMetrics();
  renderPipelinePreview();
  renderWatchlist();
  renderLeads();
  renderClients();
  renderPipelineBoard();
  renderTasks();
  renderContacts();
}

function renderMetrics() {
  const openDeals = state.deals.filter((deal) => deal.stage !== "Won");
  const openValue = openDeals.reduce((sum, deal) => sum + Number(deal.value || 0), 0);
  const overdue = state.tasks.filter((task) => isOverdue(task.due, task.done)).length;
  const wonValue = state.deals.filter((deal) => deal.stage === "Won").reduce((sum, deal) => sum + Number(deal.value || 0), 0);
  focusMetric.textContent = money.format(openValue);

  const metrics = [
    ["Active Leads", state.leads.length, "Lead management"],
    ["Clients", state.clients.length, "Client tracking"],
    ["Open Pipeline", money.format(openValue), `${openDeals.length} active deals`],
    ["Follow-ups Due", overdue, "Need attention"],
    ["Won Revenue", money.format(wonValue), "Closed opportunities"]
  ];

  document.querySelector("#metricGrid").innerHTML = metrics.map(([label, value, hint]) => `
    <article class="metric-card">
      <span>${h(label)}</span>
      <strong>${h(value)}</strong>
      <small>${h(hint)}</small>
    </article>
  `).join("");
}

function renderPipelinePreview() {
  const totals = stages.map((stage) => ({
    stage,
    total: state.deals.filter((deal) => deal.stage === stage).reduce((sum, deal) => sum + Number(deal.value || 0), 0)
  }));
  const max = Math.max(...totals.map((item) => item.total), 1);
  document.querySelector("#pipelinePreview").innerHTML = totals.map((item) => `
    <div class="pipeline-bar">
      <div class="bar-track">
        <div class="bar-fill" style="height:${Math.max(8, (item.total / max) * 100)}%"></div>
      </div>
      <div class="bar-label">
        <strong>${h(item.stage)}</strong>
        <span class="small-muted">${h(money.format(item.total))}</span>
      </div>
    </div>
  `).join("");
}

function renderWatchlist() {
  const tasks = state.tasks
    .filter((task) => !task.done)
    .sort((a, b) => a.due.localeCompare(b.due))
    .slice(0, 5);
  document.querySelector("#watchlist").innerHTML = tasks.length ? tasks.map((task) => `
    <article class="stack-item">
      <strong>${h(task.title)}</strong>
      <p class="meta">${h(task.relation)} - ${h(task.owner)} - ${h(task.due)}</p>
      ${dueBadge(task.due, task.done)}
    </article>
  `).join("") : empty("No open follow-ups.");
}

function renderLeads() {
  const leads = state.leads.filter((lead) => (leadFilter === "all" || lead.status === leadFilter) && matchesSearch(lead));
  document.querySelector("#leadRows").innerHTML = leads.length ? leads.map((lead) => `
    <tr>
      <td>
        <div class="lead-cell">
          <span class="avatar">${h(initials(lead.name))}</span>
          <div><strong>${h(lead.name)}</strong><br><span class="small-muted">${h(lead.email)}</span></div>
        </div>
      </td>
      <td>${h(lead.company)}</td>
      <td>${statusBadge(lead.status)}</td>
      <td>${h(money.format(Number(lead.value || 0)))}</td>
      <td>${h(lead.owner)}</td>
      <td>${h(lead.nextFollowUp)} ${dueBadge(lead.nextFollowUp)}</td>
      <td>
        <div class="action-group">
          <button class="mini-button" data-edit="lead" data-id="${a(lead.id)}" type="button">Edit</button>
          <button class="mini-button" data-convert-lead="${a(lead.id)}" type="button">Deal</button>
          <button class="mini-button danger" data-delete-inline="lead" data-id="${a(lead.id)}" type="button">Delete</button>
        </div>
      </td>
    </tr>
  `).join("") : `<tr><td colspan="7">${empty("No leads match the current filters.")}</td></tr>`;
}

function renderClients() {
  const clients = state.clients.filter(matchesSearch);
  document.querySelector("#clientGrid").innerHTML = clients.length ? clients.map((client) => `
    <article class="client-card">
      <div>
        <span class="avatar">${h(initials(client.name))}</span>
        <h3>${h(client.name)}</h3>
        <p class="meta">${h(client.contact)} - ${h(client.email)}</p>
      </div>
      <div class="health" title="Client health"><span style="width:${Math.max(0, Math.min(100, Number(client.health || 0)))}%"></span></div>
      <p class="meta">Health ${h(client.health)}% - Last touch ${h(client.lastTouch)}</p>
      <strong>${h(money.format(Number(client.value || 0)))}</strong>
      <p>${h(client.notes)}</p>
      <div class="action-group">
        <button class="mini-button" data-edit="client" data-id="${a(client.id)}" type="button">Edit</button>
        <button class="mini-button danger" data-delete-inline="client" data-id="${a(client.id)}" type="button">Delete</button>
      </div>
    </article>
  `).join("") : empty("No clients found.");
}

function renderPipelineBoard() {
  document.querySelector("#pipelineBoard").innerHTML = stages.map((stage) => {
    const deals = state.deals.filter((deal) => deal.stage === stage && matchesSearch(deal));
    const total = deals.reduce((sum, deal) => sum + Number(deal.value || 0), 0);
    return `
      <section class="kanban-column">
        <div class="column-head">
          <div><strong>${h(stage)}</strong><br><span class="small-muted">${deals.length} deals</span></div>
          <span class="badge">${h(money.format(total))}</span>
        </div>
        ${deals.length ? deals.map((deal) => `
          <article class="deal-card">
            <div>
              <h3>${h(deal.name)}</h3>
              <p class="meta">${h(deal.company)} - ${h(deal.owner)}</p>
            </div>
            <strong>${h(money.format(Number(deal.value || 0)))}</strong>
            <p class="meta">Close ${h(deal.closeDate)}</p>
            <select data-stage-change="${a(deal.id)}" aria-label="Stage for ${a(deal.name)}">
              ${stages.map((option) => `<option value="${a(option)}" ${option === deal.stage ? "selected" : ""}>${h(option)}</option>`).join("")}
            </select>
            <div class="action-group">
              <button class="mini-button" data-edit="deal" data-id="${a(deal.id)}" type="button">Edit</button>
              <button class="mini-button danger" data-delete-inline="deal" data-id="${a(deal.id)}" type="button">Delete</button>
            </div>
          </article>
        `).join("") : empty("No deals in this stage.")}
      </section>
    `;
  }).join("");
}

function renderTasks() {
  const tasks = state.tasks.filter((task) => {
    if (!matchesSearch(task)) return false;
    if (taskFilter === "done") return task.done;
    if (taskFilter === "today") return !task.done && task.due === todayISO();
    if (taskFilter === "overdue") return isOverdue(task.due, task.done);
    return !task.done;
  }).sort((a, b) => a.due.localeCompare(b.due));

  document.querySelector("#taskList").innerHTML = tasks.length ? tasks.map((task) => `
    <article class="task-card">
      <input data-task-toggle="${a(task.id)}" type="checkbox" ${task.done ? "checked" : ""} aria-label="Mark ${a(task.title)} complete">
      <div>
        <h3>${h(task.title)}</h3>
        <p class="meta">${h(task.type)} - ${h(task.relation)} - ${h(task.owner)} - Due ${h(task.due)}</p>
      </div>
      <div class="action-group">
        ${dueBadge(task.due, task.done)}
        <button class="mini-button" data-edit="task" data-id="${a(task.id)}" type="button">Edit</button>
        <button class="mini-button danger" data-delete-inline="task" data-id="${a(task.id)}" type="button">Delete</button>
      </div>
    </article>
  `).join("") : empty("No follow-ups in this view.");
}

function renderContacts() {
  const contacts = state.contacts.filter(matchesSearch);
  document.querySelector("#contactGrid").innerHTML = contacts.length ? contacts.map((contact) => `
    <article class="contact-card">
      <span class="avatar">${h(initials(contact.name))}</span>
      <div>
        <h3>${h(contact.name)}</h3>
        <p class="meta">${h(contact.role)} - ${h(contact.company)}</p>
      </div>
      <p>${h(contact.email)}<br>${h(contact.phone)}</p>
      <div class="contact-actions">
        <span class="badge info">${h(contact.owner)}</span>
        <button class="mini-button" data-edit="contact" data-id="${a(contact.id)}" type="button">Edit</button>
        <button class="mini-button danger" data-delete-inline="contact" data-id="${a(contact.id)}" type="button">Delete</button>
      </div>
    </article>
  `).join("") : empty("No contacts found.");
}

function empty(message) {
  return `<div class="empty-state">${message}</div>`;
}

function switchView(view) {
  currentView = view;
  document.querySelectorAll(".view").forEach((el) => el.classList.toggle("active", el.id === view));
  document.querySelectorAll(".nav-item").forEach((el) => el.classList.toggle("active", el.dataset.view === view));
  viewTitle.textContent = {
    dashboard: "Dashboard",
    leads: "Lead Management",
    clients: "Client Tracking",
    pipeline: "Sales Pipeline",
    followups: "Follow-up Monitoring",
    contacts: "Contact Management"
  }[view];
  addRecordBtn.textContent = {
    dashboard: "Add Lead",
    leads: "Add Lead",
    clients: "Add Client",
    pipeline: "Add Deal",
    followups: "Add Follow-up",
    contacts: "Add Contact"
  }[view];
}

const collectionByMode = {
  lead: "leads",
  client: "clients",
  deal: "deals",
  task: "tasks",
  contact: "contacts"
};

const formConfig = {
  lead: {
    title: "Add Lead",
    collection: "leads",
    fields: [
      ["name", "Lead Name", "text"], ["company", "Company", "text"], ["email", "Email", "email"],
      ["phone", "Phone", "tel"], ["status", "Status", "select", ["New", "Qualified", "Proposal"]],
      ["value", "Value", "number"], ["owner", "Owner", "text"], ["nextFollowUp", "Next Follow-up", "date"],
      ["notes", "Notes", "textarea", null, "full"]
    ]
  },
  client: {
    title: "Add Client",
    collection: "clients",
    fields: [
      ["name", "Client Name", "text"], ["contact", "Main Contact", "text"], ["email", "Email", "email"],
      ["health", "Health Score", "number"], ["lastTouch", "Last Touch", "date"], ["value", "Lifetime Value", "number"],
      ["owner", "Owner", "text"], ["notes", "Notes", "textarea", null, "full"]
    ]
  },
  deal: {
    title: "Add Deal",
    collection: "deals",
    fields: [
      ["name", "Deal Name", "text"], ["company", "Company", "text"], ["stage", "Stage", "select", stages],
      ["value", "Value", "number"], ["owner", "Owner", "text"], ["closeDate", "Close Date", "date"]
    ]
  },
  task: {
    title: "Add Follow-up",
    collection: "tasks",
    fields: [
      ["title", "Task", "text"], ["relation", "Related Company", "text"], ["due", "Due Date", "date"],
      ["owner", "Owner", "text"], ["type", "Type", "select", ["Call", "Email", "Meeting", "Admin"]]
    ]
  },
  contact: {
    title: "Add Contact",
    collection: "contacts",
    fields: [
      ["name", "Contact Name", "text"], ["company", "Company", "text"], ["role", "Role", "text"],
      ["email", "Email", "email"], ["phone", "Phone", "tel"], ["owner", "Owner", "text"]
    ]
  }
};

function openModal(mode, id = null) {
  modalMode = mode;
  const config = formConfig[mode];
  const record = id ? state[config.collection].find((item) => item.id === id) : {};
  form.dataset.editId = id || "";
  deleteRecordBtn.classList.toggle("hidden", !id);
  document.querySelector("#modalType").textContent = config.collection;
  document.querySelector("#modalTitle").textContent = id ? `Edit ${config.title.replace("Add ", "")}` : config.title;
  formFields.innerHTML = config.fields.map(([key, label, type, options, size]) => fieldTemplate(key, label, type, options, size, record?.[key])).join("");
  dialog.showModal();
}

function fieldTemplate(key, label, type, options, size, value = "") {
  const required = key === "notes" ? "" : "required";
  if (type === "select") {
    return `<div class="field ${size || ""}"><label for="${a(key)}">${h(label)}</label><select id="${a(key)}" name="${a(key)}" ${required}>${options.map((option) => `<option value="${a(option)}" ${option === value ? "selected" : ""}>${h(option)}</option>`).join("")}</select></div>`;
  }
  if (type === "textarea") {
    return `<div class="field ${size || ""}"><label for="${a(key)}">${h(label)}</label><textarea id="${a(key)}" name="${a(key)}">${h(value || "")}</textarea></div>`;
  }
  return `<div class="field ${size || ""}"><label for="${a(key)}">${h(label)}</label><input id="${a(key)}" name="${a(key)}" type="${a(type)}" value="${a(value || "")}" ${required}></div>`;
}

async function handleSubmit(event) {
  event.preventDefault();
  const config = formConfig[modalMode];
  const formData = new FormData(form);
  const record = Object.fromEntries(formData.entries());
  ["value", "health"].forEach((key) => {
    if (record[key] !== undefined) record[key] = Number(record[key]);
  });
  if (modalMode === "task") {
    const existingTask = editId ? state.tasks.find((item) => item.id === editId) : null;
    record.done = existingTask ? existingTask.done : false;
  }

  const editId = form.dataset.editId;
  if (editId) {
    const index = state[config.collection].findIndex((item) => item.id === editId);
    state[config.collection][index] = { ...state[config.collection][index], ...record };
  } else {
    state[config.collection].unshift({ id: uid(modalMode), ...record });
  }

  try {
    const current = editId
      ? state[config.collection].find((item) => item.id === editId)
      : state[config.collection][0];
    const saved = await persistRecord(config.collection, current, editId);
    if (databaseOnline) {
      const index = state[config.collection].findIndex((item) => item.id === saved.id);
      state[config.collection][index] = saved;
      saveState();
    }
    render();
    dialog.close();
    showToast(editId ? "Record updated." : "Record added.");
  } catch (error) {
    state = await apiFetch("/data").catch(() => loadLocalState());
    render();
    showToast(`Save failed: ${error.message}`);
  }
}

async function deleteCurrentRecord() {
  const config = formConfig[modalMode];
  const editId = form.dataset.editId;
  if (!editId) return;
  const record = state[config.collection].find((item) => item.id === editId);
  const label = record?.name || record?.title || "this record";
  if (!confirm(`Delete ${label}? This cannot be undone.`)) return;
  try {
    await removeRecord(config.collection, editId);
    render();
    dialog.close();
    showToast("Record deleted.");
  } catch (error) {
    showToast(`Delete failed: ${error.message}`);
  }
}

async function deleteInline(mode, id) {
  const collection = collectionByMode[mode];
  if (!collection) return;
  const record = state[collection].find((item) => item.id === id);
  const label = record?.name || record?.title || "this record";
  if (!confirm(`Delete ${label}? This cannot be undone.`)) return;
  try {
    await removeRecord(collection, id);
    render();
    showToast("Record deleted.");
  } catch (error) {
    showToast(`Delete failed: ${error.message}`);
  }
}

async function convertLeadToDeal(id) {
  const lead = state.leads.find((item) => item.id === id);
  if (!lead) return;
  const deal = {
    id: uid("deal"),
    name: `${lead.company} opportunity`,
    company: lead.company,
    stage: lead.status === "Proposal" ? "Proposal" : "Qualified",
    value: Number(lead.value || 0),
    owner: lead.owner,
    closeDate: lead.nextFollowUp
  };
  try {
    const saved = await persistRecord("deals", deal);
    state.deals.unshift(saved);
    saveState();
    render();
    switchView("pipeline");
    showToast("Lead converted into a pipeline deal.");
  } catch (error) {
    showToast(`Conversion failed: ${error.message}`);
  }
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  window.setTimeout(() => toast.classList.remove("show"), 2200);
}

document.querySelectorAll(".nav-item").forEach((button) => {
  button.addEventListener("click", () => switchView(button.dataset.view));
});

document.querySelectorAll("[data-view-jump]").forEach((button) => {
  button.addEventListener("click", () => switchView(button.dataset.viewJump));
});

document.querySelector("#globalSearch").addEventListener("input", (event) => {
  searchTerm = event.target.value.trim().toLowerCase();
  render();
});

document.querySelectorAll("[data-filter]").forEach((button) => {
  button.addEventListener("click", () => {
    leadFilter = button.dataset.filter;
    document.querySelectorAll("[data-filter]").forEach((item) => item.classList.toggle("active", item === button));
    renderLeads();
  });
});

document.querySelectorAll("[data-task-filter]").forEach((button) => {
  button.addEventListener("click", () => {
    taskFilter = button.dataset.taskFilter;
    document.querySelectorAll("[data-task-filter]").forEach((item) => item.classList.toggle("active", item === button));
    renderTasks();
  });
});

document.addEventListener("click", (event) => {
  const modalButton = event.target.closest("[data-open-modal]");
  if (modalButton) openModal(modalButton.dataset.openModal);

  const editButton = event.target.closest("[data-edit]");
  if (editButton) openModal(editButton.dataset.edit, editButton.dataset.id);

  const deleteButton = event.target.closest("[data-delete-inline]");
  if (deleteButton) deleteInline(deleteButton.dataset.deleteInline, deleteButton.dataset.id);

  const convertButton = event.target.closest("[data-convert-lead]");
  if (convertButton) convertLeadToDeal(convertButton.dataset.convertLead);
});

document.addEventListener("change", async (event) => {
  const stageId = event.target.dataset.stageChange;
  if (stageId) {
    const deal = state.deals.find((item) => item.id === stageId);
    const previousStage = deal.stage;
    deal.stage = event.target.value;
    try {
      await persistRecord("deals", deal, deal.id);
      saveState();
      render();
      showToast("Pipeline updated.");
    } catch (error) {
      deal.stage = previousStage;
      render();
      showToast(`Update failed: ${error.message}`);
    }
  }

  const taskId = event.target.dataset.taskToggle;
  if (taskId) {
    const task = state.tasks.find((item) => item.id === taskId);
    const previousDone = task.done;
    task.done = event.target.checked;
    try {
      await persistRecord("tasks", task, task.id);
      saveState();
      render();
      showToast(task.done ? "Follow-up completed." : "Follow-up reopened.");
    } catch (error) {
      task.done = previousDone;
      render();
      showToast(`Update failed: ${error.message}`);
    }
  }
});

addRecordBtn.addEventListener("click", () => {
  const mode = { dashboard: "lead", leads: "lead", clients: "client", pipeline: "deal", followups: "task", contacts: "contact" }[currentView];
  openModal(mode);
});

document.querySelector("#exportBtn").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `stellarflow-crm-export-${todayISO()}.json`;
  link.click();
  URL.revokeObjectURL(url);
  showToast("CRM data exported.");
});

refreshBtn.addEventListener("click", () => {
  loadState();
  showToast("CRM data refreshed.");
});

document.querySelector("#closeDialogBtn").addEventListener("click", () => dialog.close());
document.querySelector("#cancelDialogBtn").addEventListener("click", () => dialog.close());
deleteRecordBtn.addEventListener("click", deleteCurrentRecord);
form.addEventListener("submit", handleSubmit);

loadState();
