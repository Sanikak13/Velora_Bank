require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const jwt = require("jsonwebtoken");
const path = require("path");
const User = require("./models/User");

const app = express();
app.disable("x-powered-by");
app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: "20kb" }));
app.use(express.static(path.join(__dirname, "public")));

const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: "draft-7", legacyHeaders: false });
const apiLimiter = rateLimit({ windowMs: 60 * 1000, limit: 120, standardHeaders: "draft-7", legacyHeaders: false });

function makeToken(user) {
  return jwt.sign({ id: user._id.toString() }, process.env.JWT_SECRET, { expiresIn: "2h" });
}
async function protect(req, res, next) {
  try {
    const header = req.headers.authorization || "";
    if (!header.startsWith("Bearer ")) return res.status(401).json({ message: "Please sign in." });
    const payload = jwt.verify(header.slice(7), process.env.JWT_SECRET);
    const user = await User.findById(payload.id);
    if (!user) return res.status(401).json({ message: "Session is no longer valid." });
    req.user = user;
    next();
  } catch {
    return res.status(401).json({ message: "Session expired. Please sign in again." });
  }
}
function validAmount(value) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 && Math.round(n * 100) === n * 100 && n <= 10000000;
}
function publicUser(user) {
  return { id: user._id.toString(), name: user.name, email: user.email, phone: user.phone, accounts: user.accounts };
}
function accountNumber() {
  return "VL" + String(Date.now()).slice(-8) + String(Math.floor(Math.random() * 90 + 10));
}

app.get("/api/status", (req, res) => res.json({
  server: "Running",
  database: mongoose.connection.readyState === 1 ? "Connected" : "Disconnected"
}));

app.post("/api/auth/register", authLimiter, async (req, res) => {
  try {
    let { name, email, phone, password, accountType } = req.body || {};
    name = String(name || "").trim();
    email = String(email || "").trim().toLowerCase();
    phone = String(phone || "").replace(/\s/g, "");
    password = String(password || "");
    const types = ["Savings","Current","Salary","Student"];
    if (!name || name.length > 80 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      return res.status(400).json({ message: "Enter a valid name and email address." });
    if (!/^\+91[6-9]\d{9}$/.test(phone))
      return res.status(400).json({ message: "Enter a valid 10-digit Indian mobile number." });
    if (password.length < 8 || password.length > 72)
      return res.status(400).json({ message: "Password must be 8–72 characters." });
    if (await User.exists({ email })) return res.status(409).json({ message: "This email is already registered." });
    const user = await User.create({
      name, email, phone, password,
      accounts: [{ accountNumber: accountNumber(), accountType: types.includes(accountType) ? accountType : "Savings", balance: 0 }]
    });
    res.status(201).json({ message: "Registration successful.", token: makeToken(user), user: publicUser(user) });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: "This email is already registered." });
    console.error("Register:", error.message);
    res.status(500).json({ message: "Could not create your account." });
  }
});

app.post("/api/auth/login", authLimiter, async (req, res) => {
  try {
    const email = String(req.body?.email || "").trim().toLowerCase();
    const password = String(req.body?.password || "");
    const user = await User.findOne({ email }).select("+password");
    if (!user || !(await user.comparePassword(password)))
      return res.status(401).json({ message: "Email or password is incorrect." });
    res.json({ message: "Login successful.", token: makeToken(user), user: publicUser(user) });
  } catch (error) {
    console.error("Login:", error.message);
    res.status(500).json({ message: "Login failed." });
  }
});

app.get("/api/banking/me", apiLimiter, protect, (req, res) => res.json({ user: publicUser(req.user) }));
app.get("/api/banking/transactions", apiLimiter, protect, (req, res) => {
  const transactions = [...req.user.transactions].sort((a,b) => new Date(b.date) - new Date(a.date));
  res.json({ transactions });
});
app.post("/api/banking/accounts", apiLimiter, protect, async (req, res) => {
  const types = ["Savings","Current","Salary","Student"];
  const accountType = req.body?.accountType;
  if (!types.includes(accountType)) return res.status(400).json({ message: "Choose a valid account type." });
  req.user.accounts.push({ accountNumber: accountNumber(), accountType, balance: 0 });
  await req.user.save();
  res.status(201).json({ accounts: req.user.accounts });
});

