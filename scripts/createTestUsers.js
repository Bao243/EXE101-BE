/**
 * Script tạo nhiều tài khoản test (tên thật, đủ field)
 * Chạy: node scripts/createTestUsers.js
 *
 * Mật khẩu chung: 123456
 * Đã tồn tại (trùng username/email/fullName) thì bỏ qua -> chạy lại an toàn.
 */
require("dotenv").config();
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("../model/user");

const PASSWORD = "123456";
const GIVE_PREMIUM = false; // đổi true để tặng premium 30 ngày cho các acc này

const USERS = [
  { username: "nguyenvanan",   fullName: "Nguyễn Văn An",     gender: "male",   birthDate: "2003-03-12", job: "Sinh viên", heightCm: 172, weightKg: 65 },
  { username: "tranthibinh",   fullName: "Trần Thị Bình",     gender: "female", birthDate: "2004-07-25", job: "Sinh viên", heightCm: 160, weightKg: 50 },
  { username: "lehoangcuong",  fullName: "Lê Hoàng Cường",    gender: "male",   birthDate: "1998-11-02", job: "Đã đi làm", heightCm: 175, weightKg: 72 },
  { username: "phamthudung",   fullName: "Phạm Thu Dung",     gender: "female", birthDate: "1999-01-18", job: "Đã đi làm", heightCm: 158, weightKg: 48 },
  { username: "hoangminhduc",  fullName: "Hoàng Minh Đức",    gender: "male",   birthDate: "2007-05-09", job: "Học sinh",  heightCm: 168, weightKg: 58 },
  { username: "vuthihanh",     fullName: "Vũ Thị Hạnh",       gender: "female", birthDate: "2008-09-30", job: "Học sinh",  heightCm: 155, weightKg: 46 },
  { username: "dangquanghuy",  fullName: "Đặng Quang Huy",    gender: "male",   birthDate: "2002-12-14", job: "Sinh viên", heightCm: 178, weightKg: 70 },
  { username: "buingockhanh",  fullName: "Bùi Ngọc Khánh",    gender: "female", birthDate: "2001-04-21", job: "Sinh viên", heightCm: 163, weightKg: 53 },
  { username: "dothanhlong",   fullName: "Đỗ Thành Long",     gender: "male",   birthDate: "1996-08-07", job: "Đã đi làm", heightCm: 170, weightKg: 75 },
  { username: "ngothimylinh",  fullName: "Ngô Thị Mỹ Linh",   gender: "female", birthDate: "1997-06-16", job: "Đã đi làm", heightCm: 162, weightKg: 52 },
];

async function createTestUsers() {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log("✅ Kết nối MongoDB thành công");

    const hashPassword = await bcrypt.hash(PASSWORD, await bcrypt.genSalt(10));

    for (let i = 0; i < USERS.length; i++) {
      const u = USERS[i];
      const email = `${u.username}@gmail.com`;

      const existing = await User.findOne({
        $or: [{ username: u.username }, { email }, { fullName: u.fullName }],
      });
      if (existing) {
        console.log(`⚠️  ${u.username} đã tồn tại, bỏ qua`);
        continue;
      }

      const data = {
        ...u,
        birthDate: new Date(u.birthDate),
        email,
        phoneNumber: `09${String(10000000 + i * 1111111).slice(0, 8)}`,
        password: hashPassword,
        role: "customer",
        provider: "local",
        premiumMembership: false,
        aiImageUsageCount: 0,
        aiImageUsageLastReset: new Date(),
      };
      if (GIVE_PREMIUM) {
        data.premiumMembership = true;
        data.premiumMembershipType = "monthly";
        data.premiumMembershipExpires = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
      }

      await new User(data).save();
      console.log(`🎉 Tạo ${u.fullName} | ${u.username} | ${email}`);
    }
    console.log(`\nMật khẩu chung: ${PASSWORD}`);
  } catch (err) {
    console.error("❌ Lỗi:", err.message);
  } finally {
    await mongoose.disconnect();
    process.exit(0);
  }
}

createTestUsers();
