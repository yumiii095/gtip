/**
 * 物品清單頁：資料在 data/items.js（window.ITEMS_DATA）
 */
document.addEventListener('DOMContentLoaded', () => {
  const list = document.getElementById('items-list');
  const empty = document.getElementById('items-empty');
  const search = document.getElementById('item-search');
  const filters = document.getElementById('item-filters');
  const sections = (window.ITEMS_DATA && window.ITEMS_DATA.sections) || [];

  let active = 'all';

  // 固定表頭要貼在導覽列下方，導覽列高度會隨螢幕寬度改變
  const header = document.querySelector('.site-header');
  const syncHeader = () => header && document.documentElement.style.setProperty('--header-h', header.offsetHeight + 'px');
  syncHeader();
  window.addEventListener('resize', syncHeader);

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>'"]/g, t => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[t]));

  // 標出關鍵字，並把 `指令` 顯示成程式碼樣式
  const cell = (text, q) => {
    let html;
    const i = q ? text.toLowerCase().indexOf(q) : -1;
    if (i >= 0) {
      html = esc(text.slice(0, i)) + '<mark>' + esc(text.slice(i, i + q.length)) + '</mark>' + esc(text.slice(i + q.length));
    } else {
      html = esc(text);
    }
    return html.replace(/`([^`]+)`/g, '<code>$1</code>');
  };

  // 合成配方圖：資料在 data/recipes.js；清單文字被改過就只顯示文字，避免圖文不符
  const recipeData = window.RECIPE_DATA || { items: {}, recipes: {} };

  const badge = (n) => n > 1 ? `<b class="mc-count">${n}</b>` : '';

  const slot = (ids, dict) => {
    if (!ids || !ids.length) return '<span class="mc-slot"></span>';
    const list = ids.map(id => dict[id]).filter(Boolean);
    const names = list.map(it => it.n).join('／');
    // 可替代的材料疊在同一格，由計時器輪流顯示；沒有圖示的物品顯示名稱第一個字
    const icons = list.map((it, i) => `<span class="mc-icon${i ? '' : ' on'}">${it.i.length ? it.i.map(src => `<img src="${esc(src)}" alt="" loading="eager">`).join('') : `<span class="mc-noicon">${esc(it.n.charAt(0))}</span>`}</span>`).join('');
    return `<span class="mc-slot" title="${esc(names)}">${icons}</span>`;
  };

  const recipe = (r, dict = recipeData.items) => {
    // nums：同一格需要多個材料時（家具工作台）在格子右下角標數量
    const cells = r.cells.map((c, i) => r.nums ? `<span class="mc-out">${slot(c, dict)}${badge(r.nums[i])}</span>` : slot(c, dict)).join('');
    const input = `<span class="${r.grid ? 'mc-grid' : 'mc-line'}">${cells}</span>`;
    return `<div class="mc-recipe"><span class="mc-label">${esc(r.label)}</span><div class="mc-body">${input}<span class="mc-arrow">➜</span>` +
      `<span class="mc-out">${slot([r.out], dict)}${badge(r.count)}</span></div></div>`;
  };

  const recipeCell = (name, text, q) => {
    const data = recipeData.recipes[name];
    if (!data || data.text !== text) return cell(text, q);
    return `<div class="mc-list">${data.list.map(r => recipe(r)).join('')}</div><div class="mc-text">${cell(text, q)}</div>`;
  };

  // ---- 其他模組的可合成物品：資料在 data/items-extra.js（自動產生，分批顯示避免手機卡頓） ----
  const extra = window.ITEMS_EXTRA || { items: {}, mods: [] };
  const BATCH = 40;
  let group = 'all';
  let limits = {};

  const alt = (ids) => ids.map(id => extra.items[id] && extra.items[id].n).filter(Boolean).join('／');

  // 由格子內容組出配方文字，供閱讀與搜尋
  const recipeText = (r) => {
    const count = new Map();
    r.cells.forEach((c, i) => { if (!c || !c.length) return; const n = alt(c); count.set(n, (count.get(n) || 0) + (r.nums ? r.nums[i] : 1)); });
    return `${r.label}：${[...count].map(([n, k]) => `${n}×${k}`).join('、')}${r.count > 1 ? ` → ${r.count} 個` : ''}`;
  };

  const extraItems = [];
  extra.mods.forEach(m => m.groups.forEach(g => g.items.forEach(it => {
    const list = it.r.map(r => ({ ...r, out: r.o, count: r.count || 1 }));
    const texts = list.map(recipeText);
    extraItems.push({ mod: m.key, modTitle: m.title, group: g.title, n: it.n, list, texts, more: it.more, search: texts.join(' ').toLowerCase() });
  })));

  const extraRow = (it, q) => `<tr><td>${cell(it.n, q)}</td><td><div class="mc-list">${it.list.map(r => recipe(r, extra.items)).join('')}</div>` +
    `<div class="mc-text">${it.texts.map(t => cell(t, q)).join('<br>')}${it.more ? `<br>另有 ${it.more} 種做法` : ''}</div></td></tr>`;

  // key：這一區塊的「載入更多」計數
  const extraBlock = (key, matched, q) => {
    if (!matched.length) return '';
    const shown = matched.slice(0, limits[key] || BATCH);
    const parts = [];
    shown.forEach(it => {
      const title = `${it.modTitle}｜${it.group}`;
      let part = parts.find(p => p.title === title);
      if (!part) parts.push(part = { title, rows: [] });
      part.rows.push(it);
    });
    const body = parts.map(p => `<h3>${esc(p.title)}</h3><div class="items-table-wrap"><table class="items-table items-table-extra"><thead><tr><th>物品</th><th>合成配方</th></tr></thead><tbody>` +
      p.rows.map(it => extraRow(it, q)).join('') + '</tbody></table></div>').join('');
    const rest = matched.length - shown.length;
    const more = rest > 0 ? `<button type="button" class="btn btn-secondary items-more" data-more="${key}">載入更多（還有 ${rest} 項）</button>` : '';
    return `<section class="card items-section"><h2>其他可合成物品（${matched.length}）</h2>${body}${more}` +
      '<p class="items-note">此區依模組預設配方自動整理，取得方式與伺服器調整請以遊戲內 REI 顯示為準；沒有官方中文名稱的物品為本站翻譯，括號內是遊戲顯示的英文名。</p></section>';
  };

  setInterval(() => {
    document.querySelectorAll('.mc-slot').forEach(s => {
      if (s.children.length < 2) return;
      const i = Array.from(s.children).findIndex(c => c.classList.contains('on'));
      s.children[i].classList.remove('on');
      s.children[(i + 1) % s.children.length].classList.add('on');
    });
  }, 1200);

  function render() {
    const q = search.value.trim().toLowerCase();
    let html = '';

    // 搜尋時分兩輪：先列出「物品名稱」符合的，再列出只有出處或配方提到關鍵字的
    const has = (text) => text.toLowerCase().includes(q);
    // 名稱完全相同排最前，其次開頭相同
    const rank = (r) => { const n = r[0].toLowerCase(); return n === q ? 0 : n.startsWith(q) ? 1 : 2; };
    const nameHit = (r, titleHit) => titleHit || has(r[0]);

    const renderPass = (matches) => {
      let out = '';
      sections.forEach((sec, idx) => {
        if (active !== 'all' && active !== String(idx)) return;
        // 分類名稱符合時整類顯示，否則只留符合的列
        const titleHit = q && has(sec.title);
        let body = '';

        sec.tables.forEach(table => {
          // 後台新增但還沒填內容的空白列不顯示
          const rows = table.rows.filter(r => r.some(c => c.trim()) && matches(r, titleHit));
          if (!rows.length) return;
          if (q) rows.sort((a, b) => rank(a) - rank(b));
          if (table.subtitle) body += `<h3>${esc(table.subtitle)}</h3>`;
          body += `<div class="items-table-wrap"><table class="items-table${table.headers.length > 2 ? ' items-table-wide' : ''}"><thead><tr>` +
            table.headers.map(h => `<th>${esc(h)}</th>`).join('') + '</tr></thead><tbody>' +
            rows.map(r => '<tr>' + r.map((c, i) => `<td>${table.headers[i] === '合成配方' || table.headers[i] === '材料' ? recipeCell(r[0], c, q) : cell(c, q)}</td>`).join('') + '</tr>').join('') +
            '</tbody></table></div>';
        });

        if (!body) return;
        const notes = q ? '' : (sec.notes || []).map(n => `<p class="items-note">${esc(n)}</p>`).join('');
        out += `<section class="card items-section"><h2>${esc(sec.title)}</h2>${body}${notes}</section>`;
      });
      return out;
    };

    // 其他模組：「全部」搜尋時或選了模組分類時才顯示
    const mod = active.startsWith('x:') ? active.slice(2) : null;
    const pool = extraItems.filter(it => mod ? it.mod === mod && (group === 'all' || it.group === group) : active === 'all');

    if (!q) {
      if (mod) {
        html = extraBlock('browse', pool, q);
      } else {
        html = renderPass(() => true);
        if (active === 'all' && extraItems.length) html += `<p class="items-divider">另有 ${extraItems.length.toLocaleString()} 項其他可合成物品，請點上方的模組分類瀏覽，或直接搜尋。</p>`;
      }
    } else {
      const inName = (it) => has(it.n);
      const rankName = (it) => rank([it.n]);
      html = renderPass(nameHit) + extraBlock('name', pool.filter(inName).sort((a, b) => rankName(a) - rankName(b)), q);
      const others = renderPass((r, titleHit) => !nameHit(r, titleHit) && r.some(has)) +
        extraBlock('mention', pool.filter(it => !inName(it) && it.search.includes(q)), q);
      if (others) html += `<p class="items-divider">以下是出處或配方中提到「${esc(search.value.trim())}」的物品</p>${others}`;
    }

    list.innerHTML = html;
    empty.style.display = html ? 'none' : 'block';
  }

  const button = (attr, key, label, on) => `<button type="button" class="btn btn-sm ${on ? 'btn-primary active' : 'btn-secondary'}" ${attr}="${esc(key)}">${esc(label)}</button>`;

  function renderFilters() {
    let html = [['all', '全部']].concat(sections.map((s, i) => [String(i), s.title]))
      .map(([key, label]) => button('data-cat', key, label, key === active)).join('');
    if (extra.mods.length) {
      html += '<span class="items-filter-label">其他可合成物品（依模組）</span>' +
        extra.mods.map(m => button('data-cat', 'x:' + m.key, `${m.title}（${m.groups.reduce((a, g) => a + g.items.length, 0)}）`, active === 'x:' + m.key)).join('');
      const mod = extra.mods.find(m => 'x:' + m.key === active);
      if (mod && mod.groups.length > 1) {
        html += '<span class="items-filter-label">細分類</span>' +
          [{ title: 'all' }].concat(mod.groups).map(g => button('data-group', g.title, g.title === 'all' ? '全部' : g.title, g.title === group)).join('');
      }
    }
    filters.innerHTML = html;
  }

  filters.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-cat], button[data-group]');
    if (!btn) return;
    if (btn.hasAttribute('data-cat')) {
      active = btn.getAttribute('data-cat');
      group = 'all';
    } else {
      group = btn.getAttribute('data-group');
    }
    limits = {};
    renderFilters();
    render();
  });

  list.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-more]');
    if (!btn) return;
    const key = btn.getAttribute('data-more');
    limits[key] = (limits[key] || BATCH) + BATCH;
    render();
  });

  search.addEventListener('input', () => { limits = {}; render(); });

  const q = new URLSearchParams(location.search).get('q');
  if (q) search.value = q;
  renderFilters();
  render();
});
