const DEFAULT_CAL_CATEGORIES = [
  { id: "study", label: "Học tập / TKB", color: "#0065ff" },
  { id: "work", label: "Công việc / Deadline", color: "#ea580c" },
  { id: "personal", label: "Cá nhân", color: "#059669" },
  { id: "important", label: "Quan trọng", color: "#dc2626" },
];

const GCAL_PRESET_COLORS = [
  "#0065ff",
  "#039be5",
  "#059669",
  "#33b679",
  "#ea580c",
  "#f59e0b",
  "#dc2626",
  "#f43f5e",
  "#db2777",
  "#9333ea",
  "#6366f1",
  "#475569",
];

let calViewDate = new Date();
let calViewMode = "month";
let activeFilters = {};
let editingEventId = null;
let editingCalCatId = null;

function getContrastTextColor(hexColor) {
  const hex = String(hexColor || "#0065ff").replace("#", "");
  if (hex.length !== 6) return "#ffffff";
  const r = parseInt(hex.substring(0, 2), 16);
  const g = parseInt(hex.substring(2, 4), 16);
  const b = parseInt(hex.substring(4, 6), 16);
  const brightness = (r * 299 + g * 587 + b * 114) / 1000;
  return brightness > 165 ? "#0f172a" : "#ffffff";
}

function ensureScheduleCategories(email) {
  const data = getUserData(email);
  let changed = false;
  if (
    !Array.isArray(data.scheduleCategories) ||
    data.scheduleCategories.length === 0
  ) {
    data.scheduleCategories = DEFAULT_CAL_CATEGORIES.map((c) => ({ ...c }));
    changed = true;
  }
  if (!Array.isArray(data.schedules)) {
    data.schedules = [];
    changed = true;
  }
  if (changed) saveUserData(email, data);
  return data;
}

function getScheduleCategoryColor(categories, catId) {
  const found = categories.find((c) => c.id === catId);
  return found ? found.color : categories[0] ? categories[0].color : "#0065ff";
}

function initScheduleModule() {
  const user = validateUserSession();
  if (!user) return;

  const data = ensureScheduleCategories(user.email);
  data.scheduleCategories.forEach((cat) => {
    if (activeFilters[cat.id] === undefined) activeFilters[cat.id] = true;
  });

  const sideBlock = document.querySelector("#view-schedule .gcal-side-block");
  if (sideBlock) {
    sideBlock.innerHTML = `
            <div class="gcal-side-head">
                <div class="gcal-side-title" style="margin-bottom:0;">Lịch của tôi</div>
                <button type="button" class="btn-add-cal-cat" onclick="openCalCategoryModal()" title="Tạo lịch mới">+ Thêm</button>
            </div>
            <div id="calCategoriesList" class="cal-categories-list"></div>
        `;
  }

  ensureCalCategoryModalExists();

  const searchInput = document.getElementById("gcalSearchInput");
  if (searchInput) searchInput.addEventListener("input", renderCalendar);

  const eventForm = document.getElementById("eventForm");
  if (eventForm) eventForm.addEventListener("submit", handleSaveEvent);

  const evCatSelect = document.getElementById("evCategory");
  if (evCatSelect)
    evCatSelect.addEventListener("change", updateEventSelectColorPreview);

  renderScheduleCategories();
  syncEventCategorySelect();
  renderCalendar();
}

