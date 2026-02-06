// ==============================
// 🚀 Hardware Renderer PRO
// ==============================

// Cache global (évite multiple fetch)
let cachedData = null;

// -----------------------------
// 🔹 Skeleton loader
// -----------------------------
function skeletonCard() {
  const div = document.createElement("div");
  div.className = "animate-pulse bg-gray-100 rounded-xl p-4 h-24 flex items-center justify-center";
  div.innerHTML = `
    <div class="w-full space-y-3">
      <div class="h-4 bg-gray-300 rounded w-1/2"></div>
      <div class="h-4 bg-gray-300 rounded w-1/3"></div>
    </div>
  `;
  return div;
}

function showLoader(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.innerHTML = "";
  el.appendChild(skeletonCard());
}

function hideLoader(id, content) {
  const el = document.getElementById(id);
  if (!el) return;
  el.innerHTML = "";
  if (content instanceof HTMLElement) el.appendChild(content);
  else el.innerHTML = content;
}

// -----------------------------
// 🔹 Utils
// -----------------------------
function getValue(obj, path) {
  return path.split(".").reduce((o, p) => o?.[p], obj);
}

function formatBytes(bytes) {
  if (bytes == null || isNaN(bytes)) return "N/A";

  // Si < 1 GB, on met en MB
  if (bytes < 1024 ** 3) return (bytes / (1024 ** 2)).toFixed(2) + " MB";

  // Sinon en GB
  return (bytes / (1024 ** 3)).toFixed(2) + " GB";
}

// -----------------------------
// 🔹 Load hardware + desktop infos
// -----------------------------
async function loadData() {
  if (cachedData) return cachedData;

  const [desktopInfos, hardware] = await Promise.all([
    window.api.desktopInfos(),
    window.api.hardware()
  ]);

  cachedData = { desktopInfos, hardware };
  return cachedData;
}

// -----------------------------
// 🔹 Create cards
// -----------------------------
function createInfoCard(obj) {
  const wrapper = document.createElement("div");
  wrapper.className = "grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm";

  Object.entries(obj).forEach(([key, value]) => {
    const div = document.createElement("div");

    // Si c'est un nombre, on le formatte (bytes → GB si pertinent)
    if (typeof value === "number") {
      value = formatBytes(value);
    }

    // Si c'est un objet
    if (typeof value === "object") value = JSON.stringify(value, null, 0);

    div.innerHTML = `
      <span class="font-semibold text-gray-900">${key}</span><br>
      <span class="text-gray-700">${value ?? "N/A"}</span>
    `;
    wrapper.appendChild(div);
  });

  return wrapper;
}

// -----------------------------
// 🔹 Table generator (ton style pro)
// -----------------------------
function createTableFromArray(array) {
  if (!array || array.length === 0) return document.createTextNode("No data available");

  const wrapper = document.createElement("div");
  wrapper.className = "overflow-x-auto rounded-xl border border-gray-200";

  const table = document.createElement("table");
  table.className = "min-w-full text-sm text-left";

  const headers = Object.keys(array[0]);

  // Header
  const thead = document.createElement("thead");
  thead.className = "bg-gray-50 text-gray-600 uppercase text-xs";

  const headerRow = document.createElement("tr");
  headers.forEach(key => {
    const th = document.createElement("th");
    th.textContent = key;
    th.className = "px-4 py-3 font-semibold";
    headerRow.appendChild(th);
  });

  thead.appendChild(headerRow);
  table.appendChild(thead);

  // Body
  const tbody = document.createElement("tbody");
  tbody.className = "divide-y divide-gray-100";

  array.forEach(item => {
    const row = document.createElement("tr");
    row.className = "hover:bg-gray-50 transition";

    headers.forEach(key => {
      const td = document.createElement("td");
      td.className = "px-4 py-3 text-gray-700";

      let value = item[key];
      if (typeof value === "object") value = JSON.stringify(value);

      td.textContent = value ?? "";
      row.appendChild(td);
    });

    tbody.appendChild(row);
  });

  table.appendChild(tbody);
  wrapper.appendChild(table);

  return wrapper;
}

// -----------------------------
// 🔹 Render progressive
// -----------------------------
async function renderHardware() {

  const sections = [
    "hw-system", 
    "hw-osInfo",
    "hw-users",
    "hw-baseboard",
    "hw-battery",
    "hw-cpu", 
    "hw-memory", 
    "hw-memoryLayout",
    "hw-graphics", 
    "hw-disks"
  ];

  // Show all skeletons
  sections.forEach(showLoader);

  const data = await loadData();

  // Progressive rendering
  if (data.hardware.system) hideLoader("hw-system", createInfoCard(data.hardware.system));
  if (data.hardware.osInfo) hideLoader("hw-osInfo", createInfoCard(data.hardware.osInfo));
  if (data.hardware.users) hideLoader("hw-users", createTableFromArray(data.hardware.users));
  if (data.hardware.baseboard) hideLoader("hw-baseboard", createInfoCard(data.hardware.baseboard));
  if (data.hardware.battery) hideLoader("hw-battery", createInfoCard(data.hardware.battery));
  if (data.hardware.cpu) hideLoader("hw-cpu", createInfoCard(data.hardware.cpu));
  if (data.hardware.memory) hideLoader("hw-memory", createInfoCard(data.hardware.memory));
  if (data.hardware.memoryLayout) hideLoader("hw-memoryLayout", createTableFromArray(data.hardware.memoryLayout));
  if (data.hardware.graphics?.controllers) hideLoader("hw-graphics", createTableFromArray(data.hardware.graphics.controllers));
  if (data.hardware.disks) hideLoader("hw-disks", createTableFromArray(data.hardware.disks));
}

