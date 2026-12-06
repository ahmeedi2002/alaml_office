import { ArrowRight, CheckCircle2, MessageCircle } from 'lucide-react';
import { useState } from 'react';
import type { ServiceItem } from '../shared/types';
import { ServiceGlyph, ServiceVisualFallback } from './BrandArt';

interface ServiceDetailViewProps {
  service: ServiceItem;
  onBack: () => void;
  onRequestService: (service: ServiceItem) => void;
}

export function ServiceDetailView({
  service,
  onBack,
  onRequestService,
}: ServiceDetailViewProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-8">
      {/* Back navigation */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold text-[#3D1568] bg-white border border-[#E5DDF3] hover:bg-[#F3EEFA] transition-colors cursor-pointer"
        >
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
          <span>العودة إلى الخدمات</span>
        </button>
      </div>

      {/* Main Service Card matching Screen 2 */}
      <article className="bg-white rounded-3xl border border-[#E5DDF3] overflow-hidden shadow-sm">
        {/* Royal Purple Service Header */}
        <div className="bg-gradient-to-br from-[#34115C] via-[#4A1A7F] to-[#2A0E4D] text-white px-6 py-10 sm:px-10 sm:py-12 text-center space-y-3">
          <div className="w-20 h-20 rounded-2xl bg-white/12 border border-white/20 mx-auto flex items-center justify-center text-[#F0CB71]">
            <ServiceGlyph iconKey={service.iconKey} className="w-10 h-10" />
          </div>
          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight">{service.title}</h1>
          {service.subtitle && (
            <p className="text-base sm:text-lg text-[#EDE4FA] font-medium max-w-xl mx-auto">
              {service.subtitle}
            </p>
          )}
        </div>

        {/* Service Details Body */}
        <div className="p-6 sm:p-10 space-y-8">
          <p className="text-base sm:text-lg text-[#2C1B4B] leading-relaxed font-medium text-center max-w-2xl mx-auto">
            {service.fullDescription || service.shortDescription}
          </p>

          {service.features.length > 0 && (
            <div className="max-w-lg mx-auto pt-2 border-t border-[#EFEAF8]">
              <h2 className="text-sm font-extrabold text-[#4A1A7F] mb-3 text-center">
                ما تشمله هذه الخدمة
              </h2>
              <ul className="divide-y divide-[#F1ECF9]">
                {service.features.map((feature, idx) => (
                  <li
                    key={`${feature}-${idx}`}
                    className="py-3 flex items-center gap-3 text-base font-bold text-[#231042]"
                  >
                    <CheckCircle2
                      className="w-5 h-5 text-[#4A1A7F] shrink-0"
                      aria-hidden="true"
                    />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Primary CTA */}
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => onRequestService(service)}
              className="w-full sm:w-auto min-w-[280px] inline-flex items-center justify-center gap-3 px-8 py-4 rounded-2xl text-base sm:text-lg font-extrabold text-white bg-[#3D1568] hover:bg-[#501E87] active:scale-[0.98] transition-all duration-150 shadow-sm cursor-pointer"
            >
              <MessageCircle className="w-5 h-5 text-[#F0CB71]" aria-hidden="true" />
              <span>اطلب هذه الخدمة عبر واتساب</span>
            </button>
          </div>

          {/* Service Image (from Cloudflare R2 or bespoke architectural fallback) */}
          <div className="pt-2">
            {service.imageUrl && !imgFailed ? (
              <img
                src={service.imageUrl}
                alt={service.title}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-56 sm:h-72 object-cover rounded-2xl border border-[#E5DDF3]"
              />
            ) : (
              <ServiceVisualFallback iconKey={service.iconKey} title={service.title} />
            )}
          </div>
        </div>
      </article>
    </main>
  );
}
