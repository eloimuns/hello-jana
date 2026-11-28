/* ==========================================================================
   Jana — Parent Admin Panel Logic
   ========================================================================== */
(function (window, document) {
  'use strict';

  const I18N = window.JanaI18N;
  const { t, translateApiError, pickLocalized, formatPrice, formatDate, safeUrl, el, iconSpan, showToast } = I18N;

  const state = {
    authenticated: false,
    activeTab: 'gifts',
    settings: {
      babyName: 'Jana',
      dueDate: '',
      welcomeCa: '',
      welcomeEs: '',
      defaultLang: 'ca',
      shippingAddress: '',
      guestPassword: '',
      contact1Name: 'Raquel',
      contact1Phone: '',
      contact2Name: 'Eloi',
      contact2Phone: ''
    },
    stats: {
      totalItems: 0,
      totalUnits: 0,
      purchasedUnits: 0,
      availableItems: 0,
      publicWishesCount: 0
    },
    telegramConfigured: false,
    gifts: [],
    purchases: [],
    giftSearch: '',
    purchaseFilter: 'all',
    giftModal: {
      open: false,
      editingId: null,
      storeType: 'online',
      priority: 'normal',
      primaryLang: 'ca',
      saving: false
    },
    confirmModal: {
      open: false,
      onConfirm: null,
      busy: false
    }
  };

  const dom = {};

  function cacheDom() {
    dom.navBaby = document.getElementById('admin-nav-baby');
    dom.topbarLogout = document.getElementById('topbar-logout-btn');
    dom.authLoading = document.getElementById('auth-loading');
    dom.loginView = document.getElementById('login-view');
    dom.loginForm = document.getElementById('login-form');
    dom.loginPassword = document.getElementById('login-password');
    dom.togglePasswordBtn = document.getElementById('toggle-password-btn');
    dom.loginError = document.getElementById('login-error');
    dom.loginSubmit = document.getElementById('login-submit');
    dom.dashboardView = document.getElementById('dashboard-view');

    // Stats
    dom.statTotalGifts = document.getElementById('stat-total-gifts');
    dom.statPurchasedUnits = document.getElementById('stat-purchased-units');
    dom.statAvailable = document.getElementById('stat-available');
    dom.statDedications = document.getElementById('stat-dedications');
    dom.tabPurchasesCount = document.getElementById('tab-purchases-count');

    // Tabs
    dom.tabGifts = document.getElementById('tab-gifts');
    dom.tabPurchases = document.getElementById('tab-purchases');
    dom.tabSettings = document.getElementById('tab-settings');

    // Gifts Tab
    dom.giftSearch = document.getElementById('admin-gift-search');
    dom.btnAddGift = document.getElementById('btn-add-gift');
    dom.giftList = document.getElementById('admin-gift-list');
    dom.giftsEmpty = document.getElementById('admin-gifts-empty');

    // Purchases Tab
    dom.printTitle = document.getElementById('print-keepsake-title');
    dom.printSubtitle = document.getElementById('print-keepsake-subtitle');
    dom.btnPrint = document.getElementById('btn-print-keepsake');
    dom.purchasesList = document.getElementById('admin-purchases-list');
    dom.purchasesEmpty = document.getElementById('admin-purchases-empty');

    // Settings Tab
    dom.settingsForm = document.getElementById('settings-form');
    dom.setBabyName = document.getElementById('set-baby-name');
    dom.setDueDate = document.getElementById('set-due-date');
    dom.setWelcomeCa = document.getElementById('set-welcome-ca');
    dom.setWelcomeEs = document.getElementById('set-welcome-es');
    dom.setShippingAddress = document.getElementById('set-shipping-address');
    dom.setDefaultLang = document.getElementById('set-default-lang');
    dom.setGuestPassword = document.getElementById('set-guest-password');
    dom.toggleGuestPwdBtn = document.getElementById('toggle-guest-pwd-btn');
    dom.setContact1Name = document.getElementById('set-contact1-name');
    dom.setContact1Phone = document.getElementById('set-contact1-phone');
    dom.setContact2Name = document.getElementById('set-contact2-name');
    dom.setContact2Phone = document.getElementById('set-contact2-phone');
    dom.btnSaveSettings = document.getElementById('btn-save-settings');
    dom.telegramStatusPill = document.getElementById('telegram-status-pill');
    dom.telegramHelpText = document.getElementById('telegram-help-text');
    dom.btnTelegramTest = document.getElementById('btn-telegram-test');
    dom.telegramTestMsg = document.getElementById('telegram-test-msg');
    dom.settingsLogout = document.getElementById('settings-logout-btn');

    // Gift Modal
    dom.giftModal = document.getElementById('gift-modal');
    dom.giftModalTitle = document.getElementById('gift-modal-title');
    dom.giftModalClose = document.getElementById('gift-modal-close');
    dom.giftForm = document.getElementById('gift-form');
    dom.storeTypeOnline = document.getElementById('store-type-online');
    dom.storeTypePhysical = document.getElementById('store-type-physical');
    dom.onlineFieldsGroup = document.getElementById('online-fields-group');
    dom.physicalFieldsGroup = document.getElementById('physical-fields-group');
    dom.giftStoreUrl = document.getElementById('gift-store-url');
    dom.btnAutofill = document.getElementById('btn-autofill');
    dom.btnAutofillText = document.getElementById('btn-autofill-text');
    dom.autofillStatus = document.getElementById('autofill-status');
    dom.giftStoreName = document.getElementById('gift-store-name');
    dom.giftStoreAddress = document.getElementById('gift-store-address');
    dom.giftPhotoPreview = document.getElementById('gift-photo-preview');
    dom.giftPhotoFile = document.getElementById('gift-photo-file');
    dom.btnUploadPhoto = document.getElementById('btn-upload-photo');
    dom.btnUploadPhotoText = document.getElementById('btn-upload-photo-text');
    dom.btnClearPhoto = document.getElementById('btn-clear-photo');
    dom.giftImageUrl = document.getElementById('gift-image-url');
    dom.labelTitlePrimary = document.getElementById('label-title-primary');
    dom.giftTitlePrimary = document.getElementById('gift-title-primary');
    dom.labelDescPrimary = document.getElementById('label-desc-primary');
    dom.giftDescPrimary = document.getElementById('gift-desc-primary');
    dom.giftBuyGuidePrimary = document.getElementById('gift-buy-guide-primary');
    dom.altLangDetails = document.getElementById('alt-lang-details');
    dom.altLangSummary = document.getElementById('alt-lang-summary');
    dom.labelTitleAlt = document.getElementById('label-title-alt');
    dom.giftTitleAlt = document.getElementById('gift-title-alt');
    dom.labelDescAlt = document.getElementById('label-desc-alt');
    dom.giftDescAlt = document.getElementById('gift-desc-alt');
    dom.labelBuyGuideAlt = document.getElementById('label-buy-guide-alt');
    dom.giftBuyGuideAlt = document.getElementById('gift-buy-guide-alt');
    dom.giftCategory = document.getElementById('gift-category');
    dom.giftPrice = document.getElementById('gift-price');
    dom.giftQuantity = document.getElementById('gift-quantity');
    dom.priorityNormal = document.getElementById('priority-normal');
    dom.priorityEssential = document.getElementById('priority-essential');
    dom.giftFormError = document.getElementById('gift-form-error');
    dom.giftFormCancel = document.getElementById('gift-form-cancel');
    dom.giftFormSave = document.getElementById('gift-form-save');

    // Confirm Modal
    dom.confirmModal = document.getElementById('confirm-modal');
    dom.confirmModalTitle = document.getElementById('confirm-modal-title');
    dom.confirmModalBody = document.getElementById('confirm-modal-body');
    dom.confirmModalClose = document.getElementById('confirm-modal-close');
    dom.confirmModalCancel = document.getElementById('confirm-modal-cancel');
    dom.confirmModalOk = document.getElementById('confirm-modal-ok');
  }

  function babyName() {
    const raw = state.settings && state.settings.babyName ? String(state.settings.babyName).trim() : '';
    return raw || 'Jana';
  }

  function handleUnauthorized() {
    state.authenticated = false;
    closeGiftModal(true);
    closeConfirmModal(true);
    dom.dashboardView.hidden = true;
    dom.topbarLogout.hidden = true;
    dom.loginView.hidden = false;
    dom.loginPassword.value = '';
    showToast(t('sessionExpired'), 'error');
    window.setTimeout(() => dom.loginPassword.focus(), 60);
  }

  async function apiFetch(url, options = {}) {
    const resp = await fetch(url, {
      credentials: 'same-origin',
      cache: 'no-store',
      ...options
    });
    if (resp.status === 401) {
      handleUnauthorized();
      const err = new Error('Unauthorized');
      err.status = 401;
      throw err;
    }
    return resp;
  }

  async function checkSession() {
    dom.authLoading.hidden = false;
    dom.loginView.hidden = true;
    dom.dashboardView.hidden = true;

    try {
      const resp = await fetch('/api/admin/me', {
        credentials: 'same-origin',
        cache: 'no-store'
      });
      const data = resp.ok ? await resp.json() : { authenticated: false };
      dom.authLoading.hidden = true;

      if (data && data.authenticated) {
        state.authenticated = true;
        dom.topbarLogout.hidden = false;
        dom.dashboardView.hidden = false;
        await loadAdminState();
      } else {
        state.authenticated = false;
        dom.topbarLogout.hidden = true;
        dom.loginView.hidden = false;
        window.setTimeout(() => dom.loginPassword.focus(), 60);
      }
    } catch (err) {
      console.error('Session check failed:', err);
      dom.authLoading.hidden = true;
      dom.loginView.hidden = false;
    }
  }

  async function handleLogin(evt) {
    evt.preventDefault();
    dom.loginError.hidden = true;
    const password = dom.loginPassword.value;
    if (!password) {
      dom.loginError.textContent = t('adminLoginErr');
      dom.loginError.hidden = false;
      return;
    }

    dom.loginSubmit.disabled = true;
    dom.loginSubmit.textContent = t('adminLoggingIn');

    try {
      const resp = await fetch('/api/admin/login', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ password })
      });

      if (!resp.ok) {
        dom.loginError.textContent = resp.status === 429 ? t('adminLoginRateLimited') : t('adminLoginErr');
        dom.loginError.hidden = false;
        dom.loginPassword.select();
        return;
      }

      state.authenticated = true;
      dom.loginPassword.value = '';
      dom.loginView.hidden = true;
      dom.topbarLogout.hidden = false;
      dom.dashboardView.hidden = false;
      await loadAdminState();
    } catch (err) {
      console.error('Login error:', err);
      dom.loginError.textContent = t('adminLoginErr');
      dom.loginError.hidden = false;
    } finally {
      dom.loginSubmit.disabled = false;
      dom.loginSubmit.textContent = t('adminLoginBtn');
    }
  }

  async function handleLogout() {
    try {
      await fetch('/api/admin/logout', { method: 'POST', credentials: 'same-origin' });
    } catch (_) {}
    state.authenticated = false;
    dom.dashboardView.hidden = true;
    dom.topbarLogout.hidden = true;
    dom.loginView.hidden = false;
    dom.loginPassword.value = '';
    showToast(t('toastLoggedOut'));
    window.setTimeout(() => dom.loginPassword.focus(), 60);
  }

  async function loadAdminState() {
    try {
      const resp = await apiFetch('/api/admin/state', {
        headers: { Accept: 'application/json' }
      });
      if (!resp.ok) {
        const errData = await resp.json().catch(() => ({}));
        showToast(translateApiError(errData.error || errData.message, null, 'loadErrorTitle'), 'error');
        return;
      }
      const data = await resp.json();

      state.settings = data.settings || state.settings;
      state.stats = data.stats || state.stats;
      state.telegramConfigured = Boolean(data.telegramConfigured);
      state.gifts = Array.isArray(data.gifts) ? data.gifts : [];
      state.purchases = Array.isArray(data.purchases) ? data.purchases : [];

      I18N.applyServerDefaultLang(state.settings.defaultLang);
      populateSettingsForm();
      renderAll();
    } catch (err) {
      if (err && err.status === 401) return;
      console.error('Failed to load admin state:', err);
      showToast(t('loadErrorTitle'), 'error');
    }
  }

  function renderAll() {
    const name = babyName();
    document.title = t('pageTitleAdmin', { name });
    dom.navBaby.textContent = name;

    renderStats();
    renderCategoryOptions();
    renderGiftsList();
    renderPurchasesList();
    renderTelegramStatus();
    if (state.giftModal.open) {
      updateGiftFormLangLabels();
    }
  }

  function renderStats() {
    const dedicationsCount = state.purchases.filter((p) => (p.note || '').trim().length > 0).length;
    dom.statTotalGifts.textContent = String(state.stats.totalItems ?? state.gifts.length);
    dom.statPurchasedUnits.textContent = String(state.stats.purchasedUnits ?? 0);
    dom.statAvailable.textContent = String(state.stats.availableItems ?? 0);
    dom.statDedications.textContent = String(dedicationsCount);
    dom.tabPurchasesCount.textContent = String(state.purchases.length);
  }

  function renderCategoryOptions() {
    const prev = dom.giftCategory.value || 'otros';
    dom.giftCategory.textContent = '';
    for (const cat of I18N.CATEGORIES) {
      dom.giftCategory.appendChild(el('option', { value: cat, text: t('cat_' + cat) }));
    }
    dom.giftCategory.value = I18N.CATEGORIES.includes(prev) ? prev : 'otros';
  }

  function switchTab(tab) {
    state.activeTab = tab;
    dom.tabGifts.hidden = tab !== 'gifts';
    dom.tabPurchases.hidden = tab !== 'purchases';
    dom.tabSettings.hidden = tab !== 'settings';

    document.querySelectorAll('[data-admin-tab]').forEach((btn) => {
      const active = btn.getAttribute('data-admin-tab') === tab;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });
  }

  /* ========================================================================
     Tab 1: Gifts Management
     ======================================================================== */
  function renderGiftsList() {
    dom.giftList.textContent = '';
    const q = state.giftSearch.trim().toLowerCase();
    const isFiltering = q.length > 0;

    const list = isFiltering
      ? state.gifts.filter((g) => {
          const hay = [g.titleCa, g.titleEs, g.storeName, g.storeAddress, t('cat_' + (g.category || 'otros'))]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
          return hay.includes(q);
        })
      : state.gifts;

    if (list.length === 0) {
      dom.giftsEmpty.hidden = false;
      dom.giftsEmpty.textContent = '';
      dom.giftsEmpty.appendChild(el('div', { className: 'empty-state-icon' }, [iconSpan('gift')]));
      dom.giftsEmpty.appendChild(
        el('p', { text: state.gifts.length === 0 ? t('adminNoGifts') : t('noGiftsTitle') })
      );
      return;
    }

    dom.giftsEmpty.hidden = true;
    const frag = document.createDocumentFragment();

    list.forEach((gift, idx) => {
      const title = pickLocalized(gift.titleCa, gift.titleEs) || '—';
      const imgSrc = safeUrl(gift.imageUrl, true);
      const isOnline = (gift.storeType || 'online') === 'online';
      const priceText = formatPrice(gift.price, gift.currency);
      const qty = Number(gift.quantity) || 1;
      const purchased = Number(gift.purchasedCount) || 0;
      const remaining = Number(gift.remainingCount) || 0;
      const isCompleted = Boolean(gift.isCompleted) || remaining <= 0;

      const thumb = el('div', { className: 'admin-thumb' });
      if (imgSrc) {
        const img = el('img', { src: imgSrc, alt: title, loading: 'lazy' });
        img.addEventListener('error', () => {
          img.remove();
          thumb.appendChild(iconSpan('gift'));
        });
        thumb.appendChild(img);
      } else {
        thumb.appendChild(iconSpan('gift'));
      }

      const metaBadges = [];
      if (isCompleted) {
        metaBadges.push(el('span', { className: 'badge badge-completed', text: t('statusCompleted') }));
      } else if (qty > 1) {
        metaBadges.push(
          el('span', {
            className: purchased > 0 ? 'badge badge-partial' : 'badge badge-available',
            text: purchased + ' / ' + qty
          })
        );
      } else {
        metaBadges.push(el('span', { className: 'badge badge-available', text: t('statusAvailable') }));
      }

      if (gift.priority === 'essential') {
        metaBadges.push(
          el('span', { className: 'badge badge-essential' }, [
            iconSpan('star'),
            el('span', { text: t('badgeEssential') })
          ])
        );
      }

      metaBadges.push(
        el('span', { className: 'badge badge-store' }, [
          iconSpan(isOnline ? 'globe' : 'pin'),
          el('span', { text: (gift.storeName || '').trim() || t(isOnline ? 'storeOnline' : 'storePhysical') })
        ])
      );

      if (priceText) {
        metaBadges.push(el('span', { className: 'gift-price', text: priceText }));
      }

      const actions = [];
      if (!isFiltering) {
        actions.push(
          el(
            'button',
            {
              type: 'button',
              className: 'icon-btn',
              disabled: idx === 0,
              title: t('adminMoveUp'),
              'aria-label': t('adminMoveUp'),
              onClick: () => moveGift(idx, -1)
            },
            [iconSpan('up')]
          )
        );
        actions.push(
          el(
            'button',
            {
              type: 'button',
              className: 'icon-btn',
              disabled: idx === list.length - 1,
              title: t('adminMoveDown'),
              'aria-label': t('adminMoveDown'),
              onClick: () => moveGift(idx, 1)
            },
            [iconSpan('down')]
          )
        );
      }

      if (purchased > 0) {
        actions.push(
          el(
            'button',
            {
              type: 'button',
              className: 'btn btn-soft btn-sm',
              onClick: () => askResetGiftPurchases(gift)
            },
            [iconSpan('undo'), el('span', { text: t('adminMarkUnpurchased') })]
          )
        );
      }

      actions.push(
        el(
          'button',
          {
            type: 'button',
            className: 'btn btn-secondary btn-sm',
            onClick: () => openGiftModal(gift)
          },
          [iconSpan('edit'), el('span', { text: t('adminEdit') })]
        )
      );

      actions.push(
        el(
          'button',
          {
            type: 'button',
            className: 'btn btn-danger-soft btn-sm',
            onClick: () => askDeleteGift(gift)
          },
          [iconSpan('trash'), el('span', { text: t('adminDelete') })]
        )
      );

      const row = el('article', { className: 'admin-gift-row' }, [
        el('div', { className: 'admin-gift-main' }, [
          thumb,
          el('div', { className: 'admin-gift-info' }, [
            el('h3', { className: 'admin-gift-title', text: title }),
            el('div', { className: 'admin-gift-meta' }, metaBadges)
          ])
        ]),
        el('div', { className: 'admin-gift-actions' }, actions)
      ]);
      frag.appendChild(row);
    });

    dom.giftList.appendChild(frag);
  }

  async function moveGift(index, delta) {
    const target = index + delta;
    if (target < 0 || target >= state.gifts.length) return;

    const copy = state.gifts.slice();
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    state.gifts = copy;
    renderGiftsList();

    try {
      const resp = await apiFetch('/api/admin/gifts/reorder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderedIds: state.gifts.map((g) => g.id) })
      });
      if (!resp.ok) throw new Error('HTTP ' + resp.status);
      showToast(t('adminOrderSaved'), 'success', 2000);
    } catch (err) {
      if (err && err.status === 401) return;
      console.error('Reorder error:', err);
      await loadAdminState();
    }
  }

  function askDeleteGift(gift) {
    const title = pickLocalized(gift.titleCa, gift.titleEs) || '—';
    openConfirmModal({
      title: t('confirmDeleteGiftTitle'),
      body: t('confirmDeleteGiftBody', { title }),
      confirmLabel: t('confirmDeleteGiftBtn'),
      onConfirm: async () => {
        const resp = await apiFetch('/api/admin/gifts/' + encodeURIComponent(gift.id), {
          method: 'DELETE'
        });
        if (!resp.ok) throw new Error('HTTP ' + resp.status);
        showToast(t('toastGiftDeleted'), 'success');
        await loadAdminState();
      }
    });
  }

  function askResetGiftPurchases(gift) {
    const title = pickLocalized(gift.titleCa, gift.titleEs) || '—';
    const giftPurchases = Array.isArray(gift.purchases) ? gift.purchases : [];
    const count = giftPurchases.length || Number(gift.purchasedCount) || 1;
    const body = count === 1 && giftPurchases[0] && giftPurchases[0].buyerName
      ? t('confirmResetGiftOneBody', { title, buyer: giftPurchases[0].buyerName })
      : t('confirmResetGiftManyBody', { title, count });

    openConfirmModal({
      title: t('confirmResetGiftTitle'),
      body,
      confirmLabel: t('confirmResetGiftBtn'),
      onConfirm: async () => {
        const resp = await apiFetch('/api/admin/gifts/' + encodeURIComponent(gift.id) + '/purchases', {
          method: 'DELETE'
        });
        if (!resp.ok) throw new Error('HTTP ' + resp.status);
        showToast(t('toastGiftReset'), 'success');
        await loadAdminState();
      }
    });
  }

  /* ========================================================================
     Add / Edit Gift Modal
     ======================================================================== */
  function defaultBuyGuide(storeType, lang) {
    const key = storeType === 'physical' ? 'modalBuyGuidePhysical' : 'modalBuyGuideOnline';
    return I18N.tLang(lang || state.giftModal.primaryLang || I18N.getLang(), key);
  }

  function isDefaultBuyGuide(text) {
    const trimmed = String(text || '').trim();
    if (!trimmed) return true;
    const keys = ['modalBuyGuideOnline', 'modalBuyGuidePhysical', 'modalBuyGuideGeneric'];
    for (const lang of ['ca', 'es']) {
      for (const key of keys) {
        if (trimmed === I18N.tLang(lang, key).trim()) return true;
      }
    }
    return false;
  }

  function setStoreTypeUI(storeType) {
    const isOnline = storeType !== 'physical';
    const nextType = isOnline ? 'online' : 'physical';
    const primaryLang = state.giftModal.primaryLang || I18N.getLang();
    const altLang = primaryLang === 'ca' ? 'es' : 'ca';
    state.giftModal.storeType = nextType;
    dom.storeTypeOnline.classList.toggle('active', isOnline);
    dom.storeTypePhysical.classList.toggle('active', !isOnline);
    dom.onlineFieldsGroup.hidden = !isOnline;
    dom.physicalFieldsGroup.hidden = isOnline;
    dom.giftStoreName.setAttribute(
      'placeholder',
      t(isOnline ? 'fieldStoreNameOnlinePh' : 'fieldStoreNamePhysicalPh')
    );
    dom.giftBuyGuidePrimary.setAttribute(
      'placeholder',
      defaultBuyGuide(nextType, primaryLang)
    );
    dom.giftBuyGuideAlt.setAttribute(
      'placeholder',
      defaultBuyGuide(nextType, altLang)
    );
    if (isDefaultBuyGuide(dom.giftBuyGuidePrimary.value)) {
      dom.giftBuyGuidePrimary.value = defaultBuyGuide(nextType, primaryLang);
    }
    if (isDefaultBuyGuide(dom.giftBuyGuideAlt.value)) {
      dom.giftBuyGuideAlt.value = defaultBuyGuide(nextType, altLang);
    }
  }

  function setPriorityUI(priority) {
    const isEssential = priority === 'essential';
    state.giftModal.priority = isEssential ? 'essential' : 'normal';
    dom.priorityNormal.classList.toggle('active', !isEssential);
    dom.priorityEssential.classList.toggle('active', isEssential);
  }

  function updatePhotoPreview(rawUrl) {
    const safe = safeUrl(rawUrl, true);
    dom.giftPhotoPreview.textContent = '';
    if (safe) {
      const img = el('img', { src: safe, alt: '' });
      img.addEventListener('error', () => {
        img.remove();
        dom.giftPhotoPreview.appendChild(iconSpan('gift'));
      });
      dom.giftPhotoPreview.appendChild(img);
      dom.btnClearPhoto.hidden = false;
    } else {
      dom.giftPhotoPreview.appendChild(iconSpan('gift'));
      dom.btnClearPhoto.hidden = true;
    }
  }

  function updateGiftFormLangLabels() {
    const primaryIsCa = state.giftModal.primaryLang === 'ca';
    dom.altLangSummary.textContent = t(primaryIsCa ? 'altLangToggleCa' : 'altLangToggleEs');
    dom.labelTitleAlt.textContent = t(primaryIsCa ? 'fieldTitleAltEs' : 'fieldTitleAltCa');
    dom.labelDescAlt.textContent = t(primaryIsCa ? 'fieldDescAltEs' : 'fieldDescAltCa');
    dom.labelBuyGuideAlt.textContent = t(primaryIsCa ? 'fieldBuyGuideAltEs' : 'fieldBuyGuideAltCa');
    dom.giftModalTitle.textContent = t(
      state.giftModal.editingId ? 'modalEditGiftTitle' : 'modalAddGiftTitle'
    );
    dom.giftStoreName.setAttribute(
      'placeholder',
      t(state.giftModal.storeType === 'online' ? 'fieldStoreNameOnlinePh' : 'fieldStoreNamePhysicalPh')
    );
    dom.giftBuyGuidePrimary.setAttribute(
      'placeholder',
      defaultBuyGuide(state.giftModal.storeType, primaryIsCa ? 'ca' : 'es')
    );
    dom.giftBuyGuideAlt.setAttribute(
      'placeholder',
      defaultBuyGuide(state.giftModal.storeType, primaryIsCa ? 'es' : 'ca')
    );
  }

  function openGiftModal(gift = null) {
    state.giftModal.open = true;
    state.giftModal.editingId = gift ? gift.id : null;
    state.giftModal.saving = false;
    dom.giftFormError.hidden = true;
    dom.autofillStatus.textContent = t('autofillHint');
    dom.autofillStatus.style.color = '';

    // Pick smart primary language so editing never hides an existing title
    const uiLang = I18N.getLang();
    if (gift) {
      const hasCa = Boolean((gift.titleCa || '').trim());
      const hasEs = Boolean((gift.titleEs || '').trim());
      if (uiLang === 'ca' && !hasCa && hasEs) {
        state.giftModal.primaryLang = 'es';
      } else if (uiLang === 'es' && !hasEs && hasCa) {
        state.giftModal.primaryLang = 'ca';
      } else {
        state.giftModal.primaryLang = uiLang;
      }
    } else {
      state.giftModal.primaryLang = uiLang;
    }

    updateGiftFormLangLabels();
    renderCategoryOptions();

    const primaryIsCa = state.giftModal.primaryLang === 'ca';
    const altLang = primaryIsCa ? 'es' : 'ca';

    if (gift) {
      const storeType = gift.storeType || 'online';
      setStoreTypeUI(storeType);
      setPriorityUI(gift.priority || 'normal');
      dom.giftStoreUrl.value = gift.storeUrl || '';
      dom.giftStoreName.value = gift.storeName || '';
      dom.giftStoreAddress.value = gift.storeAddress || '';
      dom.giftImageUrl.value = gift.imageUrl || '';
      updatePhotoPreview(gift.imageUrl || '');

      dom.giftTitlePrimary.value = primaryIsCa ? (gift.titleCa || '') : (gift.titleEs || '');
      dom.giftDescPrimary.value = primaryIsCa ? (gift.descriptionCa || '') : (gift.descriptionEs || '');
      const savedGuidePrimary = primaryIsCa ? (gift.buyGuideCa || '') : (gift.buyGuideEs || '');
      const savedGuideAlt = primaryIsCa ? (gift.buyGuideEs || '') : (gift.buyGuideCa || '');
      dom.giftBuyGuidePrimary.value = savedGuidePrimary.trim()
        ? savedGuidePrimary
        : defaultBuyGuide(storeType, state.giftModal.primaryLang);
      dom.giftTitleAlt.value = primaryIsCa ? (gift.titleEs || '') : (gift.titleCa || '');
      dom.giftDescAlt.value = primaryIsCa ? (gift.descriptionEs || '') : (gift.descriptionCa || '');
      dom.giftBuyGuideAlt.value = savedGuideAlt.trim()
        ? savedGuideAlt
        : defaultBuyGuide(storeType, altLang);
      dom.altLangDetails.open = Boolean(
        dom.giftTitleAlt.value.trim() || dom.giftDescAlt.value.trim() || savedGuideAlt.trim()
      );

      dom.giftCategory.value = I18N.CATEGORIES.includes(gift.category) ? gift.category : 'otros';
      dom.giftPrice.value = gift.price !== null && gift.price !== undefined ? String(gift.price) : '';
      dom.giftQuantity.value = String(Math.max(1, Number(gift.quantity) || 1));
    } else {
      dom.giftBuyGuidePrimary.value = '';
      dom.giftBuyGuideAlt.value = '';
      setStoreTypeUI('online');
      setPriorityUI('normal');
      dom.giftStoreUrl.value = '';
      dom.giftStoreName.value = '';
      dom.giftStoreAddress.value = '';
      dom.giftImageUrl.value = '';
      updatePhotoPreview('');
      dom.giftTitlePrimary.value = '';
      dom.giftDescPrimary.value = '';
      dom.giftBuyGuidePrimary.value = defaultBuyGuide('online', state.giftModal.primaryLang);
      dom.giftTitleAlt.value = '';
      dom.giftDescAlt.value = '';
      dom.giftBuyGuideAlt.value = defaultBuyGuide('online', altLang);
      dom.altLangDetails.open = false;
      dom.giftCategory.value = 'otros';
      dom.giftPrice.value = '';
      dom.giftQuantity.value = '1';
    }

    dom.giftModal.hidden = false;
    document.body.style.overflow = 'hidden';
  }

  function closeGiftModal(force = false) {
    if (state.giftModal.saving && !force) return;
    state.giftModal.open = false;
    dom.giftModal.hidden = true;
    document.body.style.overflow = '';
  }

  async function handleAutofill() {
    const rawUrl = dom.giftStoreUrl.value.trim();
    const valid = safeUrl(rawUrl, false);
    if (!valid) {
      dom.autofillStatus.textContent = t('autofillNeedUrl');
      dom.autofillStatus.style.color = 'var(--danger)';
      dom.giftStoreUrl.focus();
      return;
    }

    dom.btnAutofill.disabled = true;
    dom.btnAutofillText.textContent = t('btnAutofilling');
    dom.autofillStatus.style.color = '';

    try {
      const resp = await apiFetch('/api/admin/fetch-metadata', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ url: valid })
      });
      if (!resp.ok) {
        const errData = await resp.json().catch(() => ({}));
        const code = errData && errData.error;
        dom.autofillStatus.textContent = code === 'blocked_url'
          ? translateApiError('blocked_url')
          : t('autofillPartial');
        dom.autofillStatus.style.color = code === 'blocked_url' ? 'var(--danger)' : 'var(--terracotta-hover)';
        return;
      }
      const meta = await resp.json();

      let filledAny = false;
      if (meta.title && meta.title.trim()) {
        dom.giftTitlePrimary.value = meta.title.trim();
        filledAny = true;
      }
      if (meta.description && meta.description.trim()) {
        dom.giftDescPrimary.value = meta.description.trim();
        filledAny = true;
      }
      if (meta.storeName && meta.storeName.trim()) {
        dom.giftStoreName.value = meta.storeName.trim();
        filledAny = true;
      }
      if (meta.imageUrl && safeUrl(meta.imageUrl, true)) {
        dom.giftImageUrl.value = meta.imageUrl.trim();
        updatePhotoPreview(meta.imageUrl.trim());
        filledAny = true;
      }
      if (meta.price !== null && meta.price !== undefined && !Number.isNaN(Number(meta.price))) {
        dom.giftPrice.value = String(meta.price);
        filledAny = true;
      }

      if (filledAny) {
        dom.autofillStatus.textContent = t('autofillSuccess');
        dom.autofillStatus.style.color = 'var(--sage-hover)';
      } else {
        dom.autofillStatus.textContent = t('autofillPartial');
        dom.autofillStatus.style.color = 'var(--terracotta-hover)';
      }
    } catch (err) {
      if (err && err.status === 401) return;
      console.error('Metadata autofill failed:', err);
      dom.autofillStatus.textContent = t('autofillPartial');
      dom.autofillStatus.style.color = 'var(--terracotta-hover)';
    } finally {
      dom.btnAutofill.disabled = false;
      dom.btnAutofillText.textContent = t('btnAutofill');
    }
  }

  async function handlePhotoUpload(file) {
    if (!file) return;
    dom.btnUploadPhoto.disabled = true;
    dom.btnUploadPhotoText.textContent = t('btnUploadingPhoto');

    try {
      const formData = new FormData();
      formData.append('file', file);

      const resp = await apiFetch('/api/admin/upload', {
        method: 'POST',
        body: formData
      });
      if (!resp.ok) {
        const errData = await resp.json().catch(() => ({}));
        showToast(translateApiError(errData.error || errData.message, null, 'photoUploadErr'), 'error');
        return;
      }
      const data = await resp.json();
      if (data && data.imageUrl) {
        dom.giftImageUrl.value = data.imageUrl;
        updatePhotoPreview(data.imageUrl);
        showToast(t('photoUploadedOk'), 'success');
      } else {
        showToast(t('photoUploadErr'), 'error');
      }
    } catch (err) {
      if (err && err.status === 401) return;
      console.error('Upload error:', err);
      showToast(t('photoUploadErr'), 'error');
    } finally {
      dom.btnUploadPhoto.disabled = false;
      dom.btnUploadPhotoText.textContent = t('btnUploadPhoto');
      dom.giftPhotoFile.value = '';
    }
  }

  async function handleSaveGift(evt) {
    evt.preventDefault();
    if (state.giftModal.saving) return;
    dom.giftFormError.hidden = true;

    const primaryIsCa = state.giftModal.primaryLang === 'ca';
    const titlePrimary = dom.giftTitlePrimary.value.trim();
    const descPrimary = dom.giftDescPrimary.value.trim();
    const buyGuidePrimary = dom.giftBuyGuidePrimary.value.trim();
    const titleAlt = dom.giftTitleAlt.value.trim();
    const descAlt = dom.giftDescAlt.value.trim();
    const buyGuideAlt = dom.giftBuyGuideAlt.value.trim();

    const titleCa = primaryIsCa ? titlePrimary : titleAlt;
    const titleEs = primaryIsCa ? titleAlt : titlePrimary;
    const descriptionCa = primaryIsCa ? descPrimary : descAlt;
    const descriptionEs = primaryIsCa ? descAlt : descPrimary;
    const primaryGuideCustom = isDefaultBuyGuide(buyGuidePrimary) ? '' : buyGuidePrimary;
    const altGuideCustom = isDefaultBuyGuide(buyGuideAlt) ? '' : buyGuideAlt;
    const buyGuideCa = primaryIsCa ? primaryGuideCustom : altGuideCustom;
    const buyGuideEs = primaryIsCa ? altGuideCustom : primaryGuideCustom;

    if (!titleCa && !titleEs) {
      dom.giftFormError.textContent = t('errTitleRequired');
      dom.giftFormError.hidden = false;
      dom.giftTitlePrimary.focus();
      return;
    }

    const storeType = state.giftModal.storeType;
    const rawStoreUrl = dom.giftStoreUrl.value.trim();
    if (storeType === 'online' && rawStoreUrl && !safeUrl(rawStoreUrl, false)) {
      dom.giftFormError.textContent = t('errInvalidUrl');
      dom.giftFormError.hidden = false;
      dom.giftStoreUrl.focus();
      return;
    }

    const rawPrice = dom.giftPrice.value.trim();
    const parsedPrice = rawPrice === '' ? null : Number(rawPrice.replace(',', '.'));
    const price = parsedPrice !== null && !Number.isNaN(parsedPrice) && parsedPrice >= 0 ? parsedPrice : null;

    const quantity = Math.max(1, parseInt(dom.giftQuantity.value, 10) || 1);
    const rawImg = dom.giftImageUrl.value.trim();
    const validImg = rawImg ? safeUrl(rawImg, true) : '';
    if (rawImg && !validImg) {
      dom.giftFormError.textContent = t('errInvalidImageUrl');
      dom.giftFormError.hidden = false;
      dom.giftImageUrl.focus();
      return;
    }

    const payload = {
      titleCa,
      titleEs,
      descriptionCa,
      descriptionEs,
      buyGuideCa,
      buyGuideEs,
      category: dom.giftCategory.value || 'otros',
      storeType,
      storeName: dom.giftStoreName.value.trim(),
      storeUrl: storeType === 'online' ? rawStoreUrl : '',
      storeAddress: storeType === 'physical' ? dom.giftStoreAddress.value.trim() : '',
      price,
      currency: 'EUR',
      imageUrl: validImg,
      quantity,
      priority: state.giftModal.priority
    };

    state.giftModal.saving = true;
    dom.giftFormSave.disabled = true;
    dom.giftFormSave.textContent = t('btnSaving');

    try {
      const isEdit = Boolean(state.giftModal.editingId);
      const url = isEdit
        ? '/api/admin/gifts/' + encodeURIComponent(state.giftModal.editingId)
        : '/api/admin/gifts';
      const resp = await apiFetch(url, {
        method: isEdit ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!resp.ok) {
        let code = '';
        let vars = null;
        try {
          const errData = await resp.json();
          code = (errData && (errData.error || errData.message)) || '';
          if (errData && errData.purchasedCount !== undefined) {
            vars = { count: errData.purchasedCount };
          }
        } catch (_) {}
        dom.giftFormError.textContent = translateApiError(code, vars);
        dom.giftFormError.hidden = false;
        return;
      }

      showToast(t(isEdit ? 'toastGiftUpdated' : 'toastGiftCreated'), 'success');
      state.giftModal.saving = false;
      closeGiftModal(true);
      await loadAdminState();
    } catch (err) {
      if (err && err.status === 401) return;
      console.error('Save gift error:', err);
      dom.giftFormError.textContent = t('loadErrorDesc');
      dom.giftFormError.hidden = false;
    } finally {
      state.giftModal.saving = false;
      dom.giftFormSave.disabled = false;
      dom.giftFormSave.textContent = t('btnSaveGift');
    }
  }

  /* ========================================================================
     Tab 2: Purchases & Dedications (with Keepsake Print!)
     ======================================================================== */
  function renderPurchasesList() {
    dom.purchasesList.textContent = '';

    dom.printTitle.textContent = t('printHeaderTitle', { name: babyName() });
    dom.printSubtitle.textContent = t('printHeaderSubtitle', { count: state.purchases.length });

    const filtered = state.purchases.filter((p) => {
      const hasNote = Boolean((p.note || '').trim());
      if (state.purchaseFilter === 'public') return hasNote && Boolean(p.isNotePublic);
      if (state.purchaseFilter === 'private') return hasNote && !p.isNotePublic;
      return true;
    });

    if (filtered.length === 0) {
      dom.purchasesEmpty.hidden = false;
      dom.purchasesEmpty.textContent = '';
      dom.purchasesEmpty.appendChild(el('div', { className: 'empty-state-icon' }, [iconSpan('heart')]));
      dom.purchasesEmpty.appendChild(el('h3', { text: t('noPurchasesTitle') }));
      dom.purchasesEmpty.appendChild(el('p', { text: t('noPurchasesDesc') }));
      return;
    }

    dom.purchasesEmpty.hidden = true;
    const frag = document.createDocumentFragment();

    for (const p of filtered) {
      const giftTitle = pickLocalized(p.giftTitleCa, p.giftTitleEs) || '—';
      const qtySuffix = Number(p.quantity) > 1 ? ' ' + t('confirmQtySuffix', { qty: p.quantity }) : '';
      const dateStr = formatDate(p.createdAt);
      const noteText = (p.note || '').trim();
      const isPublic = Boolean(p.isNotePublic);

      const visBadge = isPublic
        ? el('span', { className: 'badge badge-public' }, [
            iconSpan('heart'),
            el('span', { text: t('badgePublicShort') })
          ])
        : el('span', { className: 'badge badge-private' }, [
            iconSpan('lock'),
            el('span', { text: t('badgePrivateShort') })
          ]);

      const head = el('div', { className: 'purchase-card-head' }, [
        el('div', null, [
          el('div', { className: 'purchase-buyer', text: p.buyerName || '—' }),
          el('div', {
            className: 'purchase-gift-sub',
            text: giftTitle + qtySuffix + (dateStr ? ' · ' + dateStr : '')
          })
        ]),
        noteText ? visBadge : null
      ]);

      const noteNode = noteText
        ? el('div', {
            className: 'purchase-note-box' + (isPublic ? ' is-public' : ''),
            text: noteText
          })
        : el('div', { className: 'purchase-no-note', text: t('confirmNoNote') });

      const leftActions = [];
      if (noteText) {
        leftActions.push(
          el(
            'button',
            {
              type: 'button',
              className: 'btn btn-secondary btn-sm',
              onClick: () => togglePurchaseVisibility(p)
            },
            [
              iconSpan(isPublic ? 'lock' : 'eye'),
              el('span', { text: t(isPublic ? 'btnMakePrivate' : 'btnMakePublic') })
            ]
          )
        );
      }

      const actions = el('div', { className: 'purchase-card-actions' }, [
        el('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;' }, leftActions),
        el(
          'button',
          {
            type: 'button',
            className: 'btn btn-danger-soft btn-sm',
            onClick: () => askUndoPurchase(p)
          },
          [iconSpan('undo'), el('span', { text: t('btnUndoPurchase') })]
        )
      ]);

      frag.appendChild(el('article', { className: 'purchase-card' }, [head, noteNode, actions]));
    }

    dom.purchasesList.appendChild(frag);
  }

  async function togglePurchaseVisibility(purchase) {
    try {
      const resp = await apiFetch('/api/admin/purchases/' + encodeURIComponent(purchase.id), {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ isNotePublic: !purchase.isNotePublic })
      });
      if (!resp.ok) {
        const errData = await resp.json().catch(() => ({}));
        showToast(translateApiError(errData.error || errData.message), 'error');
        return;
      }
      showToast(t('toastVisibilityUpdated'), 'success');
      await loadAdminState();
    } catch (err) {
      if (err && err.status === 401) return;
      console.error('Toggle visibility failed:', err);
      showToast(t('loadErrorDesc'), 'error');
    }
  }

  function askUndoPurchase(purchase) {
    const title = pickLocalized(purchase.giftTitleCa, purchase.giftTitleEs) || '—';
    openConfirmModal({
      title: t('confirmUndoTitle'),
      body: t('confirmUndoBody', { title, buyer: purchase.buyerName || '' }),
      confirmLabel: t('confirmUndoBtn'),
      onConfirm: async () => {
        const resp = await apiFetch('/api/admin/purchases/' + encodeURIComponent(purchase.id), {
          method: 'DELETE'
        });
        if (!resp.ok) throw new Error('HTTP ' + resp.status);
        showToast(t('toastPurchaseUndone'), 'success');
        await loadAdminState();
      }
    });
  }

  /* ========================================================================
     Tab 3: Settings & Telegram Test
     ======================================================================== */
  function populateSettingsForm() {
    dom.setBabyName.value = state.settings.babyName || 'Jana';
    dom.setDueDate.value = state.settings.dueDate || '';
    dom.setWelcomeCa.value = state.settings.welcomeCa || '';
    dom.setWelcomeEs.value = state.settings.welcomeEs || '';
    dom.setShippingAddress.value = state.settings.shippingAddress || '';
    dom.setDefaultLang.value = state.settings.defaultLang === 'es' ? 'es' : 'ca';
    dom.setGuestPassword.value = state.settings.guestPassword || '';
    dom.setContact1Name.value = state.settings.contact1Name || 'Raquel';
    dom.setContact1Phone.value = state.settings.contact1Phone || '';
    dom.setContact2Name.value = state.settings.contact2Name || 'Eloi';
    dom.setContact2Phone.value = state.settings.contact2Phone || '';
  }

  function renderTelegramStatus() {
    const ok = state.telegramConfigured;
    dom.telegramStatusPill.className = 'telegram-status-pill ' + (ok ? 'ok' : 'off');
    dom.telegramStatusPill.textContent = '';
    dom.telegramStatusPill.appendChild(iconSpan(ok ? 'check' : 'info'));
    dom.telegramStatusPill.appendChild(el('span', { text: t(ok ? 'telegramOk' : 'telegramOff') }));
    dom.telegramHelpText.textContent = t(ok ? 'telegramHelpOk' : 'telegramHelpOff');
  }

  async function handleSaveSettings(evt) {
    evt.preventDefault();
    dom.btnSaveSettings.disabled = true;
    dom.btnSaveSettings.textContent = t('btnSaving');

    const payload = {
      babyName: dom.setBabyName.value.trim() || 'Jana',
      dueDate: dom.setDueDate.value.trim(),
      welcomeCa: dom.setWelcomeCa.value.trim(),
      welcomeEs: dom.setWelcomeEs.value.trim(),
      shippingAddress: dom.setShippingAddress.value.trim(),
      defaultLang: dom.setDefaultLang.value === 'es' ? 'es' : 'ca',
      guestPassword: dom.setGuestPassword.value.trim(),
      contact1Name: dom.setContact1Name.value.trim() || 'Raquel',
      contact1Phone: dom.setContact1Phone.value.trim(),
      contact2Name: dom.setContact2Name.value.trim() || 'Eloi',
      contact2Phone: dom.setContact2Phone.value.trim()
    };

    try {
      const resp = await apiFetch('/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!resp.ok) {
        const errData = await resp.json().catch(() => ({}));
        showToast(translateApiError(errData.error || errData.message), 'error');
        return;
      }
      showToast(t('toastSettingsSaved'), 'success');
      await loadAdminState();
    } catch (err) {
      if (err && err.status === 401) return;
      console.error('Save settings error:', err);
      showToast(t('loadErrorDesc'), 'error');
    } finally {
      dom.btnSaveSettings.disabled = false;
      dom.btnSaveSettings.textContent = t('btnSaveSettings');
    }
  }

  async function handleTelegramTest() {
    dom.btnTelegramTest.disabled = true;
    dom.btnTelegramTest.textContent = t('btnSendingTest');
    dom.telegramTestMsg.hidden = true;

    try {
      const resp = await apiFetch('/api/admin/telegram/test', {
        method: 'POST',
        headers: { Accept: 'application/json' }
      });
      const data = await resp.json().catch(() => ({ ok: false, error: 'HTTP ' + resp.status }));

      if (resp.ok && data && data.ok) {
        dom.telegramTestMsg.className = 'form-success-inline';
        dom.telegramTestMsg.textContent = t('telegramTestOk');
        dom.telegramTestMsg.hidden = false;
      } else {
        dom.telegramTestMsg.className = 'form-error';
        dom.telegramTestMsg.textContent = t('telegramTestErr', {
          error: translateApiError(data && data.error, null, 'errApi_telegram_error')
        });
        dom.telegramTestMsg.hidden = false;
      }
    } catch (err) {
      if (err && err.status === 401) return;
      dom.telegramTestMsg.className = 'form-error';
      dom.telegramTestMsg.textContent = t('telegramTestErr', { error: err.message || 'Network' });
      dom.telegramTestMsg.hidden = false;
    } finally {
      dom.btnTelegramTest.disabled = false;
      dom.btnTelegramTest.textContent = t('btnTelegramTest');
    }
  }

  /* ========================================================================
     Reusable Confirmation Modal
     ======================================================================== */
  function openConfirmModal({ title, body, confirmLabel, onConfirm }) {
    state.confirmModal.open = true;
    state.confirmModal.onConfirm = onConfirm;
    state.confirmModal.busy = false;
    dom.confirmModalTitle.textContent = title;
    dom.confirmModalBody.textContent = body;
    dom.confirmModalOk.textContent = confirmLabel;
    dom.confirmModalOk.disabled = false;
    dom.confirmModal.hidden = false;
    document.body.style.overflow = 'hidden';
  }

  function closeConfirmModal(force = false) {
    if (state.confirmModal.busy && !force) return;
    state.confirmModal.open = false;
    state.confirmModal.onConfirm = null;
    dom.confirmModal.hidden = true;
    document.body.style.overflow = '';
  }

  async function executeConfirmModal() {
    if (state.confirmModal.busy || typeof state.confirmModal.onConfirm !== 'function') return;
    state.confirmModal.busy = true;
    dom.confirmModalOk.disabled = true;
    try {
      await state.confirmModal.onConfirm();
      state.confirmModal.busy = false;
      closeConfirmModal(true);
    } catch (err) {
      state.confirmModal.busy = false;
      dom.confirmModalOk.disabled = false;
      if (err && err.status === 401) return;
      console.error('Confirm action failed:', err);
      showToast(t('loadErrorDesc'), 'error');
    }
  }

  /* ========================================================================
     Event Binding
     ======================================================================== */
  function bindEvents() {
    // Login
    dom.loginForm.addEventListener('submit', handleLogin);
    dom.togglePasswordBtn.addEventListener('click', () => {
      const isPwd = dom.loginPassword.type === 'password';
      dom.loginPassword.type = isPwd ? 'text' : 'password';
    });
    dom.toggleGuestPwdBtn.addEventListener('click', () => {
      const isPwd = dom.setGuestPassword.type === 'password';
      dom.setGuestPassword.type = isPwd ? 'text' : 'password';
    });

    dom.topbarLogout.addEventListener('click', handleLogout);
    dom.settingsLogout.addEventListener('click', handleLogout);

    // Tabs
    document.querySelectorAll('[data-admin-tab]').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.getAttribute('data-admin-tab')));
    });

    // Gifts tab
    dom.giftSearch.addEventListener('input', () => {
      state.giftSearch = dom.giftSearch.value;
      renderGiftsList();
    });
    dom.btnAddGift.addEventListener('click', () => openGiftModal(null));

    // Purchases tab
    document.querySelectorAll('[data-purchase-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.purchaseFilter = btn.getAttribute('data-purchase-filter');
        document.querySelectorAll('[data-purchase-filter]').forEach((b) => {
          b.classList.toggle('active', b === btn);
        });
        renderPurchasesList();
      });
    });

    dom.btnPrint.addEventListener('click', () => {
      switchTab('purchases');
      window.print();
    });

    // Settings tab
    dom.settingsForm.addEventListener('submit', handleSaveSettings);
    dom.btnTelegramTest.addEventListener('click', handleTelegramTest);

    // Gift Modal
    dom.giftModalClose.addEventListener('click', () => closeGiftModal());
    dom.giftFormCancel.addEventListener('click', () => closeGiftModal());
    dom.giftModal.addEventListener('click', (evt) => {
      if (evt.target === dom.giftModal) closeGiftModal();
    });

    dom.storeTypeOnline.addEventListener('click', () => setStoreTypeUI('online'));
    dom.storeTypePhysical.addEventListener('click', () => setStoreTypeUI('physical'));
    dom.priorityNormal.addEventListener('click', () => setPriorityUI('normal'));
    dom.priorityEssential.addEventListener('click', () => setPriorityUI('essential'));

    dom.btnAutofill.addEventListener('click', handleAutofill);

    dom.btnUploadPhoto.addEventListener('click', () => dom.giftPhotoFile.click());
    dom.giftPhotoFile.addEventListener('change', () => {
      const file = dom.giftPhotoFile.files && dom.giftPhotoFile.files[0];
      if (file) handlePhotoUpload(file);
    });
    dom.btnClearPhoto.addEventListener('click', () => {
      dom.giftImageUrl.value = '';
      updatePhotoPreview('');
    });
    dom.giftImageUrl.addEventListener('input', () => {
      updatePhotoPreview(dom.giftImageUrl.value);
    });

    dom.giftForm.addEventListener('submit', handleSaveGift);

    // Confirm Modal
    dom.confirmModalClose.addEventListener('click', () => closeConfirmModal());
    dom.confirmModalCancel.addEventListener('click', () => closeConfirmModal());
    dom.confirmModalOk.addEventListener('click', executeConfirmModal);
    dom.confirmModal.addEventListener('click', (evt) => {
      if (evt.target === dom.confirmModal) closeConfirmModal();
    });

    document.addEventListener('keydown', (evt) => {
      if (evt.key === 'Escape') {
        if (state.confirmModal.open) closeConfirmModal();
        else if (state.giftModal.open) closeGiftModal();
      }
    });

    I18N.onChange(() => {
      if (state.authenticated) {
        renderAll();
      } else {
        document.title = t('pageTitleAdmin', { name: babyName() });
      }
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    cacheDom();
    I18N.bindLangSwitcher();
    bindEvents();
    checkSession();
  });
})(window, document);
