const USERS_KEY = "mylife_users";
const USER_SESSION_KEY = "mylife_user_session";
const ADMIN_SESSION_KEY = "mylife_admin_session";
const USER_DATA_PREFIX = "mylife_userdata_";

function todayISO() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
}

function offsetDateISO(days) {
    const d = new Date();
    d.setDate(d.getDate() + days);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
}

function lastMonthDayISO(dayNum) {
    const now = new Date();
    const y = now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();
    const m = now.getMonth() === 0 ? 11 : now.getMonth() - 1;
    const maxDay = new Date(y, m + 1, 0).getDate();
    const safeDay = Math.min(dayNum, maxDay);
    return `${y}-${String(m + 1).padStart(2, "0")}-${String(safeDay).padStart(2, "0")}`;
}

function thisMonthDayISO(dayNum) {
    const now = new Date();
    const safeDay = Math.min(dayNum, now.getDate());
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(safeDay).padStart(2, "0")}`;
}

function formatDateVN(isoDate) {
    if (!isoDate) return "";
    if (isoDate.includes("/")) return isoDate;
    const parts = isoDate.split("-");
    if (parts.length !== 3) return isoDate;
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function safeJsonParse(raw, fallback) {
    try {
        const parsed = JSON.parse(raw);
        return parsed === null || parsed === undefined ? fallback : parsed;
    } catch (err) {
        return fallback;
    }
}

function safeSetStorage(key, value) {
    try {
        localStorage.setItem(key, typeof value === "string" ? value : JSON.stringify(value));
        return true;
    } catch (err) {
        showToast("Bộ nhớ trình duyệt đã đầy! Vui lòng xóa bớt ảnh hoặc dữ liệu cũ.", "error");
        return false;
    }
}

function escapeHTML(str) {
    return String(str === null || str === undefined ? "" : str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function escapeAttrJS(str) {
    return String(str || "")
        .replace(/\\/g, "\\\\")
        .replace(/'/g, "\\'")
        .replace(/"/g, "&quot;");
}

function sha256Fallback(text) {
    function rightRotate(value, amount) {
        return (value >>> amount) | (value << (32 - amount));
    }
    const bytes = new TextEncoder().encode(text);
    const maxWord = Math.pow(2, 32);
    const words = [];
    const bitLength = bytes.length * 8;
    const hash = [];
    const k = [];
    let primeCounter = 0;
    const isComposite = {};

    for (let candidate = 2; primeCounter < 64; candidate++) {
        if (!isComposite[candidate]) {
            for (let i = candidate * candidate; i < 320; i += candidate) {
                isComposite[i] = true;
            }
            if (primeCounter < 8) {
                hash[primeCounter] = ((Math.pow(candidate, 0.5) % 1) * maxWord) | 0;
            }
            k[primeCounter++] = ((Math.pow(candidate, 1 / 3) % 1) * maxWord) | 0;
        }
    }

    for (let i = 0; i < bytes.length; i++) {
        words[i >> 2] = (words[i >> 2] || 0) | (bytes[i] << ((3 - (i % 4)) * 8));
    }
    words[bytes.length >> 2] = (words[bytes.length >> 2] || 0) | (0x80 << ((3 - (bytes.length % 4)) * 8));

    const paddedLen = (((bytes.length + 8) >> 6) + 1) * 16;
    while (words.length < paddedLen - 2) words.push(0);
    words.push(Math.floor(bitLength / maxWord));
    words.push(bitLength | 0);

    for (let j = 0; j < words.length; j += 16) {
        const w = words.slice(j, j + 16);
        const oldHash = hash.slice(0);

        for (let i = 0; i < 64; i++) {
            const w15 = w[i - 15];
            const w2 = w[i - 2];
            const a = hash[0];
            const e = hash[4];
            const temp1 = hash[7]
                + (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25))
                + ((e & hash[5]) ^ ((~e) & hash[6]))
                + k[i]
                + (w[i] = (i < 16) ? w[i] : (
                    w[i - 16]
                    + (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3))
                    + w[i - 7]
                    + (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))
                ) | 0);
            const temp2 = (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22))
                + ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));

            hash.unshift((temp1 + temp2) | 0);
            hash[4] = (hash[4] + temp1) | 0;
            hash.pop();
        }

        for (let i = 0; i < 8; i++) {
            hash[i] = (hash[i] + oldHash[i]) | 0;
        }
    }

    let result = "";
    for (let i = 0; i < 8; i++) {
        result += (hash[i] >>> 0).toString(16).padStart(8, "0");
    }
    return result;
}

async function hashPassword(password) {
    const str = String(password || "");
    if (window.crypto && window.crypto.subtle && typeof window.crypto.subtle.digest === "function") {
        try {
            const data = new TextEncoder().encode(str);
            const hashBuffer = await window.crypto.subtle.digest("SHA-256", data);
            return Array.from(new Uint8Array(hashBuffer))
                .map(b => b.toString(16).padStart(2, "0"))
                .join("");
        } catch (err) {
            return sha256Fallback(str);
        }
    }
    return sha256Fallback(str);
}

function getUsers() {
    return safeJsonParse(localStorage.getItem(USERS_KEY), []);
}

function saveUsers(users) {
    return safeSetStorage(USERS_KEY, users);
}

function validateUserSession() {
    const session = safeJsonParse(localStorage.getItem(USER_SESSION_KEY), null);
    if (!session || session.role !== "user" || !session.email) return null;
    const users = getUsers();
    const record = users.find(u => u.email.toLowerCase() === session.email.toLowerCase() && u.role === "user");
    if (!record || record.status === "locked") {
        localStorage.removeItem(USER_SESSION_KEY);
        return null;
    }
    return { name: record.name, email: record.email, role: "user" };
}

function createSampleMomentArt(c1, c2, emoji, heading, subtext) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${c1}"/><stop offset="100%" stop-color="${c2}"/></linearGradient></defs><rect width="800" height="600" fill="url(#g)"/><circle cx="670" cy="110" r="140" fill="rgba(255,255,255,0.14)"/><circle cx="130" cy="490" r="180" fill="rgba(255,255,255,0.10)"/><text x="400" y="255" text-anchor="middle" font-size="116">${emoji}</text><text x="400" y="360" text-anchor="middle" fill="#ffffff" font-family="Segoe UI, Arial, sans-serif" font-size="38" font-weight="800">${heading}</text><text x="400" y="410" text-anchor="middle" fill="rgba(255,255,255,0.9)" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="600">${subtext}</text></svg>`;
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}

