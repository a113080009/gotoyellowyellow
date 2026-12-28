// 收藏資格沿用本機紀錄；登入與評論作者權限由 Supabase RPC 驗證。
window.YellowComments = (() => {
  const fallback = 'assets/avatar-default.svg';
  const validId = id => /^(y[0-9]{3,}|cloud-[0-9a-f-]{36})$/.test(id);
  function remember(cardId) {
    const page = window.location.pathname.endsWith('/yellow.html') ? 'yellow.html' : 'index.html';
    try { sessionStorage.setItem('yellow_comment_return', JSON.stringify({ page, cardId })); } catch { /* 仍可登入 */ }
  }
  async function rpc(name, args) {
    const { data, error } = await (await YellowAccount.client()).rpc(name, args);
    if (error) throw new Error(['PGRST202', '42P01'].includes(error.code)
      ? '評論功能尚未完成設定，請管理員執行評論升級 SQL。' : '評論操作未完成，請稍後重試。');
    return data;
  }
  async function access(cardId) {
    const session = await YellowAccount.session();
    if (!session?.user) return { state: 'guest' };
    if (!YellowAccount.unlockedIds().includes(cardId)) return { state: 'locked' };
    return { state: 'ready', uid: session.user.id };
  }
  function mount(root, card, catalog = []) {
    if (!root || !validId(card.id)) return () => {};
    let alive = true, version = 0, busy = false, expanded = false, uid, rows = [];
    let subscription, draft;
    root.hidden = false; root.replaceChildren();
    const el = (tag, text, cls) => {
      const node = document.createElement(tag); if (text) node.textContent = text;
      if (cls) node.className = cls; return node;
    };
    const title = el('h2', '黃黃評論'), status = el('p', '', 'comments-status');
    status.setAttribute('role', 'status');
    const content = el('div'); root.append(title, status, content);
    const button = (label, fn, parent = content) => {
      const b = el('button', label, 'action-btn'); b.type = 'button';
      b.addEventListener('click', fn); parent.append(b); return b;
    };
    const profileLink = label => {
      const a = el('a', label, 'action-btn'); a.href = 'profile.html';
      a.addEventListener('click', () => remember(card.id)); content.append(a);
    };
    function render(profile) {
      content.replaceChildren();
      const list = el('div', '', 'comments-list'); content.append(list);
      if (!rows.length) list.append(el('p', '這個黃黃還沒有評論：（'));
      for (const row of (expanded ? rows : rows.slice(0, 3))) {
        const item = el('article', '', 'comment-item'), head = el('div', '', 'comment-author');
        const avatar = el('img'); avatar.src = fallback; avatar.alt = ''; avatar.loading = 'lazy';
        avatar.addEventListener('error', () => { if (!avatar.src.endsWith('avatar-default.svg')) avatar.src = fallback; });
        if (row.avatar_kind === 'card') avatar.src = catalog.find(c => c.id === row.avatar_card_id)?.src || fallback;
        if (row.avatar_kind === 'upload' && row.avatar_path) {
          YellowAccount.avatarUrl(row.avatar_path).then(src => { if (alive && avatar.isConnected) avatar.src = src; }).catch(() => {});
        }
        head.append(avatar, el('strong', row.nickname), el('small', row.user_id === uid ? '你' : ''));
        const body = el('p', row.body, 'comment-body'); item.append(head, body); list.append(item);
      }
      if (rows.length > 3) button(expanded ? '收起評論' : `查看全部評論（${rows.length}）`, () => { expanded = !expanded; render(profile); });
      if (!profile) { content.append(el('p', '先設定暱稱與頭像，就可以發表評論。')); profileLink('前往個人設定'); return; }
      const own = rows.find(row => row.user_id === uid), form = el('form', '', 'comment-form');
      const label = el('label', own ? '修改我的評論（最多 80 字）' : '我的評論（最多 80 字）');
      const input = el('textarea'); input.rows = 3; input.required = true; input.value = draft ?? own?.body ?? '';
      input.addEventListener('input', () => { draft = input.value; });
      label.append(input); form.append(label);
      const save = button(own ? '儲存修改' : '發表評論', () => {}, form); save.type = 'submit';
      const controls = disabled => form.querySelectorAll('button, textarea').forEach(node => { node.disabled = disabled; });
      async function mutate(remove) {
        if (busy || !alive) return;
        const body = input.value.trim();
        if (!remove && (!body || [...body].length > 80)) { status.textContent = '請填寫 1～80 字的評論。'; return; }
        busy = true; controls(true); status.textContent = remove ? '刪除中…' : '儲存中…';
        let saved = false;
        try {
          const gate = await access(card.id);
          if (gate.state !== 'ready' || gate.uid !== uid) throw new Error('登入或收藏狀態已改變，請重新整理評論。');
          await rpc(remove ? 'delete_yellow_comment' : 'save_yellow_comment', remove ? {p_card_id: card.id} : {p_card_id: card.id, p_body: body});
          saved = true;
          draft = undefined;
          await load(remove ? '已刪除評論。' : '已儲存評論。');
        } catch (error) { if (alive) status.textContent = saved ? '已儲存，但列表暫時讀取不到，請重新整理評論。' : error.message; }
        finally { busy = false; if (alive) controls(false); }
      }
      form.addEventListener('submit', e => { e.preventDefault(); void mutate(false); });
      if (own) button('刪除我的評論', () => { if (window.confirm('確定刪除這則評論？')) void mutate(true); }, form);
      content.append(form);
      button('重新整理評論', () => { if (!busy) void load(); });
    }
    async function load(message = '') {
      const current = ++version; status.textContent = '讀取黃黃評論…'; content.replaceChildren();
      try {
        const gate = await access(card.id);
        if (!alive || current !== version) return;
        if (gate.state === 'guest') {
          status.textContent = '登入後才可以評論與查看評論';
          button('使用 Google 登入', async () => {
            remember(card.id);
            try { await YellowAccount.login(); } catch (error) { if (alive) status.textContent = error.message; }
          }); return;
        }
        if (gate.state === 'locked') { status.textContent = '抽到這個黃黃後，即可查看或發表黃黃評論！'; return; }
        uid = gate.uid;
        const [comments, profile] = await Promise.all([rpc('list_yellow_comments', {p_card_id: card.id}), YellowAccount.profile()]);
        if (!alive || current !== version) return;
        rows = comments || []; status.textContent = message; render(profile);
      } catch (error) {
        if (!alive || current !== version) return;
        status.textContent = error.message; button('重新整理評論', () => void load());
      }
    }
    // auth 回呼只排程，不在 Supabase 的登入鎖內發出請求。
    YellowAccount.client().then(api => {
      if (!alive) return;
      subscription = api.auth.onAuthStateChange((event, session) => {
        // 同帳號切回分頁也可能收到 SIGNED_IN，避免洗掉正在輸入的草稿。
        if (event === 'SIGNED_IN' && session?.user?.id === uid) return;
        if (['SIGNED_OUT', 'SIGNED_IN', 'USER_UPDATED'].includes(event)) {
          draft = undefined;
          ++version; content.replaceChildren(); status.textContent = '正在更新登入狀態…';
          setTimeout(() => { if (alive) void load(); }, 0);
        }
      }).data.subscription;
    }).catch(() => {});
    void load();
    return () => { alive = false; version++; subscription?.unsubscribe(); root.hidden = true; root.replaceChildren(); };
  }
  return { mount, access };
})();
