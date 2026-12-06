import {
  BarChart3,
  Briefcase,
  Check,
  ExternalLink,
  Home,
  LayoutGrid,
  LogOut,
  Megaphone,
  Menu,
  MessageCircle,
  Pencil,
  Plus,
  Save,
  Search,
  Settings,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type {
  AdminUser,
  AnnouncementItem,
  DashboardSummary,
  InquiryItem,
  InquiryStatus,
  ServiceItem,
  SiteSettings,
} from '../../shared/types';
import { api, ApiError } from '../../lib/api';
import { ServiceGlyph } from '../BrandArt';
import { AnnouncementFormModal } from './AnnouncementFormModal';
import { ServiceFormModal } from './ServiceFormModal';

type AdminTab = 'overview' | 'services' | 'announcements' | 'inquiries' | 'settings';

interface AdminDashboardProps {
  admin: AdminUser;
  onLogout: () => void;
  onBackPublic: () => void;
  onPublicDataChanged: () => void;
}

const INQUIRY_STATUS_LABELS: Record<InquiryStatus, { label: string; className: string }> = {
  new: { label: 'جديد', className: 'text-blue-700 font-bold' },
  in_progress: { label: 'قيد التنفيذ', className: 'text-amber-700 font-bold' },
  completed: { label: 'مكتمل', className: 'text-emerald-700 font-bold' },
  cancelled: { label: 'ملغي', className: 'text-slate-500 font-semibold' },
};

export function AdminDashboard({
  admin,
  onLogout,
  onBackPublic,
  onPublicDataChanged,
}: AdminDashboardProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [inquiries, setInquiries] = useState<InquiryItem[]>([]);
  const [inquiryPage, setInquiryPage] = useState(1);
  const [inquiryTotalPages, setInquiryTotalPages] = useState(1);
  const [inquiryTotal, setInquiryTotal] = useState(0);
  const [inquiryStatusFilter, setInquiryStatusFilter] = useState('all');
  const [inquirySearch, setInquirySearch] = useState('');
  const [settingsForm, setSettingsForm] = useState<SiteSettings | null>(null);

  const [loading, setLoading] = useState(true);
  const [bannerMsg, setBannerMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Modals
  const [serviceModalOpen, setServiceModalOpen] = useState(false);
  const [editingService, setEditingService] = useState<ServiceItem | null>(null);
  const [annModalOpen, setAnnModalOpen] = useState(false);
  const [editingAnn, setEditingAnn] = useState<AnnouncementItem | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);

  const showToast = (type: 'ok' | 'err', text: string) => {
    setBannerMsg({ type, text });
    window.setTimeout(() => {
      setBannerMsg((cur) => (cur?.text === text ? null : cur));
    }, 4000);
  };

  const loadCoreData = useCallback(async () => {
    setLoading(true);
    try {
      const [dashRes, svcRes, annRes, setRes] = await Promise.all([
        api.getDashboard(),
        api.listServices(),
        api.listAnnouncements(),
        api.getSettings(),
      ]);
      setSummary(dashRes);
      setServices(svcRes.services);
      setAnnouncements(annRes.announcements);
      setSettingsForm(setRes.settings);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onLogout();
        return;
      }
      showToast('err', err instanceof ApiError ? err.message : 'تعذر تحميل بيانات لوحة التحكم.');
    } finally {
      setLoading(false);
    }
  }, [onLogout]);

  const loadInquiries = useCallback(async () => {
    try {
      const res = await api.listInquiries({
        page: inquiryPage,
        limit: 8,
        status: inquiryStatusFilter,
        q: inquirySearch.trim(),
      });
      setInquiries(res.items);
      setInquiryTotalPages(res.totalPages);
      setInquiryTotal(res.total);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onLogout();
      }
    }
  }, [inquiryPage, inquiryStatusFilter, inquirySearch, onLogout]);

  useEffect(() => {
    void loadCoreData();
  }, [loadCoreData]);

  useEffect(() => {
    if (activeTab === 'inquiries') {
      void loadInquiries();
    }
  }, [activeTab, loadInquiries]);

  const handleToggleService = async (service: ServiceItem) => {
    try {
      const res = await api.toggleService(service.id);
      setServices((prev) =>
        prev.map((item) => (item.id === service.id ? res.service : item))
      );
      onPublicDataChanged();
      const dash = await api.getDashboard();
      setSummary(dash);
    } catch (err) {
      showToast('err', err instanceof ApiError ? err.message : 'تعذر تحديث حالة الخدمة.');
    }
  };

  const handleDeleteService = async (service: ServiceItem) => {
    try {
      await api.deleteService(service.id);
      showToast('ok', `تم حذف خدمة "${service.title}" بنجاح.`);
      await loadCoreData();
      onPublicDataChanged();
    } catch (err) {
      showToast('err', err instanceof ApiError ? err.message : 'تعذر حذف الخدمة.');
    }
  };

  const handleDeleteAnnouncement = async (item: AnnouncementItem) => {
    try {
      await api.deleteAnnouncement(item.id);
      showToast('ok', `تم حذف الإعلان "${item.title}" بنجاح.`);
      await loadCoreData();
      onPublicDataChanged();
    } catch (err) {
      showToast('err', err instanceof ApiError ? err.message : 'تعذر حذف الإعلان.');
    }
  };

  const handleInquiryStatusChange = async (inq: InquiryItem, nextStatus: InquiryStatus) => {
    try {
      await api.updateInquiry(inq.id, { status: nextStatus, adminNotes: inq.adminNotes });
      setInquiries((prev) =>
        prev.map((row) => (row.id === inq.id ? { ...row, status: nextStatus } : row))
      );
      const dash = await api.getDashboard();
      setSummary(dash);
      showToast('ok', 'تم تحديث حالة الطلب.');
    } catch (err) {
      showToast('err', err instanceof ApiError ? err.message : 'تعذر تحديث الطلب.');
    }
  };

  const handleDeleteInquiry = async (inq: InquiryItem) => {
    try {
      await api.deleteInquiry(inq.id);
      showToast('ok', 'تم حذف الطلب بنجاح.');
      await loadInquiries();
      const dash = await api.getDashboard();
      setSummary(dash);
    } catch (err) {
      showToast('err', err instanceof ApiError ? err.message : 'تعذر حذف الطلب.');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settingsForm) return;
    setSavingSettings(true);
    try {
      const res = await api.updateSettings(settingsForm);
      setSettingsForm(res.settings);
      onPublicDataChanged();
      showToast('ok', 'تم حفظ إعدادات الموقع في قاعدة البيانات بنجاح.');
    } catch (err) {
      showToast('err', err instanceof ApiError ? err.message : 'تعذر حفظ الإعدادات.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleLogoutClick = async () => {
    try {
      await api.logout();
    } finally {
      onLogout();
    }
  };

  const navItems: Array<{ key: AdminTab; label: string; Icon: typeof Home }> = [
    { key: 'overview', label: 'لوحة التحكم', Icon: Home },
    { key: 'services', label: 'إدارة الخدمات', Icon: LayoutGrid },
    { key: 'announcements', label: 'إدارة الإعلانات', Icon: Megaphone },
    { key: 'inquiries', label: 'الطلبات الواردة', Icon: MessageCircle },
    { key: 'settings', label: 'إعدادات الموقع', Icon: Settings },
  ];

  const SidebarContent = (
    <div className="flex flex-col h-full bg-[#251346] text-white">
      {/* Admin Profile */}
      <div className="p-6 text-center border-b border-white/10 space-y-2.5">
        <div className="w-16 h-16 rounded-full bg-[#D9D0EE] text-[#3D1568] mx-auto flex items-center justify-center">
          <User className="w-8 h-8" aria-hidden="true" />
        </div>
        <div>
          <p className="text-base font-extrabold">{admin.displayName}</p>
          <p className="text-xs text-white/70">{admin.role}</p>
        </div>
      </div>

      {/* Navigation Links */}
      <nav aria-label="قائمة لوحة التحكم" className="flex-1 py-4 px-3 space-y-1.5">
        {navItems.map(({ key, label, Icon }) => {
          const active = activeTab === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => {
                setActiveTab(key);
                setMobileNavOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-colors cursor-pointer ${
                active
                  ? 'bg-[#5A2D9C] text-white shadow-xs'
                  : 'text-white/80 hover:bg-white/8 hover:text-white'
              }`}
            >
              <Icon className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>

      {/* Footer Actions */}
      <div className="p-3 border-t border-white/10 space-y-1.5">
        <button
          type="button"
          onClick={onBackPublic}
          className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-semibold text-white/80 hover:bg-white/8 hover:text-white cursor-pointer"
        >
          <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>عرض الموقع العام</span>
        </button>
        <button
          type="button"
          onClick={() => void handleLogoutClick()}
          className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-bold text-[#F6C9C9] hover:bg-red-500/15 cursor-pointer"
        >
          <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>تسجيل الخروج</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F6F4FA] flex">
      {/* Desktop Sidebar matching Screen 5 */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-72 max-w-[85vw] h-full shadow-2xl">{SidebarContent}</div>
          <button
            type="button"
            aria-label="إغلاق القائمة الجانبية"
            onClick={() => setMobileNavOpen(false)}
            className="flex-1 bg-black/50"
          />
        </div>
      )}

      {/* Main Dashboard Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 bg-white border-b border-[#E5DDF3] px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="فتح قائمة لوحة التحكم"
              className="lg:hidden w-10 h-10 rounded-xl flex items-center justify-center text-[#3D1568] hover:bg-[#F3EEFA] cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-[#231042]">
              <BarChart3 className="w-5 h-5 text-[#4A1A7F]" aria-hidden="true" />
              <h1 className="text-lg sm:text-xl font-extrabold">
                {navItems.find((n) => n.key === activeTab)?.label || 'لوحة التحكم'}
              </h1>
            </div>
          </div>

          {(activeTab === 'overview' || activeTab === 'services') && (
            <button
              type="button"
              onClick={() => {
                setEditingService(null);
                setServiceModalOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold text-white bg-[#3D1568] hover:bg-[#501E87] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>إضافة خدمة جديدة</span>
            </button>
          )}
          {activeTab === 'announcements' && (
            <button
              type="button"
              onClick={() => {
                setEditingAnn(null);
                setAnnModalOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold text-white bg-[#3D1568] hover:bg-[#501E87] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>إضافة إعلان جديد</span>
            </button>
          )}
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-6xl w-full mx-auto space-y-6">
          {bannerMsg && (
            <div
              role="status"
              className={`rounded-xl px-4 py-3 text-sm font-bold flex items-center justify-between ${
                bannerMsg.type === 'ok'
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                  : 'bg-red-50 text-red-800 border border-red-200'
              }`}
            >
              <span className="flex items-center gap-2">
                {bannerMsg.type === 'ok' && <Check className="w-4 h-4" />}
                {bannerMsg.text}
              </span>
              <button
                type="button"
                onClick={() => setBannerMsg(null)}
                aria-label="إغلاق التنبيه"
                className="p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {loading ? (
            <div className="grid sm:grid-cols-3 gap-4">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-28 rounded-2xl bg-white border border-[#E5DDF3] animate-pulse"
                />
              ))}
            </div>
          ) : (
            <>
              {/* OVERVIEW & SERVICES TAB */}
              {(activeTab === 'overview' || activeTab === 'services') && (
                <>
                  {/* 3 Color-Coded KPI Cards matching Screen 5 */}
                  {activeTab === 'overview' && summary && (
                    <section
                      aria-label="إحصائيات المكتب"
                      className="grid sm:grid-cols-3 gap-4 sm:gap-5"
                    >
                      <div className="rounded-2xl bg-gradient-to-br from-[#4D1D82] to-[#3B1368] text-white p-6 flex items-center justify-between shadow-sm">
                        <div>
                          <p className="text-3xl font-extrabold font-mono tabular-nums">
                            {summary.counts.services}
                          </p>
                          <p className="text-sm font-bold text-white/85 mt-1">الخدمات</p>
                        </div>
                        <div className="w-12 h-12 rounded-xl bg-white/15 flex items-center justify-center">
                          <Briefcase className="w-6 h-6" aria-hidden="true" />
                        </div>
                      </div>

                      <div className="rounded-2xl bg-gradient-to-br from-[#2EA54F] to-[#23853E] text-white p-6 flex items-center justify-between shadow-sm">
                        <div>
                          <p className="text-3xl font-extrabold font-mono tabular-nums">
                            {summary.counts.announcements}
                          </p>
                          <p className="text-sm font-bold text-white/85 mt-1">الإعلانات</p>
                        </div>
                        <div className="w-12 h-12 rounded-xl bg-white/15 flex items-center justify-center">
                          <Megaphone className="w-6 h-6" aria-hidden="true" />
                        </div>
                      </div>

                      <div className="rounded-2xl bg-gradient-to-br from-[#1C8AF2] to-[#1470CB] text-white p-6 flex items-center justify-between shadow-sm">
                        <div>
                          <p className="text-3xl font-extrabold font-mono tabular-nums">
                            {summary.counts.inquiries}
                          </p>
                          <p className="text-sm font-bold text-white/85 mt-1">
                            الطلبات ({summary.counts.newInquiries} جديد)
                          </p>
                        </div>
                        <div className="w-12 h-12 rounded-xl bg-white/15 flex items-center justify-center">
                          <MessageCircle className="w-6 h-6" aria-hidden="true" />
                        </div>
                      </div>
                    </section>
                  )}

                  {/* Services Management Table matching Screen 5 */}
                  <section className="bg-white rounded-2xl border border-[#E5DDF3] overflow-hidden">
                    <div className="px-6 py-4 border-b border-[#EFEAF8] flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h2 className="text-base sm:text-lg font-extrabold text-[#231042]">
                          إدارة الخدمات
                        </h2>
                        <p className="text-xs text-[#64557E]">
                          تفعيل أو إخفاء الخدمات، تعديل تفاصيلها، ورفع صورها إلى Cloudflare R2
                        </p>
                      </div>
                      <span className="text-xs font-bold text-[#5E5078] tabular-nums">
                        {services.length} خدمة مسجلة
                      </span>
                    </div>

                    {services.length === 0 ? (
                      <div className="p-10 text-center text-sm text-[#5E5078]">
                        لا توجد خدمات مسجلة بعد.
                      </div>
                    ) : (
                      <ul className="divide-y divide-[#F0EBF9]">
                        {services.map((service) => (
                          <li
                            key={service.id}
                            className="px-6 py-4 flex items-center justify-between gap-4 hover:bg-[#FAF8FD] transition-colors"
                          >
                            <div className="flex items-center gap-3.5 min-w-0">
                              <div className="w-11 h-11 rounded-xl bg-[#F2ECF9] text-[#3D1568] shrink-0 flex items-center justify-center overflow-hidden">
                                {service.imageUrl ? (
                                  <img
                                    src={service.imageUrl}
                                    alt={service.title}
                                    referrerPolicy="no-referrer"
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <ServiceGlyph iconKey={service.iconKey} className="w-5 h-5" />
                                )}
                              </div>
                              <div className="min-w-0">
                                <p className="text-sm sm:text-base font-extrabold text-[#231042] truncate">
                                  {service.title}
                                </p>
                                <p className="text-xs text-[#64557E] truncate max-w-md">
                                  {service.shortDescription}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                              <button
                                type="button"
                                role="switch"
                                aria-checked={service.isActive}
                                aria-label={`تبديل حالة خدمة ${service.title}`}
                                onClick={() => void handleToggleService(service)}
                                className={`relative w-12 h-6 rounded-full transition-colors cursor-pointer ${
                                  service.isActive ? 'bg-[#3D1568]' : 'bg-[#D6CDE6]'
                                }`}
                              >
                                <span
                                  className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-all ${
                                    service.isActive ? 'right-1' : 'left-1'
                                  }`}
                                />
                              </button>

                              <button
                                type="button"
                                aria-label={`تعديل خدمة ${service.title}`}
                                onClick={() => {
                                  setEditingService(service);
                                  setServiceModalOpen(true);
                                }}
                                className="w-9 h-9 rounded-lg flex items-center justify-center text-[#4A1A7F] hover:bg-[#EFEAF8] cursor-pointer"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>

                              <button
                                type="button"
                                aria-label={`حذف خدمة ${service.title}`}
                                onClick={() => void handleDeleteService(service)}
                                className="w-9 h-9 rounded-lg flex items-center justify-center text-red-600 hover:bg-red-50 cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>

                  {/* Recent Inquiries Preview on Overview */}
                  {activeTab === 'overview' && summary && summary.recentInquiries.length > 0 && (
                    <section className="bg-white rounded-2xl border border-[#E5DDF3] overflow-hidden">
                      <div className="px-6 py-4 border-b border-[#EFEAF8] flex items-center justify-between">
                        <h2 className="text-base font-extrabold text-[#231042]">أحدث الطلبات الواردة</h2>
                        <button
                          type="button"
                          onClick={() => setActiveTab('inquiries')}
                          className="text-xs font-bold text-[#4A1A7F] hover:underline cursor-pointer"
                        >
                          عرض جميع الطلبات
                        </button>
                      </div>
                      <ul className="divide-y divide-[#F0EBF9]">
                        {summary.recentInquiries.map((inq) => (
                          <li
                            key={inq.id}
                            className="px-6 py-3.5 flex flex-wrap items-center justify-between gap-2 text-sm"
                          >
                            <div className="space-y-0.5">
                              <p className="font-bold text-[#231042]">
                                {inq.customerName}{' '}
                                <span className="text-xs text-[#64557E] font-normal">
                                  · {inq.serviceTitle}
                                </span>
                              </p>
                              <p className="text-xs font-mono tabular-nums text-[#5D4F76]" dir="ltr">
                                {inq.customerPhone}
                              </p>
                            </div>
                            <span className={`text-xs ${INQUIRY_STATUS_LABELS[inq.status].className}`}>
                              {INQUIRY_STATUS_LABELS[inq.status].label}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </section>
                  )}
                </>
              )}

              {/* ANNOUNCEMENTS TAB */}
              {activeTab === 'announcements' && (
                <section className="bg-white rounded-2xl border border-[#E5DDF3] overflow-hidden">
                  <div className="px-6 py-4 border-b border-[#EFEAF8] flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-base sm:text-lg font-extrabold text-[#231042]">
                        إدارة الإعلانات والعروض
                      </h2>
                      <p className="text-xs text-[#64557E]">
                        أضف عروضاً موسمية أو تنبيهات رسمية تظهر مباشرة للزوار
                      </p>
                    </div>
                    <span className="text-xs font-bold text-[#5E5078] tabular-nums">
                      {announcements.length} إعلان مسجل
                    </span>
                  </div>

                  {announcements.length === 0 ? (
                    <div className="p-10 text-center text-sm text-[#5E5078]">
                      لا توجد إعلانات مسجلة حالياً.
                    </div>
                  ) : (
                    <ul className="divide-y divide-[#F0EBF9]">
                      {announcements.map((item) => (
                        <li
                          key={item.id}
                          className="px-6 py-4 flex items-center justify-between gap-4 hover:bg-[#FAF8FD]"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex items-center gap-2 text-xs text-[#64557E]">
                              <span className="font-bold text-[#4A1A7F]">
                                {item.kind === 'offer' ? 'عرض خاص' : 'تنبيه هام'}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">{item.publishedDate}</span>
                              <span aria-hidden="true">·</span>
                              <span>{item.isActive ? 'منشور' : 'مخفي'}</span>
                            </div>
                            <p className="text-sm sm:text-base font-extrabold text-[#231042] truncate">
                              {item.title}
                            </p>
                            <p className="text-xs text-[#5E5078] line-clamp-1">{item.body}</p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              aria-label={`تعديل إعلان ${item.title}`}
                              onClick={() => {
                                setEditingAnn(item);
                                setAnnModalOpen(true);
                              }}
                              className="w-9 h-9 rounded-lg flex items-center justify-center text-[#4A1A7F] hover:bg-[#EFEAF8] cursor-pointer"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              aria-label={`حذف إعلان ${item.title}`}
                              onClick={() => void handleDeleteAnnouncement(item)}
                              className="w-9 h-9 rounded-lg flex items-center justify-center text-red-600 hover:bg-red-50 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              )}

              {/* INQUIRIES TAB (Paginated & Filterable) */}
              {activeTab === 'inquiries' && (
                <section className="bg-white rounded-2xl border border-[#E5DDF3] overflow-hidden">
                  <div className="px-6 py-4 border-b border-[#EFEAF8] flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <h2 className="text-base sm:text-lg font-extrabold text-[#231042]">
                        الطلبات الواردة ({inquiryTotal})
                      </h2>
                      <p className="text-xs text-[#64557E]">
                        تُعرض الطلبات مع ترقيم صفحات لتقليل استعلامات D1
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <div className="relative">
                        <Search
                          className="w-4 h-4 text-[#73658E] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
                          aria-hidden="true"
                        />
                        <input
                          type="search"
                          value={inquirySearch}
                          onChange={(e) => {
                            setInquirySearch(e.target.value);
                            setInquiryPage(1);
                          }}
                          placeholder="بحث بالاسم أو الجوال..."
                          aria-label="بحث في الطلبات"
                          className="rounded-xl border border-[#D8CEEA] bg-[#FAF8FD] pr-9 pl-3 py-2 text-xs focus:border-[#4A1A7F] focus:bg-white"
                        />
                      </div>

                      <select
                        value={inquiryStatusFilter}
                        onChange={(e) => {
                          setInquiryStatusFilter(e.target.value);
                          setInquiryPage(1);
                        }}
                        aria-label="تصفية حسب الحالة"
                        className="rounded-xl border border-[#D8CEEA] bg-[#FAF8FD] px-3 py-2 text-xs font-bold text-[#231042]"
                      >
                        <option value="all">جميع الحالات</option>
                        <option value="new">جديد</option>
                        <option value="in_progress">قيد التنفيذ</option>
                        <option value="completed">مكتمل</option>
                        <option value="cancelled">ملغي</option>
                      </select>
                    </div>
                  </div>

                  {inquiries.length === 0 ? (
                    <div className="p-10 text-center text-sm text-[#5E5078]">
                      لا توجد طلبات مطابقة لخيارات البحث الحالية.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-right text-sm">
                        <thead className="bg-[#FAF8FD] text-xs font-extrabold text-[#574970] border-b border-[#EFEAF8]">
                          <tr>
                            <th className="px-5 py-3">العميل</th>
                            <th className="px-5 py-3">الخدمة</th>
                            <th className="px-5 py-3">التفاصيل</th>
                            <th className="px-5 py-3">الحالة</th>
                            <th className="px-5 py-3">إجراء</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F0EBF9]">
                          {inquiries.map((inq) => (
                            <tr key={inq.id} className="hover:bg-[#FAF8FD]">
                              <td className="px-5 py-3.5 whitespace-nowrap">
                                <p className="font-bold text-[#231042]">{inq.customerName}</p>
                                <p
                                  className="text-xs font-mono tabular-nums text-[#64557E]"
                                  dir="ltr"
                                >
                                  {inq.customerPhone}
                                </p>
                              </td>
                              <td className="px-5 py-3.5 font-semibold text-[#3D1568]">
                                {inq.serviceTitle}
                              </td>
                              <td className="px-5 py-3.5 text-xs text-[#55476E] max-w-xs">
                                {inq.message || '—'}
                              </td>
                              <td className="px-5 py-3.5">
                                <select
                                  value={inq.status}
                                  aria-label={`تغيير حالة طلب ${inq.customerName}`}
                                  onChange={(e) =>
                                    void handleInquiryStatusChange(
                                      inq,
                                      e.target.value as InquiryStatus
                                    )
                                  }
                                  className="rounded-lg border border-[#D8CEEA] bg-white px-2.5 py-1.5 text-xs font-bold text-[#231042]"
                                >
                                  <option value="new">جديد</option>
                                  <option value="in_progress">قيد التنفيذ</option>
                                  <option value="completed">مكتمل</option>
                                  <option value="cancelled">ملغي</option>
                                </select>
                              </td>
                              <td className="px-5 py-3.5">
                                <button
                                  type="button"
                                  aria-label={`حذف طلب ${inq.customerName}`}
                                  onClick={() => void handleDeleteInquiry(inq)}
                                  className="w-8 h-8 rounded-lg flex items-center justify-center text-red-600 hover:bg-red-50 cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* Pagination Footer */}
                  {inquiryTotalPages > 1 && (
                    <div className="px-6 py-3.5 border-t border-[#EFEAF8] flex items-center justify-between text-xs font-bold text-[#4A1A7F]">
                      <span className="tabular-nums">
                        صفحة {inquiryPage} من {inquiryTotalPages}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={inquiryPage <= 1}
                          onClick={() => setInquiryPage((p) => Math.max(1, p - 1))}
                          className="px-3 py-1.5 rounded-lg border border-[#D8CEEA] disabled:opacity-40 cursor-pointer"
                        >
                          السابق
                        </button>
                        <button
                          type="button"
                          disabled={inquiryPage >= inquiryTotalPages}
                          onClick={() => setInquiryPage((p) => Math.min(inquiryTotalPages, p + 1))}
                          className="px-3 py-1.5 rounded-lg border border-[#D8CEEA] disabled:opacity-40 cursor-pointer"
                        >
                          التالي
                        </button>
                      </div>
                    </div>
                  )}
                </section>
              )}

              {/* SETTINGS TAB */}
              {activeTab === 'settings' && settingsForm && (
                <section className="bg-white rounded-2xl border border-[#E5DDF3] overflow-hidden">
                  <div className="px-6 py-4 border-b border-[#EFEAF8]">
                    <h2 className="text-base sm:text-lg font-extrabold text-[#231042]">
                      إعدادات الموقع وبيانات التواصل
                    </h2>
                    <p className="text-xs text-[#64557E]">
                      تُحفظ التعديلات مباشرة في قاعدة البيانات وتنعكس فوراً في الواجهة العامة
                    </p>
                  </div>

                  <form onSubmit={handleSaveSettings} className="p-6 space-y-5">
                    <div className="grid sm:grid-cols-2 gap-4">
                      <div>
                        <label
                          htmlFor="set-office-name"
                          className="block text-sm font-bold text-[#231042] mb-1.5"
                        >
                          اسم المكتب
                        </label>
                        <input
                          id="set-office-name"
                          type="text"
                          value={settingsForm.office_name}
                          onChange={(e) =>
                            setSettingsForm({ ...settingsForm, office_name: e.target.value })
                          }
                          className="w-full rounded-xl border border-[#D8CEEA] bg-[#FAF8FD] px-4 py-2.5 text-sm"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="set-tagline"
                          className="block text-sm font-bold text-[#231042] mb-1.5"
                        >
                          عبارة الترحيب الرئيسية
                        </label>
                        <input
                          id="set-tagline"
                          type="text"
                          value={settingsForm.hero_tagline}
                          onChange={(e) =>
                            setSettingsForm({ ...settingsForm, hero_tagline: e.target.value })
                          }
                          className="w-full rounded-xl border border-[#D8CEEA] bg-[#FAF8FD] px-4 py-2.5 text-sm"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="set-phone"
                          className="block text-sm font-bold text-[#231042] mb-1.5"
                        >
                          رقم الجوال الظاهر
                        </label>
                        <input
                          id="set-phone"
                          type="text"
                          dir="ltr"
                          value={settingsForm.phone_display}
                          onChange={(e) =>
                            setSettingsForm({ ...settingsForm, phone_display: e.target.value })
                          }
                          className="w-full rounded-xl border border-[#D8CEEA] bg-[#FAF8FD] px-4 py-2.5 text-sm font-mono text-left"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="set-whatsapp"
                          className="block text-sm font-bold text-[#231042] mb-1.5"
                        >
                          رقم واتساب الدولي (بدون +)
                        </label>
                        <input
                          id="set-whatsapp"
                          type="text"
                          dir="ltr"
                          value={settingsForm.whatsapp_number}
                          onChange={(e) =>
                            setSettingsForm({ ...settingsForm, whatsapp_number: e.target.value })
                          }
                          className="w-full rounded-xl border border-[#D8CEEA] bg-[#FAF8FD] px-4 py-2.5 text-sm font-mono text-left"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="set-hours"
                          className="block text-sm font-bold text-[#231042] mb-1.5"
                        >
                          أوقات الدوام
                        </label>
                        <input
                          id="set-hours"
                          type="text"
                          value={settingsForm.working_hours}
                          onChange={(e) =>
                            setSettingsForm({ ...settingsForm, working_hours: e.target.value })
                          }
                          className="w-full rounded-xl border border-[#D8CEEA] bg-[#FAF8FD] px-4 py-2.5 text-sm"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="set-days"
                          className="block text-sm font-bold text-[#231042] mb-1.5"
                        >
                          أيام العمل
                        </label>
                        <input
                          id="set-days"
                          type="text"
                          value={settingsForm.working_days}
                          onChange={(e) =>
                            setSettingsForm({ ...settingsForm, working_days: e.target.value })
                          }
                          className="w-full rounded-xl border border-[#D8CEEA] bg-[#FAF8FD] px-4 py-2.5 text-sm"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="set-addr-1"
                          className="block text-sm font-bold text-[#231042] mb-1.5"
                        >
                          العنوان (السطر الأول)
                        </label>
                        <input
                          id="set-addr-1"
                          type="text"
                          value={settingsForm.address_line_1}
                          onChange={(e) =>
                            setSettingsForm({ ...settingsForm, address_line_1: e.target.value })
                          }
                          className="w-full rounded-xl border border-[#D8CEEA] bg-[#FAF8FD] px-4 py-2.5 text-sm"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="set-maps-url"
                          className="block text-sm font-bold text-[#231042] mb-1.5"
                        >
                          رابط خرائط قوقل (HTTPS)
                        </label>
                        <input
                          id="set-maps-url"
                          type="url"
                          dir="ltr"
                          value={settingsForm.maps_url}
                          onChange={(e) =>
                            setSettingsForm({ ...settingsForm, maps_url: e.target.value })
                          }
                          className="w-full rounded-xl border border-[#D8CEEA] bg-[#FAF8FD] px-4 py-2.5 text-sm font-mono text-left"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="set-about"
                        className="block text-sm font-bold text-[#231042] mb-1.5"
                      >
                        نبذة "من نحن"
                      </label>
                      <textarea
                        id="set-about"
                        rows={3}
                        value={settingsForm.about_summary}
                        onChange={(e) =>
                          setSettingsForm({ ...settingsForm, about_summary: e.target.value })
                        }
                        className="w-full rounded-xl border border-[#D8CEEA] bg-[#FAF8FD] px-4 py-2.5 text-sm resize-none"
                      />
                    </div>

                    <div className="pt-2">
                      <button
                        type="submit"
                        disabled={savingSettings}
                        className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-extrabold text-white bg-[#3D1568] hover:bg-[#501E87] disabled:opacity-60 cursor-pointer"
                      >
                        <Save className="w-4 h-4" />
                        <span>{savingSettings ? 'جاري الحفظ...' : 'حفظ الإعدادات'}</span>
                      </button>
                    </div>
                  </form>
                </section>
              )}
            </>
          )}
        </main>
      </div>

      {/* Add/Edit Service Modal */}
      {serviceModalOpen && (
        <ServiceFormModal
          open={serviceModalOpen}
          editingService={editingService}
          onClose={() => {
            setServiceModalOpen(false);
            setEditingService(null);
          }}
          onSaved={() => {
            setServiceModalOpen(false);
            setEditingService(null);
            showToast('ok', 'تم حفظ بيانات الخدمة بنجاح.');
            void loadCoreData();
            onPublicDataChanged();
          }}
        />
      )}

      {/* Add/Edit Announcement Modal */}
      {annModalOpen && (
        <AnnouncementFormModal
          open={annModalOpen}
          editingItem={editingAnn}
          onClose={() => {
            setAnnModalOpen(false);
            setEditingAnn(null);
          }}
          onSaved={() => {
            setAnnModalOpen(false);
            setEditingAnn(null);
            showToast('ok', 'تم حفظ الإعلان بنجاح.');
            void loadCoreData();
            onPublicDataChanged();
          }}
        />
      )}
    </div>
  );
}
