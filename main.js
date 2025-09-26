const { app, BrowserWindow, Menu, dialog, shell } = require("electron");
const path = require("path");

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
            message: "Network Discovery App\nVersion 1.0\n© 2025 z3k.dev",
            buttons: ["OK", "Donate", "Visit z3k.dev"],
            cancelId: 0,
            noLink: true,
          });

          switch (result.response) {
            case 1:
            // Ouvre la page de donation
            shell.openExternal("https://donate.stripe.com/3cs3dwdGsdqjchybIL");
            break;
          case 2:
            // Ouvre ton site
            shell.openExternal("https://z3k.dev");
            break;
          default:
            // OK ou autre -> rien
            break;
        }
      },
    }
  ];

  const menu = Menu.buildFromTemplate(menuTemplate);
  Menu.setApplicationMenu(menu);
}

app.whenReady().then(createWindow);

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
