/* ==========================================================================
   Jana — Bilingual i18n (Català / Castellano) + Safe UI Helpers & SVG Motifs
   ========================================================================== */
(function (window) {
  'use strict';

  const STORAGE_KEY = 'jana_lang';

  const DICT = {
    ca: {
      // Meta & Nav
      pageTitlePublic: 'La llista de la {name}',
      pageTitleAdmin: 'Gestió · La llista de la {name}',
      brandSubtitlePublic: 'Llista de naixement',
      brandSubtitleAdmin: 'Panell dels papis',
      navWishes: 'Mur de desitjos',
      navAdminTitle: 'Accés per als papis',
      navPublicList: 'Veure la llista',
      navLogout: 'Tancar sessió',

      // Hero
      heroTitle: 'La llista de la {name}',
      heroDueDate: 'Arribada prevista: {date}',
      heroProgressLabel: 'Regals reservats',
      heroProgressCount: '{purchased} de {total} reservats',
      heroProgressEmpty: 'Encara no hi ha regals a la llista',
      heroWishesBtn: 'Llegir el mur de desitjos',

      // Filters
      searchPlaceholder: 'Cerca un regal, botiga o paraula...',
      searchClear: 'Netejar cerca',
      filterAll: 'Tots',
      filterAvailable: 'Disponibles',
      filterCompleted: 'Ja regalats',
      resultsCount: 'Mostrant {shown} de {total} regals',
      resultsCountOne: 'Mostrant 1 regal',

      // Categories
      cat_all: 'Totes les categories',
      cat_paseo: 'Passeig',
      cat_dormitorio: 'Dormitori',
      cat_ropa: 'Robeta',
      cat_bano: 'Bany',
      cat_alimentacion: 'Alimentació',
      cat_juguetes: 'Joguines',
      cat_otros: 'Altres',

      // Gift Card
      badgeEssential: 'Imprescindible',
      storeOnline: 'Botiga online',
      storePhysical: 'Botiga física',
      statusAvailable: 'Disponible',
      statusRemaining: 'Queden {remaining} de {total}',
      statusCompleted: 'Ja regalat ✓',
      viewInStore: 'Veure a la botiga',
      openInMaps: 'Veure al mapa',
      buyBtn: 'Ho compro jo!',
      completedBtn: 'Ja regalat · Gràcies!',
      noGiftsTitle: 'Cap regal coincideix amb la cerca',
      noGiftsDesc: 'Prova de canviar els filtres o esborrar la cerca per veure tota la llista.',
      resetFilters: 'Veure tots els regals',
      emptyRegistryTitle: 'La llista s’està preparant',
      emptyRegistryDesc: 'Els papis hi afegiran els primers regals per a la {name} molt aviat.',
      loading: 'Carregant la llista...',
      loadErrorTitle: 'No hem pogut carregar la llista',
      loadErrorDesc: 'Comprova la connexió i torna-ho a intentar.',
      retry: 'Tornar a intentar',

      // Purchase Modal (2-Step Flow)
      modalPurchaseTitle: 'Reservar aquest regal',
      step1Label: 'Les teves dades',
      step2Label: 'Confirmació',
      buyerNameLabel: 'El teu nom',
      buyerNamePlaceholder: 'Ex: Tiets, avis, amics...',
      quantityLabel: 'Quantes unitats vols regalar?',
      quantityOption: '{n} unitat',
      quantityOptionPlural: '{n} unitats',
      noteLabel: 'Dedicatòria per a la {name} (opcional)',
      notePlaceholder: 'Escriu unes paraules boniques, un desig o una nota per als papis...',
      noteVisibilityLabel: 'Qui podrà llegir aquesta nota?',
      visPrivateTitle: 'Nota privada',
      visPrivateDesc: 'Només la podran llegir els papis en privat',
      visPublicTitle: 'Nota pública',
      visPublicDesc: 'Apareixerà al mur de desitjos de la {name} perquè la pugui veure tothom',
      btnCancel: 'Cancel·lar',
      btnContinue: 'Continuar →',
      btnBack: '← Tornar enrere',
      btnConfirmPurchase: '✓ Sí, confirmar compra',
      btnSubmitting: 'Confirmant...',

      // Step 2 Summary
      confirmGiftLabel: 'Regal',
      confirmQtySuffix: '({qty} unitats)',
      confirmBuyerLabel: 'De part de',
      confirmNoteLabel: 'Dedicatòria',
      confirmNoNote: 'Sense dedicatòria',
      confirmVisPublicBadge: 'Pública · Es veurà al mur de desitjos',
      confirmVisPrivateBadge: 'Privada · Només per als papis',
      confirmWarning: 'Un cop confirmat, el regal quedarà marcat com a reservat perquè ningú el repeteixi. Recorda comprar-lo directament a la botiga.',
      modalBuyGuideOnline: 'Aquí només marques el regal perquè ningú el repeteixi. La compra s’ha de fer directament a la botiga:',
      modalBuyGuidePhysical: 'Aquí només marques el regal perquè ningú el repeteixi. El pots comprar a aquesta botiga física:',
      modalBuyGuideGeneric: 'Aquí només marques el regal perquè ningú el repeteixi; recorda comprar-lo a la botiga que prefereixis.',
      modalGoToStoreNamed: 'Anar a comprar a {store}',
      modalGoToStore: 'Anar a la botiga a comprar-lo',
      successGoToStore: 'Anar a la botiga a comprar-lo',
      successGoToStoreNamed: 'Anar a comprar a {store}',
      errBuyerRequired: 'Si us plau, escriu el teu nom perquè els papis sàpiguen de part de qui és.',
      errConflict: 'Ui! Algú altre acaba de reservar aquest regal fa un moment. Actualitzem la llista.',
      errGenericPurchase: 'No s’ha pogut completar la reserva. Torna-ho a intentar.',

      // Success Step
      successTitle: 'Moltíssimes gràcies, {buyer}!',
      successBody: 'Hem marcat «{gift}» com a regalat. Els papis rebran l’avís ara mateix.',
      successBodyPublic: 'Hem marcat «{gift}» com a regalat i la teva dedicatòria ja llueix al mur de desitjos!',
      successClose: 'Tornar a la llista',
      successViewWall: 'Veure el mur de desitjos',

      // Public Wishes Wall
      wishesEyebrow: 'Amb tot l’afecte',
      wishesTitle: 'El mur de desitjos de la {name}',
      wishesSubtitle: 'Paraules boniques de família i amics per guardar per sempre.',
      wishesEmptyTitle: 'El mur espera el primer desig',
      wishesEmptyDesc: 'Encara no hi ha cap dedicatòria pública. Sigues el primer a deixar un missatge bonic per a la {name}!',

      // Shipping Address
      shippingTitle: 'Vols enviar-ho a casa nostra?',
      shippingViewBtn: 'Veure adreça ▾',
      shippingSubtitle: 'Si compres online o des de fora, ens ho pots enviar directament aquí:',
      shippingCopyBtn: 'Copiar adreça',
      shippingCopied: 'Adreça copiada al porta-retalls!',
      shippingModalHint: 'Si ho envies a casa nostra, aquí tens l’adreça:',

      // Guest Access Gate
      guestGateTitle: 'La llista privada de la {name}',
      guestGateSubtitle: 'Aquesta llista és privada per a família i amics. Introdueix la contrasenya per entrar.',
      guestGatePlaceholder: 'Contrasenya de la llista',
      guestGateBtn: 'Entrar a la llista',
      guestGateChecking: 'Comprovant...',
      guestGateWrongPwd: 'Contrasenya incorrecta. Torna-ho a intentar.',
      guestGateRateLimited: 'Massa intents fallits. Espera una mica abans de tornar-ho a intentar.',

      // Footer
      footerParentsLine: 'Amb tota la il·lusió, la Raquel i l’Eloi · els pares de la {name}',
      footerMadeWith: 'Gràcies per compartir amb nosaltres l’arribada de la {name}',
      footerContactsIntro: 'Si teniu qualsevol dubte, podeu contactar-nos:',
      contactCopyPhone: 'Copiar telèfon',
      contactPhoneCopied: 'Telèfon copiat al porta-retalls!',
      contactWhatsappAria: 'Enviar un WhatsApp a {name}',

      // Admin — Login
      adminLoginTitle: 'Espai dels papis',
      adminLoginSubtitle: 'Introdueix la contrasenya per gestionar els regals, les dedicatòries i la configuració.',
      adminPasswordLabel: 'Contrasenya',
      adminPasswordPlaceholder: 'Contrasenya d’accés',
      adminLoginBtn: 'Entrar',
      adminLoggingIn: 'Entrant...',
      adminLoginErr: 'Contrasenya incorrecta. Torna-ho a intentar.',
      adminLoginRateLimited: 'Massa intents fallits. Espera una mica abans de tornar-ho a intentar.',
      adminBackPublic: '← Tornar a la llista pública',
      adminShowPassword: 'Mostrar o amagar contrasenya',

      // Admin — Stats & Tabs
      statTotalGifts: 'Regals a la llista',
      statPurchasedUnits: 'Unitats regalades',
      statAvailable: 'Encara disponibles',
      statDedications: 'Dedicatòries rebudes',
      tabGifts: 'Regals',
      tabPurchases: 'Comprats i dedicatòries',
      tabSettings: 'Configuració',

      // Admin — Gifts Tab
      btnAddGift: '+ Afegir regal',
      adminSearchPlaceholder: 'Filtrar regals...',
      adminNoGifts: 'Encara no heu afegit cap regal. Polseu «+ Afegir regal» per començar!',
      adminMoveUp: 'Pujar posició',
      adminMoveDown: 'Baixar posició',
      adminMarkUnpurchased: 'Marcar no comprat',
      adminEdit: 'Editar',
      adminDelete: 'Eliminar',
      adminOrderSaved: 'Ordre actualitzat',

      // Admin — Gift Form Modal
      modalAddGiftTitle: 'Afegir un regal nou',
      modalEditGiftTitle: 'Editar regal',
      fieldStoreType: 'On es pot comprar?',
      fieldStoreUrl: 'Enllaç del producte (URL)',
      fieldStoreUrlPlaceholder: 'https://www.botiga.com/producte...',
      btnAutofill: 'Autocompletar',
      btnAutofilling: 'Llegint enllaç...',
      autofillHint: 'Enganxa l’enllaç i polsa Autocompletar per omplir títol, foto i preu automàticament.',
      autofillSuccess: 'Dades emplenades! Revisa-les abans de desar.',
      autofillPartial: 'Algunes botigues bloquegen la lectura automàtica. Pots omplir o ajustar les dades manualment.',
      autofillNeedUrl: 'Enganxa primer un enllaç vàlid (https://...).',
      fieldStoreName: 'Nom de la botiga',
      fieldStoreNameOnlinePh: 'Ex: Amazon, El Corte Inglés, Tutete...',
      fieldStoreNamePhysicalPh: 'Ex: Botiga Petit Món, Farmàcia Central...',
      fieldStoreAddress: 'Adreça o ubicació de la botiga',
      fieldStoreAddressPh: 'Ex: C/ Major 14, Girona (al costat de la plaça)',
      fieldPhoto: 'Fotografia del producte',
      btnUploadPhoto: 'Pujar foto',
      btnUploadingPhoto: 'Pujant...',
      btnClearPhoto: 'Treure foto',
      fieldImageUrlPh: 'O enganxa la URL d’una imatge...',
      photoUploadedOk: 'Foto pujada correctament!',
      photoUploadErr: 'No s’ha pogut pujar la foto. Prova amb una imatge JPG, PNG o WebP.',
      fieldTitlePrimary: 'Nom del regal',
      fieldTitlePrimaryPh: 'Ex: Cotxet lleuger, Manta de cotó orgànic...',
      fieldDescPrimary: 'Descripció o detalls (talla, color...)',
      fieldDescPrimaryPh: 'Ex: Color sorra o verd sàlvia. Talla 0-3 mesos.',
      fieldBuyGuidePrimary: 'Missatge d’instruccions al popup de compra (opcional)',
      fieldBuyGuideHint: 'Ja ve preomplert amb el text per defecte: pots deixar-lo tal qual o afegir-hi el que vulguis.',
      altLangToggleCa: 'Afegir traducció separada en Castellà (opcional)',
      altLangToggleEs: 'Afegir traducció separada en Català (opcional)',
      altLangHint: 'Si només omples un idioma, es mostrarà automàticament tant en Català com en Castellà.',
      fieldTitleAltCa: 'Nom en Català',
      fieldDescAltCa: 'Descripció en Català',
      fieldBuyGuideAltCa: 'Missatge de compra en Català (opcional)',
      fieldTitleAltEs: 'Nom en Castellà',
      fieldDescAltEs: 'Descripció en Castellà',
      fieldBuyGuideAltEs: 'Missatge de compra en Castellà (opcional)',
      fieldCategory: 'Categoria',
      fieldPrice: 'Preu aprox. (€)',
      fieldQuantity: 'Quantitat',
      fieldPriority: 'Prioritat',
      priorityNormal: 'Normal',
      priorityEssential: 'Imprescindible',
      btnSaveGift: 'Desar regal',
      btnSaving: 'Desant...',
      errTitleRequired: 'Escriu almenys un nom per al regal.',
      errInvalidUrl: 'L’enllaç ha de començar per https:// o http://.',
      errInvalidImageUrl: 'La URL de la imatge no és vàlida. Ha de començar per https://, http:// o ser una foto pujada.',
      errQuantityBelowPurchased: 'La quantitat no pot ser inferior a les unitats ja comprades ({count}).',
      toastGiftCreated: 'Regal afegit a la llista!',
      toastGiftUpdated: 'Regal actualitzat!',
      toastGiftDeleted: 'Regal eliminat.',

      // Admin — Purchases Tab
      purchasesFilterAll: 'Totes',
      purchasesFilterPublic: 'Públiques',
      purchasesFilterPrivate: 'Privades',
      btnPrintKeepsake: 'Imprimir record',
      printHeaderTitle: 'Dedicatòries i regals per a la {name}',
      printHeaderSubtitle: 'Un record per guardar sempre · {count} regals registrats',
      noPurchasesTitle: 'Encara no hi ha compres registrades',
      noPurchasesDesc: 'Quan la família o els amics reservin un regal, apareixeran aquí amb totes les seves dedicatòries.',
      badgePublicShort: 'Pública (al mur)',
      badgePrivateShort: 'Privada (només papis)',
      btnMakePublic: 'Fer pública al mur',
      btnMakePrivate: 'Passar a privada',
      btnUndoPurchase: 'Desfer compra',
      toastVisibilityUpdated: 'Visibilitat de la nota actualitzada.',
      toastPurchaseUndone: 'Compra desfeta. El regal torna a estar disponible!',

      // Admin — Confirm Dialogs
      confirmDeleteGiftTitle: 'Eliminar aquest regal?',
      confirmDeleteGiftBody: 'Segur que vols eliminar «{title}» de la llista? Aquesta acció no es pot desfer.',
      confirmDeleteGiftBtn: 'Sí, eliminar',
      confirmUndoTitle: 'Desfer aquesta compra?',
      confirmUndoBody: 'Es retornarà la unitat de «{title}» (reservada per {buyer}) a disponible i s’esborrarà aquesta compra.',
      confirmUndoBtn: 'Sí, desfer compra',
      confirmResetGiftTitle: 'Marcar com a no comprat?',
      confirmResetGiftOneBody: 'Segur que vols tornar a posar «{title}» (comprat per {buyer}) com a disponible? S’esborrarà el registre d’aquesta compra.',
      confirmResetGiftManyBody: 'Segur que vols desfer totes les compres ({count}) de «{title}» i deixar totes les unitats disponibles de nou?',
      confirmResetGiftBtn: 'Sí, marcar no comprat',
      toastGiftReset: 'El regal torna a estar marcat com a no comprat!',

      // Admin — Settings Tab
      settingsHeading: 'Dades de la llista',
      fieldBabyName: 'Nom del nadó',
      fieldDueDate: 'Data prevista (opcional)',
      fieldDueDatePh: 'Ex: Juny 2026 o 15/06/2026',
      fieldWelcomeCa: 'Missatge de benvinguda (Català)',
      fieldWelcomeEs: 'Missatge de benvinguda (Castellà)',
      fieldShippingAddress: 'Adreça de casa per a enviaments (opcional)',
      fieldShippingAddressPh: 'Ex: Raquel i Eloi\nC/ Exemple 12, 2n 1a\n08001 Ciutat',
      fieldShippingAddressHint: 'Si l’omples, apareixerà dins del popup de compra amb un botó per copiar-la (ideal per a gent de fora). Deixa-la buida per amagar-la.',
      fieldDefaultLang: 'Idioma per defecte',
      langOptionCa: 'Català',
      langOptionEs: 'Castellà',
      settingsPrivacySection: 'Accés privat a la web pública',
      fieldGuestPassword: 'Contrasenya d’accés per a convidats (opcional)',
      fieldGuestPasswordPh: 'Ex: benvingudajana (buit = accés obert)',
      fieldGuestPasswordHint: 'Si poses una contrasenya, caldrà introduir-la per veure la llista i les fotos. Deixa-la buida per fer la web oberta.',
      settingsContactsSection: 'Telèfons de contacte (peu de pàgina)',
      fieldContact1Name: 'Nom contacte 1',
      fieldContact2Name: 'Nom contacte 2',
      fieldContactPhone: 'Telèfon',
      fieldContactPhonePh: 'Ex: +34 612 345 678',
      fieldContactsHint: 'Es mostraran al peu de la web amb icona de WhatsApp i botó per copiar el número. Deixa un telèfon buit per amagar-lo.',
      btnSaveSettings: 'Desar configuració',
      toastSettingsSaved: 'Configuració desada!',
      telegramHeading: 'Notificacions de Telegram',
      telegramOk: 'Telegram configurat i actiu',
      telegramOff: 'Telegram no configurat',
      telegramHelpOk: 'Rebreu un avís instantani cada vegada que algú reservi un regal.',
      telegramHelpOff: 'Configura el bot token i el chat ID al servidor per activar els avisos per Telegram.',
      btnTelegramTest: 'Enviar missatge de prova',
      btnSendingTest: 'Enviant prova...',
      telegramTestOk: 'Missatge de prova enviat a Telegram!',
      telegramTestErr: 'No s’ha pogut enviar el missatge: {error}',
      sessionExpired: 'La sessió ha caducat. Torna a iniciar sessió.',
      toastLoggedOut: 'Sessió tancada correctament.',

      // ARIA Labels
      ariaLanguage: 'Idioma',
      ariaFilters: 'Filtres',
      ariaStatus: 'Estat',
      ariaCategories: 'Categories',
      ariaClose: 'Tancar',
      ariaSummary: 'Resum',

      // Backend API Error Code Translations
      errApi_invalid_price: 'El preu introduït no és vàlid.',
      errApi_note_too_long: 'La dedicatòria és massa llarga (màxim 1000 caràcters).',
      errApi_title_too_long: 'El nom del regal és massa llarg (màxim 160 caràcters).',
      errApi_description_too_long: 'La descripció és massa llarga.',
      errApi_buy_guide_too_long: 'El missatge d’instruccions de compra és massa llarg (màxim 500 caràcters).',
      errApi_gift_not_found: 'Aquest regal ja no existeix a la llista.',
      errApi_purchase_not_found: 'Aquesta compra ja no existeix.',
      errApi_invalid_due_date: 'La data prevista és massa llarga (màxim 40 caràcters).',
      errApi_invalid_shipping_address: 'L’adreça d’enviament és massa llarga (màxim 400 caràcters).',
      errApi_invalid_guest_password: 'La contrasenya d’accés és massa llarga (màxim 80 caràcters).',
      errApi_invalid_contact_name: 'El nom de contacte és massa llarg (màxim 40 caràcters).',
      errApi_invalid_contact_phone: 'El telèfon de contacte és massa llarg (màxim 30 caràcters).',
      errApi_guest_auth_required: 'Cal introduir la contrasenya d’accés per continuar.',
      errApi_invalid_quantity: 'La quantitat indicada no és vàlida.',
      errApi_confirmation_required: 'Cal confirmar la compra abans d’enviar-la.',
      errApi_empty_note: 'No es pot fer pública una dedicatòria buida.',
      errApi_blocked_url: 'Aquest enllaç no és vàlid o no està permès.',
      errApi_fetch_failed: 'No s’han pogut llegir les dades de l’enllaç automàticament.',
      errApi_file_too_large: 'La imatge pesa massa (màxim 5 MB).',
      errApi_invalid_file_type: 'Format d’imatge no admès. Fes servir JPG, PNG, WebP o GIF.',
      errApi_upload_failed: 'No s’ha pogut pujar la imatge. Torna-ho a intentar.',
      errApi_invalid_category: 'La categoria seleccionada no és vàlida.',
      errApi_invalid_store_type: 'El tipus de botiga seleccionat no és vàlid.',
      errApi_invalid_priority: 'La prioritat seleccionada no és vàlida.',
      errApi_store_name_too_long: 'El nom de la botiga és massa llarg.',
      errApi_store_address_too_long: 'L’adreça de la botiga és massa llarga.',
      errApi_invalid_settings: 'Revisa les dades de configuració abans de desar.',
      errApi_invalid_request: 'Alguna dada no és vàlida. Revisa el formulari.',
      errApi_telegram_error: 'No s’ha pogut connectar amb Telegram. Revisa la configuració.',
      errApi_generic: 'Hi ha hagut un error inesperat. Torna-ho a intentar.'
    },

    es: {
      // Meta & Nav
      pageTitlePublic: 'La lista de {name}',
      pageTitleAdmin: 'Gestión · La lista de {name}',
      brandSubtitlePublic: 'Lista de nacimiento',
      brandSubtitleAdmin: 'Panel de los papis',
      navWishes: 'Muro de deseos',
      navAdminTitle: 'Acceso para los papis',
      navPublicList: 'Ver la lista',
      navLogout: 'Cerrar sesión',

      // Hero
      heroTitle: 'La lista de {name}',
      heroDueDate: 'Llegada prevista: {date}',
      heroProgressLabel: 'Regalos reservados',
      heroProgressCount: '{purchased} de {total} reservados',
      heroProgressEmpty: 'Todavía no hay regalos en la lista',
      heroWishesBtn: 'Leer el muro de deseos',

      // Filters
      searchPlaceholder: 'Busca un regalo, tienda o palabra...',
      searchClear: 'Limpiar búsqueda',
      filterAll: 'Todos',
      filterAvailable: 'Disponibles',
      filterCompleted: 'Ya regalados',
      resultsCount: 'Mostrando {shown} de {total} regalos',
      resultsCountOne: 'Mostrando 1 regalo',

      // Categories
      cat_all: 'Todas las categorías',
      cat_paseo: 'Paseo',
      cat_dormitorio: 'Dormitorio',
      cat_ropa: 'Ropita',
      cat_bano: 'Baño',
      cat_alimentacion: 'Alimentación',
      cat_juguetes: 'Juguetes',
      cat_otros: 'Otros',

      // Gift Card
      badgeEssential: 'Imprescindible',
      storeOnline: 'Tienda online',
      storePhysical: 'Tienda física',
      statusAvailable: 'Disponible',
      statusRemaining: 'Quedan {remaining} de {total}',
      statusCompleted: 'Ya regalado ✓',
      viewInStore: 'Ver en la tienda',
      openInMaps: 'Ver en el mapa',
      buyBtn: '¡Lo compro yo!',
      completedBtn: 'Ya regalado · ¡Gracias!',
      noGiftsTitle: 'Ningún regalo coincide con la búsqueda',
      noGiftsDesc: 'Prueba a cambiar los filtros o borrar la búsqueda para ver toda la lista.',
      resetFilters: 'Ver todos los regalos',
      emptyRegistryTitle: 'La lista se está preparando',
      emptyRegistryDesc: 'Los papis añadirán los primeros regalos para {name} muy pronto.',
      loading: 'Cargando la lista...',
      loadErrorTitle: 'No hemos podido cargar la lista',
      loadErrorDesc: 'Comprueba tu conexión e inténtalo de nuevo.',
      retry: 'Reintentar',

      // Purchase Modal (2-Step Flow)
      modalPurchaseTitle: 'Reservar este regalo',
      step1Label: 'Tus datos',
      step2Label: 'Confirmación',
      buyerNameLabel: 'Tu nombre',
      buyerNamePlaceholder: 'Ej: Tíos, abuelos, amigos...',
      quantityLabel: '¿Cuántas unidades quieres regalar?',
      quantityOption: '{n} unidad',
      quantityOptionPlural: '{n} unidades',
      noteLabel: 'Dedicatoria para {name} (opcional)',
      notePlaceholder: 'Escribe unas palabras bonitas, un deseo o una nota para los papis...',
      noteVisibilityLabel: '¿Quién podrá leer esta nota?',
      visPrivateTitle: 'Nota privada',
      visPrivateDesc: 'Solo la podrán leer los papis en privado',
      visPublicTitle: 'Nota pública',
      visPublicDesc: 'Aparecerá en el muro de deseos de {name} para que la vea todo el mundo',
      btnCancel: 'Cancelar',
      btnContinue: 'Continuar →',
      btnBack: '← Volver',
      btnConfirmPurchase: '✓ Sí, confirmar compra',
      btnSubmitting: 'Confirmando...',

      // Step 2 Summary
      confirmGiftLabel: 'Regalo',
      confirmQtySuffix: '({qty} unidades)',
      confirmBuyerLabel: 'De parte de',
      confirmNoteLabel: 'Dedicatoria',
      confirmNoNote: 'Sin dedicatoria',
      confirmVisPublicBadge: 'Pública · Se verá en el muro de deseos',
      confirmVisPrivateBadge: 'Privada · Solo para los papis',
      confirmWarning: 'Una vez confirmado, el regalo quedará marcado como reservado para que nadie lo repita. Recuerda comprarlo directamente en la tienda.',
      modalBuyGuideOnline: 'Aquí solo marcas el regalo para que nadie lo repita. La compra se realiza directamente en la tienda:',
      modalBuyGuidePhysical: 'Aquí solo marcas el regalo para que nadie lo repita. Puedes comprarlo en esta tienda física:',
      modalBuyGuideGeneric: 'Aquí solo marcas el regalo para que nadie lo repita; recuerda comprarlo en la tienda que prefieras.',
      modalGoToStoreNamed: 'Ir a comprar a {store}',
      modalGoToStore: 'Ir a la tienda a comprarlo',
      successGoToStore: 'Ir a la tienda a comprarlo',
      successGoToStoreNamed: 'Ir a comprar a {store}',
      errBuyerRequired: 'Por favor, escribe tu nombre para que los papis sepan de parte de quién es.',
      errConflict: '¡Vaya! Otra persona acaba de reservar este regalo hace un momento. Actualizamos la lista.',
      errGenericPurchase: 'No se ha podido completar la reserva. Inténtalo de nuevo.',

      // Success Step
      successTitle: '¡Muchísimas gracias, {buyer}!',
      successBody: 'Hemos marcado «{gift}» como regalado. Los papis recibirán el aviso ahora mismo.',
      successBodyPublic: 'Hemos marcado «{gift}» como regalado y tu dedicatoria ya luce en el muro de deseos.',
      successClose: 'Volver a la lista',
      successViewWall: 'Ver el muro de deseos',

      // Public Wishes Wall
      wishesEyebrow: 'Con todo el cariño',
      wishesTitle: 'El muro de deseos de {name}',
      wishesSubtitle: 'Palabras bonitas de familia y amigos para guardar para siempre.',
      wishesEmptyTitle: 'El muro espera el primer deseo',
      wishesEmptyDesc: 'Todavía no hay ninguna dedicatoria pública. ¡Sé el primero en dejar un mensaje bonito para {name}!',

      // Shipping Address
      shippingTitle: '¿Quieres enviarlo a nuestra casa?',
      shippingViewBtn: 'Ver dirección ▾',
      shippingSubtitle: 'Si compras online o desde fuera, puedes enviarlo directamente aquí:',
      shippingCopyBtn: 'Copiar dirección',
      shippingCopied: '¡Dirección copiada al portapapeles!',
      shippingModalHint: 'Si lo envías a nuestra casa, aquí tienes la dirección:',

      // Guest Access Gate
      guestGateTitle: 'La lista privada de {name}',
      guestGateSubtitle: 'Esta lista es privada para familia y amigos. Introduce la contraseña para entrar.',
      guestGatePlaceholder: 'Contraseña de la lista',
      guestGateBtn: 'Entrar a la lista',
      guestGateChecking: 'Comprobando...',
      guestGateWrongPwd: 'Contraseña incorrecta. Inténtalo de nuevo.',
      guestGateRateLimited: 'Demasiados intentos fallidos. Espera un poco antes de volver a intentarlo.',

      // Footer
      footerParentsLine: 'Con toda la ilusión, Raquel y Eloi · los papás de {name}',
      footerMadeWith: 'Gracias por acompañarnos en la llegada de {name}',
      footerContactsIntro: 'Si tenéis cualquier duda, podéis contactarnos:',
      contactCopyPhone: 'Copiar teléfono',
      contactPhoneCopied: '¡Teléfono copiado al portapapeles!',
      contactWhatsappAria: 'Enviar un WhatsApp a {name}',

      // Admin — Login
      adminLoginTitle: 'Espacio de los papis',
      adminLoginSubtitle: 'Introduce la contraseña para gestionar los regalos, las dedicatorias y la configuración.',
      adminPasswordLabel: 'Contraseña',
      adminPasswordPlaceholder: 'Contraseña de acceso',
      adminLoginBtn: 'Entrar',
      adminLoggingIn: 'Entrando...',
      adminLoginErr: 'Contraseña incorrecta. Inténtalo de nuevo.',
      adminLoginRateLimited: 'Demasiados intentos fallidos. Espera un poco antes de volver a intentarlo.',
      adminBackPublic: '← Volver a la lista pública',
      adminShowPassword: 'Mostrar u ocultar contraseña',

      // Admin — Stats & Tabs
      statTotalGifts: 'Regalos en la lista',
      statPurchasedUnits: 'Unidades regaladas',
      statAvailable: 'Aún disponibles',
      statDedications: 'Dedicatorias recibidas',
      tabGifts: 'Regalos',
      tabPurchases: 'Comprados y dedicatorias',
      tabSettings: 'Configuración',

      // Admin — Gifts Tab
      btnAddGift: '+ Añadir regalo',
      adminSearchPlaceholder: 'Filtrar regalos...',
      adminNoGifts: 'Todavía no habéis añadido ningún regalo. Pulsad «+ Añadir regalo» para empezar.',
      adminMoveUp: 'Subir posición',
      adminMoveDown: 'Bajar posición',
      adminMarkUnpurchased: 'Marcar no comprado',
      adminEdit: 'Editar',
      adminDelete: 'Eliminar',
      adminOrderSaved: 'Orden actualizado',

      // Admin — Gift Form Modal
      modalAddGiftTitle: 'Añadir un regalo nuevo',
      modalEditGiftTitle: 'Editar regalo',
      fieldStoreType: '¿Dónde se puede comprar?',
      fieldStoreUrl: 'Enlace del producto (URL)',
      fieldStoreUrlPlaceholder: 'https://www.tienda.com/producto...',
      btnAutofill: 'Autocompletar',
      btnAutofilling: 'Leyendo enlace...',
      autofillHint: 'Pega el enlace y pulsa Autocompletar para rellenar título, foto y precio automáticamente.',
      autofillSuccess: '¡Datos rellenados! Revísalos antes de guardar.',
      autofillPartial: 'Algunas tiendas bloquean la lectura automática. Puedes rellenar o ajustar los datos manualmente.',
      autofillNeedUrl: 'Pega primero un enlace válido (https://...).',
      fieldStoreName: 'Nombre de la tienda',
      fieldStoreNameOnlinePh: 'Ej: Amazon, El Corte Inglés, Tutete...',
      fieldStoreNamePhysicalPh: 'Ej: Tienda Petit Món, Farmacia Central...',
      fieldStoreAddress: 'Dirección o ubicación de la tienda',
      fieldStoreAddressPh: 'Ej: C/ Mayor 14, Girona (junto a la plaza)',
      fieldPhoto: 'Fotografía del producto',
      btnUploadPhoto: 'Subir foto',
      btnUploadingPhoto: 'Subiendo...',
      btnClearPhoto: 'Quitar foto',
      fieldImageUrlPh: 'O pega la URL de una imagen...',
      photoUploadedOk: '¡Foto subida correctamente!',
      photoUploadErr: 'No se ha podido subir la foto. Prueba con una imagen JPG, PNG o WebP.',
      fieldTitlePrimary: 'Nombre del regalo',
      fieldTitlePrimaryPh: 'Ej: Silla de paseo ligera, Manta de algodón orgánico...',
      fieldDescPrimary: 'Descripción o detalles (talla, color...)',
      fieldDescPrimaryPh: 'Ej: Color arena o verde salvia. Talla 0-3 meses.',
      fieldBuyGuidePrimary: 'Mensaje de instrucciones en el popup de compra (opcional)',
      fieldBuyGuideHint: 'Ya viene preescrito con el texto por defecto: puedes dejarlo tal cual o añadir lo que quieras.',
      altLangToggleCa: 'Añadir traducción separada en Castellano (opcional)',
      altLangToggleEs: 'Añadir traducción separada en Catalán (opcional)',
      altLangHint: 'Si solo rellenas un idioma, se mostrará automáticamente tanto en Catalán como en Castellano.',
      fieldTitleAltCa: 'Nombre en Catalán',
      fieldDescAltCa: 'Descripción en Catalán',
      fieldBuyGuideAltCa: 'Mensaje de compra en Catalán (opcional)',
      fieldTitleAltEs: 'Nombre en Castellano',
      fieldDescAltEs: 'Descripción en Castellano',
      fieldBuyGuideAltEs: 'Mensaje de compra en Castellano (opcional)',
      fieldCategory: 'Categoría',
      fieldPrice: 'Precio aprox. (€)',
      fieldQuantity: 'Cantidad',
      fieldPriority: 'Prioridad',
      priorityNormal: 'Normal',
      priorityEssential: 'Imprescindible',
      btnSaveGift: 'Guardar regalo',
      btnSaving: 'Guardando...',
      errTitleRequired: 'Escribe al menos un nombre para el regalo.',
      errInvalidUrl: 'El enlace debe empezar por https:// o http://.',
      errInvalidImageUrl: 'La URL de la imagen no es válida. Debe empezar por https://, http:// o ser una foto subida.',
      errQuantityBelowPurchased: 'La cantidad no puede ser menor que las unidades ya compradas ({count}).',
      toastGiftCreated: '¡Regalo añadido a la lista!',
      toastGiftUpdated: '¡Regalo actualizado!',
      toastGiftDeleted: 'Regalo eliminado.',

      // Admin — Purchases Tab
      purchasesFilterAll: 'Todas',
      purchasesFilterPublic: 'Públicas',
      purchasesFilterPrivate: 'Privadas',
      btnPrintKeepsake: 'Imprimir recuerdo',
      printHeaderTitle: 'Dedicatorias y regalos para {name}',
      printHeaderSubtitle: 'Un recuerdo para guardar siempre · {count} regalos registrados',
      noPurchasesTitle: 'Todavía no hay compras registradas',
      noPurchasesDesc: 'Cuando la familia o los amigos reserven un regalo, aparecerán aquí con todas sus dedicatorias.',
      badgePublicShort: 'Pública (en el muro)',
      badgePrivateShort: 'Privada (solo papis)',
      btnMakePublic: 'Hacer pública en el muro',
      btnMakePrivate: 'Pasar a privada',
      btnUndoPurchase: 'Deshacer compra',
      toastVisibilityUpdated: 'Visibilidad de la nota actualizada.',
      toastPurchaseUndone: 'Compra deshecha. ¡El regalo vuelve a estar disponible!',

      // Admin — Confirm Dialogs
      confirmDeleteGiftTitle: '¿Eliminar este regalo?',
      confirmDeleteGiftBody: '¿Seguro que quieres eliminar «{title}» de la lista? Esta acción no se puede deshacer.',
      confirmDeleteGiftBtn: 'Sí, eliminar',
      confirmUndoTitle: '¿Deshacer esta compra?',
      confirmUndoBody: 'Se devolverá la unidad de «{title}» (reservada por {buyer}) a disponible y se borrará esta compra.',
      confirmUndoBtn: 'Sí, deshacer compra',
      confirmResetGiftTitle: '¿Marcar como no comprado?',
      confirmResetGiftOneBody: '¿Seguro que quieres volver a poner «{title}» (comprado por {buyer}) como disponible? Se borrará el registro de esta compra.',
      confirmResetGiftManyBody: '¿Seguro que quieres deshacer todas las compras ({count}) de «{title}» y dejar todas las unidades disponibles de nuevo?',
      confirmResetGiftBtn: 'Sí, marcar no comprado',
      toastGiftReset: '¡El regalo vuelve a estar marcado como no comprado!',

      // Admin — Settings Tab
      settingsHeading: 'Datos de la lista',
      fieldBabyName: 'Nombre del bebé',
      fieldDueDate: 'Fecha prevista (opcional)',
      fieldDueDatePh: 'Ej: Junio 2026 o 15/06/2026',
      fieldWelcomeCa: 'Mensaje de bienvenida (Catalán)',
      fieldWelcomeEs: 'Mensaje de bienvenida (Castellano)',
      fieldShippingAddress: 'Dirección de casa para envíos (opcional)',
      fieldShippingAddressPh: 'Ej: Raquel y Eloi\nC/ Ejemplo 12, 2º 1ª\n08001 Ciudad',
      fieldShippingAddressHint: 'Si la rellenas, aparecerá dentro del popup de compra con un botón para copiarla (ideal para gente de fuera). Déjala vacía para ocultarla.',
      fieldDefaultLang: 'Idioma por defecto',
      langOptionCa: 'Catalán',
      langOptionEs: 'Castellano',
      settingsPrivacySection: 'Acceso privado a la web pública',
      fieldGuestPassword: 'Contraseña de acceso para invitados (opcional)',
      fieldGuestPasswordPh: 'Ej: bienvenidajana (vacío = acceso abierto)',
      fieldGuestPasswordHint: 'Si pones una contraseña, habrá que introducirla para ver la lista y las fotos. Déjala vacía para dejar la web abierta.',
      settingsContactsSection: 'Teléfonos de contacto (pie de página)',
      fieldContact1Name: 'Nombre contacto 1',
      fieldContact2Name: 'Nombre contacto 2',
      fieldContactPhone: 'Teléfono',
      fieldContactPhonePh: 'Ej: +34 612 345 678',
      fieldContactsHint: 'Se mostrarán en el pie de la web con icono de WhatsApp y botón para copiar el número. Deja un teléfono vacío para ocultarlo.',
      btnSaveSettings: 'Guardar configuración',
      toastSettingsSaved: '¡Configuración guardada!',
      telegramHeading: 'Notificaciones de Telegram',
      telegramOk: 'Telegram configurado y activo',
      telegramOff: 'Telegram no configurado',
      telegramHelpOk: 'Recibiréis un aviso instantáneo cada vez que alguien reserve un regalo.',
      telegramHelpOff: 'Configura el bot token y el chat ID en el servidor para activar los avisos por Telegram.',
      btnTelegramTest: 'Enviar mensaje de prueba',
      btnSendingTest: 'Enviando prueba...',
      telegramTestOk: '¡Mensaje de prueba enviado a Telegram!',
      telegramTestErr: 'No se ha podido enviar el mensaje: {error}',
      sessionExpired: 'La sesión ha caducado. Vuelve a iniciar sesión.',
      toastLoggedOut: 'Sesión cerrada correctamente.',

      // ARIA Labels
      ariaLanguage: 'Idioma',
      ariaFilters: 'Filtros',
      ariaStatus: 'Estado',
      ariaCategories: 'Categorías',
      ariaClose: 'Cerrar',
      ariaSummary: 'Resumen',

      // Backend API Error Code Translations
      errApi_invalid_price: 'El precio introducido no es válido.',
      errApi_note_too_long: 'La dedicatoria es demasiado larga (máximo 1000 caracteres).',
      errApi_title_too_long: 'El nombre del regalo es demasiado largo (máximo 160 caracteres).',
      errApi_description_too_long: 'La descripción es demasiado larga.',
      errApi_buy_guide_too_long: 'El mensaje de instrucciones de compra es demasiado largo (máximo 500 caracteres).',
      errApi_gift_not_found: 'Este regalo ya no existe en la lista.',
      errApi_purchase_not_found: 'Esta compra ya no existe.',
      errApi_invalid_due_date: 'La fecha prevista es demasiado larga (máximo 40 caracteres).',
      errApi_invalid_shipping_address: 'La dirección de envío es demasiado larga (máximo 400 caracteres).',
      errApi_invalid_guest_password: 'La contraseña de acceso es demasiado larga (máximo 80 caracteres).',
      errApi_invalid_contact_name: 'El nombre de contacto es demasiado largo (máximo 40 caracteres).',
      errApi_invalid_contact_phone: 'El teléfono de contacto es demasiado largo (máximo 30 caracteres).',
      errApi_guest_auth_required: 'Es necesario introducir la contraseña de acceso para continuar.',
      errApi_invalid_quantity: 'La cantidad indicada no es válida.',
      errApi_confirmation_required: 'Debes confirmar la compra antes de enviarla.',
      errApi_empty_note: 'No se puede hacer pública una dedicatoria vacía.',
      errApi_blocked_url: 'Este enlace no es válido o no está permitido.',
      errApi_fetch_failed: 'No se han podido leer los datos del enlace automáticamente.',
      errApi_file_too_large: 'La imagen pesa demasiado (máximo 5 MB).',
      errApi_invalid_file_type: 'Formato de imagen no admitido. Usa JPG, PNG, WebP o GIF.',
      errApi_upload_failed: 'No se ha podido subir la imagen. Inténtalo de nuevo.',
      errApi_invalid_category: 'La categoría seleccionada no es válida.',
      errApi_invalid_store_type: 'El tipo de tienda seleccionado no es válido.',
      errApi_invalid_priority: 'La prioridad seleccionada no es válida.',
      errApi_store_name_too_long: 'El nombre de la tienda es demasiado largo.',
      errApi_store_address_too_long: 'La dirección de la tienda es demasiado larga.',
      errApi_invalid_settings: 'Revisa los datos de configuración antes de guardar.',
      errApi_invalid_request: 'Algún dato no es válido. Revisa el formulario.',
      errApi_telegram_error: 'No se ha podido conectar con Telegram. Revisa la configuración.',
      errApi_generic: 'Ha ocurrido un error inesperado. Inténtalo de nuevo.'
    }
  };

  const CATEGORIES = ['paseo', 'dormitorio', 'ropa', 'bano', 'alimentacion', 'juguetes', 'otros'];

  // Trusted static inline SVG icons (never constructed from user input)
  const SVG_ICONS = {
    moon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>',
    sparkle: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/></svg>',
    heart: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>',
    gift: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 12 20 22 4 22 4 12"/><rect x="2" y="7" width="20" height="5"/><line x1="12" y1="22" x2="12" y2="7"/><path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z"/><path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z"/></svg>',
    giftLarge: '<svg width="46" height="46" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 12 20 22 4 22 4 12"/><rect x="2" y="7" width="20" height="5"/><line x1="12" y1="22" x2="12" y2="7"/><path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z"/><path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z"/></svg>',
    globe: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>',
    pin: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>',
    external: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>',
    check: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>',
    lock: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>',
    star: '<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" stroke="none" aria-hidden="true"><path d="M12 2l2.9 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l7.1-1.01L12 2z"/></svg>',
    up: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="18 15 12 9 6 15"/></svg>',
    down: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>',
    edit: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>',
    trash: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>',
    undo: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 14 4 9 9 4"/><path d="M20 20v-7a4 4 0 0 0-4-4H4"/></svg>',
    eye: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>',
    info: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>',
    copy: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
    whatsapp: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0 0 12.04 2zm5.79 14.08c-.24.68-1.41 1.3-1.95 1.38-.5.07-1.14.1-1.84-.12-.43-.14-.98-.32-1.69-.63-2.97-1.28-4.91-4.29-5.06-4.49-.15-.2-1.21-1.61-1.21-3.07 0-1.46.77-2.18 1.04-2.47.27-.3.59-.37.79-.37.2 0 .4 0 .57.01.18.01.43-.07.67.51.25.6.84 2.06.92 2.21.07.15.12.32.02.52-.1.2-.15.32-.3.5-.15.17-.31.39-.44.52-.15.15-.3.31-.13.61.17.3.77 1.27 1.65 2.06 1.13 1.01 2.09 1.32 2.39 1.47.3.15.47.12.64-.07.17-.2.74-.86.94-1.16.2-.3.4-.25.67-.15.27.1 1.73.82 2.03.97.3.15.5.22.57.34.07.12.07.72-.17 1.4z"/></svg>',
    // Category icons
    cat_all: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>',
    cat_paseo: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="19" r="2"/><circle cx="17" cy="19" r="2"/><path d="M5 11h14l-1.5 5H7.5L5 11z"/><path d="M5 11L3 6H1"/><path d="M12 11V5a4 4 0 0 1 6 3.5"/></svg>',
    cat_dormitorio: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>',
    cat_ropa: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.38 3.46L16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z"/></svg>',
    cat_bano: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/></svg>',
    cat_alimentacion: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8h1a4 4 0 0 1 0 8h-1"/><path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z"/><line x1="6" y1="1" x2="6" y2="4"/><line x1="10" y1="1" x2="10" y2="4"/><line x1="14" y1="1" x2="14" y2="4"/></svg>',
    cat_juguetes: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>',
    cat_otros: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></svg>'
  };

  function detectInitialLang() {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === 'ca' || saved === 'es') return saved;
    } catch (_) {
      // Ignore storage errors (private browsing)
    }
    const navLangs = Array.isArray(navigator.languages) && navigator.languages.length
      ? navigator.languages
      : [navigator.language || 'ca'];
    for (const raw of navLangs) {
      const code = String(raw || '').toLowerCase();
      if (code.startsWith('ca')) return 'ca';
      if (code.startsWith('es')) return 'es';
    }
    return 'ca';
  }

  let currentLang = detectInitialLang();
  const listeners = new Set();

  function hasSavedLang() {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      return saved === 'ca' || saved === 'es';
    } catch (_) {
      return false;
    }
  }

  function hasBrowserExplicitLang() {
    const navLangs = Array.isArray(navigator.languages) && navigator.languages.length
      ? navigator.languages
      : [navigator.language || ''];
    return navLangs.some((l) => {
      const c = String(l || '').toLowerCase();
      return c.startsWith('ca') || c.startsWith('es');
    });
  }

  function setLang(lang, persist = true) {
    if (lang !== 'ca' && lang !== 'es') return;
    currentLang = lang;
    document.documentElement.lang = lang;
    if (persist) {
      try {
        window.localStorage.setItem(STORAGE_KEY, lang);
      } catch (_) {}
    }
    updateLangButtons();
    applyI18n(document);
    listeners.forEach((fn) => {
      try { fn(lang); } catch (err) { console.error(err); }
    });
  }

  function applyServerDefaultLang(defaultLang) {
    if ((defaultLang === 'ca' || defaultLang === 'es') && !hasSavedLang() && !hasBrowserExplicitLang()) {
      if (defaultLang !== currentLang) {
        setLang(defaultLang, false);
      }
    }
  }

  function updateLangButtons() {
    document.querySelectorAll('[data-lang-btn]').forEach((btn) => {
      const isActive = btn.getAttribute('data-lang-btn') === currentLang;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
    });
  }

  function tLang(lang, key, vars) {
    const table = DICT[lang] || DICT.ca;
    let str = Object.prototype.hasOwnProperty.call(table, key)
      ? table[key]
      : (DICT.ca[key] || key);
    if (vars && typeof vars === 'object') {
      str = str.replace(/\{(\w+)\}/g, (_, name) =>
        vars[name] !== undefined && vars[name] !== null ? String(vars[name]) : ''
      );
    }
    return str;
  }

  function t(key, vars) {
    return tLang(currentLang, key, vars);
  }

  const API_ERROR_MAP = {
    title_required: 'errTitleRequired',
    invalid_store_url: 'errInvalidUrl',
    invalid_image_url: 'errInvalidImageUrl',
    quantity_below_purchased: 'errQuantityBelowPurchased',
    insufficient_quantity: 'errConflict',
    invalid_buyer_name: 'errBuyerRequired',
    too_many_attempts: 'adminLoginRateLimited',
    invalid_password: 'adminLoginErr',
    unauthorized: 'sessionExpired',
    invalid_price: 'errApi_invalid_price',
    note_too_long: 'errApi_note_too_long',
    title_too_long: 'errApi_title_too_long',
    description_too_long: 'errApi_description_too_long',
    buy_guide_too_long: 'errApi_buy_guide_too_long',
    gift_not_found: 'errApi_gift_not_found',
    purchase_not_found: 'errApi_purchase_not_found',
    invalid_due_date: 'errApi_invalid_due_date',
    invalid_shipping_address: 'errApi_invalid_shipping_address',
    invalid_guest_password: 'errApi_invalid_guest_password',
    invalid_contact_name: 'errApi_invalid_contact_name',
    invalid_contact_phone: 'errApi_invalid_contact_phone',
    guest_auth_required: 'errApi_guest_auth_required',
    invalid_quantity: 'errApi_invalid_quantity',
    confirmation_required: 'errApi_confirmation_required',
    empty_note: 'errApi_empty_note',
    blocked_url: 'errApi_blocked_url',
    fetch_failed: 'errApi_fetch_failed',
    file_too_large: 'errApi_file_too_large',
    invalid_file_type: 'errApi_invalid_file_type',
    invalid_image_type: 'errApi_invalid_file_type',
    upload_failed: 'errApi_upload_failed',
    invalid_category: 'errApi_invalid_category',
    invalid_store_type: 'errApi_invalid_store_type',
    invalid_priority: 'errApi_invalid_priority',
    store_name_too_long: 'errApi_store_name_too_long',
    store_address_too_long: 'errApi_store_address_too_long',
    invalid_settings: 'errApi_invalid_settings',
    invalid_request: 'errApi_invalid_request',
    telegram_error: 'errApi_telegram_error'
  };

  function translateApiError(code, vars, fallbackKey = 'errApi_generic') {
    const raw = typeof code === 'string' ? code.trim() : '';
    if (raw && Object.prototype.hasOwnProperty.call(API_ERROR_MAP, raw)) {
      return t(API_ERROR_MAP[raw], vars);
    }
    // Never expose raw snake_case backend error identifiers to the UI
    if (raw && !/^[a-z0-9_]+$/.test(raw)) {
      return raw;
    }
    return t(fallbackKey, vars);
  }

  function applyI18n(root = document) {
    root.querySelectorAll('[data-i18n]').forEach((node) => {
      const key = node.getAttribute('data-i18n');
      if (key) node.textContent = t(key);
    });
    root.querySelectorAll('[data-i18n-placeholder]').forEach((node) => {
      const key = node.getAttribute('data-i18n-placeholder');
      if (key) node.setAttribute('placeholder', t(key));
    });
    root.querySelectorAll('[data-i18n-title]').forEach((node) => {
      const key = node.getAttribute('data-i18n-title');
      if (key) node.setAttribute('title', t(key));
    });
    root.querySelectorAll('[data-i18n-aria]').forEach((node) => {
      const key = node.getAttribute('data-i18n-aria');
      if (key) node.setAttribute('aria-label', t(key));
    });
  }

  // Smart fallback: returns active language text, or falls back to the other language if empty
  function pickLocalized(caVal, esVal) {
    const ca = typeof caVal === 'string' ? caVal.trim() : '';
    const es = typeof esVal === 'string' ? esVal.trim() : '';
    if (currentLang === 'ca') return ca || es;
    return es || ca;
  }

  function formatPrice(price, currency) {
    if (price === null || price === undefined || price === '' || Number.isNaN(Number(price))) {
      return '';
    }
    const num = Number(price);
    const cur = (currency || 'EUR').toUpperCase();
    const locale = currentLang === 'ca' ? 'ca-ES' : 'es-ES';
    try {
      return new Intl.NumberFormat(locale, {
        style: 'currency',
        currency: cur,
        minimumFractionDigits: Number.isInteger(num) ? 0 : 2,
        maximumFractionDigits: 2
      }).format(num);
    } catch (_) {
      return num.toFixed(2).replace('.', ',') + ' €';
    }
  }

  function formatDate(isoStr) {
    if (!isoStr) return '';
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return '';
    const locale = currentLang === 'ca' ? 'ca-ES' : 'es-ES';
    try {
      return new Intl.DateTimeFormat(locale, {
        day: 'numeric',
        month: 'short',
        year: 'numeric'
      }).format(d);
    } catch (_) {
      return d.toISOString().slice(0, 10);
    }
  }

  // Strict HTML escaping helper
  function escapeHtml(value) {
    return String(value === null || value === undefined ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // Strict URL sanitizer — allows only http:, https:, or relative /uploads/ when permitted
  function safeUrl(rawUrl, allowRelativeUploads = false) {
    if (typeof rawUrl !== 'string') return '';
    const trimmed = rawUrl.trim();
    if (!trimmed) return '';
    if (allowRelativeUploads && /^\/uploads\/[a-zA-Z0-9._\-\/]+$/.test(trimmed) && !trimmed.includes('..')) {
      return trimmed;
    }
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return parsed.href;
      }
    } catch (_) {
      return '';
    }
    return '';
  }

  // Safe DOM builder — uses textContent / safe attributes exclusively
  function el(tag, attrs, children) {
    const node = document.createElement(tag);
    if (attrs && typeof attrs === 'object') {
      for (const [k, v] of Object.entries(attrs)) {
        if (v === null || v === undefined || v === false) continue;
        if (k === 'className') {
          node.className = v;
        } else if (k === 'text') {
          node.textContent = String(v);
        } else if (k === 'dataset' && typeof v === 'object') {
          for (const [dk, dv] of Object.entries(v)) {
            if (dv !== undefined && dv !== null) node.dataset[dk] = String(dv);
          }
        } else if (k.startsWith('on') && typeof v === 'function') {
          node.addEventListener(k.slice(2).toLowerCase(), v);
        } else if (v === true) {
          node.setAttribute(k, '');
        } else {
          node.setAttribute(k, String(v));
        }
      }
    }
    if (children !== undefined && children !== null) {
      const list = Array.isArray(children) ? children : [children];
      for (const child of list) {
        if (child === null || child === undefined || child === false) continue;
        if (typeof child === 'string' || typeof child === 'number') {
          node.appendChild(document.createTextNode(String(child)));
        } else if (child instanceof Node) {
          node.appendChild(child);
        }
      }
    }
    return node;
  }

  // Creates a trusted static SVG icon span (only from SVG_ICONS dictionary)
  function iconSpan(name, className) {
    const span = document.createElement('span');
    span.className = className ? 'icon-inline ' + className : 'icon-inline';
    span.style.display = 'inline-flex';
    span.style.alignItems = 'center';
    span.style.justifyContent = 'center';
    span.setAttribute('aria-hidden', 'true');
    if (Object.prototype.hasOwnProperty.call(SVG_ICONS, name)) {
      span.innerHTML = SVG_ICONS[name];
    }
    return span;
  }

  function showToast(message, type = 'default', duration = 3600) {
    let container = document.getElementById('toast-container');
    if (!container) {
      container = el('div', { id: 'toast-container', className: 'toast-container', 'aria-live': 'polite' });
      document.body.appendChild(container);
    }
    const toast = el('div', {
      className: 'toast' + (type === 'success' ? ' toast-success' : type === 'error' ? ' toast-error' : ''),
      role: 'status',
      text: message
    });
    container.appendChild(toast);
    window.setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(8px)';
      toast.style.transition = 'opacity 0.25s, transform 0.25s';
      window.setTimeout(() => toast.remove(), 260);
    }, duration);
  }

  function bindLangSwitcher() {
    document.querySelectorAll('[data-lang-btn]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const lang = btn.getAttribute('data-lang-btn');
        setLang(lang, true);
      });
    });
    document.documentElement.lang = currentLang;
    updateLangButtons();
    applyI18n(document);
  }

  window.JanaI18N = {
    CATEGORIES,
    getLang: () => currentLang,
    setLang,
    applyServerDefaultLang,
    onChange: (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
    t,
    tLang,
    translateApiError,
    applyI18n,
    applyTranslations: applyI18n,
    pickLocalized,
    formatPrice,
    formatDate,
    escapeHtml,
    safeUrl,
    el,
    iconSpan,
    showToast,
    bindLangSwitcher
  };
})(window);
