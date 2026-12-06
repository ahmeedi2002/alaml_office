import {
  ArrowLeft,
  CalendarDays,
  Clock,
  ExternalLink,
  MapPin,
  MessageCircle,
  Phone,
} from 'lucide-react';
import type { AnnouncementItem, ServiceItem, SiteSettings } from '../shared/types';
import { buildWhatsAppUrl } from '../lib/imageOptimize';
import { AlAmalLogo, RiyadhMapPreview, RiyadhSkylineBackdrop, ServiceGlyph } from './BrandArt';

interface HomeViewProps {
  services: ServiceItem[];
  announcements: AnnouncementItem[];
  settings: SiteSettings;
  onSelectService: (service: ServiceItem) => void;
  onNavigate: (path: string) => void;
  onRequestService: (service: ServiceItem | null) => void;
}

export function HomeView({
  services,
  announcements,
  settings,
  onSelectService,
  onNavigate,
  onRequestService,
}: HomeViewProps) {
  const directWhatsappUrl = buildWhatsAppUrl(
    settings.whatsapp_number,
    `السلام عليكم، أرغب في الاستفسار عن خدمات ${settings.office_name}.`
  );

  const featuredOffer = announcements.find((a) => a.kind === 'offer') || announcements[0] || null;

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F4FA]">
      {/* Hero Section — Riyadh Skyline Backdrop & Royal Purple / Gold Identity */}
      <section className="relative overflow-hidden bg-[#2A0E4D] text-white">
        <div className="absolute inset-0 pointer-events-none">
          <RiyadhSkylineBackdrop />
        </div>
        <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 pt-12 pb-20 sm:pt-16 sm:pb-24">
          <div className="grid lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-8 space-y-5">
              <div className="inline-flex items-center gap-3 text-sm font-semibold text-[#F0CB71]">
                <span>الرياض · الصناعية القديمة</span>
                <span aria-hidden="true">·</span>
                <span>{settings.working_days}</span>
              </div>

              <h1 className="text-3xl sm:text-5xl font-extrabold leading-tight tracking-tight text-white max-w-2xl">
                {settings.office_name}
              </h1>

              <p className="text-lg sm:text-xl font-medium text-[#ECE4F8] max-w-xl leading-relaxed">
                {settings.hero_tagline} — ننجز معاملات الجوازات والتأمين ومكتب العمل والبلديات
                وجميع الدوائر الحكومية بدقة وموثوقية.
              </p>

              <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => onRequestService(null)}
                  className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-xl text-base font-extrabold bg-[#D4A23A] text-[#1D0B38] hover:bg-[#E5B958] active:scale-[0.98] transition-all duration-150 cursor-pointer"
                >
                  <MessageCircle className="w-5 h-5" aria-hidden="true" />
                  <span>اطلب خدمتك الآن</span>
                </button>
                <a
                  href="#services"
                  className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl text-sm font-bold text-white border border-white/30 bg-white/10 hover:bg-white/18 transition-colors"
                >
                  <span>تصفح خدماتنا</span>
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                </a>
              </div>
            </div>

            <div className="lg:col-span-4 hidden lg:flex justify-end">
              <div className="w-full max-w-xs rounded-2xl bg-white/95 text-[#1D1135] p-6 shadow-xl border border-white/40 space-y-4">
                <AlAmalLogo />
                <div className="h-px bg-[#EAE3F6]" />
                <div className="space-y-2.5 text-sm">
                  <div className="flex items-center justify-between text-[#4A3B66]">
                    <span>أوقات الدوام</span>
                    <span className="font-bold text-[#3D1568]">{settings.working_hours}</span>
                  </div>
                  <div className="flex items-center justify-between text-[#4A3B66]">
                    <span>أيام العمل</span>
                    <span className="font-bold text-[#3D1568]">{settings.working_days}</span>
                  </div>
                  <div className="flex items-center justify-between text-[#4A3B66]">
                    <span>واتساب مباشر</span>
                    <span className="font-mono tabular-nums font-bold text-[#3D1568]" dir="ltr">
                      {settings.phone_display}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content Container */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 -mt-8 pb-16 space-y-12 relative z-20">
        {/* Section 1: Our Services ("خدماتنا") */}
        <section id="services" aria-labelledby="services-heading" className="space-y-6">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="px-6 py-2 rounded-xl bg-[#3D1568] text-white shadow-sm">
                <h2 id="services-heading" className="text-lg sm:text-xl font-extrabold">
                  خدماتنا
                </h2>
              </div>
              <span className="text-sm font-medium text-[#63547D] hidden sm:inline tabular-nums">
                {services.length} خدمات متاحة لإنجاز معاملاتكم
              </span>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('/announcements')}
              className="text-sm font-bold text-[#4A1A7F] hover:text-[#2E1052] underline-offset-4 hover:underline whitespace-nowrap cursor-pointer"
            >
              الإعلانات والعروض
            </button>
          </div>

          {services.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[#E5DDF3] p-10 text-center text-[#5F5079]">
              لا توجد خدمات مفعلة حالياً. يرجى التواصل معنا مباشرة عبر الواتساب.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 sm:gap-5">
              {services.map((service) => (
                <button
                  key={service.id}
                  type="button"
                  onClick={() => onSelectService(service)}
                  className="group text-right bg-white rounded-2xl border border-[#E5DDF3] p-5 sm:p-6 hover:border-[#6126A1]/50 hover:shadow-md active:scale-[0.99] transition-all duration-150 flex flex-col justify-between gap-4 cursor-pointer"
                >
                  <div className="space-y-3.5">
                    <div className="w-14 h-14 rounded-2xl bg-[#F3EEFA] text-[#3D1568] group-hover:bg-[#3D1568] group-hover:text-[#F0CB71] transition-colors duration-150 flex items-center justify-center overflow-hidden">
                      {service.imageUrl ? (
                        <img
                          src={service.imageUrl}
                          alt={service.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <ServiceGlyph iconKey={service.iconKey} className="w-7 h-7" />
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <h3 className="text-base sm:text-lg font-extrabold text-[#231042] group-hover:text-[#4A1A7F] transition-colors leading-snug">
                        {service.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-[#5C4E75] line-clamp-2 leading-relaxed">
                        {service.shortDescription}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-[#F1ECF9] text-xs font-bold text-[#4A1A7F]">
                    <span>تفاصيل الخدمة</span>
                    <ArrowLeft
                      className="w-4 h-4 transition-transform duration-150 group-hover:-translate-x-1"
                      aria-hidden="true"
                    />
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Featured Offer Strip (if active offer exists) */}
        {featuredOffer && (
          <section
            aria-label="أحدث العروض"
            className="rounded-2xl bg-gradient-to-l from-[#3D1568] via-[#4C1C82] to-[#2B104E] text-white p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-5"
          >
            <div className="space-y-1.5">
              <div className="text-xs font-bold text-[#F0CB71] flex items-center gap-2">
                <span>{featuredOffer.badgeText || 'عرض خاص'}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{featuredOffer.publishedDate}</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold">{featuredOffer.title}</h2>
              <p className="text-sm text-white/85 max-w-2xl leading-relaxed">
                {featuredOffer.body}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/announcements')}
              className="px-5 py-3 rounded-xl font-bold text-sm bg-[#D4A23A] text-[#1D0B38] hover:bg-[#E5B958] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              عرض جميع الإعلانات
            </button>
          </section>
        )}

        {/* Section 2: Location & Working Hours Dual Cards ("موقعنا" & "أوقات الدوام") */}
        <section aria-label="موقعنا وأوقات الدوام" className="grid md:grid-cols-12 gap-5 items-stretch">
          {/* Location Card */}
          <div className="md:col-span-7 bg-white rounded-2xl border border-[#E5DDF3] p-6 flex flex-col justify-between gap-5">
            <div className="grid sm:grid-cols-12 gap-5 items-center">
              <div className="sm:col-span-7 space-y-3">
                <div className="flex items-center gap-2 text-[#3D1568]">
                  <MapPin className="w-5 h-5 text-[#4A1A7F]" aria-hidden="true" />
                  <h2 className="text-lg font-extrabold">موقعنا</h2>
                </div>
                <div className="space-y-1.5 text-sm text-[#43345D] leading-relaxed font-medium">
                  <p className="font-bold text-[#22103E]">{settings.address_line_1}</p>
                  <p>{settings.address_line_2}</p>
                  <p>{settings.address_line_3}</p>
                </div>
              </div>
              <div className="sm:col-span-5 h-32 sm:h-36">
                <RiyadhMapPreview />
              </div>
            </div>

            <div>
              <a
                href={settings.maps_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-[#3D1568] bg-[#FBF3DF] border border-[#E5C679] hover:bg-[#F6E6BE] transition-colors"
              >
                <MapPin className="w-4 h-4 text-[#B88622]" aria-hidden="true" />
                <span>عرض الموقع على الخريطة</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>

          {/* Working Hours Card */}
          <div className="md:col-span-5 bg-white rounded-2xl border border-[#E5DDF3] p-6 flex flex-col justify-between gap-5">
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-[#3D1568]">
                <Clock className="w-5 h-5 text-[#4A1A7F]" aria-hidden="true" />
                <h2 className="text-lg font-extrabold">أوقات الدوام</h2>
              </div>
              <p className="text-xl sm:text-2xl font-extrabold text-[#231042] leading-snug pt-1">
                {settings.working_hours}
              </p>
              <p className="text-sm text-[#5D4F76]">
                نستقبل المراجعين في المكتب ونرد على استفسارات الواتساب بشكل يومي ومنتظم.
              </p>
            </div>

            <div className="inline-flex items-center gap-2.5 px-4 py-3 rounded-xl bg-[#3D1568] text-white font-bold text-sm">
              <CalendarDays className="w-4 h-4 text-[#F0CB71]" aria-hidden="true" />
              <span>{settings.working_days}</span>
            </div>
          </div>
        </section>

        {/* Section 3: Direct WhatsApp Banner ("تواصل معنا الآن") */}
        <section
          aria-label="تواصل معنا عبر واتساب"
          className="rounded-2xl overflow-hidden border border-[#3D1568]/15 shadow-sm grid sm:grid-cols-12"
        >
          <div className="sm:col-span-4 bg-[#D4A23A] text-[#1D0B38] p-6 flex flex-col justify-center items-start gap-2">
            <h2 className="text-xl sm:text-2xl font-extrabold">تواصل معنا الآن</h2>
            <p className="text-sm font-semibold text-[#2E1A04]/85">
              استشارة سريعة ومتابعة فورية لمعاملاتكم
            </p>
          </div>
          <div className="sm:col-span-8 bg-[#3D1568] text-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-sm text-white/85 font-medium">للاستفسار راسلنا على الواتساب</p>
              <p
                className="text-2xl sm:text-3xl font-extrabold font-mono tabular-nums tracking-wider text-white"
                dir="ltr"
              >
                {settings.phone_display}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <a
                href={directWhatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl font-bold text-sm bg-[#22A559] text-white hover:bg-[#1C8D4B] transition-colors whitespace-nowrap"
              >
                <MessageCircle className="w-5 h-5" aria-hidden="true" />
                <span>محادثة واتساب</span>
              </a>
              <button
                type="button"
                onClick={() => onRequestService(null)}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl font-bold text-sm bg-white/12 text-white border border-white/25 hover:bg-white/20 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Phone className="w-4 h-4 text-[#F0CB71]" aria-hidden="true" />
                <span>تسجيل طلب إلكتروني</span>
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-[#E6DFF3] bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="h-px w-10 bg-[#D4A23A]" aria-hidden="true" />
            <p className="text-base font-extrabold text-[#3D1568]">{settings.footer_motto}</p>
            <span className="h-px w-10 bg-[#D4A23A]" aria-hidden="true" />
          </div>
          <div className="flex items-center gap-5 text-xs font-semibold text-[#66587F]">
            <button
              type="button"
              onClick={() => onNavigate('/about')}
              className="hover:text-[#3D1568] cursor-pointer"
            >
              من نحن
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => onNavigate('/announcements')}
              className="hover:text-[#3D1568] cursor-pointer"
            >
              الإعلانات والعروض
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => onNavigate('/admin')}
              className="hover:text-[#3D1568] cursor-pointer"
            >
              بوابة الإدارة
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
