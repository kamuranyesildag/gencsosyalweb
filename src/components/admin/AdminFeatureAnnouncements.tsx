import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Compass,
  Edit3,
  Eye,
  Layers,
  Play,
  Plus,
  Power,
  RefreshCw,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Textarea } from '../ui/Textarea';
import { Select } from '../ui/Select';
import { Skeleton } from '../ui/Skeleton';
import { EmptyState } from '../ui/EmptyState';
import { toast } from '../ui/Toast';
import { fetchApi } from '../../lib/api';
import { useFeatureTour } from '../feature-tour/FeatureTourProvider';
import {
  ANIMATION_TYPE_OPTIONS,
  FEATURE_TOUR_TEMPLATES,
  TARGET_SELECTOR_PRESETS,
  type FeatureAnnouncement,
  type FeatureAnnouncementStep,
  type FeatureSpotlightAnimationType,
  type FeatureTourTemplate,
} from '../../lib/featureTourTemplates';
import { cn } from '../../lib/utils';

function makeBlankStep(stepOrder: number): FeatureAnnouncementStep {
  return {
    stepOrder,
    stepTitle: '',
    description: '',
    targetSelector: '[data-tour="header-search"]',
    animationType: 'pulse',
    mediaUrl: null,
  };
}

function normalizeStepsOrder(steps: FeatureAnnouncementStep[]): FeatureAnnouncementStep[] {
  return steps.map((s, idx) => ({
    ...s,
    stepOrder: idx + 1,
  }));
}

