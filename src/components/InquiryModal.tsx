import { CheckCircle2, MessageCircle, Send, X } from 'lucide-react';
import { useState } from 'react';
import type { ServiceItem, SiteSettings } from '../shared/types';
import { api, ApiError } from '../lib/api';
import { buildWhatsAppUrl } from '../lib/imageOptimize';

interface InquiryModalProps {
  open: boolean;
  service: ServiceItem | null;
  services: ServiceItem[];
  settings: SiteSettings;
  onClose: () => void;
}

export function InquiryModal({
  open,
  service,
  services,
  settings,
  onClose,
}: InquiryModalProps) {
  const [selectedServiceId, setSelectedServiceId] = useState<string>(service?.id || '');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedInfo, setSubmittedInfo] = useState<{
    id: string;
    serviceTitle: string;
    whatsappUrl: string;
  } | null>(null);

  if (!open) return null;

  const activeService =
    service || services.find((s) => s.id === selectedServiceId) || null;
  const serviceTitle = activeService?.title || 'استفسار عام عن الخدمات';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (customerName.trim().length < 2) {
      setError('يرجى إدخال اسمك الكامل.');
      return;
    }
    const phoneDigits = customerPhone.replace(/[\s\-()+]/g, '');
    if (!/^[0-9]{9,15}$/.test(phoneDigits)) {
      setError('يرجى إدخال رقم جوال صحيح (مثال: 0541813728).');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.createInquiry({
        serviceId: activeService?.id || null,
        serviceTitle,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        message: message.trim(),
        source: 'whatsapp',
      });

      const waText = [
        `السلام عليكم، أرغب في طلب خدمة: ${res.serviceTitle}`,
        `الاسم: ${customerName.trim()}`,
        `رقم الجوال: ${customerPhone.trim()}`,
        message.trim() ? `التفاصيل: ${message.trim()}` : '',
        `رقم الطلب المرجعي: ${res.id.slice(0, 8)}`,
      ]
        .filter(Boolean)
        .join('\n');

      setSubmittedInfo({
        id: res.id,
        serviceTitle: res.serviceTitle,
        whatsappUrl: buildWhatsAppUrl(settings.whatsapp_number, waText),
      });
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'تعذر إرسال الطلب حالياً. يرجى المحاولة مرة أخرى.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1D0B38]/60 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="inquiry-modal-title"
    >
      <div className="w-full max-w-lg bg-white rounded-2xl border border-[#E5DDF3] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 bg-[#3D1568] text-white">
          <div>
            <h2 id="inquiry-modal-title" className="text-lg font-extrabold">
              طلب خدمة عبر مكتب الأمل
            </h2>
            <p className="text-xs text-white/80 mt-0.5">{serviceTitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق نافذة طلب الخدمة"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6">
          {submittedInfo ? (
            <div className="text-center space-y-5 py-2">
              <div className="w-16 h-16 rounded-full bg-emerald-50 text-emerald-600 mx-auto flex items-center justify-center">
                <CheckCircle2 className="w-9 h-9" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-xl font-extrabold text-[#1D1135]">
                  تم تسجيل طلبكم بنجاح
                </h3>
                <p className="text-sm text-[#574970]">
                  تم حفظ طلب خدمة <strong>{submittedInfo.serviceTitle}</strong> برقم مرجعي{' '}
                  <span className="font-mono tabular-nums text-[#3D1568] font-semibold">
                    #{submittedInfo.id.slice(0, 8)}
                  </span>
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <a
                  href={submittedInfo.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-bold text-white bg-[#1D8F4E] hover:bg-[#177840] transition-colors"
                >
                  <MessageCircle className="w-5 h-5" />
                  <span>المتابعة مباشرة عبر واتساب</span>
                </a>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-3 rounded-xl font-bold text-[#3D1568] bg-[#EFEAF8] hover:bg-[#E4DCF3] transition-colors cursor-pointer"
                >
                  إغلاق
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {!service && services.length > 0 && (
                <div>
                  <label
                    htmlFor="inquiry-service"
                    className="block text-sm font-bold text-[#2B174D] mb-1.5"
                  >
                    الخدمة المطلوبة
                  </label>
                  <select
                    id="inquiry-service"
                    value={selectedServiceId}
                    onChange={(e) => setSelectedServiceId(e.target.value)}
                    className="w-full rounded-xl border border-[#D8CEEA] bg-[#FAF8FD] px-4 py-2.5 text-sm text-[#1D1135] focus:border-[#4A1A7F] focus:bg-white transition-colors"
                  >
                    <option value="">استفسار عام عن الخدمات</option>
                    {services.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.title}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label
                  htmlFor="inquiry-name"
                  className="block text-sm font-bold text-[#2B174D] mb-1.5"
                >
                  الاسم الكامل *
                </label>
                <input
                  id="inquiry-name"
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="مثال: عبدالله محمد القحطاني"
                  className="w-full rounded-xl border border-[#D8CEEA] bg-[#FAF8FD] px-4 py-2.5 text-sm text-[#1D1135] focus:border-[#4A1A7F] focus:bg-white transition-colors"
                />
              </div>

              <div>
                <label
                  htmlFor="inquiry-phone"
                  className="block text-sm font-bold text-[#2B174D] mb-1.5"
                >
                  رقم الجوال / الواتساب *
                </label>
                <input
                  id="inquiry-phone"
                  type="tel"
                  dir="ltr"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="05XXXXXXXX"
                  className="w-full rounded-xl border border-[#D8CEEA] bg-[#FAF8FD] px-4 py-2.5 text-sm text-right font-mono tabular-nums text-[#1D1135] focus:border-[#4A1A7F] focus:bg-white transition-colors"
                />
              </div>

              <div>
                <label
                  htmlFor="inquiry-message"
                  className="block text-sm font-bold text-[#2B174D] mb-1.5"
                >
                  تفاصيل الطلب (اختياري)
                </label>
                <textarea
                  id="inquiry-message"
                  rows={3}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="اذكر تفاصيل المعاملة المطلوبة وسنرد عليك فوراً..."
                  className="w-full rounded-xl border border-[#D8CEEA] bg-[#FAF8FD] px-4 py-2.5 text-sm text-[#1D1135] focus:border-[#4A1A7F] focus:bg-white transition-colors resize-none"
                />
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm font-semibold text-red-700"
                >
                  {error}
                </div>
              )}

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-bold text-white bg-[#3D1568] hover:bg-[#4F1D85] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  <span>{submitting ? 'جاري إرسال الطلب...' : 'إرسال الطلب والمتابعة'}</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-3 rounded-xl font-bold text-[#4A1A7F] bg-[#EFEAF8] hover:bg-[#E4DCF3] transition-colors cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
