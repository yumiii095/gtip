/**
 * Cobblemon Wiki - Core Utilities
 */

const Core = {
  // Load JSON with localStorage draft override (Admin only) & offline INITIAL_DATABASE fallback
  async loadJSON(key, defaultPath) {
    const isAdmin = window.location.pathname.includes('admin') || window.location.href.includes('admin');

    // 1. Only in Admin mode: check for user-edited unsaved drafts
    if (isAdmin) {
      const cached = localStorage.getItem('draft_' + key);
      if (cached) {
        try {
          return JSON.parse(cached);
        } catch (e) {
          console.warn('Draft parse error:', e);
        }
      }
    }

    // 2. If running on file:// or if fetch is blocked, prioritize window.INITIAL_DATABASE
    const isFileProtocol = window.location.protocol === 'file:';
    if (isFileProtocol && window.INITIAL_DATABASE && window.INITIAL_DATABASE[key]) {
      return window.INITIAL_DATABASE[key];
    }

    // 3. Attempt fetch (for Web / HTTP / HTTPS / Vercel)
    try {
      const res = await fetch(defaultPath + '?t=' + Date.now());
      if (res.ok) {
        return await res.json();
      }
    } catch (err) {
      // Fetch failed (e.g. offline or CORS on file://)
    }

    // 4. Reliable Fallback to INITIAL_DATABASE
    if (window.INITIAL_DATABASE && window.INITIAL_DATABASE[key]) {
      return window.INITIAL_DATABASE[key];
    }

    return null;
  },

  // 新手專區文字轉換（前台 beginner.html 與後台所見即所得編輯框共用同一套規則）
  renderRichText(str) {
    if (!str) return '';
    const esc = (s) => String(s || '').replace(/[&<>'"]/g,
      tag => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[tag] || tag));

    // 內容已含 HTML（例如螢光標記、圖片）：其餘維持原樣，只補上「冒號前的文字」自動粗體。
    // 冒號前有任何標籤（例如已手動加 <strong>）就不處理，避免重複加粗。
    if (/<(span|mark|a|strong|b|em|i|del|s|code|h2|h3|svg|div|p|ul|ol|li)[^>]*>/i.test(str)) {
      const ci = str.indexOf('：');
      if (ci > 0 && ci < 25) {
        const head = str.slice(0, ci);
        if (!/[<>]/.test(head)) {
          return `<strong>${head}：</strong>${str.slice(ci + 1)}`;
        }
      }
      return str;
    }

    let res = esc(str);
    // Colon label bolding (e.g., 草系：說明)
    const colonParts = res.split('：');
    if (colonParts.length > 1 && colonParts[0].length < 25) {
      res = `<strong>${colonParts[0]}：</strong>${colonParts.slice(1).join('：')}`;
    }
    // Markdown bold
    res = res.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
    // Markdown italic
    res = res.replace(/\*(.*?)\*/g, '<em>$1</em>');
    // Markdown strikethrough
    res = res.replace(/~~(.*?)~~/g, '<del>$1</del>');
    // Markdown highlight ==text==
    res = res.replace(/==(.*?)==/g, '<mark style="background:#fef08a; padding:2px 5px; border-radius:4px;">$1</mark>');
    // Markdown keys [W] -> 3D keycap
    res = res.replace(/\[([A-Za-z0-9\s\/\+\-]+)\]/g, '<span class="keycap" style="min-width:24px; height:24px; font-size:0.8rem; padding:0 6px;">$1</span>');
    // Command code formatting（(?<!<) 避開 </strong> 等結尾標籤裡的斜線，否則 /strong 會被當成指令）
    res = res.replace(/((?<!<)\/[a-zA-Z0-9_-]+(\s+\[.*?\]|\s+&lt;.*?&gt;)?)/g, '<code>$1</code>');
    return res;
  },

  saveDraft(key, data) {
    localStorage.setItem('draft_' + key, JSON.stringify(data));
  },

  clearDrafts() {
    ['config', 'announcements', 'commands', 'pokemon', 'poke', 'guides', 'donate', 'items'].forEach(k => {
      localStorage.removeItem('draft_' + k);
    });
  },

  copyText(text, successMsg = '已複製到剪貼簿！') {
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(() => {
        Core.showToast(successMsg);
      }).catch(() => {
        Core.fallbackCopy(text, successMsg);
      });
    } else {
      Core.fallbackCopy(text, successMsg);
    }
  },

  fallbackCopy(text, successMsg) {
    const input = document.createElement('textarea');
    input.value = text;
    input.style.position = 'fixed';
    input.style.opacity = '0';
    document.body.appendChild(input);
    input.select();
    try {
      document.execCommand('copy');
      Core.showToast(successMsg);
    } catch (err) {
      alert('複製失敗，請手動複製：' + text);
    }
    document.body.removeChild(input);
  },

  showToast(message) {
    let toast = document.getElementById('site-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'site-toast';
      toast.className = 'toast';
      document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => {
      toast.classList.remove('show');
    }, 2400);
  },

  async setupCommonUI() {
    const config = await Core.loadJSON('config', 'data/config.json');
    if (config && config.serverName) {
      document.querySelectorAll('.server-name-target').forEach(el => {
        if (el.textContent !== config.serverName) {
          el.textContent = config.serverName;
        }
      });
    }

    // Clean URLs handling: On web/Vercel (http/https), strip .html from navigation links
    const isWeb = window.location.protocol.startsWith('http');
    if (isWeb) {
      document.querySelectorAll('a[href]').forEach(a => {
        const href = a.getAttribute('href');
        if (href && href.endsWith('.html') && !href.startsWith('http') && !href.startsWith('//')) {
          if (href === 'index.html') {
            a.setAttribute('href', './');
          } else {
            a.setAttribute('href', href.replace(/\.html$/, ''));
          }
        }
      });
    }

    // Highlight active nav item
    const rawPath = window.location.pathname.split('/').pop() || '';
    const currentRoute = rawPath.replace(/\.html$/, '');

    document.querySelectorAll('.nav-links a').forEach(link => {
      const href = link.getAttribute('href') || '';
      const cleanHref = href.split('/').pop().replace(/\.html$/, '');
      if (cleanHref === currentRoute || (currentRoute === '' && (cleanHref === '' || cleanHref === 'index'))) {
        if (!link.classList.contains('active')) {
          link.classList.add('active');
        }
      }
    });
  }
};

