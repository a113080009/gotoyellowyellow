// 內建 SVG 佔位圖產生器
function makeYellowSvg(label, bgHex = "#ffe254", shape = "circle") {
  const art =
    shape === "char"
      ? `<circle cx="200" cy="200" r="110" fill="#ffe254" stroke="#383836" stroke-width="10"/>
         <circle cx="165" cy="180" r="12" fill="#383836"/>
         <circle cx="235" cy="180" r="12" fill="#383836"/>
         <path d="M170 225 Q200 250 230 225" stroke="#383836" stroke-width="10" fill="none" stroke-linecap="round"/>`
      : `<rect x="70" y="70" width="260" height="260" fill="${bgHex}" stroke="#383836" stroke-width="10"/>`;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400">
    <rect width="400" height="400" fill="#faf5e6"/>
    ${art}
    <text x="200" y="365" font-family="sans-serif" font-size="28" font-weight="900" fill="#383836" text-anchor="middle">${label}</text>
  </svg>`;
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}

// 圖庫資料庫
const YELLOW_GALLERY = [
  { id: "y000", tag: "黃黃", rarity: "UR", quote: "黃黃本人很可愛喔！", src: "assets/images/yellow2.png" },
  { id: "y001", tag: "街景", rarity: "R", quote: "嘎哇嘎哇的", src: "assets/images/Dinosaur.jpg" },
  { id: "y002", tag: "街景", rarity: "R", quote: "不知道為什麼很醜", src: "assets/images/Dinosaur_ugly.jpg" },
  { id: "y003", tag: "物品", rarity: "R", quote: "很有格調", src: "assets/images/DickStart.jpg" },
  { id: "y004", tag: "街景", rarity: "R", quote: "應該是青蛙吧", src: "assets/images/Frog.jpg" },
  { id: "y005", tag: "交通", rarity: "SR", quote: "看起來很滑喔", src: "assets/images/CautionWetFloor.jpg" },
  { id: "y006", tag: "吉祥物", rarity: "SSR", quote: "這是什麼鬼地方啊！", src: "assets/images/香蕉魔人_社長ver.jpg" },
  { id: "y007", tag: "吉祥物", rarity: "SSR", quote: "露出馬腳", src: "assets/images/香蕉魔人_高夜嵐ver.png" },
  { id: "y008", tag: "物品", rarity: "SSR", quote: "2077", src: "assets/images/二零七七.png" },
  { id: "y009", tag: "吉祥物", rarity: "R", quote: "Mikey...", src: "assets/images/mikey.jpg" },
  { id: "y010", tag: "吉祥物", rarity: "R", quote: "Mikey啊...", src: "assets/images/mikey2.jpg" },
  { id: "y011", tag: "吉祥物", rarity: "SR", quote: "小巴...", src: "assets/images/usaki.jpg" },
  { id: "y012", tag: "物品", rarity: "R", quote: "古人色色", src: "assets/images/古人驚嘆號.jpg" },
  { id: "y013", tag: "物品", rarity: "R", quote: "奴才", src: "assets/images/奴才.jpg" },
  { id: "y014", tag: "食物", rarity: "R", quote: "我不知道為什麼拍這個", src: "assets/images/昏睡紅茶.jpg" },
  { id: "y015", tag: "食物", rarity: "R", quote: "炙燒稻禾壽司", src: "assets/images/炙燒稻禾壽司.jpg" },
  { id: "y016", tag: "食物", rarity: "R", quote: "酥皮濃湯", src: "assets/images/酥皮濃湯.jpg" },
  { id: "y017", tag: "物品", rarity: "R", quote: "海綿寶寶3Dver(這是社長拼的)", src: "assets/images/海綿寶寶3D.jpg" },
  { id: "y018", tag: "食物", rarity: "R", quote: "阿普嚕派！", src: "assets/images/蘋果派.jpg" },
  { id: "y019", tag: "物品", rarity: "SR", quote: "卑鄙的奴才", src: "assets/images/卑鄙的奴才.jpg" },
  { id: "y020", tag: "物品", rarity: "R", quote: "天上天下、唯我獨尊", src: "assets/images/釋迦如泥.jpg" },
  { id: "y021", tag: "物品", rarity: "R", quote: "螃蟹", src: "assets/images/螃蟹.jpg" },
  { id: "y022", tag: "吉祥物", rarity: "R", quote: "小金人", src: "assets/images/小金人in洗手台.jpg" },
  { id: "y023", tag: "吉祥物", rarity: "R", quote: "小金人in", src: "assets/images/小金人in櫃子.jpg" },
  { id: "y024", tag: "交通", rarity: "SSR", quote: "通學路", src: "assets/images/通學路.jpg" },
  { id: "y025", tag: "吉祥物", rarity: "SSR", quote: "應該是皮卡丘", src: "assets/images/皮卡丘.jpg" },
  { id: "y026", tag: "物品", rarity: "R", quote: "付款129", src: "assets/images/付款129.jpg" },
  { id: "y027", tag: "物品", rarity: "SR", quote: "屁屁咪包包", src: "assets/images/迷你夏.jpeg" },
  { id: "y028", tag: "吉祥物", rarity: "SR", quote: "憤怒的黃色小鳥", src: "assets/images/憤怒的黃色小鳥.jpg" },
  { id: "y029", tag: "網路", rarity: "SSR", quote: "我上課不專心、不在意是因為偷偷看你", src: "assets/images/黃氏兄弟.jpg" },
  { id: "y030", tag: "網路", rarity: "SR", quote: "終...？也是黃黃？", src: "assets/images/Endfield.png" },
  { id: "y031", tag: "吉祥物", rarity: "R", quote: "怎麼有人畫這麼邪惡的東西", src: "assets/images/米人腳臭圖.png" },
  { id: "y032", tag: "吉祥物", rarity: "SR", quote: "大甲米人-超絕尊榮黃金純享版", src: "assets/images/黃金米人.jpg" },
  { id: "y033", tag: "吉祥物", rarity: "SR", quote: "偷米人", src: "assets/images/偷米人.jpeg" },
  { id: "y034", tag: "食物", rarity: "SSR", quote: "以為是麵匡匡結果是麵黃黃", src: "assets/images/以為是麵匡匡結果是麵黃黃.jpeg" },
  { id: "y035", tag: "吉祥物", rarity: "R", quote: "我只是一隻鴨子", src: "assets/images/我只是一隻鴨子.jpeg" },
  { id: "y036", tag: "吉祥物", rarity: "SR", quote: "呱", src: "assets/images/呱.jpeg" },
  { id: "y037", tag: "食物", rarity: "SSR", quote: "海綿體", src: "assets/images/海綿體.jpeg" },
  { id: "y038", tag: "街景", rarity: "R", quote: "留一份黃黃", src: "assets/images/留一份黃黃.jpeg" },
  { id: "y039", tag: "網路", rarity: "SR", quote: "黃大謙", src: "assets/images/黃大謙.jpeg" },
  { id: "y040", tag: "食物", rarity: "R", quote: "黃牛壽喜燒", src: "assets/images/黃牛壽喜燒.jpeg" },
  { id: "y041", tag: "食物", rarity: "R", quote: "黃色粽子", src: "assets/images/黃色粽子.jpeg" },
  { id: "y042", tag: "物品", rarity: "SR", quote: "藍地黃虎旗", src: "assets/images/藍地黃虎旗.jpeg" },
  { id: "y043", tag: "食物", rarity: "R", quote: "鬆餅黃黃", src: "assets/images/鬆餅黃黃.jpeg" },
  { id: "y044", tag: "物品", rarity: "R", quote: "襪！黃黃", src: "assets/images/襪！黃黃.jpeg" },
];

const STORAGE_KEY = "yellow_unlocked_ids";   // 圖鑑永久解鎖紀錄（重置不會清空）
const ROUND_POOL_KEY = "yellow_round_drawn"; // 本輪已抽過紀錄（重置時只清這個）
const BRUSH_KEY = "yellow_brush_enabled";

// 圖鑑永久解鎖讀寫（之前不小心刪掉的兩個函式）
function getUnlockedIds() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

function saveUnlockedId(id) {
  const ids = getUnlockedIds();
  if (!ids.includes(id)) {
    ids.push(id);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
  }
}

// 本輪卡池已抽讀寫
function getRoundDrawnIds() {
  try {
    return JSON.parse(localStorage.getItem(ROUND_POOL_KEY)) || [];
  } catch {
    return [];
  }
}

function saveRoundDrawnId(id) {
  const ids = getRoundDrawnIds();
  if (!ids.includes(id)) {
    ids.push(id);
    localStorage.setItem(ROUND_POOL_KEY, JSON.stringify(ids));
  }
}
// 為 UR 卡片動態產生隨機分布的微小純實色粉鑽（不移動、交錯閃爍）
function applyUrDiamonds(containerEl, count = 38) {
  if (!containerEl) return;
  // 先清除舊的粉鑽（避免首頁重複抽卡或燈箱重複點開時越疊越多）
  containerEl.querySelectorAll(".ur-diamond").forEach((el) => el.remove());

  if (!containerEl.classList.contains("rarity-UR")) return;

  // 高對比純實色粉鑽色票（在金黃底色上最顯眼）
  const colors = ["#ff2a7a", "#ff5c93", "#d61c6c", "#00b4d8", "#9b30ff"];
  const frag = document.createDocumentFragment();

  for (let i = 0; i < count; i++) {
    const dot = document.createElement("span");
    dot.className = "ur-diamond";

    // 隨機位置（避開最邊緣 3% 內框）
    dot.style.top = `${3 + Math.random() * 94}%`;
    dot.style.left = `${3 + Math.random() * 94}%`;

    // 隨機極小尺寸（3px ~ 5px）
    const size = 3 + Math.floor(Math.random() * 3);
    dot.style.width = `${size}px`;
    dot.style.height = `${size}px`;

    // 隨機顏色、隨機閃爍週期與錯開延遲（避免整片同時亮暗）
    dot.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
    dot.style.setProperty("--dur", `${(0.7 + Math.random() * 1.1).toFixed(2)}s`);
    dot.style.setProperty("--delay", `-${(Math.random() * 2).toFixed(2)}s`);

    frag.appendChild(dot);
  }

  containerEl.appendChild(frag);
}
// 1. 首頁抽卡邏輯（本輪不重複 ＋ 3 秒翻轉 ＋ 重置保留圖鑑）
function initHomePage() {
  const drawBtn = document.getElementById("draw-btn");
  if (!drawBtn) return;

  const cardBox = document.getElementById("result-card");
  const cardRarity = document.getElementById("card-rarity");
  const cardTag = document.getElementById("card-tag");
  const cardImg = document.getElementById("card-img");
  const cardQuote = document.getElementById("card-quote");

  let isDrawing = false;

  function syncDrawButtonState() {
    const drawnIds = getRoundDrawnIds();
    const remaining = YELLOW_GALLERY.filter((item) => !drawnIds.includes(item.id));
    drawBtn.textContent = remaining.length === 0 ? "全部黃完（重置卡片）" : "來去黃黃";
  }
  syncDrawButtonState();

  drawBtn.addEventListener("click", () => {
    if (isDrawing) return;

    const drawnIds = getRoundDrawnIds();
    const pool = YELLOW_GALLERY.filter((item) => !drawnIds.includes(item.id));

    if (pool.length === 0) {
      localStorage.removeItem(ROUND_POOL_KEY);
      cardBox.className = "card-box";
      syncDrawButtonState();
      return;
    }

    isDrawing = true;
    drawBtn.disabled = true;
    drawBtn.textContent = "正在黃黃...";

    const picked = pool[Math.floor(Math.random() * pool.length)];

    cardRarity.textContent = "?";
    cardTag.textContent = "#???";
    cardImg.src = "";
    cardQuote.textContent = "？？？";
    cardBox.className = "card-box show flipping";

    setTimeout(() => {
      saveUnlockedId(picked.id);
      saveRoundDrawnId(picked.id);

      cardBox.className = `card-box show reveal-pop rarity-${picked.rarity}`;
      applyUrDiamonds(cardBox, 42); // 若為 UR 卡片自動撒上 42 顆隨機小粉鑽
      cardRarity.textContent = picked.rarity;
      cardTag.textContent = `#${picked.tag}`;
      cardImg.src = picked.src;
      cardImg.alt = picked.quote;
      cardQuote.textContent = picked.quote;

      isDrawing = false;
      drawBtn.disabled = false;
      syncDrawButtonState();
    }, 3000);
  });
}

