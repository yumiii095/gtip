/**
 * Cobblemon Donate View Logic
 */

document.addEventListener('DOMContentLoaded', async () => {
  const container = document.getElementById('donate-packages');
  const detailsContainer = document.getElementById('donate-details');
  const disclaimerEl = document.getElementById('donate-disclaimer');
  const contactEl = document.getElementById('donate-contact');
  const emptyState = document.getElementById('donate-empty');

  const donateData = await Core.loadJSON('donate', 'data/donate.json') || { packages: [] };

  if (disclaimerEl && donateData.disclaimer) {
    disclaimerEl.textContent = donateData.disclaimer;
  }
  if (contactEl && donateData.contactNote) {
    contactEl.textContent = donateData.contactNote;
  }

  const packages = donateData.packages || [];

  if (packages.length === 0) {
    if (emptyState) emptyState.style.display = 'block';
    return;
  }
  if (emptyState) emptyState.style.display = 'none';

  container.innerHTML = '';
  packages.forEach(pkg => {
    const card = document.createElement('div');
    card.className = 'card';
    card.style.display = 'flex';
    card.style.flexDirection = 'column';
    card.style.justifyContent = 'space-between';
    card.style.position = 'relative';

    const perksHTML = (pkg.perks || []).map(p => `
      <li style="display: flex; align-items: flex-start; gap: 0.5rem; margin-bottom: 0.45rem; font-size: 0.88rem; line-height: 1.55;">
        <span style="color: var(--primary); font-weight: bold; flex-shrink: 0;">✓</span>
        <span>${escapeHTML(p)}</span>
      </li>
    `).join('');

    card.innerHTML = `
      <div>
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem; gap: 0.5rem;">
          <h3 style="font-size: 1.25rem; font-weight: 800; color: var(--text-main);">${escapeHTML(pkg.name || '方案')}</h3>
        </div>
        <div style="font-size: 1.5rem; font-weight: 800; color: var(--primary-text); margin: 0.65rem 0;">
          ${escapeHTML(pkg.price || 'NT$ 0')}
        </div>
        ${pkg.description ? `<p style="font-size: 0.88rem; color: var(--text-muted); line-height: 1.55; margin-bottom: 1rem;">${escapeHTML(pkg.description)}</p>` : ''}
        <div style="border-top: 1px solid var(--border-color); padding-top: 1rem; margin-top: 1rem;">
          <div style="font-size: 0.85rem; font-weight: 700; color: var(--text-main); margin-bottom: 0.6rem;">包含特權：</div>
          <ul style="list-style: none; padding: 0;">${perksHTML}</ul>
        </div>
      </div>
    `;

    container.appendChild(card);
  });

  if (detailsContainer) {
    const sections = [];

    // 1. 全階級權益對照表
    if (Array.isArray(donateData.comparison) && donateData.comparison.length > 0) {
      const rows = donateData.comparison.map(row => `
        <tr>
          <td style="padding: 0.7rem 0.9rem; font-weight: 700; color: #334155; background: rgba(241, 245, 249, 0.55); border-bottom: 1px solid var(--border-color); white-space: nowrap;">${escapeHTML(row.item)}</td>
          <td style="padding: 0.7rem 0.9rem; color: #64748b; background: rgba(248, 250, 252, 0.45); border-bottom: 1px solid var(--border-color);">${escapeHTML(row.normal)}</td>
          <td style="padding: 0.7rem 0.9rem; color: #047857; background: rgba(236, 253, 245, 0.45); border-bottom: 1px solid var(--border-color); font-weight: 500;">${escapeHTML(row.super)}</td>
          <td style="padding: 0.7rem 0.9rem; color: #1d4ed8; background: rgba(239, 246, 255, 0.45); border-bottom: 1px solid var(--border-color); font-weight: 500;">${escapeHTML(row.hyper)}</td>
          <td style="padding: 0.7rem 0.9rem; color: #6d28d9; background: rgba(245, 243, 255, 0.5); border-bottom: 1px solid var(--border-color); font-weight: 600;">${escapeHTML(row.master)}</td>
        </tr>
      `).join('');

      sections.push(`
        <section class="card">
          <h2 style="font-size: 1.2rem; font-weight: 800; color: var(--text-main); margin-bottom: 1rem;">全階級權益一覽表</h2>
          <div style="overflow-x: auto;">
            <table style="width: 100%; border-collapse: collapse; font-size: 0.88rem; text-align: left;">
              <thead>
                <tr>
                  <th style="padding: 0.75rem 0.9rem; background: #e2e8f0; color: #1e293b; border-bottom: 2px solid #cbd5e1; white-space: nowrap;">項目</th>
                  <th style="padding: 0.75rem 0.9rem; background: #f1f5f9; color: #475569; border-bottom: 2px solid #cbd5e1; white-space: nowrap;">普通玩家</th>
                  <th style="padding: 0.75rem 0.9rem; background: #d1fae5; color: #065f46; border-bottom: 2px solid #6ee7b7; white-space: nowrap;">Super VIP</th>
                  <th style="padding: 0.75rem 0.9rem; background: #dbeafe; color: #1e40af; border-bottom: 2px solid #93c5fd; white-space: nowrap;">Hyper VIP</th>
                  <th style="padding: 0.75rem 0.9rem; background: #ede9fe; color: #5b21b6; border-bottom: 2px solid #c4b5fd; white-space: nowrap;">Master VIP</th>
                </tr>
              </thead>
              <tbody>${rows}</tbody>
            </table>
          </div>
        </section>
      `);
    }

    detailsContainer.innerHTML = sections.join('');
  }

  function escapeHTML(str) {
    return String(str).replace(/[&<>'"]/g, 
      tag => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[tag] || tag));
  }
});