document.addEventListener('DOMContentLoaded', () => {
  Core.setupCommonUI();
});

// 隱藏入口：連點頁尾版權文字 5 次開啟屬性相剋計算機（兩次點擊間隔超過 2 秒就重新計算）
(function setupHiddenTypeChart() {
  const NEEDED = 5;
  const MAX_GAP_MS = 2000;
  document.addEventListener('DOMContentLoaded', () => {
    const text = Array.from(document.querySelectorAll('.site-footer p')).find(p => p.textContent.includes('©'));
    if (!text) return;
    text.style.userSelect = 'none';
    let count = 0;
    let last = 0;
    text.addEventListener('click', () => {
      const now = Date.now();
      count = now - last > MAX_GAP_MS ? 1 : count + 1;
      last = now;
      if (count >= NEEDED) {
        count = 0;
        window.location.href = window.location.protocol.startsWith('http') ? 'type-chart' : 'type-chart.html';
      }
    });
  });
})();

// 搜尋欄清除鍵：有輸入文字時右側出現 ✕（首頁全站搜尋有自己的清除鍵）
(function setupSearchClear() {
  document.addEventListener('DOMContentLoaded', () => {
    ['item-search', 'command-search', 'pokedex-search'].forEach(id => {
      const input = document.getElementById(id);
      if (!input) return;
      const wrap = document.createElement('div');
      wrap.className = 'search-field';
      input.parentNode.insertBefore(wrap, input);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'search-clear';
      btn.title = '清除';
      btn.setAttribute('aria-label', '清除搜尋');
      btn.textContent = '✕';
      wrap.append(input, btn);

      // 用 input 事件通知各頁重新篩選
      const clear = () => {
        if (!input.value) return;
        input.value = '';
        input.dispatchEvent(new Event('input', { bubbles: true }));
      };
      btn.addEventListener('click', () => { clear(); input.focus(); });
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !e.isComposing) { e.preventDefault(); clear(); }
      });
    });
  });
})();

