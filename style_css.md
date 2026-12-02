/* ==========================================================================
   《黃黃》GO YELLOW — 全站共用樣式表
   設計鐵律：
   1. 嚴禁任何色彩漸層（全站 100% 純實色色塊）
   2. 僅允許使用純 CSS 圓點印刷網點（Halftone Dots）與斜向純白亮面反光條
   3. 三大核心色票：#ffe254 (主色亮黃), #faf5e6 (燕麥暖白底), #383836 (暖炭灰)
   ========================================================================== */

:root {
  --color-primary: #ffe254;
  --color-bg: #faf5e6;
  --color-ink: #383836;
  --color-surface: #ffffff;
  --color-muted: #e8e2d0;

  /* 4 階稀有度實色定義 */
  --rarity-r-bg: #e8e2d0;
  --rarity-r-text: #383836;
  --rarity-sr-bg: #ffd13b;
  --rarity-sr-text: #383836;
  --rarity-ssr-bg: #ff9f1c;
  --rarity-ssr-text: #faf5e6;
  --rarity-ur-bg: #383836;
  --rarity-ur-text: #ffe254;

  --border-thick: 3px solid var(--color-ink);
  --border-thin: 2px solid var(--color-ink);
  --shadow-hard: 4px 4px 0px var(--color-ink);
  --shadow-hard-lg: 6px 6px 0px var(--color-ink);
  --radius-sm: 6px;
  --radius-md: 12px;
  --radius-pill: 999px;
}

*,
*::before,
*::after {
  box-sizing: border-box;
}

html,
body {
  margin: 0;
  padding: 0;
  background-color: var(--color-bg);
  color: var(--color-ink);
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans TC", "Microsoft JhengHei", sans-serif;
  line-height: 1.6;
  overflow-x: hidden;
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

img {
  max-width: 100%;
  height: auto;
  display: block;
}

a {
  color: inherit;
  text-decoration: none;
}

.hidden {
  display: none !important;
}

.container {
  width: 100%;
  max-width: 1080px;
  margin: 0 auto;
  padding: 0 20px;
}

.main-content {
  flex: 1;
  padding-top: 28px;
  padding-bottom: 56px;
}

/* ==========================================================================
   復古印刷圓點網點紋理（Halftone Dots - 非色彩漸層，純幾何點陣）
   ========================================================================== */
.halftone-box {
  background-color: var(--color-surface);
  background-image: radial-gradient(var(--color-ink) 1.15px, transparent 1.15px);
  background-size: 16px 16px;
}

.halftone-dark {
  background-color: var(--color-primary);
  background-image: radial-gradient(var(--color-ink) 1.5px, transparent 1.5px);
  background-size: 14px 14px;
}

/* ==========================================================================
   共用 Header 與導覽列
   ========================================================================== */
.site-header {
  background-color: var(--color-bg);
  border-bottom: var(--border-thick);
  position: sticky;
  top: 0;
  z-index: 50;
}

.header-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding-top: 14px;
  padding-bottom: 14px;
}

.brand-logo {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  font-weight: 900;
}

.brand-badge {
  background-color: var(--color-primary);
  color: var(--color-ink);
  border: var(--border-thick);
  box-shadow: 3px 3px 0px var(--color-ink);
  padding: 4px 12px;
  border-radius: var(--radius-sm);
  font-size: 1.25rem;
  letter-spacing: 1px;
}

.brand-sub {
  font-size: 0.85rem;
  font-weight: 800;
  letter-spacing: 1.5px;
}

