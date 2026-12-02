const { PayOS } = require("@payos/node");

module.exports = async function verifyPayOSSignature(req, res, next) {
  try {
    const checksumKey = process.env.PAYOS_CHECKSUM_KEY;
    if (!checksumKey) {
      console.warn("[PayOS] Missing PAYOS_CHECKSUM_KEY env.");
      return next();
    }

    const payOS = new PayOS({
      clientId: process.env.PAYOS_CLIENT_ID || "dummy",
      apiKey: process.env.PAYOS_API_KEY || "dummy",
      checksumKey: process.env.PAYOS_CHECKSUM_KEY,
    });

    // SDK @payos/node v2: dùng payOS.webhooks.verify (v1 cũ là verifyPaymentWebhookData). Sai chữ ký sẽ throw.
    const webhookData = await payOS.webhooks.verify(req.body);
    
    // Nếu thành công, có thể gán data vào req để controller dùng (tuỳ chọn)
    req.payosData = webhookData;
    
    return next();
  } catch (e) {
    console.warn("[PayOS] Signature verification error:", e?.message);
    return res.status(401).json({ success: false, message: "Invalid PayOS signature", error: e?.message });
  }
};
