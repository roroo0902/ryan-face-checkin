// Public clinic web app. The OpenAI credential stays in Apps Script.
export const apiOrigin = "https://script.google.com/macros/s/AKfycbyMdiUG8hOicF88L_S8ueDLwWHcHT5-5uS1j3SMkFX7NMSzqTIlYemLT82GR_noVV6BfA/exec";
export async function requestAI(path, body, signal) {
  if (!apiOrigin) throw new Error("AI 服務尚未啟用，仍可使用範例臉或出示原始摘要。");
  const response = await fetch(apiOrigin, {
    method: "POST",
    headers: {"Content-Type": "text/plain;charset=UTF-8"},
    credentials: "omit",
    referrerPolicy: "no-referrer",
    cache: "no-store",
    body: JSON.stringify({...body, action: path.slice(1)}),
    signal
  });
  if (!response.ok) throw new Error("目前無法連線，仍可使用範例和原始摘要。");
  const result = await response.json().catch(() => null);
  if (!result?.ok) throw new Error(result?.message || "AI 服務尚未就緒，仍可使用原始摘要。");
  return result;
}
