import { ArrowRight, KeyRound, Lock, ShieldCheck, UserPlus } from 'lucide-react';
import { useState } from 'react';
import type { AdminUser } from '../../shared/types';
import { api, ApiError } from '../../lib/api';
import { AlAmalLogo } from '../BrandArt';

interface AdminAuthViewProps {
  initialized: boolean;
  requiresSetupToken: boolean;
  onAuthenticated: (admin: AdminUser) => void;
  onBackHome: () => void;
}

export function AdminAuthView({
  initialized,
  requiresSetupToken,
  onAuthenticated,
  onBackHome,
}: AdminAuthViewProps) {
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [role, setRole] = useState('مدير المكتب');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [setupToken, setSetupToken] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!initialized) {
      if (displayName.trim().length < 2) {
        setError('يرجى إدخال اسم المدير الكامل.');
        return;
      }
      if (username.trim().length < 3) {
        setError('اسم المستخدم يجب أن يكون 3 أحرف إنجليزية على الأقل.');
        return;
      }
      if (password.length < 10) {
        setError('كلمة المرور يجب أن لا تقل عن 10 أحرف وتحتوي على حرف كبير وصغير ورقم.');
        return;
      }
      if (password !== confirmPassword) {
        setError('كلمتا المرور غير متطابقتين.');
        return;
      }
      if (requiresSetupToken && !setupToken.trim()) {
        setError('يرجى إدخال رمز التهيئة الأولية (ADMIN_SETUP_TOKEN).');
        return;
      }

      setSubmitting(true);
      try {
        const res = await api.setupInitialAdmin({
          username: username.trim(),
          displayName: displayName.trim(),
          role: role.trim() || 'مدير المكتب',
          password,
          setupToken: setupToken.trim() || undefined,
        });
        onAuthenticated(res.admin);
      } catch (err) {
        setError(err instanceof ApiError ? err.message : 'تعذر إنشاء حساب المدير.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!username.trim() || !password) {
      setError('يرجى إدخال اسم المستخدم وكلمة المرور.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.login({ username: username.trim(), password });
      onAuthenticated(res.admin);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر تسجيل الدخول.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F4FA] flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md space-y-5">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-2 text-sm font-bold text-[#3D1568] hover:text-[#230E42] cursor-pointer"
          >
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
            <span>العودة للموقع</span>
          </button>
          <AlAmalLogo compact />
        </div>

        <div className="bg-white rounded-3xl border border-[#E5DDF3] shadow-sm overflow-hidden">
          <div className="bg-[#251346] text-white px-6 py-6 space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-white/10 text-[#F0CB71] flex items-center justify-center">
              {initialized ? (
                <Lock className="w-6 h-6" aria-hidden="true" />
              ) : (
                <UserPlus className="w-6 h-6" aria-hidden="true" />
              )}
            </div>
            <h1 className="text-xl font-extrabold">
              {initialized ? 'تسجيل دخول لوحة التحكم' : 'إعداد مدير النظام لأول مرة'}
            </h1>
            <p className="text-xs text-white/80 leading-relaxed">
              {initialized
                ? 'أدخل بيانات حساب المدير لإدارة الخدمات والإعلانات والطلبات الواردة.'
                : 'لا يوجد حساب مدير مسجل بعد. أنشئ حساب المدير الأول الآن — سيُقفل هذا الإعداد تلقائياً بعد الإنشاء.'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="p-6 space-y-4" noValidate>
            {!initialized && (
              <>
                <div>
                  <label
                    htmlFor="admin-display-name"
                    className="block text-sm font-bold text-[#231042] mb-1.5"
                  >
                    الاسم الكامل للمدير *
                  </label>
                  <input
                    id="admin-display-name"
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="مثال: أحمد بامخشب"
                    className="w-full rounded-xl border border-[#D8CEEA] bg-[#FAF8FD] px-4 py-2.5 text-sm focus:border-[#4A1A7F] focus:bg-white"
                  />
                </div>

                <div>
                  <label
                    htmlFor="admin-role"
                    className="block text-sm font-bold text-[#231042] mb-1.5"
                  >
                    المسمى الوظيفي
                  </label>
                  <input
                    id="admin-role"
                    type="text"
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    placeholder="مدير المكتب"
                    className="w-full rounded-xl border border-[#D8CEEA] bg-[#FAF8FD] px-4 py-2.5 text-sm focus:border-[#4A1A7F] focus:bg-white"
                  />
                </div>
              </>
            )}

            <div>
              <label
                htmlFor="admin-username"
                className="block text-sm font-bold text-[#231042] mb-1.5"
              >
                اسم المستخدم *
              </label>
              <input
                id="admin-username"
                type="text"
                dir="ltr"
                autoComplete="username"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="admin"
                className="w-full rounded-xl border border-[#D8CEEA] bg-[#FAF8FD] px-4 py-2.5 text-sm text-left font-mono focus:border-[#4A1A7F] focus:bg-white"
              />
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="block text-sm font-bold text-[#231042] mb-1.5"
              >
                كلمة المرور *
              </label>
              <input
                id="admin-password"
                type="password"
                dir="ltr"
                autoComplete={initialized ? 'current-password' : 'new-password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••"
                className="w-full rounded-xl border border-[#D8CEEA] bg-[#FAF8FD] px-4 py-2.5 text-sm text-left font-mono focus:border-[#4A1A7F] focus:bg-white"
              />
              {!initialized && (
                <p className="text-xs text-[#61527B] mt-1.5">
                  10 أحرف على الأقل، تشمل حرفاً كبيراً وحرفاً صغيراً ورقماً.
                </p>
              )}
            </div>

            {!initialized && (
              <div>
                <label
                  htmlFor="admin-confirm-password"
                  className="block text-sm font-bold text-[#231042] mb-1.5"
                >
                  تأكيد كلمة المرور *
                </label>
                <input
                  id="admin-confirm-password"
                  type="password"
                  dir="ltr"
                  autoComplete="new-password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••••"
                  className="w-full rounded-xl border border-[#D8CEEA] bg-[#FAF8FD] px-4 py-2.5 text-sm text-left font-mono focus:border-[#4A1A7F] focus:bg-white"
                />
              </div>
            )}

            {!initialized && requiresSetupToken && (
              <div>
                <label
                  htmlFor="admin-setup-token"
                  className="block text-sm font-bold text-[#231042] mb-1.5"
                >
                  رمز التهيئة الأولية (ADMIN_SETUP_TOKEN) *
                </label>
                <input
                  id="admin-setup-token"
                  type="password"
                  dir="ltr"
                  required
                  value={setupToken}
                  onChange={(e) => setSetupToken(e.target.value)}
                  placeholder="أدخل رمز التهيئة من أسرار Cloudflare"
                  className="w-full rounded-xl border border-[#D8CEEA] bg-[#FAF8FD] px-4 py-2.5 text-sm text-left font-mono focus:border-[#4A1A7F] focus:bg-white"
                />
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm font-semibold text-red-700"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-extrabold text-white bg-[#3D1568] hover:bg-[#501E87] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {initialized ? (
                <KeyRound className="w-4 h-4 text-[#F0CB71]" aria-hidden="true" />
              ) : (
                <ShieldCheck className="w-4 h-4 text-[#F0CB71]" aria-hidden="true" />
              )}
              <span>
                {submitting
                  ? 'جاري المعالجة...'
                  : initialized
                    ? 'تسجيل الدخول'
                    : 'إنشاء حساب المدير والدخول'}
              </span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