.site-nav {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.nav-link {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 44px;
  padding: 6px 14px;
  font-weight: 700;
  font-size: 0.95rem;
  border: 2px solid transparent;
  border-radius: var(--radius-pill);
  transition: transform 0.1s ease, background-color 0.15s ease;
}

.nav-link:hover {
  background-color: var(--color-muted);
}

.nav-link.active {
  background-color: var(--color-primary);
  border: var(--border-thin);
  box-shadow: 2px 2px 0px var(--color-ink);
}

.btn-brush {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 44px;
  padding: 6px 12px;
  font-family: inherit;
  font-size: 0.88rem;
  font-weight: 800;
  background-color: var(--color-surface);
  color: var(--color-ink);
  border: var(--border-thin);
  border-radius: var(--radius-pill);
  box-shadow: 2px 2px 0px var(--color-ink);
  cursor: pointer;
}

.btn-brush[aria-pressed="true"] {
  background-color: var(--color-primary);
}

.btn-brush:active {
  transform: translate(2px, 2px);
  box-shadow: 0 0 0 var(--color-ink);
}

/* ==========================================================================
   通用實色按鈕系統（無漸層 + 物理按壓下沉手感）
   ========================================================================== */
.btn-primary-giant {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 240px;
  min-height: 68px;
  padding: 16px 40px;
  font-family: inherit;
  font-size: 1.65rem;
  font-weight: 900;
  letter-spacing: 3px;
  background-color: var(--color-primary);
  color: var(--color-ink);
  border: var(--border-thick);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-hard-lg);
  cursor: pointer;
  transition: transform 0.1s ease, box-shadow 0.1s ease;
}

.btn-primary-giant:hover {
  transform: translate(-1px, -1px);
  box-shadow: 7px 7px 0px var(--color-ink);
}

.btn-primary-giant:active {
  transform: translate(4px, 4px);
  box-shadow: 2px 2px 0px var(--color-ink);
}

.btn-primary-medium,
.btn-secondary,
.btn-outline {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 46px;
  padding: 10px 20px;
  font-family: inherit;
  font-size: 1rem;
  font-weight: 800;
  border: var(--border-thick);
  border-radius: var(--radius-sm);
  box-shadow: var(--shadow-hard);
  cursor: pointer;
  transition: transform 0.1s ease, box-shadow 0.1s ease;
}

.btn-primary-medium {
  background-color: var(--color-primary);
  color: var(--color-ink);
}

.btn-secondary {
  background-color: var(--color-primary);
  color: var(--color-ink);
}

.btn-outline {
  background-color: var(--color-surface);
  color: var(--color-ink);
}

.btn-primary-medium:active,
.btn-secondary:active,
.btn-outline:active {
  transform: translate(3px, 3px);
  box-shadow: 1px 1px 0px var(--color-ink);
}

.btn-full {
  width: 100%;
}

/* ==========================================================================
   首頁（index.html）Hero 抽卡機區塊
   ========================================================================== */
.hero-gacha {
  border: var(--border-thick);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-hard-lg);
  padding: 36px 24px;
  text-align: center;
  margin-bottom: 32px;
}

.hero-kicker {
  display: inline-block;
  background-color: var(--color-ink);
  color: var(--color-primary);
  font-size: 0.78rem;
  font-weight: 800;
  letter-spacing: 2px;
  padding: 4px 12px;
  border-radius: var(--radius-pill);
  margin: 0 0 12px 0;
}

.hero-title {
  font-size: 1.85rem;
  font-weight: 900;
  margin: 0 0 10px 0;
  background-color: var(--color-surface);
  display: inline-block;
  padding: 2px 10px;
}

.hero-desc {
  max-width: 540px;
  margin: 0 auto 24px auto;
  font-size: 1rem;
  font-weight: 600;
  background-color: var(--color-surface);
  padding: 4px 10px;
  border-radius: var(--radius-sm);
}

.cta-wrapper {
  display: flex;
  justify-content: center;
}

/* 抽卡結果展示舞台 */
.gacha-stage {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 20px;
}

.gacha-card {
  width: 100%;
  max-width: 440px;
  background-color: var(--color-surface);
  border: var(--border-thick);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-hard-lg);
  padding: 18px;
  position: relative;
  overflow: hidden;
}

/* 卡背未抽狀態 */
.card-back {
  min-height: 320px;
  display: flex;
  align-items: center;
  justify-content: center;
  text-align: center;
}

.card-back-inner {
  background-color: var(--color-surface);
  border: var(--border-thick);
  border-radius: var(--radius-md);
  padding: 24px 20px;
  box-shadow: var(--shadow-hard);
}

.mystery-mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 64px;
  height: 64px;
  font-size: 2.2rem;
  font-weight: 900;
  background-color: var(--color-primary);
  border: var(--border-thick);
  border-radius: 50%;
  margin-bottom: 12px;
}

.mystery-text {
  font-weight: 800;
  font-size: 1.05rem;
  margin: 0 0 6px 0;
}

.mystery-hint {
  font-size: 0.85rem;
  margin: 0;
  opacity: 0.85;
}

