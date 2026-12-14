let selectedCapsuleMood = "😊 Hạnh phúc";
let currentCapsuleFilter = "all";

function initCapsuleModule() {
  const form = document.getElementById("capsuleForm");
  const dateInput = document.getElementById("capUnlockDate");
  if (!form || !dateInput) return;

  dateInput.min = todayISO();
  dateInput.value = offsetDateISO(30);

  form.addEventListener("submit", handleSealLetter);
  renderCapsules();
}

function selectCapsuleMood(moodText, btnEl) {
  selectedCapsuleMood = moodText;
  document
    .querySelectorAll(".mood-opt")
    .forEach((b) => b.classList.remove("active"));
  if (btnEl) btnEl.classList.add("active");
}

function setCapsuleFilter(filter, btnEl) {
  currentCapsuleFilter = filter;
  document
    .querySelectorAll(".cap-filter-btn")
    .forEach((b) => b.classList.remove("active"));
  if (btnEl) btnEl.classList.add("active");
  renderCapsules();
}

function daysUntil(isoTarget) {
  const now = new Date(todayISO() + "T00:00:00");
  const target = new Date(isoTarget + "T00:00:00");
  return Math.ceil((target - now) / (1000 * 60 * 60 * 24));
}

function handleSealLetter(e) {
  e.preventDefault();
  const user = validateUserSession();
  if (!user) return;

  const title = document.getElementById("capTitle").value.trim();
  const unlockDate = document.getElementById("capUnlockDate").value;
  const content = document.getElementById("capContent").value.trim();

  if (!title || !content || !unlockDate) {
    showToast(
      "Vui lòng điền đầy đủ tiêu đề, ngày mở và nội dung bức thư!",
      "warning",
    );
    return;
  }

  const data = getUserData(user.email);
  if (!Array.isArray(data.capsules)) data.capsules = [];

  data.capsules.unshift({
    id: Date.now(),
    title,
    content,
    mood: selectedCapsuleMood,
    createdDate: todayISO(),
    unlockDate,
    opened: false,
  });

  saveUserData(user.email, data);
  document.getElementById("capTitle").value = "";
  document.getElementById("capContent").value = "";

  const remain = daysUntil(unlockDate);
  if (remain > 0) {
    showToast(
      `Đã niêm phong bức thư! Sẽ mở khóa sau ${remain} ngày nữa.`,
      "success",
    );
  } else {
    showToast("Đã lưu bức thư! Bạn có thể mở đọc ngay bây giờ.", "success");
  }
  renderCapsules();
  if (typeof refreshDashboardSummary === "function") refreshDashboardSummary();
}

function openCapsuleModal(id) {
  const user = validateUserSession();
  if (!user) return;
  const data = getUserData(user.email);
  const letter = (data.capsules || []).find((c) => c.id === id);
  if (!letter) return;

  if (daysUntil(letter.unlockDate) > 0) {
    showToast(
      `Bức thư này vẫn đang niêm phong đến ngày ${formatDateVN(letter.unlockDate)}!`,
      "warning",
    );
    return;
  }

  if (!letter.opened) {
    letter.opened = true;
    saveUserData(user.email, data);
    renderCapsules();
  }

  document.getElementById("readCapTitle").textContent = `💌 ${letter.title}`;
  document.getElementById("readCapMeta").textContent =
    `Viết ngày ${formatDateVN(letter.createdDate)} • Cảm xúc: ${letter.mood} • Hẹn mở: ${formatDateVN(letter.unlockDate)}`;
  document.getElementById("readCapBody").textContent = letter.content;
  document.getElementById("readCapsuleModal").classList.add("show");
}

function closeReadCapsuleModal() {
  document.getElementById("readCapsuleModal").classList.remove("show");
}

function deleteCapsule(id) {
  showConfirm(
    "Bạn có chắc muốn xóa bức thư thời gian này? Nội dung sẽ mất vĩnh viễn.",
    () => {
      const user = validateUserSession();
      if (!user) return;
      const data = getUserData(user.email);
      data.capsules = (data.capsules || []).filter((c) => c.id !== id);
      saveUserData(user.email, data);
      renderCapsules();
      if (typeof refreshDashboardSummary === "function")
        refreshDashboardSummary();
      showToast("Đã xóa bức thư khỏi hộp thời gian.", "info");
    },
    "Xóa thư tương lai",
  );
}

function renderCapsules() {
  const user = validateUserSession();
  const grid = document.getElementById("capsuleGrid");
  if (!user || !grid) return;

  const data = getUserData(user.email);
  const all = Array.isArray(data.capsules) ? data.capsules : [];

  let list = all;
  if (currentCapsuleFilter === "locked") {
    list = all.filter((c) => daysUntil(c.unlockDate) > 0);
  } else if (currentCapsuleFilter === "ready") {
    list = all.filter((c) => daysUntil(c.unlockDate) <= 0);
  }

  const countEl = document.getElementById("capsuleCountText");
  if (countEl) countEl.textContent = `${list.length} bức thư`;

  if (list.length === 0) {
    grid.innerHTML = `<div class="capsule-empty">💌 Hộp thời gian đang trống. Hãy viết một bức thư gửi cho chính mình ở tương lai!</div>`;
    return;
  }

  grid.innerHTML = list
    .map((c) => {
      const remain = daysUntil(c.unlockDate);
      const isLocked = remain > 0;

      return `
            <article class="capsule-card ${isLocked ? "locked" : "unlocked"}">
                <div>
                    <div class="cap-card-top">
                        <span class="cap-status-pill ${isLocked ? "is-locked" : "is-ready"}">
                            ${isLocked ? "🔒 Đang niêm phong" : c.opened ? "📖 Đã mở đọc" : "✨ Sẵn sàng mở"}
                        </span>
                        <span class="cap-mood-tag">${escapeHTML(c.mood)}</span>
                    </div>

                    <h3 class="cap-card-title">${escapeHTML(c.title)}</h3>

                    ${
                      isLocked
                        ? `
                        <div class="cap-sealed-box">
                            ✉️ Nội dung đã được khóa bí mật
                            <strong>Còn ${remain} ngày nữa được mở</strong>
                        </div>
                    `
                        : `
                        <p class="cap-preview-text">${escapeHTML(c.content)}</p>
                    `
                    }
                </div>

                <div>
                    <div class="cap-card-meta">
                        <span>✍️ Ngày gửi: ${formatDateVN(c.createdDate)}</span>
                        <span>⏳ Ngày mở: <strong>${formatDateVN(c.unlockDate)}</strong></span>
                    </div>

                    <div class="cap-card-actions" style="margin-top:10px;">
                        ${
                          isLocked
                            ? `<button class="btn-locked-disabled" type="button" onclick="openCapsuleModal(${c.id})">🔒 Chưa đến ngày mở</button>`
                            : `<button class="btn-open-letter" type="button" onclick="openCapsuleModal(${c.id})">💌 Mở đọc thư</button>`
                        }
                        <button class="btn-cap-del" type="button" onclick="deleteCapsule(${c.id})">Xóa</button>
                    </div>
                </div>
            </article>
        `;
    })
    .join("");
}
