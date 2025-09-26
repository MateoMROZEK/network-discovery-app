async function renderData() {
  const container = document.getElementById("local");
  container.innerHTML = "";

  // ----------------------------
  // 1️⃣ Infos réseau locales
  // ----------------------------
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

  // ----------------------------
  // 2️⃣ Liste des interfaces tcpdump (-D) pour le <select>
  // ----------------------------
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
      console.log("interfaces:", interfaces);
      ifaceSelect.innerHTML = `<option>No interface detected</option>`;
    }
  } catch (e) {
    ifaceSelect.innerHTML = `<option>Error retrieving interfaces</option>`;
    console.error(e);
  }

  // Reset switch content
  document.getElementById("switch-content").innerHTML =
    "No capture started.";
}

// ----------------------------
// 🚀 Lancer la capture LLDP sur l'interface sélectionnée
// ----------------------------
async function runCapture() {
  const ifaceSelect = document.getElementById("ifaceSelect");
  const switchContent = document.getElementById("switch-content");

  const selectedId = ifaceSelect.value;
  switchContent.innerHTML = "⏳ Capture in progress...";

  try {
    // Timeout de 60 secondes pour considérer réseau domestique
    const timeoutPromise = new Promise((resolve) => {
      setTimeout(() => resolve({ networkType: "domestique" }), 240000);
    });

    // Capture LLDP réelle
    const capturePromise = window.netDiscovery.getLLDP(selectedId);

    // On attend soit la capture, soit le timeout
    const switchInfo = await Promise.race([capturePromise, timeoutPromise]);

    if (switchInfo.networkType === "domestique") {
      switchContent.innerHTML = `
        <span class="text-red-500 font-semibold">
          No managed switch detected after +2 minute. Home network detected.
        </span>
      `;
    }

    // Sinon, affichage classique
    switchContent.innerHTML = `
      <div class="grid grid-cols-2 gap-2">
        <div><span class="font-semibold">Switch:</span> ${switchInfo.systemName}</div>
        <div><span class="font-semibold">Port:</span> ${switchInfo.port}</div>
        <div><span class="font-semibold">Mac:</span> ${switchInfo.mac || "N/A"}</div>
        <div><span class="font-semibold">Description:</span> ${switchInfo.description || "N/A"}</div>
      </div>
    `;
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
// ⚡ Événements DOM
// ----------------------------
document.addEventListener("DOMContentLoaded", () => {
  renderData();
  document.getElementById("refreshBtn").addEventListener("click", renderData);
  document.getElementById("captureBtn").addEventListener("click", runCapture);
});
