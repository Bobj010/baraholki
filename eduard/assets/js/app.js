/**
 * Барахолка — лёгкая клиентская логика:
 * 1. Адаптивная шапка (inline на широких экранах, native popover на узких).
 * 2. Фильтрация, поиск и сортировка объявлений в каталоге (index.html).
 * 3. Доступная валидация форм с синхронизацией aria-invalid после взаимодействия.
 * 4. Переключение вкладок Вход/Регистрация, показ пароля и статус объявлений.
 */

(() => {
  'use strict';

  /* ------------------------------------------------------------------------
     1. Адаптивная шапка с ResizeObserver (паттерн modern-web-guidance/navbar)
     ------------------------------------------------------------------------ */
  const initNavbar = () => {
    const header = document.querySelector('.site-header');
    const inner = document.querySelector('.header-inner');
    const menu = document.getElementById('site-menu');
    if (!header || !inner || !menu) return;

    let lastWidth = inner.clientWidth;

    const updateLayout = () => {
      const wasOpen = menu.matches(':popover-open') || menu.classList.contains(':popover-open');
      header.classList.add('is-measuring', 'is-wide');
      menu.removeAttribute('popover');

      const fits = inner.scrollWidth <= inner.clientWidth;
      if (!fits) {
        header.classList.remove('is-wide');
        menu.setAttribute('popover', 'auto');
        if (wasOpen && typeof menu.showPopover === 'function') {
          menu.showPopover();
        }
      }

      requestAnimationFrame(() => header.classList.remove('is-measuring'));
    };

    const observer = new ResizeObserver(() => {
      const w = inner.clientWidth;
      if (header.classList.contains('is-wide') || w > lastWidth) {
        updateLayout();
      }
      lastWidth = w;
    });

    observer.observe(inner);
    updateLayout();
  };

  /* ------------------------------------------------------------------------
     2. Доступная валидация после взаимодействия (:user-invalid + aria-invalid)
     ------------------------------------------------------------------------ */
  const initFormValidation = () => {
    const forms = document.querySelectorAll('form[data-validate]');
    if (!forms.length) return;

    const announcer = document.createElement('div');
    announcer.setAttribute('aria-live', 'polite');
    announcer.className = 'visually-hidden';
    document.body.append(announcer);

    const supportsUserInvalid = CSS.supports('selector(:user-invalid)');
    let timer;

    const linkError = (el, shown) => {
      const errorId = el.dataset.error;
      if (!errorId) return;
      const ids = (el.getAttribute('aria-describedby') || '')
        .split(/\s+/)
        .filter((id) => id && id !== errorId);
      if (shown) ids.push(errorId);
      if (ids.length) el.setAttribute('aria-describedby', ids.join(' '));
      else el.removeAttribute('aria-describedby');
    };

    const syncField = (el, announce = false) => {
      if (!el.matches('input, select, textarea')) return;
      const isInvalid = supportsUserInvalid
        ? el.matches(':user-invalid')
        : !el.validity.valid;

      if (!supportsUserInvalid) {
        el.classList.toggle('user-invalid-fallback', isInvalid);
        el.classList.toggle('user-valid-fallback', !isInvalid);
      }

      el.setAttribute('aria-invalid', isInvalid ? 'true' : 'false');
      linkError(el, isInvalid);

      if (announce && isInvalid && el.dataset.error) {
        const errNode = document.getElementById(el.dataset.error);
        if (errNode) {
          clearTimeout(timer);
          announcer.textContent = '';
          timer = setTimeout(() => {
            announcer.textContent = errNode.textContent.trim();
          }, 300);
        }
      }
    };

    forms.forEach((form) => {
      form.querySelectorAll('input, select, textarea').forEach((el) => {
        el.setAttribute('aria-invalid', 'false');
      });

      form.addEventListener('blur', (e) => syncField(e.target, true), true);
      form.addEventListener('input', (e) => {
        if (e.target.getAttribute('aria-invalid') === 'true') {
          syncField(e.target, false);
        }
      });
      form.addEventListener('change', (e) => syncField(e.target, true), true);

      form.addEventListener('submit', (e) => {
        if (!form.checkValidity()) {
          e.preventDefault();
          const controls = [...form.querySelectorAll('input, select, textarea')];
          controls.forEach((el) => syncField(el, false));
          const firstInvalid = controls.find((el) => !el.validity.valid);
          if (firstInvalid) firstInvalid.focus();
          return;
        }

        if (form.dataset.demoSubmit !== undefined) {
          e.preventDefault();
          const notice = document.getElementById(form.dataset.demoSubmit);
          if (notice) {
            notice.hidden = false;
            notice.focus?.();
          }
        }
      });
    });
  };

  /* ------------------------------------------------------------------------
     3. Каталог объявлений: поиск, фильтр категорий/статуса и сортировка
     ------------------------------------------------------------------------ */
  const initCatalog = () => {
    const grid = document.getElementById('ads-grid');
    if (!grid) return;

    const searchForm = document.getElementById('search-form');
    const searchInput = document.getElementById('search-input');
    const categoryButtons = [...document.querySelectorAll('[data-category]')];
    const statusButtons = [...document.querySelectorAll('[data-status-filter]')];
    const sortSelect = document.getElementById('sort-select');
    const countLabel = document.getElementById('results-count');
    const emptyState = document.getElementById('empty-state');
    const cards = [...grid.querySelectorAll('.ad-card')];

    let activeCategory = 'all';
    let activeStatus = 'all';

    const applyFilters = () => {
      const query = (searchInput?.value || '').trim().toLowerCase();
      const sortMode = sortSelect?.value || 'newest';

      const visible = [];
      cards.forEach((card) => {
        const matchesCat = activeCategory === 'all' || card.dataset.categoryId === activeCategory;
        const matchesStatus = activeStatus === 'all' || card.dataset.status === activeStatus;
        const titleText = (card.dataset.title || '').toLowerCase();
        const matchesQuery = !query || titleText.includes(query);

        const show = matchesCat && matchesStatus && matchesQuery;
        card.hidden = !show;
        if (show) visible.push(card);
      });

      visible.sort((a, b) => {
        const priceA = Number(a.dataset.price || 0);
        const priceB = Number(b.dataset.price || 0);
        const idA = Number(a.dataset.id || 0);
        const idB = Number(b.dataset.id || 0);
        if (sortMode === 'price-asc') return priceA - priceB;
        if (sortMode === 'price-desc') return priceB - priceA;
        return idB - idA;
      });

      visible.forEach((card) => grid.append(card));
      if (emptyState) emptyState.hidden = visible.length > 0;
      if (countLabel) {
        countLabel.textContent = `Найдено объявлений: ${visible.length}`;
      }
    };

    categoryButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        activeCategory = btn.dataset.category || 'all';
        categoryButtons.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
        applyFilters();
      });
    });

    statusButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        activeStatus = btn.dataset.statusFilter || 'all';
        statusButtons.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
        applyFilters();
      });
    });

    searchForm?.addEventListener('submit', (e) => {
      e.preventDefault();
      applyFilters();
    });

    searchInput?.addEventListener('input', applyFilters);
    sortSelect?.addEventListener('change', applyFilters);
    applyFilters();
  };

  /* ------------------------------------------------------------------------
     4. Профиль: вкладки Вход/Регистрация, показ пароля, смена статуса
     ------------------------------------------------------------------------ */
  const initProfile = () => {
    const tabs = [...document.querySelectorAll('[data-auth-tab]')];
    const panels = [...document.querySelectorAll('[data-auth-panel]')];

    tabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        const target = tab.dataset.authTab;
        tabs.forEach((t) => t.setAttribute('aria-selected', String(t === tab)));
        panels.forEach((panel) => {
          panel.hidden = panel.dataset.authPanel !== target;
        });
      });
    });

    document.querySelectorAll('[data-toggle-password]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const input = document.getElementById(btn.dataset.togglePassword || '');
        if (!input) return;
        const showing = input.type === 'text';
        input.type = showing ? 'password' : 'text';
        btn.setAttribute('aria-pressed', String(!showing));
        btn.setAttribute('aria-label', showing ? 'Показать пароль' : 'Скрыть пароль');
      });
    });

    const myAdsList = document.getElementById('my-ads-list');
    const summary = document.getElementById('my-ads-summary');
    if (!myAdsList) return;

    const updateSummary = () => {
      const items = [...myAdsList.querySelectorAll('.my-ad-item')];
      const activeCount = items.filter((i) => i.dataset.status === 'продается').length;
      const soldCount = items.filter((i) => i.dataset.status === 'продано').length;
      if (summary) {
        summary.textContent = `Всего: ${items.length} · Продается: ${activeCount} · Продано: ${soldCount}`;
      }
    };

    myAdsList.addEventListener('click', (e) => {
      const toggleBtn = e.target.closest('[data-toggle-status]');
      const deleteBtn = e.target.closest('[data-delete-ad]');

      if (toggleBtn) {
        const item = toggleBtn.closest('.my-ad-item');
        if (!item) return;
        const badge = item.querySelector('.status-badge');
        const nextSold = item.dataset.status === 'продается';
        item.dataset.status = nextSold ? 'продано' : 'продается';

        if (badge) {
          badge.classList.toggle('status-badge--active', !nextSold);
          badge.classList.toggle('status-badge--sold', nextSold);
          badge.textContent = nextSold ? 'Продано' : 'Продается';
        }
        toggleBtn.textContent = nextSold ? 'Вернуть в продажу' : 'Отметить как продано';
        updateSummary();
      }

      if (deleteBtn) {
        const item = deleteBtn.closest('.my-ad-item');
        item?.remove();
        updateSummary();
      }
    });

    updateSummary();
  };

  initNavbar();
  initFormValidation();
  initCatalog();
  initProfile();
})();
