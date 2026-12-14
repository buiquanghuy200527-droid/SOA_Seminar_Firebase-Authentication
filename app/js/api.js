/**
 * Gọi backend Express (backend/) bằng ID Token — minh hoạ 200 / 401 / 403.
 *
 * Backend dùng Firebase Admin SDK `verifyIdToken()` (đúng như slide 8), nên khác với
 * nút "Gửi lên server kiểm tra" ở jwt.js (gọi thẳng API của Google): đây là
 * luồng của một hệ thống thật có backend riêng.
 */
import { auth } from "./firebase.js";
import { BACKEND_URL } from "./config.js";
import { $ } from "./dom.js";
import { decodePart, encodePart } from "./jwt.js";

async function call(path, tokenMode) {
  const out = $("api-res");
  $("api-out").classList.remove("hidden");
  out.className = "";
  out.textContent = "Đang gọi…";

  const headers = {};
  if (tokenMode !== "none") {
    let token = await auth.currentUser.getIdToken();
    if (tokenMode === "tampered") {
      // Đổi email trong payload, giữ chữ ký cũ → backend phải trả 401.
      const [h, p, s] = token.split(".");
      const payload = decodePart(p);
      payload.email = "hacker@student.tdtu.edu.vn";
      token = `${h}.${encodePart(payload)}.${s}`;
    }
    headers.Authorization = "Bearer " + token;
  }

  try {
    const res = await fetch(BACKEND_URL + path, { headers });
    const body = await res.json();
    out.textContent = `GET ${path}  →  HTTP ${res.status}\n` + JSON.stringify(body, null, 2);
    out.className = res.ok ? "ok-box" : "err-box";
  } catch {
    out.textContent =
      `Không gọi được backend tại ${BACKEND_URL}.\n` +
      "Đã chạy backend chưa? (cd backend && npm install && npm start — xem README, mục 6)";
    out.className = "err-box";
  }
}

export function initApiUI() {
  if (!BACKEND_URL) return;
  $("api-card").classList.remove("hidden");
  document.querySelectorAll("[data-api]").forEach((btn) =>
    btn.addEventListener("click", () => call(btn.dataset.api, btn.dataset.token || "valid")));
}
