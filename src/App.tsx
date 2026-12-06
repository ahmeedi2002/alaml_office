import { useCallback, useEffect, useState } from 'react';
import type {
  AdminUser,
  AnnouncementItem,
  ServiceItem,
  SiteSettings,
} from './shared/types';
import { api, ApiError } from './lib/api';
import { AboutView } from './components/AboutView';
import { AnnouncementsView } from './components/AnnouncementsView';
import { HomeView } from './components/HomeView';
import { InquiryModal } from './components/InquiryModal';
import { PublicHeader, type PublicRoute } from './components/PublicHeader';
import { ServiceDetailView } from './components/ServiceDetailView';
import { AdminAuthView } from './components/admin/AdminAuthView';
import { AdminDashboard } from './components/admin/AdminDashboard';

const INITIAL_SETTINGS: SiteSettings = {
  office_name: 'مكتب الأمل للخدمات العامة',
  hero_tagline: 'نتشرف بخدمتكم أصدقائي الكرام',
  footer_motto: 'خدمتكم شرف لنا',
  about_summary:
    'مكتب الأمل للخدمات العامة هو وجهتكم الموثوقة لإنجاز معاملاتكم الحكومية والخاصة بكل سهولة ويسر، ونفخر بتقديم خدمات احترافية بجودة عالية واهتمام بأدق التفاصيل.',
  about_goal: 'هدفنا راحتكم وتوفير وقتكم',
  phone_display: '0541813728',
  whatsapp_number: '966541813728',
  working_hours: 'من 5:00 مساءً إلى 10:00 مساءً',
  working_days: 'جميع أيام الأسبوع',
  address_line_1: 'الرياض - الصناعية القديمة العنوز',
  address_line_2: 'شارع الأمير محمد بن سعود - تقاطع شارع المطاعم المنادي',
  address_line_3: 'بجانب مطعم حطب الريف',
  maps_url:
    'https://maps.google.com/?q=الرياض+الصناعية+القديمة+العنوز+شارع+الأمير+محمد+بن+سعود',
};

function parseRoute(pathname: string): { route: PublicRoute; slug?: string } {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/admin' || clean.startsWith('/admin/')) return { route: 'admin' };
  if (clean === '/about') return { route: 'about' };
  if (clean === '/announcements') return { route: 'announcements' };
  const svcMatch = clean.match(/^\/services\/([^/]+)$/);
  if (svcMatch) return { route: 'service', slug: decodeURIComponent(svcMatch[1]) };
  return { route: 'home' };
}