// 2. 黃黃圖鑑瀑布流邏輯（支援照編號 / 稀有度 / 獲得順序 ＋ 正序 / 倒序切換）
function initGalleryPage() {
  const grid = document.getElementById("gallery-grid");
  if (!grid) return;

  const countBadge = document.getElementById("unlock-count");
  const filterBtns = document.querySelectorAll("#tag-filters .filter-btn");
  const sortBySelect = document.getElementById("sort-by");
  const sortDirBtn = document.getElementById("sort-dir");
  const modal = document.getElementById("img-modal");
  const modalBox = document.getElementById("modal-box");

  // 稀有度權重對照表（用於排序）
  const RARITY_RANK = { R: 1, SR: 2, SSR: 3, UR: 4 };

  let currentTag = "ALL";
  let sortBy = "id";     // "id"（編號） | "rarity"（稀有度） | "order"（獲得順序）
  let isAsc = true;      // true = 正序, false = 倒序

  function renderGallery() {
    const unlockedIds = getUnlockedIds();

    // 1. 先篩選目前標籤的「全部卡片」作為分母
    const categoryAllItems =
      currentTag === "ALL"
        ? YELLOW_GALLERY
        : YELLOW_GALLERY.filter((item) => item.tag === currentTag);

    // 2. 篩選出「已解鎖卡片」作為分子
    const unlockedItems = categoryAllItems.filter((item) =>
      unlockedIds.includes(item.id)
    );

    countBadge.textContent = `${unlockedItems.length} / ${categoryAllItems.length}`;
    grid.innerHTML = "";

    if (unlockedItems.length === 0) {
      grid.className = "";
      grid.innerHTML = `<div class="empty-state">還沒抽到黃黃，回首頁抽幾張。</div>`;
      return;
    }

    grid.className = "masonry-grid";

    // 3. 依照選擇的條件進行排序
    const sortedItems = [...unlockedItems].sort((a, b) => {
      let diff = 0;

      if (sortBy === "rarity") {
        // 正序：R -> SR -> SSR -> UR；若同稀有度則依編號排
        diff = (RARITY_RANK[a.rarity] || 0) - (RARITY_RANK[b.rarity] || 0);
        if (diff === 0) diff = a.id.localeCompare(b.id);
      } else if (sortBy === "order") {
        // 正序：最早抽到 -> 最新抽到（依 unlockedIds 陣列索引）
        diff = unlockedIds.indexOf(a.id) - unlockedIds.indexOf(b.id);
      } else {
        // 預設 "id" 正序：y00 -> y26
        diff = a.id.localeCompare(b.id);
      }

      return isAsc ? diff : -diff;
    });

    // 4. 渲染瀑布流卡片
    sortedItems.forEach((item) => {
      const card = document.createElement("article");
      card.className = `masonry-item rarity-${item.rarity}`;
      card.innerHTML = `
        <div class="card-header">
          <span class="badge-rarity"></span>
          <span class="badge-tag"></span>
        </div>
        <img />
        <p class="card-quote"></p>
      `;
      card.querySelector(".badge-rarity").textContent = item.rarity;
      card.querySelector(".badge-tag").textContent = `#${item.tag}`;
      card.querySelector("img").src = item.src;
      card.querySelector("img").alt = item.quote;
      card.querySelector(".card-quote").textContent = item.quote;
      card.addEventListener("click", () => {
        modalBox.className = `modal-card rarity-${item.rarity}`;
        applyUrDiamonds(modalBox, 48); // 大圖視窗撒上 48 顆隨機小粉鑽
        document.getElementById("modal-rarity").textContent = item.rarity;
        document.getElementById("modal-tag").textContent = `#${item.tag}`;
        document.getElementById("modal-img").src = item.src;
        document.getElementById("modal-quote").textContent = item.quote;
        modal.classList.add("open");
      });
      grid.appendChild(card);
      applyUrDiamonds(card, 32); // 圖鑑卡片撒上 32 顆隨機小粉鑽
    });
  }

  // 分類標籤點擊
  filterBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      filterBtns.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      currentTag = btn.dataset.tag;
      renderGallery();
    });
  });

  // 排序依據切換
  if (sortBySelect) {
    sortBySelect.addEventListener("change", (e) => {
      sortBy = e.target.value;
      renderGallery();
    });
  }

  // 正序 / 倒序切換
  if (sortDirBtn) {
    sortDirBtn.addEventListener("click", () => {
      isAsc = !isAsc;
      sortDirBtn.textContent = isAsc ? "正序 ↑" : "倒序 ↓";
      renderGallery();
    });
  }

  modal.addEventListener("click", (e) => {
    if (e.target === modal) modal.classList.remove("open");
  });

  renderGallery();
}

