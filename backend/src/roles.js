/**
 * Xét vai trò phía backend — cùng thứ tự với firestore.rules:
 *   1. allowlist (admin cấp)   2. tên miền trường   3. chế độ demo tự chọn
 * Điều kiện tiên quyết: email phải được xác minh (hoặc đăng nhập bằng Google).
 *
 * `store` là nơi đọc allowlist / vai trò demo. Truyền null nếu backend chạy mà
 * không có service account: khi đó bỏ qua tầng 1 và 3 (xem `allowlist` ở /api/health).
 */
const lower = (s) => (s || "").toLowerCase();

function isVerified(decoded) {
  return decoded.email_verified === true || decoded.firebase?.sign_in_provider === "google.com";
}

async function resolveRole(decoded, store, config) {
  const email = lower(decoded.email);
  if (!email || !isVerified(decoded)) {
    return { role: "guest", roleSource: "chưa có — email chưa xác minh" };
  }

  if (store) {
    const listed = await store.getAllowlistRole(email);
    if (listed) return { role: listed, roleSource: "allowlist (admin cấp trước)" };
  }

  if (email.endsWith(config.lecturerDomain) || config.demoLecturerEmails.includes(email)) {
    return {
      role: "lecturer",
      roleSource: config.demoLecturerEmails.includes(email)
        ? "danh sách giảng viên mô phỏng (chỉ để demo)"
        : "tên miền email của trường",
    };
  }
  if (email.endsWith(config.studentDomain)) {
    return { role: "student", roleSource: "tên miền email của trường" };
  }

  if (store) {
    const demo = await store.getDemoRole(decoded.uid);
    if (demo) return { role: demo, roleSource: "tự chọn — CHẾ ĐỘ DEMO, không phải cơ chế thật" };
  }
  return { role: "guest", roleSource: "chưa có" };
}

module.exports = { resolveRole, isVerified };