function createFallbackAvatarSvg() {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><defs><linearGradient id="av" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0065ff"/><stop offset="100%" stop-color="#6366f1"/></linearGradient></defs><rect width="200" height="200" fill="url(#av)"/><text x="100" y="120" text-anchor="middle" fill="#ffffff" font-family="Segoe UI, Arial, sans-serif" font-size="76" font-weight="900">GV</text></svg>`;
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}

function initDefaultProfiles() {
    if (localStorage.getItem("mylife_user_profiles") !== null) return;
    const defaultProfiles = {
        "giangvien@gmail.com": {
            avatar: "images/avatar.jpg",
            cover: "",
            bio: "Lưu giữ lịch trình, thu chi và những khoảnh khắc đời thường ✨"
        },
        "manhoctap2005@gmail.com": {
            avatar: "",
            cover: "",
            bio: "Sinh viên CNTT — MyLife Manager 💻"
        }
    };
    safeSetStorage("mylife_user_profiles", defaultProfiles);
}

function initDefaultMoments() {
    if (localStorage.getItem("mylife_all_moments") !== null) return;
    const d0 = formatDateVN(todayISO());
    const d2 = formatDateVN(offsetDateISO(-2));
    const d5 = formatDateVN(offsetDateISO(-5));
    const d8 = formatDateVN(offsetDateISO(-8));

    const samples = [
        {
            id: 9001,
            url: "images/k1.jpg",
            caption: "Nay đi chùa nè",
            privacy: "public",
            ownerEmail: "giangvien@gmail.com",
            ownerName: "Giảng Viên (Tài khoản Test)",
            createdAt: `08:15 • ${d0}`,
            reactions: {
                "manhoctap2005@gmail.com": { emoji: "❤️", name: "Bùi Ngọc Mẫn" },
                "giangvien@gmail.com": { emoji: "🥰", name: "Giảng Viên (Tài khoản Test)" }
            },
            comments: [
                {
                    id: 9101,
                    email: "manhoctap2005@gmail.com",
                    name: "Bùi Ngọc Mẫn",
                    text: "Chùa nhìn thanh tịnh và bình yên quá ạ!",
                    createdAt: `08:40 • ${d0}`
                }
            ]
        },
        {
            id: 9002,
            url: "images/k2.jpg",
            caption: "Đi nhậu hoii",
            privacy: "public",
            ownerEmail: "giangvien@gmail.com",
            ownerName: "Giảng Viên (Tài khoản Test)",
            createdAt: `19:30 • ${d2}`,
            reactions: {
                "manhoctap2005@gmail.com": { emoji: "🔥", name: "Bùi Ngọc Mẫn" }
            },
            comments: [
                {
                    id: 9102,
                    email: "manhoctap2005@gmail.com",
                    name: "Bùi Ngọc Mẫn",
                    text: "Cuối tuần tụ họp xả stress quá đã luôn!",
                    createdAt: `19:55 • ${d2}`
                }
            ]
        },
        {
            id: 9003,
            url: "images/k3.jpg",
            caption: "Hoa đẹp nhaa",
            privacy: "public",
            ownerEmail: "giangvien@gmail.com",
            ownerName: "Giảng Viên (Tài khoản Test)",
            createdAt: `16:10 • ${d5}`,
            reactions: {
                "manhoctap2005@gmail.com": { emoji: "🥰", name: "Bùi Ngọc Mẫn" }
            },
            comments: [
                {
                    id: 9103,
                    email: "manhoctap2005@gmail.com",
                    name: "Bùi Ngọc Mẫn",
                    text: "Màu hoa tươi và đẹp quá ạ!",
                    createdAt: `16:35 • ${d5}`
                }
            ]
        },
        {
            id: 9004,
            url: "images/k4.jpg",
            caption: "Thư giãn AEON",
            privacy: "public",
            ownerEmail: "giangvien@gmail.com",
            ownerName: "Giảng Viên (Tài khoản Test)",
            createdAt: `14:20 • ${d8}`,
            reactions: {
                "manhoctap2005@gmail.com": { emoji: "❤️", name: "Bùi Ngọc Mẫn" }
            },
            comments: []
        }
    ];

    safeSetStorage("mylife_all_moments", samples);
}

async function initDefaultAccounts() {
    const users = getUsers();
    let changed = false;

    if (!users.some(u => u.role === "admin")) {
        users.push({
            name: "Quản Trị Viên",
            email: "admin@gmail.com",
            password: await hashPassword("Admin@123"),
            role: "admin",
            status: "active",
            createdAt: formatDateVN(todayISO())
        });
        changed = true;
    }

    if (!users.some(u => u.email === "manhoctap2005@gmail.com")) {
        users.push({
            name: "Bùi Ngọc Mẫn",
            email: "manhoctap2005@gmail.com",
            password: await hashPassword("User@123"),
            role: "user",
            status: "active",
            createdAt: formatDateVN(todayISO())
        });
        changed = true;
    }

    if (!users.some(u => u.email === "giangvien@gmail.com")) {
        users.push({
            name: "Giảng Viên (Tài khoản Test)",
            email: "giangvien@gmail.com",
            password: await hashPassword("Test@123"),
            role: "user",
            status: "active",
            createdAt: formatDateVN(todayISO())
        });
        changed = true;
    }

    if (changed) saveUsers(users);
    initDefaultProfiles();
    initDefaultMoments();
}