/* 卡片內部結構 */
.card-top-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}

.card-number {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-weight: 800;
  font-size: 0.9rem;
  background-color: var(--color-bg);
  border: var(--border-thin);
  padding: 2px 8px;
  border-radius: var(--radius-sm);
}

.new-badge {
  margin-left: auto;
  background-color: var(--color-primary);
  color: var(--color-ink);
  border: var(--border-thin);
  font-weight: 900;
  font-size: 0.78rem;
  padding: 2px 8px;
  border-radius: var(--radius-sm);
}

.card-figure {
  margin: 0 0 14px 0;
  border: var(--border-thin);
  border-radius: var(--radius-sm);
  overflow: hidden;
  background-color: var(--color-bg);
}

.card-figure img {
  width: 100%;
  height: auto;
  object-fit: contain;
}

.card-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 8px;
}

.tag-pill {
  display: inline-block;
  background-color: var(--color-primary);
  color: var(--color-ink);
  border: var(--border-thin);
  font-size: 0.82rem;
  font-weight: 800;
  padding: 2px 10px;
  border-radius: var(--radius-pill);
}

.card-title {
  font-size: 1.2rem;
  font-weight: 900;
  margin: 0;
}

.card-comment {
  margin: 0;
  padding: 10px 12px;
  background-color: var(--color-bg);
  border-left: 4px solid var(--color-ink);
  font-weight: 700;
  font-size: 0.98rem;
}

.secondary-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 12px;
}

/* ==========================================================================
   4 階稀有度實色徽章與「斜向純白亮面高光」特效（無彩虹漸層）
   ========================================================================== */
.rarity-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-weight: 900;
  font-size: 0.85rem;
  letter-spacing: 1px;
  padding: 3px 12px;
  border: var(--border-thin);
  border-radius: var(--radius-sm);
}

.rarity-badge[data-rarity="R"] {
  background-color: var(--rarity-r-bg);
  color: var(--rarity-r-text);
}

.rarity-badge[data-rarity="SR"] {
  background-color: var(--rarity-sr-bg);
  color: var(--rarity-sr-text);
}

.rarity-badge[data-rarity="SSR"] {
  background-color: var(--rarity-ssr-bg);
  color: var(--rarity-ssr-text);
}

.rarity-badge[data-rarity="UR"] {
  background-color: var(--rarity-ur-bg);
  color: var(--rarity-ur-text);
  border-color: var(--color-ink);
}

/* 卡片等級外框強化 */
[data-rarity="SSR"] {
  box-shadow: 5px 5px 0px var(--color-primary), 8px 8px 0px var(--color-ink);
}

[data-rarity="UR"] {
  background-color: var(--color-surface);
  background-image: radial-gradient(var(--color-primary) 2px, transparent 2px);
  background-size: 14px 14px;
  box-shadow: 5px 5px 0px var(--color-primary), 8px 8px 0px var(--color-ink);
}

/* 斜向純白亮面反光片（Glossy Foil Sheen - 純實色半透明斜條掃過） */
[data-rarity="SR"],
[data-rarity="SSR"],
[data-rarity="UR"] {
  position: relative;
  overflow: hidden;
}

[data-rarity="SR"]::after,
[data-rarity="SSR"]::after,
[data-rarity="UR"]::after {
  content: "";
  position: absolute;
  top: -20%;
  left: -130%;
  width: 45%;
  height: 150%;
  background-color: rgba(255, 255, 255, 0.45);
  transform: rotate(22deg);
  pointer-events: none;
}

/* SR：滑鼠移過時掃出一次亮面高光 */
[data-rarity="SR"]:hover::after {
  animation: glossy-sweep 0.75s ease-out forwards;
}

/* SSR：定期緩慢亮面反光 */
[data-rarity="SSR"]::after {
  background-color: rgba(255, 255, 255, 0.52);
  animation: glossy-sweep-loop 3.6s ease-in-out infinite;
}

/* UR（黃黃本人限定）：更明顯的高質感閃卡亮面掃光 */
[data-rarity="UR"]::after {
  width: 55%;
  background-color: rgba(255, 255, 255, 0.65);
  animation: glossy-sweep-loop 2.4s ease-in-out infinite;
}

