import {
  ArrowRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Info,
  Megaphone,
} from 'lucide-react';
import { useState } from 'react';
import type { AnnouncementItem } from '../shared/types';

interface AnnouncementsViewProps {
  announcements: AnnouncementItem[];
  onBack: () => void;
  onRequestOffer: () => void;
}

export function AnnouncementsView({
  announcements,
  onBack,
  onRequestOffer,
}: AnnouncementsViewProps) {
  const offers = announcements.filter((item) => item.kind === 'offer');
  const notices = announcements.filter((item) => item.kind === 'notice');
  const [activeSlide, setActiveSlide] = useState(0);

  const safeIndex = offers.length > 0 ? activeSlide % offers.length : 0;
  const currentOffer = offers[safeIndex] || null;

  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold text-[#3D1568] bg-white border border-[#E5DDF3] hover:bg-[#F3EEFA] transition-colors cursor-pointer"
        >
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
          <span>العودة للرئيسية</span>
        </button>
      </div>

      {/* Section Heading */}
      <div className="text-center space-y-2">
        <div className="inline-flex px-8 py-2.5 rounded-2xl bg-[#3D1568] text-white">
          <h1 className="text-xl sm:text-2xl font-extrabold">الإعلانات والعروض</h1>
        </div>
        <p className="text-sm text-[#5D4F76]">
          تابع أحدث العروض الموسمية والتنبيهات المهمة من مكتب الأمل للخدمات العامة
        </p>
      </div>

      {/* Offers Carousel (matching Screen 4) */}
      {currentOffer ? (
        <section aria-label="العروض الخاصة" className="space-y-4">
          <div className="relative rounded-3xl overflow-hidden bg-gradient-to-l from-[#2B0F4F] via-[#4A1A7F] to-[#34125E] text-white border border-[#5B2A94] shadow-md">
            <div className="grid md:grid-cols-12 items-stretch min-h-[240px]">
              <div className="md:col-span-7 p-7 sm:p-9 flex flex-col justify-between gap-5">
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#F0CB71]">
                    <Megaphone className="w-4 h-4" aria-hidden="true" />
                    <span>{currentOffer.badgeText || 'عرض خاص'}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{currentOffer.publishedDate}</span>
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-extrabold leading-snug">
                    {currentOffer.title}
                  </h2>
                  <p className="text-sm sm:text-base text-white/85 leading-relaxed">
                    {currentOffer.body}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={onRequestOffer}
                    className="px-5 py-2.5 rounded-xl text-sm font-extrabold bg-[#D4A23A] text-[#1D0B38] hover:bg-[#E5B958] transition-colors cursor-pointer"
                  >
                    الاستفادة من العرض
                  </button>
                </div>
              </div>

              <div className="md:col-span-5 relative bg-[#220B3D] min-h-[180px] flex items-center justify-center">
                {currentOffer.imageUrl ? (
                  <img
                    src={currentOffer.imageUrl}
                    alt={currentOffer.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="p-8 text-center space-y-3">
                    <div className="w-20 h-20 rounded-2xl bg-[#D4A23A]/20 border border-[#D4A23A]/40 text-[#F0CB71] mx-auto flex items-center justify-center">
                      <Megaphone className="w-10 h-10" aria-hidden="true" />
                    </div>
                    <p className="text-xs font-bold text-[#F0CB71]">
                      {currentOffer.badgeText || 'لفترة محدودة'}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {offers.length > 1 && (
            <div className="flex items-center justify-center gap-4">
              <button
                type="button"
                aria-label="العرض السابق"
                onClick={() =>
                  setActiveSlide((prev) => (prev - 1 + offers.length) % offers.length)
                }
                className="w-9 h-9 rounded-full bg-white border border-[#E5DDF3] flex items-center justify-center text-[#3D1568] hover:bg-[#F3EEFA] cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <div className="flex items-center gap-2" role="tablist" aria-label="شرائح العروض">
                {offers.map((offer, index) => (
                  <button
                    key={offer.id}
                    type="button"
                    role="tab"
                    aria-selected={index === safeIndex}
                    aria-label={`عرض ${index + 1}: ${offer.title}`}
                    onClick={() => setActiveSlide(index)}
                    className={`h-2.5 rounded-full transition-all cursor-pointer ${
                      index === safeIndex
                        ? 'w-7 bg-[#3D1568]'
                        : 'w-2.5 bg-[#CFC3E4] hover:bg-[#9D85C5]'
                    }`}
                  />
                ))}
              </div>
              <button
                type="button"
                aria-label="العرض التالي"
                onClick={() => setActiveSlide((prev) => (prev + 1) % offers.length)}
                className="w-9 h-9 rounded-full bg-white border border-[#E5DDF3] flex items-center justify-center text-[#3D1568] hover:bg-[#F3EEFA] cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            </div>
          )}
        </section>
      ) : null}

      {/* Important Notices List */}
      <section aria-labelledby="notices-heading" className="space-y-4">
        <h2 id="notices-heading" className="text-xl font-extrabold text-[#231042]">
          تنبيهات وإعلانات مهمة
        </h2>

        {notices.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#E5DDF3] p-8 text-center text-sm text-[#5F5079]">
            لا توجد تنبيهات نشطة في الوقت الحالي.
          </div>
        ) : (
          <div className="space-y-3.5">
            {notices.map((notice) => (
              <article
                key={notice.id}
                className="bg-white rounded-2xl border border-[#E5DDF3] p-5 sm:p-6 flex items-start gap-4"
              >
                <div className="w-11 h-11 rounded-xl bg-[#EFEAF8] text-[#3D1568] shrink-0 flex items-center justify-center">
                  <Info className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-lg font-extrabold text-[#231042]">{notice.title}</h3>
                    <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#66587F] font-mono tabular-nums">
                      <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{notice.publishedDate}</span>
                    </div>
                  </div>
                  <p className="text-sm sm:text-base text-[#4A3B66] leading-relaxed">
                    {notice.body}
                  </p>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
