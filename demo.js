/* demo.js - safe in-browser demo when no customer backend is configured.
   Demo data stays in this browser only and never touches a real shop. */
(function () {
  "use strict";
  var KEY = "tamweenProDemoV1";
  var cfg = window.APP_CONFIG || {};
  var enabled = cfg.demoMode === true ||
    !cfg.apiUrl || cfg.apiUrl.indexOf("PUT_") === 0 ||
    !cfg.googleClientId || cfg.googleClientId.indexOf("PUT_") === 0;

  function monthNow() { return new Date().getMonth() + 1; }
  function months(punched) {
    var list = [];
    for (var i = 1; i <= 12; i++) list.push(punched.indexOf(i) !== -1);
    return list;
  }
  function seed() {
    var m = monthNow();
    return {
      names: [
        { sheet: "المنطقة أ", row: 3, serial: 1, name: "أحمد محمد علي", year: "2026", months: months([m]), notes: "", cardMembers: "4", cardPassword: "123456" },
        { sheet: "المنطقة أ", row: 4, serial: 2, name: "فاطمة السيد حسن", year: "2026", months: months([]), notes: "بطاقة جديدة", cardMembers: "3", cardPassword: "654321" },
        { sheet: "المنطقة أ", row: 5, serial: 3, name: "محمود عبد الرحمن", year: "2026", months: months([m]), notes: "", cardMembers: "5", cardPassword: "112233" },
        { sheet: "المنطقة أ", row: 6, serial: 4, name: "سارة خالد إبراهيم", year: "2026", months: months([]), notes: "", cardMembers: "2", cardPassword: "445566" },
        { sheet: "المنطقة ب", row: 3, serial: 1, name: "حسن علي محمود", year: "2026", months: months([]), notes: "", cardMembers: "4", cardPassword: "778899" },
        { sheet: "المنطقة ب", row: 4, serial: 2, name: "منى أحمد سمير", year: "2026", months: months([m]), notes: "", cardMembers: "3", cardPassword: "990011" },
        { sheet: "المنطقة ب", row: 5, serial: 3, name: "كريم وليد حسن", year: "2026", months: months([]), notes: "", cardMembers: "6", cardPassword: "121212" },
        { sheet: "المنطقة ب", row: 6, serial: 4, name: "هبة محمد رضوان", year: "2026", months: months([]), notes: "", cardMembers: "4", cardPassword: "343434" }
      ],
      archived: [],
      users: [
        { email: "owner@demo.local", name: "ELZOZZ", role: "owner", status: "active", lastLogin: new Date().toISOString() },
        { email: "cashier@demo.local", name: "كاشير تجريبي", role: "cashier", status: "active", lastLogin: new Date().toISOString() }
      ],
      log: [
        { ts: new Date().toISOString(), email: "owner@demo.local", action: "register", name: "ELZOZZ", sheet: "", month: "" },
        { ts: new Date().toISOString(), email: "cashier@demo.local", action: "punch", name: "أحمد محمد علي", sheet: "المنطقة أ", month: m }
      ],
      cashierCanSeeCardPassword: true,
      licenseExpires: "2027-12-31",
      cloud: { version: 0, updatedAt: "", data: {} }
    };
  }
  function load() {
    try {
      var parsed = JSON.parse(localStorage.getItem(KEY) || "null");
      if (parsed && Array.isArray(parsed.names)) return parsed;
    } catch (e) { /* reseed below */ }
    var data = seed();
    save(data);
    return data;
  }
  function save(data) { localStorage.setItem(KEY, JSON.stringify(data)); }
  function findName(data, sheet, row) {
    return data.names.find(function (item) { return item.sheet === sheet && Number(item.row) === Number(row); });
  }
  function log(data, action, name, sheet, month) {
    data.log.unshift({ ts: new Date().toISOString(), email: "owner@demo.local", action: action, name: name || "", sheet: sheet || "", month: month || "" });
  }
  function seedLocalShopData() {
    if (!localStorage.getItem("tamweenCashierLocalV1")) {
      localStorage.setItem("tamweenCashierLocalV1", JSON.stringify({
        products: [
          { id: "demo-sugar", name: "سكر 1 كيلو", price: 35, barcode: "200000000001", stock: 50, category: "تموين", image: "" },
          { id: "demo-oil", name: "زيت 800 مل", price: 65, barcode: "200000000002", stock: 40, category: "تموين", image: "" },
          { id: "demo-rice", name: "أرز 1 كيلو", price: 32, barcode: "200000000003", stock: 60, category: "تموين", image: "" },
          { id: "demo-tea", name: "شاي 250 جرام", price: 55, barcode: "200000000004", stock: 25, category: "مشروبات", image: "" }
        ],
        sales: [], expenses: [], movements: [], suspendedOrders: [], nextInvoiceNumber: 1
      }));
    }
    if (!localStorage.getItem("tamweenDisbursementV1")) {
      localStorage.setItem("tamweenDisbursementV1", JSON.stringify({
        goods: [
          { id: "demo-sugar", name: "سكر", price: 12.5, stock: 100, quotaPerPerson: 1 },
          { id: "demo-oil", name: "زيت", price: 30, stock: 80, quotaPerPerson: 1 },
          { id: "demo-rice", name: "أرز", price: 15, stock: 90, quotaPerPerson: 1 }
        ],
        advances: [], disbursements: []
      }));
    }
    if (!localStorage.getItem("tamweenShopName")) localStorage.setItem("tamweenShopName", "محل ELZOZZ التجريبي");
  }

  async function call(action, payload) {
    payload = payload || {};
    var data = load();
    var item, index;
    switch (action) {
      case "login":
        return { success: true, role: "owner", name: "ELZOZZ", email: "owner@demo.local", sessionToken: "demo-session", sessionExpiry: Date.now() + 30 * 24 * 60 * 60 * 1000 };
      case "getNames":
        return { success: true, data: data.names };
      case "getSheetsList":
        return { success: true, sheets: Array.from(new Set(data.names.map(function (n) { return n.sheet; }))) };
      case "markCard":
      case "undoCard":
        item = findName(data, payload.sheet, payload.row);
        if (!item) return { success: false, ar: "الاسم غير موجود في البيانات التجريبية." };
        if (action === "markCard" && item.months[payload.month - 1]) {
          return { success: false, error: "ALREADY_PUNCHED", ar: "البطاقة مضروبة بالفعل هذا الشهر.", punchedBy: "كاشير تجريبي", punchedAt: new Date().toLocaleString("ar-EG") };
        }
        item.months[payload.month - 1] = action === "markCard";
        log(data, action === "markCard" ? "punch" : "undo", item.name, item.sheet, payload.month);
        save(data);
        return { success: true };
      case "addName": {
        var rows = data.names.filter(function (n) { return n.sheet === payload.sheet; });
        var row = rows.length ? Math.max.apply(null, rows.map(function (n) { return n.row; })) + 1 : 3;
        var serial = rows.length ? Math.max.apply(null, rows.map(function (n) { return Number(n.serial) || 0; })) + 1 : 1;
        data.names.push({ sheet: payload.sheet, row: row, serial: serial, name: payload.name, year: "2026", months: months([]), notes: "", cardMembers: "1", cardPassword: "" });
        log(data, "add", payload.name, payload.sheet, "");
        save(data);
        return { success: true, row: row, serial: serial };
      }
      case "editName":
        item = findName(data, payload.sheet, payload.row);
        if (!item) return { success: false, ar: "الاسم غير موجود." };
        item.name = payload.name; item.notes = payload.notes || "";
        item.cardMembers = String(payload.cardMembers || "1"); item.cardPassword = payload.cardPassword || "";
        log(data, "edit", item.name, item.sheet, "");
        save(data);
        return { success: true };
      case "movePerson": {
        index = data.names.findIndex(function (n) { return n.sheet === payload.sourceSheet && String(n.serial) === String(payload.personId); });
        if (index === -1) return { success: false, ar: "الاسم غير موجود." };
        item = data.names[index];
        var destRows = data.names.filter(function (n) { return n.sheet === payload.destinationSheet; });
        item.sheet = payload.destinationSheet;
        item.row = destRows.length ? Math.max.apply(null, destRows.map(function (n) { return n.row; })) + 1 : 3;
        item.serial = destRows.length ? Math.max.apply(null, destRows.map(function (n) { return Number(n.serial) || 0; })) + 1 : 1;
        log(data, "move", item.name, item.sheet, "");
        save(data);
        return { success: true, row: item.row };
      }
      case "archiveName":
        index = data.names.findIndex(function (n) { return n.sheet === payload.sheet && Number(n.row) === Number(payload.row); });
        if (index === -1) return { success: false, ar: "الاسم غير موجود." };
        data.archived.push(data.names.splice(index, 1)[0]);
        save(data);
        return { success: true };
      case "getArchived":
        return { success: true, data: data.archived };
      case "restoreName":
        item = data.archived.splice(Number(payload.archiveRow) || 0, 1)[0];
        if (item) data.names.push(item);
        save(data);
        return { success: true };
      case "replaceSheet":
        return { success: true };
      case "getSheetUrl":
        return { success: true, url: "#" };
      case "getDashboard": {
        var month = Number(payload.month) || monthNow();
        var punched = data.names.filter(function (n) { return n.months[month - 1]; }).length;
        var sheets = {};
        data.names.forEach(function (n) {
          sheets[n.sheet] = sheets[n.sheet] || { sheet: n.sheet, total: 0, punched: 0 };
          sheets[n.sheet].total++;
          if (n.months[month - 1]) sheets[n.sheet].punched++;
        });
        return {
          success: true, month: month, total: data.names.length, punched: punched,
          remaining: data.names.length - punched,
          sheets: Object.values(sheets), recent: data.log.slice(0, 10)
        };
      }
      case "getLog":
        return { success: true, log: data.log };
      case "listUsers":
        return { success: true, users: data.users, primary: "owner@demo.local" };
      case "preAuthorizeOwner":
        data.users.push({ email: payload.target, name: "", role: "owner", status: "pending", lastLogin: "" });
        save(data);
        return { success: true };
      case "setRole":
      case "setStatus":
      case "deleteUser": {
        var user = data.users.find(function (u) { return u.email === payload.target; });
        if (action === "deleteUser") data.users = data.users.filter(function (u) { return u.email !== payload.target; });
        else if (user && action === "setRole") user.role = payload.role;
        else if (user) user.status = payload.status;
        save(data);
        return { success: true };
      }
      case "changeShopCode":
        return { success: true };
      case "getSettings":
        return { success: true, cashierCanSeeCardPassword: data.cashierCanSeeCardPassword };
      case "setCardPasswordPermission":
        data.cashierCanSeeCardPassword = Boolean(payload.allowed);
        save(data);
        return { success: true, cashierCanSeeCardPassword: data.cashierCanSeeCardPassword };
      case "getLicense":
        return { success: true, valid: true, configured: true, expires: data.licenseExpires, ar: "" };
      case "activateLicense":
        return { success: true, valid: true, configured: true, expires: data.licenseExpires, ar: "" };
      case "getCloudData":
        return { success: true, version: data.cloud.version, updatedAt: data.cloud.updatedAt, data: data.cloud.data };
      case "setCloudData":
        if (!payload.force && Number(payload.baseVersion || 0) !== data.cloud.version) {
          return { success: false, error: "CONFLICT", version: data.cloud.version, updatedAt: data.cloud.updatedAt, ar: "فيه نسخة سحابية تجريبية أحدث." };
        }
        data.cloud = { version: data.cloud.version + 1, updatedAt: new Date().toISOString(), data: payload.data || {} };
        save(data);
        return { success: true, version: data.cloud.version, updatedAt: data.cloud.updatedAt };
      default:
        return { success: false, error: "UNKNOWN_ACTION", ar: "إجراء غير معروف في الوضع التجريبي." };
    }
  }

  window.DemoAPI = { enabled: enabled, call: call, seedLocalShopData: seedLocalShopData };
  if (enabled) {
    seedLocalShopData();
    document.addEventListener("DOMContentLoaded", function () {
      setTimeout(function () {
        var login = document.getElementById("loginScreen");
        var shell = document.getElementById("appShell");
        if (!login || !shell || !shell.classList.contains("hidden")) return;
        try {
          if (typeof initAuth === "function") initAuth();
        } catch (error) { /* fall through to manual demo entry */ }
        if (shell.classList.contains("hidden")) {
          login.classList.add("hidden");
          shell.classList.remove("hidden");
          var name = document.getElementById("userName");
          var role = document.getElementById("userRole");
          if (name) name.textContent = "ELZOZZ";
          if (role) role.textContent = "صاحب المحل";
          if (typeof onAuthReady === "function") onAuthReady();
        }
      }, 300);
      var banner = document.createElement("div");
      banner.textContent = "وضع تجريبي — بيانات وهمية على هذا الجهاز فقط";
      banner.style.cssText = "position:fixed;inset-inline:0;bottom:0;z-index:9999;background:#0f4c3a;color:#fff;text-align:center;padding:6px;font-weight:700";
      document.body.appendChild(banner);
    });
  }
})();
