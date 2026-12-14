(async function () {
  await initDefaultAccounts();

  const adminLoginForm = document.getElementById("adminLoginForm");
  if (adminLoginForm) {
    adminLoginForm.addEventListener("submit", async function (e) {
      e.preventDefault();
      const email = document
        .getElementById("adminEmail")
        .value.trim()
        .toLowerCase();
      const password = document.getElementById("adminPassword").value;
      const errEl = document.getElementById("adminError");
      errEl.textContent = "";

      const users = getUsers();
      const admin = users.find(
        (u) => u.email.toLowerCase() === email && u.role === "admin",
      );

      if (!admin) {
        const msg = "Truy cập bị từ chối! Tài khoản này không có quyền Admin.";
        errEl.textContent = msg;
        showToast(msg, "error");
        return;
      }

      const hashed = await hashPassword(password);
      if (hashed !== admin.password) {
        const msg = "Mật khẩu Admin không chính xác.";
        errEl.textContent = msg;
        showToast(msg, "error");
        return;
      }

      safeSetStorage(ADMIN_SESSION_KEY, {
        name: admin.name,
        email: admin.email,
        role: "admin",
      });
      showToast(`Chào mừng Quản trị viên ${admin.name}!`, "success");
      setTimeout(() => {
        window.location.href = "admin.html";
      }, 550);
    });
  }

  if (document.getElementById("adminUserList")) {
    const session = safeJsonParse(
      localStorage.getItem(ADMIN_SESSION_KEY),
      null,
    );
    if (!session || session.role !== "admin") {
      window.location.href = "admin-login.html";
      return;
    }
    const nameEl = document.getElementById("adminNameDisplay");
    if (nameEl) nameEl.textContent = `${session.name} (${session.email})`;

    const searchEl = document.getElementById("adminSearchInput");
    const filterEl = document.getElementById("adminStatusFilter");
    const momentSearchEl = document.getElementById("adminMomentSearch");
    if (searchEl) searchEl.addEventListener("input", renderAdminDashboard);
    if (filterEl) filterEl.addEventListener("change", renderAdminDashboard);
    if (momentSearchEl)
      momentSearchEl.addEventListener("input", renderAdminDashboard);

    renderAdminDashboard();
  }
})();

function switchAdminTab(tabId, btnEl) {
  document
    .querySelectorAll(".admin-tab-panel")
    .forEach((p) => p.classList.remove("active"));
  document
    .querySelectorAll(".side-btn")
    .forEach((b) => b.classList.remove("active"));
  const target =
    document.getElementById(`tab-${tabId}`) ||
    document.getElementById("tab-moderation");
  if (target) target.classList.add("active");
  if (btnEl) btnEl.classList.add("active");
  renderAdminDashboard();
}

