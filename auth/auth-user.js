(async function () {
  await initDefaultAccounts();

  const regForm = document.getElementById("registerForm");
  if (regForm) {
    const pwInput = document.getElementById("regPassword");

    pwInput.addEventListener("input", function () {
      const val = this.value;
      toggleRule("ruleLength", val.length >= 8);
      toggleRule("ruleLetter", /[A-Za-z]/.test(val));
      toggleRule("ruleNumber", /\d/.test(val));
      toggleRule("ruleSpecial", /[^A-Za-z0-9]/.test(val));
    });

    regForm.addEventListener("submit", async function (e) {
      e.preventDefault();
      const name = document.getElementById("regName").value.trim();
      const email = document
        .getElementById("regEmail")
        .value.trim()
        .toLowerCase();
      const password = pwInput.value;
      const confirmPw = document.getElementById("regConfirm").value;
      const errEl = document.getElementById("regError");
      const okEl = document.getElementById("regSuccess");

      errEl.textContent = "";
      okEl.style.display = "none";

      if (!name) {
        errEl.textContent = "Vui lòng nhập họ và tên.";
        showToast(errEl.textContent, "warning");
        return;
      }
      if (!/^[^\s@]+@gmail\.com$/.test(email)) {
        errEl.textContent =
          "Vui lòng nhập đúng định dạng Gmail (VD: tenban@gmail.com).";
        showToast(errEl.textContent, "warning");
        return;
      }

      const strongPwRegex = /^(?=.*[A-Za-z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;
      if (!strongPwRegex.test(password)) {
        errEl.textContent =
          "Mật khẩu chưa đạt chuẩn (tối thiểu 8 ký tự gồm chữ, số và ký tự đặc biệt).";
        showToast(errEl.textContent, "warning");
        return;
      }
      if (password !== confirmPw) {
        errEl.textContent = "Mật khẩu xác nhận không khớp.";
        showToast(errEl.textContent, "warning");
        return;
      }

      const users = getUsers();
      if (users.some((u) => u.email.toLowerCase() === email)) {
        errEl.textContent = "Gmail này đã được đăng ký trước đó.";
        showToast(errEl.textContent, "error");
        return;
      }

      const hashed = await hashPassword(password);
      users.push({
        name,
        email,
        password: hashed,
        role: "user",
        status: "active",
        createdAt: formatDateVN(todayISO()),
      });
      saveUsers(users);
      getUserData(email);

      regForm.reset();
      ["ruleLength", "ruleLetter", "ruleNumber", "ruleSpecial"].forEach((id) =>
        toggleRule(id, false),
      );
      okEl.style.display = "block";
      okEl.textContent =
        "Đăng ký thành công! Đang chuyển sang trang Đăng nhập...";
      showToast("Tạo tài khoản thành công!", "success");
      setTimeout(() => {
        window.location.href = "login.html";
      }, 1300);
    });
  }

  const loginForm = document.getElementById("userLoginForm");
  if (loginForm) {
    loginForm.addEventListener("submit", async function (e) {
      e.preventDefault();
      const email = document
        .getElementById("loginEmail")
        .value.trim()
        .toLowerCase();
      const password = document.getElementById("loginPassword").value;
      const errEl = document.getElementById("loginError");
      errEl.textContent = "";

      const users = getUsers();
      const user = users.find(
        (u) => u.email.toLowerCase() === email && u.role === "user",
      );

      if (!user) {
        errEl.textContent =
          "Tài khoản người dùng không tồn tại (Admin vui lòng dùng Cổng Admin).";
        showToast(errEl.textContent, "error");
        return;
      }
      if (user.status === "locked") {
        errEl.textContent = "Tài khoản của bạn đã bị Quản trị viên tạm khóa.";
        showToast(errEl.textContent, "error");
        return;
      }

      const hashed = await hashPassword(password);
      if (hashed !== user.password) {
        errEl.textContent = "Mật khẩu không chính xác.";
        showToast(errEl.textContent, "error");
        return;
      }

      safeSetStorage(USER_SESSION_KEY, {
        name: user.name,
        email: user.email,
        role: "user",
      });
      showToast(`Chào mừng ${user.name} quay trở lại!`, "success");
      setTimeout(() => {
        window.location.href = "../app.html";
      }, 500);
    });
  }
})();

function toggleRule(id, isValid) {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.toggle("valid", isValid);
  el.textContent = (isValid ? "✓ " : "○ ") + el.textContent.slice(2);
}