function getDefaultUserData(email = "") {
    const today = todayISO();
    const lower = String(email || "").toLowerCase();
    const isRichDemo = lower === "giangvien@gmail.com" || lower === "manhoctap2005@gmail.com";

    if (!isRichDemo) {
        return {
            schedules: [
                {
                    id: 1,
                    title: "Khám phá các tính năng MyLife Manager",
                    date: today,
                    startTime: "08:00",
                    endTime: "09:00",
                    category: "personal",
                    location: "Tại nhà",
                    note: "Thử tạo lịch trình, ghi thu chi và gửi thư tương lai",
                    done: false
                }
            ],
            categories: [],
            finances: [],
            capsules: []
        };
    }

    return {
        schedules: [
            {
                id: 1,
                title: "Chấm & nghiệm thu đồ án Lập trình Web",
                date: today,
                startTime: "08:00",
                endTime: "11:30",
                category: "study",
                location: "Phòng A302 - ĐH Văn Hiến",
                note: "Kiểm tra giao diện và chức năng MyLife Manager",
                done: false
            },
            {
                id: 2,
                title: "Họp bộ môn rà soát đề thi cuối kỳ",
                date: today,
                startTime: "14:00",
                endTime: "16:00",
                category: "work",
                location: "Văn phòng Khoa CNTT",
                note: "Thống nhất thang điểm chấm bài thực hành",
                done: false
            },
            {
                id: 3,
                title: "Chạy bộ thể dục buổi sáng",
                date: offsetDateISO(1),
                startTime: "06:15",
                endTime: "07:00",
                category: "personal",
                location: "Công viên gần nhà",
                note: "Duy trì thói quen vận động 45 phút",
                done: false
            },
            {
                id: 4,
                title: "Hạn chót chốt danh sách sinh viên bảo vệ",
                date: offsetDateISO(2),
                startTime: "09:00",
                endTime: "10:30",
                category: "important",
                location: "Cổng đào tạo trực tuyến",
                note: "Xác nhận link triển khai GitHub Pages / Netlify",
                done: false
            },
            {
                id: 5,
                title: "Hướng dẫn sinh viên tối ưu UI/UX Web",
                date: offsetDateISO(4),
                startTime: "13:30",
                endTime: "16:30",
                category: "study",
                location: "Phòng Lab B201",
                note: "Review mã nguồn và kiểm thử trên di động",
                done: false
            },
            {
                id: 6,
                title: "Đọc sách & chuẩn bị bài giảng học kỳ mới",
                date: offsetDateISO(5),
                startTime: "19:30",
                endTime: "21:00",
                category: "personal",
                location: "Phòng làm việc",
                note: "Cập nhật giáo trình JavaScript ES6+",
                done: false
            },
            {
                id: 7,
                title: "Chấm báo cáo thực hành đợt 2",
                date: offsetDateISO(7),
                startTime: "08:30",
                endTime: "11:30",
                category: "work",
                location: "Thư viện trường",
                note: "Tổng hợp nhận xét chi tiết cho từng nhóm",
                done: false
            },
            {
                id: 8,
                title: "Seminar chuyên đề Công nghệ Frontend",
                date: offsetDateISO(9),
                startTime: "14:00",
                endTime: "16:30",
                category: "study",
                location: "Hội trường lầu 4",
                note: "Chia sẻ kinh nghiệm thiết kế Web Responsive",
                done: false
            },
            {
                id: 9,
                title: "Giao lưu cầu lông cuối tuần",
                date: offsetDateISO(11),
                startTime: "17:30",
                endTime: "19:00",
                category: "personal",
                location: "Sân thể thao khu vực",
                note: "Mang theo vợt và nước uống",
                done: false
            },
            {
                id: 10,
                title: "Tổng kết điểm học phần & gửi bảng điểm",
                date: offsetDateISO(13),
                startTime: "09:00",
                endTime: "11:30",
                category: "important",
                location: "Phòng Đào tạo",
                note: "Hoàn tất bảng điểm tổng kết môn Lập trình Web",
                done: false
            }
        ],
        categories: [],
        finances: [
            {
                id: 101,
                type: "income",
                date: lastMonthDayISO(5),
                note: "Lương tháng trước",
                amount: 12000000,
                catId: "i1",
                catName: "Tiền lương",
                catIcon: "💼",
                catColor: "#22c55e"
            },
            {
                id: 102,
                type: "expense",
                date: lastMonthDayISO(6),
                note: "Tiền nhà & điện nước tháng trước",
                amount: 3200000,
                catId: "e11",
                catName: "Tiền Trọ",
                catIcon: "🏠",
                catColor: "#f97316"
            },
            {
                id: 103,
                type: "expense",
                date: lastMonthDayISO(10),
                note: "Đi siêu thị & thực phẩm tuần",
                amount: 650000,
                catId: "e1",
                catName: "Ăn uống hằng ngày",
                catIcon: "🍽️",
                catColor: "#22c55e"
            },
            {
                id: 104,
                type: "expense",
                date: lastMonthDayISO(14),
                note: "Đổ xăng & bảo dưỡng xe",
                amount: 320000,
                catId: "e9",
                catName: "Đi lại",
                catIcon: "🛵",
                catColor: "#06b6d4"
            },
            {
                id: 105,
                type: "expense",
                date: lastMonthDayISO(18),
                note: "Mua sách chuyên ngành & tài liệu",
                amount: 480000,
                catId: "e8",
                catName: "Học tập",
                catIcon: "📚",
                catColor: "#3b82f6"
            },
            {
                id: 106,
                type: "income",
                date: lastMonthDayISO(21),
                note: "Thù lao hướng dẫn chuyên đề",
                amount: 1800000,
                catId: "i3",
                catName: "Thu nhập phụ",
                catIcon: "💰",
                catColor: "#0ea5e9"
            },
            {
                id: 107,
                type: "expense",
                date: lastMonthDayISO(24),
                note: "Tiệc liên hoan cùng đồng nghiệp",
                amount: 550000,
                catId: "e6",
                catName: "Đi chơi / Giao lưu",
                catIcon: "🥂",
                catColor: "#ec4899"
            },
            {
                id: 108,
                type: "expense",
                date: lastMonthDayISO(27),
                note: "Khám sức khỏe định kỳ & vitamin",
                amount: 420000,
                catId: "e7",
                catName: "Sức khoẻ",
                catIcon: "💊",
                catColor: "#10b981"
            },
            {
                id: 109,
                type: "income",
                date: thisMonthDayISO(1),
                note: "Lương cơ bản tháng này",
                amount: 12500000,
                catId: "i1",
                catName: "Tiền lương",
                catIcon: "💼",
                catColor: "#22c55e"
            },
            {
                id: 110,
                type: "expense",
                date: thisMonthDayISO(2),
                note: "Tiền nhà & phí quản lý tháng này",
                amount: 3200000,
                catId: "e11",
                catName: "Tiền Trọ",
                catIcon: "🏠",
                catColor: "#f97316"
            },
            {
                id: 111,
                type: "expense",
                date: thisMonthDayISO(5),
                note: "Ăn uống & mua đồ dùng bếp",
                amount: 540000,
                catId: "e1",
                catName: "Ăn uống hằng ngày",
                catIcon: "🍽️",
                catColor: "#22c55e"
            },
            {
                id: 112,
                type: "expense",
                date: thisMonthDayISO(8),
                note: "Cước Internet & điện thoại",
                amount: 260000,
                catId: "e10",
                catName: "Dịch vụ",
                catIcon: "📱",
                catColor: "#64748b"
            },
            {
                id: 113,
                type: "expense",
                date: offsetDateISO(-1),
                note: "Đổ xăng & gửi xe tại trường",
                amount: 115000,
                catId: "e9",
                catName: "Đi lại",
                catIcon: "🛵",
                catColor: "#06b6d4"
            },
            {
                id: 114,
                type: "income",
                date: today,
                note: "Thưởng hoàn thành chấm đồ án",
                amount: 1500000,
                catId: "i2",
                catName: "Tiền thưởng",
                catIcon: "🎁",
                catColor: "#ec4899"
            },
            {
                id: 115,
                type: "expense",
                date: today,
                note: "Mua giáo trình tham khảo mới",
                amount: 290000,
                catId: "e8",
                catName: "Học tập",
                catIcon: "📚",
                catColor: "#3b82f6"
            },
            {
                id: 116,
                type: "expense",
                date: today,
                note: "Cà phê sáng & bánh mì",
                amount: 85000,
                catId: "e13",
                catName: "Ăn sáng, ăn vặt",
                catIcon: "🍔",
                catColor: "#eab308"
            }
        ],
        capsules: [
            {
                id: 201,
                title: "Thư từ 1 tháng trước — Nhắn gửi cho hôm nay",
                content: "Chào chính mình của 1 tháng sau!\n\nHôm nay bức thư này đã chính thức mở khóa. Hy vọng suốt một tháng qua bạn vẫn giữ được sự bình tĩnh, hoàn thành trọn vẹn công việc giảng dạy và không quên dành thời gian chăm sóc sức khỏe cho bản thân.\n\nChúc bạn có một ngày thật nhiều niềm vui khi đọc lại những dòng này!",
                mood: "😊 Hạnh phúc",
                createdDate: offsetDateISO(-30),
                unlockDate: today,
                opened: false
            },
            {
                id: 202,
                title: "Mục tiêu gửi bản thân 1 tháng tới",
                content: "Trong 1 tháng tới, nhớ duy trì thói quen chạy bộ ít nhất 3 buổi mỗi tuần, ghi chép thu chi đều đặn mỗi ngày và hoàn thiện xong toàn bộ tài liệu giảng dạy học kỳ mới.",
                mood: "🚀 Quyết tâm",
                createdDate: today,
                unlockDate: offsetDateISO(30),
                opened: false
            },
            {
                id: 203,
                title: "Bức thư gửi tôi của 1 năm sau",
                content: "Gửi chính mình của 365 ngày tới,\n\nKhông biết lúc mở bức thư này ra, những kế hoạch lớn trong năm nay đã thành hiện thực đến đâu rồi? Dù kết quả thế nào, mong bạn vẫn luôn giữ được ngọn lửa nhiệt huyết, sự tử tế và niềm hạnh phúc bên gia đình.",
                mood: "😌 Bình yên",
                createdDate: today,
                unlockDate: offsetDateISO(365),
                opened: false
            }
        ]
    };
}

