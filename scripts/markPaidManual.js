/**
 * Cập nhật thủ công các đơn đã chuyển tiền nhưng còn pending (do webhook lỗi trước đó).
 * Chạy: node scripts/markPaidManual.js
 * Chỉ đụng tới các order_code liệt kê bên dưới, và chỉ khi status đang là pending. Idempotent.
 */
require("dotenv").config();
const mongoose = require("mongoose");
const Payment = require("../model/payment");
const User = require("../model/user");

const ORDER_CODES = [
  1796211634079745,
  1796211751643214,
  1796211791982776,
  1796211848565106,
  1796211896834708,
];

async function main() {
  await mongoose.connect(process.env.MONGO_URI);
  console.log("✅ Kết nối MongoDB thành công");
  try {
    for (const code of ORDER_CODES) {
      const payment = await Payment.findOne({ order_code: code });
      if (!payment) { console.log(`❌ ${code}: không tìm thấy`); continue; }
      if (payment.status === "paid") { console.log(`⚠️  ${code}: đã paid, bỏ qua`); continue; }
      if (payment.status !== "pending") { console.log(`⚠️  ${code}: status=${payment.status}, bỏ qua`); continue; }

      const days = payment.premium_package_type === "monthly" ? 33 : 3; // giống markPaidAndUpgrade
      const user = await User.findById(payment.user_id);
      let base = new Date();
      if (user?.premiumMembershipExpires && user.premiumMembershipExpires > base) base = user.premiumMembershipExpires;
      const expires = new Date(base.getTime() + days * 24 * 60 * 60 * 1000);

      payment.status = "paid";
      payment.expiredAt = expires;
      await payment.save();

      const upd = { premiumMembership: true, premiumMembershipExpires: expires };
      if (payment.premium_package_type === "monthly") upd.premiumMembershipType = "monthly";
      await User.findByIdAndUpdate(payment.user_id, upd);

      console.log(`🎉 ${code}: paid | user ${user?.username} | premium đến ${expires.toISOString()}`);
    }
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((e) => { console.error("❌ Lỗi:", e.message); process.exit(1); });
