(() => {
  const login = document.getElementById("color-batch-login");
  const panel = document.getElementById("color-batch-panel");
  const fileInput = document.getElementById("color-batch-files");
  const runButton = document.getElementById("color-batch-run");
  const logoutButton = document.getElementById("color-batch-logout");
  const status = document.getElementById("color-batch-status");
  const results = document.getElementById("color-batch-results");

  function showPanel() {
    login.hidden = true;
    panel.hidden = false;
    logoutButton.hidden = false;
  }

  function showError(error) {
    status.classList.add("is-error");
    status.textContent = error.message || "操作失敗，請稍後重試。";
  }

  async function checkSession() {
    if (!window.YellowCloud.configured || !window.YellowCloud.hasSession()) return;
    try {
      await window.YellowCloud.checkAdmin();
      showPanel();
    } catch (error) {
      showError(error);
    }
  }

  login.addEventListener("submit", async event => {
    event.preventDefault();
    const submit = login.querySelector("button[type=submit]");
    submit.disabled = true;
    status.classList.remove("is-error");
    status.textContent = "正在驗證管理員…";
    try {
      await window.YellowCloud.login(
        document.getElementById("color-batch-email").value.trim(),
        document.getElementById("color-batch-password").value
      );
      status.textContent = "";
      showPanel();
    } catch (error) {
      showError(error);
    } finally {
      submit.disabled = false;
    }
  });

  logoutButton.addEventListener("click", async () => {
    try {
      await window.YellowCloud.logout();
      panel.hidden = true;
      logoutButton.hidden = true;
      login.hidden = false;
      status.classList.remove("is-error");
      status.textContent = "已登出。";
    } catch (error) {
      showError(error);
    }
  });

  runButton.addEventListener("click", async () => {
    const files = Array.from(fileInput.files || []).filter(file => file.type.startsWith("image/"));
    if (!files.length) {
      showError(new Error("請先選取包含圖片的本機資料夾。"));
      return;
    }

    runButton.disabled = true;
    status.classList.remove("is-error");
    results.hidden = true;
    status.textContent = "正在讀取圖庫…";
    try {
      const cards = await window.YellowCloud.gallery();
      const filesByName = new Map(files.map(file => [file.name.toLowerCase(), file]));
      const missing = [];
      const failed = [];
      let updated = 0;
      for (const card of cards) {
        const fileName = card.imagePath.split("/").pop();
        const file = filesByName.get(fileName.toLowerCase());
        if (!file) {
          missing.push(fileName);
          continue;
        }
        status.textContent = `正在分析並儲存 ${fileName}（${updated + 1} / ${cards.length}）…`;
        try {
          const analysis = await window.YellowColorAnalysis.analyzeFile(file);
          await window.YellowCloud.setColorAnalysis(card.id, analysis);
          updated++;
        } catch (error) {
          failed.push(`${fileName}：${error.message}`);
        }
      }

      status.textContent = `完成：已回填 ${updated} 張雲端圖片。`;
      const lines = [];
      if (missing.length) lines.push(`未找到本機檔案（${missing.length}）：${missing.join(", ")}`);
      if (failed.length) lines.push(`分析或儲存失敗（${failed.length}）：${failed.join("\n")}`);
      if (lines.length) {
        results.textContent = lines.join("\n\n");
        results.hidden = false;
      }
    } catch (error) {
      showError(error);
    } finally {
      runButton.disabled = false;
    }
  });

  if (!window.YellowCloud.configured) {
    showError(new Error("Supabase 尚未設定，無法使用資料回填工具。"));
    login.hidden = true;
  } else {
    void checkSession();
  }
})();
