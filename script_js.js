/* ==========================================================================
   《黃黃》GO YELLOW — 全站共用邏輯腳本（純原生 Vanilla JS）
   包含：
   1. 內建黃色圖庫資料庫（涵蓋 7 大分類與 R/SR/SSR/UR 稀有度，內建 SVG Data URI 範例圖，可直接替換為 assets/images/ 實體照片）
   2. localStorage 解鎖進度管理（只有首頁抽到過的圖片才會出現在 yellow.html）
   3. 首頁權重隨機抽卡機（UR 僅限「黃黃」原創角色本人）
   4. 圖鑑頁瀑布流（隨機顯示最多 10 張已解鎖圖片 + Tag 篩選 + 原生 Dialog 燈箱）
   5. 投稿頁 mailto: 信件生成器與一鍵複製
   6. 全站互動彩蛋：純實色 #ffe254 黃色顏料游標軌跡（HTML5 Canvas + 開關記憶）
   ========================================================================== */

(function () {
  "use strict";

  const STORAGE_KEYS = {
    UNLOCKED_IDS: "goyellow_unlocked_ids_v1",
    BRUSH_ENABLED: "goyellow_brush_enabled_v1"
  };

  const ADMIN_EMAIL = "goyellow.club@example.com";

  // 輔助函式：產生內建實色向量示意圖（方便本機直接預覽，日後可直接將 imageUrl 換成 "assets/images/y-001.jpg"）
  function makeSampleIllustration(emoji, label, bgHex) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="450" viewBox="0 0 600 450">
      <rect width="600" height="450" fill="${bgHex}"/>
      <circle cx="300" cy="195" r="110" fill="#faf5e6" stroke="#383836" stroke-width="8"/>
      <text x="300" y="225" font-size="110" text-anchor="middle" dominant-baseline="middle">${emoji}</text>
      <rect x="120" y="340" width="360" height="54" rx="10" fill="#383836"/>
      <text x="300" y="374" font-family="sans-serif" font-size="24" font-weight="bold" fill="#ffe254" text-anchor="middle">${label}</text>
    </svg>`;
    return "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(svg);
  }

  // 黃色圖庫資料庫（可持續擴充超過 50 張；UR 嚴格限定 tag === "黃黃"）
  const YELLOW_GALLERY = [
    {
      id: "Y-001",
      title: "深夜不睡覺的小黃計程車",
      tag: "交通",
      rarity: "R",
      imageUrl: makeSampleIllustration("🚕", "TAXI #001", "#ffe254"),
      comment: "不管幾點在路邊招手，它永遠散發著最耀眼的黃。"
    },
    {
      id: "Y-002",
      title: "完美弧度的熟成香蕉",
      tag: "食物",
      rarity: "R",
      imageUrl: makeSampleIllustration("🍌", "BANANA #002", "#ffd13b"),
      comment: "根據物理學，這根香蕉的黃度已經達到 99.8%。"
    },
    {
      id: "Y-003",
      title: "巷口五金行超大亮黃招牌",
      tag: "招牌",
      rarity: "R",
      imageUrl: makeSampleIllustration("🪧", "SIGNBOARD #003", "#ffe254"),
      comment: "方圓五百公尺內視線絕對無法逃離這塊招牌。"
    },
    {
      id: "Y-004",
      title: "排排站的施工三角錐小隊",
      tag: "交通",
      rarity: "SR",
      imageUrl: makeSampleIllustration("🚧", "CONE SQUAD #004", "#ffcf33"),
      comment: "它們正在開一場關於如何把整條街變黃的秘密會議。"
    },
    {
      id: "Y-005",
      title: "半熟流心太陽荷包蛋",
      tag: "食物",
      rarity: "SR",
      imageUrl: makeSampleIllustration("🍳", "SUNNY EGG #005", "#ffe254"),
      comment: "戳破蛋黃的那一瞬間，就是全宇宙最治癒的時刻。"
    },
    {
      id: "Y-006",
      title: "秋天的滿地銀杏地毯",
      tag: "街景",
      rarity: "SSR",
      imageUrl: makeSampleIllustration("🍂", "GINKGO STREET #006", "#ffd13b"),
      comment: "整條馬路彷彿被倒了一整桶黃色油漆，連空氣都是黃的。"
    },
    {
      id: "Y-007",
      title: "浴室沉思的經典橡皮小鴨",
      tag: "物品",
      rarity: "R",
      imageUrl: makeSampleIllustration("🦆", "RUBBER DUCK #007", "#ffe254"),
      comment: "捏下去會發出『啾』一聲，是工程師除錯的好夥伴。"
    },
    {
      id: "Y-008",
      title: "十萬伏特電氣老鼠剪影",
      tag: "吉祥物",
      rarity: "SSR",
      imageUrl: makeSampleIllustration("⚡", "YELLOW MASCOT #008", "#ffd13b"),
      comment: "說到黃色吉祥物，怎麼可能不想到這位電氣系前輩！"
    },
    {
      id: "Y-009",
      title: "寫滿待辦事項的黃色便利貼",
      tag: "物品",
      rarity: "R",
      imageUrl: makeSampleIllustration("🗒️", "STICKY NOTE #009", "#ffe254"),
      comment: "雖然事情一件都沒做完，但貼滿螢幕看起來很專業。"
    },
    {
      id: "Y-010",
      title: "濃郁系雙倍起司漢堡",
      tag: "食物",
      rarity: "SR",
      imageUrl: makeSampleIllustration("🧀", "DOUBLE CHEESE #010", "#ffd13b"),
      comment: "熱量是什麼？在融化的黃色起司面前不值一提。"
    },
    {
      id: "Y-011",
      title: "黃昏五點半的亮黃公寓外牆",
      tag: "街景",
      rarity: "R",
      imageUrl: makeSampleIllustration("🏢", "YELLOW WALL #011", "#ffe254"),
      comment: "夕陽打上去的時候，整棟房子會自動開啟發光模式。"
    },
    {
      id: "Y-012",
      title: "小心滑倒警告立牌",
      tag: "招牌",
      rarity: "SR",
      imageUrl: makeSampleIllustration("⚠️", "CAUTION SIGN #012", "#ffd13b"),
      comment: "它張開雙臂提醒你：地板很滑，而且我很黃。"
    },
    {
      id: "Y-013",
      title: "【原創角色】黃黃・初始覺醒型態",
      tag: "黃黃",
      rarity: "UR",
      imageUrl: makeSampleIllustration("👑", "UR：黃黃本人降臨", "#ffe254"),
      comment: "傳說中的 UR 黃黃本人現身！從「來去晃晃」誕生的終極存在！"
    },
    {
      id: "Y-014",
      title: "【原創角色】黃黃・發呆摸魚模式",
      tag: "黃黃",
      rarity: "UR",
      imageUrl: makeSampleIllustration("🌟", "UR：摸魚中的黃黃", "#ffd13b"),
      comment: "恭喜抽中 UR 黃黃！今天獲得了正大光明放空的祝福。"
    }
  ];

  // 稀有度權重設定（確保 UR 稀有度有抽卡驚喜感）
  const RARITY_WEIGHTS = {
    R: 50,
    SR: 30,
    SSR: 15,
    UR: 5
  };

  /* ========================================================================
     1. localStorage 狀態管理
     ======================================================================== */
  function getUnlockedIds() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.UNLOCKED_IDS);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function unlockImageId(id) {
    const current = getUnlockedIds();
    const isNew = !current.includes(id);
    if (isNew) {
      current.push(id);
      try {
        localStorage.setItem(STORAGE_KEYS.UNLOCKED_IDS, JSON.stringify(current));
      } catch (e) {
        // 忽略無痕模式儲存限制
      }
    }
    updateFooterProgress();
    return isNew;
  }

  function updateFooterProgress() {
    const footerEl = document.getElementById("footer-progress");
    if (!footerEl) return;
    const unlockedCount = getUnlockedIds().length;
    const totalCount = YELLOW_GALLERY.length;
    footerEl.textContent = `圖鑑已解鎖：${unlockedCount} / ${totalCount} 張`;
  }

  /* ========================================================================
     2. 首頁抽卡邏輯（index.html）
     ======================================================================== */
  function drawWeightedCard() {
    // 依稀有度權重決定本次目標稀有度
    const roll = Math.random() * 100;
    let targetRarity = "R";
    if (roll < RARITY_WEIGHTS.UR) {
      targetRarity = "UR";
    } else if (roll < RARITY_WEIGHTS.UR + RARITY_WEIGHTS.SSR) {
      targetRarity = "SSR";
    } else if (roll < RARITY_WEIGHTS.UR + RARITY_WEIGHTS.SSR + RARITY_WEIGHTS.SR) {
      targetRarity = "SR";
    }

    // 篩選出符合該稀有度的圖片池（確保 UR 只會抽到 tag === "黃黃"）
    let pool = YELLOW_GALLERY.filter((item) => {
      if (targetRarity === "UR") {
        return item.rarity === "UR" && item.tag === "黃黃";
      }
      return item.rarity === targetRarity;
    });

    if (pool.length === 0) {
      pool = YELLOW_GALLERY;
    }

    const randomIndex = Math.floor(Math.random() * pool.length);
    return pool[randomIndex];
  }

  function initHomePage() {
    const gachaBtn = document.getElementById("gacha-btn");
    const gachaAgainBtn = document.getElementById("gacha-again-btn");
    const placeholder = document.getElementById("gacha-placeholder");
    const resultCard = document.getElementById("gacha-result-card");
    const secondaryActions = document.getElementById("gacha-secondary-actions");

    if (!gachaBtn || !resultCard) return;

    function performGacha() {
      const card = drawWeightedCard();
      const isNew = unlockImageId(card.id);

      // 更新卡片資料與稀有度亮面屬性
      resultCard.setAttribute("data-rarity", card.rarity);

      const rarityBadge = document.getElementById("result-rarity");
      rarityBadge.textContent = card.rarity;
      rarityBadge.setAttribute("data-rarity", card.rarity);

      document.getElementById("result-id").textContent = `#${card.id}`;

      const newBadge = document.getElementById("result-new-badge");
      if (isNew) {
        newBadge.classList.remove("hidden");
      } else {
        newBadge.classList.add("hidden");
      }

      const imgEl = document.getElementById("result-image");
      imgEl.src = card.imageUrl;
      imgEl.alt = card.title;

      document.getElementById("result-tag").textContent = card.tag;
      document.getElementById("result-title").textContent = card.title;
      document.getElementById("result-comment").textContent = `「${card.comment}」`;

      // 切換顯示狀態
      placeholder.classList.add("hidden");
      resultCard.classList.remove("hidden");
      secondaryActions.classList.remove("hidden");
    }

    gachaBtn.addEventListener("click", performGacha);
    if (gachaAgainBtn) {
      gachaAgainBtn.addEventListener("click", performGacha);
    }
  }

  /* ========================================================================
     3. 黃黃圖鑑瀑布流（yellow.html）— 僅顯示抽到過的圖片，隨機最多 10 張
     ======================================================================== */
  function shuffleArray(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function initGalleryPage() {
    const gridEl = document.getElementById("masonry-grid");
    const emptyStateEl = document.getElementById("gallery-empty-state");
    const emptyTitleEl = document.getElementById("empty-state-title");
    const emptyDescEl = document.getElementById("empty-state-desc");
    const shuffleBtn = document.getElementById("shuffle-gallery-btn");
    const filterBtns = document.querySelectorAll(".filter-btn");
    const progressText = document.getElementById("gallery-progress-text");
    const progressFill = document.getElementById("gallery-progress-fill");
    const modal = document.getElementById("image-modal");
    const modalCloseBtn = document.getElementById("modal-close-btn");

    if (!gridEl) return;

    let currentTag = "全部";

    function updateGalleryProgress() {
      const unlockedCount = getUnlockedIds().length;
      const totalCount = YELLOW_GALLERY.length;
      const percent = totalCount > 0 ? Math.round((unlockedCount / totalCount) * 100) : 0;

      if (progressText) {
        progressText.textContent = `${unlockedCount} / ${totalCount} 張 (${percent}%)`;
      }
      if (progressFill) {
        progressFill.style.width = `${percent}%`;
      }
    }

    function openImageModal(item) {
      if (!modal) return;
      const wrapper = document.getElementById("modal-card-wrapper");
      wrapper.setAttribute("data-rarity", item.rarity);

      const rarityEl = document.getElementById("modal-rarity");
      rarityEl.textContent = item.rarity;
      rarityEl.setAttribute("data-rarity", item.rarity);

      document.getElementById("modal-id").textContent = `#${item.id}`;
      const imgEl = document.getElementById("modal-image");
      imgEl.src = item.imageUrl;
      imgEl.alt = item.title;

      document.getElementById("modal-tag").textContent = item.tag;
      document.getElementById("modal-title").textContent = item.title;
      document.getElementById("modal-comment").textContent = `「${item.comment}」`;

      if (typeof modal.showModal === "function") {
        modal.showModal();
      } else {
        modal.setAttribute("open", "");
      }
    }

    if (modalCloseBtn && modal) {
      modalCloseBtn.addEventListener("click", () => {
        modal.close();
      });
      modal.addEventListener("click", (e) => {
        if (e.target === modal) {
          modal.close();
        }
      });
    }

    function renderGallery() {
      updateGalleryProgress();
      const unlockedIds = getUnlockedIds();

      // 1. 僅保留「已抽到解鎖」的圖片
      let unlockedItems = YELLOW_GALLERY.filter((item) => unlockedIds.includes(item.id));

      // 2. 依標籤篩選
      if (currentTag !== "全部") {
        unlockedItems = unlockedItems.filter((item) => item.tag === currentTag);
      }

      // 3. 若無符合的已解鎖圖片，顯示空白提示狀態
      if (unlockedItems.length === 0) {
        gridEl.innerHTML = "";
        gridEl.classList.add("hidden");
        emptyStateEl.classList.remove("hidden");

        if (unlockedIds.length === 0) {
          emptyTitleEl.textContent = "這裡還沒有解鎖的黃黃！";
          emptyDescEl.textContent = "快回首頁按下「來去黃黃」抽卡，抽到的圖片就會自動收錄進圖鑑中。";
        } else {
          emptyTitleEl.textContent = `「${currentTag}」分類尚未解鎖任何圖片！`;
          emptyDescEl.textContent = "繼續回首頁抽卡，把這個分類的黃黃也收集齊全吧！";
        }
        return;
      }

      emptyStateEl.classList.add("hidden");
      gridEl.classList.remove("hidden");

      // 4. 隨機抽選最多 10 張展示
      const selectedItems = shuffleArray(unlockedItems).slice(0, 10);

      gridEl.innerHTML = "";
      selectedItems.forEach((item) => {
        const card = document.createElement("article");
        card.className = "masonry-item";
        card.setAttribute("data-rarity", item.rarity);
        card.setAttribute("tabindex", "0");
        card.setAttribute("role", "button");
        card.setAttribute("aria-label", `檢視 ${item.title}`);

        card.innerHTML = `
          <div class="masonry-item-top">
            <span class="rarity-badge" data-rarity="${item.rarity}">${item.rarity}</span>
            <span class="tag-pill">${item.tag}</span>
          </div>
          <div class="masonry-item-img">
            <img src="${item.imageUrl}" alt="${item.title}" loading="lazy">
          </div>
          <h2 class="masonry-item-title">${item.title}</h2>
          <p class="masonry-item-comment">「${item.comment}」</p>
        `;

        card.addEventListener("click", () => openImageModal(item));
        card.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            openImageModal(item);
          }
        });

        gridEl.appendChild(card);
      });
    }

    filterBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        filterBtns.forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        currentTag = btn.getAttribute("data-tag") || "全部";
        renderGallery();
      });
    });

    if (shuffleBtn) {
      shuffleBtn.addEventListener("click", renderGallery);
    }

    renderGallery();
  }

  /* ========================================================================
     4. 投稿頁（contribute.html）mailto 信件生成與一鍵複製
     ======================================================================== */
  function initContributePage() {
    const form = document.getElementById("contribute-form");
    const copyBtn = document.getElementById("copy-template-btn");
    const copyFeedback = document.getElementById("copy-feedback");

    function buildMailContent() {
      const name = (document.getElementById("contributor-name")?.value || "匿名黃友").trim();
      const tag = document.getElementById("image-tag")?.value || "物品";
      const title = (document.getElementById("image-title")?.value || "未命名黃黃").trim();
      const comment = (document.getElementById("image-comment")?.value || "這真的很黃！").trim();

      const subject = `[黃黃投稿] ${tag} - ${title}（by ${name}）`;
      const body = [
        "哈囉 黃黃研究所！我想投稿一張黃色圖片：",
        "",
        `• 投稿人暱稱：${name}`,
        `• 建議分類 Tag：${tag}`,
        `• 圖片名稱：${title}`,
        `• 一句無厘頭短評：${comment}`,
        "",
        "（※ 我已將黃色圖片夾帶在本次信件附件中！）"
      ].join("\n");

      return { subject, body };
    }

    if (form) {
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const { subject, body } = buildMailContent();
        const mailtoUrl = `mailto:${encodeURIComponent(ADMIN_EMAIL)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
        window.location.href = mailtoUrl;
      });
    }

    if (copyBtn) {
      copyBtn.addEventListener("click", () => {
        const { subject, body } = buildMailContent();
        const fullText = `收件信箱：${ADMIN_EMAIL}\n信件主旨：${subject}\n\n${body}`;

        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(fullText).then(() => {
            if (copyFeedback) copyFeedback.classList.remove("hidden");
          });
        } else {
          // 舊瀏覽器備援
          const tempInput = document.createElement("textarea");
          tempInput.value = fullText;
          document.body.appendChild(tempInput);
          tempInput.select();
          document.execCommand("copy");
          document.body.removeChild(tempInput);
          if (copyFeedback) copyFeedback.classList.remove("hidden");
        }
      });
    }
  }

  /* ========================================================================
     5. 全站互動彩蛋：純實色 #ffe254 黃色顏料游標軌跡（HTML5 Canvas）
     ======================================================================== */
  function initYellowPaintTrail() {
    const toggleBtn = document.getElementById("brush-toggle");
    let isEnabled = true;

    try {
      const saved = localStorage.getItem(STORAGE_KEYS.BRUSH_ENABLED);
      if (saved === "false") isEnabled = false;
    } catch (e) {
      // 忽略
    }

    // 建立全螢幕不擋點擊的 Canvas 畫布
    const canvas = document.createElement("canvas");
    canvas.id = "yellow-paint-canvas";
    canvas.setAttribute("aria-hidden", "true");
    Object.assign(canvas.style, {
      position: "fixed",
      top: "0",
      left: "0",
      width: "100vw",
      height: "100vh",
      pointerEvents: "none",
      zIndex: "9999"
    });
    document.body.appendChild(canvas);

    const ctx = canvas.getContext("2d");
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    window.addEventListener("resize", () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    });

    // 顏料筆觸點與飛濺實色圓點陣列
    const points = [];
    const splatters = [];
    const MAX_AGE = 28; // 軌跡存在幀數

    function updateToggleButtonUI() {
      if (!toggleBtn) return;
      toggleBtn.setAttribute("aria-pressed", String(isEnabled));
      toggleBtn.textContent = isEnabled ? "🎨 顏料：開" : "🎨 顏料：關";
    }

    if (toggleBtn) {
      updateToggleButtonUI();
      toggleBtn.addEventListener("click", () => {
        isEnabled = !isEnabled;
        updateToggleButtonUI();
        try {
          localStorage.setItem(STORAGE_KEYS.BRUSH_ENABLED, String(isEnabled));
        } catch (e) {
          // 忽略
        }
        if (!isEnabled) {
          points.length = 0;
          splatters.length = 0;
          ctx.clearRect(0, 0, width, height);
        }
      });
    }

    function addPaintPoint(x, y) {
      if (!isEnabled) return;

      const last = points[points.length - 1];
      let speed = 0;
      if (last) {
        const dx = x - last.x;
        const dy = y - last.y;
        speed = Math.hypot(dx, dy);
      }

      // 依移動速度微調筆刷粗細（像真實顏料刷）
      const radius = Math.max(6, Math.min(18, 16 - speed * 0.12));

      points.push({
        x,
        y,
        radius,
        age: 0
      });

      // 快速甩動游標時，隨機濺出純實色黃色小圓點
      if (speed > 18 && Math.random() < 0.35) {
        splatters.push({
          x: x + (Math.random() - 0.5) * 32,
          y: y + (Math.random() - 0.5) * 32,
          radius: 2 + Math.random() * 4,
          age: 0
        });
      }
    }

    window.addEventListener("mousemove", (e) => {
      addPaintPoint(e.clientX, e.clientY);
    }, { passive: true });

    window.addEventListener("touchmove", (e) => {
      if (e.touches && e.touches.length > 0) {
        addPaintPoint(e.touches[0].clientX, e.touches[0].clientY);
      }
    }, { passive: true });

    function renderLoop() {
      ctx.clearRect(0, 0, width, height);

      if (isEnabled) {
        // 1. 繪製連貫的純實色 #ffe254 顏料筆觸（嚴禁任何漸層）
        ctx.fillStyle = "#ffe254";
        ctx.strokeStyle = "#ffe254";
        ctx.lineCap = "round";
        ctx.lineJoin = "round";

        for (let i = 0; i < points.length; i++) {
          const p = points[i];
          const lifeRatio = 1 - p.age / MAX_AGE;
          const currentRadius = p.radius * lifeRatio;

          if (currentRadius > 0.5) {
            ctx.beginPath();
            ctx.arc(p.x, p.y, currentRadius, 0, Math.PI * 2);
            ctx.fill();

            if (i > 0) {
              const prev = points[i - 1];
              const dist = Math.hypot(p.x - prev.x, p.y - prev.y);
              if (dist < 80) {
                ctx.lineWidth = currentRadius * 2;
                ctx.beginPath();
                ctx.moveTo(prev.x, prev.y);
                ctx.lineTo(p.x, p.y);
                ctx.stroke();
              }
            }
          }
          p.age += 1;
        }

        // 2. 繪製飛濺的實色顏料小點
        for (let i = 0; i < splatters.length; i++) {
          const s = splatters[i];
          const lifeRatio = 1 - s.age / MAX_AGE;
          const r = s.radius * lifeRatio;
          if (r > 0.4) {
            ctx.beginPath();
            ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
            ctx.fill();
          }
          s.age += 1;
        }

        // 清除過期筆觸
        while (points.length > 0 && points[0].age >= MAX_AGE) {
          points.shift();
        }
        while (splatters.length > 0 && splatters[0].age >= MAX_AGE) {
          splatters.shift();
        }
      }

      requestAnimationFrame(renderLoop);
    }

    requestAnimationFrame(renderLoop);
  }

  /* ========================================================================
     全站啟動入口
     ======================================================================== */
  document.addEventListener("DOMContentLoaded", () => {
    updateFooterProgress();
    initYellowPaintTrail();

    const page = document.body.getAttribute("data-page");
    if (page === "home") {
      initHomePage();
    } else if (page === "gallery") {
      initGalleryPage();
    } else if (page === "contribute") {
      initContributePage();
    }
  });
})();