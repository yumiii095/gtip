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

  function render() {
    const q = search.value.trim().toLowerCase();
    let html = '';

    sections.forEach((sec, idx) => {
      if (active !== 'all' && active !== String(idx)) return;
      // 分類名稱符合時整類顯示，否則只留符合的列
      const titleHit = q && sec.title.toLowerCase().includes(q);
      let body = '';

      sec.tables.forEach(table => {
        // 後台新增但還沒填內容的空白列不顯示
        const rows = table.rows.filter(r => r.some(c => c.trim()) && (!q || titleHit || r.some(c => c.toLowerCase().includes(q))));
        if (!rows.length) return;
        if (table.subtitle) body += `<h3>${esc(table.subtitle)}</h3>`;
        body += '<div class="items-table-wrap"><table class="items-table"><thead><tr>' +
          table.headers.map(h => `<th>${esc(h)}</th>`).join('') + '</tr></thead><tbody>' +
          rows.map(r => '<tr>' + r.map(c => `<td>${cell(c, q)}</td>`).join('') + '</tr>').join('') +
          '</tbody></table></div>';
      });

      if (!body) return;
      const notes = q ? '' : (sec.notes || []).map(n => `<p class="items-note">${esc(n)}</p>`).join('');
      html += `<section class="card items-section"><h2>${esc(sec.title)}</h2>${body}${notes}</section>`;
    });

    list.innerHTML = html;
    empty.style.display = html ? 'none' : 'block';
  }

  filters.innerHTML = [['all', '全部']].concat(sections.map((s, i) => [String(i), s.title]))
    .map(([key, label]) => `<button type="button" class="btn btn-sm ${key === active ? 'btn-primary active' : 'btn-secondary'}" data-cat="${key}">${esc(label)}</button>`)
    .join('');

  filters.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-cat]');
    if (!btn) return;
    active = btn.getAttribute('data-cat');
    filters.querySelectorAll('button').forEach(b => {
      const on = b === btn;
      b.classList.toggle('btn-primary', on);
      b.classList.toggle('active', on);
      b.classList.toggle('btn-secondary', !on);
    });
    render();
  });

  search.addEventListener('input', render);

  const q = new URLSearchParams(location.search).get('q');
  if (q) search.value = q;
  render();
});
