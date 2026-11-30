/**
 * Лавка — клиентская логика:
 * 1. Адаптивная шапка с native popover и ResizeObserver.
 * 2. Доступная валидация форм (:user-invalid + aria-invalid + live announcer).
 * 3. Каталог: сайдбар-фильтры, поиск, сортировка (moveBefore) и переключатель вида.
 * 4. Живой предпросмотр нового объявления и управление таблицей лотов в кабинете.
 */

(() => {
  'use strict';

  /* ------------------------------------------------------------------------
     1. Адаптивная навигация
     ------------------------------------------------------------------------ */
  const initNavbar = () => {
    if (!Object.hasOwn(HTMLElement.prototype, 'popover')) {
      import('https://unpkg.com/@oddbird/popover-polyfill@latest/dist/popover.min.js').catch(() => {});
    }

    const header = document.querySelector('.site-header');
    const inner = document.querySelector('.header-inner');
    const menu = document.getElementById('site-menu');
    if (!header || !inner || !menu) return;

    let lastWidth = inner.clientWidth;

    const syncLayout = () => {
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
        syncLayout();
      }
      lastWidth = w;
    });

    observer.observe(inner);
    observer.observe(menu);
    syncLayout();
  };

  /* ------------------------------------------------------------------------
     2. Доступная валидация форм (:user-invalid + синхронизация ARIA)
     ------------------------------------------------------------------------ */
  const initValidation = () => {
    const forms = document.querySelectorAll('form[data-validate]');
    if (!forms.length) return;

    const supportsUserInvalid = CSS.supports('selector(:user-invalid)');
    const dirtyState = new WeakMap();
    const flagged = new WeakSet();
    const announced = new WeakSet();

    const announcer = document.createElement('div');
    announcer.setAttribute('aria-live', 'polite');
    announcer.className = 'visually-hidden';
    document.body.append(announcer);

    let announceTimer;
    let announcedField;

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

    const announceError = (el) => {
      const errNode = document.getElementById(el.dataset.error || '');
      if (!errNode) return;
      const labelText = el.labels?.[0]?.textContent?.replace('*', '').trim() || '';
      clearTimeout(announceTimer);
      announcer.textContent = '';
      announcedField = el;
      announceTimer = setTimeout(() => {
        announcer.textContent = (labelText ? `${labelText}: ` : '') + errNode.textContent.trim();
      }, 500);
    };

    const syncAria = (el, announce = false) => {
      if (!el.matches?.('input, select, textarea')) return;

      let invalid = false;
      if (supportsUserInvalid) {
        invalid = el.matches(':user-invalid');
      } else {
        const state = dirtyState.get(el);
        invalid = Boolean(state?.hasBlurred && !el.validity.valid);
        el.classList.toggle('user-invalid-fallback', invalid);
        el.classList.toggle('user-valid-fallback', Boolean(state?.hasBlurred && el.validity.valid));
      }

      if (invalid) {
        if (announce && !announced.has(el)) {
          announceError(el);
          announced.add(el);
        }
        el.setAttribute('aria-invalid', 'true');
        linkError(el, true);
        flagged.add(el);
      } else if (flagged.has(el) || el.getAttribute('aria-invalid') !== 'true') {
        el.setAttribute('aria-invalid', 'false');
        linkError(el, false);
        flagged.delete(el);
        announced.delete(el);
        if (announcedField === el) {
          clearTimeout(announceTimer);
          announcer.textContent = '';
        }
      }
    };

    forms.forEach((form) => {
      form.querySelectorAll('input, select, textarea').forEach((el) => syncAria(el));

      form.addEventListener(
        'blur',
        (e) => {
          if (!supportsUserInvalid && e.target.matches?.('input, select, textarea')) {
            const state = dirtyState.get(e.target) || { hasInteracted: false, hasBlurred: false };
            state.hasBlurred = true;
            dirtyState.set(e.target, state);
          }
          syncAria(e.target, true);
        },
        true
      );

      form.addEventListener('input', (e) => {
        if (!supportsUserInvalid && e.target.matches?.('input, select, textarea')) {
          const state = dirtyState.get(e.target) || { hasInteracted: false, hasBlurred: false };
          state.hasInteracted = true;
          dirtyState.set(e.target, state);
        }
        if (e.target.hasAttribute?.('aria-invalid')) {
          syncAria(e.target, false);
        }
      });

      form.addEventListener(
        'change',
        (e) => {
          if (!supportsUserInvalid && e.target.matches?.('input, select, textarea')) {
            dirtyState.set(e.target, { hasInteracted: true, hasBlurred: true });
          }
          syncAria(e.target, true);
        },
        true
      );

      form.addEventListener(
        'invalid',
        (e) => {
          if (!supportsUserInvalid) {
            dirtyState.set(e.target, { hasInteracted: true, hasBlurred: true });
          }
          announced.add(e.target);
          syncAria(e.target, false);
        },
        true
      );

      form.addEventListener('submit', (e) => {
        if (!form.checkValidity()) {
          e.preventDefault();
          const controls = [...form.querySelectorAll('input, select, textarea')];
          controls.forEach((el) => {
            if (!supportsUserInvalid) {
              dirtyState.set(el, { hasInteracted: true, hasBlurred: true });
            }
            syncAria(el, false);
          });
          const firstInvalid = controls.find((el) => !el.validity.valid);
          firstInvalid?.focus();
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
     3. Каталог (фильтры сайдбара, поиск, сортировка moveBefore, вид)
     ------------------------------------------------------------------------ */
  const initCatalog = () => {
    const container = document.getElementById('lots-container');
    if (!container) return;

    const searchForm = document.getElementById('catalog-search-form');
    const searchInput = document.getElementById('catalog-search-input');
    const sortSelect = document.getElementById('catalog-sort');
    const maxPriceRange = document.getElementById('max-price-range');
    const maxPriceValue = document.getElementById('max-price-value');
    const catButtons = [...document.querySelectorAll('[data-category]')];
    const statusButtons = [...document.querySelectorAll('[data-status-filter]')];
    const viewButtons = [...document.querySelectorAll('[data-view-mode]')];
    const resetButtons = [
      document.getElementById('reset-filters'),
      document.getElementById('empty-reset'),
    ].filter(Boolean);
    const countLabel = document.getElementById('lots-count');
    const statusLive = document.getElementById('catalog-status');
    const emptyBox = document.getElementById('lots-empty');
    const cards = [...container.querySelectorAll('.lot-card')];

    const MAX_PRICE = Number(maxPriceRange?.max || 15000);
    let selectedCategory = 'all';
    let selectedStatus = 'all';

    const reorderNodes = (parent, orderedNodes) => {
      const move = Object.hasOwn(Element.prototype, 'moveBefore')
        ? (node) => parent.moveBefore(node, null)
        : (node) => parent.append(node);
      for (const node of orderedNodes) move(node);
      if (emptyBox) move(emptyBox);
    };

    const updatePriceLabel = () => {
      if (!maxPriceRange || !maxPriceValue) return;
      const val = Number(maxPriceRange.value);
      maxPriceValue.textContent =
        val >= MAX_PRICE ? 'Любая' : `до ${val.toLocaleString('ru-RU')} ₽`;
    };

    const applyCatalog = (announce = false) => {
      const query = (searchInput?.value || '').trim().toLowerCase();
      const sortMode = sortSelect?.value || 'newest';
      const maxPrice = Number(maxPriceRange?.value || MAX_PRICE);

      const visible = [];
      cards.forEach((card) => {
        const matchCat = selectedCategory === 'all' || card.dataset.categoryId === selectedCategory;
        const matchStatus = selectedStatus === 'all' || card.dataset.status === selectedStatus;
        const price = Number(card.dataset.price || 0);
        const matchPrice = maxPrice >= MAX_PRICE || price <= maxPrice;
        const title = (card.dataset.title || '').toLowerCase();
        const matchQuery = !query || title.includes(query);

        const shown = matchCat && matchStatus && matchPrice && matchQuery;
        card.hidden = !shown;
        if (shown) visible.push(card);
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

      const applyDomUpdate = () => reorderNodes(container, visible);

      if (
        announce &&
        !window.matchMedia('(prefers-reduced-motion: reduce)').matches &&
        visible.length > 0 &&
        visible.length <= 100
      ) {
        if (typeof container.startViewTransition === 'function') {
          container.startViewTransition(applyDomUpdate);
        } else {
          applyDomUpdate();
        }
      } else {
        applyDomUpdate();
      }

      if (emptyBox) emptyBox.hidden = visible.length > 0;
      if (countLabel) {
        countLabel.textContent = `Показано объявлений: ${visible.length}`;
      }
      if (announce && statusLive) {
        statusLive.textContent = `Обновлено. Показано объявлений: ${visible.length}`;
      }
    };

    catButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedCategory = btn.dataset.category || 'all';
        catButtons.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
        applyCatalog(true);
      });
    });

    statusButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedStatus = btn.dataset.statusFilter || 'all';
        statusButtons.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
        applyCatalog(true);
      });
    });

    maxPriceRange?.addEventListener('input', () => {
      updatePriceLabel();
      applyCatalog(false);
    });

    sortSelect?.addEventListener('change', () => applyCatalog(true));
    searchInput?.addEventListener('input', () => applyCatalog(false));
    searchForm?.addEventListener('submit', (e) => {
      e.preventDefault();
      applyCatalog(true);
    });

    viewButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.viewMode || 'list';
        container.dataset.view = mode;
        viewButtons.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      });
    });

    resetButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedCategory = 'all';
        selectedStatus = 'all';
        if (searchInput) searchInput.value = '';
        if (sortSelect) sortSelect.value = 'newest';
        if (maxPriceRange) maxPriceRange.value = String(MAX_PRICE);
        catButtons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.category === 'all')));
        statusButtons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.statusFilter === 'all')));
        updatePriceLabel();
        applyCatalog(true);
      });
    });

    updatePriceLabel();
    applyCatalog(false);
  };

  /* ------------------------------------------------------------------------
     4. Живой предпросмотр на странице создания объявления (new-ad.html)
     ------------------------------------------------------------------------ */
  const initLivePreview = () => {
    const form = document.getElementById('new-ad-form');
    if (!form) return;

    const titleInput = document.getElementById('lot-title');
    const categorySelect = document.getElementById('lot-category');
    const priceInput = document.getElementById('lot-price');
    const statusRadios = [...form.querySelectorAll('input[name="status"]')];

    const previewCard = document.getElementById('live-preview-card');
    const previewTitle = document.getElementById('preview-title');
    const previewCategory = document.getElementById('preview-category');
    const previewPrice = document.getElementById('preview-price');
    const previewBadge = document.getElementById('preview-badge');

    const updatePreview = () => {
      if (previewTitle) {
        const text = titleInput?.value.trim();
        previewTitle.textContent = text || 'Продам акустическую гитару Yamaha F310';
      }

      if (previewCategory && categorySelect) {
        const selected = categorySelect.options[categorySelect.selectedIndex];
        previewCategory.textContent =
          selected && selected.value ? selected.textContent : 'Техника и гаджеты';
      }

      if (previewPrice) {
        const raw = (priceInput?.value || '').replace(/\D/g, '');
        const num = raw ? Number(raw) : 7500;
        previewPrice.textContent = `${num.toLocaleString('ru-RU')} ₽`;
      }

      const activeStatus = statusRadios.find((r) => r.checked)?.value || 'продается';
      const isSold = activeStatus === 'продано';
      previewCard?.classList.toggle('is-sold', isSold);
      if (previewBadge) {
        previewBadge.classList.toggle('badge--active', !isSold);
        previewBadge.classList.toggle('badge--sold', isSold);
        previewBadge.textContent = isSold ? 'Продано' : 'Продается';
      }
    };

    titleInput?.addEventListener('input', updatePreview);
    categorySelect?.addEventListener('change', updatePreview);
    priceInput?.addEventListener('input', updatePreview);
    statusRadios.forEach((r) => r.addEventListener('change', updatePreview));
    updatePreview();
  };

  /* ------------------------------------------------------------------------
     5. Личный кабинет: вкладки, показ пароля, управление таблицей лотов
     ------------------------------------------------------------------------ */
  const initAccount = () => {
    const tabs = [...document.querySelectorAll('[data-auth-tab]')];
    const panels = [...document.querySelectorAll('[data-auth-panel]')];

    tabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        const target = tab.dataset.authTab;
        tabs.forEach((t) => t.setAttribute('aria-selected', String(t === tab)));
        panels.forEach((p) => {
          p.hidden = p.dataset.authPanel !== target;
        });
      });
    });

    document.querySelectorAll('[data-toggle-pass]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const input = document.getElementById(btn.dataset.togglePass || '');
        if (!input) return;
        const shown = input.type === 'text';
        input.type = shown ? 'password' : 'text';
        btn.setAttribute('aria-pressed', String(!shown));
        btn.setAttribute('aria-label', shown ? 'Показать пароль' : 'Скрыть пароль');
      });
    });

    const tbody = document.getElementById('my-lots-body');
    const summary = document.getElementById('my-lots-summary');
    if (!tbody) return;

    const refreshSummary = () => {
      const rows = [...tbody.querySelectorAll('tr')];
      const activeCount = rows.filter((r) => r.dataset.status === 'продается').length;
      const soldCount = rows.filter((r) => r.dataset.status === 'продано').length;
      if (summary) {
        summary.textContent = `Всего: ${rows.length} · В продаже: ${activeCount} · Продано: ${soldCount}`;
      }
    };

    tbody.addEventListener('click', (e) => {
      const toggleBtn = e.target.closest('[data-toggle-lot]');
      const removeBtn = e.target.closest('[data-remove-lot]');

      if (toggleBtn) {
        const row = toggleBtn.closest('tr');
        if (!row) return;
        const nextSold = row.dataset.status === 'продается';
        row.dataset.status = nextSold ? 'продано' : 'продается';

        const badge = row.querySelector('.badge');
        if (badge) {
          badge.classList.toggle('badge--active', !nextSold);
          badge.classList.toggle('badge--sold', nextSold);
          badge.textContent = nextSold ? 'Продано' : 'Продается';
        }
        toggleBtn.textContent = nextSold ? 'Вернуть в продажу' : 'Снять (продано)';
        refreshSummary();
      }

      if (removeBtn) {
        removeBtn.closest('tr')?.remove();
        refreshSummary();
      }
    });

    refreshSummary();
  };

  initNavbar();
  initValidation();
  initCatalog();
  initLivePreview();
  initAccount();
})();
