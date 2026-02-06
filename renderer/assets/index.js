// ----------------------------
// 🌐 Globals
// ----------------------------
window.allSwitches = {};
window.dom = {};

// Ports custom stockés dans localStorage
let customPorts = JSON.parse(localStorage.getItem("customPorts") || "[]");


// ----------------------------
// 🔹 Fonctions réseau
// ----------------------------
async function renderData() {

  const container = document.getElementById("local");
  container.innerHTML = "";

  // Infos réseau locales
  const data = window.netDiscovery.getData();

  data.interfaces.forEach((iface) => {
    container.innerHTML += `
      <div class="bg-gray-50 p-4 rounded-lg mb-4 shadow-sm">
        <h3 class="font-semibold text-blue-600">${iface.name}</h3>
        <div class="grid grid-cols-2 gap-2 text-sm mt-2">
          <div><span class="font-semibold">IP:</span> ${iface.ip}</div>
          <div><span class="font-semibold">MAC:</span> ${iface.mac}</div>
          <div><span class="font-semibold">Netmask:</span> ${iface.netmask}</div>
        </div>
      </div>
    `;
  });

  // Interfaces tcpdump
  const ifaceSelect = document.getElementById("ifaceSelect");

  ifaceSelect.innerHTML = `<option>Loading...</option>`;

  try {

    const interfaces = await window.netDiscovery.getTcpdumpInterfaces();

    if (interfaces.length > 0) {

      ifaceSelect.innerHTML = "";

      interfaces.forEach((iface) => {
        ifaceSelect.innerHTML += `<option value="${iface.id}">${iface.id}. ${iface.name}</option>`;
      });

    } else {
      ifaceSelect.innerHTML = `<option>No interface detected</option>`;
    }

  } catch (e) {
    ifaceSelect.innerHTML = `<option>Error retrieving interfaces</option>`;
    console.error(e);
  }

  document.getElementById("switch-content").innerHTML = "No capture started.";
}


// ----------------------------
// 🔹 LLDP Capture
// ----------------------------
async function runCapture() {

  const ifaceSelect = document.getElementById("ifaceSelect");
  const switchContent = document.getElementById("switch-content");

  const selectedId = ifaceSelect.value;

  switchContent.innerHTML = "⏳ Capture in progress...";

  try {

    const timeoutPromise = new Promise((resolve) => {
      setTimeout(() => resolve({ networkType: "domestique" }), 240000);
    });

    const capturePromise = window.netDiscovery.getLLDP(selectedId);

    const switchInfo = await Promise.race([capturePromise, timeoutPromise]);

    if (switchInfo.networkType === "domestique") {

      switchContent.innerHTML = `
        <span class="text-red-500 font-semibold">
          No managed switch detected after +2 minute. Home network detected.
        </span>
      `;

    } else {

      switchContent.innerHTML = `
        <div class="grid grid-cols-2 gap-2">
          <div><span class="font-semibold">Switch:</span> ${switchInfo.systemName}</div>
          <div><span class="font-semibold">Port:</span> ${switchInfo.port}</div>
          <div><span class="font-semibold">Mac:</span> ${switchInfo.mac || "N/A"}</div>
          <div><span class="font-semibold">Description:</span> ${switchInfo.description || "N/A"}</div>
        </div>
      `;

    }

    window.allSwitches[switchInfo.systemName || `Switch_${switchInfo.port}`] = switchInfo;

  } catch (e) {

    switchContent.innerHTML = `
      <span class="text-red-500 font-semibold">
        Error during LLDP capture. Please check administrator permissions and ensure tcpdump is present.
      </span>
    `;

    console.error(e);
  }
}


// ----------------------------
// 🔹 Save Excel
// ----------------------------
function saveNetworkExcel() {

  const classroomInput = document.getElementById("classroom").value || "N/A";

  if (!window.allSwitches || Object.keys(window.allSwitches).length === 0) {
    alert("No switches captured yet!");
    return;
  }

  const success = window.excelAPI.saveExcel(window.allSwitches, classroomInput);

  alert(success ? "NetworkSaved.xlsx generated successfully!" : "Failed to generate Excel.");
}


