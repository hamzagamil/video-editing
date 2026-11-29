import { config } from './config.js';

const B = config.brand.name;

export const dict = {
  ar: {
    dir: 'rtl',
    switchLang: 'English',
    // public
    joinTitle: `انضم إلى مكافآت ${B}`,
    joinLead: (n, reward) => `اجمع ${n} أختام واحصل على ${reward}.`,
    joinWelcome: (w) => (w === 1 ? '🎁 ختم ترحيبي مجاني عند التسجيل' : `🎁 ${w} أختام ترحيبية مجانية عند التسجيل`),
    joinWelcomeNote: 'يُفعَّل مع أول عملية شراء',
    name: 'الاسم',
    phone: 'رقم الجوال',
    phoneHint: 'سنستخدمه فقط للتعرف على بطاقتك',
    joinBtn: 'احصل على بطاقتي',
    yourCard: 'بطاقتك',
    stamps: 'الأختام',
    member: 'العضو',
    rewardsReady: 'مكافآت جاهزة',
    addApple: 'إضافة إلى Apple Wallet',
    addGoogle: 'حفظ في Google Wallet',
    walletSoon: 'إضافة البطاقة إلى المحفظة غير مفعّلة بعد. يمكنك عرض الكود أدناه للكاشير.',
    showCode: 'اعرض هذا الكود للكاشير مع كل طلب',
    bookmark: 'احفظ رابط هذه الصفحة للرجوع لبطاقتك في أي وقت.',
    pendingNote: (w) => `يشمل ${w} ${w === 1 ? 'ختمًا ترحيبيًا' : 'أختام ترحيبية'} تُفعَّل مع أول عملية شراء`,
    howItWorks: 'طريقة البطاقة',
    terms: 'الشروط',
    errors: {
      INVALID_NAME: 'من فضلك اكتب اسمك (حرفان على الأقل).',
      INVALID_PHONE: 'رقم الجوال غير صحيح.',
      PHONE_EXISTS: 'هذا الرقم لديه بطاقة بالفعل. اطلب من فريقنا إعادة إرسال رابط بطاقتك.',
      SIGNUPS_CLOSED: 'التسجيل متوقف مؤقتًا.',
      TOO_MANY: 'محاولات كثيرة، حاول لاحقًا.',
      GENERIC: 'حدث خطأ، حاول مرة أخرى.',
    },
    notFound: 'الصفحة غير موجودة',
    posterTitle: 'بطاقة الولاء',
    posterLead: (n, reward) => `امسح الكود، واجمع ${n} أختام، واحصل على ${reward}`,
    posterWallet: 'تُضاف إلى Apple Wallet و Google Wallet',
  },
  en: {
    dir: 'ltr',
    switchLang: 'العربية',
    joinTitle: `Join ${B} Rewards`,
    joinLead: (n, reward) => `Collect ${n} stamps and get ${reward.toLowerCase()}.`,
    joinWelcome: (w) => (w === 1 ? '🎁 A free welcome stamp when you join' : `🎁 ${w} free welcome stamps when you join`),
    joinWelcomeNote: 'Activated with your first purchase',
    name: 'Name',
    phone: 'Mobile number',
    phoneHint: 'Only used to identify your card',
    joinBtn: 'Get my card',
    yourCard: 'Your card',
    stamps: 'Stamps',
    member: 'Member',
    rewardsReady: 'Rewards ready',
    addApple: 'Add to Apple Wallet',
    addGoogle: 'Save to Google Wallet',
    walletSoon: 'Wallet passes are not enabled yet. You can show the code below at the counter.',
    showCode: 'Show this code at the counter with every order',
    bookmark: 'Bookmark this page to get back to your card any time.',
    pendingNote: (w) => `Includes ${w} welcome stamp${w === 1 ? '' : 's'}, activated with your first purchase`,
    howItWorks: 'How it works',
    terms: 'Terms',
    errors: {
      INVALID_NAME: 'Please enter your name (at least 2 letters).',
      INVALID_PHONE: 'That mobile number doesn’t look right.',
      PHONE_EXISTS: 'This number already has a card. Ask our team to resend your card link.',
      SIGNUPS_CLOSED: 'Sign-ups are paused for now.',
      TOO_MANY: 'Too many attempts, please try later.',
      GENERIC: 'Something went wrong, please try again.',
    },
    notFound: 'Page not found',
    posterTitle: 'Loyalty card',
    posterLead: (n, reward) => `Scan, collect ${n} stamps, get ${reward.toLowerCase()}`,
    posterWallet: 'Works with Apple Wallet & Google Wallet',
  },
};

