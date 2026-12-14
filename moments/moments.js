const MOMENTS_KEY = "mylife_all_moments";
const USER_PROFILES_KEY = "mylife_user_profiles";
const LEGACY_BIOS_KEY = "mylife_user_bios";
const REACTION_EMOJIS = ["❤️", "😂", "😮", "🔥", "🥰"];
const AVATAR_COLORS = ["#0065ff", "#059669", "#ea580c", "#9333ea", "#ec4899", "#0891b2", "#e11d48"];

let currentMomentView = "feed";
let momentDisplayMode = "scroll";
let viewingProfileEmail = "";
let myProfileFilter = "all";
let pendingPhotoDataUrl = "";
let isEditingBio = false;

function getAllMoments() {
    return safeJsonParse(localStorage.getItem(MOMENTS_KEY), []);
}

function saveAllMoments(list) {
    return safeSetStorage(MOMENTS_KEY, list);
}

function getAllUserProfiles() {
    const profiles = safeJsonParse(localStorage.getItem(USER_PROFILES_KEY), {});
    const legacyBios = safeJsonParse(localStorage.getItem(LEGACY_BIOS_KEY), {});
    Object.keys(legacyBios).forEach(k => {
        if (!profiles[k]) profiles[k] = {};
        if (!profiles[k].bio && legacyBios[k]) profiles[k].bio = legacyBios[k];
    });
    return profiles;
}

function getUserProfileMeta(email) {
    const profiles = getAllUserProfiles();
    return profiles[String(email || "").toLowerCase()] || { avatar: "", cover: "", bio: "" };
}

function updateUserProfileMeta(email, patch) {
    const profiles = getAllUserProfiles();
    const key = String(email || "").toLowerCase();
    profiles[key] = { ...(profiles[key] || {}), ...patch };
    return safeSetStorage(USER_PROFILES_KEY, profiles);
}

