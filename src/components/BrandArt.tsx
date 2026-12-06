import type { ServiceIconKey } from '../shared/types';
import {
  Briefcase,
  Building2,
  CarFront,
  FileCheck2,
  HardHat,
  HeartPulse,
  Landmark,
  ShieldCheck,
} from 'lucide-react';

export function AlAmalLogo({
  compact = false,
  light = false,
}: {
  compact?: boolean;
  light?: boolean;
}) {
  return (
    <span className="inline-flex items-center gap-2.5 shrink-0 select-none">
      <svg
        width={compact ? 34 : 42}
        height={compact ? 34 : 42}
        viewBox="0 0 48 48"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <path
          d="M24 6L8.5 39.5H16.2L24 21.8L31.8 39.5H39.5L24 6Z"
          fill={light ? '#FFFFFF' : '#3D1568'}
        />
        <path
          d="M12.5 34.8C17.5 28.4 25.8 25.4 36.2 26.2C31.8 30.2 24.4 32.8 14.8 38.8L12.5 34.8Z"
          fill="#D4A23A"
        />
        <path
          d="M24 6L28.5 16.2L24 19.6L19.5 16.2L24 6Z"
          fill="#6126A1"
          fillOpacity={light ? '0.45' : '0.85'}
        />
      </svg>
      <span className="flex flex-col leading-tight text-right">
        <span
          className={`font-extrabold tracking-tight whitespace-nowrap ${
            compact ? 'text-base' : 'text-lg'
          } ${light ? 'text-white' : 'text-[#3D1568]'}`}
        >
          مكتب الأمل
        </span>
        {!compact && (
          <span className="text-[11px] font-bold text-[#C29028] whitespace-nowrap">
            للخدمات العامة
          </span>
        )}
      </span>
    </span>
  );
}

export function ServiceGlyph({
  iconKey,
  className = 'w-8 h-8',
}: {
  iconKey: ServiceIconKey;
  className?: string;
}) {
  switch (iconKey) {
    case 'passport':
      return <FileCheck2 className={className} aria-hidden="true" />;
    case 'medical':
      return <HeartPulse className={className} aria-hidden="true" />;
    case 'vehicle':
      return <CarFront className={className} aria-hidden="true" />;
    case 'labor':
      return <HardHat className={className} aria-hidden="true" />;
    case 'municipality':
      return <Landmark className={className} aria-hidden="true" />;
    case 'government':
      return <Building2 className={className} aria-hidden="true" />;
    case 'shield':
      return <ShieldCheck className={className} aria-hidden="true" />;
    default:
      return <Briefcase className={className} aria-hidden="true" />;
  }
}

