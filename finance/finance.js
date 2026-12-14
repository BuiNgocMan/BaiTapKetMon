const DEFAULT_EXPENSE_CATS = [
  { id: "e1", icon: "🍽️", name: "Ăn uống hằng ngày", color: "#22c55e" },
  { id: "e2", icon: "🧴", name: "Chi tiêu hàng ngày", color: "#14b8a6" },
  { id: "e3", icon: "👕", name: "Quần áo", color: "#6366f1" },
  { id: "e4", icon: "💧", name: "Nước uống", color: "#0ea5e9" },
  { id: "e5", icon: "💄", name: "Mỹ phẩm", color: "#f43f5e" },
  { id: "e6", icon: "🥂", name: "Đi chơi / Giao lưu", color: "#ec4899" },
  { id: "e7", icon: "💊", name: "Sức khoẻ", color: "#10b981" },
  { id: "e8", icon: "📚", name: "Học tập", color: "#3b82f6" },
  { id: "e9", icon: "🛵", name: "Đi lại", color: "#06b6d4" },
  { id: "e10", icon: "📱", name: "Dịch vụ", color: "#64748b" },
  { id: "e11", icon: "🏠", name: "Tiền Trọ", color: "#f97316" },
  { id: "e12", icon: "🍷", name: "Đồ uống", color: "#a855f7" },
  { id: "e13", icon: "🍔", name: "Ăn sáng, ăn vặt", color: "#eab308" },
  { id: "e14", icon: "❤️", name: "Gia đình", color: "#ef4444" },
];

const DEFAULT_INCOME_CATS = [
  { id: "i1", icon: "💼", name: "Tiền lương", color: "#22c55e" },
  { id: "i2", icon: "🎁", name: "Tiền thưởng", color: "#ec4899" },
  { id: "i3", icon: "💰", name: "Thu nhập phụ", color: "#0ea5e9" },
  { id: "i4", icon: "📈", name: "Đầu tư", color: "#8b5cf6" },
  { id: "i5", icon: "🛵", name: "Grab", color: "#10b981" },
  { id: "i6", icon: "🪙", name: "Bo grab", color: "#f59e0b" },
];

const FALLBACK_COLORS = [
  "#f97316",
  "#22c55e",
  "#0ea5e9",
  "#eab308",
  "#ec4899",
  "#8b5cf6",
  "#14b8a6",
  "#ef4444",
  "#6366f1",
  "#84cc16",
];

const SUGGESTED_ICONS = [
  "🧋",
  "🍜",
  "☕",
  "🍕",
  "🛒",
  "🛍️",
  "🎬",
  "🎮",
  "✈️",
  "⛽",
  "🏠",
  "⚡",
  "📱",
  "💻",
  "📚",
  "💊",
  "🏋️",
  "🐾",
  "🎁",
  "💼",
  "💰",
  "📈",
  "❤️",
  "✨",
];

let finInputType = "expense";
let finSelectedCatId = "e1";
let finEditingTxId = null;
let finCalDate = new Date();
let finRepScope = "month";
let finRepType = "expense";
let finRepDate = new Date();

function parseVNDInput(val) {
  const digits = String(val || "").replace(/\D/g, "");
  return digits ? Number(digits) : 0;
}

