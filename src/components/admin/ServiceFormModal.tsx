import { ImagePlus, Plus, Save, Trash2, X } from 'lucide-react';
import { useRef, useState } from 'react';
import type { ServiceIconKey, ServiceItem } from '../../shared/types';
import { api, ApiError } from '../../lib/api';
import { formatFileSizeKb, optimizeImageBeforeUpload } from '../../lib/imageOptimize';

interface ServiceFormModalProps {
  open: boolean;
  editingService: ServiceItem | null;
  onClose: () => void;
  onSaved: () => void;
}

const ICON_OPTIONS: Array<{ value: ServiceIconKey; label: string }> = [
  { value: 'passport', label: 'الجوازات والوثائق' },
  { value: 'medical', label: 'التأمين الطبي' },
  { value: 'vehicle', label: 'تأمين المركبات' },
  { value: 'labor', label: 'مكتب العمل' },
  { value: 'municipality', label: 'البلديات والتراخيص' },
  { value: 'government', label: 'الدوائر الحكومية' },
  { value: 'shield', label: 'الحماية والتأمين' },
  { value: 'briefcase', label: 'خدمات عامة' },
];

export function ServiceFormModal({
  open,
  editingService,
  onClose,
  onSaved,
}: ServiceFormModalProps) {
  const [title, setTitle] = useState(editingService?.title || '');
  const [subtitle, setSubtitle] = useState(editingService?.subtitle || '');
  const [shortDescription, setShortDescription] = useState(
    editingService?.shortDescription || ''
  );
  const [fullDescription, setFullDescription] = useState(
    editingService?.fullDescription || ''
  );
  const [iconKey, setIconKey] = useState<ServiceIconKey>(
    editingService?.iconKey || 'briefcase'
  );
  const [features, setFeatures] = useState<string[]>(
    editingService?.features?.length ? editingService.features : ['']
  );
  const [imageMediaId, setImageMediaId] = useState<string | null>(
    editingService?.imageMediaId || null
  );
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(
    editingService?.imageUrl || null
  );
  const [uploadMeta, setUploadMeta] = useState<string | null>(null);
  const [isActive, setIsActive] = useState<boolean>(
    editingService ? editingService.isActive : true
  );
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const handleFileSelected = async (file: File | null) => {
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      const optimized = await optimizeImageBeforeUpload(file);
      const res = await api.uploadMedia(optimized.file, {
        visibility: 'public',
        replaceMediaId: imageMediaId,
      });
      setImageMediaId(res.media.id);
      setImagePreviewUrl(res.media.url);
      setUploadMeta(
        `${res.media.originalFilename} · ${formatFileSizeKb(optimized.optimizedBytes)}`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر رفع الصورة.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (title.trim().length < 2) {
      setError('يرجى إدخال اسم الخدمة.');
      return;
    }
    if (shortDescription.trim().length < 5) {
      setError('يرجى إدخال وصف مختصر للخدمة (5 أحرف على الأقل).');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        subtitle: subtitle.trim(),
        shortDescription: shortDescription.trim(),
        fullDescription: fullDescription.trim() || shortDescription.trim(),
        iconKey,
        features: features.map((f) => f.trim()).filter(Boolean),
        imageMediaId,
        isActive,
      };

      if (editingService) {
        await api.updateService(editingService.id, payload);
      } else {
        await api.createService(payload);
      }
      onSaved();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر حفظ الخدمة.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1D0B38]/65 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="service-modal-title"
    >
      <div className="w-full max-w-xl max-h-[88vh] bg-white rounded-3xl border border-[#E5DDF3] shadow-2xl overflow-hidden flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#EFEAF8] shrink-0">
          <h2 id="service-modal-title" className="text-lg font-extrabold text-[#231042]">
            {editingService ? 'تعديل الخدمة' : 'إضافة خدمة جديدة'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق نافذة الخدمة"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-[#5A4B75] hover:bg-[#F3EEFA] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 min-h-0 flex flex-col" noValidate>
          <div className="p-6 space-y-5 flex-1 overflow-y-auto">
          {/* R2 Image Dropzone matching Screen 6 */}
          <div className="space-y-2">
            <label className="block text-sm font-bold text-[#231042]">
              صورة الخدمة (تُحفظ في Cloudflare R2)
            </label>
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const dropped = e.dataTransfer.files?.[0] || null;
                void handleFileSelected(dropped);
              }}
              className="rounded-2xl border-2 border-dashed border-[#D3C6EA] bg-[#FAF8FD] p-5 text-center space-y-3"
            >
              {imagePreviewUrl ? (
                <div className="space-y-3">
                  <img
                    src={imagePreviewUrl}
                    alt="معاينة صورة الخدمة"
                    referrerPolicy="no-referrer"
                    className="w-full h-40 object-cover rounded-xl border border-[#E5DDF3]"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5B4D73]">
                    <span>{uploadMeta || 'صورة مرفوعة في R2'}</span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={uploading}
                        className="px-3 py-1.5 rounded-lg font-bold text-[#3D1568] bg-[#EFEAF8] hover:bg-[#E4DCF3] cursor-pointer"
                      >
                        استبدال الصورة
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setImageMediaId(null);
                          setImagePreviewUrl(null);
                          setUploadMeta(null);
                        }}
                        className="px-3 py-1.5 rounded-lg font-bold text-red-700 bg-red-50 hover:bg-red-100 cursor-pointer"
                      >
                        إزالة
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading}
                  className="w-full py-3 flex flex-col items-center gap-2 text-[#4A1A7F] hover:text-[#2E1052] cursor-pointer"
                >
                  <ImagePlus className="w-9 h-9 text-[#3D1568]" aria-hidden="true" />
                  <span className="text-sm font-extrabold">
                    {uploading ? 'جاري ضغط ورفع الصورة إلى R2...' : 'رفع صورة الخدمة أو اسحبها هنا'}
                  </span>
                  <span className="text-xs text-[#6B5D84]">
                    JPG أو PNG أو WebP · بحد أقصى 2 ميجابايت
                  </span>
                </button>
              )}

              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                aria-label="اختيار صورة للخدمة"
                onChange={(e) => void handleFileSelected(e.target.files?.[0] || null)}
              />
            </div>
          </div>

          {/* Title & Icon */}
          <div className="grid sm:grid-cols-12 gap-4">
            <div className="sm:col-span-7">
              <label
                htmlFor="service-title-input"
                className="block text-sm font-bold text-[#231042] mb-1.5"
              >
                اسم الخدمة *
              </label>
              <input
                id="service-title-input"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="مثال: الجوازات"
                className="w-full rounded-xl border border-[#D8CEEA] bg-[#FAF8FD] px-4 py-2.5 text-sm focus:border-[#4A1A7F] focus:bg-white"
              />
            </div>
            <div className="sm:col-span-5">
              <label
                htmlFor="service-icon-select"
                className="block text-sm font-bold text-[#231042] mb-1.5"
              >
                الأيقونة
              </label>
              <select
                id="service-icon-select"
                value={iconKey}
                onChange={(e) => setIconKey(e.target.value as ServiceIconKey)}
                className="w-full rounded-xl border border-[#D8CEEA] bg-[#FAF8FD] px-3 py-2.5 text-sm focus:border-[#4A1A7F] focus:bg-white"
              >
                {ICON_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="service-subtitle-input"
              className="block text-sm font-bold text-[#231042] mb-1.5"
            >
              عنوان فرعي جذاب
            </label>
            <input
              id="service-subtitle-input"
              type="text"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder="مثال: حماية وأمان لك ولعائلتك"
              className="w-full rounded-xl border border-[#D8CEEA] bg-[#FAF8FD] px-4 py-2.5 text-sm focus:border-[#4A1A7F] focus:bg-white"
            />
          </div>

          <div>
            <label
              htmlFor="service-short-desc"
              className="block text-sm font-bold text-[#231042] mb-1.5"
            >
              وصف مختصر *
            </label>
            <textarea
              id="service-short-desc"
              rows={2}
              required
              value={shortDescription}
              onChange={(e) => setShortDescription(e.target.value)}
              placeholder="اكتب وصفاً مختصراً عن الخدمة"
              className="w-full rounded-xl border border-[#D8CEEA] bg-[#FAF8FD] px-4 py-2.5 text-sm focus:border-[#4A1A7F] focus:bg-white resize-none"
            />
          </div>

          <div>
            <label
              htmlFor="service-full-desc"
              className="block text-sm font-bold text-[#231042] mb-1.5"
            >
              وصف تفصيلي (يظهر في صفحة تفاصيل الخدمة)
            </label>
            <textarea
              id="service-full-desc"
              rows={3}
              value={fullDescription}
              onChange={(e) => setFullDescription(e.target.value)}
              placeholder="تفاصيل إضافية توضح مزايا وإجراءات هذه الخدمة..."
              className="w-full rounded-xl border border-[#D8CEEA] bg-[#FAF8FD] px-4 py-2.5 text-sm focus:border-[#4A1A7F] focus:bg-white resize-none"
            />
          </div>

          {/* Dynamic Features List */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-[#231042]">بنود ومميزات الخدمة</span>
              <button
                type="button"
                onClick={() => setFeatures((prev) => [...prev, ''])}
                className="inline-flex items-center gap-1 text-xs font-bold text-[#4A1A7F] hover:text-[#2E1052] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>إضافة بند</span>
              </button>
            </div>
            <div className="space-y-2">
              {features.map((feat, index) => (
                <div key={index} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={feat}
                    onChange={(e) => {
                      const next = [...features];
                      next[index] = e.target.value;
                      setFeatures(next);
                    }}
                    placeholder={`ميزة ${index + 1} (مثال: إصدار وثائق التأمين)`}
                    className="flex-1 rounded-xl border border-[#D8CEEA] bg-[#FAF8FD] px-3.5 py-2 text-sm focus:border-[#4A1A7F] focus:bg-white"
                  />
                  {features.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setFeatures((prev) => prev.filter((_, i) => i !== index))}
                      aria-label={`حذف البند ${index + 1}`}
                      className="w-9 h-9 rounded-lg flex items-center justify-center text-red-600 hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <label className="inline-flex items-center gap-2.5 text-sm font-bold text-[#231042] cursor-pointer">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="w-4 h-4 accent-[#3D1568]"
            />
            <span>إظهار الخدمة للزوار في الصفحة الرئيسية</span>
          </label>

            {error && (
              <div
                role="alert"
                className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm font-semibold text-red-700"
              >
                {error}
              </div>
            )}
          </div>

          {/* Pinned Save & Cancel Footer matching Screen 6 */}
          <div className="flex items-center gap-3 px-6 py-4 border-t border-[#EFEAF8] bg-white shrink-0">
            <button
              type="submit"
              disabled={saving || uploading}
              className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-extrabold text-white bg-[#3D1568] hover:bg-[#501E87] disabled:opacity-60 transition-colors cursor-pointer"
            >
              <Save className="w-4 h-4" aria-hidden="true" />
              <span>{saving ? 'جاري الحفظ...' : 'حفظ الخدمة'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-6 py-3 rounded-xl font-bold text-[#3D1568] bg-[#EAE4F6] hover:bg-[#DFD6F1] transition-colors cursor-pointer"
            >
              إلغاء
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
