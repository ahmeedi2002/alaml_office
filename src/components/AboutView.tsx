import { ArrowRight, Clock, Handshake, Headphones, ShieldCheck } from 'lucide-react';
import type { SiteSettings } from '../shared/types';
import { OfficeAboutArtwork } from './BrandArt';

interface AboutViewProps {
  settings: SiteSettings;
  onBack: () => void;
  onRequestService: () => void;
}

const STRENGTHS = [
  {
    title: 'دقة في الإنجاز',
    description: 'مراجعة دقيقة لكل مستند ومعاملة لضمان القبول السريع دون ملاحظات.',
    Icon: ShieldCheck,
  },
  {
    title: 'خدمة سريعة وموثوقة',
    description: 'متابعة مستمرة وإنجاز فوري للخدمات الإلكترونية والحكومية بكل شفافية.',
    Icon: Headphones,
  },
  {
    title: 'أوقات دوام مرنة',
    description: 'نعمل طوال أيام الأسبوع في الفترة المسائية لتناسب جدول أعمالكم.',
    Icon: Clock,
  },
  {
    title: 'معاملة راقية',
    description: 'استقبال احترافي وتواصل مباشر يضع رضا العميل وراحته في المقام الأول.',
    Icon: Handshake,
  },
];

export function AboutView({ settings, onBack, onRequestService }: AboutViewProps) {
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

      {/* Hero Artwork */}
      <OfficeAboutArtwork />

      {/* Mission Statement */}
      <section className="bg-white rounded-3xl border border-[#E5DDF3] p-6 sm:p-10 text-center space-y-4">
        <p className="text-lg sm:text-xl font-bold text-[#231042] leading-relaxed max-w-2xl mx-auto">
          {settings.about_summary}
        </p>
      </section>

      {/* Why Us ("لماذا نحن؟") */}
      <section aria-labelledby="why-us-heading" className="space-y-6">
        <div className="flex items-center justify-center gap-4">
          <span className="h-px flex-1 max-w-[120px] bg-[#D4A23A]" aria-hidden="true" />
          <h2 id="why-us-heading" className="text-2xl sm:text-3xl font-extrabold text-[#3D1568]">
            لماذا نحن؟
          </h2>
          <span className="h-px flex-1 max-w-[120px] bg-[#D4A23A]" aria-hidden="true" />
        </div>

        <div className="grid sm:grid-cols-2 gap-4 sm:gap-5">
          {STRENGTHS.map(({ title, description, Icon }) => (
            <div
              key={title}
              className="bg-white rounded-2xl border border-[#E5DDF3] p-6 flex items-start gap-4"
            >
              <div className="w-12 h-12 rounded-xl bg-[#F3EEFA] text-[#3D1568] shrink-0 flex items-center justify-center">
                <Icon className="w-6 h-6" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <h3 className="text-lg font-extrabold text-[#231042]">{title}</h3>
                <p className="text-sm text-[#5B4D73] leading-relaxed">{description}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Goal Banner */}
      <section className="rounded-2xl bg-[#3D1568] text-white px-6 py-8 text-center space-y-4">
        <p className="text-xl sm:text-2xl font-extrabold">{settings.about_goal}</p>
        <button
          type="button"
          onClick={onRequestService}
          className="inline-flex items-center justify-center px-6 py-3 rounded-xl font-bold text-sm bg-[#D4A23A] text-[#1D0B38] hover:bg-[#E5B958] transition-colors cursor-pointer"
        >
          تواصل معنا لإنجاز معاملتك
        </button>
      </section>
    </main>
  );
}
