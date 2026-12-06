import { ImagePlus, Save, X } from 'lucide-react';
import { useRef, useState } from 'react';
import type { AnnouncementItem, AnnouncementKind } from '../../shared/types';
import { api, ApiError } from '../../lib/api';
import { formatFileSizeKb, optimizeImageBeforeUpload } from '../../lib/imageOptimize';

interface AnnouncementFormModalProps {
  open: boolean;
  editingItem: AnnouncementItem | null;
  onClose: () => void;
  onSaved: () => void;
}

export function AnnouncementFormModal({
  open,
  editingItem,
  onClose,
  onSaved,
}: AnnouncementFormModalProps) {
  const [title, setTitle] = useState(editingItem?.title || '');
  const [body, setBody] = useState(editingItem?.body || '');
  const [badgeText, setBadgeText] = useState(editingItem?.badgeText || 'لفترة محدودة');
  const [kind, setKind] = useState<AnnouncementKind>(editingItem?.kind || 'offer');
  const [publishedDate, setPublishedDate] = useState(
    editingItem?.publishedDate || new Date().toISOString().slice(0, 10)
  );
  const [imageMediaId, setImageMediaId] = useState<string | null>(
    editingItem?.imageMediaId || null
  );
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(
    editingItem?.imageUrl || null
  );
  const [uploadMeta, setUploadMeta] = useState<string | null>(null);
  const [isActive, setIsActive] = useState(editingItem ? editingItem.isActive : true);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const handleFile = async (file: File | null) => {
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
    if (title.trim().length < 3) {
      setError('يرجى إدخال عنوان الإعلان.');
      return;
    }
    if (body.trim().length < 5) {
      setError('يرجى إدخال نص الإعلان.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        body: body.trim(),
        badgeText: badgeText.trim(),
        kind,
        publishedDate,
        imageMediaId,
        isActive,
      };
      if (editingItem) {
        await api.updateAnnouncement(editingItem.id, payload);
      } else {
        await api.createAnnouncement(payload);
      }
      onSaved();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر حفظ الإعلان.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1D0B38]/65 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="announcement-modal-title"
    >
      <div className="w-full max-w-lg bg-white rounded-3xl border border-[#E5DDF3] shadow-2xl overflow-hidden my-8">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#EFEAF8]">
          <h2 id="announcement-modal-title" className="text-lg font-extrabold text-[#231042]">
            {editingItem ? 'تعديل الإعلان' : 'إضافة إعلان أو عرض جديد'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق نافذة الإعلان"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-[#5A4B75] hover:bg-[#F3EEFA] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[82vh] overflow-y-auto" noValidate>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="ann-kind" className="block text-sm font-bold text-[#231042] mb-1.5">
                نوع الإعلان
              </label>
              <select
                id="ann-kind"
                value={kind}
                onChange={(e) => setKind(e.target.value as AnnouncementKind)}
                className="w-full rounded-xl border border-[#D8CEEA] bg-[#FAF8FD] px-3 py-2.5 text-sm"
              >
                <option value="offer">عرض خاص (سلايدر العروض)</option>
                <option value="notice">تنبيه هام</option>
              </select>
            </div>
            <div>
              <label htmlFor="ann-date" className="block text-sm font-bold text-[#231042] mb-1.5">
                تاريخ النشر
              </label>
              <input
                id="ann-date"
                type="date"
                dir="ltr"
                value={publishedDate}
                onChange={(e) => setPublishedDate(e.target.value)}
                className="w-full rounded-xl border border-[#D8CEEA] bg-[#FAF8FD] px-3 py-2.5 text-sm font-mono"
              />
            </div>
          </div>

          <div>
            <label htmlFor="ann-title" className="block text-sm font-bold text-[#231042] mb-1.5">
              العنوان *
            </label>
            <input
              id="ann-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثال: عرض خاص على جميع خدماتنا"
              className="w-full rounded-xl border border-[#D8CEEA] bg-[#FAF8FD] px-4 py-2.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="ann-badge" className="block text-sm font-bold text-[#231042] mb-1.5">
              عبارة مميزة قصيرة
            </label>
            <input
              id="ann-badge"
              type="text"
              value={badgeText}
              onChange={(e) => setBadgeText(e.target.value)}
              placeholder="لفترة محدودة"
              className="w-full rounded-xl border border-[#D8CEEA] bg-[#FAF8FD] px-4 py-2.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="ann-body" className="block text-sm font-bold text-[#231042] mb-1.5">
              التفاصيل *
            </label>
            <textarea
              id="ann-body"
              rows={3}
              required
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="اكتب تفاصيل العرض أو التنبيه..."
              className="w-full rounded-xl border border-[#D8CEEA] bg-[#FAF8FD] px-4 py-2.5 text-sm resize-none"
            />
          </div>

          {/* Optional R2 Banner Image */}
          <div className="space-y-2">
            <span className="block text-sm font-bold text-[#231042]">صورة العرض (اختياري — R2)</span>
            {imagePreviewUrl ? (
              <div className="space-y-2">
                <img
                  src={imagePreviewUrl}
                  alt="معاينة صورة العرض"
                  referrerPolicy="no-referrer"
                  className="w-full h-36 object-cover rounded-xl border border-[#E5DDF3]"
                />
                <div className="flex items-center justify-between text-xs text-[#5B4D73]">
                  <span>{uploadMeta || 'صورة محفوظة'}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setImageMediaId(null);
                      setImagePreviewUrl(null);
                      setUploadMeta(null);
                    }}
                    className="text-red-700 font-bold hover:underline cursor-pointer"
                  >
                    إزالة الصورة
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
                className="w-full rounded-xl border border-dashed border-[#D3C6EA] bg-[#FAF8FD] py-4 flex items-center justify-center gap-2 text-sm font-bold text-[#4A1A7F] hover:bg-[#F3EEFA] cursor-pointer"
              >
                <ImagePlus className="w-5 h-5" aria-hidden="true" />
                <span>{uploading ? 'جاري الرفع...' : 'رفع صورة للعرض'}</span>
              </button>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              onChange={(e) => void handleFile(e.target.files?.[0] || null)}
            />
          </div>

          <label className="inline-flex items-center gap-2.5 text-sm font-bold text-[#231042] cursor-pointer">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="w-4 h-4 accent-[#3D1568]"
            />
            <span>تفعيل ونشر الإعلان للزوار</span>
          </label>

          {error && (
            <div
              role="alert"
              className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm font-semibold text-red-700"
            >
              {error}
            </div>
          )}

          <div className="flex items-center gap-3 pt-2 border-t border-[#EFEAF8]">
            <button
              type="submit"
              disabled={saving || uploading}
              className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-extrabold text-white bg-[#3D1568] hover:bg-[#501E87] disabled:opacity-60 cursor-pointer"
            >
              <Save className="w-4 h-4" aria-hidden="true" />
              <span>{saving ? 'جاري الحفظ...' : 'حفظ الإعلان'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-6 py-3 rounded-xl font-bold text-[#3D1568] bg-[#EAE4F6] hover:bg-[#DFD6F1] cursor-pointer"
            >
              إلغاء
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