function renderAdminDashboard() {
  const onlyUsers = getUsers().filter((u) => u.role === "user");
  const activeCount = onlyUsers.filter((u) => u.status === "active").length;
  const lockedCount = onlyUsers.filter((u) => u.status === "locked").length;
  const allMoments = safeJsonParse(
    localStorage.getItem("mylife_all_moments"),
    [],
  );
  const publicMoments = allMoments.filter((m) => m.privacy === "public");

  const statsEl = document.getElementById("adminStats");
  if (statsEl) {
    statsEl.innerHTML = `
            <div class="stat-card"><span>Tổng người dùng</span><h2>${onlyUsers.length}</h2></div>
            <div class="stat-card"><span>Đang hoạt động</span><h2 style="color:var(--success);">${activeCount}</h2></div>
            <div class="stat-card"><span>Đang bị khóa</span><h2 style="color:var(--danger);">${lockedCount}</h2></div>
            <div class="stat-card"><span>Khoảnh khắc Công khai</span><h2 style="color:var(--amber-dark);">${publicMoments.length}</h2></div>
        `;
  }

  const recentTbody = document.getElementById("recentUsersTable");
  if (recentTbody) {
    const recentList = [...onlyUsers].reverse().slice(0, 5);
    recentTbody.innerHTML =
      recentList.length === 0
        ? `<tr><td colspan="4" style="text-align:center; color:var(--muted);">Chưa có người dùng nào đăng ký.</td></tr>`
        : recentList
            .map(
              (u) => `
                <tr>
                    <td><strong>${escapeHTML(u.name)}</strong></td>
                    <td>${escapeHTML(u.email)}</td>
                    <td><span class="status-pill ${u.status === "active" ? "status-active" : "status-locked"}">${u.status === "active" ? "Hoạt động" : "Đã khóa"}</span></td>
                    <td>${escapeHTML(formatDateVN(u.createdAt))}</td>
                </tr>
            `,
            )
            .join("");
  }

  const kw = (document.getElementById("adminSearchInput")?.value || "")
    .trim()
    .toLowerCase();
  const statusFilter =
    document.getElementById("adminStatusFilter")?.value || "all";

  let filtered = onlyUsers;
  if (kw) {
    filtered = filtered.filter(
      (u) =>
        u.name.toLowerCase().includes(kw) || u.email.toLowerCase().includes(kw),
    );
  }
  if (statusFilter !== "all") {
    filtered = filtered.filter((u) => u.status === statusFilter);
  }

  const tbody = document.getElementById("adminUserList");
  if (tbody) {
    tbody.innerHTML =
      filtered.length === 0
        ? `<tr><td colspan="6" style="text-align:center; color:var(--muted);">Không tìm thấy tài khoản phù hợp.</td></tr>`
        : filtered
            .map((u) => {
              const emailKey = u.email.toLowerCase();
              const uData = safeJsonParse(
                localStorage.getItem(USER_DATA_PREFIX + emailKey),
                null,
              );
              const schCount =
                uData && Array.isArray(uData.schedules)
                  ? uData.schedules.length
                  : 0;
              const pubCnt = publicMoments.filter(
                (m) => String(m.ownerEmail || "").toLowerCase() === emailKey,
              ).length;
              const safeEmailJs = escapeAttrJS(u.email);

              return `
                    <tr>
                        <td><strong>${escapeHTML(u.name)}</strong></td>
                        <td>${escapeHTML(u.email)}</td>
                        <td style="font-size:0.82rem; color:var(--muted);">📅 ${schCount} lịch • 🌍 ${pubCnt} ảnh</td>
                        <td><span class="status-pill ${u.status === "active" ? "status-active" : "status-locked"}">${u.status === "active" ? "Hoạt động" : "Đã khóa"}</span></td>
                        <td>${escapeHTML(formatDateVN(u.createdAt))}</td>
                        <td>
                            <button class="btn-sm ${u.status === "active" ? "btn-lock" : "btn-unlock"}" onclick="toggleLock('${safeEmailJs}')">
                                ${u.status === "active" ? "Khóa" : "Mở khóa"}
                            </button>
                            <button class="btn-sm btn-del" onclick="deleteUser('${safeEmailJs}')">Xóa</button>
                        </td>
                    </tr>
                `;
            })
            .join("");
  }

  const modBox = document.getElementById("publicMomentsModeration");
  if (modBox) {
    const mKw = (document.getElementById("adminMomentSearch")?.value || "")
      .trim()
      .toLowerCase();
    const visibleMoments = mKw
      ? publicMoments.filter(
          (m) =>
            String(m.ownerName || "")
              .toLowerCase()
              .includes(mKw) ||
            String(m.caption || "")
              .toLowerCase()
              .includes(mKw) ||
            String(m.ownerEmail || "")
              .toLowerCase()
              .includes(mKw),
        )
      : publicMoments;

    if (visibleMoments.length === 0) {
      modBox.innerHTML = `<div class="empty-box">Không có ảnh Khoảnh khắc Công khai nào phù hợp.</div>`;
    } else {
      modBox.innerHTML = `
                <div style="display:grid; grid-template-columns:repeat(auto-fill, minmax(220px, 1fr)); gap:14px;">
                    ${visibleMoments
                      .map((m) => {
                        const reactCount = m.reactions
                          ? Object.keys(m.reactions).length
                          : 0;
                        const cmtCount = Array.isArray(m.comments)
                          ? m.comments.length
                          : 0;
                        return `
                            <div style="border:1px solid var(--border); border-radius:14px; overflow:hidden; background:#fff; display:flex; flex-direction:column;">
                                <img src="${m.url}" alt="Khoảnh khắc" style="width:100%; height:160px; object-fit:cover; display:block;">
                                <div style="padding:12px; flex:1; display:flex; flex-direction:column; justify-content:space-between; gap:8px;">
                                    <div>
                                        <div style="font-size:0.84rem; font-weight:800; color:#0f172a;">${escapeHTML(m.ownerName)}</div>
                                        <div style="font-size:0.74rem; color:#64748b; margin-bottom:4px;">${escapeHTML(m.createdAt || "")} • ❤️ ${reactCount} • 💬 ${cmtCount}</div>
                                        <div style="font-size:0.8rem; color:#334155; word-break:break-word;">${m.caption ? escapeHTML(m.caption) : "<em>(Không có caption)</em>"}</div>
                                    </div>
                                    <button class="btn-sm btn-del" style="width:100%;" onclick="removePublicMoment(${m.id})">Gỡ bài vi phạm</button>
                                </div>
                            </div>
                        `;
                      })
                      .join("")}
                </div>
            `;
    }
  }
}

