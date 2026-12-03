// 內建 SVG 佔位圖產生器（無外部圖檔時可直接顯示純實色圖卡，日後替換成 assets/images/xxx.jpg 即可）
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
  { id: "y00", tag: "黃黃", rarity: "UR", quote: "黃黃本人很可愛喔！", src: "assets/images/yellow2.png" },
  { id: "y01", tag: "街景", rarity: "R", quote: "嘎哇嘎哇的", src: "assets/images/Dinosaur.jpg" },
  { id: "y02", tag: "街景", rarity: "R", quote: "不知道為什麼很醜", src: "assets/images/Dinosaur_ugly.jpg" },
  { id: "y03", tag: "物品", rarity: "R", quote: "很有格調", src: "assets/images/DickStart.jpg" },
  { id: "y04", tag: "街景", rarity: "R", quote: "應該是青蛙吧", src: "assets/images/Frog.jpg" },
  { id: "y05", tag: "交通", rarity: "SR", quote: "看起來很滑喔", src: "assets/images/CautionWetFloor.jpg" },
  { id: "y06", tag: "吉祥物", rarity: "SSR", quote: "這是什麼鬼地方啊！", src: "assets/images/香蕉魔人_社長ver.jpg" },
  { id: "y07", tag: "吉祥物", rarity: "SSR", quote: "露出馬腳", src: "assets/images/香蕉魔人_高夜嵐ver.png" },
  { id: "y08", tag: "物品", rarity: "SSR", quote: "2077", src: "assets/images/二零七七.png" },
  { id: "y09", tag: "物品", rarity: "R", quote: "Mikey...", src: "assets/images/mikey.jpg" },
  { id: "y10", tag: "物品", rarity: "R", quote: "Mikey啊...", src: "assets/images/mikey2.jpg" },
  { id: "y11", tag: "物品", rarity: "R", quote: "小巴...", src: "assets/images/usaki.jpg" },
  { id: "y12", tag: "物品", rarity: "R", quote: "古人色色", src: "assets/images/古人驚嘆號.jpg" },
  { id: "y13", tag: "物品", rarity: "R", quote: "奴才", src: "assets/images/奴才.jpg" },
  { id: "y14", tag: "食物", rarity: "R", quote: "我不知道為什麼拍這個", src: "assets/images/昏睡紅茶.jpg" },
  { id: "y15", tag: "食物", rarity: "R", quote: "炙燒稻禾壽司", src: "assets/images/炙燒稻禾壽司.jpg" },
  { id: "y16", tag: "食物", rarity: "R", quote: "酥皮濃湯", src: "assets/images/酥皮濃湯.jpg" },
  { id: "y17", tag: "物品", rarity: "R", quote: "海綿寶寶3Dver(這是社長拼的)", src: "assets/images/海綿寶寶3D.jpg" },
  { id: "y18", tag: "食物", rarity: "R", quote: "阿普嚕派！", src: "assets/images/蘋果派.jpg" },
  { id: "y19", tag: "物品", rarity: "SR", quote: "卑鄙的奴才", src: "assets/images/卑鄙的奴才.jpg" },
  { id: "y20", tag: "物品", rarity: "SR", quote: "天上天下、唯我獨尊", src: "assets/images/釋迦如泥.jpg" },
  { id: "y21", tag: "物品", rarity: "SR", quote: "螃蟹", src: "assets/images/螃蟹.jpg" },
  { id: "y22", tag: "物品", rarity: "SR", quote: "小金人", src: "assets/images/小金人in洗手台.jpg" },
  { id: "y23", tag: "物品", rarity: "SR", quote: "小金人in", src: "assets/images/小金人in櫃子.jpg" },
  { id: "y24", tag: "交通", rarity: "SSR", quote: "通學路", src: "assets/images/通學路.jpg" },
  { id: "y25", tag: "物品", rarity: "SSR", quote: "應該是皮卡丘", src: "assets/images/皮卡丘.jpg" },
  { id: "y26", tag: "物品", rarity: "SR", quote: "付款129", src: "assets/images/付款129.jpg" },
];

const STORAGE_KEY = "yellow_unlocked_ids";
const BRUSH_KEY = "yellow_brush_enabled";
const OWNER_EMAIL = "lungo941025@gmail.com";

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

