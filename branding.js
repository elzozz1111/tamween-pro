/* Apply commercial branding from config.js */
(function () {
  "use strict";
  function applyBranding() {
    var cfg = window.APP_CONFIG || {};
    if (cfg.appName) {
      document.title = cfg.appName;
      document.querySelectorAll("[data-brand-name]").forEach(function (el) {
        el.textContent = cfg.appName;
      });
    }
    var footer = document.getElementById("brandFooter");
    if (footer) {
      var parts = [];
      if (cfg.sellerName) parts.push("تطوير " + cfg.sellerName);
      if (cfg.supportPhone) parts.push("الدعم: " + cfg.supportPhone);
      if (cfg.supportEmail) parts.push(cfg.supportEmail);
      footer.textContent = parts.join(" • ");
      footer.classList.toggle("hidden", !parts.length);
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", applyBranding);
  else applyBranding();
})();