function toggleLock(email) {
  const users = getUsers();
  const target = users.find(
    (u) => u.email.toLowerCase() === String(email).toLowerCase(),
  );
  if (!target) return;

  target.status = target.status === "active" ? "locked" : "active";
  saveUsers(users);

  if (target.status === "locked") {
    const currentSession = safeJsonParse(
      localStorage.getItem(USER_SESSION_KEY),
      null,
    );
    if (
      currentSession &&
      currentSession.email.toLowerCase() === target.email.toLowerCase()
    ) {
      localStorage.removeItem(USER_SESSION_KEY);
    }
    showToast(`Đã tạm khóa tài khoản ${target.email}.`, "warning");
  } else {
    showToast(`Đã mở khóa tài khoản ${target.email}!`, "success");
  }
  renderAdminDashboard();
}

function deleteUser(email) {
  const lower = String(email).toLowerCase();
  showConfirm(
    `Bạn có chắc muốn xóa vĩnh viễn tài khoản ${email} cùng toàn bộ dữ liệu lịch trình, thu chi và khoảnh khắc liên quan?`,
    () => {
      saveUsers(getUsers().filter((u) => u.email.toLowerCase() !== lower));
      localStorage.removeItem(USER_DATA_PREFIX + lower);

      const profiles = safeJsonParse(
        localStorage.getItem("mylife_user_profiles"),
        {},
      );
      if (profiles[lower]) {
        delete profiles[lower];
        safeSetStorage("mylife_user_profiles", profiles);
      }

      const allMoments = safeJsonParse(
        localStorage.getItem("mylife_all_moments"),
        [],
      );
      const cleanedMoments = allMoments
        .filter((m) => String(m.ownerEmail || "").toLowerCase() !== lower)
        .map((m) => {
          if (m.reactions && m.reactions[lower]) delete m.reactions[lower];
          if (Array.isArray(m.comments)) {
            m.comments = m.comments.filter(
              (c) => String(c.email || "").toLowerCase() !== lower,
            );
          }
          return m;
        });
      safeSetStorage("mylife_all_moments", cleanedMoments);

      const currentSession = safeJsonParse(
        localStorage.getItem(USER_SESSION_KEY),
        null,
      );
      if (currentSession && currentSession.email.toLowerCase() === lower) {
        localStorage.removeItem(USER_SESSION_KEY);
      }

      renderAdminDashboard();
      showToast(
        `Đã xóa vĩnh viễn tài khoản ${email} và dọn sạch dữ liệu liên quan.`,
        "info",
      );
    },
    "Xóa tài khoản người dùng",
  );
}

function removePublicMoment(id) {
  showConfirm(
    "Bạn có chắc muốn gỡ khoảnh khắc công khai này khỏi hệ thống?",
    () => {
      const all = safeJsonParse(localStorage.getItem("mylife_all_moments"), []);
      safeSetStorage(
        "mylife_all_moments",
        all.filter((m) => m.id !== id),
      );
      renderAdminDashboard();
      showToast("Đã gỡ bài đăng vi phạm khỏi hệ thống.", "info");
    },
    "Gỡ khoảnh khắc vi phạm",
  );
}

function adminLogout() {
  showConfirm(
    "Bạn có muốn đăng xuất khỏi phiên Quản trị viên không?",
    () => {
      localStorage.removeItem(ADMIN_SESSION_KEY);
      window.location.href = "admin-login.html";
    },
    "Đăng xuất Admin",
  );
}
