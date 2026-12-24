/* tamween.js - صرف السلع التموينية - كامل */
(function(){
"use strict";
var KEY = "tamweenDisbursementV1";
var data = null;
var selected = null;
var cart = [];

function load(){
  try{ var s = localStorage.getItem(KEY); if(s) data = JSON.parse(s); }catch(e){ data = null; }
  if(!data || !Array.isArray(data.goods)) data = {goods:[], advances:[], disbursements:[]};
  data.goods = data.goods || []; data.advances = data.advances || []; data.disbursements = data.disbursements || [];
  data.advances.forEach(function(a){
    if (typeof a.remainingQty !== "number") a.remainingQty = a.settled ? 0 : Number(a.qty || 0);
    a.settled = a.remainingQty <= 0;
  });
  return data;
}
function save(){
  try{ localStorage.setItem(KEY, JSON.stringify(data)); return true; }
  catch(e){ alert("تعذر حفظ بيانات التموين على هذا الجهاز. قد تكون مساحة التخزين ممتلئة."); return false; }
}
function snapshotData(){ return JSON.parse(JSON.stringify(data)); }
function restoreData(snap){ data = snap; }
function id(){ return Date.now().toString(36)+Math.random().toString(36).slice(2,8); }
function monthKey(){ var d=new Date(); return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0"); }
function money(n){ return new Intl.NumberFormat("ar-EG",{maximumFractionDigits:2}).format(Number(n||0))+" ج.م"; }
function el(i){ return document.getElementById(i); }
function esc(t){ var d=document.createElement("div"); d.textContent=String(t==null?"":t); return d.innerHTML; }

function showScreen(screenId){
  ["screen-home","screen-names","screen-dash","screen-remain","screen-shop","screen-archive","screen-users","screen-log","screen-tamween","screen-mobile-punched","screen-mobile-remaining"].forEach(function(s){
    var sec=document.getElementById(s); if(sec) sec.classList.toggle("hidden", s!==screenId);
  });
}
function open(){
  load(); selected=null; cart=[];
  if(el("tamweenCardSearch")) el("tamweenCardSearch").value="";
  if(el("tamweenCardResults")) el("tamweenCardResults").innerHTML="";
  if(el("tamweenCardInfo")) el("tamweenCardInfo").classList.add("hidden");
  if(el("tamweenQuotaBox")) el("tamweenQuotaBox").innerHTML='<div class="empty-state">دور على البطاقة الأول بالاسم.</div>';
  renderGoods(); renderAdvances(); renderHistory(); renderCart(); switchTab("disburse");
}
window.tamweenOpen = open;

function switchTab(tab){
  ["disburse","goods","advances","history"].forEach(function(t){
    var p=el("tamweenTab-"+t); if(p) p.classList.toggle("hidden", t!==tab);
  });
  document.querySelectorAll("[data-tamween-tab]").forEach(function(b){ b.classList.toggle("active", b.dataset.tamweenTab===tab); });
  if(tab==="goods") renderGoods();
  if(tab==="advances") renderAdvances();
  if(tab==="history") renderHistory();
}

function searchCard(){
  var q = el("tamweenCardSearch").value.trim();
  var box = el("tamweenCardResults"); box.innerHTML="";
  if(q.length<1) return;
  var list = (typeof allNames!=="undefined" ? allNames : []).filter(function(n){
    return n.name && (typeof flexibleSearch === "function" ? flexibleSearch(q, n.name) : n.name.indexOf(q)!==-1);
  }).slice(0,20);
  if(!list.length){ box.innerHTML='<div class="empty-state">مفيش اسم مطابق. اتأكد ان الاسم موجود في الأسماء.</div>'; return; }
  list.forEach(function(n){
    var b=document.createElement("button"); b.type="button"; b.className="panel-card";
    b.style.cssText="text-align:right;width:100%;margin-bottom:6px;cursor:pointer";
    b.textContent=n.name+" - شيت "+n.sheet+" - أفراد: "+(n.cardMembers||"؟");
    b.onclick=function(){ selectCard(n); };
    box.appendChild(b);
  });
}
function selectCard(n){
  var members=parseInt(n.cardMembers,10);
  if(!members||members<1){
    var v=prompt("عدد أفراد البطاقة مش متسجل، اكتبه:","2");
    members=parseInt(v,10); if(!members||members<1) return;
  }
  selected={name:n.name, sheet:n.sheet, row:n.row, members:members};
  el("tamweenCardResults").innerHTML="";
  el("tamweenCardInfo").classList.remove("hidden");
  el("tamweenCardName").textContent=n.name+" ("+n.sheet+")";
  el("tamweenCardMembers").textContent="عدد الأفراد: "+members;
  buildQuota();
}
function advancesForCard(){
  if(!selected) return [];
  var m=monthKey();
  return data.advances.filter(function(a){
    return a.cardName===selected.name && (!a.sheet || a.sheet===selected.sheet) &&
      a.month===m && Number(a.remainingQty || 0) > 0;
  });
}
function disbursedQtyForCard(good){
  if(!selected) return 0;
  var m=monthKey(), total=0;
  data.disbursements.forEach(function(d){
    if(d.month!==m || d.cardName!==selected.name || (d.sheet && d.sheet!==selected.sheet)) return;
    (d.items || []).forEach(function(it){
      if(it.type==="free") return;
      if(it.goodId ? it.goodId===good.id : it.name===good.name) total += Number(it.qty || 0);
    });
  });
  return total;
}
function remainingQuotaFor(good){
  var total=Number(good.quotaPerPerson||0)*selected.members;
  var adv=advancesForCard().filter(function(x){return x.goodId===good.id;})
    .reduce(function(s,x){return s+Number(x.remainingQty || 0);},0);
  var already=disbursedQtyForCard(good);
  return { total: total, advances: adv, already: already, remain: Math.max(0, total-adv-already) };
}
function buildQuota(){
  cart=[];
  var box=el("tamweenQuotaBox");
  if(!selected){ box.innerHTML="دور على البطاقة الأول."; return; }
  if(!data.goods.length){ box.innerHTML='<div class="empty-state">لسه مضفتش سلع. روح تاب السلع والحصص وضيف سلع وحدد حصة الفرد.</div>'; renderCart(); return; }
  var html='<div class="table-wrap"><table class="data"><thead><tr><th>السلعة</th><th>حصة الفرد</th><th>حصة البطاقة</th><th>سلف</th><th>اتصرف</th><th>الباقي</th><th>هتصرف</th></tr></thead><tbody>';
  data.goods.forEach(function(g){
    var q=remainingQuotaFor(g);
    if(q.remain>0) cart.push({goodId:g.id, qty:q.remain, type:"quota"});
    html+="<tr><td>"+esc(g.name)+"</td><td>"+g.quotaPerPerson+"</td><td>"+q.total+"</td><td>"+q.advances+"</td><td>"+q.already+"</td><td><b>"+q.remain+"</b></td><td><input class='field' type='number' min='0' max='"+q.remain+"' step='0.5' value='"+q.remain+"' data-q='"+g.id+"' data-remain='"+q.remain+"' style='width:80px'></td></tr>";
  });
  html+="</tbody></table></div><p style='margin-top:8px;font-size:14px'>السلف واللي اتصرف قبل كده في نفس الشهر اتخصموا تلقائي. لو عايز تقلل، عدل رقم هتصرف.</p>";
  box.innerHTML=html;
  box.querySelectorAll("[data-q]").forEach(function(inp){
    inp.addEventListener("input", function(){
      var line=cart.find(function(l){return l.goodId===inp.dataset.q && l.type==="quota";});
      var cap=Number(inp.dataset.remain || 0);
      var qty=Math.min(cap, Math.max(0, parseFloat(inp.value||0) || 0));
      if(parseFloat(inp.value||0) > cap) inp.value=cap;
      if(line) line.qty=qty;
      else if(qty>0) cart.push({goodId:inp.dataset.q, qty:qty, type:"quota"});
      renderCart();
    });
  });
  renderCart();
}
function renderCart(){
  var box=el("tamweenCartBox"); if(!box) return;
  var previousPaidEl=el("tamweenPaid");
  var previousPaid=previousPaidEl ? previousPaidEl.value : null;
  var total=0, html="<h4>الفاتورة</h4>";
  if(!cart.length) html+="<div class='empty-state'>مفيش أصناف.</div>";
  cart.forEach(function(l){
    var g=data.goods.find(function(x){return x.id===l.goodId;}); if(!g) return;
    var lt=g.price*l.qty; total+=lt;
    html+="<div style='display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid #eee'><span>"+esc(g.name)+" × "+l.qty+" "+(l.type==="free"?"(حرة)":"")+"</span><b>"+money(lt)+"</b></div>";
  });
  html+="<div style='display:flex;justify-content:space-between;margin-top:10px'><span>الإجمالي</span><strong>"+money(total)+"</strong></div>";
  html+="<label>المدفوع</label><input id='tamweenPaid' class='field' type='number' min='0' step='0.01' value='"+(previousPaid===null ? total : esc(previousPaid))+"'>";
  html+="<div style='display:flex;gap:8px;margin-top:10px;flex-wrap:wrap'><button class='btn btn-outline' type='button' id='tamweenFreeBtn'>+ أضف سلعة حرة</button><button class='btn btn-primary' type='button' id='tamweenCompleteBtn'>✅ إتمام الصرف</button></div>";
  box.innerHTML=html;
  var fb=el("tamweenFreeBtn"); if(fb) fb.onclick=addFree;
  var cb=el("tamweenCompleteBtn"); if(cb) cb.onclick=complete;
}
function addFree(){
  if(!data.goods.length){ alert("ضيف سلع الأول من تاب السلع والحصص"); return; }
  var names=data.goods.map(function(x,i){return (i+1)+"- "+x.name+" ("+x.price+" ج - متاح "+x.stock+")";}).join("\n");
  var pick=prompt("اختار رقم السلعة الحرة:\n"+names); var idx=parseInt(pick,10)-1;
  if(isNaN(idx)||!data.goods[idx]) return;
  var q=parseInt(prompt("الكمية:","1"),10); if(!q||q<=0) return;
  if(q>data.goods[idx].stock){ alert("المخزون مش كافي، المتاح: "+data.goods[idx].stock); return; }
  cart.push({goodId:data.goods[idx].id, qty:q, type:"free"});
  renderCart();
}
function complete(){
  if(!selected){ alert("اختار البطاقة الأول"); return; }
  cart=cart.filter(function(l){ return Number(l.qty) > 0; });
  if(!cart.length){ alert("مفيش أصناف"); return; }
  var paidEl=el("tamweenPaid");
  var paid=Number(paidEl ? paidEl.value : 0);
  if(!Number.isFinite(paid) || paid < 0){ alert("اكتب مبلغ مدفوع صحيح"); return; }
  var byGood={};
  for(var i=0;i<cart.length;i++){
    var line=cart[i];
    var g=data.goods.find(function(x){return x.id===line.goodId;});
    if(!g){ alert("فيه سلعة مش موجودة في المخزون"); return; }
    if(line.type==="quota" && line.qty > remainingQuotaFor(g).remain + 0.000001){
      alert("كمية "+g.name+" أكبر من باقي حصة البطاقة الشهر ده"); return;
    }
    byGood[g.id]=(byGood[g.id]||0)+Number(line.qty);
    if(byGood[g.id] > g.stock){ alert("مخزون "+g.name+" مش كافي"); return; }
  }
  var snap=snapshotData();
  Object.keys(byGood).forEach(function(id){
    var good=data.goods.find(function(x){return x.id===id;});
    good.stock-=byGood[id];
  });
  var m=monthKey();
  cart.filter(function(l){return l.type==="quota";}).forEach(function(l){
    var left=Number(l.qty);
    data.advances.forEach(function(a){
      if(left<=0 || a.cardName!==selected.name || (a.sheet && a.sheet!==selected.sheet) ||
         a.month!==m || a.goodId!==l.goodId || Number(a.remainingQty||0)<=0) return;
      var used=Math.min(left, Number(a.remainingQty));
      a.remainingQty-=used; left-=used; a.settled=a.remainingQty<=0;
    });
  });
  var total=cart.reduce(function(s,l){ var g=data.goods.find(function(x){return x.id===l.goodId;}); return s+g.price*l.qty; },0);
  data.disbursements.push({id:id(), date:new Date().toISOString(), month:m, cardName:selected.name, sheet:selected.sheet, row:selected.row, members:selected.members, items:cart.map(function(l){ var g=data.goods.find(function(x){return x.id===l.goodId;}); return {goodId:g.id, name:g.name, qty:l.qty, price:g.price, type:l.type}; }), total:total, paid:paid, balanceDue:Math.max(0,total-paid), change:Math.max(0,paid-total)});
  if(!save()){ restoreData(snap); renderGoods(); renderAdvances(); renderHistory(); return; }
  alert("تم الصرف بنجاح ✅");
  selected=null; cart=[];
  el("tamweenCardInfo").classList.add("hidden");
  el("tamweenQuotaBox").innerHTML='<div class="empty-state">اختار بطاقة تانية.</div>';
  renderGoods(); renderAdvances(); renderHistory(); renderCart();
}

function renderGoods(){
  var box=el("tamweenGoodsList"); if(!box) return;
  if(!data.goods.length){ box.innerHTML='<div class="empty-state">مفيش سلع. ضيف أول سلعة فوق.</div>'; return; }
  var html='<div class="table-wrap"><table class="data"><thead><tr><th>السلعة</th><th>السعر</th><th>المخزون</th><th>حصة الفرد</th><th></th></tr></thead><tbody>';
  data.goods.forEach(function(g){
    html+="<tr><td>"+esc(g.name)+"</td><td>"+g.price+"</td><td>"+g.stock+"</td><td><input class='field' style='width:70px' type='number' min='0' step='0.5' value='"+g.quotaPerPerson+"' data-quota='"+g.id+"'></td><td><button class='btn btn-outline' type='button' data-del='"+g.id+"'>حذف</button></td></tr>";
  });
  html+="</tbody></table></div>"; box.innerHTML=html;
  box.querySelectorAll("[data-quota]").forEach(function(inp){ inp.addEventListener("change", function(){ var g=data.goods.find(function(x){return x.id===inp.dataset.quota;}); if(g){ g.quotaPerPerson=Number(inp.value||0); save(); } }); });
  box.querySelectorAll("[data-del]").forEach(function(btn){ btn.addEventListener("click", function(){
    if(data.advances.some(function(a){return a.goodId===btn.dataset.del && Number(a.remainingQty||0)>0;})){
      alert("مش هينفع تحذف السلعة وفيه سلف معلقة عليها"); return;
    }
    if(!confirm("حذف السلعة؟")) return;
    var snap=snapshotData();
    data.goods=data.goods.filter(function(g){return g.id!==btn.dataset.del;});
    if(!save()){ restoreData(snap); }
    renderGoods();
  }); });
}
function addGood(){
  var name=el("tamweenGoodName").value.trim();
  var price=Number(el("tamweenGoodPrice").value);
  var stock=parseInt(el("tamweenGoodStock").value,10);
  var quota=Number(el("tamweenGoodQuota").value);
  if(!name||!price||price<=0||isNaN(stock)||stock<0||isNaN(quota)||quota<0){ alert("اكتب اسم وسعر ومخزون وحصة صح"); return; }
  var norm=function(s){ return typeof normalizeArabic==="function" ? normalizeArabic(s) : s.trim(); };
  if(data.goods.some(function(g){return norm(g.name)===norm(name);})){ alert("السلعة دي موجودة بالفعل"); return; }
  var snap=snapshotData();
  data.goods.push({id:id(), name:name, price:price, stock:stock, quotaPerPerson:quota});
  if(!save()){ restoreData(snap); return; }
  el("tamweenGoodName").value=""; el("tamweenGoodPrice").value=""; el("tamweenGoodStock").value=""; el("tamweenGoodQuota").value="1";
  renderGoods();
  if(typeof showToast==="function") showToast("تمت إضافة السلعة");
}
function renderAdvances(){
  var box=el("tamweenAdvancesList"); if(!box) return;
  var list=data.advances.slice().reverse();
  if(!list.length) box.innerHTML='<div class="empty-state">مفيش سلف.</div>';
  else {
    var html='<div class="table-wrap"><table class="data"><thead><tr><th>البطاقة</th><th>السلعة</th><th>الكمية</th><th>الشهر</th><th>الحالة</th></tr></thead><tbody>';
    list.forEach(function(a){ html+="<tr><td>"+esc(a.cardName)+"</td><td>"+esc(a.goodName)+"</td><td>"+a.qty+" (باقي "+Number(a.remainingQty||0)+")</td><td>"+a.month+"</td><td>"+(a.settled?"تمت التسوية ✅":"معلقة")+"</td></tr>"; });
    html+="</tbody></table></div>"; box.innerHTML=html;
  }
  var sel=el("tamweenAdvanceGood"); if(sel){ sel.innerHTML=""; data.goods.forEach(function(g){ var o=document.createElement("option"); o.value=g.id; o.textContent=g.name+" (متاح "+g.stock+")"; sel.appendChild(o); }); }
}
function addAdvance(){
  var card=el("tamweenAdvanceCard").value.trim();
  var goodId=el("tamweenAdvanceGood").value;
  var qty=parseInt(el("tamweenAdvanceQty").value,10);
  if(!card||!goodId||!qty||qty<=0){ alert("كمل بيانات السلفة"); return; }
  var matches=(typeof allNames!=="undefined" ? allNames : []).filter(function(n){
    return typeof normalizeArabic==="function" ? normalizeArabic(n.name)===normalizeArabic(card) : n.name===card;
  });
  if(matches.length!==1){
    alert(matches.length ? "الاسم ده موجود في أكثر من شيت، اختار البطاقة من شاشة الصرف الأول أو وحّد الاسم" : "اسم البطاقة مش موجود في الأسماء بالظبط");
    return;
  }
  var g=data.goods.find(function(x){return x.id===goodId;});
  if(!g||qty>g.stock){ alert("المخزون مش كافي"); return; }
  var snap=snapshotData();
  g.stock-=qty;
  data.advances.push({id:id(), cardName:matches[0].name, sheet:matches[0].sheet, row:matches[0].row, goodId:goodId, goodName:g.name, qty:qty, remainingQty:qty, month:monthKey(), date:new Date().toISOString(), settled:false});
  if(!save()){ restoreData(snap); return; }
  el("tamweenAdvanceCard").value=""; el("tamweenAdvanceQty").value="1";
  renderGoods(); renderAdvances();
  if(typeof showToast==="function") showToast("تم تسجيل السلفة");
}
function renderHistory(){
  var box=el("tamweenHistoryList"); if(!box) return;
  var list=data.disbursements.slice().reverse();
  if(!list.length){ box.innerHTML='<div class="empty-state">مفيش صرف لسه.</div>'; return; }
  var html='<div class="table-wrap"><table class="data"><thead><tr><th>التاريخ</th><th>البطاقة</th><th>أفراد</th><th>الأصناف</th><th>الإجمالي</th></tr></thead><tbody>';
  list.forEach(function(d){ html+="<tr><td>"+new Date(d.date).toLocaleDateString("ar-EG")+"</td><td>"+esc(d.cardName)+"</td><td>"+d.members+"</td><td>"+d.items.map(function(it){return esc(it.name)+" × "+it.qty+(it.type==="free"?" (حرة)":"");}).join("، ")+"</td><td>"+money(d.total)+"</td></tr>"; });
  html+="</tbody></table></div>"; box.innerHTML=html;
}
document.addEventListener("DOMContentLoaded", function(){
  load();
  // زرار صرف التموين في إدارة المحل - يفتح القسم من غير ما نلمس sidebar.js
  document.addEventListener("click", function(e){
    var btn=e.target.closest && e.target.closest('[data-shop-title="التموين"]');
    if(btn){ e.preventDefault(); e.stopPropagation(); showScreen("screen-tamween"); open(); return; }
  }, true);
  var back=el("tamweenBack"); if(back) back.onclick=function(){ showScreen("screen-shop"); };
  var ch=el("tamweenChangeCard"); if(ch) ch.onclick=function(){ selected=null; cart=[]; el("tamweenCardInfo").classList.add("hidden"); el("tamweenQuotaBox").innerHTML='<div class="empty-state">دور على بطاقة تانية.</div>'; renderCart(); };
  var sb=el("tamweenCardSearchBtn"); if(sb) sb.onclick=searchCard;
  var cs=el("tamweenCardSearch"); if(cs) cs.addEventListener("keydown", function(e){ if(e.key==="Enter"){ e.preventDefault(); searchCard(); } });
  var ag=el("tamweenAddGoodBtn"); if(ag) ag.onclick=addGood;
  var aa=el("tamweenAddAdvanceBtn"); if(aa) aa.onclick=addAdvance;
  document.querySelectorAll("[data-tamween-tab]").forEach(function(b){ b.addEventListener("click", function(){ switchTab(b.dataset.tamweenTab); }); });
});
})();