function getAvatarColor(seedStr) {
    const s = String(seedStr || "U");
    let hash = 0;
    for (let i = 0; i < s.length; i++) hash = s.charCodeAt(i) + ((hash << 5) - hash);
    return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

function getInitials(name) {
    const parts = String(name || "U").trim().split(/\s+/);
    if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    return parts[0].slice(0, 2).toUpperCase();
}

function renderAvatarHTML(email, name, sizeClass = "u-avatar-sm") {
    const meta = getUserProfileMeta(email);
    const bg = getAvatarColor(email);
    if (meta.avatar) {
        return `<div class="u-avatar ${sizeClass}" style="background:${bg};"><img src="${meta.avatar}" alt="${escapeHTML(name)}" /></div>`;
    }
    return `<div class="u-avatar ${sizeClass}" style="background:${bg};">${escapeHTML(getInitials(name))}</div>`;
}

function initMomentsModule() {
    const section = document.getElementById("view-moments");
    if (!section) return;

    section.innerHTML = `
        <input type="file" id="hiddenAvatarUpload" accept="image/*" hidden onchange="handleAvatarFileChange(event)" />
        <input type="file" id="hiddenCoverUpload" accept="image/*" hidden onchange="handleCoverFileChange(event)" />
        <div id="fbMomentsRoot" class="fb-moments-shell"></div>
    `;

    renderMoments();
}

function triggerUploadAvatar() {
    const inp = document.getElementById("hiddenAvatarUpload");
    if (inp) {
        inp.value = "";
        inp.click();
    }
}

function triggerUploadCover() {
    const inp = document.getElementById("hiddenCoverUpload");
    if (inp) {
        inp.value = "";
        inp.click();
    }
}

function handleAvatarFileChange(e) {
    const file = e.target.files[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
        showToast("Vui lòng chọn tệp hình ảnh hợp lệ!", "warning");
        return;
    }
    const me = validateUserSession();
    if (!me) return;

    const reader = new FileReader();
    reader.onload = function (ev) {
        const img = new Image();
        img.onload = function () {
            const size = 256;
            const canvas = document.createElement("canvas");
            canvas.width = size;
            canvas.height = size;
            const minSide = Math.min(img.width, img.height);
            const sx = (img.width - minSide) / 2;
            const sy = (img.height - minSide) / 2;

            canvas.getContext("2d").drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
            const dataUrl = canvas.toDataURL("image/jpeg", 0.78);

            if (updateUserProfileMeta(me.email, { avatar: dataUrl })) {
                renderMoments(true);
                showToast("Đã cập nhật ảnh đại diện (Avatar) mới!", "success");
            }
        };
        img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
}

function handleCoverFileChange(e) {
    const file = e.target.files[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
        showToast("Vui lòng chọn tệp hình ảnh hợp lệ!", "warning");
        return;
    }
    const me = validateUserSession();
    if (!me) return;

    const reader = new FileReader();
    reader.onload = function (ev) {
        const img = new Image();
        img.onload = function () {
            const maxW = 960;
            let w = img.width;
            let h = img.height;
            if (w > maxW) {
                h = Math.round((h * maxW) / w);
                w = maxW;
            }
            const canvas = document.createElement("canvas");
            canvas.width = w;
            canvas.height = h;
            canvas.getContext("2d").drawImage(img, 0, 0, w, h);
            const dataUrl = canvas.toDataURL("image/jpeg", 0.72);

            if (updateUserProfileMeta(me.email, { cover: dataUrl })) {
                renderMoments(true);
                showToast("Đã cập nhật ảnh bìa Trang cá nhân!", "success");
            }
        };
        img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
}

function resetCoverPhoto() {
    const me = validateUserSession();
    if (!me) return;
    updateUserProfileMeta(me.email, { cover: "" });
    renderMoments(true);
    showToast("Đã khôi phục ảnh bìa mặc định.", "info");
}

function switchMomentView(viewName) {
    currentMomentView = viewName;
    isEditingBio = false;
    if (viewName === "my-profile") {
        const me = validateUserSession();
        viewingProfileEmail = me ? me.email.toLowerCase() : "";
    }
    renderMoments();
    window.scrollTo({ top: 0, behavior: "smooth" });
}

function setMomentDisplayMode(mode) {
    momentDisplayMode = mode;
    renderMoments(true);
}

function scrollToMomentPost(momentId) {
    const card = document.getElementById(`moment-post-${momentId}`);
    if (!card) return;
    card.scrollIntoView({ behavior: "smooth", block: "center" });
    card.classList.add("post-highlight");
    setTimeout(() => card.classList.remove("post-highlight"), 1400);
}

function jumpToMomentPost(momentId) {
    momentDisplayMode = "scroll";
    renderMoments();
    setTimeout(() => scrollToMomentPost(momentId), 60);
}

function openHotMoment(momentId) {
    currentMomentView = "feed";
    momentDisplayMode = "scroll";
    renderMoments();
    setTimeout(() => scrollToMomentPost(momentId), 60);
}

function openUserProfile(targetEmail) {
    const me = validateUserSession();
    if (!me) return;
    const cleanEmail = String(targetEmail || "").toLowerCase();
    isEditingBio = false;

    if (cleanEmail === me.email.toLowerCase()) {
        currentMomentView = "my-profile";
        viewingProfileEmail = cleanEmail;
    } else {
        currentMomentView = "user-profile";
        viewingProfileEmail = cleanEmail;
    }
    renderMoments();
    window.scrollTo({ top: 0, behavior: "smooth" });
}

function setMyProfileFilter(filter) {
    myProfileFilter = filter;
    renderMoments(true);
}

function toggleBioEditor(show) {
    isEditingBio = show;
    renderMoments(true);
}

function handleSaveBio(e) {
    e.preventDefault();
    const me = validateUserSession();
    if (!me) return;
    const input = document.getElementById("fbBioInput");
    if (!input) return;
    updateUserProfileMeta(me.email, { bio: input.value.trim() });
    isEditingBio = false;
    renderMoments(true);
    showToast("Đã cập nhật tiểu sử trang cá nhân!", "success");
}

function handleSelectMomentPhoto(e) {
    const file = e.target.files[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
        showToast("Vui lòng chọn tệp hình ảnh hợp lệ!", "warning");
        return;
    }

    const reader = new FileReader();
    reader.onload = function (ev) {
        const img = new Image();
        img.onload = function () {
            const canvas = document.createElement("canvas");
            const maxSize = 840;
            let w = img.width;
            let h = img.height;

            if (w > h && w > maxSize) {
                h = Math.round((h * maxSize) / w);
                w = maxSize;
            } else if (h >= w && h > maxSize) {
                w = Math.round((w * maxSize) / h);
                h = maxSize;
            }

            canvas.width = w;
            canvas.height = h;
            canvas.getContext("2d").drawImage(img, 0, 0, w, h);

            pendingPhotoDataUrl = canvas.toDataURL("image/jpeg", 0.74);
            const previewWrap = document.getElementById("fbPreviewWrap");
            const previewImg = document.getElementById("fbPreviewImg");
            if (previewImg && previewWrap) {
                previewImg.src = pendingPhotoDataUrl;
                previewWrap.classList.add("show");
            }
        };
        img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
}

function clearPendingMomentPhoto() {
    pendingPhotoDataUrl = "";
    const fileInput = document.getElementById("fbFileInput");
    const previewWrap = document.getElementById("fbPreviewWrap");
    const previewImg = document.getElementById("fbPreviewImg");
    if (fileInput) fileInput.value = "";
    if (previewImg) previewImg.src = "";
    if (previewWrap) previewWrap.classList.remove("show");
}

function handlePostMoment(e) {
    e.preventDefault();
    if (!pendingPhotoDataUrl) {
        showToast("Vui lòng chọn một tấm ảnh để đăng khoảnh khắc!", "warning");
        return;
    }

    const user = validateUserSession();
    if (!user) return;

    const captionEl = document.getElementById("fbCaptionInput");
    const privacyEl = document.getElementById("fbPrivacySelect");
    const caption = captionEl ? captionEl.value.trim() : "";
    const privacy = privacyEl ? privacyEl.value : "public";

    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")} • ${String(now.getDate()).padStart(2, "0")}/${String(now.getMonth() + 1).padStart(2, "0")}/${now.getFullYear()}`;

    const all = getAllMoments();
    all.unshift({
        id: Date.now(),
        url: pendingPhotoDataUrl,
        caption,
        privacy,
        ownerEmail: user.email,
        ownerName: user.name,
        createdAt: timeStr,
        reactions: {},
        comments: []
    });

    if (!saveAllMoments(all)) return;

    pendingPhotoDataUrl = "";
    renderMoments();
    if (typeof refreshDashboardSummary === "function") refreshDashboardSummary();
    showToast(
        privacy === "public"
            ? "Đã đăng khoảnh khắc lên Bảng tin công khai!"
            : "Đã lưu vào Trang cá nhân (Chỉ mình tôi)!",
        "success"
    );
}

function toggleMomentPrivacy(id) {
    const user = validateUserSession();
    if (!user) return;
    const all = getAllMoments();
    const target = all.find(m => m.id === id && m.ownerEmail.toLowerCase() === user.email.toLowerCase());
    if (!target) return;

    target.privacy = target.privacy === "public" ? "private" : "public";
    saveAllMoments(all);
    renderMoments(true);
    if (typeof refreshDashboardSummary === "function") refreshDashboardSummary();
    showToast(
        target.privacy === "public"
            ? "Đã chuyển sang 🌍 Công khai."
            : "Đã ẩn sang 🔒 Chỉ mình tôi.",
        "info"
    );
}

function deleteMoment(id) {
    showConfirm(
        "Bạn có chắc muốn xóa khoảnh khắc này? Thao tác không thể hoàn tác.",
        () => {
            const user = validateUserSession();
            if (!user) return;
            const all = getAllMoments().filter(
                m => !(m.id === id && m.ownerEmail.toLowerCase() === user.email.toLowerCase())
            );
            saveAllMoments(all);
            renderMoments(true);
            if (typeof refreshDashboardSummary === "function") refreshDashboardSummary();
            showToast("Đã xóa khoảnh khắc.", "info");
        },
        "Xóa khoảnh khắc"
    );
}

function reactToMoment(momentId, emoji) {
    const user = validateUserSession();
    if (!user) return;

    const all = getAllMoments();
    const target = all.find(m => m.id === momentId && m.privacy === "public");
    if (!target) return;

    if (!target.reactions || typeof target.reactions !== "object") target.reactions = {};
    const myKey = user.email.toLowerCase();
    const current = target.reactions[myKey];
    let added = false;

    if (current && current.emoji === emoji) {
        delete target.reactions[myKey];
    } else {
        target.reactions[myKey] = { emoji, name: user.name };
        added = true;
    }

    saveAllMoments(all);
    renderMoments(true);

    if (added) {
        const stage = document.getElementById(`locket-stage-${momentId}`);
        if (stage) {
            const burst = document.createElement("span");
            burst.className = "reaction-burst";
            burst.textContent = emoji;
            stage.appendChild(burst);
            setTimeout(() => burst.remove(), 750);
        }
    }
}

function handleAddComment(e, momentId) {
    e.preventDefault();
    const user = validateUserSession();
    if (!user) return;

    const input = document.getElementById(`cmt-input-${momentId}`);
    if (!input) return;
    const text = input.value.trim();
    if (!text) return;

    const all = getAllMoments();
    const target = all.find(m => m.id === momentId && m.privacy === "public");
    if (!target) return;

    if (!Array.isArray(target.comments)) target.comments = [];
    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")} • ${String(now.getDate()).padStart(2, "0")}/${String(now.getMonth() + 1).padStart(2, "0")}`;

    target.comments.push({
        id: Date.now(),
        email: user.email,
        name: user.name,
        text,
        createdAt: timeStr
    });

    saveAllMoments(all);
    renderMoments(true);
}

function deleteComment(momentId, commentId) {
    const user = validateUserSession();
    if (!user) return;

    const all = getAllMoments();
    const target = all.find(m => m.id === momentId);
    if (!target || !Array.isArray(target.comments)) return;

    const myEmail = user.email.toLowerCase();
    const isPostOwner = target.ownerEmail.toLowerCase() === myEmail;

    target.comments = target.comments.filter(c => {
        if (c.id !== commentId) return true;
        return !(isPostOwner || c.email.toLowerCase() === myEmail);
    });

    saveAllMoments(all);
    renderMoments(true);
    showToast("Đã xóa bình luận.", "info");
}

function getCommunityMembers() {
    const registered = (typeof getUsers === "function" ? getUsers() : [])
        .filter(u => u.role === "user" && u.status !== "locked");

    const map = new Map();
    registered.forEach(u => {
        map.set(u.email.toLowerCase(), { name: u.name, email: u.email, createdAt: u.createdAt || "" });
    });

    getAllMoments().forEach(m => {
        const key = String(m.ownerEmail || "").toLowerCase();
        if (key && !map.has(key)) {
            map.set(key, { name: m.ownerName || key, email: m.ownerEmail, createdAt: "" });
        }
    });

    return Array.from(map.values());
}

function getActivePostsList() {
    const me = validateUserSession();
    if (!me) return [];
    const all = getAllMoments();
    const myEmail = me.email.toLowerCase();

    if (currentMomentView === "feed") {
        return all.filter(m => m.privacy === "public");
    }
    if (currentMomentView === "my-profile") {
        const mine = all.filter(m => m.ownerEmail.toLowerCase() === myEmail);
        if (myProfileFilter === "public") return mine.filter(m => m.privacy === "public");
        if (myProfileFilter === "private") return mine.filter(m => m.privacy === "private");
        return mine;
    }
    if (currentMomentView === "user-profile") {
        const target = viewingProfileEmail.toLowerCase();
        return all.filter(m => m.ownerEmail.toLowerCase() === target && m.privacy === "public");
    }
    return [];
}

function buildLeftSidebarHTML(me, allMoments, members) {
    const myKey = me.email.toLowerCase();
    const meta = getUserProfileMeta(me.email);
    const myPosts = allMoments.filter(m => m.ownerEmail.toLowerCase() === myKey);
    const myPub = myPosts.filter(m => m.privacy === "public");
    const myPriv = myPosts.filter(m => m.privacy === "private");
    const myReacts = myPub.reduce((s, m) => s + (m.reactions ? Object.keys(m.reactions).length : 0), 0);
    const totalPubFeed = allMoments.filter(m => m.privacy === "public").length;

    const coverStyle = meta.cover ? `background-image:url('${meta.cover}');` : "";
    const bioPreview = meta.bio || "Bấm vào Trang cá nhân để thêm tiểu sử và ảnh bìa của bạn ✨";

    return `
        <aside class="fb-left-col">
            <div class="fb-side-card mini-profile-card">
                <div class="mini-cover" style="${coverStyle}"></div>
                <div class="mini-profile-body">
                    <div class="mini-avatar-wrap" onclick="triggerUploadAvatar()" title="Bấm để đổi ảnh đại diện (Avatar)">
                        ${renderAvatarHTML(me.email, me.name, "u-avatar-md")}
                        <span class="mini-avatar-badge">📷</span>
                    </div>
                    <div class="mini-profile-name">${escapeHTML(me.name)}</div>
                    <div class="mini-profile-bio">${escapeHTML(bioPreview)}</div>
                    <div class="mini-stats-row">
                        <div><strong>${myPub.length}</strong><span>Công khai</span></div>
                        <div><strong>${myPriv.length}</strong><span>Riêng tư</span></div>
                        <div><strong>${myReacts}</strong><span>Cảm xúc</span></div>
                    </div>
                    <button type="button" class="btn-mini-profile" onclick="switchMomentView('my-profile')">
                        👤 Mở trang cá nhân
                    </button>
                </div>
            </div>

            <div class="fb-side-card">
                <div class="fb-side-title">Khám phá</div>
                <div class="fb-side-menu">
                    <button type="button" class="fb-side-nav-btn ${currentMomentView === "feed" ? "active" : ""}" onclick="switchMomentView('feed')">
                        <span>🏠 Bảng tin</span>
                        <span class="fb-nav-pill-cnt">${totalPubFeed}</span>
                    </button>
                    <button type="button" class="fb-side-nav-btn ${currentMomentView === "my-profile" ? "active" : ""}" onclick="switchMomentView('my-profile')">
                        <span>👤 Trang cá nhân</span>
                        <span class="fb-nav-pill-cnt">${myPosts.length}</span>
                    </button>
                    <button type="button" class="fb-side-nav-btn ${currentMomentView === "people" || currentMomentView === "user-profile" ? "active" : ""}" onclick="switchMomentView('people')">
                        <span>👥 Mọi người</span>
                        <span class="fb-nav-pill-cnt">${members.length}</span>
                    </button>
                </div>
            </div>
        </aside>
    `;
}

function buildRightSidebarHTML(me, allMoments, members) {
    const publicPosts = allMoments.filter(m => m.privacy === "public");
    const totalReactions = publicPosts.reduce((s, m) => s + (m.reactions ? Object.keys(m.reactions).length : 0), 0);
    const totalComments = publicPosts.reduce((s, m) => s + (Array.isArray(m.comments) ? m.comments.length : 0), 0);

    const hotPosts = [...publicPosts]
        .sort((a, b) => {
            const ra = a.reactions ? Object.keys(a.reactions).length : 0;
            const rb = b.reactions ? Object.keys(b.reactions).length : 0;
            return rb - ra;
        })
        .slice(0, 4);

    return `
        <aside class="fb-right-col">
            <div class="fb-side-card">
                <div class="fb-side-title">
                    <span>👥 Thành viên</span>
                    <span>${members.length}</span>
                </div>
                <div class="side-member-list">
                    ${members.slice(0, 6).map(u => {
                        const uKey = u.email.toLowerCase();
                        const isSelf = uKey === me.email.toLowerCase();
                        const cnt = publicPosts.filter(m => m.ownerEmail.toLowerCase() === uKey).length;
                        return `
                            <div class="side-member-item" onclick="openUserProfile('${escapeAttrJS(u.email)}')">
                                ${renderAvatarHTML(u.email, u.name, "u-avatar-sm")}
                                <div class="side-member-info">
                                    <strong>${escapeHTML(u.name)} ${isSelf ? "• Bạn" : ""}</strong>
                                    <small>🌍 ${cnt} khoảnh khắc công khai</small>
                                </div>
                            </div>
                        `;
                    }).join("")}
                </div>
            </div>

            <div class="fb-side-card">
                <div class="fb-side-title">
                    <span>🔥 Khoảnh khắc nổi bật</span>
                </div>
                ${hotPosts.length === 0
                    ? `<p style="font-size:0.8rem; color:var(--muted);">Chưa có ảnh công khai nào.</p>`
                    : `
                        <div class="side-hot-grid">
                            ${hotPosts.map(m => {
                                const rCnt = m.reactions ? Object.keys(m.reactions).length : 0;
                                return `
                                    <div class="side-hot-tile" onclick="openHotMoment(${m.id})" title="${escapeHTML(m.ownerName)}">
                                        <img src="${m.url}" alt="Khoảnh khắc nổi bật" />
                                        <span class="side-hot-badge">❤️ ${rCnt}</span>
                                    </div>
                                `;
                            }).join("")}
                        </div>
                    `}
            </div>

            <div class="fb-side-card">
                <div class="fb-side-title">✨ Cộng đồng MyLife</div>
                <div class="community-stat-grid">
                    <div class="community-stat-box">
                        <strong>${publicPosts.length}</strong>
                        <span>Ảnh</span>
                    </div>
                    <div class="community-stat-box">
                        <strong>${totalReactions}</strong>
                        <span>Cảm xúc</span>
                    </div>
                    <div class="community-stat-box">
                        <strong>${totalComments}</strong>
                        <span>Bình luận</span>
                    </div>
                </div>
            </div>
        </aside>
    `;
}

function buildComposerHTML(me) {
    const defaultPrivacy = (currentMomentView === "my-profile" && myProfileFilter === "private") ? "private" : "public";
    return `
        <form id="fbMomentForm" class="fb-composer" onsubmit="handlePostMoment(event)">
            <div class="fb-composer-top">
                <div style="cursor:pointer;" onclick="switchMomentView('my-profile')">
                    ${renderAvatarHTML(me.email, me.name, "u-avatar-sm")}
                </div>
                <textarea
                    id="fbCaptionInput"
                    class="fb-composer-textarea"
                    maxlength="300"
                    placeholder="${escapeHTML(me.name)} ơi, bạn đang muốn chia sẻ khoảnh khắc gì?"
                ></textarea>
            </div>

            <div id="fbPreviewWrap" class="fb-preview-wrap ${pendingPhotoDataUrl ? "show" : ""}">
                <img id="fbPreviewImg" src="${pendingPhotoDataUrl || ""}" alt="Xem trước ảnh" />
                <button type="button" class="btn-clear-preview" onclick="clearPendingMomentPhoto()" title="Bỏ ảnh này">×</button>
            </div>

            <div class="fb-composer-foot">
                <div class="fb-composer-tools">
                    <label for="fbFileInput" class="btn-pick-photo">
                        🖼️ Chọn ảnh
                        <input type="file" id="fbFileInput" accept="image/*" hidden onchange="handleSelectMomentPhoto(event)" />
                    </label>
                    <select id="fbPrivacySelect" class="fb-privacy-select">
                        <option value="public" ${defaultPrivacy === "public" ? "selected" : ""}>🌍 Công khai</option>
                        <option value="private" ${defaultPrivacy === "private" ? "selected" : ""}>🔒 Chỉ mình tôi</option>
                    </select>
                </div>
                <button type="submit" class="btn-fb-post">Đăng khoảnh khắc</button>
            </div>
        </form>
    `;
}

function buildProfileHeaderHTML(profileUser, allMoments, isMe) {
    const emailKey = profileUser.email.toLowerCase();
    const meta = getUserProfileMeta(profileUser.email);
    const userPosts = allMoments.filter(m => m.ownerEmail.toLowerCase() === emailKey);
    const publicPosts = userPosts.filter(m => m.privacy === "public");
    const privatePosts = userPosts.filter(m => m.privacy === "private");
    const totalReactions = publicPosts.reduce((s, m) => s + (m.reactions ? Object.keys(m.reactions).length : 0), 0);

    const bioText = meta.bio || (isMe
        ? "Chia sẻ những khoảnh khắc đáng nhớ trên MyLife Manager ✨"
        : "Thành viên của cộng đồng MyLife Manager ✨");

    const coverStyle = meta.cover ? `background-image:url('${meta.cover}');` : "";

    return `
        <div class="fb-profile-header">
            <div class="fb-cover ${isMe ? "" : "other-user"}" style="${coverStyle}">
                ${!isMe ? `<button type="button" class="btn-cover-act" onclick="switchMomentView('feed')">← Bảng tin</button>` : `<span></span>`}
                ${isMe ? `
                    <div class="fb-cover-actions">
                        <button type="button" class="btn-cover-act" onclick="triggerUploadCover()">📷 Đổi ảnh bìa</button>
                        ${meta.cover ? `<button type="button" class="btn-cover-act" onclick="resetCoverPhoto()" title="Khôi phục ảnh bìa mặc định">✕</button>` : ""}
                    </div>
                ` : ""}
            </div>

            <div class="fb-profile-body">
                <div class="fb-profile-top-row">
                    <div class="fb-avatar-editable">
                        ${renderAvatarHTML(profileUser.email, profileUser.name, "u-avatar-lg")}
                        ${isMe ? `<button type="button" class="btn-avatar-cam" onclick="triggerUploadAvatar()" title="Đổi ảnh đại diện (Avatar)">📷</button>` : ""}
                    </div>

                    <div class="fb-profile-identity">
                        <h2>
                            ${escapeHTML(profileUser.name)}
                            <span class="fb-role-tag">${isMe ? "Trang cá nhân của bạn" : "Thành viên"}</span>
                        </h2>
                        <div class="fb-profile-email">
                            📧 ${escapeHTML(profileUser.email)}
                            ${profileUser.createdAt ? ` • Tham gia: ${escapeHTML(formatDateVN(profileUser.createdAt))}` : ""}
                        </div>
                        ${!isEditingBio ? `<div class="fb-profile-bio">${escapeHTML(bioText)}</div>` : ""}
                    </div>

                    ${isMe && !isEditingBio ? `
                        <button type="button" class="btn-edit-bio" onclick="toggleBioEditor(true)">✏️ Sửa tiểu sử</button>
                    ` : ""}
                </div>

                ${isMe && isEditingBio ? `
                    <form class="fb-bio-editor" onsubmit="handleSaveBio(event)">
                        <input type="text" id="fbBioInput" maxlength="140" value="${escapeHTML(meta.bio || "")}" placeholder="Viết vài dòng giới thiệu về bản thân..." />
                        <button type="submit">Lưu</button>
                        <button type="button" style="background:var(--surface-alt); color:var(--navy); border:1px solid var(--border);" onclick="toggleBioEditor(false)">Hủy</button>
                    </form>
                ` : ""}

                <div class="fb-profile-stats">
                    <div class="fb-stat-item">
                        <strong>${publicPosts.length}</strong>
                        <span>🌍 Ảnh công khai</span>
                    </div>
                    <div class="fb-stat-item">
                        <strong>${isMe ? privatePosts.length : "🔒"}</strong>
                        <span>${isMe ? "🔒 Chỉ mình tôi" : "Ảnh riêng tư (Ẩn)"}</span>
                    </div>
                    <div class="fb-stat-item">
                        <strong>${totalReactions}</strong>
                        <span>❤️ Lượt cảm xúc</span>
                    </div>
                </div>
            </div>
        </div>
    `;
}

function buildViewModeBarHTML(labelText, count) {
    return `
        <div class="view-mode-bar">
            <span class="view-mode-label">${labelText} (${count})</span>
            <div class="mode-toggle-group">
                <button
                    type="button"
                    class="mode-toggle-btn ${momentDisplayMode === "scroll" ? "active" : ""}"
                    onclick="setMomentDisplayMode('scroll')"
                >📜 Cuộn từng bài</button>
                <button
                    type="button"
                    class="mode-toggle-btn ${momentDisplayMode === "grid" ? "active" : ""}"
                    onclick="setMomentDisplayMode('grid')"
                >▦ Lưới ảnh</button>
            </div>
        </div>
    `;
}

function buildSinglePostCardHTML(m, me) {
    const myKey = me.email.toLowerCase();
    const isOwner = m.ownerEmail.toLowerCase() === myKey;
    const safeName = escapeHTML(m.ownerName);
    const safeCaption = escapeHTML(m.caption);
    const privText = m.privacy === "public" ? "🌍 Công khai" : "🔒 Chỉ mình tôi";

    let interactHTML = "";
    if (m.privacy === "public") {
        const reactions = (m.reactions && typeof m.reactions === "object") ? m.reactions : {};
        const myEmoji = reactions[myKey] ? reactions[myKey].emoji : null;

        const grouped = {};
        REACTION_EMOJIS.forEach(em => { grouped[em] = []; });

        const allReactors = [];
        Object.entries(reactions).forEach(([email, info]) => {
            if (!info || !info.emoji) return;
            const displayName = email === myKey ? "Bạn" : (info.name || email);
            if (!grouped[info.emoji]) grouped[info.emoji] = [];
            grouped[info.emoji].push(displayName);
            allReactors.push({ name: displayName, emoji: info.emoji });
        });

        const reactButtons = REACTION_EMOJIS.map(em => {
            const names = grouped[em] || [];
            const count = names.length;
            const isMine = myEmoji === em;
            const tip = count > 0 ? names.join(", ") : `Thả cảm xúc ${em}`;
            return `
                <button
                    type="button"
                    class="react-btn ${isMine ? "active" : ""}"
                    title="${escapeHTML(tip)}"
                    onclick="reactToMoment(${m.id}, '${em}')"
                >
                    <span>${em}</span>
                    ${count > 0 ? `<span class="react-count">${count}</span>` : ""}
                </button>
            `;
        }).join("");

        let summaryHTML = "";
        if (allReactors.length > 0) {
            const previewNames = allReactors.slice(0, 2).map(r => `${r.emoji} ${escapeHTML(r.name)}`);
            const extra = allReactors.length > 2 ? ` và ${allReactors.length - 2} người khác` : "";
            summaryHTML = `<div class="reaction-summary">${previewNames.join(", ")}${extra} đã bày tỏ cảm xúc</div>`;
        }

        const comments = Array.isArray(m.comments) ? m.comments : [];
        const commentsHTML = comments.map(c => {
            const canDel = isOwner || c.email.toLowerCase() === myKey;
            return `
                <div class="fb-comment-item">
                    <div style="cursor:pointer;" onclick="openUserProfile('${escapeAttrJS(c.email)}')">
                        ${renderAvatarHTML(c.email, c.name, "u-avatar-xs")}
                    </div>
                    <div class="fb-comment-bubble">
                        <div class="fb-comment-head">
                            <span class="fb-comment-author" onclick="openUserProfile('${escapeAttrJS(c.email)}')">${escapeHTML(c.name)}</span>
                            <span>
                                <span class="fb-comment-time">${escapeHTML(c.createdAt || "")}</span>
                                ${canDel ? `<button type="button" class="btn-cmt-del" onclick="deleteComment(${m.id}, ${c.id})">Xóa</button>` : ""}
                            </span>
                        </div>
                        <div>${escapeHTML(c.text)}</div>
                    </div>
                </div>
            `;
        }).join("");

        interactHTML = `
            <div class="locket-interact-box">
                <div class="reaction-bar">${reactButtons}</div>
                ${summaryHTML}

                <div class="fb-comments-section">
                    ${comments.length > 0 ? `<div class="fb-comment-list">${commentsHTML}</div>` : ""}
                    <form class="fb-comment-form" onsubmit="handleAddComment(event, ${m.id})">
                        <input
                            type="text"
                            id="cmt-input-${m.id}"
                            class="fb-comment-input"
                            maxlength="220"
                            placeholder="Viết bình luận công khai..."
                            required
                        />
                        <button type="submit" class="btn-cmt-send">Gửi</button>
                    </form>
                </div>
            </div>
        `;
    } else {
        interactHTML = `
            <div class="locket-interact-box">
                <div class="fb-private-note">🔒 Khoảnh khắc riêng tư — chỉ mình bạn nhìn thấy.</div>
            </div>
        `;
    }

    return `
        <article class="locket-deck-card fb-style-post" id="moment-post-${m.id}">
            <div class="fb-single-head">
                <div class="fb-single-author" onclick="openUserProfile('${escapeAttrJS(m.ownerEmail)}')" title="Xem trang cá nhân của ${safeName}">
                    ${renderAvatarHTML(m.ownerEmail, m.ownerName, "u-avatar-sm")}
                    <div>
                        <span class="fb-single-author-name">${safeName}</span>
                        <div class="fb-single-meta">
                            <span>🕒 ${escapeHTML(m.createdAt)}</span>
                            <span>•</span>
                            <span>${privText}</span>
                        </div>
                    </div>
                </div>

                ${isOwner ? `
                    <div class="fb-single-right-tools">
                        <button type="button" class="btn-m-act" onclick="toggleMomentPrivacy(${m.id})">
                            ${m.privacy === "public" ? "🔒 Ẩn" : "🌍 Công khai"}
                        </button>
                        <button type="button" class="btn-m-del" onclick="deleteMoment(${m.id})">Xóa</button>
                    </div>
                ` : ""}
            </div>

            ${safeCaption ? `<div class="fb-single-caption">${safeCaption}</div>` : ""}

            <div class="locket-stage" id="locket-stage-${m.id}">
                <img src="${m.url}" alt="Khoảnh khắc của ${safeName}" />
            </div>

            <div class="fb-single-footer-wrap">
                ${interactHTML}
            </div>
        </article>
    `;
}

function buildScrollFeedViewHTML(list, me) {
    if (list.length === 0) {
        return `<div class="moments-empty">📸 Chưa có khoảnh khắc nào ở mục này. Hãy tải lên tấm ảnh đầu tiên!</div>`;
    }

    return `
        <div class="fb-scroll-feed">
            ${list.map(m => buildSinglePostCardHTML(m, me)).join("")}
        </div>
    `;
}

function buildPhotoGridViewHTML(list) {
    if (list.length === 0) {
        return `<div class="moments-empty">📸 Chưa có ảnh nào để hiển thị dạng lưới.</div>`;
    }

    return `
        <div class="locket-photo-grid">
            ${list.map(m => {
                const reactCount = m.reactions ? Object.keys(m.reactions).length : 0;
                return `
                    <div class="locket-grid-tile" onclick="jumpToMomentPost(${m.id})" title="Bấm để xem bài viết">
                        <img src="${m.url}" alt="Khoảnh khắc của ${escapeHTML(m.ownerName)}" />
                        ${m.privacy === "private" ? `<span class="grid-private-lock">🔒</span>` : ""}
                        <div class="grid-tile-overlay">
                            <div class="grid-tile-author">
                                ${renderAvatarHTML(m.ownerEmail, m.ownerName, "u-avatar-xs")}
                                <span>${escapeHTML(m.ownerName)}</span>
                            </div>
                            ${m.privacy === "public" ? `<span>❤️ ${reactCount}</span>` : ""}
                        </div>
                    </div>
                `;
            }).join("")}
        </div>
    `;
}

function renderMoments(preserveScroll = false) {
    const me = validateUserSession();
    const root = document.getElementById("fbMomentsRoot");
    if (!me || !root) return;

    const prevScrollY = window.scrollY;
    const allMoments = getAllMoments();
    const members = getCommunityMembers();
    const activeList = getActivePostsList();

    let centerHTML = "";

    const mobileNavHTML = `
        <div class="fb-mobile-nav">
            <button type="button" class="fb-nav-btn ${currentMomentView === "feed" ? "active" : ""}" onclick="switchMomentView('feed')">🏠 Bảng tin</button>
            <button type="button" class="fb-nav-btn ${currentMomentView === "my-profile" ? "active" : ""}" onclick="switchMomentView('my-profile')">👤 Trang cá nhân</button>
            <button type="button" class="fb-nav-btn ${currentMomentView === "people" || currentMomentView === "user-profile" ? "active" : ""}" onclick="switchMomentView('people')">👥 Mọi người</button>
        </div>
    `;

    if (currentMomentView === "feed") {
        const postsView = momentDisplayMode === "grid"
            ? buildPhotoGridViewHTML(activeList)
            : buildScrollFeedViewHTML(activeList, me);

        centerHTML = `
            ${mobileNavHTML}
            ${buildComposerHTML(me)}
            ${buildViewModeBarHTML("🌍 Bảng tin công khai", activeList.length)}
            ${postsView}
        `;
    } else if (currentMomentView === "my-profile") {
        const myKey = me.email.toLowerCase();
        const myMemberInfo = members.find(u => u.email.toLowerCase() === myKey) || { name: me.name, email: me.email };
        const myAll = allMoments.filter(m => m.ownerEmail.toLowerCase() === myKey);

        const postsView = momentDisplayMode === "grid"
            ? buildPhotoGridViewHTML(activeList)
            : buildScrollFeedViewHTML(activeList, me);

        centerHTML = `
            ${mobileNavHTML}
            ${buildProfileHeaderHTML(myMemberInfo, allMoments, true)}
            ${buildComposerHTML(me)}
            <div class="fb-profile-filter">
                <button type="button" class="fb-chip-btn ${myProfileFilter === "all" ? "active" : ""}" onclick="setMyProfileFilter('all')">
                    Tất cả (${myAll.length})
                </button>
                <button type="button" class="fb-chip-btn ${myProfileFilter === "public" ? "active" : ""}" onclick="setMyProfileFilter('public')">
                    🌍 Công khai (${myAll.filter(m => m.privacy === "public").length})
                </button>
                <button type="button" class="fb-chip-btn ${myProfileFilter === "private" ? "active" : ""}" onclick="setMyProfileFilter('private')">
                    🔒 Chỉ mình tôi (${myAll.filter(m => m.privacy === "private").length})
                </button>
            </div>
            ${buildViewModeBarHTML("📸 Bộ sưu tập của tôi", activeList.length)}
            ${postsView}
        `;
    } else if (currentMomentView === "people") {
        centerHTML = `
            ${mobileNavHTML}
            <div class="view-mode-bar">
                <span class="view-mode-label">👥 Cộng đồng thành viên (${members.length})</span>
            </div>
            <div class="fb-people-grid">
                ${members.map(u => {
                    const uKey = u.email.toLowerCase();
                    const isSelf = uKey === me.email.toLowerCase();
                    const uMeta = getUserProfileMeta(u.email);
                    const pubCount = allMoments.filter(m => m.ownerEmail.toLowerCase() === uKey && m.privacy === "public").length;
                    const bannerStyle = uMeta.cover
                        ? `background-image:url('${uMeta.cover}');`
                        : `background:linear-gradient(135deg, ${getAvatarColor(u.email)}, #6366f1);`;

                    return `
                        <div class="fb-person-card">
                            <div class="fb-person-banner" style="${bannerStyle}"></div>
                            <div class="fb-person-body">
                                <div class="fb-person-avatar-wrap">
                                    ${renderAvatarHTML(u.email, u.name, "u-avatar-md")}
                                </div>
                                <h3>${escapeHTML(u.name)} ${isSelf ? "<small style='color:var(--primary);'>(Bạn)</small>" : ""}</h3>
                                <p>${escapeHTML(u.email)}</p>
                                <div class="fb-person-stats">🌍 ${pubCount} bài đăng công khai</div>
                                <button type="button" class="btn-view-profile" onclick="openUserProfile('${escapeAttrJS(u.email)}')">
                                    ${isSelf ? "Mở trang cá nhân của tôi" : "Xem trang cá nhân →"}
                                </button>
                            </div>
                        </div>
                    `;
                }).join("")}
            </div>
        `;
    } else if (currentMomentView === "user-profile") {
        const targetKey = viewingProfileEmail.toLowerCase();
        const targetMember = members.find(u => u.email.toLowerCase() === targetKey)
            || { name: targetKey, email: targetKey };

        const postsView = momentDisplayMode === "grid"
            ? buildPhotoGridViewHTML(activeList)
            : buildScrollFeedViewHTML(activeList, me);

        centerHTML = `
            ${mobileNavHTML}
            ${buildProfileHeaderHTML(targetMember, allMoments, false)}
            ${buildViewModeBarHTML(`🌍 Khoảnh khắc của ${escapeHTML(targetMember.name)}`, activeList.length)}
            ${postsView}
        `;
    }

    root.innerHTML = `
        ${buildLeftSidebarHTML(me, allMoments, members)}
        <div class="fb-center-col">${centerHTML}</div>
        ${buildRightSidebarHTML(me, allMoments, members)}
    `;

    if (preserveScroll) {
        window.scrollTo(0, prevScrollY);
    }
}