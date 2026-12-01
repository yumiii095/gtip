/**
 * 後台「物品清單」分頁：讀寫 data/items.js（window.ITEMS_DATA）
 * 需在 js/admin.js 之後載入。
 */
Object.assign(Admin, {
  expandedItemSections: new Set(),
  itemsSearchQuery: '',

  // 優先用未儲存的草稿；其次讀硬碟上最新的 data/items.js；最後用頁面載入時的版本
  async loadItemsData() {
    const valid = (d) => d && Array.isArray(d.sections);

    try {
      const cached = JSON.parse(localStorage.getItem('draft_items'));
      if (valid(cached)) return cached;
    } catch (e) {
      console.warn('Draft parse error:', e);
    }

    try {
      const res = await fetch('data/items.js?t=' + Date.now());
      if (res.ok) {
        const text = await res.text();
        const start = text.indexOf('{', text.indexOf('window.ITEMS_DATA'));
        const data = JSON.parse(text.slice(start, text.lastIndexOf('}') + 1));
        if (valid(data)) return data;
      }
    } catch (e) {
      // file:// 無法 fetch，或檔案被手動改成非 JSON 寫法
    }

    return valid(window.ITEMS_DATA) ? JSON.parse(JSON.stringify(window.ITEMS_DATA)) : null;
  },

  serializeItems(data) {
    return '// 物品清單資料（整理自 Oasis Wiki，items.html 使用；可在後台「物品清單」分頁編輯）\n' +
      'window.ITEMS_DATA = ' + JSON.stringify(data, null, 2) + ';\n';
  },

  saveItemsDraft() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    this.data.items.updatedAt = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    Core.saveDraft('items', this.data.items);
  },

  setupItemsPanel() {
    const list = document.getElementById('admin-items-list');
    const search = document.getElementById('admin-items-search');
    if (!list || !search) return;

    search.addEventListener('input', () => {
      this.itemsSearchQuery = search.value.trim().toLowerCase();
      this.renderItemsList();
    });

    list.addEventListener('input', (e) => this.handleItemInput(e.target));

    list.addEventListener('click', (e) => {
      const el = e.target.closest('[data-action]');
      if (el) this.handleItemAction(el);
    });

    this.renderItemsList();
  },

  renderItemsList() {
    const list = document.getElementById('admin-items-list');
    if (!list) return;

    if (!this.data.items) {
      list.innerHTML = '<div style="color: #b91c1c; padding: 1.5rem; text-align: center; border: 1px dashed #fca5a5; border-radius: var(--radius-md);">讀取不到 data/items.js，為避免覆蓋原檔案，目前無法編輯物品清單。</div>';
      return;
    }

    const q = this.itemsSearchQuery;
    const sections = this.data.items.sections;
    let html = '';

    sections.forEach((sec, s) => {
      const titleHit = q && sec.title.toLowerCase().includes(q);
      const matches = (row) => !q || titleHit || row.some(c => c.toLowerCase().includes(q));
      const hits = sec.tables.reduce((n, t) => n + t.rows.filter(matches).length, 0);
      if (q && !titleHit && !hits) return;

      const open = q ? true : this.expandedItemSections.has(sec);
      const total = sec.tables.reduce((n, t) => n + t.rows.length, 0);

      html += `
        <div class="cmd-accordion-group${open ? ' open' : ''}" data-s="${s}">
          <div class="cmd-accordion-header" data-action="toggle">
            <div class="cmd-accordion-meta">
              <strong class="item-sec-name">${escapeHTML(sec.title || '（未命名分類）')}</strong>
              <span class="cmd-count-badge">${total} 筆</span>
            </div>
            <div class="item-sec-tools">
              ${q ? '' : `
              <button type="button" class="btn btn-secondary btn-sm" data-action="sec-up" title="分類上移" ${s === 0 ? 'disabled' : ''}>↑</button>
              <button type="button" class="btn btn-secondary btn-sm" data-action="sec-down" title="分類下移" ${s === sections.length - 1 ? 'disabled' : ''}>↓</button>`}
              <button type="button" class="btn btn-danger btn-sm" data-action="sec-delete">刪除分類</button>
              <span class="cmd-chevron">▼</span>
            </div>
          </div>
          ${open ? `<div class="cmd-accordion-body">${this.renderItemSectionBody(sec, s, matches)}</div>` : ''}
        </div>`;
    });

    list.innerHTML = html || `<div style="color: var(--text-muted); padding: 1.5rem; text-align: center; border: 1px dashed var(--border-color); border-radius: var(--radius-md);">${q ? '找不到符合的物品。' : '目前沒有任何分類，點擊上方「＋ 新增分類」建立第一個。'}</div>`;
  },

  renderItemSectionBody(sec, s, matches) {
    const q = this.itemsSearchQuery;

    const tables = sec.tables.map((table, t) => {
      const cols = table.headers.length;
      const grid = `grid-template-columns: repeat(${cols}, minmax(0, 1fr)) 110px;`;

      const rows = table.rows.map((row, r) => {
        if (!matches(row)) return '';
        return `
          <div class="item-row" style="${grid}" data-t="${t}" data-r="${r}">
            ${table.headers.map((h, c) => `<textarea class="form-control item-cell" rows="1" data-field="cell" data-c="${c}" aria-label="${escapeAttr(h)}">${escapeHTML(row[c] || '')}</textarea>`).join('')}
            <div class="item-row-tools">
              ${q ? '' : `
              <button type="button" class="btn btn-secondary btn-sm" data-action="row-up" title="上移" ${r === 0 ? 'disabled' : ''}>↑</button>
              <button type="button" class="btn btn-secondary btn-sm" data-action="row-down" title="下移" ${r === table.rows.length - 1 ? 'disabled' : ''}>↓</button>`}
              <button type="button" class="btn btn-danger btn-sm" data-action="row-delete" title="刪除這筆">✕</button>
            </div>
          </div>`;
      }).join('');

      if (q && !rows) return '';

      return `
        <div class="item-table-block">
          <div class="item-table-top" data-t="${t}">
            <input type="text" class="form-control" data-field="subtitle" value="${escapeAttr(table.subtitle || '')}" placeholder="子標題（可留空）">
            <button type="button" class="btn btn-danger btn-sm" data-action="table-delete">刪除表格</button>
          </div>
          <div class="item-row item-row-head" style="${grid}" data-t="${t}">
            ${table.headers.map((h, c) => `<input type="text" class="form-control" data-field="header" data-c="${c}" value="${escapeAttr(h)}" title="欄位名稱">`).join('')}
            <span></span>
          </div>
          ${rows}
          ${q ? '' : `<button type="button" class="btn btn-secondary btn-sm" data-action="row-add" data-t="${t}">＋ 新增物品</button>`}
        </div>`;
    }).join('');

    return `
      <label class="form-label">分類名稱</label>
      <input type="text" class="form-control" data-field="title" value="${escapeAttr(sec.title)}">
      ${tables}
      ${q ? '' : `
      <button type="button" class="btn btn-secondary btn-sm" data-action="table-add" style="margin-top: 0.85rem;">＋ 新增子表格</button>
      <label class="form-label" style="margin-top: 1rem;">表格下方備註（每行一則，可留空）</label>
      <textarea class="form-control item-cell" rows="2" data-field="notes">${escapeHTML((sec.notes || []).join('\n'))}</textarea>`}`;
  },

  handleItemInput(el) {
    const field = el.getAttribute('data-field');
    const group = el.closest('[data-s]');
    if (!field || !group) return;

    const sec = this.data.items.sections[group.getAttribute('data-s')];
    const holder = el.closest('[data-t]');
    const table = holder ? sec.tables[holder.getAttribute('data-t')] : null;

    if (field === 'title') {
      sec.title = el.value;
      group.querySelector('.item-sec-name').textContent = el.value || '（未命名分類）';
    } else if (field === 'notes') {
      sec.notes = el.value.split('\n').map(s => s.trim()).filter(Boolean);
    } else if (field === 'subtitle') {
      table.subtitle = el.value;
    } else if (field === 'header') {
      table.headers[el.getAttribute('data-c')] = el.value;
    } else if (field === 'cell') {
      table.rows[holder.getAttribute('data-r')][el.getAttribute('data-c')] = el.value;
    }
    this.saveItemsDraft();
  },

  handleItemAction(el) {
    const action = el.getAttribute('data-action');
    const group = el.closest('[data-s]');
    if (!group) return;

    const sections = this.data.items.sections;
    const s = Number(group.getAttribute('data-s'));
    const sec = sections[s];

    if (action === 'toggle') {
      if (this.itemsSearchQuery) return; // 搜尋中一律展開
      if (!this.expandedItemSections.delete(sec)) this.expandedItemSections.add(sec);
      this.renderItemsList();
      return;
    }

    const holder = el.closest('[data-t]');
    const t = holder ? Number(holder.getAttribute('data-t')) : -1;
    const table = sec.tables[t];
    const r = holder && holder.hasAttribute('data-r') ? Number(holder.getAttribute('data-r')) : -1;
    const swap = (arr, a, b) => { [arr[a], arr[b]] = [arr[b], arr[a]]; };

    if (action === 'sec-up') {
      swap(sections, s, s - 1);
    } else if (action === 'sec-down') {
      swap(sections, s, s + 1);
    } else if (action === 'sec-delete') {
      if (!confirm(`確定刪除分類「${sec.title}」以及裡面所有物品嗎？`)) return;
      sections.splice(s, 1);
    } else if (action === 'table-add') {
      sec.tables.push({ subtitle: '', headers: ['物品', '出處／取得'], rows: [['', '']] });
    } else if (action === 'table-delete') {
      if (!confirm(`確定刪除這個表格（${table.rows.length} 筆）嗎？`)) return;
      sec.tables.splice(t, 1);
    } else if (action === 'row-add') {
      table.rows.push(table.headers.map(() => ''));
    } else if (action === 'row-up') {
      swap(table.rows, r, r - 1);
    } else if (action === 'row-down') {
      swap(table.rows, r, r + 1);
    } else if (action === 'row-delete') {
      const name = table.rows[r].join('').trim() ? table.rows[r][0] : '';
      if (name && !confirm(`確定刪除「${name}」這一筆嗎？`)) return;
      table.rows.splice(r, 1);
    } else {
      return;
    }

    this.saveItemsDraft();
    this.renderItemsList();

    if (action === 'row-add') {
      const added = document.querySelector(`#admin-items-list [data-s="${s}"] [data-t="${t}"][data-r="${table.rows.length - 1}"] textarea`);
      if (added) added.focus();
    }
  },

  addItemSection() {
    if (!this.data.items) return;
    const title = (prompt('請輸入新分類名稱：') || '').trim();
    if (!title) return;

    const sec = { title, tables: [{ subtitle: '', headers: ['物品', '出處／取得'], rows: [['', '']] }], notes: [] };
    this.data.items.sections.push(sec);
    this.expandedItemSections.add(sec);

    document.getElementById('admin-items-search').value = '';
    this.itemsSearchQuery = '';
    this.saveItemsDraft();
    this.renderItemsList();

    const el = document.querySelector(`#admin-items-list [data-s="${this.data.items.sections.length - 1}"]`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    Core.showToast(`已新增分類「${title}」`);
  },

  setAllItemSections(open) {
    if (!this.data.items) return;
    this.expandedItemSections = new Set(open ? this.data.items.sections : []);
    this.renderItemsList();
  }
});