export function RiyadhSkylineBackdrop() {
  return (
    <svg
      viewBox="0 0 1440 420"
      preserveAspectRatio="xMidYMax slice"
      className="w-full h-full object-cover"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="riyadhSky" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#2A0E4D" />
          <stop offset="45%" stopColor="#461B7C" />
          <stop offset="100%" stopColor="#240D40" />
        </linearGradient>
        <linearGradient id="goldRibbon" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#D4A23A" stopOpacity="0.9" />
          <stop offset="50%" stopColor="#F0CB71" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#C28D24" stopOpacity="0.85" />
        </linearGradient>
        <linearGradient id="towerGlow" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#E6C26D" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#2A0E4D" stopOpacity="0.95" />
        </linearGradient>
      </defs>
      <rect width="1440" height="420" fill="url(#riyadhSky)" />
      {/* Soft warm Riyadh twilight horizon glow */}
      <ellipse cx="720" cy="360" rx="680" ry="170" fill="#D4A23A" fillOpacity="0.16" />
      <ellipse cx="260" cy="110" rx="340" ry="150" fill="#7D3CC4" fillOpacity="0.22" />

      {/* Architectural Riyadh Skyline Silhouette (Kingdom Centre, Al Faisaliah, Olaya towers) */}
      <g fill="#1B0A33" fillOpacity="0.82">
        {/* Left commercial towers */}
        <rect x="35" y="255" width="46" height="165" rx="2" />
        <rect x="92" y="220" width="54" height="200" rx="2" />
        <rect x="160" y="270" width="42" height="150" rx="2" />
        {/* Al Faisaliah Tower silhouette */}
        <polygon points="245,420 278,128 311,420" />
        <circle cx="278" cy="186" r="14" fill="#D4A23A" fillOpacity="0.85" />
        {/* Mid-left towers */}
        <rect x="342" y="245" width="60" height="175" rx="2" />
        <rect x="415" y="210" width="48" height="210" rx="2" />
        <rect x="478" y="268" width="64" height="152" rx="2" />
        {/* Right-side KAFD & Kingdom Centre silhouette */}
        <rect x="905" y="250" width="58" height="170" rx="2" />
        <rect x="976" y="215" width="52" height="205" rx="2" />
        {/* Kingdom Centre signature parabolic arch */}
        <path d="M1062 420 L1076 92 L1116 92 C1116 146 1152 146 1152 92 L1192 92 L1206 420 Z" />
        <rect x="1095" y="96" width="78" height="7" fill="#E6C26D" fillOpacity="0.7" />
        <rect x="1225" y="232" width="56" height="188" rx="2" />
        <rect x="1296" y="260" width="68" height="160" rx="2" />
        <rect x="1376" y="220" width="48" height="200" rx="2" />
      </g>

      {/* Subtle architectural window grid lines */}
      <g stroke="#E6C26D" strokeOpacity="0.22" strokeWidth="1">
        <line x1="112" y1="235" x2="112" y2="395" />
        <line x1="128" y1="235" x2="128" y2="395" />
        <line x1="432" y1="224" x2="432" y2="395" />
        <line x1="446" y1="224" x2="446" y2="395" />
        <line x1="994" y1="230" x2="994" y2="395" />
        <line x1="1010" y1="230" x2="1010" y2="395" />
        <line x1="1245" y1="248" x2="1245" y2="395" />
        <line x1="1262" y1="248" x2="1262" y2="395" />
      </g>

      {/* Flowing gold architectural wave along bottom */}
      <path
        d="M0 398 C340 364 620 422 980 388 C1180 370 1320 382 1440 365 L1440 420 L0 420 Z"
        fill="url(#goldRibbon)"
        fillOpacity="0.88"
      />
      <path
        d="M0 406 C360 374 650 426 1010 396 C1210 378 1340 390 1440 378 L1440 420 L0 420 Z"
        fill="#F6F4FA"
      />
    </svg>
  );
}

export function RiyadhMapPreview() {
  return (
    <svg
      viewBox="0 0 260 150"
      className="w-full h-full object-cover rounded-xl border border-[#E5DDF2]"
      aria-hidden="true"
    >
      <rect width="260" height="150" fill="#F4F1F8" />
      {/* Stylized city blocks */}
      <rect x="14" y="16" width="52" height="32" rx="4" fill="#E7E0F1" />
      <rect x="82" y="14" width="68" height="36" rx="4" fill="#EAE4F4" />
      <rect x="166" y="18" width="76" height="32" rx="4" fill="#E3DBEE" />
      <rect x="18" y="66" width="48" height="36" rx="4" fill="#EAE4F4" />
      <rect x="86" y="68" width="60" height="34" rx="4" fill="#DFD5EC" />
      <rect x="164" y="66" width="78" height="38" rx="4" fill="#EAE4F4" />
      <rect x="20" y="114" width="84" height="24" rx="4" fill="#E7E0F1" />
      <rect x="124" y="114" width="118" height="24" rx="4" fill="#E4DCEF" />

      {/* Main Riyadh arteries */}
      <path d="M0 58 H260" stroke="#FFFFFF" strokeWidth="9" />
      <path d="M0 58 H260" stroke="#D4A23A" strokeWidth="1.5" strokeDasharray="6 4" />
      <path d="M74 0 V150" stroke="#FFFFFF" strokeWidth="8" />
      <path d="M156 0 V150" stroke="#FFFFFF" strokeWidth="8" />
      <path d="M0 108 H260" stroke="#FFFFFF" strokeWidth="7" />

      {/* Office Pin */}
      <circle cx="156" cy="58" r="18" fill="#4A1A7F" fillOpacity="0.16" />
      <path
        d="M156 34C148.2 34 142 40.2 142 48C142 58.2 156 72 156 72C156 72 170 58.2 170 48C170 40.2 163.8 34 156 34Z"
        fill="#4A1A7F"
      />
      <circle cx="156" cy="48" r="5" fill="#F0CB71" />
    </svg>
  );
}