function formatAmountString(val) {
  const digits = String(val || "")
    .replace(/\D/g, "")
    .replace(/^0+(?=\d)/, "");
  if (!digits) return "";
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

function handleAmountInputFormat(e) {
  const input = e.target;
  const raw = input.value;
  const selStart = input.selectionStart || 0;
  const digitsBeforeCursor = raw.slice(0, selStart).replace(/\D/g, "").length;
  const formatted = formatAmountString(raw);
  input.value = formatted;

  let newPos = 0;
  let counted = 0;
  for (let i = 0; i < formatted.length; i++) {
    if (counted >= digitsBeforeCursor) break;
    if (/\d/.test(formatted[i])) counted++;
    newPos = i + 1;
  }
  if (typeof input.setSelectionRange === "function") {
    input.setSelectionRange(newPos, newPos);
  }
}

function formatVND(num) {
  const n = Math.round(Number(num || 0));
  const sign = n < 0 ? "-" : "";
  const absStr = String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return sign + absStr + "đ";
}

function ensureFinanceData(email) {
  const data = getUserData(email);
  let changed = false;

  if (!data.finCategories || !data.finCategories.expense) {
    data.finCategories = {
      expense: DEFAULT_EXPENSE_CATS.map((c) => ({ ...c })),
      income: DEFAULT_INCOME_CATS.map((c) => ({ ...c })),
    };
    changed = true;
  } else {
    ["expense", "income"].forEach((type) => {
      const defaults =
        type === "expense" ? DEFAULT_EXPENSE_CATS : DEFAULT_INCOME_CATS;
      data.finCategories[type].forEach((c, idx) => {
        if (!c.color) {
          const found = defaults.find((d) => d.id === c.id);
          c.color = found
            ? found.color
            : FALLBACK_COLORS[idx % FALLBACK_COLORS.length];
          changed = true;
        }
      });
    });
  }

  if (!Array.isArray(data.finances)) {
    data.finances = [];
    changed = true;
  } else {
    data.finances.forEach((t) => {
      if (!t.catColor) {
        const cats = data.finCategories[t.type] || [];
        const found = cats.find(
          (c) => c.id === t.catId || c.name === t.catName,
        );
        t.catColor = found ? found.color : "#64748b";
        changed = true;
      }
    });
  }

  if (changed) saveUserData(email, data);
  return data;
}

function initFinanceModule() {
  const user = validateUserSession();
  if (!user) return;
  ensureFinanceData(user.email);

  document.getElementById("finDate").value = todayISO();
  document
    .getElementById("finForm")
    .addEventListener("submit", handleAddFinance);
  document
    .getElementById("addCatForm")
    .addEventListener("submit", handleAddCategory);

  const amountInput = document.getElementById("finAmount");
  if (amountInput)
    amountInput.addEventListener("input", handleAmountInputFormat);

  const iconInput = document.getElementById("newCatIcon");
  if (iconInput) iconInput.addEventListener("input", renderIconPicker);
  renderIconPicker();

  renderFinanceCategories();
  renderFinanceCalendar();
  renderFinanceReport();
}

function switchFinSubTab(tab, btnEl) {
  document
    .querySelectorAll(".fin-panel")
    .forEach((p) => p.classList.remove("active"));
  document
    .querySelectorAll(".fin-sub-btn")
    .forEach((b) => b.classList.remove("active"));
  const panel = document.getElementById(`fin-panel-${tab}`);
  if (panel) panel.classList.add("active");

  if (btnEl) {
    btnEl.classList.add("active");
  } else {
    const idxMap = { input: 0, calendar: 1, report: 2 };
    const btns = document.querySelectorAll(".fin-sub-btn");
    if (btns[idxMap[tab]]) btns[idxMap[tab]].classList.add("active");
  }

  if (tab === "calendar") renderFinanceCalendar();
  if (tab === "report") renderFinanceReport();
}

function setFinInputType(type, btnEl) {
  finInputType = type;
  document
    .querySelectorAll("#finTypeToggle .seg-btn")
    .forEach((b) => b.classList.remove("active"));
  if (btnEl) {
    btnEl.classList.add("active");
  } else {
    const btns = document.querySelectorAll("#finTypeToggle .seg-btn");
    if (btns[type === "expense" ? 0 : 1])
      btns[type === "expense" ? 0 : 1].classList.add("active");
  }

  document.getElementById("finAmountLabel").textContent =
    type === "expense" ? "Tiền chi" : "Tiền thu";
  if (!finEditingTxId) {
    document.getElementById("finSubmitBtn").textContent =
      type === "expense" ? "Nhập khoản chi" : "Nhập khoản thu";
  }

  const user = validateUserSession();
  if (!user) return;
  const data = ensureFinanceData(user.email);
  const list = data.finCategories[type];
  if (!list.some((c) => c.id === finSelectedCatId)) {
    finSelectedCatId = list.length ? list[0].id : "";
  }
  renderFinanceCategories();
}

function stepFinDate(days) {
  const input = document.getElementById("finDate");
  const base = input.value || todayISO();
  const parts = base.split("-").map(Number);
  const d = new Date(parts[0], parts[1] - 1, parts[2] + days);
  input.value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function addQuickFinAmount(delta) {
  const input = document.getElementById("finAmount");
  if (!input) return;
  if (delta === 0) {
    input.value = "";
    input.focus();
    return;
  }
  const current = parseVNDInput(input.value);
  input.value = formatAmountString(current + delta);
}

function renderFinanceCategories() {
  const user = validateUserSession();
  if (!user) return;
  const data = ensureFinanceData(user.email);
  const list = data.finCategories[finInputType];

  if (!list.some((c) => c.id === finSelectedCatId) && list.length > 0) {
    finSelectedCatId = list[0].id;
  }

  const grid = document.getElementById("finCatGrid");
  grid.innerHTML =
    list
      .map((c) => {
        const isSel = c.id === finSelectedCatId;
        const color = c.color || "#0065ff";
        const activeStyle = isSel
          ? `border-color:${color}; background:${color}22; box-shadow:0 0 0 2px ${color}44;`
          : `border-top: 3px solid ${color};`;
        const safeName = escapeHTML(c.name);
        const safeIcon = escapeHTML(c.icon);
        const safeIdJs = escapeAttrJS(c.id);

        return `
            <div class="cat-item ${isSel ? "selected" : ""}" style="${activeStyle}" onclick="selectFinCat('${safeIdJs}')">
                <span class="cat-icon-badge" style="background:${color}22; border:1.5px solid ${color};">${safeIcon}</span>
                <div class="cat-name" title="${safeName}">${safeName}</div>
            </div>
        `;
      })
      .join("") +
    `
        <div class="cat-item" onclick="openCatModal()">
            <span class="cat-icon-badge" style="background:var(--surface); border:1.5px dashed var(--border);">⚙️</span>
            <div class="cat-name">Chỉnh sửa ›</div>
        </div>
    `;
}

function selectFinCat(id) {
  finSelectedCatId = id;
  renderFinanceCategories();
}

function editFinanceTx(id) {
  const user = validateUserSession();
  if (!user) return;
  const data = ensureFinanceData(user.email);
  const tx = data.finances.find((t) => t.id === id);
  if (!tx) return;

  finEditingTxId = id;
  finSelectedCatId = tx.catId;
  setFinInputType(tx.type);

  document.getElementById("finDate").value = tx.date;
  document.getElementById("finNote").value = tx.note || "";
  document.getElementById("finAmount").value = formatAmountString(tx.amount);
  document.getElementById("finSubmitBtn").textContent =
    "Lưu thay đổi giao dịch";
  document.getElementById("finEditBanner").classList.add("show");

  switchFinSubTab("input");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function cancelEditFinance() {
  finEditingTxId = null;
  document.getElementById("finEditBanner").classList.remove("show");
  document.getElementById("finNote").value = "";
  document.getElementById("finAmount").value = "";
  document.getElementById("finDate").value = todayISO();
  document.getElementById("finSubmitBtn").textContent =
    finInputType === "expense" ? "Nhập khoản chi" : "Nhập khoản thu";
}

function handleAddFinance(e) {
  e.preventDefault();
  const user = validateUserSession();
  if (!user) return;
  const data = ensureFinanceData(user.email);

  const date = document.getElementById("finDate").value || todayISO();
  const note = document.getElementById("finNote").value.trim();
  const amount = parseVNDInput(document.getElementById("finAmount").value);

  if (!amount || amount <= 0) {
    showToast("Vui lòng nhập số tiền lớn hơn 0!", "warning");
    return;
  }

  const catObj = data.finCategories[finInputType].find(
    (c) => c.id === finSelectedCatId,
  ) || { id: "other", icon: "💵", name: "Khác", color: "#64748b" };

  const record = {
    type: finInputType,
    date,
    note,
    amount,
    catId: catObj.id,
    catName: catObj.name,
    catIcon: catObj.icon,
    catColor: catObj.color || "#64748b",
  };

  const wasEditing = finEditingTxId !== null;
  if (wasEditing) {
    const idx = data.finances.findIndex((t) => t.id === finEditingTxId);
    if (idx !== -1) data.finances[idx] = { ...data.finances[idx], ...record };
    cancelEditFinance();
  } else {
    data.finances.push({ id: Date.now(), ...record });
    document.getElementById("finNote").value = "";
    document.getElementById("finAmount").value = "";
  }

  saveUserData(user.email, data);
  showToast(
    wasEditing
      ? `Đã cập nhật giao dịch: ${formatVND(amount)} (${catObj.name})`
      : `Đã lưu khoản ${finInputType === "expense" ? "chi" : "thu"}: ${formatVND(amount)} (${catObj.name})`,
    "success",
  );
  renderFinanceCalendar();
  renderFinanceReport();
  if (typeof refreshDashboardSummary === "function") refreshDashboardSummary();
}

function openCatModal() {
  document.getElementById("catModalTitle").textContent =
    finInputType === "expense"
      ? "⚙️ Quản lý danh mục Tiền chi"
      : "⚙️ Quản lý danh mục Tiền thu";
  renderIconPicker();
  renderCatManagerList();
  document.getElementById("finCatModal").classList.add("show");
}

function closeCatModal() {
  document.getElementById("finCatModal").classList.remove("show");
}

function renderCatManagerList() {
  const user = validateUserSession();
  if (!user) return;
  const data = ensureFinanceData(user.email);
  const list = data.finCategories[finInputType];

  document.getElementById("catMgrList").innerHTML = list
    .map((c) => {
      const safeIdJs = escapeAttrJS(c.id);
      return `
            <div class="cat-mgr-row">
                <span style="display:flex; align-items:center; gap:8px;">
                    <input type="color" value="${c.color || "#0065ff"}" title="Đổi màu danh mục" class="cat-color-picker-sm"
                        onchange="updateCategoryColor('${safeIdJs}', this.value)">
                    <span>${escapeHTML(c.icon)} <strong>${escapeHTML(c.name)}</strong></span>
                </span>
                <button type="button" class="btn-tx-del" onclick="deleteCategory('${safeIdJs}')">Xóa</button>
            </div>
        `;
    })
    .join("");
}

function updateCategoryColor(id, newColor) {
  const user = validateUserSession();
  if (!user) return;
  const data = ensureFinanceData(user.email);
  const target = data.finCategories[finInputType].find((c) => c.id === id);
  if (target) {
    target.color = newColor;
    data.finances.forEach((t) => {
      if (t.catId === id || t.catName === target.name) t.catColor = newColor;
    });
    saveUserData(user.email, data);
    renderFinanceCategories();
    renderFinanceCalendar();
    renderFinanceReport();
    showToast(`Đã đổi màu danh mục "${target.name}"!`, "success");
  }
}

function handleAddCategory(e) {
  e.preventDefault();
  const icon = document.getElementById("newCatIcon").value.trim() || "🏷️";
  const name = document.getElementById("newCatName").value.trim();
  const color = document.getElementById("newCatColor").value || "#ec4899";
  if (!name) return;

  const user = validateUserSession();
  if (!user) return;
  const data = ensureFinanceData(user.email);
  data.finCategories[finInputType].push({
    id: "c_" + Date.now(),
    icon,
    name,
    color,
  });
  saveUserData(user.email, data);

  document.getElementById("newCatName").value = "";
  renderCatManagerList();
  renderFinanceCategories();
  showToast(`Đã thêm danh mục "${name}"!`, "success");
}

function deleteCategory(id) {
  const user = validateUserSession();
  if (!user) return;
  const data = ensureFinanceData(user.email);
  if (data.finCategories[finInputType].length <= 1) {
    showToast("Cần giữ lại ít nhất 1 danh mục!", "warning");
    return;
  }

  const target = data.finCategories[finInputType].find((c) => c.id === id);
  showConfirm(
    `Bạn có chắc muốn xóa danh mục "${target ? target.name : ""}"? Các giao dịch cũ vẫn được giữ nguyên trong lịch sử.`,
    () => {
      const latest = ensureFinanceData(user.email);
      latest.finCategories[finInputType] = latest.finCategories[
        finInputType
      ].filter((c) => c.id !== id);
      saveUserData(user.email, latest);
      renderCatManagerList();
      renderFinanceCategories();
      showToast("Đã xóa danh mục.", "info");
    },
    "Xóa danh mục thu chi",
  );
}

function renderIconPicker() {
  const grid = document.getElementById("iconPickerGrid");
  const input = document.getElementById("newCatIcon");
  if (!grid || !input) return;

  const currentVal = input.value.trim();
  grid.innerHTML = SUGGESTED_ICONS.map(
    (ic) => `
        <button type="button" class="icon-opt-btn ${ic === currentVal ? "active" : ""}" onclick="pickSuggestedIcon('${ic}')">${ic}</button>
    `,
  ).join("");
}

function pickSuggestedIcon(icon) {
  const input = document.getElementById("newCatIcon");
  if (input) input.value = icon;
  renderIconPicker();
}

function stepFinCalMonth(offset) {
  finCalDate.setDate(1);
  finCalDate.setMonth(finCalDate.getMonth() + offset);
  renderFinanceCalendar();
}

function renderFinanceCalendar() {
  const user = validateUserSession();
  if (!user) return;
  const data = ensureFinanceData(user.email);

  const year = finCalDate.getFullYear();
  const month = finCalDate.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const monthPrefix = `${year}-${String(month + 1).padStart(2, "0")}`;

  document.getElementById("finCalPeriodTitle").textContent =
    `${String(month + 1).padStart(2, "0")}/${year} (01/${String(month + 1).padStart(2, "0")} – ${daysInMonth}/${String(month + 1).padStart(2, "0")})`;

  const monthTxs = data.finances.filter((t) =>
    String(t.date || "").startsWith(monthPrefix),
  );
  const totalInc = monthTxs
    .filter((t) => t.type === "income")
    .reduce((s, t) => s + Number(t.amount || 0), 0);
  const totalExp = monthTxs
    .filter((t) => t.type === "expense")
    .reduce((s, t) => s + Number(t.amount || 0), 0);
  const net = totalInc - totalExp;

  const firstDay = new Date(year, month, 1);
  let startOffset = firstDay.getDay() - 1;
  if (startOffset < 0) startOffset = 6;
  const prevDays = new Date(year, month, 0).getDate();
  const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;
  const today = todayISO();

  let cells = "";
  for (let i = 0; i < totalCells; i++) {
    let cY = year,
      cM = month,
      dayNum,
      isOther = false;
    if (i < startOffset) {
      dayNum = prevDays - startOffset + i + 1;
      cM--;
      if (cM < 0) {
        cM = 11;
        cY--;
      }
      isOther = true;
    } else if (i >= startOffset + daysInMonth) {
      dayNum = i - (startOffset + daysInMonth) + 1;
      cM++;
      if (cM > 11) {
        cM = 0;
        cY++;
      }
      isOther = true;
    } else {
      dayNum = i - startOffset + 1;
    }

    const iso = `${cY}-${String(cM + 1).padStart(2, "0")}-${String(dayNum).padStart(2, "0")}`;
    const dayInc = data.finances
      .filter((t) => t.date === iso && t.type === "income")
      .reduce((s, t) => s + Number(t.amount || 0), 0);
    const dayExp = data.finances
      .filter((t) => t.date === iso && t.type === "expense")
      .reduce((s, t) => s + Number(t.amount || 0), 0);

    cells += `
            <div class="fin-cal-cell ${isOther ? "other" : ""} ${iso === today ? "today" : ""}">
                <div class="fin-cal-num">${dayNum}</div>
                <div>
                    ${dayInc > 0 ? `<div class="fin-cal-inc">${formatAmountString(dayInc)}</div>` : ""}
                    ${dayExp > 0 ? `<div class="fin-cal-exp">${formatAmountString(dayExp)}</div>` : ""}
                </div>
            </div>
        `;
  }
  document.getElementById("finCalGrid").innerHTML = cells;

  document.getElementById("finCalSummary").innerHTML = `
        <div class="fin-sum-box"><small>Thu nhập</small><strong class="text-inc">${formatVND(totalInc)}</strong></div>
        <div class="fin-sum-box"><small>Chi tiêu</small><strong class="text-exp">${formatVND(totalExp)}</strong></div>
        <div class="fin-sum-box"><small>Tổng</small><strong class="${net >= 0 ? "text-inc" : "text-exp"}">${net >= 0 ? "+" : ""}${formatVND(net)}</strong></div>
    `;

  const txBox = document.getElementById("finCalTxList");
  if (monthTxs.length === 0) {
    txBox.innerHTML = `<p style="text-align:center; color:var(--muted); padding:20px;">Chưa có giao dịch nào trong tháng này.</p>`;
    return;
  }

  const grouped = {};
  monthTxs
    .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id)
    .forEach((t) => {
      if (!grouped[t.date]) grouped[t.date] = [];
      grouped[t.date].push(t);
    });

  txBox.innerHTML = Object.keys(grouped)
    .map((dKey) => {
      const dayNet = grouped[dKey].reduce(
        (s, t) =>
          s +
          (t.type === "income"
            ? Number(t.amount || 0)
            : -Number(t.amount || 0)),
        0,
      );
      const rows = grouped[dKey]
        .map((t) => {
          const cColor = t.catColor || "#64748b";
          return `
                <div class="tx-row">
                    <div class="tx-left">
                        <span class="tx-icon-pill" style="background:${cColor}22; border:1.5px solid ${cColor};">${escapeHTML(t.catIcon)}</span>
                        <div>
                            <strong style="color:${cColor};">${escapeHTML(t.catName)}</strong>
                            ${t.note ? `<div style="font-size:0.78rem; color:var(--muted);">${escapeHTML(t.note)}</div>` : ""}
                        </div>
                    </div>
                    <div class="tx-right">
                        <strong class="${t.type === "income" ? "text-inc" : "text-exp"}">
                            ${t.type === "income" ? "+" : "-"}${formatVND(t.amount)}
                        </strong>
                        <button type="button" class="btn-tx-edit" onclick="editFinanceTx(${t.id})">Sửa</button>
                        <button type="button" class="btn-tx-del" onclick="deleteFinanceTx(${t.id})">Xóa</button>
                    </div>
                </div>
            `;
        })
        .join("");

      return `
            <div class="tx-day-group">
                <div class="tx-day-head">
                    <span>${formatDateVN(dKey)}</span>
                    <span>${dayNet >= 0 ? "+" : ""}${formatVND(dayNet)}</span>
                </div>
                ${rows}
            </div>
        `;
    })
    .join("");
}

function deleteFinanceTx(id) {
  showConfirm(
    "Bạn có chắc muốn xóa giao dịch này khỏi sổ thu chi?",
    () => {
      const user = validateUserSession();
      if (!user) return;
      const data = ensureFinanceData(user.email);
      data.finances = data.finances.filter((t) => t.id !== id);
      saveUserData(user.email, data);
      if (finEditingTxId === id) cancelEditFinance();
      renderFinanceCalendar();
      renderFinanceReport();
      if (typeof refreshDashboardSummary === "function")
        refreshDashboardSummary();
      showToast("Đã xóa giao dịch khỏi sổ thu chi.", "info");
    },
    "Xóa giao dịch",
  );
}

function setFinRepScope(scope, btnEl) {
  finRepScope = scope;
  document
    .querySelectorAll("#finRepScopeToggle .seg-btn")
    .forEach((b) => b.classList.remove("active"));
  if (btnEl) btnEl.classList.add("active");
  renderFinanceReport();
}

function setFinRepType(type, btnEl) {
  finRepType = type;
  document
    .querySelectorAll("#finRepTypeTabs .rep-tab-btn")
    .forEach((b) => b.classList.remove("active"));
  if (btnEl) btnEl.classList.add("active");
  renderFinanceReport();
}

function stepFinRepPeriod(offset) {
  finRepDate.setDate(1);
  if (finRepScope === "year") {
    finRepDate.setFullYear(finRepDate.getFullYear() + offset);
  } else {
    finRepDate.setMonth(finRepDate.getMonth() + offset);
  }
  renderFinanceReport();
}

function renderFinanceReport() {
  const user = validateUserSession();
  if (!user) return;
  const data = ensureFinanceData(user.email);

  const year = finRepDate.getFullYear();
  const month = finRepDate.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  let periodPrefix, titleText;
  if (finRepScope === "year") {
    periodPrefix = `${year}-`;
    titleText = `${year} (01/01 – 31/12)`;
  } else {
    periodPrefix = `${year}-${String(month + 1).padStart(2, "0")}`;
    titleText = `${String(month + 1).padStart(2, "0")}/${year} (01/${String(month + 1).padStart(2, "0")} – ${daysInMonth}/${String(month + 1).padStart(2, "0")})`;
  }
  document.getElementById("finRepPeriodTitle").textContent = titleText;

  const txs = data.finances.filter((t) =>
    String(t.date || "").startsWith(periodPrefix),
  );
  const totalInc = txs
    .filter((t) => t.type === "income")
    .reduce((s, t) => s + Number(t.amount || 0), 0);
  const totalExp = txs
    .filter((t) => t.type === "expense")
    .reduce((s, t) => s + Number(t.amount || 0), 0);
  const net = totalInc - totalExp;

  document.getElementById("finRepSummary").innerHTML = `
        <div class="fin-sum-box"><small>Chi tiêu</small><strong class="text-exp">-${formatVND(totalExp)}</strong></div>
        <div class="fin-sum-box"><small>Thu nhập</small><strong class="text-inc">+${formatVND(totalInc)}</strong></div>
        <div class="fin-sum-box"><small>Thu chi</small><strong class="${net >= 0 ? "text-inc" : "text-exp"}">${net >= 0 ? "+" : ""}${formatVND(net)}</strong></div>
    `;

  const targetTxs = txs.filter((t) => t.type === finRepType);
  const grandTotal = targetTxs.reduce((s, t) => s + Number(t.amount || 0), 0);

  const donutEl = document.getElementById("finDonutChart");
  const holeLabel = document.getElementById("finDonutLabel");
  const holeTotal = document.getElementById("finDonutTotal");
  const listBox = document.getElementById("finRepBreakdown");

  holeLabel.textContent =
    finRepType === "expense" ? "Tổng chi tiêu" : "Tổng thu nhập";
  holeTotal.textContent = formatVND(grandTotal);

  if (grandTotal === 0) {
    donutEl.style.background = "var(--border)";
    listBox.innerHTML = `<p style="text-align:center; color:var(--muted); padding:18px;">Chưa có dữ liệu ${finRepType === "expense" ? "chi tiêu" : "thu nhập"} trong kỳ này.</p>`;
    return;
  }

  const map = {};
  targetTxs.forEach((t, idx) => {
    const key = t.catName;
    if (!map[key]) {
      map[key] = {
        name: t.catName,
        icon: t.catIcon,
        color: t.catColor || FALLBACK_COLORS[idx % FALLBACK_COLORS.length],
        amount: 0,
      };
    }
    map[key].amount += Number(t.amount || 0);
  });

  const sorted = Object.values(map).sort((a, b) => b.amount - a.amount);

  let currentPct = 0;
  const gradientParts = sorted.map((item) => {
    const pct = (item.amount / grandTotal) * 100;
    const start = currentPct.toFixed(2);
    currentPct += pct;
    const end = currentPct.toFixed(2);
    return `${item.color} ${start}% ${end}%`;
  });
  donutEl.style.background = `conic-gradient(${gradientParts.join(", ")})`;

  listBox.innerHTML = sorted
    .map((item) => {
      const pct = ((item.amount / grandTotal) * 100).toFixed(1);
      return `
            <div class="rep-list-row">
                <div style="display:flex; align-items:center; gap:10px;">
                    <span class="rep-color-dot" style="background:${item.color};"></span>
                    <span>${escapeHTML(item.icon)} <strong>${escapeHTML(item.name)}</strong></span>
                </div>
                <div style="text-align:right;">
                    <strong>${formatVND(item.amount)}</strong>
                    <span style="font-size:0.8rem; color:var(--muted); margin-left:8px;">${pct}%</span>
                </div>
            </div>
        `;
    })
    .join("");
}
