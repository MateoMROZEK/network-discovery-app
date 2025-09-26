const { contextBridge } = require("electron");
const os = require("os");
const path = require("path");
const { spawn } = require("child_process");
const sudo = require("sudo-prompt"); // nécessite `npm install sudo-prompt`

// Récupération des infos réseau locales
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

const tcpdumpPath = path.join(process.cwd(), "tcpdump.exe");
// Capture LLDP via tcpdump en admin
function getTcpdumpInterfaces(tcpdumpPath) {
  return new Promise((resolve) => {
    const tcpdumpPath1 = path.join(process.cwd(), "tcpdump.exe");
    const command = `"${tcpdumpPath1}" -D`;

    const options = { name: "Mateo MROZEK App" };

    sudo.exec(command, options, (err, stdout, stderr) => {
      if (err) {
        console.error("Erreur tcpdump -D:", err);
        return resolve([]);
      }
      console.log("Lancement de getTcpdumpInterfaces:", command);

      const lines = stdout
        .split(/\r?\n/)
        .filter((l) => l.trim() && /^\d+\./.test(l));
      const interfaces = lines
        .map((line) => {
          const match = line.match(
            /^(\d+)\.\\Device\\{[A-F0-9\-]+\}\s+\((.+)\)$/
          );
          if (match) {
            return {
              id: parseInt(match[1], 10),
              name: match[2],
            };
          }
          return null;
        })
        .filter(Boolean);

      resolve(interfaces);
    });
  });
}

function captureLLDP(tcpdumpPath, ifaceId) {
  return new Promise((resolve) => {
    const tcpdumpPath1 = path.join(process.cwd(), "tcpdump.exe");
    const command = `${tcpdumpPath1} -i ${ifaceId} -s 1500 -vv -c 5 ether proto 0x88cc`;

    console.log("Lancement de captureLLDP:", command);

    const options = { name: "Mateo MROZEK App" };

    sudo.exec(command, options, (error, stdout, stderr) => {
      console.log(stdout);
      if (error) {
        console.error("Erreur tcpdump:", error);
        return resolve({
          systemName: "Inconnu",
          port: "N/A",
          mac: "N/A",
          description: "N/A",
          networkType: "domestique",
        });
      }

      const switchInfo = {
        systemName: "Inconnu",
        port: "N/A",
        mac: "N/A",
        description: "N/A",
        networkType: "entreprise", // par défaut
      };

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

      if (!hasTLV) {
        switchInfo.networkType = "domestique"; // pas de TLV détecté → réseau maison
      }

      resolve(switchInfo);
    });
  });
}

// Expose au renderer
contextBridge.exposeInMainWorld("netDiscovery", {
  getData: getLocalNetworkInfo,
  getLLDP: (ifaceId) => captureLLDP(tcpdumpPath, ifaceId),
  getTcpdumpInterfaces: () => getTcpdumpInterfaces(tcpdumpPath),
});