export function ServiceVisualFallback({
  iconKey,
  title,
}: {
  iconKey: ServiceIconKey;
  title: string;
}) {
  return (
    <div className="relative w-full h-56 sm:h-64 rounded-2xl overflow-hidden bg-gradient-to-br from-[#2B104E] via-[#4A1A7F] to-[#1D0B38] flex items-center justify-center">
      <svg
        viewBox="0 0 800 300"
        className="absolute inset-0 w-full h-full opacity-35"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="svcGold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#E6C26D" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#6126A1" stopOpacity="0.1" />
          </linearGradient>
        </defs>
        <circle cx="670" cy="60" r="150" fill="url(#svcGold)" />
        <circle cx="130" cy="260" r="140" fill="#8443CC" fillOpacity="0.35" />
        <path
          d="M0 245 Q220 190 440 235 T800 215 L800 300 L0 300 Z"
          fill="#1A0930"
          fillOpacity="0.65"
        />
        <line x1="60" y1="255" x2="740" y2="255" stroke="#E5B958" strokeOpacity="0.45" strokeDasharray="12 10" strokeWidth="2" />
      </svg>
      <div className="relative z-10 flex flex-col items-center gap-3 px-6 text-center text-white">
        <div className="w-16 h-16 rounded-2xl bg-white/12 border border-white/20 flex items-center justify-center text-[#F0CB71]">
          <ServiceGlyph iconKey={iconKey} className="w-9 h-9" />
        </div>
        <p className="text-lg font-bold tracking-tight">{title}</p>
        <p className="text-xs text-white/80">مكتب الأمل للخدمات العامة — إنجاز موثوق وسريع بالرياض</p>
      </div>
    </div>
  );
}

export function OfficeAboutArtwork() {
  return (
    <div className="relative w-full h-64 sm:h-72 rounded-2xl overflow-hidden bg-gradient-to-br from-[#230E42] via-[#3D1568] to-[#1A0931]">
      <svg
        viewBox="0 0 900 340"
        className="w-full h-full object-cover"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="deskLight" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#F0CB71" stopOpacity="0.3" />
            <stop offset="100%" stopColor="#3D1568" stopOpacity="0.05" />
          </linearGradient>
        </defs>
        <rect width="900" height="340" fill="#230E42" />
        {/* Large Riyadh executive window framing skyline */}
        <rect x="46" y="28" width="808" height="196" rx="12" fill="#321459" stroke="#D4A23A" strokeOpacity="0.3" />
        <line x1="250" y1="28" x2="250" y2="224" stroke="#1E0C38" strokeWidth="4" />
        <line x1="450" y1="28" x2="450" y2="224" stroke="#1E0C38" strokeWidth="4" />
        <line x1="650" y1="28" x2="650" y2="224" stroke="#1E0C38" strokeWidth="4" />
        {/* Window Riyadh silhouette */}
        <g fill="#1B0A33" fillOpacity="0.65">
          <rect x="85" y="135" width="38" height="89" />
          <polygon points="150,224 174,80 198,224" />
          <circle cx="174" cy="116" r="7" fill="#E5B958" />
          <path d="M680 224 L692 66 L718 66 C718 100 742 100 742 66 L768 66 L780 224 Z" />
          <rect x="520" y="122" width="52" height="102" />
          <rect x="330" y="140" width="60" height="84" />
        </g>
        {/* Warm light cone */}
        <polygon points="100,28 520,28 740,340 40,340" fill="url(#deskLight)" />
        {/* Modern executive desk surface */}
        <path d="M0 246 L900 232 L900 340 L0 340 Z" fill="#18082D" />
        <path d="M0 246 L900 232 L900 240 L0 254 Z" fill="#D4A23A" fillOpacity="0.55" />
        {/* Minimalist laptop & document folder */}
        <rect x="352" y="186" width="150" height="88" rx="8" fill="#EDE7F7" fillOpacity="0.92" />
        <rect x="360" y="194" width="134" height="72" rx="4" fill="#2A114B" />
        <polygon points="325,276 528,276 544,292 310,292" fill="#D5CBE8" />
      </svg>
      <div className="absolute inset-0 bg-gradient-to-t from-[#1A0830]/90 via-[#251044]/35 to-transparent flex items-end p-6 sm:p-8">
        <div>
          <p className="text-xs font-semibold text-[#F0CB71] mb-1">الرياض — خبرة وموثوقية</p>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-white">من نحن</h1>
        </div>
      </div>
    </div>
  );
}
