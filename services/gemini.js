const { GoogleGenerativeAI } = require("@google/generative-ai");

// Service gọi Gemini để nhận diện nguyên liệu từ ảnh
// Input: Buffer ảnh hoặc URL
// Output: mảng tên nguyên liệu dạng chuỗi tiếng Việt/Anh tùy ảnh

const systemPrompt = `Bạn là trợ lý bếp chuyên nhận diện nguyên liệu trong ảnh.
YÊU CẦU:
- Chỉ liệt kê tên nguyên liệu thực phẩm có thể nấu ăn (ví dụ: trứng, cà chua, thịt gà, hành tây, tỏi,...).
- Không mô tả món ăn, không nói câu dài.
- Trả JSON thuần theo schema: { "ingredients": ["ten1", "ten2", ...] }.
- Tối đa 15 mục, loại bỏ trùng, dùng tên phổ biến, không kèm số lượng.
`;

function getClient() {
  const apiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY || process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("Missing GOOGLE_GENERATIVE_AI_API_KEY/GEMINI_API_KEY in .env");
  }
  return new GoogleGenerativeAI(apiKey);
}

const REQUEST_TIMEOUT_MS = 25000;

// Danh sách model thử lần lượt (model cấu hình trước, sau đó các model dự phòng)
function getModelCandidates() {
  const list = [process.env.GEMINI_MODEL, "gemini-3.5-flash-lite", "gemini-3.5-flash", "gemini-3.1-flash-lite"]
    .filter(Boolean);
  return Array.from(new Set(list));
}

async function extractIngredientsFromImage({ imageBuffer, mimeType, imageUrl }) {
  const client = getClient();

  const parts = [];
  if (imageUrl) {
    // Fetch ảnh về và nhúng inline_data (API không hỗ trợ image_url)
    const resp = await fetch(imageUrl);
    if (!resp.ok) {
      throw new Error(`Fetch image failed: ${resp.status} ${resp.statusText}`);
    }
    const ct = resp.headers.get("content-type") || "image/jpeg";
    const buf = Buffer.from(await resp.arrayBuffer());
    parts.push({ text: "Ảnh từ URL" });
    parts.push({ inline_data: { data: buf.toString("base64"), mime_type: ct } });
  } else if (imageBuffer && mimeType) {
    parts.push({ text: "Ảnh tải lên" });
    parts.push({ inline_data: { data: imageBuffer.toString("base64"), mime_type: mimeType } });
  } else {
    throw new Error("No image provided");
  }

  let text;
  let lastErr;
  for (const modelName of getModelCandidates()) {
    try {
      const model = client.getGenerativeModel(
        { model: modelName, systemInstruction: systemPrompt },
        { timeout: REQUEST_TIMEOUT_MS }
      );
      const result = await Promise.race([
        model.generateContent([{ text: "Hãy trích xuất danh sách nguyên liệu" }, ...parts]),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error(`Gemini timeout (${modelName})`)), REQUEST_TIMEOUT_MS + 2000)
        ),
      ]);
      text = result.response.text();
      break;
    } catch (e) {
      lastErr = e;
      console.warn(`[gemini] model ${modelName} failed:`, String(e.message).slice(0, 200));
    }
  }
  if (text === undefined) throw lastErr || new Error("Gemini request failed");
  // Cố gắng bóc JSON nếu model trả kèm mô tả/markdown
  const jsonStr = (() => {
    const m = text.match(/\{[\s\S]*\}/);
    return m ? m[0] : text;
  })();
  try {
    const json = JSON.parse(jsonStr);
    const list = Array.isArray(json.ingredients) ? json.ingredients : [];
    return list
      .map((s) => String(s).replace(/^\"|\"$/g, "").trim())
      .filter(Boolean)
      .slice(0, 15);
  } catch (_) {
    // fallback: tách dòng/ dấu phẩy
    const items = jsonStr
      .split(/\n|,|\u2022|-/g)
      .map((s) => s.replace(/^[\s\-\*\d\.]+/, "").replace(/^\"|\"$/g, "").trim())
      .filter(Boolean);
    return Array.from(new Set(items)).slice(0, 15);
  }
}

module.exports = { extractIngredientsFromImage };