function ensureCalCategoryModalExists() {
  if (document.getElementById("calCategoryModal")) return;

  const modal = document.createElement("div");
  modal.id = "calCategoryModal";
  modal.className = "gcal-modal-overlay";
  modal.onclick = (e) => {
    if (e.target === modal) closeCalCategoryModal();
  };
  modal.innerHTML = `
        <div class="gcal-modal" style="max-width: 430px;">
            <div class="gcal-modal-head">
                <h3 id="calCatModalTitle">➕ Tạo lịch mới</h3>
                <button type="button" class="btn-close-x" onclick="closeCalCategoryModal()">×</button>
            </div>
            <form id="calCategoryForm">
                <div class="m-group">
                    <label for="calCatNameInput">Tên lịch</label>
                    <input type="text" id="calCatNameInput" placeholder="VD: Tiếng Anh, Thể thao, Dự án..." maxlength="40" required />
                </div>
                <div class="m-group">
                    <label>Chọn nhanh màu chuẩn</label>
                    <div id="calColorSwatches" class="cal-color-grid"></div>
                </div>
                <div class="m-group">
                    <label>Hoặc tự phối màu theo ý thích</label>
                    <div class="cal-custom-color-row">
                        <input type="color" id="calCatColorInput" value="#0065ff" />
                        <div class="cal-custom-color-meta">
                            <strong>Bảng màu tùy chỉnh</strong>
                            Bấm ô màu bên trái để chọn bất kỳ màu nào
                        </div>
                        <span id="calCatColorHex" class="cal-color-hex-pill">#0065FF</span>
                    </div>
                </div>
                <div class="m-actions">
                    <button type="button" id="btnDeleteCalCat" class="btn-del-ev" onclick="deleteCurrentCalCategory()">Xóa lịch</button>
                    <button type="submit" id="btnSaveCalCat" class="btn-save">Tạo lịch</button>
                </div>
            </form>
        </div>
    `;
  document.body.appendChild(modal);

  document
    .getElementById("calCategoryForm")
    .addEventListener("submit", handleSaveCalCategory);
  document
    .getElementById("calCatColorInput")
    .addEventListener("input", function () {
      setCalModalColor(this.value);
    });
}

function setCalModalColor(hex) {
  const cleanHex = String(hex || "#0065ff").toLowerCase();
  const colorInput = document.getElementById("calCatColorInput");
  const hexPill = document.getElementById("calCatColorHex");
  if (colorInput) colorInput.value = cleanHex;
  if (hexPill) hexPill.textContent = cleanHex.toUpperCase();

  const swatches = document.getElementById("calColorSwatches");
  if (!swatches) return;

  swatches.innerHTML = GCAL_PRESET_COLORS.map((c) => {
    const isSelected = c.toLowerCase() === cleanHex;
    const tickColor = getContrastTextColor(c);
    return `
            <button
                type="button"
                class="cal-color-swatch ${isSelected ? "active" : ""}"
                style="background:${c}; color:${tickColor};"
                onclick="setCalModalColor('${c}')"
                title="${c.toUpperCase()}"
            >${isSelected ? "✓" : ""}</button>
        `;
  }).join("");
}

function openCalCategoryModal(catId = null) {
  const user = validateUserSession();
  if (!user) return;
  const data = ensureScheduleCategories(user.email);

  editingCalCatId = catId;
  const titleEl = document.getElementById("calCatModalTitle");
  const nameInput = document.getElementById("calCatNameInput");
  const delBtn = document.getElementById("btnDeleteCalCat");
  const saveBtn = document.getElementById("btnSaveCalCat");

  if (catId) {
    const cat = data.scheduleCategories.find((c) => c.id === catId);
    if (!cat) return;
    titleEl.textContent = "🎨 Đổi màu & Chỉnh sửa lịch";
    nameInput.value = cat.label;
    setCalModalColor(cat.color);
    delBtn.style.display =
      data.scheduleCategories.length > 1 ? "inline-block" : "none";
    saveBtn.textContent = "Lưu thay đổi";
  } else {
    titleEl.textContent = "➕ Tạo lịch mới";
    nameInput.value = "";
    const preset =
      GCAL_PRESET_COLORS[
        data.scheduleCategories.length % GCAL_PRESET_COLORS.length
      ];
    setCalModalColor(preset);
    delBtn.style.display = "none";
    saveBtn.textContent = "Tạo lịch";
  }

  document.getElementById("calCategoryModal").classList.add("show");
  setTimeout(() => nameInput.focus(), 60);
}