function getUserData(email) {
    const key = USER_DATA_PREFIX + String(email || "").toLowerCase();
    const raw = localStorage.getItem(key);
    if (!raw) {
        const init = getDefaultUserData(email);
        safeSetStorage(key, init);
        return init;
    }
    const parsed = safeJsonParse(raw, null);
    if (!parsed || typeof parsed !== "object") {
        const init = getDefaultUserData(email);
        safeSetStorage(key, init);
        return init;
    }
    return parsed;
}

function saveUserData(email, data) {
    return safeSetStorage(USER_DATA_PREFIX + String(email || "").toLowerCase(), data);
}

function exportMyLifeBackup(email) {
    const lower = String(email || "").toLowerCase();
    const userData = getUserData(lower);
    const profiles = safeJsonParse(localStorage.getItem("mylife_user_profiles"), {});
    const allMoments = safeJsonParse(localStorage.getItem("mylife_all_moments"), []);
    const myMoments = allMoments.filter(m => String(m.ownerEmail || "").toLowerCase() === lower);

    const payload = {
        app: "MyLife Manager",
        version: "2.0",
        exportedAt: new Date().toISOString(),
        email: lower,
        userData,
        profile: profiles[lower] || {},
        moments: myMoments
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `MyLife_Backup_${todayISO()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast("Đã tải xuống tệp sao lưu dữ liệu (.json)!", "success");
}

function importMyLifeBackup(email, file, onDone) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function (ev) {
        const parsed = safeJsonParse(ev.target.result, null);
        if (!parsed || parsed.app !== "MyLife Manager" || !parsed.userData) {
            showToast("Tệp sao lưu không hợp lệ hoặc bị hỏng!", "error");
            return;
        }
        const lower = String(email || "").toLowerCase();
        if (!saveUserData(lower, parsed.userData)) return;

        if (parsed.profile && typeof parsed.profile === "object") {
            const profiles = safeJsonParse(localStorage.getItem("mylife_user_profiles"), {});
            profiles[lower] = parsed.profile;
            safeSetStorage("mylife_user_profiles", profiles);
        }

        if (Array.isArray(parsed.moments) && parsed.moments.length > 0) {
            const allMoments = safeJsonParse(localStorage.getItem("mylife_all_moments"), []);
            const existingIds = new Set(allMoments.map(m => m.id));
            parsed.moments.forEach(m => {
                if (!existingIds.has(m.id)) {
                    allMoments.unshift({ ...m, ownerEmail: lower });
                }
            });
            safeSetStorage("mylife_all_moments", allMoments);
        }

        showToast("Đã khôi phục dữ liệu từ tệp sao lưu thành công!", "success");
        if (typeof onDone === "function") onDone();
    };
    reader.readAsText(file);
}

function injectSharedUIEnhancements() {
    if (!document.querySelector('link[rel="icon"]')) {
        const fav = document.createElement("link");
        fav.rel = "icon";
        fav.type = "image/svg+xml";
        fav.href = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="#0065ff"/><text x="32" y="45" text-anchor="middle" fill="#ffffff" font-family="Segoe UI, Arial, sans-serif" font-size="38" font-weight="900">M</text></svg>'
        );
        document.head.appendChild(fav);
    }

    if (!window.__mylifeImgFixBound) {
        window.__mylifeImgFixBound = true;
        document.addEventListener("error", function (e) {
            const el = e.target;
            if (!el || el.tagName !== "IMG") return;
            const rawSrc = el.getAttribute("src") || "";
            if (!el.dataset.pathFixed && rawSrc.startsWith("images/") && window.location.pathname.toLowerCase().includes("/admin/")) {
                el.dataset.pathFixed = "1";
                el.setAttribute("src", "../" + rawSrc);
                return;
            }
            if (!el.dataset.fallbackUsed && rawSrc.includes("images/")) {
                el.dataset.fallbackUsed = "1";
                if (rawSrc.toLowerCase().includes("avatar")) {
                    el.setAttribute("src", createFallbackAvatarSvg());
                } else {
                    el.setAttribute("src", createSampleMomentArt("#0065ff", "#6366f1", "📸", "MyLife Moments", "Đặt ảnh vào thư mục images/"));
                }
            }
        }, true);
    }

    if (!document.getElementById("mylifeSharedUiCss")) {
        const style = document.createElement("style");
        style.id = "mylifeSharedUiCss";
        style.textContent = `
            .toast-container {
                position: fixed;
                top: 72px;
                right: 20px;
                z-index: 10020;
                display: flex;
                flex-direction: column;
                gap: 10px;
                max-width: 360px;
                width: calc(100% - 32px);
                pointer-events: none;
                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            }
            .toast-item {
                pointer-events: auto;
                position: relative;
                overflow: hidden;
                display: flex;
                align-items: center;
                gap: 12px;
                padding: 13px 16px;
                border-radius: 14px;
                background: var(--surface, #ffffff);
                color: var(--text, #0f172a);
                border: 1.5px solid var(--border, #e2e8f0);
                box-shadow: 0 12px 30px rgba(15, 23, 42, 0.18);
                animation: mlToastSlideIn 0.28s cubic-bezier(0.21, 1.02, 0.73, 1) forwards;
                transition: opacity 0.25s ease, transform 0.25s ease;
            }
            .toast-item.hide { opacity: 0; transform: translateX(40px); }
            .toast-icon {
                width: 32px;
                height: 32px;
                border-radius: 10px;
                display: flex;
                align-items: center;
                justify-content: center;
                font-size: 1rem;
                font-weight: 900;
                flex-shrink: 0;
                color: #ffffff;
            }
            .toast-body { flex: 1; font-size: 0.9rem; font-weight: 600; line-height: 1.4; }
            .toast-close {
                border: none;
                background: transparent;
                color: var(--muted, #64748b);
                font-size: 1.2rem;
                cursor: pointer;
                padding: 0 4px;
            }
            .toast-progress {
                position: absolute;
                bottom: 0;
                left: 0;
                height: 3.5px;
                width: 100%;
                animation: mlToastProg 3.2s linear forwards;
            }
            .toast-success { border-left: 5px solid #10b981; }
            .toast-success .toast-icon, .toast-success .toast-progress { background: #10b981; }
            .toast-error { border-left: 5px solid #ef4444; }
            .toast-error .toast-icon, .toast-error .toast-progress { background: #ef4444; }
            .toast-warning { border-left: 5px solid #f59e0b; }
            .toast-warning .toast-icon, .toast-warning .toast-progress { background: #f59e0b; }
            .toast-info { border-left: 5px solid #0065ff; }
            .toast-info .toast-icon, .toast-info .toast-progress { background: #0065ff; }
            @keyframes mlToastSlideIn {
                from { opacity: 0; transform: translateX(50px) scale(0.96); }
                to { opacity: 1; transform: translateX(0) scale(1); }
            }
            @keyframes mlToastProg {
                from { width: 100%; }
                to { width: 0%; }
            }
            .confirm-overlay {
                position: fixed;
                inset: 0;
                z-index: 10030;
                background: rgba(15, 23, 42, 0.56);
                backdrop-filter: blur(4px);
                display: none;
                justify-content: center;
                align-items: center;
                padding: 16px;
                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            }
            .confirm-overlay.show { display: flex; }
            .confirm-box {
                background: var(--surface, #ffffff);
                border: 1.5px solid var(--border, #e2e8f0);
                border-radius: 20px;
                max-width: 390px;
                width: 100%;
                padding: 26px 24px;
                text-align: center;
                box-shadow: 0 24px 50px rgba(0, 0, 0, 0.28);
            }
            .confirm-badge-icon {
                width: 54px;
                height: 54px;
                margin: 0 auto 12px;
                border-radius: 16px;
                background: rgba(239, 68, 68, 0.14);
                color: #ef4444;
                font-size: 1.6rem;
                display: flex;
                align-items: center;
                justify-content: center;
            }
            .confirm-box h3 { font-size: 1.15rem; color: var(--navy, #0f172a); margin-bottom: 6px; }
            .confirm-box p { font-size: 0.92rem; color: var(--muted, #64748b); margin-bottom: 20px; line-height: 1.5; }
            .confirm-actions { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
            .btn-cf-cancel {
                padding: 10px;
                border-radius: 10px;
                border: 1.5px solid var(--border, #e2e8f0);
                background: var(--surface-alt, #f8fafc);
                color: var(--navy, #0f172a);
                font-weight: 700;
                cursor: pointer;
            }
            .btn-cf-ok {
                padding: 10px;
                border-radius: 10px;
                border: none;
                background: linear-gradient(135deg, #f43f5e, #dc2626);
                color: #ffffff;
                font-weight: 700;
                cursor: pointer;
            }
            .pw-eye-wrap { position: relative; width: 100%; }
            .pw-eye-wrap input { padding-right: 42px !important; }
            .pw-eye-btn {
                position: absolute;
                right: 8px;
                top: 50%;
                transform: translateY(-50%);
                border: none;
                background: transparent;
                cursor: pointer;
                font-size: 1rem;
                padding: 4px 6px;
                color: #64748b;
                line-height: 1;
            }
            .pw-eye-btn:hover { color: #0f172a; }
        `;
        document.head.appendChild(style);
    }

    document.querySelectorAll('input[type="password"]').forEach(input => {
        if (input.dataset.eyeBound) return;
        input.dataset.eyeBound = "1";
        const wrap = document.createElement("div");
        wrap.className = "pw-eye-wrap";
        input.parentNode.insertBefore(wrap, input);
        wrap.appendChild(input);

        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "pw-eye-btn";
        btn.title = "Hiện / Ẩn mật khẩu";
        btn.textContent = "👁️";
        btn.onclick = () => {
            const isHidden = input.type === "password";
            input.type = isHidden ? "text" : "password";
            btn.textContent = isHidden ? "🙈" : "👁️";
        };
        wrap.appendChild(btn);
    });

    if (!window.__mylifeEscBound) {
        window.__mylifeEscBound = true;
        document.addEventListener("keydown", function (e) {
            if (e.key !== "Escape") return;
            document.querySelectorAll(".gcal-modal-overlay.show, .confirm-overlay.show").forEach(el => {
                el.classList.remove("show");
            });
            const demoOverlay = document.getElementById("demoAccountsOverlay");
            if (demoOverlay && demoOverlay.style.display === "flex") {
                demoOverlay.style.display = "none";
            }
        });
    }
}

function showToast(message, type = "info") {
    let container = document.getElementById("toastContainer");
    if (!container) {
        container = document.createElement("div");
        container.id = "toastContainer";
        container.className = "toast-container";
        document.body.appendChild(container);
    }

    const icons = { success: "✓", error: "✕", warning: "!", info: "i" };
    const cleanMsg = String(message).replace(/^✅\s*/, "");

    const toast = document.createElement("div");
    toast.className = `toast-item toast-${type}`;
    toast.innerHTML = `
        <div class="toast-icon">${icons[type] || "i"}</div>
        <div class="toast-body">${escapeHTML(cleanMsg)}</div>
        <button class="toast-close" type="button" aria-label="Đóng">×</button>
        <div class="toast-progress"></div>
    `;

    const dismiss = () => {
        toast.classList.add("hide");
        setTimeout(() => toast.remove(), 260);
    };

    toast.querySelector(".toast-close").addEventListener("click", dismiss);
    container.appendChild(toast);
    setTimeout(dismiss, 3200);
}

window.alert = function (msg) {
    const text = String(msg || "");
    if (text.includes("✅") || text.toLowerCase().includes("thành công") || text.toLowerCase().includes("đã lưu")) {
        showToast(text, "success");
    } else if (text.toLowerCase().includes("đầy") || text.toLowerCase().includes("lỗi") || text.toLowerCase().includes("từ chối")) {
        showToast(text, "error");
    } else if (text.toLowerCase().includes("vui lòng") || text.toLowerCase().includes("ít nhất")) {
        showToast(text, "warning");
    } else {
        showToast(text, "info");
    }
};

function showConfirm(message, onConfirm, title = "Xác nhận thao tác") {
    let overlay = document.getElementById("customConfirmOverlay");
    if (!overlay) {
        overlay = document.createElement("div");
        overlay.id = "customConfirmOverlay";
        overlay.className = "confirm-overlay";
        overlay.innerHTML = `
            <div class="confirm-box">
                <div class="confirm-badge-icon">⚠️</div>
                <h3 id="cfTitle">Xác nhận thao tác</h3>
                <p id="cfMessage"></p>
                <div class="confirm-actions">
                    <button type="button" id="cfCancelBtn" class="btn-cf-cancel">Hủy bỏ</button>
                    <button type="button" id="cfOkBtn" class="btn-cf-ok">Xác nhận</button>
                </div>
            </div>
        `;
        document.body.appendChild(overlay);
    }

    document.getElementById("cfTitle").textContent = title;
    document.getElementById("cfMessage").textContent = message;
    overlay.classList.add("show");

    const close = () => overlay.classList.remove("show");
    document.getElementById("cfCancelBtn").onclick = close;
    overlay.onclick = (e) => { if (e.target === overlay) close(); };
    document.getElementById("cfOkBtn").onclick = () => {
        close();
        if (typeof onConfirm === "function") onConfirm();
    };
}

function copyDemoText(text, label) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => {
            showToast(`Đã copy ${label}: ${text}`, "success");
        }).catch(() => fallbackCopy(text, label));
    } else {
        fallbackCopy(text, label);
    }
}

function fallbackCopy(text, label) {
    const tmp = document.createElement("textarea");
    tmp.value = text;
    document.body.appendChild(tmp);
    tmp.select();
    document.execCommand("copy");
    tmp.remove();
    showToast(`Đã copy ${label}: ${text}`, "success");
}

function quickFillOrGo(role, email, password) {
    const path = window.location.pathname.toLowerCase();
    const isSubFolder = path.includes("/auth/") || path.includes("/admin/");
    const targetUrl = role === "admin"
        ? (isSubFolder ? "../admin/admin-login.html" : "admin/admin-login.html")
        : (isSubFolder ? "../auth/login.html" : "auth/login.html");

    const onTargetPage = (role === "admin" && path.includes("admin-login.html"))
        || (role === "user" && path.includes("login.html") && !path.includes("admin-login.html"));

    if (onTargetPage) {
        const emailInput = document.querySelector('#adminEmail, #loginEmail, #email, input[type="email"]');
        const passInput = document.querySelector('#adminPassword, #loginPassword, #password, input[type="password"]');
        if (emailInput) emailInput.value = email;
        if (passInput) passInput.value = password;
        const modal = document.getElementById("demoAccountsOverlay");
        if (modal) modal.style.display = "none";
        showToast("Đã điền sẵn tài khoản! Thầy bấm nút Đăng nhập để vào hệ thống.", "success");
    } else {
        sessionStorage.setItem("mylife_pending_autofill", JSON.stringify({ role, email, password }));
        window.location.href = targetUrl;
    }
}

function initDemoAccountHelper() {
    injectSharedUIEnhancements();
    initDefaultAccounts();

    const path = window.location.pathname.toLowerCase();
    let justAutoFilled = false;

    const pendingRaw = sessionStorage.getItem("mylife_pending_autofill");
    if (pendingRaw) {
        const pending = safeJsonParse(pendingRaw, null);
        const isCorrectPage = pending && (
            (pending.role === "admin" && path.includes("admin-login.html"))
            || (pending.role === "user" && path.includes("login.html") && !path.includes("admin-login.html"))
        );
        if (isCorrectPage) {
            justAutoFilled = true;
            sessionStorage.removeItem("mylife_pending_autofill");
            setTimeout(() => {
                const emailInput = document.querySelector('#adminEmail, #loginEmail, #email, input[type="email"]');
                const passInput = document.querySelector('#adminPassword, #loginPassword, #password, input[type="password"]');
                if (emailInput) emailInput.value = pending.email;
                if (passInput) passInput.value = pending.password;
                showToast("Đã tự động điền thông tin tài khoản! Thầy bấm Đăng nhập ngay.", "success");
            }, 150);
        }
    }

    if (path.includes("app.html") || (path.includes("admin.html") && !path.includes("admin-login.html"))) {
        return;
    }

    const style = document.createElement("style");
    style.textContent = `
        .demo-float-btn {
            position: fixed;
            bottom: 22px;
            right: 22px;
            z-index: 9990;
            background: linear-gradient(135deg, #0f172a, #1e293b);
            color: #ffffff;
            border: 2px solid #f59e0b;
            padding: 11px 18px;
            border-radius: 99px;
            font-family: 'Segoe UI', sans-serif;
            font-size: 0.88rem;
            font-weight: 700;
            cursor: pointer;
            box-shadow: 0 10px 25px rgba(15, 23, 42, 0.28);
            display: flex;
            align-items: center;
            gap: 8px;
            transition: transform 0.2s, box-shadow 0.2s;
        }
        .demo-float-btn:hover {
            transform: translateY(-2px);
            box-shadow: 0 14px 30px rgba(15, 23, 42, 0.36);
        }
        .demo-modal-overlay {
            position: fixed;
            inset: 0;
            z-index: 10001;
            background: rgba(15, 23, 42, 0.65);
            backdrop-filter: blur(4px);
            display: flex;
            justify-content: center;
            align-items: center;
            padding: 16px;
            font-family: 'Segoe UI', sans-serif;
            animation: demoFadeIn 0.22s ease;
        }
        @keyframes demoFadeIn {
            from { opacity: 0; transform: scale(0.95); }
            to { opacity: 1; transform: scale(1); }
        }
        .demo-modal-card {
            background: #ffffff;
            color: #0f172a;
            width: 100%;
            max-width: 490px;
            border-radius: 22px;
            padding: 24px 26px;
            box-shadow: 0 24px 54px rgba(0, 0, 0, 0.34);
            border-top: 6px solid #0065ff;
        }
        .demo-modal-head {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 10px;
        }
        .demo-modal-head h3 { font-size: 1.2rem; color: #0f172a; margin: 0; }
        .demo-close-btn {
            border: none;
            background: #f1f5f9;
            color: #475569;
            width: 32px;
            height: 32px;
            border-radius: 9px;
            font-size: 1.25rem;
            font-weight: 700;
            cursor: pointer;
        }
        .demo-close-btn:hover { background: #e2e8f0; color: #0f172a; }
        .demo-acc-box {
            border: 1.5px solid #e2e8f0;
            background: #f8fafc;
            border-radius: 14px;
            padding: 14px 16px;
            margin-bottom: 12px;
        }
        .demo-acc-box.is-admin { border-left: 5px solid #f59e0b; }
        .demo-acc-box.is-user { border-left: 5px solid #0065ff; }
        .demo-acc-title { font-weight: 800; font-size: 0.95rem; margin-bottom: 8px; color: #0f172a; }
        .demo-cred-row {
            display: flex;
            justify-content: space-between;
            align-items: center;
            font-size: 0.9rem;
            margin-bottom: 6px;
            background: #ffffff;
            padding: 7px 11px;
            border-radius: 9px;
            border: 1px solid #e2e8f0;
        }
        .demo-copy-btn {
            border: none;
            background: #e0f2fe;
            color: #0369a1;
            padding: 4px 10px;
            border-radius: 6px;
            font-size: 0.78rem;
            font-weight: 700;
            cursor: pointer;
        }
        .demo-copy-btn:hover { background: #bae6fd; }
        .demo-go-btn {
            width: 100%;
            margin-top: 6px;
            padding: 10px;
            border: none;
            border-radius: 10px;
            font-size: 0.88rem;
            font-weight: 700;
            cursor: pointer;
            color: #ffffff;
        }
        .demo-go-btn:hover { opacity: 0.92; }
        .demo-dismiss-btn {
            width: 100%;
            margin-top: 12px;
            padding: 9px;
            border: 1.5px solid #cbd5e1;
            border-radius: 10px;
            background: #f8fafc;
            color: #475569;
            font-size: 0.86rem;
            font-weight: 700;
            cursor: pointer;
        }
        .demo-dismiss-btn:hover { background: #f1f5f9; color: #0f172a; }
    `;
    document.head.appendChild(style);

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "demo-float-btn";
    btn.innerHTML = `<span>📋</span><span>Thông tin chấm bài (TK / MK)</span>`;

    const overlay = document.createElement("div");
    overlay.id = "demoAccountsOverlay";
    overlay.className = "demo-modal-overlay";
    overlay.style.display = justAutoFilled ? "none" : "flex";
    overlay.innerHTML = `
        <div class="demo-modal-card">
            <div class="demo-modal-head">
                <h3>📋 Thông Tin Để Thầy Chấm Bài</h3>
                <button type="button" class="demo-close-btn" id="closeDemoModalBtn">×</button>
            </div>
            <p style="font-size:0.86rem; color:#475569; margin-bottom:14px; line-height:1.45;">
                Kính mời thầy sử dụng thông tin tài khoản <strong>Admin</strong> và tài khoản <strong>Test (User)</strong> dưới đây để kiểm tra đầy đủ các chức năng của hệ thống:
            </p>
            <div class="demo-acc-box is-admin">
                <div class="demo-acc-title">🛡️ 1. Tài khoản Admin (Quản trị viên)</div>
                <div class="demo-cred-row">
                    <span>TK (Gmail): <strong>admin@gmail.com</strong></span>
                    <button type="button" class="demo-copy-btn" onclick="copyDemoText('admin@gmail.com', 'TK Admin')">Copy</button>
                </div>
                <div class="demo-cred-row">
                    <span>Mật khẩu: <strong>Admin@123</strong></span>
                    <button type="button" class="demo-copy-btn" onclick="copyDemoText('Admin@123', 'MK Admin')">Copy</button>
                </div>
                <button type="button" class="demo-go-btn" style="background:#0f172a;" onclick="quickFillOrGo('admin', 'admin@gmail.com', 'Admin@123')">
                    ⚡ Điền nhanh &amp; Mở Cổng Admin →
                </button>
            </div>
            <div class="demo-acc-box is-user" style="margin-bottom:0;">
                <div class="demo-acc-title">👨‍🏫 2. Tài khoản Test (Người dùng — Có sẵn dữ liệu)</div>
                <div class="demo-cred-row">
                    <span>TK (Gmail): <strong>giangvien@gmail.com</strong></span>
                    <button type="button" class="demo-copy-btn" onclick="copyDemoText('giangvien@gmail.com', 'TK Test')">Copy</button>
                </div>
                <div class="demo-cred-row">
                    <span>Mật khẩu: <strong>Test@123</strong></span>
                    <button type="button" class="demo-copy-btn" onclick="copyDemoText('Test@123', 'MK Test')">Copy</button>
                </div>
                <button type="button" class="demo-go-btn" style="background:#0065ff;" onclick="quickFillOrGo('user', 'giangvien@gmail.com', 'Test@123')">
                    ⚡ Điền nhanh &amp; Mở Cổng User →
                </button>
            </div>
            <button type="button" class="demo-dismiss-btn" id="dismissDemoModalBtn">Đóng thông báo này</button>
        </div>
    `;

    btn.onclick = () => { overlay.style.display = "flex"; };
    overlay.onclick = (e) => { if (e.target === overlay) overlay.style.display = "none"; };

    document.body.appendChild(btn);
    document.body.appendChild(overlay);
    document.getElementById("closeDemoModalBtn").onclick = () => { overlay.style.display = "none"; };
    document.getElementById("dismissDemoModalBtn").onclick = () => { overlay.style.display = "none"; };
}

if (document.body) {
    initDemoAccountHelper();
} else {
    document.addEventListener("DOMContentLoaded", initDemoAccountHelper);
}