// ----------------------------
// 🔹 Preset buttons
// ----------------------------
function createPresetButton(port, isCustom = false) {

  const { presetContainer, addPortBtn, portInput } = window.dom;

  const btn = document.createElement("button");

  btn.className = "preset-btn px-3 py-1 bg-gray-100 rounded-lg text-sm flex items-center gap-1";
  btn.dataset.port = port;
  btn.innerHTML = `<span>${port}</span>`;

  // Remove button pour custom ports
  if (isCustom) {

    const remove = document.createElement("span");

    remove.textContent = "✖";
    remove.className = "ml-1 text-red-500 cursor-pointer text-xs";

    remove.addEventListener("click", (e) => {

      e.stopPropagation();

      presetContainer.removeChild(btn);

      customPorts = customPorts.filter(p => p != port);
      localStorage.setItem("customPorts", JSON.stringify(customPorts));
    });

    btn.appendChild(remove);
  }

  // Click preset
  btn.addEventListener("click", () => {

    portInput.value = port;

    document.querySelectorAll(".preset-btn").forEach(b => {
      b.classList.remove("bg-blue-600", "text-white");
      b.classList.add("bg-gray-100");
    });

    btn.classList.add("bg-blue-600", "text-white");
    btn.classList.remove("bg-gray-100");
  });

  presetContainer.insertBefore(btn, addPortBtn.parentElement);
}


// ----------------------------
// 🔹 Test de port
// ----------------------------
async function testServicePort() {

  const { ipInput, portInput, resultDiv } = window.dom;

  const host = ipInput.value.trim();
  const port = parseInt(portInput.value.trim());

  if (!host || !port) {
    resultDiv.textContent = "Please enter a valid IP and port.";
    return;
  }

  resultDiv.textContent = "Testing…";

  try {

    const status = await window.api.testPort(host, port);

    if (status === "open")
      resultDiv.textContent = `✅ ${host}:${port} is open`;
    else if (status === "closed")
      resultDiv.textContent = `❌ ${host}:${port} is closed`;
    else
      resultDiv.textContent = `⏱️ ${host}:${port} timed out`;

  } catch (e) {

    console.error(e);
    resultDiv.textContent = `⚠ Error testing ${host}:${port}`;
  }
}


// ----------------------------
// 🔹 Tabs
// ----------------------------
function initTabs() {

  document.querySelectorAll(".tab-btn").forEach(btn => {

    btn.addEventListener("click", async () => {

      const tab = btn.dataset.tab;

      document.querySelectorAll(".tab-panel")
        .forEach(panel => panel.classList.add("hidden"));

      document.querySelector(`.tab-panel[data-tab="${tab}"]`)
        .classList.remove("hidden");

      document.querySelectorAll(".tab-btn").forEach(b => {
        b.classList.remove("border-blue-600", "text-blue-600");
        b.classList.add("border-transparent", "text-gray-500");
      });

      btn.classList.add("border-blue-600", "text-blue-600");

      // ⭐ Charger hardware seulement si onglet desktop
      if (tab === "desktop-infos" && !window.desktopLoaded) {

        window.desktopLoaded = true;
        renderHardware();
      }

    });

  });

}




// ----------------------------
// 🚀 INIT APP (appelée après partials)
// ----------------------------
async function initApp() {

  // Références DOM
  window.dom = {

    portInput: document.getElementById("service-port"),
    ipInput: document.getElementById("service-ip"),
    resultDiv: document.getElementById("service-result"),
    serviceBtn: document.getElementById("service-test-btn"),

    presetContainer: document.getElementById("preset-container"),
    customPortInput: document.getElementById("custom-port"),
    addPortBtn: document.getElementById("add-port-btn")
  };

  // Init tabs
  initTabs();

  // Boutons principaux
  document.getElementById("refreshBtn").addEventListener("click", renderData);
  document.getElementById("captureBtn").addEventListener("click", runCapture);
  document.getElementById("saveBtn").addEventListener("click", saveNetworkExcel);

  window.dom.serviceBtn.addEventListener("click", testServicePort);

  // Presets HTML existants
  document.querySelectorAll("#preset-container .preset-btn").forEach(btn => {

    btn.addEventListener("click", () => {

      const port = btn.dataset.port;

      window.dom.portInput.value = port;

      document.querySelectorAll("#preset-container .preset-btn").forEach(b => {
        b.classList.remove("bg-blue-600", "text-white");
        b.classList.add("bg-gray-100");
      });

      btn.classList.add("bg-blue-600", "text-white");
      btn.classList.remove("bg-gray-100");
    });

  });

  // Charger custom ports
  customPorts.forEach(p => createPresetButton(p, true));

  // Ajouter port custom
  window.dom.addPortBtn.addEventListener("click", () => {

    const port = window.dom.customPortInput.value.trim();

    if (!customPorts.includes(port)) {

      customPorts.push(port);
      localStorage.setItem("customPorts", JSON.stringify(customPorts));

      createPresetButton(port, true);
    }

    window.dom.portInput.value = port;
    window.dom.customPortInput.value = "";
  });

  // Footer info
  document.getElementById("currentYear").textContent = new Date().getFullYear();



  const version = await window.api.appVersion();
  document.getElementById("version").textContent = version;

  await window.checkForUpdates();


  // Chargement data initial
  renderData();
}