function closeCalCategoryModal() {
  const modal = document.getElementById("calCategoryModal");
  if (modal) modal.classList.remove("show");
  editingCalCatId = null;
}

function handleSaveCalCategory(e) {
  e.preventDefault();
  const user = validateUserSession();
  if (!user) return;

  const label = document.getElementById("calCatNameInput").value.trim();
  const color = document.getElementById("calCatColorInput").value || "#0065ff";

  if (!label) {
    showToast("Vui lòng nhập tên lịch!", "warning");
    return;
  }

  const data = ensureScheduleCategories(user.email);

  if (editingCalCatId) {
    const target = data.scheduleCategories.find(
      (c) => c.id === editingCalCatId,
    );
    if (target) {
      target.label = label;
      target.color = color;
    }
    saveUserData(user.email, data);
    showToast(`Đã cập nhật lịch "${label}"!`, "success");
  } else {
    const newId = "cal_" + Date.now();
    data.scheduleCategories.push({ id: newId, label, color });
    activeFilters[newId] = true;
    saveUserData(user.email, data);
    showToast(`Đã tạo thêm lịch "${label}"!`, "success");
  }

  closeCalCategoryModal();
  renderScheduleCategories();
  syncEventCategorySelect();
  renderCalendar();
}

function deleteCurrentCalCategory() {
  if (!editingCalCatId) return;
  const user = validateUserSession();
  if (!user) return;

  const data = ensureScheduleCategories(user.email);
  if (data.scheduleCategories.length <= 1) {
    showToast("Cần giữ lại ít nhất 1 lịch mặc định!", "warning");
    return;
  }

  const target = data.scheduleCategories.find((c) => c.id === editingCalCatId);
  if (!target) return;
  const targetId = editingCalCatId;

  showConfirm(
    `Xóa lịch "${target.label}"? Các sự kiện đang thuộc lịch này sẽ được chuyển sang lịch đầu tiên còn lại.`,
    () => {
      const latest = ensureScheduleCategories(user.email);
      latest.scheduleCategories = latest.scheduleCategories.filter(
        (c) => c.id !== targetId,
      );
      const fallbackId = latest.scheduleCategories[0].id;
      latest.schedules.forEach((ev) => {
        if (ev.category === targetId) ev.category = fallbackId;
      });
      delete activeFilters[targetId];
      saveUserData(user.email, latest);
      closeCalCategoryModal();
      renderScheduleCategories();
      syncEventCategorySelect();
      renderCalendar();
      showToast(`Đã xóa lịch "${target.label}".`, "info");
    },
    "Xóa danh mục lịch",
  );
}

function toggleCalCategoryFilter(catId, isChecked) {
  activeFilters[catId] = isChecked;
  renderCalendar();
}

function renderScheduleCategories() {
  const user = validateUserSession();
  const listEl = document.getElementById("calCategoriesList");
  if (!user || !listEl) return;

  const data = ensureScheduleCategories(user.email);
  listEl.innerHTML = data.scheduleCategories
    .map((cat) => {
      const isChecked = activeFilters[cat.id] !== false;
      const safeLabel = escapeHTML(cat.label);
      const safeIdJs = escapeAttrJS(cat.id);
      return `
            <div class="cal-filter-row">
                <label class="cal-filter-item">
                    <input
                        type="checkbox"
                        class="cal-cat-chk"
                        value="${escapeHTML(cat.id)}"
                        style="accent-color:${cat.color};"
                        ${isChecked ? "checked" : ""}
                        onchange="toggleCalCategoryFilter('${safeIdJs}', this.checked)"
                    />
                    <span
                        class="cat-dot cal-dot-trigger"
                        style="background:${cat.color};"
                        title="Bấm để đổi màu"
                        onclick="event.preventDefault(); event.stopPropagation(); openCalCategoryModal('${safeIdJs}')"
                    ></span>
                    <span class="cat-name-text" title="${safeLabel}">${safeLabel}</span>
                </label>
                <button
                    type="button"
                    class="btn-cal-cat-edit"
                    onclick="openCalCategoryModal('${safeIdJs}')"
                    title="Đổi màu / Sửa tên lịch"
                >🎨</button>
            </div>
        `;
    })
    .join("");
}

