/**
 * Cấu hình backend. Mọi giá trị đều có mặc định để clone về là chạy được;
 * muốn đổi thì đặt biến môi trường (xem .env.example).
 */
const list = (v) => (v || "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);

module.exports = {
  port: Number(process.env.PORT) || 3000,
  projectId: process.env.FIREBASE_PROJECT_ID || "seminartwelve-1bb47",
  allowedOrigins: list(process.env.ALLOWED_ORIGINS || "http://localhost:8000,http://127.0.0.1:8000"),
  // Ba hằng số dưới đây PHẢI giống firestore.rules và app/js/config.js.
  demoLecturerEmails: list(process.env.DEMO_LECTURER_EMAILS || "buiquanghuy200527@gmail.com"),
  studentDomain: "@student.tdtu.edu.vn",
  lecturerDomain: "@tdtu.edu.vn",
};