// 1. 首頁抽卡邏輯（不重複抽取 ＋ 10 秒 3D 翻轉蓄力揭曉）
function initHomePage() {
  const drawBtn = document.getElementById("draw-btn");
  if (!drawBtn) return;

  const cardBox = document.getElementById("result-card");
  const cardRarity = document.getElementById("card-rarity");
  const cardTag = document.getElementById("card-tag");
  const cardImg = document.getElementById("card-img");
  const cardQuote = document.getElementById("card-quote");

  let isDrawing = false;

  // 檢查是否全部抽完，更新按鈕文字
  function syncDrawButtonState() {
    const unlockedIds = getUnlockedIds();
    const remaining = YELLOW_GALLERY.filter((item) => !unlockedIds.includes(item.id));
    if (remaining.length === 0) {
      drawBtn.textContent = "全部黃完了（重置）";
    } else {
      drawBtn.textContent = "來去黃黃";
    }
  }
  syncDrawButtonState();

  drawBtn.addEventListener("click", () => {
    if (isDrawing) return;

    const unlockedIds = getUnlockedIds();
    const pool = YELLOW_GALLERY.filter((item) => !unlockedIds.includes(item.id));

    // 若全部抽完，點擊可重置紀錄重新來過
    if (pool.length === 0) {
      localStorage.removeItem(STORAGE_KEY);
      cardBox.className = "card-box";
      syncDrawButtonState();
      return;
    }

    isDrawing = true;
    drawBtn.disabled = true;
    drawBtn.textContent = "正在黃黃...";

    // 預先抽出結果（但 10 秒後才寫入畫面與圖鑑）
    const picked = pool[Math.floor(Math.random() * pool.length)];

    // 進入 10 秒卡背翻轉階段（隱藏正面資料，防偷看）
    cardRarity.textContent = "?";
    cardTag.textContent = "#???";
    cardImg.src = "";
    cardQuote.textContent = "？？？";
    cardBox.className = "card-box show flipping";

    // 第 10 秒（10000ms）定格亮出結果
    setTimeout(() => {
      saveUnlockedId(picked.id);

      cardBox.className = `card-box show reveal-pop rarity-${picked.rarity}`;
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

// 2. 黃黃圖鑑瀑布流邏輯（僅顯示已抽到圖片，每次隨機最多 10 張）
function initGalleryPage() {
  const grid = document.getElementById("gallery-grid");
  if (!grid) return;

  const countBadge = document.getElementById("unlock-count");
  const rerollBtn = document.getElementById("reroll-btn");
  const filterBtns = document.querySelectorAll(".filter-btn");
  const modal = document.getElementById("img-modal");
  const modalBox = document.getElementById("modal-box");

  let currentTag = "ALL";

  function renderGallery() {
    const unlockedIds = getUnlockedIds();
    countBadge.textContent = `${unlockedIds.length} / ${YELLOW_GALLERY.length}`;

    let unlockedItems = YELLOW_GALLERY.filter((item) => unlockedIds.includes(item.id));
    if (currentTag !== "ALL") {
      unlockedItems = unlockedItems.filter((item) => item.tag === currentTag);
    }

    grid.innerHTML = "";

    if (unlockedItems.length === 0) {
      grid.className = "";
      grid.innerHTML = `<div class="empty-state">還沒抽到黃黃，回首頁抽幾張。</div>`;
      return;
    }

    grid.className = "masonry-grid";

    const shuffled = [...unlockedItems].sort(() => Math.random() - 0.5).slice(0, 10);

    shuffled.forEach((item) => {
      const card = document.createElement("article");
      card.className = `masonry-item rarity-${item.rarity}`;
      card.innerHTML = `
        <div class="card-header">
          <span class="badge-rarity">${item.rarity}</span>
          <span class="badge-tag">#${item.tag}</span>
        </div>
        <img src="${item.src}" alt="${item.quote}" />
        <p class="card-quote">${item.quote}</p>
      `;
      card.addEventListener("click", () => {
        modalBox.className = `modal-card rarity-${item.rarity}`;
        document.getElementById("modal-rarity").textContent = item.rarity;
        document.getElementById("modal-tag").textContent = `#${item.tag}`;
        document.getElementById("modal-img").src = item.src;
        document.getElementById("modal-quote").textContent = item.quote;
        modal.classList.add("open");
      });
      grid.appendChild(card);
    });
  }

  filterBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      filterBtns.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      currentTag = btn.dataset.tag;
      renderGallery();
    });
  });

  rerollBtn.addEventListener("click", renderGallery);

  modal.addEventListener("click", (e) => {
    if (e.target === modal) modal.classList.remove("open");
  });

  renderGallery();
}

// 3. 投稿表單 mailto 邏輯
function initContributePage() {
  const form = document.getElementById("contribute-form");
  if (!form) return;

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = document.getElementById("sender-name").value.trim();
    const tag = document.getElementById("tag-select").value;
    const quote = document.getElementById("quote-input").value.trim();

    const subject = encodeURIComponent(`[來去黃黃投稿] #${tag} - ${name}`);
    const body = encodeURIComponent(`投稿人：${name}
分類：${tag}
短評：${quote}

（請記得附加黃色圖片檔）`);
    window.location.href = `mailto:${OWNER_EMAIL}?subject=${subject}&body=${body}`;
  });
}

// 4. 全站黃色顏料游標軌跡（純實色 #ffe254）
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

document.addEventListener("DOMContentLoaded", () => {
  initHomePage();
  initGalleryPage();
  initContributePage();
  initPaintTrail();
});