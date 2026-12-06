import { Menu, MessageCircle, X } from 'lucide-react';
import { useState } from 'react';
import { AlAmalLogo } from './BrandArt';

export type PublicRoute = 'home' | 'service' | 'about' | 'announcements' | 'admin';

interface PublicHeaderProps {
  activeRoute: PublicRoute;
  onNavigate: (path: string) => void;
  onQuickInquiry: () => void;
}

const NAV_LINKS = [
  { label: 'الرئيسية', path: '/', key: 'home' as const },
  { label: 'الإعلانات والعروض', path: '/announcements', key: 'announcements' as const },
  { label: 'من نحن', path: '/about', key: 'about' as const },
  { label: 'لوحة التحكم', path: '/admin', key: 'admin' as const },
];

export function PublicHeader({ activeRoute, onNavigate, onQuickInquiry }: PublicHeaderProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  const handleLinkClick = (path: string) => {
    setDrawerOpen(false);
    onNavigate(path);
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#E8E1F4]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Brand wordmark */}
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            handleLinkClick('/');
          }}
          className="focus-visible:outline-2 focus-visible:outline-offset-4 rounded-lg shrink-0"
          aria-label="مكتب الأمل للخدمات العامة — الصفحة الرئيسية"
        >
          <AlAmalLogo compact />
        </a>

        {/* Zone 2: Concise single-line navigation links */}
        <nav
          aria-label="التنقل الرئيسي"
          className="hidden md:flex items-center gap-7 text-sm font-semibold text-[#4B3B69]"
        >
          {NAV_LINKS.map((item) => {
            const isActive =
              activeRoute === item.key || (activeRoute === 'service' && item.key === 'home');
            return (
              <a
                key={item.path}
                href={item.path}
                onClick={(e) => {
                  e.preventDefault();
                  handleLinkClick(item.path);
                }}
                className={`py-1 whitespace-nowrap shrink-0 transition-colors duration-150 border-b-2 ${
                  isActive
                    ? 'text-[#3D1568] border-[#D4A23A]'
                    : 'border-transparent hover:text-[#3D1568] hover:border-[#D4A23A]/50'
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        {/* Zone 3: Single primary CTA + mobile drawer toggle */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onQuickInquiry}
            className="hidden sm:inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold bg-[#3D1568] text-white hover:bg-[#4F1D85] active:scale-[0.98] transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <MessageCircle className="w-4 h-4 text-[#F0CB71]" aria-hidden="true" />
            <span>اطلب خدمة</span>
          </button>

          <button
            type="button"
            onClick={() => setDrawerOpen((prev) => !prev)}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-xl text-[#3D1568] hover:bg-[#F3EEFA] transition-colors cursor-pointer"
            aria-label={drawerOpen ? 'إغلاق القائمة' : 'فتح القائمة'}
            aria-expanded={drawerOpen}
          >
            {drawerOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {drawerOpen && (
        <div className="md:hidden border-t border-[#E8E1F4] bg-white px-4 py-4 space-y-2 shadow-lg">
          <nav aria-label="قائمة الجوال" className="flex flex-col gap-1">
            {NAV_LINKS.map((item) => {
              const isActive = activeRoute === item.key;
              return (
                <a
                  key={item.path}
                  href={item.path}
                  onClick={(e) => {
                    e.preventDefault();
                    handleLinkClick(item.path);
                  }}
                  className={`px-4 py-3 rounded-xl text-base font-bold transition-colors ${
                    isActive
                      ? 'bg-[#3D1568] text-white'
                      : 'text-[#2C184A] hover:bg-[#F4EFFB]'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>
          <div className="pt-2 border-t border-[#EFEAF7]">
            <button
              type="button"
              onClick={() => {
                setDrawerOpen(false);
                onQuickInquiry();
              }}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-base font-bold bg-[#D4A23A] text-[#1D0B38] hover:bg-[#C29028] transition-colors cursor-pointer"
            >
              <MessageCircle className="w-5 h-5" aria-hidden="true" />
              <span>اطلب خدمة الآن</span>
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
