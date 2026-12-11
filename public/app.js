const $ = (s) => document.querySelector(s);
const API = "/api";
let token = localStorage.getItem("velora_token") || "";
let customer = null;
let page = "dashboard";
let accounts = [];
let transactions = [];

const money = (n) => "₹" + Number(n || 0).toLocaleString("en-IN", {minimumFractionDigits:2, maximumFractionDigits:2});
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function toast(message) {
  const el = $("#toast");
  if (!el) return;
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove("show"), 2800);
}
async function request(path, options = {}) {
  const response = await fetch(API + path, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {})
    }
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401 && token) {
      token = "";
      localStorage.removeItem("velora_token");
    }
    throw new Error(data.message || `Request failed (${response.status})`);
  }
  return data;
}
function setToken(value) {
  token = value;
  if (value) localStorage.setItem("velora_token", value);
  else localStorage.removeItem("velora_token");
}
async function loadData() {
  const [me, tx] = await Promise.all([
    request("/banking/me"),
    request("/banking/transactions")
  ]);
  customer = me.user;
  accounts = me.user.accounts || [];
  transactions = tx.transactions || [];
}
function auth(mode = "login") {
  $("#app").innerHTML = `
  <div class="auth-wrap">
    <section class="auth-art">
      <div class="brand">◈ VELORA <span>BANK</span></div>
      <div><div class="eyebrow" style="color:#9db9df">BANKING, REIMAGINED</div>
        <h1>Your money.<br>Your future.</h1>
        <p>Thoughtful banking for the life you're building. A clear view of your accounts, everyday transactions and financial goals.</p>
      </div>
      <small style="color:#9db9df">© 2026 Velora Bank · Educational simulation</small>
    </section>
    <section class="auth-form"><div class="formbox">
      <div class="brand" style="padding:0;color:var(--navy)">◈ VELORA <span>BANK</span></div>
      <div class="eyebrow" style="margin-top:30px">CUSTOMER PORTAL</div>
      <h2>${mode === "login" ? "Welcome back" : "Create your account"}</h2>
      <p>${mode === "login" ? "Sign in to continue to your banking dashboard." : "Enter your details to create your personal customer account."}</p>
      <form id="authForm">
        ${mode === "register" ? `<div class="field"><label>FULL NAME</label><input name="name" required maxlength="80" autocomplete="name" placeholder="Your full name"></div>` : ""}
        <div class="field"><label>EMAIL ADDRESS</label><input name="email" type="email" required maxlength="160" autocomplete="email" placeholder="name@example.com"></div>
        ${mode === "register" ? `<div class="field"><label>INDIAN MOBILE NUMBER</label><div class="phone-input"><span>+91</span><input name="phone" required inputmode="numeric" maxlength="10" pattern="[6-9][0-9]{9}" placeholder="10-digit mobile number"></div></div>` : ""}
        <div class="field"><label>PASSWORD</label><input name="password" type="password" required minlength="${mode === "register" ? "8" : "1"}" autocomplete="${mode === "login" ? "current-password" : "new-password"}" placeholder="${mode === "register" ? "At least 8 characters" : "Enter your password"}"></div>
        <button class="btn" type="submit">${mode === "login" ? "Sign in securely" : "Create account"}</button>
      </form>
      <div class="switch">${mode === "login" ? `New to Velora? <a id="switchAuth">Create an account</a>` : `Already registered? <a id="switchAuth">Sign in</a>`}</div>
    </div></section>
  </div>`;
  $("#switchAuth").onclick = () => auth(mode === "login" ? "register" : "login");
  $("#authForm").onsubmit = async (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const payload = Object.fromEntries(form.entries());
    payload.email = payload.email.trim().toLowerCase();
    if (mode === "register") {
      payload.name = payload.name.trim();
      payload.phone = "+91" + payload.phone.replace(/\D/g, "");
      if (!/^\+91[6-9]\d{9}$/.test(payload.phone)) return toast("Enter a valid 10-digit Indian mobile number.");
      if (payload.password.length < 8) return toast("Password must contain at least 8 characters.");
    }
    const button = event.currentTarget.querySelector("button");
    button.disabled = true;
    button.textContent = "Please wait…";
    try {
      const data = await request(`/auth/${mode}`, { method: "POST", body: JSON.stringify(payload) });
      setToken(data.token);
      await loadData();
      toast(mode === "register" ? "Your Velora account is ready." : "Welcome back.");
      render();
    } catch (error) {
      toast(error.message);
      button.disabled = false;
      button.textContent = mode === "login" ? "Sign in securely" : "Create account";
    }
  };
}
function shell(title, content, active = page) {
  $("#app").innerHTML = `
  <div class="shell">
    <aside class="sidebar">
      <div class="brand">◈ VELORA <span>BANK</span></div>
      <div class="nav-label">MAIN MENU</div>
      <nav class="nav">
        ${[["dashboard","▦","Overview"],["accounts","▣","My accounts"],["deposit","＋","Deposit"],["withdraw","↗","Withdraw"],["transfer","⇄","Transfer money"],["transactions","↕","Transactions"],["profile","◉","My profile"]].map(([id,ic,label]) => `<button class="${active===id?"active":""}" data-page="${id}"><i>${ic}</i>${label}</button>`).join("")}
      </nav>
      <div class="side-bottom">Secure digital banking<br>© 2026 Velora Bank</div>
    </aside>
    <main class="main">
      <div class="mobile-head">◈ VELORA BANK</div>
      <header class="topbar">
        <div><div class="eyebrow">CUSTOMER PORTAL / ${esc(active.toUpperCase())}</div><h1>${esc(title)}</h1></div>
        <div class="user-chip"><div class="avatar">${esc((customer?.name || "C").charAt(0).toUpperCase())}</div><div><b style="font-size:13px">${esc(customer?.name)}</b><div class="muted" style="font-size:11px">Account holder</div></div></div>
      </header>
      ${content}
    </main>
  </div>`;
  document.querySelectorAll("[data-page]").forEach(btn => btn.onclick = () => navigate(btn.dataset.page));
}
function stat(label, value, foot) {
  return `<div class="stat"><div class="label">${label}</div><strong>${value}</strong><div class="positive">${foot}</div></div>`;
}
function accountCards() {
  if (!accounts.length) return `<div class="empty">No accounts found. Open your first account to get started.</div>`;
  return `<div class="account-list">${accounts.map(a => `<div class="account"><div><h3>${esc(a.accountType)} account</h3><p>${esc(a.accountNumber)} · Active</p></div><strong>${money(a.balance)}</strong></div>`).join("")}</div>`;
}
function recentTable(limit = 5) {
  const rows = transactions.slice(0, limit);
  return `<div class="panel table-panel"><div class="panel-head"><h2>Recent transactions</h2><button class="btn btn-light" data-page="transactions">View all</button></div>
  ${rows.length ? `<table class="table"><thead><tr><th>DESCRIPTION</th><th>ACCOUNT</th><th>DATE</th><th>AMOUNT</th><th>STATUS</th></tr></thead><tbody>
  ${rows.map(t => `<tr><td><b>${esc(t.description || t.type)}</b><br><span class="muted">${esc(t.type)}</span></td><td>${esc(t.accountNumber || "—")}</td><td>${new Date(t.date).toLocaleDateString("en-IN")}</td><td class="${t.type === "Withdrawal" || t.type === "Transfer" ? "negative" : ""}">${t.type === "Withdrawal" || t.type === "Transfer" ? "−" : "+"}${money(t.amount)}</td><td><span class="tag">Completed</span></td></tr>`).join("")}
  </tbody></table>` : `<div class="empty">No transactions yet.</div>`}</div>`;
}
function dashboard() {
  const total = accounts.reduce((sum, account) => sum + Number(account.balance || 0), 0);
  const content = `<div class="grid stats">
    ${stat("TOTAL BALANCE", money(total), "Across your accounts")}
    ${stat("ACTIVE ACCOUNTS", accounts.length, "All accounts active")}
    ${stat("TRANSACTIONS", transactions.length, "Recorded activity")}
  </div>
  <div class="grid dashboard-grid">
    <div><div class="balance-card"><div class="label">TOTAL AVAILABLE BALANCE</div><strong>${money(total)}</strong><small>Across all your Velora accounts</small><div class="card-meta"><span>${esc(customer.name)}</span><span>◈ VELORA</span></div></div>
      <div class="panel" style="margin-top:18px"><div class="panel-head"><h2>Quick actions</h2></div><div class="actions">
      <button class="action" data-page="deposit"><b>＋</b>Deposit</button><button class="action" data-page="withdraw"><b>↗</b>Withdraw</button><button class="action" data-page="transfer"><b>⇄</b>Transfer</button><button class="action" data-page="accounts"><b>▣</b>Accounts</button></div></div>
    </div>
    <div class="panel"><div class="panel-head"><h2>Your accounts</h2><button class="btn btn-light" data-page="accounts">Manage</button></div>${accountCards()}</div>
  </div><div style="margin-top:18px">${recentTable()}</div>`;
  shell(`Good day, ${customer.name.split(" ")[0]}`, content, "dashboard");
}
function accountsPage() {
  shell("My accounts", `<div class="panel"><div class="panel-head"><h2>All accounts</h2><button class="btn" id="openAccount">＋ Open account</button></div>${accountCards()}</div>`, "accounts");
  $("#openAccount").onclick = openAccountForm;
}
function openAccountForm() {
  $("#app").insertAdjacentHTML("beforeend", `<div class="modal-backdrop" id="modal"><div class="panel modal"><div class="panel-head"><h2>Open a new account</h2><button class="btn btn-light" id="closeModal">✕</button></div><form id="newAccountForm"><div class="field"><label>ACCOUNT TYPE</label><select name="accountType"><option>Savings</option><option>Current</option><option>Salary</option><option>Student</option></select></div><button class="btn">Create account</button></form></div></div>`);
  $("#closeModal").onclick = () => $("#modal").remove();
  $("#newAccountForm").onsubmit = async e => {
    e.preventDefault();
    try {
      await request("/banking/accounts", {method:"POST", body:JSON.stringify({accountType:new FormData(e.currentTarget).get("accountType")})});
      await loadData(); toast("New account created."); accountsPage();
    } catch (err) { toast(err.message); }
  };
}
function transactionsPage() { shell("Transactions", recentTable(1000), "transactions"); }
function profilePage() {
  shell("My profile", `<div class="panel" style="max-width:700px"><h2>Personal information</h2><div class="two">
  <div><div class="muted">FULL NAME</div><p><b>${esc(customer.name)}</b></p></div>
  <div><div class="muted">EMAIL ADDRESS</div><p><b>${esc(customer.email)}</b></p></div>
  <div><div class="muted">PHONE NUMBER</div><p><b>${esc(customer.phone)}</b></p></div>
  <div><div class="muted">CUSTOMER ID</div><p><b>VL-${esc(customer.id.slice(-8).toUpperCase())}</b></p></div>
  </div><button class="btn btn-outline" id="logout">Sign out</button></div>`, "profile");
  $("#logout").onclick = logout;
}
function transactionForm(kind) {
  const labels = {deposit:"Deposit funds", withdraw:"Withdraw funds", transfer:"Transfer between your accounts"};
  const accountOptions = accounts.map(a => `<option value="${esc(a.accountNumber)}">${esc(a.accountType)} · ${esc(a.accountNumber)}</option>`).join("");
  shell(labels[kind], `<div class="panel" style="max-width:620px"><h2>${labels[kind]}</h2>
  <p class="muted" style="font-size:13px">Educational simulation only. No real money is moved.</p>
  <form id="txnForm"><div class="field"><label>${kind==="transfer"?"FROM ACCOUNT":"SELECT ACCOUNT"}</label><select name="accountNumber" required>${accountOptions}</select></div>
  ${kind==="transfer" ? `<div class="field"><label>TO YOUR OTHER ACCOUNT</label><select name="toAccountNumber" required>${accounts.filter(a=>accounts.length>1).map(a=>`<option value="${esc(a.accountNumber)}">${esc(a.accountType)} · ${esc(a.accountNumber)}</option>`).join("")}</select></div>` : ""}
  <div class="field"><label>AMOUNT (INR)</label><input name="amount" type="number" min="0.01" step="0.01" required placeholder="0.00"></div>
  <div class="field"><label>DESCRIPTION</label><input name="description" maxlength="100" placeholder="Optional description"></div>
  <button class="btn">Confirm ${kind}</button></form></div>`, kind);
  if (kind === "transfer" && accounts.length < 2) {
    $("#txnForm button").disabled = true;
    $("#txnForm").insertAdjacentHTML("afterbegin", `<div class="empty">You need at least two of your own accounts to transfer between them.</div>`);
  }
  $("#txnForm").onsubmit = async e => {
    e.preventDefault();
    const payload = Object.fromEntries(new FormData(e.currentTarget).entries());
    payload.amount = Number(payload.amount);
    try {
      await request(`/banking/${kind}`, {method:"POST", body:JSON.stringify(payload)});
      await loadData();
      toast(`${kind[0].toUpperCase()+kind.slice(1)} completed.`);
      render();
    } catch (err) { toast(err.message); }
  };
}
function navigate(next) {
  page = next;
  if (next === "dashboard") dashboard();
  else if (next === "accounts") accountsPage();
  else if (next === "transactions") transactionsPage();
  else if (next === "profile") profilePage();
  else if (["deposit","withdraw","transfer"].includes(next)) transactionForm(next);
}
function logout() {
  setToken("");
  customer = null; accounts = []; transactions = [];
  auth("login");
}
async function render() {
  if (!token) return auth("login");
  try { await loadData(); dashboard(); }
  catch (error) { setToken(""); auth("login"); toast("Please sign in again."); }
}
render();