// Strings used by the staff and admin screens (sent to the browser as JSON).
export const appStrings = {
  ar: {
    dir: 'rtl', switchLang: 'English', logout: 'خروج',
    staffTitle: 'شاشة الكاشير', registerDevice: 'تسجيل هذا الجهاز', deviceIntro: 'لأمان البطاقات، يجب أن يوافق المالك على كل جهاز يُستخدم للختم.',
    pairingCode: 'كود الجهاز', waitingApproval: 'بانتظار موافقة المالك من لوحة التحكم ← الأجهزة', deviceRevoked: 'تم إيقاف هذا الجهاز. تواصل مع المالك.',
    enterPin: 'أدخل رقمك السري', wrongPin: 'رقم سري غير صحيح', locked: 'محاولات كثيرة. حاول بعد قليل.',
    scanTitle: 'امسح كود العميل', searchPhone: 'أو ابحث بالجوال / الاسم / رقم البطاقة', search: 'بحث', noResults: 'لا توجد نتائج',
    cameraError: 'تعذّر تشغيل الكاميرا. استخدم البحث بالأسفل.', startCamera: 'تشغيل الكاميرا',
    stamps: 'الأختام', rewardsReady: 'مكافآت جاهزة', welcomePending: 'أختام ترحيبية تُفعَّل مع هذا الشراء',
    items: 'عدد المنتجات المدفوعة', receipt: 'رقم الفاتورة', receiptOptional: 'رقم الفاتورة (اختياري)',
    addStamps: (n) => (n === 1 ? 'إضافة ختم' : `إضافة ${n} أختام`), redeem: 'صرف مكافأة', cancel: 'إلغاء', back: 'رجوع',
    stamped: (n) => (n === 1 ? 'تمت إضافة ختم ✓' : `تمت إضافة ${n} أختام ✓`), earned: '🎁 العميل حصل على مكافأة!', redeemed: 'تم صرف المكافأة ✓',
    confirmRedeem: 'تأكيد صرف مكافأة واحدة؟',
    overrideTitle: 'يتطلب موافقة المدير', managerPin: 'رقم المدير السري', approve: 'موافقة',
    reasonCooldown: (m) => `تم ختم هذه البطاقة قبل قليل. الختم التالي متاح بعد ${m} دقيقة.`, reasonMax: (m) => `الحد الأقصى ${m} أختام في العملية الواحدة.`,
    cardLink: 'رابط البطاقة', cardLinkHint: 'اطلب من العميل مسح الكود لفتح بطاقته وإضافتها للمحفظة.',
    errors: { NOT_FOUND: 'البطاقة غير موجودة', RECEIPT_REQUIRED: 'رقم الفاتورة مطلوب', RECEIPT_USED: 'رقم الفاتورة هذا استُخدم من قبل', NO_REWARD: 'لا توجد مكافأة متاحة', INVALID_COUNT: 'عدد غير صحيح', BAD_MANAGER_PIN: 'رقم المدير غير صحيح', UNAUTHORIZED: 'انتهت الجلسة', GENERIC: 'حدث خطأ' },
    // admin
    adminTitle: 'لوحة التحكم', password: 'كلمة المرور', login: 'دخول',
    tabs: { dashboard: 'الرئيسية', customers: 'العملاء', activity: 'السجل', staff: 'الموظفون', devices: 'الأجهزة', settings: 'الإعدادات' },
    customersTotal: 'العملاء', newToday: 'جدد اليوم', stampsToday: 'أختام اليوم', redeemedToday: 'مكافآت اليوم', outstanding: 'مكافآت لم تُصرف', overridesToday: 'تجاوزات المدير اليوم',
    staffToday: 'أداء الموظفين اليوم', flagged: 'نشاط مرتفع — راجِع السجل',
    name: 'الاسم', phone: 'الجوال', card: 'البطاقة', joined: 'التسجيل', total: 'الإجمالي', actions: 'إجراءات',
    adjust: 'تعديل يدوي', adjustNote: 'سبب التعديل', apply: 'تطبيق', history: 'السجل',
    when: 'الوقت', type: 'العملية', amount: 'العدد', by: 'بواسطة', device: 'الجهاز', reverse: 'إلغاء الختم', reversed: 'ملغى', confirmReverse: 'إلغاء هذا الختم وخصمه من البطاقة؟',
    types: { signup: 'تسجيل', welcome: 'ختم ترحيبي', stamp: 'ختم', reward_earned: 'مكافأة مكتسبة', redeem: 'صرف مكافأة', adjust: 'تعديل يدوي', reverse: 'إلغاء' },
    addStaff: 'إضافة موظف', pin: 'الرقم السري (4–8 أرقام)', role: 'الصلاحية', roleStaff: 'كاشير', roleManager: 'مدير', active: 'نشط', inactive: 'موقوف', deactivate: 'إيقاف', activate: 'تفعيل', resetPin: 'تغيير الرقم السري', newPin: 'الرقم السري الجديد',
    pending: 'بانتظار الموافقة', approved: 'معتمد', revoked: 'موقوف', approveDevice: 'اعتماد', revoke: 'إيقاف', deviceLabel: 'اسم الجهاز (مثلاً: آيباد الكاشير)', lastSeen: 'آخر استخدام', noDevices: 'لا توجد أجهزة. افتح صفحة /staff على جهاز الكاشير لتسجيله.',
    save: 'حفظ', saved: 'تم الحفظ ✓', updatingCards: 'جارٍ تحديث كل البطاقات في المحافظ…',
    s: {
      program: 'البرنامج', stamps_required: 'عدد الأختام للمكافأة', reward_ar: 'المكافأة (عربي)', reward_en: 'المكافأة (إنجليزي)',
      welcome: 'الأختام الترحيبية', welcome_stamps: 'عدد الأختام المسبقة للبطاقات الجديدة', welcome_on_first_purchase: 'تفعيلها مع أول عملية شراء فقط (يمنع إنشاء حسابات وهمية)',
      security: 'الحماية من التحايل', cooldown_minutes: 'الحد الأدنى بين ختمين لنفس البطاقة (دقائق)', max_stamps_per_tx: 'أقصى عدد أختام في العملية الواحدة', require_receipt: 'إلزام رقم الفاتورة مع كل ختم (لا يتكرر)', staff_daily_alert: 'تنبيه إذا تجاوز موظف هذا العدد يوميًا (0 = بدون)',
      other: 'أخرى', signups_open: 'التسجيل مفتوح للعملاء', terms_ar: 'الشروط (عربي)', terms_en: 'الشروط (إنجليزي)',
    },
    yes: 'نعم', no: 'لا', poster: 'ملصق التسجيل للطباعة', signupLink: 'رابط التسجيل', walletStatus: 'حالة المحافظ', enabled: 'مفعّل', notConfigured: 'غير مُعد',
    adminErrors: { INVALID_SETTING: 'قيمة غير صحيحة', WELCOME_TOO_HIGH: 'الأختام الترحيبية يجب أن تكون أقل من عدد أختام المكافأة', PIN_TAKEN: 'هذا الرقم السري مستخدم لموظف آخر', INVALID_PIN: 'الرقم السري يجب أن يكون 4–8 أرقام', INVALID_NAME: 'الاسم غير صحيح', ALREADY_REVERSED: 'تم إلغاؤه من قبل' },
  },
  en: {
    dir: 'ltr', switchLang: 'العربية', logout: 'Log out',
    staffTitle: 'Counter', registerDevice: 'Register this device', deviceIntro: 'To protect cards, the owner must approve every device used for stamping.',
    pairingCode: 'Device code', waitingApproval: 'Waiting for the owner to approve it in Admin → Devices', deviceRevoked: 'This device has been revoked. Contact the owner.',
    enterPin: 'Enter your PIN', wrongPin: 'Wrong PIN', locked: 'Too many attempts. Try again shortly.',
    scanTitle: 'Scan the customer’s code', searchPhone: 'or search by phone / name / card number', search: 'Search', noResults: 'No results',
    cameraError: 'Couldn’t start the camera. Use search below.', startCamera: 'Start camera',
    stamps: 'Stamps', rewardsReady: 'Rewards ready', welcomePending: 'welcome stamps unlock with this purchase',
    items: 'Paid items', receipt: 'Receipt number', receiptOptional: 'Receipt number (optional)',
    addStamps: (n) => (n === 1 ? 'Add stamp' : `Add ${n} stamps`), redeem: 'Redeem reward', cancel: 'Cancel', back: 'Back',
    stamped: (n) => (n === 1 ? 'Stamp added ✓' : `${n} stamps added ✓`), earned: '🎁 Customer earned a reward!', redeemed: 'Reward redeemed ✓',
    confirmRedeem: 'Redeem one reward?',
    overrideTitle: 'Manager approval needed', managerPin: 'Manager PIN', approve: 'Approve',
    reasonCooldown: (m) => `This card was just stamped. Next stamp allowed in ${m} min.`, reasonMax: (m) => `Maximum ${m} stamps per transaction.`,
    cardLink: 'Card link', cardLinkHint: 'Ask the customer to scan this to open their card and add it to their wallet.',
    errors: { NOT_FOUND: 'Card not found', RECEIPT_REQUIRED: 'Receipt number is required', RECEIPT_USED: 'This receipt number was already used', NO_REWARD: 'No reward available', INVALID_COUNT: 'Invalid number', BAD_MANAGER_PIN: 'Wrong manager PIN', UNAUTHORIZED: 'Session expired', GENERIC: 'Something went wrong' },
    adminTitle: 'Admin', password: 'Password', login: 'Log in',
    tabs: { dashboard: 'Dashboard', customers: 'Customers', activity: 'Activity', staff: 'Staff', devices: 'Devices', settings: 'Settings' },
    customersTotal: 'Customers', newToday: 'New today', stampsToday: 'Stamps today', redeemedToday: 'Rewards today', outstanding: 'Unredeemed rewards', overridesToday: 'Manager overrides today',
    staffToday: 'Staff today', flagged: 'Unusually high — check the log',
    name: 'Name', phone: 'Phone', card: 'Card', joined: 'Joined', total: 'Total', actions: 'Actions',
    adjust: 'Manual adjustment', adjustNote: 'Reason', apply: 'Apply', history: 'History',
    when: 'When', type: 'Action', amount: 'Qty', by: 'By', device: 'Device', reverse: 'Reverse', reversed: 'Reversed', confirmReverse: 'Reverse this stamp and remove it from the card?',
    types: { signup: 'Sign-up', welcome: 'Welcome stamp', stamp: 'Stamp', reward_earned: 'Reward earned', redeem: 'Redeemed', adjust: 'Adjustment', reverse: 'Reversal' },
    addStaff: 'Add staff member', pin: 'PIN (4–8 digits)', role: 'Role', roleStaff: 'Cashier', roleManager: 'Manager', active: 'Active', inactive: 'Inactive', deactivate: 'Deactivate', activate: 'Activate', resetPin: 'Change PIN', newPin: 'New PIN',
    pending: 'Pending', approved: 'Approved', revoked: 'Revoked', approveDevice: 'Approve', revoke: 'Revoke', deviceLabel: 'Device name (e.g. Counter iPad)', lastSeen: 'Last used', noDevices: 'No devices yet. Open /staff on the counter device to register it.',
    save: 'Save', saved: 'Saved ✓', updatingCards: 'Updating every card in customers’ wallets…',
    s: {
      program: 'Program', stamps_required: 'Stamps needed for a reward', reward_ar: 'Reward (Arabic)', reward_en: 'Reward (English)',
      welcome: 'Welcome stamps', welcome_stamps: 'Pre-filled stamps on new cards', welcome_on_first_purchase: 'Unlock them only with the first purchase (stops fake sign-ups)',
      security: 'Anti-fraud', cooldown_minutes: 'Minimum minutes between two stamps on the same card', max_stamps_per_tx: 'Max stamps per transaction', require_receipt: 'Require a (non-reusable) receipt number for every stamp', staff_daily_alert: 'Flag a staff member above this many stamps per day (0 = off)',
      other: 'Other', signups_open: 'Customer sign-ups open', terms_ar: 'Terms (Arabic)', terms_en: 'Terms (English)',
    },
    yes: 'Yes', no: 'No', poster: 'Printable sign-up poster', signupLink: 'Sign-up link', walletStatus: 'Wallets', enabled: 'Enabled', notConfigured: 'Not configured',
    adminErrors: { INVALID_SETTING: 'Invalid value', WELCOME_TOO_HIGH: 'Welcome stamps must be fewer than the stamps needed', PIN_TAKEN: 'That PIN belongs to another staff member', INVALID_PIN: 'PIN must be 4–8 digits', INVALID_NAME: 'Invalid name', ALREADY_REVERSED: 'Already reversed' },
  },
};

export function pickLang(req) {
  const q = req.query?.lang;
  if (q === 'ar' || q === 'en') return q;
  const c = req.cookies?.lang;
  if (c === 'ar' || c === 'en') return c;
  return 'ar';
}

// Functions don't survive JSON; serialize them as templates the browser can fill.
export function serializeStrings(lang) {
  const conv = (v) => {
    if (typeof v === 'function') return { __fn: v('{0}'), one: v(1) };
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, conv(x)]));
    return v;
  };
  return conv(appStrings[lang]);
}