// Educational simulation only: this endpoint creates demo ledger credits, not real deposits.
app.post("/api/banking/deposit", apiLimiter, protect, async (req, res) => {
  try {
    const { accountNumber: number, amount, description } = req.body || {};
    if (!validAmount(amount)) return res.status(400).json({ message: "Enter a valid amount." });
    const account = req.user.accounts.find(a => a.accountNumber === number);
    if (!account) return res.status(404).json({ message: "Account not found." });
    account.balance = Number((account.balance + Number(amount)).toFixed(2));
    req.user.transactions.push({ accountNumber: number, type: "Deposit", amount: Number(amount), description: String(description || "Simulated deposit").slice(0,120) });
    await req.user.save();
    res.json({ message: "Simulated deposit completed.", accounts: req.user.accounts });
  } catch (error) { console.error(error); res.status(500).json({ message: "Deposit failed." }); }
});
app.post("/api/banking/withdraw", apiLimiter, protect, async (req, res) => {
  try {
    const { accountNumber: number, amount, description } = req.body || {};
    if (!validAmount(amount)) return res.status(400).json({ message: "Enter a valid amount." });
    const account = req.user.accounts.find(a => a.accountNumber === number);
    if (!account) return res.status(404).json({ message: "Account not found." });
    if (account.balance < Number(amount)) return res.status(400).json({ message: "Insufficient funds." });
    account.balance = Number((account.balance - Number(amount)).toFixed(2));
    req.user.transactions.push({ accountNumber: number, type: "Withdrawal", amount: Number(amount), description: String(description || "Simulated withdrawal").slice(0,120) });
    await req.user.save();
    res.json({ message: "Simulated withdrawal completed.", accounts: req.user.accounts });
  } catch (error) { console.error(error); res.status(500).json({ message: "Withdrawal failed." }); }
});
app.post("/api/banking/transfer", apiLimiter, protect, async (req, res) => {
  try {
    const { accountNumber: fromNumber, toAccountNumber: toNumber, amount } = req.body || {};
    if (!validAmount(amount)) return res.status(400).json({ message: "Enter a valid amount." });
    if (!fromNumber || !toNumber || fromNumber === toNumber) return res.status(400).json({ message: "Choose two different accounts." });
    const from = req.user.accounts.find(a => a.accountNumber === fromNumber);
    const to = req.user.accounts.find(a => a.accountNumber === toNumber);
    if (!from || !to) return res.status(404).json({ message: "Transfers are only allowed between your own accounts." });
    if (from.balance < Number(amount)) return res.status(400).json({ message: "Insufficient funds." });
    from.balance = Number((from.balance - Number(amount)).toFixed(2));
    to.balance = Number((to.balance + Number(amount)).toFixed(2));
    req.user.transactions.push({ accountNumber: fromNumber, type: "Transfer", amount: Number(amount), description: `To your account ${toNumber}` });
    req.user.transactions.push({ accountNumber: toNumber, type: "Deposit", amount: Number(amount), description: `Transfer from your account ${fromNumber}` });
    await req.user.save();
    res.json({ message: "Simulated transfer completed.", accounts: req.user.accounts });
  } catch (error) { console.error(error); res.status(500).json({ message: "Transfer failed." }); }
});

app.get("*", (req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));

const PORT = process.env.PORT || 3000;
async function start() {
  if (!process.env.MONGO_URI || !process.env.JWT_SECRET) {
    console.error("Missing MONGO_URI or JWT_SECRET environment variable.");
    process.exit(1);
  }
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log("MongoDB connected.");
    app.listen(PORT, "0.0.0.0", () => console.log(`VeloraBank listening on ${PORT}`));
  } catch (error) {
    console.error("MongoDB connection failed:", error.message);
    process.exit(1);
  }
}
start();