@keyframes glossy-sweep {
  0% {
    left: -130%;
  }
  100% {
    left: 160%;
  }
}

@keyframes glossy-sweep-loop {
  0% {
    left: -130%;
  }
  35% {
    left: 160%;
  }
  100% {
    left: 160%;
  }
}

/* ==========================================================================
   黃黃圖鑑頁（yellow.html）控制列、進度條與瀑布流
   ========================================================================== */
.gallery-header,
.page-intro {
  border: var(--border-thick);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-hard);
  padding: 24px;
  margin-bottom: 28px;
}

.gallery-title-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 18px;
}

.page-title {
  font-size: 1.7rem;
  font-weight: 900;
  margin: 0 0 6px 0;
  background-color: var(--color-surface);
  display: inline-block;
  padding: 0 6px;
}

.page-subtitle {
  margin: 0;
  font-weight: 600;
  background-color: var(--color-surface);
  display: inline-block;
  padding: 2px 6px;
}

/* 實色進度條 */
.progress-panel {
  background-color: var(--color-surface);
  border: var(--border-thin);
  border-radius: var(--radius-sm);
  padding: 12px 14px;
  margin-bottom: 18px;
}

.progress-labels {
  display: flex;
  justify-content: space-between;
  font-size: 0.92rem;
  font-weight: 800;
  margin-bottom: 8px;
}

.progress-track {
  width: 100%;
  height: 16px;
  background-color: var(--color-bg);
  border: var(--border-thin);
  border-radius: var(--radius-pill);
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  background-color: var(--color-primary);
  border-right: var(--border-thin);
  transition: width 0.3s ease;
}

/* 7 大分類篩選按鈕列 */
.filter-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.filter-btn {
  min-height: 44px;
  padding: 6px 14px;
  font-family: inherit;
  font-size: 0.92rem;
  font-weight: 800;
  background-color: var(--color-surface);
  color: var(--color-ink);
  border: var(--border-thin);
  border-radius: var(--radius-pill);
  box-shadow: 2px 2px 0px var(--color-ink);
  cursor: pointer;
}

.filter-btn.active {
  background-color: var(--color-primary);
}

.filter-btn:active {
  transform: translate(2px, 2px);
  box-shadow: 0 0 0 var(--color-ink);
}

/* 空白未解鎖提示 */
.empty-state {
  padding: 20px 0;
}

.empty-box {
  border: var(--border-thick);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-hard);
  padding: 40px 24px;
  text-align: center;
}

.empty-icon {
  font-size: 2.5rem;
  margin: 0 0 8px 0;
}

.empty-box h2 {
  margin: 0 0 8px 0;
  background-color: var(--color-surface);
  display: inline-block;
  padding: 2px 10px;
}

.empty-box p {
  margin: 0 auto 20px auto;
  max-width: 440px;
  background-color: var(--color-surface);
  padding: 4px 10px;
}

/* Masonry 瀑布流（桌機 3 欄，保留原圖比例） */
.masonry-grid {
  column-count: 3;
  column-gap: 20px;
}

.masonry-item {
  break-inside: avoid;
  margin-bottom: 20px;
  background-color: var(--color-surface);
  border: var(--border-thick);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-hard);
  padding: 14px;
  cursor: pointer;
  transition: transform 0.12s ease;
}

.masonry-item:hover {
  transform: translateY(-3px);
}

.masonry-item-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}

.masonry-item-img {
  border: var(--border-thin);
  border-radius: var(--radius-sm);
  margin-bottom: 10px;
  overflow: hidden;
}

.masonry-item-title {
  font-size: 1.05rem;
  font-weight: 900;
  margin: 6px 0;
}

.masonry-item-comment {
  font-size: 0.9rem;
  margin: 0;
  color: var(--color-ink);
}

/* 原生 Dialog 大圖燈箱 */
.yellow-modal {
  border: none;
  background: transparent;
  padding: 16px;
  max-width: 520px;
  width: 100%;
}

.yellow-modal::backdrop {
  background-color: rgba(56, 56, 54, 0.72);
}

.modal-inner {
  background-color: var(--color-surface);
  border: var(--border-thick);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-hard-lg);
  padding: 20px;
}

.modal-top {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 14px;
}