export default function App() {
  const [pathname, setPathname] = useState<string>(() => window.location.pathname || '/');
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [settings, setSettings] = useState<SiteSettings>(INITIAL_SETTINGS);
  const [publicLoading, setPublicLoading] = useState(true);
  const [publicError, setPublicError] = useState<string | null>(null);

  // Inquiry modal
  const [inquiryModalOpen, setInquiryModalOpen] = useState(false);
  const [inquiryService, setInquiryService] = useState<ServiceItem | null>(null);

  // Admin auth state
  const [authChecked, setAuthChecked] = useState(false);
  const [authInitialized, setAuthInitialized] = useState(false);
  const [requiresSetupToken, setRequiresSetupToken] = useState(false);
  const [adminUser, setAdminUser] = useState<AdminUser | null>(null);

  const navigate = useCallback((nextPath: string) => {
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    setPathname(nextPath);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  useEffect(() => {
    const onPopState = () => setPathname(window.location.pathname || '/');
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const loadPublicData = useCallback(async () => {
    setPublicError(null);
    try {
      const data = await api.getPublicBootstrap();
      setServices(data.services);
      setAnnouncements(data.announcements);
      setSettings(data.settings);
    } catch (err) {
      setPublicError(
        err instanceof ApiError ? err.message : 'تعذر تحميل بيانات الموقع حالياً.'
      );
    } finally {
      setPublicLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPublicData();
  }, [loadPublicData]);

  const parsed = parseRoute(pathname);

  const loadAuthStatus = useCallback(async () => {
    setAuthChecked(false);
    try {
      const status = await api.getAuthStatus();
      setAuthInitialized(status.initialized);
      setRequiresSetupToken(status.requiresSetupToken);
      setAdminUser(status.authenticated ? status.admin : null);
    } catch {
      setAdminUser(null);
    } finally {
      setAuthChecked(true);
    }
  }, []);

  useEffect(() => {
    if (parsed.route === 'admin') {
      void loadAuthStatus();
    }
  }, [parsed.route, loadAuthStatus]);

  const openInquiry = (svc: ServiceItem | null) => {
    setInquiryService(svc);
    setInquiryModalOpen(true);
  };

  // Admin Route
  if (parsed.route === 'admin') {
    if (!authChecked) {
      return (
        <div className="min-h-screen bg-[#F6F4FA] flex items-center justify-center p-6">
          <div className="bg-white rounded-2xl border border-[#E5DDF3] px-8 py-6 text-sm font-bold text-[#3D1568]">
            جاري التحقق من جلسة المدير...
          </div>
        </div>
      );
    }

    if (!adminUser) {
      return (
        <AdminAuthView
          initialized={authInitialized}
          requiresSetupToken={requiresSetupToken}
          onAuthenticated={(user) => {
            setAdminUser(user);
            setAuthInitialized(true);
          }}
          onBackHome={() => navigate('/')}
        />
      );
    }

    return (
      <AdminDashboard
        admin={adminUser}
        onLogout={() => {
          setAdminUser(null);
          void loadAuthStatus();
        }}
        onBackPublic={() => navigate('/')}
        onPublicDataChanged={() => void loadPublicData()}
      />
    );
  }

  // Public Routes
  const selectedService =
    parsed.route === 'service' && parsed.slug
      ? services.find((s) => s.slug === parsed.slug || s.id === parsed.slug) || null
      : null;

  return (
    <div className="min-h-screen bg-[#F6F4FA] text-[#1D1135]">
      <PublicHeader
        activeRoute={parsed.route}
        onNavigate={navigate}
        onQuickInquiry={() => openInquiry(selectedService)}
      />

      {publicError && (
        <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-6">
          <div
            role="alert"
            className="rounded-2xl bg-red-50 border border-red-200 px-5 py-4 flex items-center justify-between gap-4 text-sm font-bold text-red-700"
          >
            <span>{publicError}</span>
            <button
              type="button"
              onClick={() => void loadPublicData()}
              className="px-4 py-1.5 rounded-lg bg-red-700 text-white text-xs cursor-pointer"
            >
              إعادة المحاولة
            </button>
          </div>
        </div>
      )}

      {publicLoading ? (
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16 space-y-6">
          <div className="h-56 rounded-3xl bg-white border border-[#E5DDF3] animate-pulse" />
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div
                key={n}
                className="h-40 rounded-2xl bg-white border border-[#E5DDF3] animate-pulse"
              />
            ))}
          </div>
        </div>
      ) : parsed.route === 'service' && selectedService ? (
        <ServiceDetailView
          service={selectedService}
          onBack={() => navigate('/')}
          onRequestService={(svc) => openInquiry(svc)}
        />
      ) : parsed.route === 'about' ? (
        <AboutView
          settings={settings}
          onBack={() => navigate('/')}
          onRequestService={() => openInquiry(null)}
        />
      ) : parsed.route === 'announcements' ? (
        <AnnouncementsView
          announcements={announcements}
          onBack={() => navigate('/')}
          onRequestOffer={() => openInquiry(null)}
        />
      ) : (
        <HomeView
          services={services}
          announcements={announcements}
          settings={settings}
          onSelectService={(svc) => navigate(`/services/${encodeURIComponent(svc.slug)}`)}
          onNavigate={navigate}
          onRequestService={(svc) => openInquiry(svc)}
        />
      )}

      {inquiryModalOpen && (
        <InquiryModal
          open={inquiryModalOpen}
          service={inquiryService}
          services={services}
          settings={settings}
          onClose={() => {
            setInquiryModalOpen(false);
            setInquiryService(null);
          }}
        />
      )}
    </div>
  );
}