// 一鍵回到最上面：往下捲超過一段距離後，右下角出現按鈕
(function setupBackToTop() {
  const SHOW_AFTER = 400;
  document.addEventListener('DOMContentLoaded', () => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'back-to-top';
    btn.title = '回到最上面';
    btn.setAttribute('aria-label', '回到最上面');
    btn.textContent = '↑';
    document.body.appendChild(btn);

    const update = () => btn.classList.toggle('show', window.scrollY > SHOW_AFTER);
    window.addEventListener('scroll', update, { passive: true });
    update();

    btn.addEventListener('click', () => {
      const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
    });
  });
})();

// 頁面切換淡出：點擊站內連結時先淡出（0.3 秒）再跳轉；淡入由 css/main.css 的 body 動畫負責
(function setupPageTransition() {
  const FADE_OUT_MS = 300;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest && e.target.closest('a[href]');
    if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;

    const href = a.getAttribute('href');
    if (!href || href.startsWith('#') || /^(mailto:|tel:|javascript:)/i.test(href)) return;

    let url;
    try { url = new URL(a.href, window.location.href); } catch (err) { return; }
    if (url.origin !== window.location.origin && url.protocol !== 'file:') return;
    // 同一頁僅 hash 變化時不做動畫
    if (url.pathname === window.location.pathname && url.search === window.location.search && url.hash) return;

    e.preventDefault();
    document.body.classList.add('page-leaving');
    setTimeout(() => { window.location.href = url.href; }, FADE_OUT_MS);
  });

  // 從瀏覽器上一頁/下一頁（bfcache）回來時，還原淡出狀態
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) document.body.classList.remove('page-leaving');
  });
})();

// 圖片點擊放大檢視（攻略閱讀頁與新手專區圖片）
(function setupImageLightbox() {
  const SELECTOR = '#reader-content img, #beginner-steps-container img, #beginner-safety-grid img, #beginner-faq-container img';
  let overlay = null;
  let imgEl = null;
  let captionEl = null;

  function ensureOverlay() {
    if (overlay) return;
    overlay = document.createElement('div');
    overlay.className = 'img-lightbox';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', '放大檢視圖片');
    overlay.innerHTML = `
      <button type="button" class="img-lightbox-close" aria-label="關閉">✕</button>
      <img class="img-lightbox-img" alt="">
      <div class="img-lightbox-caption" style="display: none;"></div>
    `;
    imgEl = overlay.querySelector('.img-lightbox-img');
    captionEl = overlay.querySelector('.img-lightbox-caption');

    overlay.addEventListener('click', close);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && overlay.classList.contains('open')) close();
    });
    document.body.appendChild(overlay);
  }

  function open(src, alt) {
    ensureOverlay();
    imgEl.src = src;
    imgEl.alt = alt || '';
    const cleanAlt = (alt || '').trim();
    if (cleanAlt && cleanAlt !== '圖片') {
      captionEl.textContent = cleanAlt;
      captionEl.style.display = 'block';
    } else {
      captionEl.textContent = '';
      captionEl.style.display = 'none';
    }
    overlay.classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  function close() {
    if (!overlay || !overlay.classList.contains('open')) return;
    overlay.classList.remove('open');
    document.body.style.overflow = '';
  }

  document.addEventListener('click', (e) => {
    const target = e.target && e.target.closest ? e.target.closest(SELECTOR) : null;
    if (!target || !target.src) return;
    e.preventDefault();
    open(target.currentSrc || target.src, target.alt);
  });
})();
