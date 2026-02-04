async function loadPartial(id, file) {
  const res = await fetch(`partials/${file}`);
  document.getElementById(id).innerHTML = await res.text();
}

async function loadAllPartials() {
  await loadPartial("header", "header.html");
  await loadPartial("nav", "nav.html");
  await loadPartial("tab-discovery-container", "tab-discovery.html");
  await loadPartial("tab-services-container", "tab-services.html");
  await loadPartial("footer", "footer.html");
}

document.addEventListener("DOMContentLoaded", async () => {
  await loadAllPartials();

  // 👇 lance ton app après injection
  initApp();
});
