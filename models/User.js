const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const accountSchema = new mongoose.Schema({
  accountNumber: { type: String, required: true },
  accountType: { type: String, enum: ["Savings","Current","Salary","Student"], default: "Savings" },
  balance: { type: Number, default: 0, min: 0 },
  currency: { type: String, default: "INR" },
  createdAt: { type: Date, default: Date.now }
}, { _id: true });

const transactionSchema = new mongoose.Schema({
  accountNumber: { type: String, required: true },
  type: { type: String, enum: ["Deposit","Withdrawal","Transfer"], required: true },
  amount: { type: Number, required: true, min: 0.01 },
  description: { type: String, maxlength: 120, default: "" },
  date: { type: Date, default: Date.now }
}, { _id: true });

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 160 },
  phone: { type: String, required: true, match: /^\+91[6-9]\d{9}$/ },
  password: { type: String, required: true, minlength: 8, select: false },
  accounts: { type: [accountSchema], default: [] },
  transactions: { type: [transactionSchema], default: [] },
  role: { type: String, enum: ["customer", "admin"], default: "customer" }
}, { timestamps: true });

userSchema.pre("save", async function () {
  if (this.isModified("password")) {
    this.password = await bcrypt.hash(this.password, 12);
  }
});
userSchema.methods.comparePassword = function (password) {
  return bcrypt.compare(password, this.password);
};

module.exports = mongoose.model("User", userSchema);
