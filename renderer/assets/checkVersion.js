// ======================================================
// 🔄 UPDATE CHECKER (CACHED)
// ======================================================

const UPDATE_CACHE_KEY = "lastUpdateCheck";
const UPDATE_CACHE_DELAY = 24 * 60 * 60 * 1000;

async function checkForUpdates() {

  const el = document.getElementById("update-info");
  if (!el) return;

  const now = Date.now();
  const lastCheck = parseInt(localStorage.getItem(UPDATE_CACHE_KEY) || "0");

  // Toujours afficher la dernière date connue
  const displayDate = lastCheck || now;
  el.textContent = `Dernière vérification logiciel : ${new Date(displayDate).toLocaleString()}`;

  if (now - lastCheck < UPDATE_CACHE_DELAY) return;

  try {

    const result = await window.api.checkUpdate();
    localStorage.setItem(UPDATE_CACHE_KEY, now.toString());

    if (!result.online) return;

    if (result.latest !== result.current) {

      el.innerHTML = `
        🔔 Nouvelle version disponible (v${result.latest}) —
        <a href="#" id="update-link" class="text-blue-600 underline">Télécharger</a><br>
        Dernière vérification logiciel : ${new Date(now).toLocaleString()}
      `;

      document.getElementById("update-link")
        .addEventListener("click", () => window.open(result.url));
    }

  } catch (e) {
    console.warn("Update check failed:", e);
  }
}

// expose global
window.checkForUpdates = checkForUpdates;
