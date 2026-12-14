/**
 * Test tự động: chạy bằng `npm test`. Không cần mạng hay Firebase — verifyIdToken và
 * kho allowlist được thay bằng bản giả, còn toàn bộ logic 401 / 403 / vai trò là mã thật.
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const { createApp } = require("../src/app");
const config = require("../src/config");

// "Token" giả: chuỗi JSON. verifyIdToken giả chỉ chấp nhận token bắt đầu bằng "ok:".
const tokenFor = (claims) => "ok:" + JSON.stringify(claims);
const verifyIdToken = async (t) => {
  if (!t.startsWith("ok:")) throw Object.assign(new Error("bad"), { code: "auth/invalid-id-token" });
  const c = JSON.parse(t.slice(3));
  if (c.expired) throw Object.assign(new Error("exp"), { code: "auth/id-token-expired" });
  return { uid: c.uid || "u1", email_verified: false, firebase: { sign_in_provider: "password" }, ...c };
};

const allowlist = { "tuan@gmail.com": "lecturer", "lan@gmail.com": "student" };
const demoRoles = { u_demo: "student" };
const store = {
  getAllowlistRole: async (e) => allowlist[e] || null,
  getDemoRole: async (uid) => demoRoles[uid] || null,
};

async function withServer(deps, fn) {
  const app = createApp({ verifyIdToken, store, config, ...deps });
  const server = app.listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;
  try { await fn(base); } finally { server.close(); }
}
const get = (base, path, token) =>
  fetch(base + path, { headers: token ? { Authorization: "Bearer " + token } : {} })
    .then(async (r) => ({ status: r.status, body: await r.json() }));

test("/api/public: không cần token → 200", () => withServer({}, async (b) => {
  assert.equal((await get(b, "/api/public")).status, 200);
}));

test("/api/protected: thiếu token → 401", () => withServer({}, async (b) => {
  assert.equal((await get(b, "/api/protected")).status, 401);
}));

test("/api/protected: token sai / bị sửa → 401", () => withServer({}, async (b) => {
  const r = await get(b, "/api/protected", "garbage.token.here");
  assert.equal(r.status, 401);
  assert.equal(r.body.code, "auth/invalid-id-token");
}));

test("/api/protected: token hết hạn → 401", () => withServer({}, async (b) => {
  const r = await get(b, "/api/protected", tokenFor({ email: "a@b.c", expired: true }));
  assert.equal(r.status, 401);
  assert.equal(r.body.code, "auth/id-token-expired");
}));

test("sinh viên trường (email đã xác minh) → vai trò student; /student-only 200, /lecturer-only 403", () =>
  withServer({}, async (b) => {
    const t = tokenFor({ email: "523v0001@student.tdtu.edu.vn", email_verified: true });
    assert.equal((await get(b, "/api/student-only", t)).status, 200);
    const r = await get(b, "/api/lecturer-only", t);
    assert.equal(r.status, 403);
    assert.equal(r.body.yourRole, "student");
  }));

test("email trường nhưng CHƯA xác minh → guest, bị 403", () => withServer({}, async (b) => {
  const t = tokenFor({ email: "523v0001@student.tdtu.edu.vn", email_verified: false });
  const me = await get(b, "/api/me", t);
  assert.equal(me.body.user.role, "guest");
  assert.equal((await get(b, "/api/student-only", t)).status, 403);
}));

test("Gmail trong allowlist (lecturer) → /lecturer-only 200, dù không có tên miền trường", () =>
  withServer({}, async (b) => {
    const t = tokenFor({ email: "tuan@gmail.com", email_verified: true });
    const r = await get(b, "/api/lecturer-only", t);
    assert.equal(r.status, 200);
    assert.equal(r.body.user.roleSource, "allowlist (admin cấp trước)");
  }));

test("allowlist thắng tên miền: mail @student... được cấp lecturer", () => {
  const custom = { ...store, getAllowlistRole: async (e) => (e === "x@student.tdtu.edu.vn" ? "lecturer" : null) };
  return withServer({ store: custom }, async (b) => {
    const t = tokenFor({ email: "x@student.tdtu.edu.vn", email_verified: true });
    assert.equal((await get(b, "/api/lecturer-only", t)).status, 200);
  });
});

test("Google tin được dù email_verified=false; GitHub thì không", () => withServer({}, async (b) => {
  const g = tokenFor({ email: "lan@gmail.com", firebase: { sign_in_provider: "google.com" } });
  assert.equal((await get(b, "/api/me", g)).body.user.role, "student");
  const gh = tokenFor({ email: "lan@gmail.com", firebase: { sign_in_provider: "github.com" } });
  assert.equal((await get(b, "/api/me", gh)).body.user.role, "guest");
}));

test("vai trò demo tự chọn (/roles/{uid}) chỉ áp dụng khi không có allowlist / tên miền", () =>
  withServer({}, async (b) => {
    const t = tokenFor({ uid: "u_demo", email: "ai.do@gmail.com", email_verified: true });
    const me = await get(b, "/api/me", t);
    assert.equal(me.body.user.role, "student");
    assert.match(me.body.user.roleSource, /CHẾ ĐỘ DEMO/);
  }));

test("không có store (không service account) → bỏ qua allowlist, /api/health báo allowlist=false", () =>
  withServer({ store: null }, async (b) => {
    assert.equal((await get(b, "/api/health")).body.allowlist, false);
    const t = tokenFor({ email: "tuan@gmail.com", email_verified: true });
    assert.equal((await get(b, "/api/me", t)).body.user.role, "guest");
  }));

test("lỗi đọc Firestore → 500, không nhầm thành 401", () => {
  const broken = { getAllowlistRole: async () => { throw new Error("boom"); }, getDemoRole: async () => null };
  return withServer({ store: broken }, async (b) => {
    const t = tokenFor({ email: "a@gmail.com", email_verified: true });
    assert.equal((await get(b, "/api/me", t)).status, 500);
  });
});
