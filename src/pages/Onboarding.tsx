import { useSEO } from "../hooks/useSEO";
import React, { useState, useRef } from 'react';
import { useNavigate } from 'react-router';
import { motion, AnimatePresence } from 'motion/react';
import {
  Camera,
  Image as ImageIcon,
  Upload,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
} from 'lucide-react';
import { useAuthStore } from '../context/useAuth';
import { fetchApi } from '../lib/api';
import { Button } from '../components/ui/Button';

const STEPS = [
  { id: 1, title: 'Profil Fotoğrafı', text: 'Seni daha iyi tanımamız için bir profil fotoğrafı yükle.' },
  { id: 2, title: 'Görünen Ad', text: 'Toplulukta nasıl anılmak istersin?' },
  { id: 3, title: 'Biyografi', text: 'Kendinden, ilgi alanlarından ve hedeflerinden kısaca bahset.' },
  { id: 4, title: 'İlgi Alanları', text: 'Profilini renklendirmek için ilgi alanlarını seç.' },
  { id: 5, title: 'Harika, Hazırsın!', text: 'Profilin oluşturuldu. Keşfetmeye başlayabilirsin.' },
];

const AVAILABLE_INTERESTS = [
  'Yazılım', 'Yapay Zeka', 'Tasarım & UI/UX', 'Teknoloji',
  'Robotik', 'Girişimcilik', 'Oyun Geliştirme', 'Siber Güvenlik',
  'Açık Kaynak', 'Bilim & Uzay', 'Müzik & Sanat', 'Edebiyat',
];