function syncEventCategorySelect(selectedId = null) {
  const user = validateUserSession();
  const sel = document.getElementById("evCategory");
  if (!user || !sel) return;

  const data = ensureScheduleCategories(user.email);
  const keepVal = selectedId || sel.value;

  sel.innerHTML = data.scheduleCategories
    .map(
      (cat) =>
        `<option value="${escapeHTML(cat.id)}">● ${escapeHTML(cat.label)}</option>`,
    )
    .join("");

  if (keepVal && data.scheduleCategories.some((c) => c.id === keepVal)) {
    sel.value = keepVal;
  } else if (data.scheduleCategories[0]) {
    sel.value = data.scheduleCategories[0].id;
  }
  updateEventSelectColorPreview();
}

function updateEventSelectColorPreview() {
  const user = validateUserSession();
  const sel = document.getElementById("evCategory");
  if (!user || !sel) return;

  const data = ensureScheduleCategories(user.email);
  const color = getScheduleCategoryColor(data.scheduleCategories, sel.value);
  sel.style.borderLeft = `6px solid ${color}`;
}

function setCalViewMode(mode, btnEl) {
  calViewMode = mode;
  document
    .querySelectorAll(".view-sw-btn")
    .forEach((b) => b.classList.remove("active"));
  if (btnEl) btnEl.classList.add("active");
  renderCalendar();
}

function changeCalPeriod(offset) {
  if (calViewMode === "week") {
    calViewDate.setDate(calViewDate.getDate() + offset * 7);
  } else {
    calViewDate.setDate(1);
    calViewDate.setMonth(calViewDate.getMonth() + offset);
  }
  renderCalendar();
}

function goCalToday() {
  calViewDate = new Date();
  renderCalendar();
}

