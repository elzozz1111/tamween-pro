/* api.js - single fetch layer to Apps Script (text/plain avoids CORS preflight) */
const API_URL = (window.APP_CONFIG && APP_CONFIG.apiUrl) || "";

async function apiCall(action, payload) {
  payload = payload || {};
  if (window.DemoAPI && DemoAPI.enabled) return DemoAPI.call(action, payload);
  const lastActivity = parseInt(localStorage.getItem(ACTIVITY_KEY) || "0", 10);
  if (action !== "login" && lastActivity && Date.now() - lastActivity > INACTIVITY_LIMIT) {
    session = { token: null, expiry: 0, appToken: null, sessionExpiry: 0, role: null, name: null, email: null };
    saveSession();
    showLogin("انتهت الجلسة بسبب عدم النشاط. سجّل الدخول مرة أخرى.");
    return { success: false, error: "SESSION_EXPIRED", ar: "انتهت الجلسة بسبب عدم النشاط." };
  }
  touchActivity();
  if (!navigator.onLine) return { success: false, error: "OFFLINE", ar: "لا يوجد اتصال بالإنترنت." };
  const body = JSON.stringify(Object.assign({
    action: action,
    idToken: session.token || null,
    sessionToken: session.appToken || null,
    device: (navigator.userAgent || "Web").slice(0, 60)
  }, payload));
  try {
    const resp = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: body
    });
    const res = await resp.json();
    if (typeof res.ok === "boolean" && typeof res.success === "undefined") {
      res.success = res.ok;
    }
    if (res.error === "duplicate") {
      res.error = "DUPLICATE_WARNING";
      res.ar = res.ar || "الاسم موجود بالفعل في الشيت الوجهة.";
    }
    if (!res.success && ["INVALID_TOKEN", "SESSION_EXPIRED", "NOT_REGISTERED", "DISABLED"].indexOf(res.error) !== -1) {
      session.token = null;
      session.expiry = 0;
      session.appToken = null;
      session.sessionExpiry = 0;
      saveSession();
      showLogin(res.ar);
      if (typeof prepareExplicitGoogleLogin === "function") prepareExplicitGoogleLogin();
      else renderGoogleButton();
    }
    return res;
  } catch (err) {
    return { success: false, error: "NETWORK", ar: "تعذر الاتصال بالخادم. تأكد من الإنترنت." };
  }
}