export function Onboarding() {
  useSEO({ allowIndexing: false });
  const [step, setStep] = useState(1);
  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    avatarUrl: user?.avatarUrl || '',
    displayName: user?.displayName || '',
    bio: (user as any)?.bio || '',
    interests: [] as string[],
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    if (error) setError('');
  };

  const handleNext = () => {
    if (step === 2 && formData.displayName.trim().length < 2) {
      setError('Görünen ad en az 2 karakter olmalıdır.');
      return;
    }
    if (step === 3 && formData.bio.length > 500) {
      setError('Biyografi en fazla 500 karakter olabilir.');
      return;
    }
    setError('');
    setStep((s) => s + 1);
  };

  const handlePrev = () => {
    setError('');
    setStep((s) => s - 1);
  };

  const handleSkip = () => {
    setError('');
    setStep((s) => s + 1);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setLoading(true);
    setError('');

    const data = new FormData();
    data.append('file', file);

    try {
      const res = await fetchApi('/media/upload', {
        method: 'POST',
        data,
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setFormData((prev) => ({ ...prev, avatarUrl: json.data.url }));
      } else {
        throw new Error(json.error?.message || 'Fotoğraf yüklenemedi.');
      }
    } catch (err: any) {
      setError(err.message || 'Yükleme sırasında hata oluştu.');
    } finally {
      setLoading(false);
    }
  };

  const handleFinish = async () => {
    setLoading(true);
    setError('');
    try {
      const payload: any = {
        bio: formData.bio.trim(),
        avatarUrl: formData.avatarUrl,
      };
      if (formData.displayName.trim().length >= 2) {
        payload.displayName = formData.displayName.trim();
      }
      if (formData.interests.length > 0) {
        payload.interests = formData.interests;
      }

      const res = await fetchApi('/users/me', {
        method: 'PATCH',
        data: payload,
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error?.message || 'Profil güncellenemedi.');
      }
      
      // Complete onboarding
      const completeRes = await fetchApi('/onboarding/complete', {
        method: 'POST',
      });
      if (completeRes.ok) {
        await completeRes.json().catch(() => null);
      }

      if (user) {
        setUser({
          ...user,
          displayName: payload.displayName || user.displayName,
          avatarUrl: formData.avatarUrl,
          bio: formData.bio,
        } as any);
      }
      navigate('/home');
    } catch (err: any) {
      setError(err.message || 'Bir hata meydana geldi.');
    } finally {
      setLoading(false);
    }
  };

  const toggleInterest = (interest: string) => {
    setFormData((prev) => {
      const exists = prev.interests.includes(interest);
      if (exists) {
        return { ...prev, interests: prev.interests.filter((i) => i !== interest) };
      }
      return { ...prev, interests: [...prev.interests, interest] };
    });
  };

  const currentStepData = STEPS[step - 1];
  const progressPercent = ((step - 1) / (STEPS.length - 1)) * 100;

  return (
    <div className="min-h-screen bg-[var(--md-sys-color-surface)] flex items-center justify-center p-4 transition-colors">
      <div className="w-full max-w-lg m3-card rounded-[32px] p-6 sm:p-10">
        {/* Progress Bar */}
        <div className="mb-10 max-w-xs mx-auto">
          <div className="h-1.5 w-full bg-[var(--md-sys-color-surface-container-highest)] rounded-full overflow-hidden">
            <motion.div
              className="h-full bg-[var(--md-sys-color-primary)] rounded-full"
              initial={{ width: 0 }}
              animate={{ width: `${progressPercent}%` }}
              transition={{ duration: 0.5, ease: 'easeInOut' }}
            />
          </div>
          <p className="text-center text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] mt-3 tracking-widest uppercase">
            Adım {step} / {STEPS.length}
          </p>
        </div>

        <motion.div
          key={step}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: 'easeOut' }}
          className="text-center"
        >
          <div className="mb-8">
            <h1 className="text-3xl sm:text-4xl font-black text-[var(--md-sys-color-on-surface)] tracking-tight mb-3">
              {currentStepData.title}
            </h1>
            <p className="text-sm sm:text-base text-[var(--md-sys-color-on-surface-variant)] max-w-sm mx-auto leading-relaxed">
              {currentStepData.text}
            </p>
          </div>

          {error && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="mb-6 p-4 bg-rose-50 dark:bg-rose-950/40 rounded-2xl text-sm font-medium text-rose-600 dark:text-rose-300 border border-rose-200 dark:border-rose-800"
            >
              {error}
            </motion.div>
          )}

          <div className="min-h-[220px] flex flex-col justify-center max-w-sm mx-auto">
            {/* Step 1: Avatar Upload */}
            {step === 1 && (
              <div className="flex flex-col items-center gap-6">
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="relative group cursor-pointer"
                >
                  <div className="w-36 h-36 rounded-full border-2 border-[var(--md-sys-color-outline-variant)] overflow-hidden bg-[var(--md-sys-color-surface-container-high)] flex items-center justify-center relative transition-all group-hover:border-[var(--md-sys-color-primary)]">
                    {formData.avatarUrl ? (
                      <img
                        src={formData.avatarUrl}
                        alt="Avatar"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <ImageIcon className="w-10 h-10 text-[var(--md-sys-color-on-surface-variant)]/50 group-hover:text-[var(--md-sys-color-primary)] transition-colors" />
                    )}
                    <div className="absolute inset-0 bg-black/55 flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity text-white">
                      <Camera className="w-6 h-6 mb-1.5" />
                      <span className="text-xs font-bold">Fotoğraf Yükle</span>
                    </div>
                  </div>
                </div>

                <input
                  type="file"
                  ref={fileInputRef}
                  className="hidden"
                  accept="image/*"
                  onChange={handleFileUpload}
                />

                <div className="flex flex-col gap-3 w-full">
                  <Button
                    type="button"
                    variant="secondary"
                    fullWidth
                    isLoading={loading}
                    leftIcon={<Upload className="w-4 h-4" />}
                    onClick={() => fileInputRef.current?.click()}
                    className="rounded-full h-12 text-sm"
                  >
                    Fotoğraf Seç
                  </Button>
                  <button
                    type="button"
                    onClick={handleSkip}
                    className="text-sm font-semibold text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] transition-colors py-2"
                  >
                    Şimdilik Geç
                  </button>
                </div>
              </div>
            )}

            {/* Step 2: Display Name */}
            {step === 2 && (
              <div className="w-full">
                <input
                  id="onb-name"
                  type="text"
                  name="displayName"
                  autoFocus
                  required
                  value={formData.displayName}
                  onChange={handleChange}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleNext();
                    }
                  }}
                  className="w-full h-14 px-5 bg-[var(--md-sys-color-surface-container-high)] focus:bg-[var(--md-sys-color-surface-container-highest)] border border-transparent focus:border-[var(--md-sys-color-primary)] rounded-2xl text-lg font-medium text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)] transition-all outline-none text-center"
                  placeholder="Adın Soyadın"
                />
              </div>
            )}

            {/* Step 3: Bio */}
            {step === 3 && (
              <div className="w-full">
                <textarea
                  id="onb-bio"
                  name="bio"
                  autoFocus
                  rows={4}
                  value={formData.bio}
                  onChange={handleChange}
                  className="w-full p-5 bg-[var(--md-sys-color-surface-container-high)] focus:bg-[var(--md-sys-color-surface-container-highest)] border border-transparent focus:border-[var(--md-sys-color-primary)] rounded-2xl text-base text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)] transition-all outline-none resize-none"
                  placeholder="Neler üretiyorsun? İlgi alanların neler?"
                />
                <div className="flex justify-between items-center mt-3 px-1">
                  <button
                    type="button"
                    onClick={handleSkip}
                    className="text-sm font-semibold text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] transition-colors"
                  >
                    Atla
                  </button>
                  <span
                    className={`text-xs font-semibold ${
                      formData.bio.length > 500 ? 'text-rose-500' : 'text-[var(--md-sys-color-on-surface-variant)]'
                    }`}
                  >
                    {formData.bio.length} / 500
                  </span>
                </div>
              </div>
            )}

            {/* Step 4: Interests */}
            {step === 4 && (
              <div className="flex flex-col items-center">
                <div className="flex flex-wrap gap-2 justify-center mb-8">
                  {AVAILABLE_INTERESTS.map((interest) => {
                    const isSelected = formData.interests.includes(interest);
                    return (
                      <button
                        key={interest}
                        type="button"
                        onClick={() => toggleInterest(interest)}
                        className={`px-4 py-2 rounded-full text-sm font-bold border transition-all ${
                          isSelected
                            ? 'border-[var(--md-sys-color-primary)]/40 bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)]'
                            : 'border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-surface-container-high)] hover:text-[var(--md-sys-color-on-surface)]'
                        }`}
                      >
                        {interest}
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={handleSkip}
                  className="text-sm font-semibold text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] transition-colors"
                >
                  Sonra Seçerim
                </button>
              </div>
            )}

            {/* Step 5: Summary */}
            {step === 5 && (
              <div className="w-full p-7 bg-[var(--md-sys-color-surface-container)] rounded-[28px] border border-[var(--md-sys-color-outline-variant)] flex flex-col items-center">
                <div className="w-24 h-24 rounded-full border-4 border-[var(--md-sys-color-surface)] overflow-hidden bg-[var(--md-sys-color-surface-container-high)] flex items-center justify-center mb-4">
                  {formData.avatarUrl ? (
                    <img
                      src={formData.avatarUrl}
                      alt="Avatar"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <ImageIcon className="w-8 h-8 text-[var(--md-sys-color-on-surface-variant)]/50" />
                  )}
                </div>
                <h3 className="text-xl font-black text-[var(--md-sys-color-on-surface)] mb-1">
                  {formData.displayName || user?.username}
                </h3>
                <p className="text-sm font-medium text-[var(--md-sys-color-on-surface-variant)] mb-4">
                  @{user?.username}
                </p>
                
                {formData.interests.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 justify-center mt-2">
                    {formData.interests.slice(0, 3).map((item) => (
                      <span
                        key={item}
                        className="px-3 py-1 rounded-full bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)] text-xs font-bold"
                      >
                        {item}
                      </span>
                    ))}
                    {formData.interests.length > 3 && (
                      <span className="px-3 py-1 rounded-full bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface-variant)] text-xs font-bold">
                        +{formData.interests.length - 3}
                      </span>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Action Navigation */}
          <div className="flex items-center gap-3 mt-10 max-w-sm mx-auto">
            {step > 1 && step < 5 && (
              <Button
                type="button"
                variant="secondary"
                onClick={handlePrev}
                disabled={loading}
                className="w-14 h-14 rounded-full p-0 flex items-center justify-center shrink-0"
                aria-label="Geri"
              >
                <ArrowLeft className="w-5 h-5" />
              </Button>
            )}

            <Button
              type="button"
              variant="primary"
              fullWidth
              onClick={step === 5 ? handleFinish : handleNext}
              isLoading={loading}
              loadingText={step === 5 ? 'Hazırlanıyor...' : 'İşleniyor...'}
              className="h-14 rounded-full text-base font-bold"
              rightIcon={step === 5 ? <CheckCircle2 className="w-5 h-5" /> : <ArrowRight className="w-5 h-5" />}
            >
              {step === 5 ? "Platforma Giriş Yap" : 'Devam Et'}
            </Button>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
