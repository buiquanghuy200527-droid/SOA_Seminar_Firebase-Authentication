/**
 * Dựng ứng dụng Express. Mọi phụ thuộc bên ngoài (verifyIdToken, đọc Firestore)
 * được truyền vào — nhờ vậy bộ test chạy được mà không cần mạng hay Firebase.
 */
const express = require("express");
const cors = require("cors");
const { verifyToken, requireRole } = require("./auth");

function createApp(deps) {
  const app = express();
  app.use(cors({ origin: deps.config.allowedOrigins }));

  const auth = verifyToken(deps);

  // Công khai: không cần token.
  app.get("/api/public", (_req, res) =>
    res.json({ message: "API công khai — ai cũng gọi được, không cần đăng nhập." }));

  app.get("/api/health", (_req, res) =>
    res.json({
      ok: true,
      projectId: deps.config.projectId,
      // true = backend đọc được allowlist (có service account); false = chỉ xét tên miền.
      allowlist: !!deps.store,
    }));

  // Cần đăng nhập (token hợp lệ), vai trò nào cũng được → 401 nếu không.
  app.get("/api/me", auth, (req, res) => res.json({ user: req.user }));
  app.get("/api/protected", auth, (req, res) =>
    res.json({ message: `Token hợp lệ — xin chào ${req.user.email}.`, user: req.user }));

  // Có vai trò → 403 nếu sai vai trò.
  app.get("/api/lecturer-only", auth, requireRole("lecturer"), (req, res) =>
    res.json({ message: "Khu vực dành cho giảng viên.", user: req.user }));
  app.get("/api/student-only", auth, requireRole("student"), (req, res) =>
    res.json({ message: "Khu vực dành cho sinh viên.", user: req.user }));

  app.use((_req, res) => res.status(404).json({ error: "not_found" }));
  return app;
}

module.exports = { createApp };
