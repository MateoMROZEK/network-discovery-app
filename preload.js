const { contextBridge, ipcRenderer } = require("electron");
const os = require("os");
const path = require("path");
const { spawn } = require("child_process");
const sudo = require("sudo-prompt");
const XLSX = require("xlsx"); // ← on peut l'exiger ici dans le preload
const fs = require("fs");
const si = require('systeminformation');

// ----------------------------
// Infos de l'ordinateur
// ----------------------------
function formatUptime(seconds) {
  seconds = Math.floor(seconds);

  const days = Math.floor(seconds / 86400);
  seconds %= 86400;

  const hours = Math.floor(seconds / 3600);
  seconds %= 3600;

  const minutes = Math.floor(seconds / 60);
  seconds %= 60;

  const parts = [];

  if (days > 0) parts.push(`${days} day${days > 1 ? "s" : ""}`);
  if (hours > 0) parts.push(`${hours}h`);
  if (minutes > 0) parts.push(`${minutes}m`);
  if (seconds > 0) parts.push(`${seconds}s`);

  return parts.join(" ");
}


function getDesktopInfos() {
  return {
    hostname: os.hostname(),
    username: os.userInfo().username,
    type: os.type(),
    uptime: formatUptime(os.uptime()),
    platform: os.platform(),
    arch: os.arch(),
    release: os.release(),
    cpus: os.cpus(),
    totalMem: (os.totalmem() / (1024 ** 3)).toFixed(2),
    freeMem: (os.freemem() / (1024 ** 3)).toFixed(2),
    network: os.networkInterfaces()
  };
}

async function getHardwareInfos(){
  return {
    system: await si.system(),
    cpu: await si.cpu(),
    memory: await si.mem(),
    memoryLayout: await si.memLayout(),
    battery: await si.battery(),
    graphics: await si.graphics(),
    osInfo: await si.osInfo(),
    users: await si.users(),
    disks: await si.diskLayout(),
    baseboard: await si.baseboard()
  }
}

// ----------------------------
// Infos réseau locales
// ----------------------------
function getLocalNetworkInfo() {
  const ifaces = os.networkInterfaces();
  let localIfaces = [];

  for (const name of Object.keys(ifaces)) {
    for (const i of ifaces[name]) {
      if (!i.internal) {
        localIfaces.push({
          name,
          ip: i.address,
          netmask: i.netmask,
          mac: i.mac,
          family: i.family,
        });
      }
    }
  }

  return { interfaces: localIfaces };
}

// ----------------------------
// Interfaces tcpdump
// ----------------------------
const tcpdumpPath = path.join(process.cwd(), "tcpdump.exe");

function getTcpdumpInterfaces(tcpdumpPath) {
  return new Promise((resolve) => {
    const command = `"${tcpdumpPath}" -D`;
    const options = { name: "Mateo MROZEK App" };

    sudo.exec(command, options, (err, stdout, stderr) => {
      if (err) {
        console.error("Erreur tcpdump -D:", err);
        return resolve([]);
      }

      const lines = stdout
        .split(/\r?\n/)
        .filter((l) => l.trim() && /^\d+\./.test(l));
      const interfaces = lines
        .map((line) => {
          const match = line.match(
            /^(\d+)\.\\Device\\{[A-F0-9\-]+\}\s+\((.+)\)$/
          );
          if (match) return { id: parseInt(match[1], 10), name: match[2] };
          return null;
        })
        .filter(Boolean);

      resolve(interfaces);
    });
  });
}

