/* backup.js - export/import local-only shop data (cashier + tamween + year archives) */
(function () {
  "use strict";
  var KEYS = ["tamweenCashierLocalV1", "tamweenDisbursementV1", "tamween_year_archives_v1"];

  function stripSecrets(value) {
    if (Array.isArray(value)) return value.map(stripSecrets);
    if (value && typeof value === "object") {
      var out = {};
      Object.keys(value).forEach(function (key) {
        if (key === "cardPassword") return;
        out[key] = stripSecrets(value[key]);
      });
      return out;
    }
    return value;
  }

  function exportBackup() {
    if (typeof session === "undefined" || session.role !== "owner") {
      showToast("النسخ الاحتياطي متاح لصاحب المحل فقط.", true);
      return;
    }
    var payload = { app: "tamween-app", version: 1, exportedAt: new Date().toISOString(), data: {} };
    KEYS.forEach(function (key) {
      var raw = localStorage.getItem(key);
      if (!raw) return;
      try { payload.data[key] = stripSecrets(JSON.parse(raw)); } catch (e) { /* skip corrupt key */ }
    });
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var link = document.createElement("a");
    link.href = url;
    link.download = "tamween-backup-" + new Date().toISOString().slice(0, 10) + ".json";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    showToast("تم تنزيل النسخة الاحتياطية.");
  }

  function importBackup(file) {
    if (typeof session === "undefined" || session.role !== "owner") {
      showToast("الاستيراد متاح لصاحب المحل فقط.", true);
      return;
    }
    file.text().then(function (text) {
      var payload = JSON.parse(text);
      if (!payload || payload.app !== "tamween-app" || !payload.data || typeof payload.data !== "object") {
        throw new Error("bad backup");
      }
      var keys = KEYS.filter(function (key) { return Object.prototype.hasOwnProperty.call(payload.data, key); });
      if (!keys.length) throw new Error("empty backup");
      confirmDialog("سيتم استبدال بيانات الكاشير والتموين والأرشيف المحلي على هذا الجهاز بالنسخة المستوردة. متابعة؟", function () {
        var previous = {};
        try {
          keys.forEach(function (key) {
            previous[key] = localStorage.getItem(key);
            localStorage.setItem(key, JSON.stringify(stripSecrets(payload.data[key])));
          });
        } catch (error) {
          keys.forEach(function (key) {
            if (previous[key] === null || previous[key] === undefined) localStorage.removeItem(key);
            else localStorage.setItem(key, previous[key]);
          });
          showToast("تعذر الاستيراد، وتمت إعادة البيانات السابقة.", true);
          return;
        }
        showToast("تم الاستيراد. سيتم إعادة تحميل البرنامج.");
        setTimeout(function () { location.reload(); }, 600);
      }, "استيراد");
    }).catch(function () {
      showToast("ملف النسخة الاحتياطية غير صالح.", true);
    });
  }

  var CLOUD_META_KEY = "tamweenCloudMetaV1";
  function cloudMeta() {
    try { return JSON.parse(localStorage.getItem(CLOUD_META_KEY) || "{}"); } catch (e) { return {}; }
  }
  function setCloudStatus(text) {
    var box = document.getElementById("cloudSyncStatus");
    if (box) box.textContent = text;
  }
  function localPayload() {
    var data = {};
    KEYS.forEach(function (key) {
      var raw = localStorage.getItem(key);
      if (!raw) return;
      try { data[key] = stripSecrets(JSON.parse(raw)); } catch (e) { /* skip corrupt key */ }
    });
    return data;
  }
  async function cloudPush(force) {
    if (typeof session === "undefined" || session.role !== "owner") {
      showToast("المزامنة السحابية متاحة لصاحب المحل فقط.", true);
      return;
    }
    var meta = cloudMeta();
    var res = await apiCall("setCloudData", { data: localPayload(), baseVersion: meta.version || 0, force: Boolean(force) });
    if (res.success) {
      localStorage.setItem(CLOUD_META_KEY, JSON.stringify({ version: res.version, updatedAt: res.updatedAt }));
      setCloudStatus("آخر رفع سحابي: " + res.updatedAt + " (نسخة " + res.version + ")");
      showToast("تم الرفع للسحابة.");
    } else if (res.error === "CONFLICT" && !force) {
      confirmDialog(res.ar + " ترفع نسخة الجهاز دي بالقوة؟", function () { cloudPush(true); }, "رفع بالقوة");
    } else {
      showToast(res.ar || "فشل الرفع للسحابة", true);
    }
  }
  async function cloudPull() {
    if (typeof session === "undefined" || session.role !== "owner") {
      showToast("المزامنة السحابية متاحة لصاحب المحل فقط.", true);
      return;
    }
    var res = await apiCall("getCloudData");
    if (!res.success) { showToast(res.ar || "فشل التنزيل من السحابة", true); return; }
    if (!res.version) { showToast("مفيش نسخة سحابية لسه.", true); return; }
    confirmDialog("سيتم استبدال بيانات هذا الجهاز بالنسخة السحابية " + res.version + " (" + res.updatedAt + "). متابعة؟", function () {
      KEYS.forEach(function (key) {
        if (Object.prototype.hasOwnProperty.call(res.data, key)) {
          localStorage.setItem(key, JSON.stringify(stripSecrets(res.data[key])));
        }
      });
      localStorage.setItem(CLOUD_META_KEY, JSON.stringify({ version: res.version, updatedAt: res.updatedAt }));
      showToast("تم التنزيل. سيتم إعادة تحميل البرنامج.");
      setTimeout(function () { location.reload(); }, 600);
    }, "تنزيل");
  }

  document.addEventListener("DOMContentLoaded", function () {
    var exportBtn = document.getElementById("localBackupExportBtn");
    var importBtn = document.getElementById("localBackupImportBtn");
    var importInput = document.getElementById("localBackupImportInput");
    if (exportBtn) exportBtn.addEventListener("click", exportBackup);
    var pushBtn = document.getElementById("cloudPushBtn");
    var pullBtn = document.getElementById("cloudPullBtn");
    if (pushBtn) pushBtn.addEventListener("click", function () { cloudPush(false); });
    if (pullBtn) pullBtn.addEventListener("click", cloudPull);
    var shopNameInput = document.getElementById("shopDisplayName");
    var shopNameSave = document.getElementById("shopDisplayNameSave");
    if (shopNameInput) shopNameInput.value = localStorage.getItem("tamweenShopName") || (window.APP_CONFIG && APP_CONFIG.shopName) || "";
    if (shopNameSave && shopNameInput) {
      shopNameSave.addEventListener("click", function () {
        localStorage.setItem("tamweenShopName", shopNameInput.value.trim());
        showToast("تم حفظ اسم المحل.");
      });
    }
    var meta = cloudMeta();
    if (meta.version) setCloudStatus("آخر مزامنة معروفة: نسخة " + meta.version + " (" + (meta.updatedAt || "") + ")");
    if (importBtn && importInput) {
      importBtn.addEventListener("click", function () { importInput.click(); });
      importInput.addEventListener("change", function () {
        if (importInput.files && importInput.files[0]) importBackup(importInput.files[0]);
        importInput.value = "";
      });
    }
  });
})();