function toISODate(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function getMondayOfWeek(dateObj) {
  const d = new Date(dateObj);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d;
}

function openEventModal(isoDate = todayISO(), eventId = null) {
  const user = validateUserSession();
  if (!user) return;
  const data = ensureScheduleCategories(user.email);
  const modal = document.getElementById("gcalModal");
  const delBtn = document.getElementById("btnDeleteEvent");
  const doneBtn = document.getElementById("btnToggleDoneEvent");

  editingEventId = eventId;

  if (eventId !== null) {
    const ev = data.schedules.find((s) => s.id === eventId);
    if (!ev) return;
    document.getElementById("modalTitle").textContent =
      "✏️ Chi tiết & Sửa sự kiện";
    document.getElementById("evTitle").value = ev.title;
    document.getElementById("evDate").value = ev.date;
    document.getElementById("evStart").value = ev.startTime;
    document.getElementById("evEnd").value = ev.endTime || "";
    syncEventCategorySelect(ev.category);
    document.getElementById("evLocation").value = ev.location || "";
    document.getElementById("evNote").value = ev.note || "";

    delBtn.style.display = "inline-block";
    doneBtn.style.display = "inline-block";
    doneBtn.textContent = ev.done ? "↩ Chưa xong" : "✓ Hoàn thành";
  } else {
    document.getElementById("modalTitle").textContent = "➕ Tạo sự kiện mới";
    document.getElementById("eventForm").reset();
    syncEventCategorySelect(data.scheduleCategories[0]?.id);
    document.getElementById("evDate").value = isoDate;
    document.getElementById("evStart").value = "08:00";
    document.getElementById("evEnd").value = "09:30";
    delBtn.style.display = "none";
    doneBtn.style.display = "none";
  }

  modal.classList.add("show");
}

function closeEventModal() {
  document.getElementById("gcalModal").classList.remove("show");
  editingEventId = null;
}

function handleSaveEvent(e) {
  e.preventDefault();
  const user = validateUserSession();
  if (!user) return;
  const data = ensureScheduleCategories(user.email);

  const payload = {
    title: document.getElementById("evTitle").value.trim(),
    date: document.getElementById("evDate").value,
    startTime: document.getElementById("evStart").value,
    endTime: document.getElementById("evEnd").value,
    category: document.getElementById("evCategory").value,
    location: document.getElementById("evLocation").value.trim(),
    note: document.getElementById("evNote").value.trim(),
  };

  if (!payload.title || !payload.date || !payload.startTime) {
    showToast("Vui lòng nhập đầy đủ tiêu đề, ngày và giờ bắt đầu!", "warning");
    return;
  }

  const isEditing = editingEventId !== null;
  if (isEditing) {
    const idx = data.schedules.findIndex((s) => s.id === editingEventId);
    if (idx !== -1)
      data.schedules[idx] = { ...data.schedules[idx], ...payload };
  } else {
    data.schedules.push({ id: Date.now(), ...payload, done: false });
  }

  saveUserData(user.email, data);
  closeEventModal();
  renderCalendar();
  if (typeof refreshDashboardSummary === "function") refreshDashboardSummary();
  showToast(
    isEditing
      ? `Đã cập nhật sự kiện "${payload.title}"!`
      : `Đã thêm sự kiện "${payload.title}" vào lịch trình!`,
    "success",
  );
}

function toggleDoneCurrentEvent() {
  if (editingEventId === null) return;
  const user = validateUserSession();
  if (!user) return;
  const data = ensureScheduleCategories(user.email);
  const ev = data.schedules.find((s) => s.id === editingEventId);
  if (!ev) return;

  ev.done = !ev.done;
  saveUserData(user.email, data);
  closeEventModal();
  renderCalendar();
  if (typeof refreshDashboardSummary === "function") refreshDashboardSummary();
  showToast(
    ev.done
      ? `Đã đánh dấu hoàn thành "${ev.title}"!`
      : `Đã chuyển "${ev.title}" về trạng thái chưa xong.`,
    ev.done ? "success" : "info",
  );
}

function deleteCurrentEvent() {
  if (editingEventId === null) return;
  const targetId = editingEventId;
  showConfirm(
    "Bạn có chắc muốn xóa sự kiện này khỏi lịch trình?",
    () => {
      const user = validateUserSession();
      if (!user) return;
      const data = ensureScheduleCategories(user.email);
      data.schedules = data.schedules.filter((s) => s.id !== targetId);
      saveUserData(user.email, data);
      closeEventModal();
      renderCalendar();
      if (typeof refreshDashboardSummary === "function")
        refreshDashboardSummary();
      showToast("Đã xóa sự kiện khỏi lịch trình.", "info");
    },
    "Xóa sự kiện",
  );
}

function renderCalendar() {
  const user = validateUserSession();
  if (!user) return;
  const data = ensureScheduleCategories(user.email);
  const categories = data.scheduleCategories;
  const kw = (document.getElementById("gcalSearchInput")?.value || "")
    .trim()
    .toLowerCase();

  const filteredEvents = data.schedules.filter((ev) => {
    const cat = ev.category || (categories[0] ? categories[0].id : "study");
    const matchCat = activeFilters[cat] !== false;
    const matchKw =
      !kw ||
      ev.title.toLowerCase().includes(kw) ||
      (ev.location || "").toLowerCase().includes(kw);
    return matchCat && matchKw;
  });

  const boardBody = document.getElementById("gcalBoardBody");
  const today = todayISO();

  if (calViewMode === "month") {
    renderMonthView(boardBody, filteredEvents, today, categories);
  } else if (calViewMode === "week") {
    renderWeekView(boardBody, filteredEvents, today, categories);
  } else {
    renderListView(boardBody, filteredEvents, categories);
  }

  const upcoming = filteredEvents
    .filter((ev) => ev.date >= today && !ev.done)
    .sort((a, b) =>
      `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`),
    )
    .slice(0, 4);

  const upBox = document.getElementById("upcomingEventsBox");
  if (upBox) {
    upBox.innerHTML =
      upcoming.length === 0
        ? `<p style="font-size:0.82rem; color:var(--muted);">Không có sự kiện sắp tới.</p>`
        : upcoming
            .map((ev) => {
              const bg = getScheduleCategoryColor(categories, ev.category);
              return `
                    <div class="upcoming-item" style="border-left-color:${bg};" onclick="openEventModal('${escapeAttrJS(ev.date)}', ${ev.id})">
                        <strong>${escapeHTML(ev.title)}</strong>
                        <span>${formatDateVN(ev.date)} • ${escapeHTML(ev.startTime)}</span>
                    </div>
                `;
            })
            .join("");
  }
}