// ----------------------------
// Capture LLDP
// ----------------------------
function captureLLDP(tcpdumpPath, ifaceId) {
  return new Promise((resolve) => {
    const command = `${tcpdumpPath} -i ${ifaceId} -s 1500 -vv -c 5 ether proto 0x88cc`;
    const options = { name: "Mateo MROZEK App" };

    sudo.exec(command, options, (error, stdout, stderr) => {
      const switchInfo = {
        systemName: "Inconnu",
        port: "N/A",
        mac: "N/A",
        description: "N/A",
        networkType: "entreprise",
      };

      if (error) {
        switchInfo.networkType = "domestique";
        return resolve(switchInfo);
      }

      const lines = stdout.split(/\r?\n/);
      let hasTLV = false;

      for (const line of lines) {
        if (line.includes("System Name TLV")) {
          hasTLV = true;
          const match = line.match(/System Name TLV.*?:\s(.+)$/);
          if (match) switchInfo.systemName = match[1].trim();
        }

        if (line.includes("Port Description TLV")) {
          hasTLV = true;
          const match = line.match(/Port Description TLV.*?:\s(.+)$/);
          if (match) switchInfo.port = match[1].trim();
        }

        if (line.includes("Chassis ID TLV")) {
          hasTLV = true;
          const macMatch = lines.find((l) =>
            l.trim().match(/^0x0000:\s+([0-9a-f\s]+)/i)
          );
          if (macMatch) {
            const hexBytes = macMatch.match(/[0-9a-f]{2}/gi);
            if (hexBytes && hexBytes.length >= 6) {
              switchInfo.mac = hexBytes.slice(0, 6).join(":");
            }
          }
        }

        if (line.includes("System Description TLV")) {
          hasTLV = true;
          const descLines = lines.slice(
            lines.indexOf(line) + 1,
            lines.indexOf(line) + 4
          );
          switchInfo.description = descLines
            .map((l) => l.trim().replace(/^0x[0-9a-f]+:\s+/i, ""))
            .join(" ");
        }
      }

      if (!hasTLV) switchInfo.networkType = "domestique";

      resolve(switchInfo);
    });
  });
}

// ----------------------------
// Expose au renderer
// ----------------------------
contextBridge.exposeInMainWorld("netDiscovery", {
  getData: getLocalNetworkInfo,
  getLLDP: (ifaceId) => captureLLDP(tcpdumpPath, ifaceId),
  getTcpdumpInterfaces: () => getTcpdumpInterfaces(tcpdumpPath),
});

// ----------------------------
// Excel API
// ----------------------------

contextBridge.exposeInMainWorld("excelAPI", {
  saveExcel: (allSwitches, classroom) => {
    if (!allSwitches || Object.keys(allSwitches).length === 0) return false;

    const filePath = "NetworkSaved.xlsx";
    let wb;

    // 1️⃣ Si le fichier existe, on le lit ; sinon, nouveau workbook
    if (fs.existsSync(filePath)) {
      wb = XLSX.readFile(filePath);
    } else {
      wb = XLSX.utils.book_new();
    }

    for (const systemName in allSwitches) {
      const switchInfo = allSwitches[systemName];
      const sheetName = systemName.substring(0, 31); // Excel max 31 caractères
      let wsData = [];

      // 2️⃣ Si la feuille existe déjà, on récupère son contenu
      if (wb.Sheets[sheetName]) {
        wsData = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { header: 1 });
      } else {
        wsData.push(["Port", "System Name", "MAC", "Description", "Salle"]);
      }

      // 3️⃣ Ajouter la nouvelle ligne
const portNumber = parseInt(switchInfo.port, 10) || 1; // convertir en nombre
wsData[portNumber] = [  // <-- ici le +1 pour que port 1 → ligne 2, port 6 → ligne 7
  switchInfo.port,
  switchInfo.systemName,
  switchInfo.mac || "N/A",
  switchInfo.description || "N/A",
  classroom || "N/A",
];


      // 4️⃣ Mettre à jour la feuille
      const ws = XLSX.utils.aoa_to_sheet(wsData);
      wb.Sheets[sheetName] = ws;

      // 5️⃣ Si la feuille n'existait pas, il faut l'ajouter au workbook
      if (!wb.SheetNames.includes(sheetName)) {
        XLSX.utils.book_append_sheet(wb, ws, sheetName);
      }
    }

    // 6️⃣ Écrire le fichier mis à jour
    XLSX.writeFile(wb, filePath);
    return true;
  },
});

contextBridge.exposeInMainWorld("api", {
  testPort: (host, port) => ipcRenderer.invoke("test-port", host, port),
  appVersion: () => ipcRenderer.invoke("get-app-version"),
  checkUpdate: () => ipcRenderer.invoke("check-update"),
  desktopInfos: getDesktopInfos,
  hardware: getHardwareInfos,
});