// 4. 全站黃色顏料游標軌跡
function initPaintTrail() {
  const canvas = document.getElementById("paint-canvas");
  const toggleBtn = document.getElementById("toggle-brush");
  if (!canvas) return;

  const ctx = canvas.getContext("2d");
  let enabled = localStorage.getItem(BRUSH_KEY) !== "off";
  const points = [];

  function updateBtnText() {
    if (toggleBtn) toggleBtn.textContent = `黃筆刷：${enabled ? "開" : "關"}`;
  }
  updateBtnText();

  if (toggleBtn) {
    toggleBtn.addEventListener("click", () => {
      enabled = !enabled;
      localStorage.setItem(BRUSH_KEY, enabled ? "on" : "off");
      updateBtnText();
      if (!enabled) {
        points.length = 0;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    });
  }

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  resize();
  window.addEventListener("resize", resize);

  function addPoint(x, y) {
    if (!enabled) return;
    points.push({ x, y, life: 1 });
  }

  window.addEventListener("mousemove", (e) => addPoint(e.clientX, e.clientY));
  window.addEventListener("touchmove", (e) => {
    if (e.touches[0]) addPoint(e.touches[0].clientX, e.touches[0].clientY);
  }, { passive: true });

  function animate() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    for (let i = points.length - 1; i >= 0; i--) {
      points[i].life -= 0.035;
      if (points[i].life <= 0) {
        points.splice(i, 1);
      }
    }

    if (points.length > 1) {
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      for (let i = 1; i < points.length; i++) {
        const p0 = points[i - 1];
        const p1 = points[i];
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.strokeStyle = "#ffe254";
        ctx.lineWidth = Math.max(2, p1.life * 18);
        ctx.stroke();
      }
    }

    requestAnimationFrame(animate);
  }
  animate();
}

