const { app, BrowserWindow, Menu, dialog, shell, ipcMain } = require("electron");
const net = require("net");
const path = require("path");
const https = require("https");


function createWindow() {
  const win = new BrowserWindow({
    width: 1000,
    height: 700,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      sandbox: false,
    },
  });

  win.loadFile("renderer/index.html");

  // Créer un menu simple avec des items directs
  const menuTemplate = [
    {
      label: "Refresh",
      click: () => {
        win.webContents.reload();
      },
    },
    {
      label: "About",
        click: async () => {
          const result = await dialog.showMessageBox(win, {
            type: "none",
            title: "About",
            message: `Network Discovery App\nVersion ${app.getVersion()}\n© 2025-2026 z3k.dev`,
            buttons: ["OK", "Check update", "Donate", "Visit z3k.dev"],
            cancelId: 0,
            noLink: true,
          });

          switch (result.response) {
            case 1: // Check update
              {
                const update = await checkForUpdateManual(win);
                break;
              }

            case 2: // Donate
              shell.openExternal("https://donate.stripe.com/3cs3dwdGsdqjchybIL");
              break;

            case 3: // Website
              shell.openExternal("https://z3k.dev");
              break;

            default:
              break;
          }

        }
      },
    ];

  const menu = Menu.buildFromTemplate(menuTemplate);
  Menu.setApplicationMenu(menu);
}

app.whenReady().then(createWindow);

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});


// Test de port
function testPort(host, port, timeout = 3000) {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let status = "timeout";

    socket.setTimeout(timeout);

    socket.on("connect", () => {
      status = "open";
      socket.destroy();
    });

    socket.on("timeout", () => socket.destroy());
    socket.on("error", () => (status = "closed"));

    socket.on("close", () => resolve(status));
    socket.connect(port, host);
  });
}

ipcMain.handle("test-port", async (event, host, port) => {
  return await testPort(host, port);
});
ipcMain.handle("get-app-version", () => {
  return app.getVersion();
});
ipcMain.handle("check-update", () => {
  return new Promise((resolve) => {
    const options = {
      hostname: "api.github.com",
      path: "/repos/MateoMROZEK/network-discovery-app/releases/latest",
      headers: {
        "User-Agent": "Network-Discovery-App"
      },
      timeout: 4000
    };

    const req = https.get(options, (res) => {
      let data = "";

      res.on("data", chunk => data += chunk);
      res.on("end", () => {
        try {
          const json = JSON.parse(data);
          resolve({
            online: true,
            latest: json.tag_name,
            url: json.html_url,
            current: app.getVersion()
          });
        } catch {
          resolve({ online: false });
        }
      });
    });

    req.on("error", () => resolve({ online: false }));
    req.on("timeout", () => {
      req.destroy();
      resolve({ online: false });
    });
  });
});

async function checkForUpdateManual(win) {
  const result = await new Promise((resolve) => {
    const options = {
      hostname: "api.github.com",
      path: "/repos/MateoMROZEK/network-discovery-app/releases/latest",
      headers: { "User-Agent": "Network-Discovery-App" },
      timeout: 4000
    };

    const req = https.get(options, (res) => {
      let data = "";
      res.on("data", chunk => data += chunk);
      res.on("end", () => {
        try {
          const json = JSON.parse(data);
          resolve({
            online: true,
            latest: json.tag_name,
            url: json.html_url
          });
        } catch {
          resolve({ online: false });
        }
      });
    });

    req.on("error", () => resolve({ online: false }));
    req.on("timeout", () => {
      req.destroy();
      resolve({ online: false });
    });
  });

  if (!result.online) {
    return dialog.showMessageBox(win, {
      type: "info",
      title: "Update",
      message: "Impossible de vérifier les mises à jour.\n(Aucune connexion Internet)",
      buttons: ["OK"]
    });
  }

  const current = app.getVersion();

  if (result.latest === current) {
    return dialog.showMessageBox(win, {
      type: "info",
      title: "Update",
      message: `Vous utilisez déjà la dernière version.\n(v${current})`,
      buttons: ["OK"]
    });
  }

  const choice = await dialog.showMessageBox(win, {
    type: "info",
    title: "Update available",
    message: `Nouvelle version disponible !\n\nActuelle : v${current}\nDisponible : v${result.latest}`,
    buttons: ["Télécharger", "Plus tard"],
    defaultId: 0
  });

  if (choice.response === 0) {
    shell.openExternal(result.url);
  }
}