function renderMonthView(container, events, today, categories) {
  const year = calViewDate.getFullYear();
  const month = calViewDate.getMonth();
  document.getElementById("gcalMonthTitle").textContent =
    `Tháng ${month + 1}, ${year}`;

  const firstDay = new Date(year, month, 1);
  let startOffset = firstDay.getDay() - 1;
  if (startOffset < 0) startOffset = 6;

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const prevDays = new Date(year, month, 0).getDate();
  const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;

  let cells = "";
  for (let i = 0; i < totalCells; i++) {
    let cYear = year,
      cMonth = month,
      dayNum,
      isOther = false;
    if (i < startOffset) {
      dayNum = prevDays - startOffset + i + 1;
      cMonth = month - 1;
      if (cMonth < 0) {
        cMonth = 11;
        cYear--;
      }
      isOther = true;
    } else if (i >= startOffset + daysInMonth) {
      dayNum = i - (startOffset + daysInMonth) + 1;
      cMonth = month + 1;
      if (cMonth > 11) {
        cMonth = 0;
        cYear++;
      }
      isOther = true;
    } else {
      dayNum = i - startOffset + 1;
    }

    const iso = `${cYear}-${String(cMonth + 1).padStart(2, "0")}-${String(dayNum).padStart(2, "0")}`;
    const dayEvents = events
      .filter((ev) => ev.date === iso)
      .sort((a, b) => a.startTime.localeCompare(b.startTime));

    const chips = dayEvents
      .map((ev) => {
        const bg = getScheduleCategoryColor(categories, ev.category);
        const fg = getContrastTextColor(bg);
        return `<div class="gcal-event-chip ${ev.done ? "done" : ""}" style="background:${bg}; color:${fg};" onclick="event.stopPropagation(); openEventModal('${iso}', ${ev.id})">${escapeHTML(ev.startTime)} ${escapeHTML(ev.title)}</div>`;
      })
      .join("");

    cells += `
            <div class="gcal-cell ${isOther ? "other-month" : ""} ${iso === today ? "today" : ""}" onclick="openEventModal('${iso}')">
                <div class="gcal-day-header"><span class="gcal-day-num">${dayNum}</span></div>
                ${chips}
            </div>
        `;
  }

  container.innerHTML = `
        <div class="gcal-weekdays">
            <div>T2</div><div>T3</div><div>T4</div><div>T5</div><div>T6</div><div>T7</div><div>CN</div>
        </div>
        <div class="gcal-grid">${cells}</div>
    `;
}