document.addEventListener("DOMContentLoaded", async () => {
  initPaintTrail();
  if (window.YellowCloud?.configured && (document.getElementById("draw-btn") || document.getElementById("gallery-grid"))) {
    const button = document.getElementById("draw-btn");
    const notice = document.createElement("p");
    notice.className = "status-message";
    notice.setAttribute("role", "status");
    notice.textContent = "正在讀取黃黃圖庫…";
    document.querySelector("main").prepend(notice);
    if (button) button.disabled = true;
    let timer;
    try {
      const cards = await Promise.race([
        YellowCloud.gallery(),
        new Promise((_, reject) => { timer = setTimeout(() => reject(new Error("timeout")), 8000); }),
      ]);
      YELLOW_GALLERY.push(...cards);
      notice.remove();
      // 私人圖庫使用限時圖片網址；長時間開著網頁也定期更新網址。
      setInterval(async () => {
        try {
          const fresh = await YellowCloud.gallery();
          const replacements = new Map();
          for (const entry of YELLOW_GALLERY) {
            const updated = fresh.find(card => card.id === entry.id);
            if (updated) { replacements.set(entry.src, updated.src); entry.src = updated.src; }
          }
          document.querySelectorAll("img").forEach(img => {
            const next = replacements.get(img.getAttribute("src"));
            if (next) img.src = next;
          });
        } catch { /* 暫時離線時保留目前卡池 */ }
      }, 30 * 60 * 1000);
    } catch {
      notice.textContent = "新投稿圖庫暫時讀取不到，先玩原本的黃黃；稍後可重新整理。";
    } finally {
      clearTimeout(timer);
      if (button) button.disabled = false;
    }
  }
  initHomePage();
  initGalleryPage();
});