.btn-close-modal {
  margin-left: auto;
  min-height: 44px;
  padding: 4px 12px;
  font-family: inherit;
  font-weight: 800;
  background-color: var(--color-primary);
  color: var(--color-ink);
  border: var(--border-thin);
  border-radius: var(--radius-sm);
  cursor: pointer;
}

.modal-figure {
  margin: 0 0 14px 0;
  border: var(--border-thin);
  border-radius: var(--radius-sm);
  overflow: hidden;
}

.modal-body .tag-pill {
  margin-bottom: 8px;
}

.modal-body .card-title {
  margin-bottom: 8px;
}

/* ==========================================================================
   投稿頁（contribute.html）雙欄排版與表單
   ========================================================================== */
.contribute-layout {
  display: grid;
  grid-template-columns: 1fr 1.15fr;
  gap: 24px;
  align-items: start;
}

.contribute-rules,
.contribute-form-card {
  background-color: var(--color-surface);
  border: var(--border-thick);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-hard);
  padding: 24px;
}

.section-heading {
  font-size: 1.3rem;
  font-weight: 900;
  margin: 0 0 16px 0;
  padding-bottom: 10px;
  border-bottom: var(--border-thin);
}

.rules-list {
  margin: 0 0 20px 0;
  padding-left: 20px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.tag-guide {
  display: inline-block;
  background-color: var(--color-primary);
  border: 1.5px solid var(--color-ink);
  border-radius: var(--radius-pill);
  padding: 1px 8px;
  font-size: 0.82rem;
  font-weight: 800;
  margin: 2px 2px 2px 0;
}

.direct-mail-box {
  background-color: var(--color-bg);
  border: var(--border-thin);
  border-radius: var(--radius-sm);
  padding: 14px;
}

.mail-label {
  font-size: 0.88rem;
  font-weight: 800;
  margin: 0 0 6px 0;
}

.email-code {
  display: block;
  background-color: var(--color-surface);
  border: var(--border-thin);
  padding: 8px 10px;
  border-radius: var(--radius-sm);
  font-weight: 800;
  margin-bottom: 12px;
  word-break: break-all;
}

.copy-feedback {
  margin: 10px 0 0 0;
  padding: 8px 10px;
  background-color: var(--color-primary);
  border: var(--border-thin);
  border-radius: var(--radius-sm);
  font-size: 0.88rem;
  font-weight: 800;
}

.yellow-form {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.form-group label {
  font-weight: 800;
  font-size: 0.95rem;
}

.form-group input,
.form-group select,
.form-group textarea {
  min-height: 44px;
  padding: 10px 12px;
  font-family: inherit;
  font-size: 1rem;
  color: var(--color-ink);
  background-color: var(--color-bg);
  border: var(--border-thin);
  border-radius: var(--radius-sm);
}

.form-group input:focus,
.form-group select:focus,
.form-group textarea:focus {
  outline: 3px solid var(--color-primary);
  background-color: var(--color-surface);
}

.form-note {
  margin: 0;
  font-size: 0.85rem;
  font-weight: 600;
  text-align: center;
}

/* ==========================================================================
   共用 Footer
   ========================================================================== */
.site-footer {
  background-color: var(--color-ink);
  color: var(--color-bg);
  padding: 18px 0;
  margin-top: auto;
}

.footer-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 0.9rem;
  font-weight: 700;
}

.footer-inner p {
  margin: 0;
}

.footer-progress {
  background-color: var(--color-primary);
  color: var(--color-ink);
  padding: 3px 12px;
  border-radius: var(--radius-pill);
  font-weight: 900;
}

/* ==========================================================================
   RWD 響應式斷點（@media max-width: 768px 手機版強制單欄）
   ========================================================================== */
@media (max-width: 768px) {
  .header-inner {
    flex-direction: column;
    align-items: flex-start;
  }

  .site-nav {
    width: 100%;
    justify-content: flex-start;
  }

  .hero-title {
    font-size: 1.45rem;
  }

  .btn-primary-giant {
    width: 100%;
    min-width: unset;
    font-size: 1.45rem;
  }

  .gallery-title-row {
    flex-direction: column;
    align-items: stretch;
  }

  /* 手機版強制單欄瀑布流 */
  .masonry-grid {
    column-count: 1;
  }

  /* 投稿頁手機版單欄堆疊 */
  .contribute-layout {
    grid-template-columns: 1fr;
  }
}