const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.join(__dirname, "..");
const read = (name) => fs.readFileSync(path.join(root, name), "utf8");

// Search + escaping units
const ctx = { console };
vm.createContext(ctx);
vm.runInContext(read("search.js"), ctx);
assert.strictEqual(ctx.normalizeArabic("أحمدُ فاطمةـــ على"), "احمد فاطمه علي");
assert.strictEqual(ctx.flexibleSearch("احمد", "أحمد محمد"), true);
assert.strictEqual(ctx.flexibleSearch("فاطمه", "فاطمة علي"), true);
assert.strictEqual(ctx.flexibleSearch("علي", "على حسن"), true);
assert.strictEqual(ctx.flexibleSearch("", "محمد"), false);
assert.strictEqual(ctx.escapeHtml('<img src=x onerror="1">'), "&lt;img src=x onerror=&quot;1&quot;&gt;");

// No shared cashier PIN or default shop code in shipped code
const shipped = fs.readdirSync(root)
  .filter((name) => /\.(js|html|gs)$/.test(name))
  .map(read)
  .join("\n");
assert.ok(!/appendRow\(\["shop_code",\s*"\d+"\s*\]\)/.test(shipped), "default shop code found");
assert.ok(!shipped.includes("???? ?????"), "mojibake loading text found");

// Backend contract used by the frontend
const backend = read("backend-main.gs");
for (const action of ["getNames", "markCard", "undoCard", "addName", "editName", "movePerson",
  "archiveName", "restoreName", "replaceSheet", "getDashboard", "getLog", "listUsers"]) {
  assert.ok(backend.includes(`case "${action}"`), `backend missing action ${action}`);
}
assert.ok(backend.includes("cashier_can_see_card_password"), "card-password permission missing");
assert.ok(!/CASHIER_(ADMIN|USER)_PIN/.test(shipped), "hardcoded cashier PIN found");
assert.ok(!/1067892431392|AKfyc|1eaXy15S8/.test(shipped), "personal deployment IDs leaked into commercial copy");
for (const action of ["getSettings", "setCardPasswordPermission", "getLicense", "activateLicense", "getCloudData", "setCloudData"]) {
  assert.ok(backend.includes(`case "${action}"`), `backend missing commercial action ${action}`);
}
assert.ok(read("config.js").includes("PUT_APPS_SCRIPT_WEB_APP_URL_HERE"), "config placeholders missing");
assert.ok(read("demo.js").includes("tamweenProDemoV1"), "demo mode missing");
assert.ok(!read("index.html").includes("<script>"), "inline scripts are blocked by CSP");

// Referenced local assets exist; dynamic IDs are allow-listed
const html = read("index.html");
const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));
const dynamicIds = new Set([
  "sidebarToggleButton", "sidebarDismissLayer", "tamweenFreeBtn", "tamweenCompleteBtn", "tamweenPaid",
  "mobileSalesTotal", "mobileNetTotal", "mobileInvoiceCount", "mobileRecentInvoices",
  "mobileLowStockCount", "mobileLowStockList"
]);
for (const file of fs.readdirSync(root).filter((name) => name.endsWith(".js"))) {
  const text = read(file);
  for (const match of text.matchAll(/getElementById\("([^"]+)"\)/g)) {
    assert.ok(ids.has(match[1]) || dynamicIds.has(match[1]), `${file} references missing #${match[1]}`);
  }
}
for (const match of html.matchAll(/(?:src|href)="([^"#]+)"/g)) {
  const url = match[1];
  if (/^https?:/.test(url)) continue;
  assert.ok(fs.existsSync(path.join(root, url.split("?")[0])), `missing asset ${url}`);
}

// Tamween quota guards are present
const tamween = read("tamween.js");
assert.ok(tamween.includes("disbursedQtyForCard"), "repeat disbursement guard missing");
assert.ok(tamween.includes("remainingQuotaFor"), "quota cap missing");
assert.ok(tamween.includes("remainingQty"), "partial advance settlement missing");

console.log("All tamween-app tests passed.");
