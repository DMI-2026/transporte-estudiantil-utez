// Si los módulos no cargan (por ejemplo, versiones mezcladas en la caché), se avisa en vez de dejar la página en blanco.
window.addEventListener("load", () => {
  setTimeout(() => {
    const app = document.getElementById("app");
    if (app && !app.children.length) {
      app.innerHTML = '<main style="font-family:system-ui;max-width:420px;margin:15vh auto;text-align:center"><h1 style="font-size:20px">No se pudo cargar el panel</h1><p>Recarga la página. Si sigue igual, usa Ctrl/⌘ + Shift + R.</p></main>';
    }
  }, 4000);
});
