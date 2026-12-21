/**
 * 物品清單頁（攻略本分章無框圖鑑）：資料在 data/items.js（window.ITEMS_DATA）
 */
document.addEventListener('DOMContentLoaded', () => {
  const list = document.getElementById('items-list');
  const empty = document.getElementById('items-empty');
  const search = document.getElementById('item-search');
  const filters = document.getElementById('item-filters');
  const detailWrap = document.getElementById('item-detail-wrap');
  const detail = document.getElementById('item-detail');
  const sections = (window.ITEMS_DATA && window.ITEMS_DATA.sections) || [];

  // 分類色標配色（攻略本分章）
  const PALETTE_LIST = [
    { accent: '#c2410c', soft: '#fff7ed', line: '#fed7aa' }, // 暖磚紅
    { accent: '#be123c', soft: '#fff1f2', line: '#fecdd3' }, // 莓紅
    { accent: '#15803d', soft: '#f0fdf4', line: '#bbf7d0' }, // 森林綠
    { accent: '#b91c1c', soft: '#fef2f2', line: '#fecaca' }, // 赤紅
    { accent: '#4338ca', soft: '#eef2ff', line: '#c7d2fe' }, // 藍紫
    { accent: '#a21caf', soft: '#fdf4ff', line: '#f5d0fe' }, // 紫紅
    { accent: '#b45309', soft: '#fffbeb', line: '#fde68a' }, // 琥珀金
    { accent: '#0f766e', soft: '#f0fdfa', line: '#99f6e4' }, // 青綠
    { accent: '#6d28d9', soft: '#f5f3ff', line: '#ddd6fe' }, // 靛紫
    { accent: '#0369a1', soft: '#f0f9ff', line: '#bae6fd' }, // 海洋藍
    { accent: '#334155', soft: '#f1f5f9', line: '#cbd5e1' }, // 鋼藍灰
    { accent: '#4d7c0f', soft: '#f7fee7', line: '#d9f99d' }, // 橄欖綠
    { accent: '#9a3412', soft: '#fff7ed', line: '#fed7aa' }, // 赭土褐
    { accent: '#047857', soft: '#ecfdf5', line: '#a7f3d0' }, // 翠綠
    { accent: '#9d174d', soft: '#fdf2f8', line: '#fbcfe8' }  // 玫瑰紫
  ];

  const TITLE_COLORS = {
    '精靈球': PALETTE_LIST[0],
    '回復與食用道具': PALETTE_LIST[1],
    '培育道具': PALETTE_LIST[2],
    '對戰攜帶道具': PALETTE_LIST[3],
    '進化道具': PALETTE_LIST[4],
    '超級進化石': PALETTE_LIST[5],
    'Z 純晶': PALETTE_LIST[6],
    '屬性寶石、碎片、隕石': PALETTE_LIST[7],
    '傳說與特殊寶可夢道具': PALETTE_LIST[8],
    '釣魚': PALETTE_LIST[9],
    '工具與裝置': PALETTE_LIST[10],
    '可製作的設施與配方材料': PALETTE_LIST[11],
    '雕塑、署名、建造用具': PALETTE_LIST[12],
    '貨幣、方塊、箱子、券': PALETTE_LIST[6],
    '食材與 Minecraft 一般物品': PALETTE_LIST[13],
    '收藏畫': PALETTE_LIST[14]
  };
  const EXTRA_COLOR = { accent: '#0e7490', soft: '#ecfeff', line: '#a5f3fc' };

  const getSectionColor = (sec, idx) => TITLE_COLORS[sec.title] || PALETTE_LIST[idx % PALETTE_LIST.length];

  let active = 'all';
  let selectedId = null;
  let currentQ = '';
  let visibleMap = new Map();
  let historyStack = [];

  // 右側固定詳情面板貼在導覽列下方，導覽列高度會隨螢幕寬度改變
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
  const extra = window.ITEMS_EXTRA || { items: {}, mods: [] };
  const extractedIcons = window.ITEM_ICONS || {};

  // 建立名稱反查圖示表（保留完整多圖層陣列，避免像寶可飯糰只顯示內餡圖層）
  const iconByName = new Map();
  [recipeData.items, extra.items].forEach(dict => {
    if (!dict) return;
    Object.values(dict).forEach(obj => {
      if (!obj || !obj.n || !obj.i || !obj.i.length) return;
      if (!iconByName.has(obj.n)) iconByName.set(obj.n, obj.i);
      const stripped = obj.n.replace(/（[^）]*）/g, '').trim();
      if (stripped && !iconByName.has(stripped)) iconByName.set(stripped, obj.i);
    });
  });

  // 繁簡／譯名差異別名對應
  const ICON_ALIAS_ID = {
    '遺跡硬幣大袋（81）': 'cobblemon:relic_coin_sack',
    '木棍': 'minecraft:stick',
    '粗銅': 'minecraft:raw_copper',
    '粗鐵': 'minecraft:raw_iron',
    '粗金': 'minecraft:raw_gold',
    '圓石': 'minecraft:cobblestone',
    '沙子': 'minecraft:sand',
    '末影珍珠': 'minecraft:ender_pearl',
    '單箱': 'minecraft:chest',
    '陷阱箱': 'minecraft:trapped_chest',
    '蜂蜜（蜂蜜瓶）': 'minecraft:honey_bottle',
    '牛奶桶': 'minecraft:milk_bucket',
    '空桶': 'minecraft:bucket',
    '麵粉': 'bakingdelight:wheat_flour',
    '火寶石': 'cobblemon:fire_gem',
    '水寶石': 'cobblemon:water_gem',
    '草寶石': 'cobblemon:grass_gem',
    '電寶石': 'cobblemon:electric_gem',
    '冰寶石': 'cobblemon:ice_gem',
    '毒寶石': 'cobblemon:poison_gem',
    '蟲寶石': 'cobblemon:bug_gem',
    '龍寶石': 'cobblemon:dragon_gem',
    '惡寶石': 'cobblemon:dark_gem',
    '鋼寶石': 'cobblemon:steel_gem',
    '空白 Z 純晶': 'mega_showdown:blank_z'
  };

  const getMainIcons = (name) => {
    const data = recipeData.recipes[name];
    if (data && data.list && data.list.length) {
      const out = recipeData.items[data.list[0].out];
      if (out && out.i && out.i.length) return out.i;
    }
    if (extractedIcons[name]) return [extractedIcons[name]];
    const aliasId = ICON_ALIAS_ID[name];
    if (aliasId) {
      const a = recipeData.items[aliasId] || (extra.items && extra.items[aliasId]);
      if (a && a.i && a.i.length) return a.i;
    }
    const stripped = name.replace(/（[^）]*）/g, '').trim();
    if (extractedIcons[stripped]) return [extractedIcons[stripped]];
    return iconByName.get(name) || iconByName.get(stripped) || [];
  };

  // ---- 其他模組的可合成物品：資料在 data/items-extra.js（自動產生，分批顯示避免手機卡頓） ----
  const BATCH = 60;
  let group = 'all';
  let limits = {};

  const alt = (ids) => ids.map(id => extra.items[id] && extra.items[id].n).filter(Boolean).join('／');

  // 由格子內容組出配方文字，供閱讀與搜尋
  const recipeText = (r) => {
    const count = new Map();
    r.cells.forEach((c, i) => { if (!c || !c.length) return; const n = alt(c); count.set(n, (count.get(n) || 0) + (r.nums ? r.nums[i] : 1)); });
    return `${r.label}：${[...count].map(([n, k]) => `${n}×${k}`).join('、')}${r.count > 1 ? ` → ${r.count} 個` : ''}`;
  };

  // 全站條目索引（支援從工作台點擊材料直接跳轉至主清單或其他可合成物品）
  const allCatalog = new Map();
  const linkByItemId = new Map();
  const linkByName = new Map();

  sections.forEach((sec, sIdx) => {
    const color = getSectionColor(sec, sIdx);
    sec.tables.forEach((table, tIdx) => {
      table.rows.forEach((r, rIdx) => {
        if (!r.some(c => c.trim())) return;
        const name = r[0] || '';
        const id = `m:${sIdx}:${tIdx}:${rIdx}`;
        const fields = [];
        let recipeLabel = '合成配方';
        let recipeRaw = '';
        table.headers.forEach((h, cIdx) => {
          if (cIdx === 0) return;
          const val = (r[cIdx] || '').trim();
          if (!val) return;
          if (h === '合成配方' || h === '材料') {
            recipeLabel = h;
            recipeRaw = r[cIdx];
          } else {
            fields.push({ label: h, text: r[cIdx] });
          }
        });
        const entry = {
          id,
          name,
          icons: getMainIcons(name),
          category: table.subtitle ? `${sec.title} · ${table.subtitle}` : sec.title,
          color,
          fields,
          recipeLabel,
          recipeRaw,
          notes: sec.notes || [],
          kind: 'main'
        };
        allCatalog.set(id, entry);

        const rd = recipeData.recipes[name];
        if (rd && rd.list) {
          rd.list.forEach(rec => { if (rec.out && !linkByItemId.has(rec.out)) linkByItemId.set(rec.out, id); });
        }
        const aliasId = ICON_ALIAS_ID[name];
        if (aliasId && !linkByItemId.has(aliasId)) linkByItemId.set(aliasId, id);
        if (name && !linkByName.has(name)) linkByName.set(name, id);
        const stripped = name.replace(/（[^）]*）/g, '').trim();
        if (stripped && !linkByName.has(stripped)) linkByName.set(stripped, id);
      });
    });
  });

  const extraItems = [];
  extra.mods.forEach(m => m.groups.forEach(g => g.items.forEach(it => {
    const listR = it.r.map(r => ({ ...r, out: r.o, count: r.count || 1 }));
    const texts = listR.map(recipeText);
    const outItem = listR[0] && extra.items[listR[0].out];
    const icons = (outItem && outItem.i && outItem.i.length) ? outItem.i : [];
    const uid = 'x:' + extraItems.length;
    const extraObj = {
      uid,
      mod: m.key,
      modTitle: m.title,
      group: g.title,
      n: it.n,
      icons,
      list: listR,
      texts,
      more: it.more,
      search: texts.join(' ').toLowerCase()
    };
    extraItems.push(extraObj);

    const entry = {
      id: uid,
      name: it.n,
      icons,
      category: `${m.title}｜${g.title}`,
      color: EXTRA_COLOR,
      fields: [],
      recipeLabel: '合成配方',
      extraObj,
      notes: ['此區依模組預設配方自動整理，取得方式與伺服器調整請以遊戲內 REI 顯示為準；沒有官方中文名稱的物品為本站翻譯，括號內是遊戲顯示的英文名。'],
      kind: 'extra'
    };
    allCatalog.set(uid, entry);

    listR.forEach(rec => { if (rec.out && !linkByItemId.has(rec.out)) linkByItemId.set(rec.out, uid); });
    if (it.n && !linkByName.has(it.n)) linkByName.set(it.n, uid);
  })));

  const resolveLink = (mcId, dict, currentEntryId) => {
    if (!mcId) return null;
    let target = linkByItemId.get(mcId) || null;
    if (!target && dict && dict[mcId] && dict[mcId].n) {
      const n = dict[mcId].n;
      const stripped = n.replace(/（[^）]*）/g, '').trim();
      target = linkByName.get(n) || linkByName.get(stripped) || null;
    }
    if (!target || target === currentEntryId) return null;
    return target;
  };

  const badge = (n) => n > 1 ? `<b class="mc-count">${n}</b>` : '';

  const slot = (ids, dict, interactive = false, currentEntryId = null) => {
    if (!ids || !ids.length) return '<span class="mc-slot"></span>';
    const candidates = ids.map(id => ({ id, it: dict[id], target: interactive ? resolveLink(id, dict, currentEntryId) : null })).filter(x => x.it);
    if (!candidates.length) return '<span class="mc-slot"></span>';
    const hasLink = candidates.some(x => x.target);
    const names = candidates.map(x => x.it.n).join('／') + (hasLink ? '（點擊查看）' : '');
    // 可替代的材料疊在同一格，由計時器輪流顯示；沒有圖示的物品顯示名稱第一個字
    const icons = candidates.map((x, i) => {
      const linkAttr = x.target ? ` data-link-target="${esc(x.target)}"` : '';
      const inner = x.it.i.length
        ? x.it.i.map(src => `<img src="${esc(src)}" alt="" loading="eager">`).join('')
        : `<span class="mc-noicon">${esc(x.it.n.charAt(0))}</span>`;
      return `<span class="mc-icon${i ? '' : ' on'}"${linkAttr}>${inner}</span>`;
    }).join('');
    return `<span class="mc-slot${hasLink ? ' is-link' : ''}" title="${esc(names)}">${icons}</span>`;
  };

  const recipe = (r, dict = recipeData.items, currentEntryId = null) => {
    // nums：同一格需要多個材料時（家具工作台）在格子右下角標數量
    const cells = r.cells.map((c, i) => r.nums
      ? `<span class="mc-out">${slot(c, dict, true, currentEntryId)}${badge(r.nums[i])}</span>`
      : slot(c, dict, true, currentEntryId)
    ).join('');
    const input = `<span class="${r.grid ? 'mc-grid' : 'mc-line'}">${cells}</span>`;
    return `<div class="mc-recipe"><span class="mc-label">${esc(r.label)}</span><div class="mc-body">${input}<span class="mc-arrow">➜</span>` +
      `<span class="mc-out">${slot([r.out], dict, false, currentEntryId)}${badge(r.count)}</span></div></div>`;
  };

  const buildRecipeHtml = (entry, q) => {
    if (entry.kind === 'extra') {
      const it = entry.extraObj;
      return `<div class="mc-list">${it.list.map(r => recipe(r, extra.items, entry.id)).join('')}</div>` +
        `<div class="mc-text">${it.texts.map(t => cell(t, q)).join('<br>')}${it.more ? `<br>另有 ${it.more} 種做法` : ''}</div>`;
    }
    const text = entry.recipeRaw;
    if (!text || !text.trim()) return '';
    const data = recipeData.recipes[entry.name];
    if (!data || data.text !== text) return `<div class="rei-detail-text">${cell(text, q)}</div>`;
    return `<div class="mc-list">${data.list.map(r => recipe(r, recipeData.items, entry.id)).join('')}</div><div class="mc-text">${cell(text, q)}</div>`;
  };

  const renderTile = (item, q) => {
    const selected = item.id === selectedId ? ' is-selected' : '';
    const iconEl = item.icons && item.icons.length
      ? `<span class="rei-icon">${item.icons.map(src => `<img src="${esc(src)}" alt="" loading="lazy">`).join('')}</span>`
      : '<span class="rei-icon"><span class="rei-icon-dot">·</span></span>';
    return `<button type="button" class="rei-tile${selected}" data-item-id="${esc(item.id)}" title="${esc(item.name)}">` +
      `${iconEl}<span class="rei-tile-name">${cell(item.name, q)}</span></button>`;
  };

  const renderDetail = (item, q) => {
    if (!item) return '<div class="rei-detail-empty">點選左側任一物品，即可查看完整出處與合成配方。</div>';
    const prev = historyStack.length ? historyStack[historyStack.length - 1] : null;
    const navHtml = prev
      ? `<div class="rei-detail-nav"><button type="button" class="rei-back-btn" data-detail-back>← 返回「${esc(prev.name)}」</button></div>`
      : '';
    const iconEl = item.icons && item.icons.length
      ? `<span class="rei-detail-icon">${item.icons.map(src => `<img src="${esc(src)}" alt="">`).join('')}</span>`
      : '';
    const fieldsHtml = item.fields.map(f =>
      `<div class="rei-detail-block"><div class="rei-detail-label">${esc(f.label)}</div><div class="rei-detail-text">${cell(f.text, q)}</div></div>`
    ).join('');
    const recipeHtml = buildRecipeHtml(item, q);
    const recipeBlock = recipeHtml
      ? `<div class="rei-detail-block"><div class="rei-detail-label">${esc(item.recipeLabel || '合成配方')}</div>${recipeHtml}</div>`
      : '';
    const notesBlock = item.notes && item.notes.length
      ? `<div class="rei-detail-note">${item.notes.map(n => esc(n)).join('<br>')}</div>`
      : '';
    return `
      ${navHtml}
      <div class="rei-detail-head">
        ${iconEl}
        <div class="rei-detail-title-wrap">
          <div class="rei-detail-cat">${esc(item.category)}</div>
          <h3 class="rei-detail-title">${cell(item.name, q)}</h3>
        </div>
        <button type="button" class="rei-detail-close" data-close-detail aria-label="關閉">✕</button>
      </div>
      ${fieldsHtml}
      ${recipeBlock}
      ${notesBlock}
    `;
  };

  const selectItem = (id, openMobile = false, clearHistory = true) => {
    const item = allCatalog.get(id);
    if (!item) return;
    if (clearHistory) historyStack = [];
    selectedId = id;
    list.querySelectorAll('.rei-tile.is-selected').forEach(el => el.classList.remove('is-selected'));
    const target = list.querySelector(`.rei-tile[data-item-id="${CSS.escape(id)}"]`);
    if (target) target.classList.add('is-selected');

    const c = item.color || EXTRA_COLOR;
    detailWrap.style.setProperty('--detail-accent', c.accent);
    detailWrap.style.setProperty('--detail-soft', c.soft);
    detailWrap.style.setProperty('--detail-line', c.line);

    detail.innerHTML = renderDetail(item, currentQ);
    detail.scrollTop = 0;
    if (openMobile && window.innerWidth <= 900) {
      detailWrap.classList.add('is-open');
    }
  };

  const closeDetailModal = () => detailWrap.classList.remove('is-open');

  // key：這一區塊的「載入更多」計數
  const extraBlock = (key, matched, q) => {
    if (!matched.length) return '';
    const shown = matched.slice(0, limits[key] || BATCH);
    const parts = [];
    shown.forEach(it => {
      const title = `${it.modTitle}｜${it.group}`;
      let part = parts.find(p => p.title === title);
      if (!part) parts.push(part = { title, items: [] });
      const entry = allCatalog.get(it.uid);
      visibleMap.set(entry.id, entry);
      part.items.push(entry);
    });
    const body = parts.map(p =>
      `<h3>${esc(p.title)}</h3><div class="rei-grid">${p.items.map(it => renderTile(it, q)).join('')}</div>`
    ).join('');
    const rest = matched.length - shown.length;
    const more = rest > 0 ? `<button type="button" class="items-more" data-more="${key}">載入更多（還有 ${rest} 項）</button>` : '';
    const style = `--sec-accent:${EXTRA_COLOR.accent};--sec-soft:${EXTRA_COLOR.soft};--sec-line:${EXTRA_COLOR.line};`;
    return `<section class="rei-section" style="${style}"><div class="rei-section-head"><h2>其他可合成物品</h2><span class="rei-sec-count">${matched.length}</span></div>${body}${more}</section>`;
  };

  setInterval(() => {
    document.querySelectorAll('.mc-slot').forEach(s => {
      if (s.children.length < 2) return;
      const i = Array.from(s.children).findIndex(c => c.classList.contains('on'));
      if (i < 0) return;
      s.children[i].classList.remove('on');
      s.children[(i + 1) % s.children.length].classList.add('on');
    });
  }, 1200);

  function render() {
    const q = search.value.trim().toLowerCase();
    currentQ = q;
    visibleMap = new Map();
    let html = '';

    // 搜尋時分兩輪：先列出「物品名稱」符合的，再列出只有出處或配方提到關鍵字的
    const has = (text) => text.toLowerCase().includes(q);
    // 名稱完全相同排最前，其次開頭相同
    const rank = (r) => { const n = r[0].toLowerCase(); return n === q ? 0 : n.startsWith(q) ? 1 : 2; };
    const nameHit = (r, titleHit) => titleHit || has(r[0]);

    const renderPass = (matches) => {
      let out = '';
      sections.forEach((sec, sIdx) => {
        if (active !== 'all' && active !== String(sIdx)) return;
        const titleHit = q && has(sec.title);
        const color = getSectionColor(sec, sIdx);
        let body = '';
        let secCount = 0;

        sec.tables.forEach((table, tIdx) => {
          const indexed = table.rows
            .map((r, rIdx) => ({ r, rIdx }))
            .filter(({ r }) => r.some(c => c.trim()) && matches(r, titleHit));
          if (!indexed.length) return;
          if (q) indexed.sort((a, b) => rank(a.r) - rank(b.r));
          secCount += indexed.length;

          const entries = indexed.map(({ rIdx }) => {
            const entry = allCatalog.get(`m:${sIdx}:${tIdx}:${rIdx}`);
            visibleMap.set(entry.id, entry);
            return entry;
          });

          if (table.subtitle) body += `<h3>${esc(table.subtitle)}</h3>`;
          body += `<div class="rei-grid">${entries.map(it => renderTile(it, q)).join('')}</div>`;
        });

        if (!body) return;
        const notes = q ? '' : (sec.notes || []).map(n => `<p class="items-note">${esc(n)}</p>`).join('');
        const style = `--sec-accent:${color.accent};--sec-soft:${color.soft};--sec-line:${color.line};`;
        out += `<section class="rei-section" style="${style}"><div class="rei-section-head"><h2>${esc(sec.title)}</h2><span class="rei-sec-count">${secCount}</span></div>${body}${notes}</section>`;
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
    const hasResults = Boolean(html);
    empty.style.display = hasResults ? 'none' : 'block';
    detailWrap.style.display = hasResults ? '' : 'none';

    if (hasResults) {
      if (!selectedId || !visibleMap.has(selectedId)) {
        selectedId = visibleMap.keys().next().value || null;
        historyStack = [];
      }
      if (selectedId) {
        selectItem(selectedId, false, false);
      } else {
        detail.innerHTML = renderDetail(null, q);
      }
    }
  }

  const tabButton = (attr, key, label, on, accent = '#15803d', showDot = false) =>
    `<button type="button" class="items-tab${on ? ' active' : ''}" style="--tab-accent:${accent}" ${attr}="${esc(key)}">` +
    `${showDot ? '<span class="items-tab-dot"></span>' : ''}${esc(label)}</button>`;

  function renderFilters() {
    let html = tabButton('data-cat', 'all', '全部', active === 'all', '#15803d', false) +
      sections.map((s, i) => tabButton('data-cat', String(i), s.title, active === String(i), getSectionColor(s, i).accent, true)).join('');
    if (extra.mods.length) {
      html += '<span class="items-filter-label">其他可合成物品（依模組）</span>' +
        extra.mods.map(m => tabButton('data-cat', 'x:' + m.key, `${m.title}（${m.groups.reduce((a, g) => a + g.items.length, 0)}）`, active === 'x:' + m.key, EXTRA_COLOR.accent, true)).join('');
      const mod = extra.mods.find(m => 'x:' + m.key === active);
      if (mod && mod.groups.length > 1) {
        html += '<span class="items-filter-label">細分類</span>' +
          [{ title: 'all' }].concat(mod.groups).map(g => tabButton('data-group', g.title, g.title === 'all' ? '全部' : g.title, g.title === group, EXTRA_COLOR.accent, false)).join('');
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
    historyStack = [];
    closeDetailModal();
    renderFilters();
    render();
  });

  list.addEventListener('click', (e) => {
    const moreBtn = e.target.closest('button[data-more]');
    if (moreBtn) {
      const key = moreBtn.getAttribute('data-more');
      limits[key] = (limits[key] || BATCH) + BATCH;
      render();
      return;
    }
    const tile = e.target.closest('button[data-item-id]');
    if (tile) {
      selectItem(tile.getAttribute('data-item-id'), true, true);
    }
  });

  detailWrap.addEventListener('click', (e) => {
    if (e.target.closest('[data-close-detail]')) {
      closeDetailModal();
      return;
    }
    if (e.target.closest('[data-detail-back]')) {
      const prev = historyStack.pop();
      if (prev) selectItem(prev.id, true, false);
      return;
    }
    const linkSlot = e.target.closest('.mc-slot.is-link');
    if (linkSlot) {
      const activeIcon = linkSlot.querySelector('.mc-icon.on[data-link-target]') || linkSlot.querySelector('.mc-icon[data-link-target]');
      const targetId = activeIcon && activeIcon.getAttribute('data-link-target');
      if (targetId && allCatalog.has(targetId)) {
        const cur = selectedId && allCatalog.get(selectedId);
        if (cur && cur.id !== targetId) historyStack.push(cur);
        selectItem(targetId, true, false);
      }
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeDetailModal();
  });

  search.addEventListener('input', () => { limits = {}; historyStack = []; closeDetailModal(); render(); });

  const q = new URLSearchParams(location.search).get('q');
  if (q) search.value = q;
  renderFilters();
  render();
});
