-- Migration 0001: Initial schema for Al-Amal Public Services (Cloudflare D1)
-- Safe, repeatable, and idempotent (CREATE TABLE IF NOT EXISTS / CREATE INDEX IF NOT EXISTS / INSERT OR IGNORE).
-- Security note: No default administrator accounts or credentials are seeded.
-- Complete the initial administrator setup via /admin after deploying and applying migrations.

PRAGMA foreign_keys = ON;

-- 1. Administrators (created exclusively via safe one-time setup flow)
CREATE TABLE IF NOT EXISTS admins (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'مدير المكتب',
  password_hash TEXT NOT NULL,
  password_salt TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- 2. Server-side admin sessions (stores SHA-256 hash of random session token only)
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  admin_id TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  ip_hash TEXT,
  user_agent TEXT,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  FOREIGN KEY (admin_id) REFERENCES admins(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_sessions_token_hash ON sessions(token_hash);
CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at);
CREATE INDEX IF NOT EXISTS idx_sessions_admin_id ON sessions(admin_id);

-- 3. D1-backed fixed-window rate limiting
CREATE TABLE IF NOT EXISTS rate_limits (
  rate_key TEXT PRIMARY KEY,
  count INTEGER NOT NULL DEFAULT 0,
  reset_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_rate_limits_reset_at ON rate_limits(reset_at);

-- 4. Cloudflare R2 media object metadata
CREATE TABLE IF NOT EXISTS media_objects (
  id TEXT PRIMARY KEY,
  object_key TEXT NOT NULL UNIQUE,
  original_filename TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 2097152),
  visibility TEXT NOT NULL DEFAULT 'public' CHECK (visibility IN ('public', 'private')),
  uploaded_by TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  FOREIGN KEY (uploaded_by) REFERENCES admins(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_media_visibility_created ON media_objects(visibility, created_at DESC);

-- 5. Public services catalog
CREATE TABLE IF NOT EXISTS services (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL DEFAULT '',
  short_description TEXT NOT NULL,
  full_description TEXT NOT NULL DEFAULT '',
  icon_key TEXT NOT NULL DEFAULT 'briefcase',
  features_json TEXT NOT NULL DEFAULT '[]',
  image_media_id TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  FOREIGN KEY (image_media_id) REFERENCES media_objects(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_services_active_sort ON services(is_active, sort_order ASC, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_services_image_media ON services(image_media_id);

-- 6. Announcements and seasonal offers
CREATE TABLE IF NOT EXISTS announcements (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  badge_text TEXT NOT NULL DEFAULT '',
  kind TEXT NOT NULL DEFAULT 'offer' CHECK (kind IN ('offer', 'notice')),
  image_media_id TEXT,
  published_date TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  FOREIGN KEY (image_media_id) REFERENCES media_objects(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_announcements_active_kind_sort ON announcements(is_active, kind, sort_order ASC, published_date DESC);
CREATE INDEX IF NOT EXISTS idx_announcements_image_media ON announcements(image_media_id);

-- 7. Customer service inquiries / requests
CREATE TABLE IF NOT EXISTS inquiries (
  id TEXT PRIMARY KEY,
  service_id TEXT,
  service_title TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  message TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT 'web' CHECK (source IN ('web', 'whatsapp')),
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'in_progress', 'completed', 'cancelled')),
  admin_notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  FOREIGN KEY (service_id) REFERENCES services(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_inquiries_status_created ON inquiries(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_inquiries_created ON inquiries(created_at DESC);

-- 8. Key-value site configuration settings
CREATE TABLE IF NOT EXISTS site_settings (
  setting_key TEXT PRIMARY KEY,
  setting_value TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- =============================================================================
-- Initial Public Catalog & Office Information (Idempotent INSERT OR IGNORE)
-- =============================================================================

INSERT OR IGNORE INTO services (
  id, slug, title, subtitle, short_description, full_description, icon_key, features_json, sort_order, is_active
) VALUES
  (
    'srv-passports',
    'passports',
    'الجوازات',
    'معاملات سريعة ومنظمة للمقيمين والمواطنين',
    'إصدار وتجديد الإقامات، تأشيرات الخروج والعودة، ونقل الكفالة والخدمات الإلكترونية.',
    'ننجز لكم كافة معاملات الجوازات عبر منصة أبشر ومقيم بدقة متناهية وسرعة في التنفيذ دون عناء الانتظار، مع متابعة مستمرة حتى اكتمال الإجراء.',
    'passport',
    '["إصدار وتجديد الإقامات","إصدار تأشيرات الخروج والعودة","نقل الخدمات وتعديل المهنة","تمديد تأشيرات الزيارة العائلية"]',
    1,
    1
  ),
  (
    'srv-medical-insurance',
    'medical-insurance',
    'التأمين الطبي',
    'تغطية صحية معتمدة بأفضل الأسعار',
    'إصدار وتجديد وثائق التأمين الطبي للأفراد والمنشآت وربطها مباشرة مع الجوازات.',
    'نوفر باقات التأمين الطبي المعتمدة من مجلس الضمان الصحي للمقيمين والزوار والشركات بأفضل الأسعار وربط فوري مع نظام الجوازات.',
    'medical',
    '["تأمين طبي للمقيمين والتابعين","تأمين طبي للعمالة والمنشآت","تمديد تأمين الزيارة العائلية","ربط فوري مع مجلس الضمان الصحي"]',
    2,
    1
  ),
  (
    'srv-vehicle-insurance',
    'vehicle-insurance',
    'تأمين المركبات',
    'حماية وأمان لك ولعائلتك',
    'تأمين المركبات الشامل وضد الغير بأفضل الأسعار وإصدار فوري للوثيقة.',
    'نوفر لكم خدمات تأمين المركبات بجميع أنواعها (شامل - ضد الغير) بأفضل الأسعار وأسرع الإجراءات مع مقارنة العروض المعتمدة وربطها مباشرة بالمرور ونجم.',
    'vehicle',
    '["إصدار وثائق التأمين","تجديد التأمين","نقل الملكية"]',
    3,
    1
  ),
  (
    'srv-labor-office',
    'labor-office',
    'مكتب العمل',
    'إدارة شؤون المنشآت والعمالة باحترافية',
    'توثيق العقود، إصدار رخص العمل، خدمات قوى ومدد والتأمينات الاجتماعية.',
    'نقدم حلولاً متكاملة لأصحاب المنشآت والمؤسسات في جميع خدمات وزارة الموارد البشرية ومنصة قوى ومُدد والتأمينات الاجتماعية لضمان استقرار أعمالكم.',
    'labor',
    '["إصدار وتجديد رخص العمل","توثيق عقود العمل عبر منصة قوى","حماية الأجور ومنصة مدد","تحديث بيانات المنشآت والعمالة"]',
    4,
    1
  ),
  (
    'srv-municipalities',
    'municipalities',
    'البلديات',
    'تراخيص الأنشطة التجارية بكل يسر',
    'إصدار وتجديد الرخص التجارية والمهنية عبر منصة بلدي ومتابعة الاشتراطات.',
    'نساعدكم في إصدار وتجديد ونقل وتعديل الرخص التجارية عبر منصة بلدي واستيفاء متطلبات الدفاع المدني والجهات ذات العلاقة.',
    'municipality',
    '["إصدار الرخص التجارية الجديدة","تجديد وتعديل ونقل الرخص","شهادات السلامة والدفاع المدني","متابعة الشهادات الصحية واللوحات"]',
    5,
    1
  ),
  (
    'srv-government',
    'government-departments',
    'مراجعة جميع الدوائر الحكومية',
    'متابعة شاملة لجميع معاملاتكم',
    'تعقيب ومراجعة جميع الوزارات والهيئات والجهات الحكومية والخاصة.',
    'نتولى عنكم متابعة ومراجعة كافة الدوائر الحكومية والخاصة مثل الغرفة التجارية، وزارة التجارة، الزكاة والضريبة، والمرور بكل موثوقية وشفافية.',
    'government',
    '["السجلات التجارية ووزارة التجارة","خدمات الغرفة التجارية والتصديقات","خدمات المرور وتجديد الاستمارات","خدمات هيئة الزكاة والضريبة والجمارك"]',
    6,
    1
  );

INSERT OR IGNORE INTO announcements (
  id, title, body, badge_text, kind, published_date, sort_order, is_active
) VALUES
  (
    'ann-offer-1',
    'عرض خاص على جميع خدماتنا',
    'استفد من خصم خاص على إنجاز معاملات الجوازات وتأمين المركبات وتجديد الرخص التجارية لفترة محدودة.',
    'لفترة محدودة',
    'offer',
    '2025-12-05',
    1,
    1
  ),
  (
    'ann-offer-2',
    'باقة أصحاب المنشآت والمؤسسات',
    'إدارة شهرية متكاملة لمعاملات قوى ومدد ومكتب العمل والتأمينات بأسعار تنافسية وموثوقة.',
    'عرض المنشآت',
    'offer',
    '2025-12-01',
    2,
    1
  ),
  (
    'ann-notice-1',
    'تنبيه هام',
    'يرجى إحضار الهوية الوطنية أو الإقامة السارية عند مراجعة جميع الدوائر الحكومية أو تقديم الطلبات.',
    'تنبيه',
    'notice',
    '2025-12-05',
    3,
    1
  ),
  (
    'ann-notice-2',
    'مواعيد استقبال الطلبات اليومية',
    'نستقبل استفساراتكم وطلباتكم يومياً في المكتب وعبر الواتساب من الساعة 5:00 مساءً حتى 10:00 مساءً طوال أيام الأسبوع.',
    'مواعيد العمل',
    'notice',
    '2025-11-28',
    4,
    1
  );

INSERT OR IGNORE INTO site_settings (setting_key, setting_value) VALUES
  ('office_name', 'مكتب الأمل للخدمات العامة'),
  ('hero_tagline', 'نتشرف بخدمتكم أصدقائي الكرام'),
  ('footer_motto', 'خدمتكم شرف لنا'),
  ('about_summary', 'مكتب الأمل للخدمات العامة هو وجهتكم الموثوقة لإنجاز معاملاتكم الحكومية والخاصة بكل سهولة ويسر، ونفخر بتقديم خدمات احترافية بجودة عالية واهتمام بأدق التفاصيل.'),
  ('about_goal', 'هدفنا راحتكم وتوفير وقتكم'),
  ('phone_display', '0541813728'),
  ('whatsapp_number', '966541813728'),
  ('working_hours', 'من 5:00 مساءً إلى 10:00 مساءً'),
  ('working_days', 'جميع أيام الأسبوع'),
  ('address_line_1', 'الرياض - الصناعية القديمة العنوز'),
  ('address_line_2', 'شارع الأمير محمد بن سعود - تقاطع شارع المطاعم المنادي'),
  ('address_line_3', 'بجانب مطعم حطب الريف'),
  ('maps_url', 'https://maps.google.com/?q=الرياض+الصناعية+القديمة+العنوز+شارع+الأمير+محمد+بن+سعود');