function renderWeekView(container, events, today, categories) {
  const monday = getMondayOfWeek(calViewDate);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);

  document.getElementById("gcalMonthTitle").textContent =
    `Tuần ${formatDateVN(toISODate(monday))} – ${formatDateVN(toISODate(sunday))}`;

  const dayNames = [
    "Thứ 2",
    "Thứ 3",
    "Thứ 4",
    "Thứ 5",
    "Thứ 6",
    "Thứ 7",
    "Chủ Nhật",
  ];
  let cols = "";

  for (let i = 0; i < 7; i++) {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    const iso = toISODate(d);
    const dayEvents = events
      .filter((ev) => ev.date === iso)
      .sort((a, b) => a.startTime.localeCompare(b.startTime));

    const cards = dayEvents
      .map((ev) => {
        const bg = getScheduleCategoryColor(categories, ev.category);
        const fg = getContrastTextColor(bg);
        return `
                <div class="week-event-card ${ev.done ? "done" : ""}" style="background:${bg}; color:${fg};" onclick="event.stopPropagation(); openEventModal('${iso}', ${ev.id})">
                    <strong>${escapeHTML(ev.title)}</strong>
                    <span>🕒 ${escapeHTML(ev.startTime)}${ev.endTime ? " - " + escapeHTML(ev.endTime) : ""}</span>
                    ${ev.location ? `<span style="display:block;">📍 ${escapeHTML(ev.location)}</span>` : ""}
                </div>
            `;
      })
      .join("");

    cols += `
            <div class="week-col ${iso === today ? "today" : ""}" onclick="openEventModal('${iso}')">
                <div class="week-col-head">
                    <small>${dayNames[i]}</small>
                    <strong>${d.getDate()}</strong>
                </div>
                <div class="week-col-body">
                    ${cards || `<small style="color:var(--muted); text-align:center; margin-top:12px; opacity:0.6;">+ Thêm</small>`}
                </div>
            </div>
        `;
  }

  container.innerHTML = `<div class="gcal-week-grid">${cols}</div>`;
}

function renderListView(container, events, categories) {
  const year = calViewDate.getFullYear();
  const month = calViewDate.getMonth();
  const monthPrefix = `${year}-${String(month + 1).padStart(2, "0")}`;
  document.getElementById("gcalMonthTitle").textContent =
    `Danh sách Tháng ${month + 1}, ${year}`;

  const monthEvents = events
    .filter((ev) => ev.date.startsWith(monthPrefix))
    .sort((a, b) =>
      `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`),
    );

  if (monthEvents.length === 0) {
    container.innerHTML = `<div class="gcal-list-view"><p style="color:var(--muted); text-align:center; padding:32px;">Không có sự kiện nào trong Tháng ${month + 1}/${year}.</p></div>`;
    return;
  }

  const grouped = {};
  monthEvents.forEach((ev) => {
    if (!grouped[ev.date]) grouped[ev.date] = [];
    grouped[ev.date].push(ev);
  });

  const groupsHTML = Object.keys(grouped)
    .map((dateKey) => {
      const rows = grouped[dateKey]
        .map((ev) => {
          const bg = getScheduleCategoryColor(categories, ev.category);
          return `
                <div class="list-ev-row" onclick="openEventModal('${escapeAttrJS(ev.date)}', ${ev.id})">
                    <div class="list-ev-left">
                        <div class="list-ev-bar" style="background:${bg};"></div>
                        <div>
                            <strong style="${ev.done ? "text-decoration:line-through; opacity:0.6;" : ""}">${escapeHTML(ev.title)}</strong>
                            <div style="font-size:0.82rem; color:var(--muted);">
                                🕒 ${escapeHTML(ev.startTime)}${ev.endTime ? " – " + escapeHTML(ev.endTime) : ""} ${ev.location ? " • 📍 " + escapeHTML(ev.location) : ""}
                            </div>
                        </div>
                    </div>
                    <span style="font-size:0.78rem; font-weight:700; color:${ev.done ? "var(--success)" : "var(--muted)"};">
                        ${ev.done ? "✓ Đã xong" : "Chưa xong"}
                    </span>
                </div>
            `;
        })
        .join("");

      return `
            <div class="list-day-group">
                <div class="list-day-title">📅 Ngày ${formatDateVN(dateKey)}</div>
                ${rows}
            </div>
        `;
    })
    .join("");

  container.innerHTML = `<div class="gcal-list-view">${groupsHTML}</div>`;
}