export function AdminFeatureAnnouncements() {
  const { startPreviewTour, refreshActiveTour } = useFeatureTour();
  const builderSectionRef = useRef<HTMLDivElement | null>(null);

  const [announcements, setAnnouncements] = useState<FeatureAnnouncement[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState<number | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<number | null>(null);

  // Builder / Form State
  const [builderOpen, setBuilderOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [title, setTitle] = useState('');
  const [versionTag, setVersionTag] = useState('v2.4 • Yeni');
  const [isActive, setIsActive] = useState(true);
  const [steps, setSteps] = useState<FeatureAnnouncementStep[]>([makeBlankStep(1)]);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null);

  const loadAnnouncements = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchApi('/admin/feature-announcements');
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setAnnouncements(json.data);
      } else {
        toast.error(json.error || 'Özellik duyuruları yüklenemedi.');
      }
    } catch {
      toast.error('Özellik duyuruları alınırken bağlantı hatası oluştu.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAnnouncements();
  }, [loadAnnouncements]);

  const stats = useMemo(() => {
    const totalCount = announcements.length;
    const activeCount = announcements.filter((a) => a.isActive).length;
    const totalSeen = announcements.reduce((sum, a) => sum + (a.seenCount || 0), 0);
    return { totalCount, activeCount, totalSeen };
  }, [announcements]);

  const scrollToBuilder = () => {
    window.setTimeout(() => {
      builderSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  };

  const resetBuilderToBlank = () => {
    setEditingId(null);
    setSelectedTemplateId(null);
    setTitle('');
    setVersionTag('v2.5 • Yeni');
    setIsActive(true);
    setSteps([makeBlankStep(1)]);
    setBuilderOpen(true);
    scrollToBuilder();
  };

  const loadTemplateIntoBuilder = (template: FeatureTourTemplate) => {
    setEditingId(null);
    setSelectedTemplateId(template.templateId);
    setTitle(template.title);
    setVersionTag(template.versionTag);
    setIsActive(true);
    setSteps(
      normalizeStepsOrder(
        template.steps.map((step) => ({
          stepOrder: step.stepOrder,
          stepTitle: step.stepTitle,
          description: step.description,
          targetSelector: step.targetSelector,
          animationType: step.animationType,
          mediaUrl: step.mediaUrl || null,
        }))
      )
    );
    setBuilderOpen(true);
    toast.success(`"${template.name}" şablonu düzenleyiciye yüklendi.`);
    scrollToBuilder();
  };

  const loadExistingIntoBuilder = (item: FeatureAnnouncement) => {
    setEditingId(item.id);
    setSelectedTemplateId(null);
    setTitle(item.title);
    setVersionTag(item.versionTag);
    setIsActive(item.isActive);
    setSteps(
      item.steps && item.steps.length > 0
        ? normalizeStepsOrder(
            item.steps.map((s) => ({
              stepOrder: s.stepOrder,
              stepTitle: s.stepTitle,
              description: s.description,
              targetSelector: s.targetSelector,
              animationType: s.animationType,
              mediaUrl: s.mediaUrl || null,
            }))
          )
        : [makeBlankStep(1)]
    );
    setBuilderOpen(true);
    scrollToBuilder();
  };

  const updateStepField = <K extends keyof FeatureAnnouncementStep>(
    index: number,
    key: K,
    value: FeatureAnnouncementStep[K]
  ) => {
    setSteps((prev) =>
      prev.map((step, i) => (i === index ? { ...step, [key]: value } : step))
    );
  };

  const addStep = () => {
    setSteps((prev) => normalizeStepsOrder([...prev, makeBlankStep(prev.length + 1)]));
  };

  const removeStep = (index: number) => {
    if (steps.length <= 1) {
      toast.error('En az 1 rehber adımı bulunmalıdır.');
      return;
    }
    setSteps((prev) => normalizeStepsOrder(prev.filter((_, i) => i !== index)));
  };

  const moveStep = (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= steps.length) return;
    setSteps((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(targetIdx, 0, moved);
      return normalizeStepsOrder(copy);
    });
  };

  const handlePreviewBuilder = () => {
    const cleanSteps = normalizeStepsOrder(steps).filter(
      (s) => s.stepTitle.trim() && s.description.trim()
    );
    if (cleanSteps.length === 0) {
      toast.error('Önizleme için en az bir adımın başlık ve açıklamasını doldurun.');
      return;
    }
    startPreviewTour({
      id: editingId ?? -1,
      title: title.trim() || 'Yeni Özellik Duyurusu',
      versionTag: versionTag.trim() || 'Önizleme',
      isActive: true,
      steps: cleanSteps,
    });
  };

  const handleSave = async (publishNow?: boolean) => {
    const trimmedTitle = title.trim();
    const trimmedVersion = versionTag.trim();
    if (trimmedTitle.length < 3) {
      toast.error('Duyuru başlığı en az 3 karakter olmalıdır.');
      return;
    }
    if (!trimmedVersion) {
      toast.error('Versiyon etiketi gereklidir (örn: v2.4 • Yeni).');
      return;
    }

    const orderedSteps = normalizeStepsOrder(steps).map((s) => ({
      stepOrder: s.stepOrder,
      stepTitle: s.stepTitle.trim(),
      description: s.description.trim(),
      targetSelector: s.targetSelector.trim(),
      animationType: s.animationType,
      mediaUrl: s.mediaUrl?.trim() ? s.mediaUrl.trim() : null,
    }));

    for (let i = 0; i < orderedSteps.length; i += 1) {
      const s = orderedSteps[i];
      if (!s.stepTitle || !s.description || !s.targetSelector) {
        toast.error(`${i + 1}. adımda başlık, açıklama ve hedef seçici zorunludur.`);
        return;
      }
    }

    const nextActiveState = typeof publishNow === 'boolean' ? publishNow : isActive;
    setSaving(true);
    try {
      const payload = {
        title: trimmedTitle,
        versionTag: trimmedVersion,
        isActive: nextActiveState,
        steps: orderedSteps,
      };
      const res = await fetchApi(
        editingId
          ? `/admin/feature-announcements/${editingId}`
          : '/admin/feature-announcements',
        {
          method: editingId ? 'PUT' : 'POST',
          data: payload,
        }
      );
      const json = await res.json();
      if (json.success) {
        toast.success(
          editingId
            ? 'Özellik duyurusu güncellendi.'
            : nextActiveState
            ? 'Özellik duyurusu oluşturuldu ve yayınlandı!'
            : 'Özellik duyurusu taslak olarak kaydedildi.'
        );
        setBuilderOpen(false);
        setEditingId(null);
        await loadAnnouncements();
        await refreshActiveTour();
      } else {
        toast.error(json.error || 'Duyuru kaydedilemedi.');
      }
    } catch {
      toast.error('Duyuru kaydedilirken sunucu hatası oluştu.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (item: FeatureAnnouncement) => {
    setActionLoadingId(item.id);
    try {
      const res = await fetchApi(`/admin/feature-announcements/${item.id}/toggle`, {
        method: 'PATCH',
      });
      const json = await res.json();
      if (json.success) {
        toast.success(
          json.data?.isActive
            ? `"${item.title}" yayına alındı.`
            : `"${item.title}" pasife alındı.`
        );
        await loadAnnouncements();
        await refreshActiveTour();
      } else {
        toast.error(json.error || 'Durum değiştirilemedi.');
      }
    } catch {
      toast.error('İşlem sırasında hata oluştu.');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleResetSeen = async (item: FeatureAnnouncement) => {
    setActionLoadingId(item.id);
    try {
      const res = await fetchApi(`/admin/feature-announcements/${item.id}/reset-seen`, {
        method: 'POST',
      });
      const json = await res.json();
      if (json.success) {
        toast.success('Görüldü kayıtları sıfırlandı. Aktif ise kullanıcılara yeniden gösterilecek.');
        await loadAnnouncements();
        await refreshActiveTour();
      } else {
        toast.error(json.error || 'Kayıtlar sıfırlanamadı.');
      }
    } catch {
      toast.error('İşlem sırasında hata oluştu.');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleDelete = async (id: number) => {
    setActionLoadingId(id);
    try {
      const res = await fetchApi(`/admin/feature-announcements/${id}`, {
        method: 'DELETE',
      });
      const json = await res.json();
      if (json.success) {
        toast.success('Özellik duyurusu silindi.');
        setPendingDeleteId(null);
        if (editingId === id) {
          setBuilderOpen(false);
          setEditingId(null);
        }
        await loadAnnouncements();
      } else {
        toast.error(json.error || 'Duyuru silinemedi.');
      }
    } catch {
      toast.error('Silme işlemi başarısız oldu.');
    } finally {
      setActionLoadingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Summary Strip */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--md-sys-color-primary)]">
            <Compass className="w-4 h-4" />
            <span>İnteraktif Spotlight Rehberi</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black tracking-tight text-[var(--md-sys-color-on-surface)]">
            Özellik Duyuruları & Hazır Şablonlar
          </h2>
          <p className="text-xs sm:text-sm text-[var(--md-sys-color-on-surface-variant)] max-w-2xl">
            Hazır şablonlardan tek tıkla seçim yapın, adım adım rehber noktalarını düzenleyin ve kendi oturumunuzda canlı test edip yayınlayın.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button
            variant="ghost"
            size="sm"
            onClick={loadAnnouncements}
            leftIcon={<RefreshCw className={cn('w-4 h-4', loading && 'animate-spin')} />}
            className="rounded-full"
          >
            Yenile
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={resetBuilderToBlank}
            leftIcon={<Plus className="w-4 h-4" />}
            className="rounded-full"
          >
            Sıfırdan Oluştur
          </Button>
        </div>
      </div>

      {/* Compact Metric Strip (Unboxed Typography + Tabular Nums) */}
      <div className="grid grid-cols-3 gap-3">
        <Card className="p-4 rounded-2xl">
          <p className="text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)] uppercase tracking-wider">
            Toplam Tur
          </p>
          <p className="text-2xl font-black tabular-nums text-[var(--md-sys-color-on-surface)] mt-1">
            {stats.totalCount}
          </p>
        </Card>
        <Card className="p-4 rounded-2xl">
          <p className="text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)] uppercase tracking-wider">
            Aktif Yayında
          </p>
          <p className="text-2xl font-black tabular-nums text-emerald-600 dark:text-emerald-400 mt-1">
            {stats.activeCount}
          </p>
        </Card>
        <Card className="p-4 rounded-2xl">
          <p className="text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)] uppercase tracking-wider">
            Tamamlama / Gören
          </p>
          <p className="text-2xl font-black tabular-nums text-[var(--md-sys-color-primary)] mt-1">
            {stats.totalSeen}
          </p>
        </Card>
      </div>

      {/* Section 1: Ready-Made Templates Picker */}
      <Card className="p-5 sm:p-6 rounded-3xl space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold text-[var(--md-sys-color-primary)]">
              <Wand2 className="w-4 h-4" />
              <span>Hazır Duyuru Şablonları</span>
            </div>
            <h3 className="text-base sm:text-lg font-extrabold text-[var(--md-sys-color-on-surface)] mt-0.5">
              Tek Tıkla Yükle, İstersen Özelleştir
            </h3>
          </div>
          <span className="text-xs font-medium text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
            {FEATURE_TOUR_TEMPLATES.length} şablon hazır
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {FEATURE_TOUR_TEMPLATES.map((tpl) => {
            const isSelected = selectedTemplateId === tpl.templateId && builderOpen;
            return (
              <div
                key={tpl.templateId}
                className={cn(
                  'rounded-2xl border p-4 transition-all flex flex-col justify-between gap-4',
                  'bg-gradient-to-br',
                  tpl.accentGradient,
                  isSelected
                    ? 'border-[var(--md-sys-color-primary)] ring-2 ring-[var(--md-sys-color-primary)]/25'
                    : 'border-[var(--lg-border)] hover:border-[var(--md-sys-color-primary)]/50'
                )}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                    <span className="text-[var(--md-sys-color-primary)]">
                      {tpl.categoryLabel} · {tpl.versionTag}
                    </span>
                    <span className="text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
                      {tpl.steps.length} adım
                    </span>
                  </div>
                  <h4 className="text-sm sm:text-base font-extrabold text-[var(--md-sys-color-on-surface)] leading-snug">
                    {tpl.name}
                  </h4>
                  <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                    {tpl.summary}
                  </p>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => loadTemplateIntoBuilder(tpl)}
                    leftIcon={<Sparkles className="w-3.5 h-3.5" />}
                    className="rounded-full flex-1"
                  >
                    Şablonu Yükle
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      startPreviewTour({
                        id: -1,
                        title: tpl.title,
                        versionTag: tpl.versionTag,
                        isActive: true,
                        steps: tpl.steps,
                      })
                    }
                    leftIcon={<Play className="w-3.5 h-3.5" />}
                    className="rounded-full"
                  >
                    Test Et
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Section 2: Interactive Tour Builder / Editor */}
      {builderOpen && (
        <div ref={builderSectionRef}>
          <Card className="p-5 sm:p-6 rounded-3xl space-y-5 border-[var(--md-sys-color-primary)]/35">
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-[var(--lg-border)]">
              <div>
                <p className="text-xs font-bold text-[var(--md-sys-color-primary)]">
                  {editingId ? `Duyuru #${editingId} Düzenleniyor` : 'Yeni Özellik Duyurusu'}
                </p>
                <h3 className="text-lg font-black text-[var(--md-sys-color-on-surface)]">
                  Adım Adım Spotlight Editörü
                </h3>
              </div>

              <button
                type="button"
                onClick={() => {
                  setBuilderOpen(false);
                  setEditingId(null);
                }}
                aria-label="Editörü Kapat"
                className="w-8 h-8 rounded-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-on-surface)]/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Announcement Basic Fields */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-2">
                <Input
                  label="Duyuru Başlığı"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Örn: Hikayelere ve Gönderilere Müzik Ekleme Geldi!"
                />
              </div>
              <div>
                <Input
                  label="Versiyon / Etiket"
                  value={versionTag}
                  onChange={(e) => setVersionTag(e.target.value)}
                  placeholder="Örn: v2.4 • Yeni"
                />
              </div>
            </div>

            {/* Active State Toggle */}
            <div className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-[var(--md-sys-color-surface-container)]/70 border border-[var(--lg-border)]">
              <div className="min-w-0">
                <p className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                  Yayın Durumu
                </p>
                <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                  Aktif edildiğinde, bu duyuruyu henüz görmemiş tüm kullanıcılara otomatik gösterilir.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsActive((v) => !v)}
                className={cn(
                  'px-3.5 h-8 rounded-full text-xs font-bold transition-all cursor-pointer shrink-0',
                  isActive
                    ? 'bg-emerald-600 text-white'
                    : 'bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface-variant)]'
                )}
              >
                {isActive ? 'Aktif (Yayında)' : 'Pasif (Taslak)'}
              </button>
            </div>

            {/* Ordered Steps Editor */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Layers className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
                  <span className="text-sm font-extrabold text-[var(--md-sys-color-on-surface)]">
                    Tur Adımları ({steps.length})
                  </span>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={addStep}
                  leftIcon={<Plus className="w-3.5 h-3.5" />}
                  className="rounded-full"
                >
                  Adım Ekle
                </Button>
              </div>

              <div className="space-y-3">
                {steps.map((step, idx) => (
                  <div
                    key={`builder-step-${idx}`}
                    className="rounded-2xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container)]/45 p-4 space-y-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-[var(--md-sys-color-primary)] tabular-nums">
                        {idx + 1}. Adım
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => moveStep(idx, -1)}
                          disabled={idx === 0}
                          aria-label="Adımı yukarı taşı"
                          className="w-7 h-7 rounded-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-on-surface)]/10 disabled:opacity-30 cursor-pointer"
                        >
                          <ChevronUp className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveStep(idx, 1)}
                          disabled={idx === steps.length - 1}
                          aria-label="Adımı aşağı taşı"
                          className="w-7 h-7 rounded-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-on-surface)]/10 disabled:opacity-30 cursor-pointer"
                        >
                          <ChevronDown className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeStep(idx)}
                          disabled={steps.length <= 1}
                          aria-label="Adımı sil"
                          className="w-7 h-7 rounded-full flex items-center justify-center text-rose-500 hover:bg-rose-500/12 disabled:opacity-30 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <Input
                        label="Adım Başlığı"
                        value={step.stepTitle}
                        onChange={(e) => updateStepField(idx, 'stepTitle', e.target.value)}
                        placeholder="Örn: Müzik Seç & Saniye Kırp"
                      />

                      <Select
                        label="Vurgu Animasyonu"
                        value={step.animationType}
                        onChange={(e) =>
                          updateStepField(
                            idx,
                            'animationType',
                            e.target.value as FeatureSpotlightAnimationType
                          )
                        }
                        options={ANIMATION_TYPE_OPTIONS.map((opt) => ({
                          value: opt.value,
                          label: opt.label,
                        }))}
                      />
                    </div>

                    <Textarea
                      label="Nasıl Kullanılır? (Kısa Açıklama)"
                      rows={2}
                      value={step.description}
                      onChange={(e) => updateStepField(idx, 'description', e.target.value)}
                      placeholder="Kullanıcıya bu özelliğin nerede olduğunu ve nasıl kullanılacağını net anlatın..."
                    />

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <Select
                          label="Hazır Hedef Element Seç"
                          value={
                            TARGET_SELECTOR_PRESETS.some((p) => p.selector === step.targetSelector)
                              ? step.targetSelector
                              : ''
                          }
                          onChange={(e) => {
                            if (e.target.value) {
                              updateStepField(idx, 'targetSelector', e.target.value);
                            }
                          }}
                          options={[
                            { value: '', label: 'Özel seçici gir veya listeden seç...' },
                            ...TARGET_SELECTOR_PRESETS.map((p) => ({
                              value: p.selector,
                              label: `${p.area} — ${p.label}`,
                            })),
                          ]}
                        />
                      </div>

                      <Input
                        label="Hedef CSS / data-tour Seçici"
                        value={step.targetSelector}
                        onChange={(e) => updateStepField(idx, 'targetSelector', e.target.value)}
                        placeholder='[data-tour="story-music-btn"]'
                      />
                    </div>

                    <Input
                      label="Önizleme Görseli / GIF URL (İsteğe Bağlı)"
                      value={step.mediaUrl || ''}
                      onChange={(e) => updateStepField(idx, 'mediaUrl', e.target.value || null)}
                      placeholder="https://... veya /assets/..."
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Builder Actions */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[var(--lg-border)]">
              <Button
                variant="ghost"
                size="md"
                onClick={handlePreviewBuilder}
                leftIcon={<Eye className="w-4 h-4" />}
                className="rounded-full"
              >
                Canlı Önizleme / Test Et
              </Button>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="secondary"
                  size="md"
                  isLoading={saving}
                  onClick={() => handleSave(false)}
                  leftIcon={<Save className="w-4 h-4" />}
                  className="rounded-full"
                >
                  Taslak Kaydet
                </Button>
                <Button
                  variant="primary"
                  size="md"
                  isLoading={saving}
                  onClick={() => handleSave(true)}
                  leftIcon={<Power className="w-4 h-4" />}
                  className="rounded-full"
                >
                  {editingId ? 'Kaydet ve Yayınla' : 'Yayınla / Aktif Et'}
                </Button>
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* Section 3: Existing Feature Announcements List */}
      <Card className="p-5 sm:p-6 rounded-3xl space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-base sm:text-lg font-extrabold text-[var(--md-sys-color-on-surface)]">
            Kayıtlı Özellik Duyuruları
          </h3>
          <span className="text-xs text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
            {announcements.length} kayıt
          </span>
        </div>

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((k) => (
              <Skeleton key={k} className="h-24 w-full rounded-2xl" />
            ))}
          </div>
        ) : announcements.length === 0 ? (
          <EmptyState
            icon={<Compass className="w-8 h-8" />}
            title="Henüz özellik duyurusu oluşturulmadı"
            description="Yukarıdaki hazır şablonlardan birini tek tıkla yükleyerek ilk interaktif rehberinizi hemen yayınlayabilirsiniz."
            action={{
              label: 'Hikaye Müzik Şablonunu Yükle',
              onClick: () => loadTemplateIntoBuilder(FEATURE_TOUR_TEMPLATES[0]),
              icon: <Sparkles className="w-4 h-4" />,
            }}
          />
        ) : (
          <div className="space-y-3">
            {announcements.map((item) => {
              const isBusy = actionLoadingId === item.id;
              const isConfirmingDelete = pendingDeleteId === item.id;

              return (
                <div
                  key={item.id}
                  className="rounded-2xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container)]/40 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                      <span
                        className={cn(
                          'inline-flex items-center gap-1.5 font-bold',
                          item.isActive
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-[var(--md-sys-color-on-surface-variant)]'
                        )}
                      >
                        <span
                          className={cn(
                            'w-2 h-2 rounded-full',
                            item.isActive ? 'bg-emerald-500' : 'bg-slate-400'
                          )}
                        />
                        {item.isActive ? 'Yayında' : 'Pasif'}
                      </span>
                      <span className="text-[var(--md-sys-color-on-surface-variant)]">·</span>
                      <span className="text-[var(--md-sys-color-primary)] font-bold">
                        {item.versionTag}
                      </span>
                      <span className="text-[var(--md-sys-color-on-surface-variant)]">·</span>
                      <span className="text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
                        {item.steps.length} adım
                      </span>
                      <span className="text-[var(--md-sys-color-on-surface-variant)]">·</span>
                      <span className="text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
                        {item.seenCount || 0} kullanıcı gördü
                      </span>
                    </div>

                    <h4 className="text-sm sm:text-base font-extrabold text-[var(--md-sys-color-on-surface)] truncate">
                      {item.title}
                    </h4>

                    {item.steps.length > 0 && (
                      <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] truncate">
                        Adımlar: {item.steps.map((s) => `${s.stepOrder}. ${s.stepTitle}`).join(' → ')}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={isBusy}
                      onClick={() => startPreviewTour(item)}
                      leftIcon={<Play className="w-3.5 h-3.5" />}
                      className="rounded-full"
                    >
                      Canlı Test Et
                    </Button>

                    <Button
                      variant={item.isActive ? 'secondary' : 'primary'}
                      size="sm"
                      isLoading={isBusy}
                      onClick={() => handleToggleActive(item)}
                      leftIcon={<Power className="w-3.5 h-3.5" />}
                      className="rounded-full"
                    >
                      {item.isActive ? 'Pasife Al' : 'Yayınla / Aktif Et'}
                    </Button>

                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={isBusy}
                      onClick={() => loadExistingIntoBuilder(item)}
                      leftIcon={<Edit3 className="w-3.5 h-3.5" />}
                      className="rounded-full"
                    >
                      Düzenle
                    </Button>

                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={isBusy}
                      onClick={() => handleResetSeen(item)}
                      leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
                      className="rounded-full"
                      title="Tüm kullanıcıların görüldü kaydını sıfırla"
                    >
                      Tekrar Göster
                    </Button>

                    {isConfirmingDelete ? (
                      <div className="flex items-center gap-1">
                        <Button
                          variant="danger"
                          size="sm"
                          isLoading={isBusy}
                          onClick={() => handleDelete(item.id)}
                          className="rounded-full"
                        >
                          Silmeyi Onayla
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setPendingDeleteId(null)}
                          className="rounded-full"
                        >
                          İptal
                        </Button>
                      </div>
                    ) : (
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={isBusy}
                        onClick={() => setPendingDeleteId(item.id)}
                        leftIcon={<Trash2 className="w-3.5 h-3.5 text-rose-500" />}
                        className="rounded-full text-rose-500 hover:bg-rose-500/10"
                      >
                        Sil
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
