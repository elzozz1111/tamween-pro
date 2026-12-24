window.appModulesReady = true;
window.dispatchEvent(new Event("appmodulesready"));
if (typeof initAuth === "function") initAuth();
if ("serviceWorker" in navigator) {
  window.addEventListener("load", function () {
    navigator.serviceWorker.register("./sw.js").catch(function () {});
  });
}
