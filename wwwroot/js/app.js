/* ==========================================================================
   Jana — Public Wishlist & Wishes Wall Logic
   ========================================================================== */
(function (window, document) {
  'use strict';

  const I18N = window.JanaI18N;
  const { t, translateApiError, pickLocalized, formatPrice, formatDate, safeUrl, el, iconSpan, showToast } = I18N;

  const state = {
    locked: false,
    settings: {
      babyName: 'Jana',
      dueDate: '',
      welcomeCa: '',
      welcomeEs: '',
      defaultLang: 'ca',
      shippingAddress: '',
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
    gifts: [],
    publicWishes: [],
    filters: {
      query: '',
      status: 'all',
      category: 'all'
    },
    modal: {
      open: false,
      step: 1,
      gift: null,
      submitting: false,
      completedSummary: null,
      draft: {
        buyerName: '',
        quantity: 1,
        note: '',
        isNotePublic: false
      }
    }
  };

  // DOM References
  const dom = {};

  function cacheDom() {
    dom.navBabyName = document.getElementById('nav-baby-name');
    dom.navWishesPill = document.getElementById('nav-wishes-pill');
    dom.navWishesCount = document.getElementById('nav-wishes-count');
    dom.guestGate = document.getElementById('guest-gate');
    dom.guestGateTitle = document.getElementById('guest-gate-title');
    dom.guestGateForm = document.getElementById('guest-gate-form');
    dom.guestPasswordInput = document.getElementById('guest-password-input');
    dom.guestTogglePwd = document.getElementById('guest-toggle-pwd');
    dom.guestGateError = document.getElementById('guest-gate-error');
    dom.guestGateSubmit = document.getElementById('guest-gate-submit');
    dom.publicContent = document.getElementById('public-content');
    dom.siteFooter = document.getElementById('site-footer');
    dom.footerContactsWrap = document.getElementById('footer-contacts-wrap');
    dom.footerContactsList = document.getElementById('footer-contacts-list');
    dom.heroTitle = document.getElementById('hero-title');
    dom.heroMeta = document.getElementById('hero-meta');
    dom.heroDuePill = document.getElementById('hero-due-pill');
    dom.heroWelcome = document.getElementById('hero-welcome');
    dom.progressText = document.getElementById('progress-text');
    dom.progressFill = document.getElementById('progress-fill');
    dom.progressBarWrap = document.getElementById('progress-bar-wrap');
    dom.searchInput = document.getElementById('search-input');
    dom.searchClear = document.getElementById('search-clear');
    dom.categoryStrip = document.getElementById('category-strip');
    dom.resultsSummary = document.getElementById('results-summary');
    dom.loadingState = document.getElementById('loading-state');
    dom.errorState = document.getElementById('error-state');
    dom.retryBtn = document.getElementById('retry-btn');
    dom.giftsGrid = document.getElementById('gifts-grid');
    dom.giftsEmpty = document.getElementById('gifts-empty');
    dom.wishesTitle = document.getElementById('wishes-title');
    dom.wishesGrid = document.getElementById('wishes-grid');
    dom.wishesEmpty = document.getElementById('wishes-empty');
    dom.footerParents = document.getElementById('footer-parents');
    dom.footerText = document.getElementById('footer-text');

    // Purchase Modal
    dom.modal = document.getElementById('purchase-modal');
    dom.modalClose = document.getElementById('purchase-modal-close');
    dom.stepsBar = document.getElementById('purchase-steps');
    dom.stepDot1 = document.getElementById('step-dot-1');
    dom.stepDot2 = document.getElementById('step-dot-2');
    dom.purchasePreview = document.getElementById('purchase-preview');
    dom.modalBuyGuide = document.getElementById('modal-buy-guide');
    dom.modalShippingBox = document.getElementById('modal-shipping-box');
    dom.modalShippingText = document.getElementById('modal-shipping-text');
    dom.modalShippingCopy = document.getElementById('modal-shipping-copy');
    dom.step1Form = document.getElementById('purchase-step-1');
    dom.buyerName = document.getElementById('buyer-name');
    dom.quantityGroup = document.getElementById('quantity-group');
    dom.buyerQuantity = document.getElementById('buyer-quantity');
    dom.buyerNoteLabel = document.getElementById('buyer-note-label');
    dom.buyerNote = document.getElementById('buyer-note');
    dom.noteCounter = document.getElementById('note-counter');
    dom.visCardPrivate = document.getElementById('vis-card-private');
    dom.visCardPublic = document.getElementById('vis-card-public');
    dom.visPublicDesc = document.getElementById('vis-public-desc');
    dom.step1Error = document.getElementById('step1-error');
    dom.step1Cancel = document.getElementById('step1-cancel');
    dom.step2Box = document.getElementById('purchase-step-2');
    dom.confirmGiftName = document.getElementById('confirm-gift-name');
    dom.confirmBuyerName = document.getElementById('confirm-buyer-name');
    dom.confirmNoteWrap = document.getElementById('confirm-note-wrap');
    dom.step2Error = document.getElementById('step2-error');
    dom.step2Back = document.getElementById('step2-back');
    dom.step2Confirm = document.getElementById('step2-confirm');
    dom.step3Box = document.getElementById('purchase-step-3');
    dom.successTitle = document.getElementById('success-title');
    dom.successBody = document.getElementById('success-body');
    dom.successShippingBox = document.getElementById('success-shipping-box');
    dom.successShippingText = document.getElementById('success-shipping-text');
    dom.successShippingCopy = document.getElementById('success-shipping-copy');
    dom.successStoreWrap = document.getElementById('success-store-wrap');
    dom.successStoreLink = document.getElementById('success-store-link');
    dom.successStoreLinkText = document.getElementById('success-store-link-text');
    dom.successWishesLink = document.getElementById('success-wishes-link');
    dom.successDone = document.getElementById('success-done');
  }

  function babyName() {
    const raw = state.settings && state.settings.babyName ? String(state.settings.babyName).trim() : '';
    return raw || 'Jana';
  }

  function showGuestGate(meta) {
    state.locked = true;
    if (meta && meta.babyName) {
      state.settings.babyName = String(meta.babyName);
    }
    if (meta && meta.defaultLang) {
      state.settings.defaultLang = meta.defaultLang;
      I18N.applyServerDefaultLang(meta.defaultLang);
    }
    if (state.modal.open) {
      state.modal.submitting = false;
      closePurchaseModal();
    }
    dom.publicContent.hidden = true;
    dom.siteFooter.hidden = true;
    dom.navWishesPill.hidden = true;
    dom.guestGate.hidden = false;
    dom.guestGateError.hidden = true;
    renderGuestGateTexts();
    window.setTimeout(() => dom.guestPasswordInput.focus(), 60);
  }

  function showPublicContent() {
    state.locked = false;
    dom.guestGate.hidden = true;
    dom.publicContent.hidden = false;
    dom.siteFooter.hidden = false;
    dom.navWishesPill.hidden = false;
  }

  function renderGuestGateTexts() {
    const name = babyName();
    document.title = t('pageTitlePublic', { name });
    dom.navBabyName.textContent = name;
    dom.guestGateTitle.textContent = t('guestGateTitle', { name });
  }

  async function handleGuestUnlock(evt) {
    evt.preventDefault();
    dom.guestGateError.hidden = true;
    const password = dom.guestPasswordInput.value;
    if (!password) {
      dom.guestGateError.textContent = t('guestGateWrongPwd');
      dom.guestGateError.hidden = false;
      dom.guestPasswordInput.focus();
      return;
    }

    dom.guestGateSubmit.disabled = true;
    dom.guestGateSubmit.textContent = t('guestGateChecking');

    try {
      const resp = await fetch('/api/public/unlock', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ password })
      });

      if (!resp.ok) {
        dom.guestGateError.textContent = resp.status === 429
          ? t('guestGateRateLimited')
          : t('guestGateWrongPwd');
        dom.guestGateError.hidden = false;
        dom.guestPasswordInput.select();
        return;
      }

      dom.guestPasswordInput.value = '';
      await loadPublicState(true);
    } catch (err) {
      console.error('Guest unlock error:', err);
      dom.guestGateError.textContent = t('loadErrorDesc');
      dom.guestGateError.hidden = false;
    } finally {
      dom.guestGateSubmit.disabled = false;
      dom.guestGateSubmit.textContent = t('guestGateBtn');
    }
  }

  async function loadPublicState(showLoader = false) {
    if (showLoader && !state.locked) {
      dom.loadingState.hidden = false;
      dom.errorState.hidden = true;
      dom.giftsGrid.hidden = true;
      dom.giftsEmpty.hidden = true;
    }

    try {
      const resp = await fetch('/api/public/state', {
        credentials: 'same-origin',
        headers: { Accept: 'application/json' },
        cache: 'no-store'
      });

      if (resp.status === 401) {
        let meta = null;
        try { meta = await resp.json(); } catch (_) {}
        showGuestGate(meta);
        return;
      }

      if (!resp.ok) throw new Error('HTTP ' + resp.status);
      const data = await resp.json();

      state.settings = data.settings || state.settings;
      state.stats = data.stats || state.stats;
      state.gifts = Array.isArray(data.gifts) ? data.gifts : [];
      state.publicWishes = Array.isArray(data.publicWishes) ? data.publicWishes : [];

      I18N.applyServerDefaultLang(state.settings.defaultLang);

      showPublicContent();
      dom.loadingState.hidden = true;
      dom.errorState.hidden = true;
      renderAll();
    } catch (err) {
      console.error('Failed to load registry state:', err);
      showPublicContent();
      dom.loadingState.hidden = true;
      dom.giftsGrid.hidden = true;
      dom.giftsEmpty.hidden = true;
      dom.errorState.hidden = false;
    }
  }

  function renderAll() {
    if (state.locked) {
      renderGuestGateTexts();
      return;
    }
    renderHeaderAndHero();
    renderCategoryChips();
    renderGifts();
    renderWishesWall();
    renderFooterContacts();
    if (state.modal.open) {
      refreshModalTexts();
    }
  }

  function buildWhatsAppUrl(rawPhone) {
    const trimmed = String(rawPhone || '').trim();
    if (!trimmed) return '';
    let digits = trimmed.replace(/[^\d]/g, '');
    if (trimmed.startsWith('00')) {
      digits = digits.slice(2);
    } else if (!trimmed.startsWith('+') && digits.length === 9 && /^[6789]/.test(digits)) {
      digits = '34' + digits;
    }
    if (digits.length < 7 || digits.length > 15) return '';
    return 'https://wa.me/' + digits;
  }

  function buildTelHref(rawPhone) {
    const cleaned = String(rawPhone || '').replace(/[^\d+]/g, '');
    return cleaned.length >= 6 ? 'tel:' + cleaned : '';
  }

  function renderFooterContacts() {
    const contacts = [
      {
        name: (state.settings.contact1Name || '').trim() || 'Raquel',
        phone: (state.settings.contact1Phone || '').trim()
      },
      {
        name: (state.settings.contact2Name || '').trim() || 'Eloi',
        phone: (state.settings.contact2Phone || '').trim()
      }
    ].filter((c) => c.phone.length > 0);

    dom.footerContactsList.textContent = '';
    if (contacts.length === 0) {
      dom.footerContactsWrap.hidden = true;
      return;
    }

    dom.footerContactsWrap.hidden = false;
    for (const c of contacts) {
      const waUrl = buildWhatsAppUrl(c.phone);
      const telHref = buildTelHref(c.phone);

      const phoneNode = telHref
        ? el('a', { href: telHref, className: 'contact-phone', text: c.phone })
        : el('span', { className: 'contact-phone', text: c.phone });

      const actions = [];
      if (waUrl) {
        actions.push(
          el(
            'a',
            {
              href: waUrl,
              target: '_blank',
              rel: 'noopener noreferrer',
              className: 'contact-wa-btn',
              'aria-label': t('contactWhatsappAria', { name: c.name }),
              title: t('contactWhatsappAria', { name: c.name })
            },
            [iconSpan('whatsapp'), el('span', { text: 'WhatsApp' })]
          )
        );
      }

      actions.push(
        el(
          'button',
          {
            type: 'button',
            className: 'contact-copy-btn',
            title: t('contactCopyPhone'),
            'aria-label': t('contactCopyPhone'),
            onClick: () => copyTextToClipboard(c.phone, 'contactPhoneCopied')
          },
          [iconSpan('copy')]
        )
      );

      dom.footerContactsList.appendChild(
        el('div', { className: 'contact-chip' }, [
          el('div', { className: 'contact-chip-main' }, [
            el('span', { className: 'contact-name', text: c.name }),
            phoneNode
          ]),
          el('div', { className: 'contact-chip-actions' }, actions)
        ])
      );
    }
  }

  function renderHeaderAndHero() {
    const name = babyName();
    document.title = t('pageTitlePublic', { name });
    dom.navBabyName.textContent = name;
    dom.heroTitle.textContent = t('heroTitle', { name });
    dom.wishesTitle.textContent = t('wishesTitle', { name });
    dom.footerParents.textContent = t('footerParentsLine', { name });
    dom.footerText.textContent = t('footerMadeWith', { name });
    dom.buyerNoteLabel.textContent = t('noteLabel', { name });
    dom.visPublicDesc.textContent = t('visPublicDesc', { name });

    const shipping = (state.settings.shippingAddress || '').trim();
    dom.modalShippingText.textContent = shipping;

    const wishesCount = state.publicWishes.length;
    dom.navWishesCount.textContent = String(wishesCount);

    const due = (state.settings.dueDate || '').trim();
    if (due) {
      dom.heroDuePill.textContent = t('heroDueDate', { date: due });
      dom.heroMeta.hidden = false;
    } else {
      dom.heroMeta.hidden = true;
    }

    const welcome = pickLocalized(state.settings.welcomeCa, state.settings.welcomeEs);
    dom.heroWelcome.textContent = welcome;
    dom.heroWelcome.hidden = !welcome;

    const totalUnits = Number(state.stats.totalUnits) || 0;
    const purchasedUnits = Number(state.stats.purchasedUnits) || 0;
    if (totalUnits > 0) {
      const pct = Math.min(100, Math.round((purchasedUnits / totalUnits) * 100));
      dom.progressText.textContent = t('heroProgressCount', { purchased: purchasedUnits, total: totalUnits });
      dom.progressFill.style.width = pct + '%';
      dom.progressBarWrap.setAttribute('aria-valuenow', String(pct));
    } else {
      dom.progressText.textContent = t('heroProgressEmpty');
      dom.progressFill.style.width = '0%';
      dom.progressBarWrap.setAttribute('aria-valuenow', '0');
    }
  }

  function renderCategoryChips() {
    dom.categoryStrip.textContent = '';
    const keys = ['all', ...I18N.CATEGORIES];

    for (const cat of keys) {
      const isActive = state.filters.category === cat;
      const btn = el(
        'button',
        {
          type: 'button',
          className: 'cat-chip' + (isActive ? ' active' : ''),
          'aria-pressed': isActive ? 'true' : 'false',
          onClick: () => {
            state.filters.category = cat;
            renderCategoryChips();
            renderGifts();
          }
        },
        [iconSpan('cat_' + cat), el('span', { text: t('cat_' + cat) })]
      );
      dom.categoryStrip.appendChild(btn);
    }
  }

  function getFilteredGifts() {
    const q = state.filters.query.trim().toLowerCase();
    return state.gifts.filter((g) => {
      if (state.filters.status === 'available' && g.isCompleted) return false;
      if (state.filters.status === 'completed' && !g.isCompleted) return false;
      if (state.filters.category !== 'all' && (g.category || 'otros') !== state.filters.category) return false;

      if (q) {
        const hay = [
          g.titleCa,
          g.titleEs,
          g.descriptionCa,
          g.descriptionEs,
          g.storeName,
          g.storeAddress,
          t('cat_' + (g.category || 'otros'))
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function createGiftPlaceholder(category) {
    return el('div', { className: 'gift-placeholder' }, [
      iconSpan('giftLarge'),
      el('span', {
        style: 'font-size:0.78rem;font-weight:700;color:var(--ink-muted);',
        text: t('cat_' + (category || 'otros'))
      })
    ]);
  }

  function buildGiftCard(gift) {
    const title = pickLocalized(gift.titleCa, gift.titleEs) || '—';
    const desc = pickLocalized(gift.descriptionCa, gift.descriptionEs);
    const category = I18N.CATEGORIES.includes(gift.category) ? gift.category : 'otros';
    const priceText = formatPrice(gift.price, gift.currency);
    const imgSrc = safeUrl(gift.imageUrl, true);
    const storeUrl = safeUrl(gift.storeUrl, false);
    const isOnline = (gift.storeType || 'online') === 'online';
    const qty = Number(gift.quantity) || 1;
    const remaining = Number(gift.remainingCount) || 0;
    const isCompleted = Boolean(gift.isCompleted) || remaining <= 0;

    // Media Container
    const media = el('div', { className: 'gift-media' });
    if (imgSrc) {
      const img = el('img', {
        src: imgSrc,
        alt: title,
        loading: 'lazy'
      });
      img.addEventListener('error', () => {
        img.remove();
        media.prepend(createGiftPlaceholder(category));
      });
      media.appendChild(img);
    } else {
      media.appendChild(createGiftPlaceholder(category));
    }

    // Top overlay badges
    const leftBadges = el('div', { className: 'badge-group' });
    if (gift.priority === 'essential') {
      leftBadges.appendChild(
        el('span', { className: 'badge badge-essential' }, [
          iconSpan('star'),
          el('span', { text: t('badgeEssential') })
        ])
      );
    }
    const rightBadges = el('div', { className: 'badge-group' });
    rightBadges.appendChild(
      el('span', { className: 'badge badge-store' }, [
        iconSpan(isOnline ? 'globe' : 'pin'),
        el('span', { text: t(isOnline ? 'storeOnline' : 'storePhysical') })
      ])
    );

    media.appendChild(el('div', { className: 'gift-media-badges' }, [leftBadges, rightBadges]));

    // Body
    const topRow = el('div', { className: 'gift-top-row' }, [
      el('span', { className: 'gift-category-tag' }, [
        iconSpan('cat_' + category),
        el('span', { text: t('cat_' + category) })
      ]),
      priceText ? el('span', { className: 'gift-price', text: priceText }) : null
    ]);

    const bodyChildren = [
      topRow,
      el('h3', { className: 'gift-title', text: title }),
      desc ? el('p', { className: 'gift-desc', text: desc }) : null
    ];

    // Store info box (Online or Physical)
    const storeName = (gift.storeName || '').trim();
    const storeAddr = (gift.storeAddress || '').trim();
    if (isOnline && (storeName || storeUrl)) {
      const row = el('div', { className: 'store-row' }, [
        storeName
          ? el('span', { className: 'store-name' }, [iconSpan('globe'), el('span', { text: storeName })])
          : el('span', { className: 'store-name' }, [iconSpan('globe'), el('span', { text: t('storeOnline') })]),
        storeUrl
          ? el(
              'a',
              {
                href: storeUrl,
                target: '_blank',
                rel: 'noopener noreferrer',
                className: 'store-link'
              },
              [el('span', { text: t('viewInStore') }), iconSpan('external')]
            )
          : null
      ]);
      bodyChildren.push(el('div', { className: 'gift-store-box' }, [row]));
    } else if (!isOnline && (storeName || storeAddr)) {
      const physChildren = [];
      if (storeName) {
        physChildren.push(
          el('div', { className: 'store-name' }, [iconSpan('pin'), el('span', { text: storeName })])
        );
      }
      if (storeAddr) {
        physChildren.push(el('div', { className: 'store-address', text: storeAddr }));
        const mapsQuery = encodeURIComponent(storeName ? storeName + ', ' + storeAddr : storeAddr);
        physChildren.push(
          el(
            'a',
            {
              href: 'https://www.google.com/maps/search/?api=1&query=' + mapsQuery,
              target: '_blank',
              rel: 'noopener noreferrer',
              className: 'store-maps-link'
            },
            [iconSpan('pin'), el('span', { text: t('openInMaps') }), iconSpan('external')]
          )
        );
      }
      bodyChildren.push(el('div', { className: 'gift-store-box' }, physChildren));
    }

    // Footer status pill + action button
    let statusBadge;
    if (isCompleted) {
      statusBadge = el('span', { className: 'badge badge-completed', text: t('statusCompleted') });
    } else if (qty > 1) {
      statusBadge = el('span', {
        className: remaining < qty ? 'badge badge-partial' : 'badge badge-available',
        text: t('statusRemaining', { remaining, total: qty })
      });
    } else {
      statusBadge = el('span', { className: 'badge badge-available', text: t('statusAvailable') });
    }

    const actionEl = isCompleted
      ? el('div', { className: 'btn-completed-badge' }, [
          iconSpan('check'),
          el('span', { text: t('completedBtn') })
        ])
      : el(
          'button',
          {
            type: 'button',
            className: 'btn btn-primary btn-block',
            onClick: () => openPurchaseModal(gift)
          },
          [iconSpan('gift'), el('span', { text: t('buyBtn') })]
        );

    bodyChildren.push(
      el('div', { className: 'gift-footer' }, [
        el('div', { className: 'gift-status-line' }, [statusBadge]),
        actionEl
      ])
    );

    const card = el('article', { className: 'gift-card' + (isCompleted ? ' is-completed' : '') }, [
      media,
      el('div', { className: 'gift-body' }, bodyChildren)
    ]);
    return card;
  }

  function renderGifts() {
    const filtered = getFilteredGifts();
    dom.giftsGrid.textContent = '';

    if (state.gifts.length === 0) {
      dom.resultsSummary.textContent = '';
      dom.giftsGrid.hidden = true;
      dom.giftsEmpty.hidden = false;
      dom.giftsEmpty.textContent = '';
      dom.giftsEmpty.appendChild(
        el('div', { className: 'empty-state-icon' }, [iconSpan('gift')])
      );
      dom.giftsEmpty.appendChild(el('h3', { text: t('emptyRegistryTitle') }));
      dom.giftsEmpty.appendChild(el('p', { text: t('emptyRegistryDesc', { name: babyName() }) }));
      return;
    }

    dom.resultsSummary.textContent =
      filtered.length === 1 && state.gifts.length === 1
        ? t('resultsCountOne')
        : t('resultsCount', { shown: filtered.length, total: state.gifts.length });

    if (filtered.length === 0) {
      dom.giftsGrid.hidden = true;
      dom.giftsEmpty.hidden = false;
      dom.giftsEmpty.textContent = '';
      dom.giftsEmpty.appendChild(el('div', { className: 'empty-state-icon' }, [iconSpan('sparkle')]));
      dom.giftsEmpty.appendChild(el('h3', { text: t('noGiftsTitle') }));
      dom.giftsEmpty.appendChild(el('p', { text: t('noGiftsDesc') }));
      dom.giftsEmpty.appendChild(
        el('div', { style: 'margin-top:16px;' }, [
          el('button', {
            type: 'button',
            className: 'btn btn-secondary btn-sm',
            text: t('resetFilters'),
            onClick: resetFilters
          })
        ])
      );
      return;
    }

    dom.giftsEmpty.hidden = true;
    dom.giftsGrid.hidden = false;
    const frag = document.createDocumentFragment();
    for (const gift of filtered) {
      frag.appendChild(buildGiftCard(gift));
    }
    dom.giftsGrid.appendChild(frag);
  }

  function resetFilters() {
    state.filters.query = '';
    state.filters.status = 'all';
    state.filters.category = 'all';
    dom.searchInput.value = '';
    dom.searchClear.hidden = true;
    document.querySelectorAll('[data-status-filter]').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-status-filter') === 'all');
    });
    renderCategoryChips();
    renderGifts();
  }

  function renderWishesWall() {
    dom.wishesGrid.textContent = '';
    const wishes = state.publicWishes || [];

    if (wishes.length === 0) {
      dom.wishesGrid.hidden = true;
      dom.wishesEmpty.hidden = false;
      dom.wishesEmpty.textContent = '';
      dom.wishesEmpty.appendChild(el('div', { className: 'empty-state-icon' }, [iconSpan('heart')]));
      dom.wishesEmpty.appendChild(el('h3', { text: t('wishesEmptyTitle') }));
      dom.wishesEmpty.appendChild(el('p', { text: t('wishesEmptyDesc', { name: babyName() }) }));
      return;
    }

    dom.wishesEmpty.hidden = true;
    dom.wishesGrid.hidden = false;
    const frag = document.createDocumentFragment();

    for (const w of wishes) {
      const giftTitle = pickLocalized(w.giftTitleCa, w.giftTitleEs);
      const dateStr = formatDate(w.createdAt);

      const card = el('article', { className: 'wish-card' }, [
        el('div', { className: 'wish-quote-mark', 'aria-hidden': 'true', text: '“' }),
        el('p', { className: 'wish-text', text: w.note || '' }),
        el('div', { className: 'wish-footer' }, [
          el('div', { className: 'wish-author-row' }, [
            el('span', { className: 'wish-author', text: w.buyerName || '' }),
            dateStr ? el('span', { className: 'wish-date', text: dateStr }) : null
          ]),
          giftTitle
            ? el('span', { className: 'wish-gift-pill' }, [iconSpan('gift'), el('span', { text: giftTitle })])
            : null
        ])
      ]);
      frag.appendChild(card);
    }

    dom.wishesGrid.appendChild(frag);
  }

  /* ========================================================================
     2-Step Purchase Confirmation Modal
     ======================================================================== */
  function openPurchaseModal(gift) {
    state.modal.open = true;
    state.modal.step = 1;
    state.modal.gift = gift;
    state.modal.submitting = false;
    state.modal.completedSummary = null;
    state.modal.draft = {
      buyerName: '',
      quantity: 1,
      note: '',
      isNotePublic: false
    };

    dom.buyerName.value = '';
    dom.buyerNote.value = '';
    dom.noteCounter.textContent = '0 / 1000';
    dom.step1Error.hidden = true;
    dom.step2Error.hidden = true;

    // Default privacy-first: Privada
    setNoteVisibilityUI(false);

    // Quantity selector if remaining > 1
    const rem = Math.max(1, Number(gift.remainingCount) || 1);
    dom.buyerQuantity.textContent = '';
    for (let i = 1; i <= rem; i++) {
      dom.buyerQuantity.appendChild(
        el('option', {
          value: String(i),
          text: t(i === 1 ? 'quantityOption' : 'quantityOptionPlural', { n: i })
        })
      );
    }
    dom.buyerQuantity.value = '1';
    dom.quantityGroup.hidden = rem <= 1;

    renderPurchasePreview(gift);
    renderModalBuyGuide(gift);
    dom.modalShippingBox.open = false;
    showModalStep(1);
    dom.modal.hidden = false;
    document.body.style.overflow = 'hidden';
    window.setTimeout(() => dom.buyerName.focus(), 60);
  }

  function closePurchaseModal() {
    if (state.modal.submitting) return;
    state.modal.open = false;
    state.modal.gift = null;
    state.modal.completedSummary = null;
    dom.modal.hidden = true;
    document.body.style.overflow = '';
  }

  function renderPurchasePreview(gift) {
    dom.purchasePreview.textContent = '';
    const title = pickLocalized(gift.titleCa, gift.titleEs) || '—';
    const price = formatPrice(gift.price, gift.currency);
    const store = (gift.storeName || '').trim();
    const metaParts = [store, price].filter(Boolean);
    const imgSrc = safeUrl(gift.imageUrl, true);

    const thumb = el('div', { className: 'purchase-thumb' });
    if (imgSrc) {
      const img = el('img', { src: imgSrc, alt: title });
      img.addEventListener('error', () => {
        img.remove();
        thumb.appendChild(iconSpan('gift'));
      });
      thumb.appendChild(img);
    } else {
      thumb.appendChild(iconSpan('gift'));
    }

    dom.purchasePreview.appendChild(thumb);
    dom.purchasePreview.appendChild(
      el('div', { className: 'purchase-preview-info' }, [
        el('h4', { text: title }),
        metaParts.length ? el('div', { className: 'purchase-preview-meta', text: metaParts.join(' · ') }) : null
      ])
    );
  }

  function renderModalBuyGuide(gift) {
    dom.modalBuyGuide.textContent = '';
    const isOnline = (gift.storeType || 'online') === 'online';
    const storeName = (gift.storeName || '').trim();
    const storeUrl = safeUrl(gift.storeUrl, false);
    const storeAddr = (gift.storeAddress || '').trim();
    const customGuide = pickLocalized(gift.buyGuideCa, gift.buyGuideEs);

    if (isOnline && storeUrl) {
      dom.modalBuyGuide.appendChild(
        el('div', { className: 'modal-buy-guide-text' }, [
          iconSpan('info'),
          el('span', { text: customGuide || t('modalBuyGuideOnline') })
        ])
      );
      const label = storeName ? t('modalGoToStoreNamed', { store: storeName }) : t('modalGoToStore');
      dom.modalBuyGuide.appendChild(
        el(
          'a',
          {
            href: storeUrl,
            target: '_blank',
            rel: 'noopener noreferrer',
            className: 'btn btn-soft btn-sm modal-store-cta'
          },
          [iconSpan('globe'), el('span', { text: label }), iconSpan('external')]
        )
      );
    } else if (!isOnline && (storeName || storeAddr)) {
      dom.modalBuyGuide.appendChild(
        el('div', { className: 'modal-buy-guide-text' }, [
          iconSpan('info'),
          el('span', { text: customGuide || t('modalBuyGuidePhysical') })
        ])
      );
      const detailChildren = [];
      if (storeName) {
        detailChildren.push(
          el('div', { className: 'store-name' }, [iconSpan('pin'), el('span', { text: storeName })])
        );
      }
      if (storeAddr) {
        detailChildren.push(el('div', { className: 'store-address', text: storeAddr }));
        const mapsQuery = encodeURIComponent(storeName ? storeName + ', ' + storeAddr : storeAddr);
        detailChildren.push(
          el(
            'a',
            {
              href: 'https://www.google.com/maps/search/?api=1&query=' + mapsQuery,
              target: '_blank',
              rel: 'noopener noreferrer',
              className: 'store-maps-link'
            },
            [iconSpan('pin'), el('span', { text: t('openInMaps') }), iconSpan('external')]
          )
        );
      }
      dom.modalBuyGuide.appendChild(el('div', { className: 'modal-buy-guide-physical' }, detailChildren));
    } else {
      dom.modalBuyGuide.appendChild(
        el('div', { className: 'modal-buy-guide-text' }, [
          iconSpan('info'),
          el('span', { text: customGuide || t('modalBuyGuideGeneric') })
        ])
      );
    }
  }

  function setNoteVisibilityUI(isPublic) {
    state.modal.draft.isNotePublic = isPublic;
    const privInput = dom.visCardPrivate.querySelector('input');
    const pubInput = dom.visCardPublic.querySelector('input');
    privInput.checked = !isPublic;
    pubInput.checked = isPublic;
    dom.visCardPrivate.classList.toggle('selected-private', !isPublic);
    dom.visCardPublic.classList.toggle('selected-public', isPublic);
  }

  function showModalStep(step) {
    state.modal.step = step;
    dom.step1Form.hidden = step !== 1;
    dom.step2Box.hidden = step !== 2;
    dom.step3Box.hidden = step !== 3;
    dom.stepsBar.hidden = step === 3;
    dom.purchasePreview.hidden = step === 3;
    dom.modalBuyGuide.hidden = step !== 1;
    const hasShipping = Boolean((state.settings.shippingAddress || '').trim());
    dom.modalShippingBox.hidden = step !== 1 || !hasShipping;

    dom.stepDot1.className = 'step-dot ' + (step === 1 ? 'active' : 'done');
    dom.stepDot2.className = 'step-dot ' + (step === 2 ? 'active' : '');
  }

  function populateStep2Summary() {
    const gift = state.modal.gift;
    const d = state.modal.draft;
    const giftTitle = pickLocalized(gift.titleCa, gift.titleEs) || '—';
    const qtySuffix = d.quantity > 1 ? ' ' + t('confirmQtySuffix', { qty: d.quantity }) : '';

    dom.confirmGiftName.textContent = giftTitle + qtySuffix;
    dom.confirmBuyerName.textContent = d.buyerName;

    dom.confirmNoteWrap.textContent = '';
    if (d.note) {
      dom.confirmNoteWrap.appendChild(
        el('span', {
          className: 'badge ' + (d.isNotePublic ? 'badge-public' : 'badge-private'),
          text: t(d.isNotePublic ? 'confirmVisPublicBadge' : 'confirmVisPrivateBadge')
        })
      );
      dom.confirmNoteWrap.appendChild(el('div', { className: 'confirm-note-quote', text: d.note }));
    } else {
      dom.confirmNoteWrap.appendChild(
        el('span', {
          className: 'confirm-value',
          style: 'color:var(--ink-muted);font-weight:600;',
          text: t('confirmNoNote')
        })
      );
    }
  }

  function renderStep3Success() {
    const summary = state.modal.completedSummary;
    if (!summary) return;
    const giftTitle = pickLocalized(summary.giftTitleCa, summary.giftTitleEs) || '—';
    dom.successTitle.textContent = t('successTitle', { buyer: summary.buyerName });
    dom.successBody.textContent = t(summary.showedOnWall ? 'successBodyPublic' : 'successBody', { gift: giftTitle });
    dom.successWishesLink.hidden = !summary.showedOnWall;

    const shipping = (state.settings.shippingAddress || '').trim();
    if (shipping) {
      dom.successShippingText.textContent = shipping;
      dom.successShippingBox.hidden = false;
    } else {
      dom.successShippingBox.hidden = true;
    }

    const safeStore = summary.isOnline ? safeUrl(summary.storeUrl, false) : '';
    if (safeStore) {
      dom.successStoreLink.setAttribute('href', safeStore);
      dom.successStoreLinkText.textContent = summary.storeName
        ? t('successGoToStoreNamed', { store: summary.storeName })
        : t('successGoToStore');
      dom.successStoreWrap.hidden = false;
      dom.successDone.className = 'btn btn-secondary';
    } else {
      dom.successStoreWrap.hidden = true;
      dom.successDone.className = 'btn btn-primary';
    }
  }

  async function copyTextToClipboard(text, toastKey) {
    const clean = String(text || '').trim();
    if (!clean) return;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(clean);
      } else {
        const ta = document.createElement('textarea');
        ta.value = clean;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
      }
      showToast(t(toastKey), 'success', 2600);
    } catch (err) {
      console.error('Clipboard copy failed:', err);
    }
  }

  function copyShippingAddress() {
    return copyTextToClipboard(state.settings.shippingAddress, 'shippingCopied');
  }

  function refreshModalTexts() {
    if (state.modal.step === 3 && state.modal.completedSummary) {
      renderStep3Success();
      return;
    }
    if (!state.modal.gift) return;
    renderPurchasePreview(state.modal.gift);
    renderModalBuyGuide(state.modal.gift);
    const rem = Math.max(1, Number(state.modal.gift.remainingCount) || 1);
    const currentQty = dom.buyerQuantity.value || '1';
    dom.buyerQuantity.textContent = '';
    for (let i = 1; i <= rem; i++) {
      dom.buyerQuantity.appendChild(
        el('option', {
          value: String(i),
          text: t(i === 1 ? 'quantityOption' : 'quantityOptionPlural', { n: i })
        })
      );
    }
    dom.buyerQuantity.value = currentQty;
    if (state.modal.step === 2) {
      populateStep2Summary();
    }
  }

  function handleStep1Submit(evt) {
    evt.preventDefault();
    dom.step1Error.hidden = true;

    const name = dom.buyerName.value.trim();
    if (!name) {
      dom.step1Error.textContent = t('errBuyerRequired');
      dom.step1Error.hidden = false;
      dom.buyerName.focus();
      return;
    }

    const qty = dom.quantityGroup.hidden ? 1 : Math.max(1, parseInt(dom.buyerQuantity.value, 10) || 1);
    const note = dom.buyerNote.value.trim().slice(0, 1000);
    const pubChecked = dom.visCardPublic.querySelector('input').checked;

    state.modal.draft = {
      buyerName: name,
      quantity: qty,
      note,
      isNotePublic: Boolean(pubChecked)
    };

    dom.step2Error.hidden = true;
    populateStep2Summary();
    showModalStep(2);
  }

  async function handleStep2Confirm() {
    if (state.modal.submitting || !state.modal.gift) return;

    state.modal.submitting = true;
    dom.step2Error.hidden = true;
    dom.step2Confirm.disabled = true;
    dom.step2Back.disabled = true;
    dom.step2Confirm.textContent = t('btnSubmitting');

    const gift = state.modal.gift;
    const draft = state.modal.draft;

    try {
      const resp = await fetch('/api/public/gifts/' + encodeURIComponent(gift.id) + '/purchase', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json'
        },
        body: JSON.stringify({
          buyerName: draft.buyerName,
          quantity: draft.quantity,
          note: draft.note,
          isNotePublic: draft.note ? draft.isNotePublic : false,
          confirmed: true
        })
      });

      if (resp.status === 401) {
        state.modal.submitting = false;
        showGuestGate();
        return;
      }

      if (resp.status === 409) {
        state.modal.submitting = false;
        dom.step2Error.textContent = t('errConflict');
        dom.step2Error.hidden = false;
        await loadPublicState(false);
        return;
      }

      if (!resp.ok) {
        let serverCode = '';
        try {
          const errBody = await resp.json();
          serverCode = (errBody && (errBody.error || errBody.message)) || '';
        } catch (_) {}
        dom.step2Error.textContent = translateApiError(serverCode, null, 'errGenericPurchase');
        dom.step2Error.hidden = false;
        return;
      }

      // Success! Unlock modal BEFORE Step 3 so buttons/close respond immediately
      const showedOnWall = Boolean(draft.note && draft.isNotePublic);
      state.modal.completedSummary = {
        buyerName: draft.buyerName,
        giftTitleCa: gift.titleCa || '',
        giftTitleEs: gift.titleEs || '',
        showedOnWall,
        isOnline: (gift.storeType || 'online') === 'online',
        storeUrl: gift.storeUrl || '',
        storeName: (gift.storeName || '').trim()
      };
      state.modal.submitting = false;
      dom.step2Confirm.disabled = false;
      dom.step2Back.disabled = false;
      dom.step2Confirm.textContent = t('btnConfirmPurchase');

      renderStep3Success();
      showModalStep(3);
      await loadPublicState(false);
    } catch (err) {
      console.error('Purchase error:', err);
      dom.step2Error.textContent = t('errGenericPurchase');
      dom.step2Error.hidden = false;
    } finally {
      state.modal.submitting = false;
      dom.step2Confirm.disabled = false;
      dom.step2Back.disabled = false;
      dom.step2Confirm.textContent = t('btnConfirmPurchase');
    }
  }

  function bindEvents() {
    dom.retryBtn.addEventListener('click', () => loadPublicState(true));
    dom.guestGateForm.addEventListener('submit', handleGuestUnlock);
    dom.guestTogglePwd.addEventListener('click', () => {
      const isPwd = dom.guestPasswordInput.type === 'password';
      dom.guestPasswordInput.type = isPwd ? 'text' : 'password';
    });
    dom.modalShippingCopy.addEventListener('click', copyShippingAddress);
    dom.successShippingCopy.addEventListener('click', copyShippingAddress);

    // Search
    dom.searchInput.addEventListener('input', () => {
      state.filters.query = dom.searchInput.value;
      dom.searchClear.hidden = !state.filters.query;
      renderGifts();
    });

    dom.searchClear.addEventListener('click', () => {
      state.filters.query = '';
      dom.searchInput.value = '';
      dom.searchClear.hidden = true;
      dom.searchInput.focus();
      renderGifts();
    });

    // Status pills
    document.querySelectorAll('[data-status-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.filters.status = btn.getAttribute('data-status-filter');
        document.querySelectorAll('[data-status-filter]').forEach((b) => {
          b.classList.toggle('active', b === btn);
        });
        renderGifts();
      });
    });

    // Purchase modal events
    dom.modalClose.addEventListener('click', closePurchaseModal);
    dom.step1Cancel.addEventListener('click', closePurchaseModal);
    dom.successDone.addEventListener('click', closePurchaseModal);
    dom.successWishesLink.addEventListener('click', () => {
      closePurchaseModal();
    });

    dom.modal.addEventListener('click', (evt) => {
      if (evt.target === dom.modal) closePurchaseModal();
    });

    document.addEventListener('keydown', (evt) => {
      if (evt.key === 'Escape' && state.modal.open) {
        closePurchaseModal();
      }
    });

    dom.buyerNote.addEventListener('input', () => {
      const len = dom.buyerNote.value.length;
      dom.noteCounter.textContent = len + ' / 1000';
    });

    dom.visCardPrivate.addEventListener('click', () => setNoteVisibilityUI(false));
    dom.visCardPublic.addEventListener('click', () => setNoteVisibilityUI(true));
    dom.visCardPrivate.querySelector('input').addEventListener('change', () => setNoteVisibilityUI(false));
    dom.visCardPublic.querySelector('input').addEventListener('change', () => setNoteVisibilityUI(true));

    dom.step1Form.addEventListener('submit', handleStep1Submit);
    dom.step2Back.addEventListener('click', () => {
      dom.step2Error.hidden = true;
      showModalStep(1);
    });
    dom.step2Confirm.addEventListener('click', handleStep2Confirm);

    // Re-render dynamically on language change
    I18N.onChange(() => {
      renderAll();
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    cacheDom();
    I18N.bindLangSwitcher();
    bindEvents();
    loadPublicState(true);
  });
})(window, document);
