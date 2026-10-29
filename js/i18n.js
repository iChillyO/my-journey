/* ============================================
 * i18n Module - My Journey
 * Internationalization & RTL Support
 * Offline-first, zero external libraries
 * ============================================ */

(function(root) {
  'use strict';

  const STORAGE_KEY = 'mj_locale';
  const STORAGE_KEY_ALT = 'mj_language';

  const EN = {
    "nav.dashboard": "Dashboard",
    "nav.braindump": "Brain Dump",
    "nav.goals": "Goals",
    "nav.tasks": "Tasks",
    "nav.calendar": "Calendar",
    "nav.progress": "Progress",
    "nav.journal": "Journal",
    "nav.reminders": "Reminders",
    "nav.search": "Search",
    "nav.settings": "Settings",
    "nav.logout": "Log Out",
    "nav.saved_device": "Saved on this device",
    "nav.syncing": "Syncing...",
    "nav.syncing_changes": "Syncing your changes...",
    "nav.sync_online": "Online and synchronized",
    "nav.sync_offline": "Offline - changes saved locally",
    "nav.sync_error": "Sync error - click to retry",
    "nav.collapse_menu": "Collapse or expand sidebar menu",
    "nav.open_menu": "Open navigation menu",
    "nav.open_search": "Open search",
    "nav.todays_reminders": "Today's reminders and alerts",

    "onboarding.app_title": "My Journey",
    "onboarding.welcome_lead": "Notes, tasks, habits and goals in one private place. Works offline, no account needed.",
    "onboarding.get_started": "Get started",
    "onboarding.have_account": "I already have an account",
    "onboarding.signin_title": "Sign in",
    "onboarding.signin_lead": "Back up and sync across devices. Notes already on this device stay here.",
    "onboarding.email_placeholder": "Email address",
    "onboarding.password_placeholder": "Password",
    "onboarding.signin_btn": "Sign in",
    "onboarding.create_account_link": "Create an account",
    "onboarding.back": "Back",
    "onboarding.signup_title": "Create an account",
    "onboarding.signup_lead": "Optional. An account is only used to back up and sync. Your name stays on this device.",
    "onboarding.create_password_placeholder": "Create a password",
    "onboarding.signup_btn": "Create account",
    "onboarding.continue_local": "Continue on this device",
    "onboarding.back_to_signin": "Back to sign in",
    "onboarding.name_title": "What should we call you?",
    "onboarding.name_lead": "Stored on this device only. You can skip this.",
    "onboarding.name_placeholder": "Name",
    "onboarding.continue": "Continue",
    "onboarding.skip": "Skip",
    "onboarding.focus_title": "What do you want to focus on?",
    "onboarding.focus_lead": "Choose up to three. This only orders a checklist on your dashboard.",
    "onboarding.focus_tasks": "Tasks",
    "onboarding.focus_habits": "Habits",
    "onboarding.focus_goals": "Goals",
    "onboarding.focus_journal": "Journal",
    "onboarding.focus_braindump": "Brain Dump",
    "onboarding.focus_limit": "Pick up to 3 focus areas",
    "onboarding.selected": "Selected",
    "onboarding.theme_title": "Choose a theme",
    "onboarding.theme_lead": "System follows this device. You can change it later in Settings.",
    "onboarding.theme_light": "Light",
    "onboarding.theme_dark": "Dark",
    "onboarding.theme_system": "System",

    "logout.title": "Log out",
    "logout.cancel_label": "Cancel log out",
    "logout.desc": "Choose whether content stored on this device stays here. Removing it does not delete your account on the server.",
    "logout.keep_btn": "Keep data on this device",
    "logout.remove_btn": "Remove data from this device",
    "logout.unsynced_title": "Unsynced changes",
    "logout.unsynced_desc": "Changes have not synced yet. If you log out now they stay on this device but will not reach your account.",
    "logout.unsynced_warning": "{count} changes have not synced yet. If you log out now they stay on this device but will not reach your account.",
    "logout.unsynced_warning_singular": "1 change has not synced yet. If you log out now they stay on this device but will not reach your account.",
    "logout.stay_signed_in": "Stay signed in",
    "logout.logout_anyway": "Log out anyway",
    "logout.syncing_changes": "Syncing your changes...",

    "settings.title": "Settings",
    "settings.close_dialog": "Close dialog",
    "settings.tab_appearance": "Appearance",
    "settings.tab_notes": "Notes",
    "settings.tab_ai": "AI & Writing",
    "settings.tab_plan": "Plan & Credits",
    "settings.tab_notifications": "Notifications",
    "settings.tab_privacy": "Privacy & Security",
    "settings.tab_sync": "Sync",
    "settings.tab_backup": "Data & Backup",
    "settings.tab_accessibility": "Accessibility",
    "settings.tab_about": "About",
    "settings.appearance_desc": "Customize the look, typography, theme, and layout density of your workspace.",
    "settings.theme_label": "Theme",
    "settings.theme_light": "Light",
    "settings.theme_dark": "Dark",
    "settings.theme_system": "System Default",
    "settings.accent_label": "Accent Color",
    "settings.typography_label": "Typography",
    "settings.font_size_label": "Font Size",
    "settings.layout_density_label": "Layout Density",
    "settings.density_comfortable": "Comfortable",
    "settings.density_compact": "Compact",
    "settings.language_label": "Language",
    "settings.lang_en": "English",
    "settings.lang_ar": "العربية (Arabic)",
    "settings.sync_desc": "Notes, tasks, habits, and goals stay on this device. An account is optional and is only used to back up and sync across devices.",
    "settings.sync_free_desc": "You are on the Free plan on this device. Every core feature works offline with no account.",
    "settings.sync_signin_btn": "Sign in",
    "settings.sync_now_btn": "Sync now",
    "settings.sync_signout_btn": "Sign out",
    "settings.about_title": "About My Journey",
    "settings.about_desc": "App details, version information, help center, and support."
  };

  const AR = {
    "nav.dashboard": "لوحة التحكم",
    "nav.braindump": "تفريغ الأفكار",
    "nav.goals": "الأهداف",
    "nav.tasks": "المهام",
    "nav.calendar": "التقويم",
    "nav.progress": "التقدم",
    "nav.journal": "اليوميات",
    "nav.reminders": "التنبيهات",
    "nav.search": "البحث",
    "nav.settings": "الإعدادات",
    "nav.logout": "تسجيل الخروج",
    "nav.saved_device": "محفوظ على هذا الجهاز",
    "nav.syncing": "جارٍ المزامنة...",
    "nav.syncing_changes": "جارٍ مزامنة تغييراتك...",
    "nav.sync_online": "متصل ومُتزامن",
    "nav.sync_offline": "غير متصل - التغييرات محفوظة محلياً",
    "nav.sync_error": "خطأ في المزامنة - انقر لإعادة المحاولة",
    "nav.collapse_menu": "طي القائمة الجانبية أو توسيعها",
    "nav.open_menu": "فتح قائمة التنقل",
    "nav.open_search": "فتح البحث",
    "nav.todays_reminders": "تنبيهات وإشعارات اليوم",

    "onboarding.app_title": "رحلتي",
    "onboarding.welcome_lead": "الملاحظات والمهام والعادات والأهداف في مكان واحد خاص بك. يعمل دون اتصال بالإنترنت، دون الحاجة إلى حساب.",
    "onboarding.get_started": "البدء",
    "onboarding.have_account": "لدي حساب بالفعل",
    "onboarding.signin_title": "تسجيل الدخول",
    "onboarding.signin_lead": "النسخ الاحتياطي والمزامنة عبر الأجهزة. الملاحظات الموجودة على هذا الجهاز تبقى هنا.",
    "onboarding.email_placeholder": "البريد الإلكتروني",
    "onboarding.password_placeholder": "كلمة المرور",
    "onboarding.signin_btn": "تسجيل الدخول",
    "onboarding.create_account_link": "إنشاء حساب",
    "onboarding.back": "رجوع",
    "onboarding.signup_title": "إنشاء حساب",
    "onboarding.signup_lead": "اختياري. يُستخدم الحساب فقط للنسخ الاحتياطي والمزامنة. يبقى اسمك على هذا الجهاز فقط.",
    "onboarding.create_password_placeholder": "إنشاء كلمة مرور",
    "onboarding.signup_btn": "إنشاء حساب",
    "onboarding.continue_local": "المتابعة على هذا الجهاز",
    "onboarding.back_to_signin": "الرجوع لتسجيل الدخول",
    "onboarding.name_title": "ماذا تحب أن نناديك؟",
    "onboarding.name_lead": "يُحفظ على هذا الجهاز فقط. يمكنك تخطي هذه الخطوة.",
    "onboarding.name_placeholder": "الاسم",
    "onboarding.continue": "متابعة",
    "onboarding.skip": "تخطي",
    "onboarding.focus_title": "على ماذا ترغب في التركيز؟",
    "onboarding.focus_lead": "اختر ما يصل إلى ثلاثة. هذا يرتّب فقط قائمة المتابعة في لوحة التحكم الخاصة بك.",
    "onboarding.focus_tasks": "المهام",
    "onboarding.focus_habits": "العادات",
    "onboarding.focus_goals": "الأهداف",
    "onboarding.focus_journal": "اليوميات",
    "onboarding.focus_braindump": "تفريغ الأفكار",
    "onboarding.focus_limit": "اختر ما يصل إلى 3 مجالات تركيز",
    "onboarding.selected": "تم التحديد",
    "onboarding.theme_title": "اختر المظهر",
    "onboarding.theme_lead": "خيار النظام يتبع إعدادات هذا الجهاز. يمكنك تغييره لاحقاً في الإعدادات.",
    "onboarding.theme_light": "فاتح",
    "onboarding.theme_dark": "داكن",
    "onboarding.theme_system": "تلقائي (حسب النظام)",

    "logout.title": "تسجيل الخروج",
    "logout.cancel_label": "إلغاء تسجيل الخروج",
    "logout.desc": "اختر ما إذا كان المحتوى المحفوظ على هذا الجهاز سيبقى هنا. إزالته من هذا الجهاز لا تحذف حسابك على الخادم.",
    "logout.keep_btn": "الاحتفاظ بالبيانات على هذا الجهاز",
    "logout.remove_btn": "إزالة البيانات من هذا الجهاز",
    "logout.unsynced_title": "تغييرات غير متزامنة",
    "logout.unsynced_desc": "لم تتم مزامنة التغييرات بعد. إذا قمت بتسجيل الخروج الآن فستبقى على هذا الجهاز ولن تصل إلى حسابك.",
    "logout.unsynced_warning": "هناك {count} من التغييرات لم تتم مزامنتها بعد. إذا قمت بتسجيل الخروج الآن فستبقى على هذا الجهاز ولن تصل إلى حسابك.",
    "logout.unsynced_warning_singular": "توجد عملية تغيير واحدة لم تتم مزامنتها بعد. إذا قمت بتسجيل الخروج الآن فستبقى على هذا الجهاز ولن تصل إلى حسابك.",
    "logout.stay_signed_in": "البقاء مسجلاً",
    "logout.logout_anyway": "تسجيل الخروج على أي حال",
    "logout.syncing_changes": "جارٍ مزامنة تغييراتك...",

    "settings.title": "الإعدادات",
    "settings.close_dialog": "إغلاق النافذة",
    "settings.tab_appearance": "المظهر",
    "settings.tab_notes": "الملاحظات",
    "settings.tab_ai": "الذكاء الاصطناعي والكتابة",
    "settings.tab_plan": "الخطة والرصيد",
    "settings.tab_notifications": "الإشعارات",
    "settings.tab_privacy": "الخصوصية والأمان",
    "settings.tab_sync": "المزامنة",
    "settings.tab_backup": "البيانات والنسخ الاحتياطي",
    "settings.tab_accessibility": "إمكانية الوصول",
    "settings.tab_about": "حول التطبيق",
    "settings.appearance_desc": "تخصيص المظهر والخط ونمط الألوان وكثافة واجهة العمل.",
    "settings.theme_label": "السمة",
    "settings.theme_light": "فاتح",
    "settings.theme_dark": "داكن",
    "settings.theme_system": "تلقائي (حسب النظام)",
    "settings.accent_label": "لون التمييز",
    "settings.typography_label": "نوع الخط",
    "settings.font_size_label": "حجم الخط",
    "settings.layout_density_label": "كثافة العرض",
    "settings.density_comfortable": "مريح",
    "settings.density_compact": "مدمج",
    "settings.language_label": "اللغة",
    "settings.lang_en": "English",
    "settings.lang_ar": "العربية (Arabic)",
    "settings.sync_desc": "الملاحظات والمهام والعادات والأهداف تبقى على هذا الجهاز. الحساب اختياري ويُستخدم فقط للنسخ الاحتياطي والمزامنة عبر الأجهزة.",
    "settings.sync_free_desc": "أنت تستخدم الخطة المجانية على هذا الجهاز. كل الميزات الأساسية تعمل دون اتصال ودون الحاجة لحساب.",
    "settings.sync_signin_btn": "تسجيل الدخول",
    "settings.sync_now_btn": "مزامنة الآن",
    "settings.sync_signout_btn": "تسجيل الخروج",
    "settings.about_title": "حول رحلتي",
    "settings.about_desc": "تفاصيل التطبيق ومعلومات الإصدار ومركز المساعدة والدعم."
  };

  const locales = {
    en: Object.assign({}, EN),
    ar: Object.assign({}, AR)
  };

  let currentLocale = 'en';

  function getStorage() {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        return window.localStorage;
      }
      if (typeof localStorage !== 'undefined') {
        return localStorage;
      }
    } catch (e) {}
    return null;
  }

  function detectDeviceLanguage() {
    try {
      const nav = (typeof window !== 'undefined' && window.navigator) || (typeof navigator !== 'undefined' && navigator);
      if (nav) {
        const lang = (nav.language || (nav.languages && nav.languages[0]) || '').toLowerCase();
        if (lang.startsWith('ar')) return 'ar';
      }
    } catch (e) {}
    return 'en';
  }

  function getLocale() {
    return currentLocale;
  }

  function getDirection() {
    return currentLocale === 'ar' ? 'rtl' : 'ltr';
  }

  function applyDirectionAndLang(locale) {
    const dir = locale === 'ar' ? 'rtl' : 'ltr';
    try {
      if (typeof document !== 'undefined' && document.documentElement) {
        document.documentElement.setAttribute('lang', locale);
        document.documentElement.setAttribute('dir', dir);
      }
    } catch (e) {}
  }

  function t(key, params) {
    if (!key) return '';

    let dict = locales[currentLocale] || locales.en;
    let val = dict[key];

    // Fall back to English if missing in current locale
    if (val === undefined || val === null || val === '') {
      val = locales.en[key];
    }

    // Support nested path fallback if key contains dots and not in flat dictionary
    if (val === undefined || val === null) {
      const parts = String(key).split('.');
      let current = dict;
      for (let i = 0; i < parts.length; i++) {
        if (current && typeof current === 'object' && parts[i] in current) {
          current = current[parts[i]];
        } else {
          current = undefined;
          break;
        }
      }
      if (current !== undefined && typeof current === 'string') {
        val = current;
      } else {
        // Nested lookup in English
        let enCurrent = locales.en;
        for (let i = 0; i < parts.length; i++) {
          if (enCurrent && typeof enCurrent === 'object' && parts[i] in enCurrent) {
            enCurrent = enCurrent[parts[i]];
          } else {
            enCurrent = undefined;
            break;
          }
        }
        if (enCurrent !== undefined && typeof enCurrent === 'string') {
          val = enCurrent;
        }
      }
    }

    if (val === undefined || val === null) {
      return String(key);
    }

    if (params && typeof params === 'object') {
      return String(val).replace(/\{(\w+)\}/g, function(match, paramKey) {
        return paramKey in params ? String(params[paramKey]) : match;
      });
    }

    return String(val);
  }

  function formatNumber(num, options) {
    if (num === null || num === undefined || isNaN(Number(num))) return '';
    try {
      return new Intl.NumberFormat(currentLocale, options).format(Number(num));
    } catch (e) {
      return String(num);
    }
  }

  function formatDate(date, options) {
    if (!date) return '';
    const d = (date instanceof Date) ? date : new Date(date);
    if (isNaN(d.getTime())) return String(date);
    try {
      return new Intl.DateTimeFormat(currentLocale, options).format(d);
    } catch (e) {
      return d.toLocaleDateString();
    }
  }

  function translateDOM(root) {
    if (typeof document === 'undefined') return;
    const scope = root || document;

    // 1. Text elements
    const elements = scope.querySelectorAll('[data-i18n]');
    elements.forEach(el => {
      const key = el.getAttribute('data-i18n');
      if (key) {
        const translated = t(key);
        // Only update text content if it actually resolved to something valid
        if (translated) {
          el.textContent = translated;
        }
      }
    });

    // 2. Placeholders
    const placeholders = scope.querySelectorAll('[data-i18n-placeholder]');
    placeholders.forEach(el => {
      const key = el.getAttribute('data-i18n-placeholder');
      if (key) {
        el.setAttribute('placeholder', t(key));
      }
    });

    // 3. Titles / tooltips
    const titles = scope.querySelectorAll('[data-i18n-title]');
    titles.forEach(el => {
      const key = el.getAttribute('data-i18n-title');
      if (key) {
        el.setAttribute('title', t(key));
      }
    });

    // 4. Accessible labels
    const ariaLabels = scope.querySelectorAll('[data-i18n-aria-label]');
    ariaLabels.forEach(el => {
      const key = el.getAttribute('data-i18n-aria-label');
      if (key) {
        el.setAttribute('aria-label', t(key));
      }
    });

    // 5. Keep Quill and user content direction automatic
    try {
      const userInputs = scope.querySelectorAll('input[type="text"], input[type="search"], textarea, .ql-editor');
      userInputs.forEach(el => {
        if (!el.getAttribute('dir')) {
          el.setAttribute('dir', 'auto');
        }
      });
    } catch (e) {}
  }

  function setLocale(locale, save) {
    const shouldSave = (save === undefined) ? true : !!save;
    const target = (locale === 'ar') ? 'ar' : 'en';
    currentLocale = target;

    if (shouldSave) {
      const storage = getStorage();
      if (storage) {
        try {
          storage.setItem(STORAGE_KEY, target);
          storage.setItem(STORAGE_KEY_ALT, target);
        } catch (e) {}
      }
    }

    applyDirectionAndLang(target);
    translateDOM();

    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      try {
        const event = new CustomEvent('myjourney:locale-changed', {
          detail: {
            locale: target,
            dir: getDirection()
          }
        });
        window.dispatchEvent(event);
      } catch (e) {}
    }

    if (typeof window !== 'undefined' && window.lucide && typeof window.lucide.createIcons === 'function') {
      try {
        window.lucide.createIcons();
      } catch (e) {}
    }

    return target;
  }

  function init() {
    let chosen = null;
    const storage = getStorage();
    if (storage) {
      try {
        chosen = storage.getItem(STORAGE_KEY) || storage.getItem(STORAGE_KEY_ALT);
      } catch (e) {}
    }

    if (!chosen || (chosen !== 'ar' && chosen !== 'en')) {
      chosen = detectDeviceLanguage();
    }

    setLocale(chosen, false);
    return chosen;
  }

  // Self-initialize early if running in browser
  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    try {
      init();
    } catch (e) {}
  }

  const I18n = {
    init,
    getLocale,
    getDirection,
    setLocale,
    t,
    formatNumber,
    formatDate,
    translateDOM,
    detectDeviceLanguage,
    locales
  };

  if (typeof root !== 'undefined') {
    root.I18n = I18n;
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = I18n;
  }

  return I18n;
})(typeof globalThis !== 'undefined' ? globalThis : this);
