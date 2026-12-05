import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Megaphone,
  Plus,
  Search,
  Eye,
  Trash2,
  Edit3,
  Upload,
  X,
  RefreshCw,
  Users,
  Sparkles,
  MapPin,
  Layers,
  Send,
  RotateCcw,
  ChevronUp,
  ChevronDown,
  Wand2,
} from 'lucide-react';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { Input } from '../ui/Input';
import { Textarea } from '../ui/Textarea';
import { Select } from '../ui/Select';
import { Modal } from '../ui/Modal';
import { Skeleton } from '../ui/Skeleton';
import { EmptyState } from '../ui/EmptyState';
import { toast } from '../ui/Toast';
import { fetchApi } from '../../lib/api';
import { AnnouncementModalContent, AnnouncementItem } from '../announcement/AnnouncementModalContent';
import {
  FEATURE_ANNOUNCEMENT_TEMPLATES,
  ANIMATION_PRESET_OPTIONS,
  ACCENT_COLOR_OPTIONS,
  type FeatureAnnouncementTemplate,
  type AnnouncementTourMeta,
  type AnnouncementTourStep,
  type AnnouncementAccentColor,
  type FeatureAnimationKey,
} from '../../lib/announcementTemplates';
import { fadeInVariants } from '../../lib/motion';

export interface AdminAnnouncementItem {
  id: number;
  title: string;
  content: string;
  imageUrl?: string | null;
  buttonText?: string | null;
  buttonUrl?: string | null;
  status: 'draft' | 'scheduled' | 'published' | 'archived';
  targetType: 'all' | 'authenticated' | 'specific_role';
  targetRole?: string | null;
  priority: number;
  startsAt?: string | null;
  endsAt?: string | null;
  createdBy?: number | null;
  createdAt: string;
  updatedAt: string;
  viewsCount?: number;
  clicksCount?: number;
  tourMeta?: AnnouncementTourMeta | null;
}

function createBlankTourStep(index: number): AnnouncementTourStep {
  return {
    id: `step-${Date.now()}-${index}`,
    badgeText: `${index + 1}. Adım • Özellik`,
    title: '',
    description: '',
    locationPath: '',
    locationRoute: '/',
    howToSteps: ['İlgili bölüme giriş yap.', 'Yeni aksiyonu dene.'],
    animationKey: 'spotlight',
    accentColor: 'sky',
  };
}

export function AdminAnnouncements() {
  const [items, setItems] = useState<AdminAnnouncementItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [actionLoading, setActionLoading] = useState<number | null>(null);
  const [publishingTemplateId, setPublishingTemplateId] = useState<string | null>(null);
  const [templatesOpen, setTemplatesOpen] = useState(true);

  // Form Modal State
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<AdminAnnouncementItem | null>(null);
  const [formSubmitting, setFormSubmitting] = useState(false);

  // Classic Form fields
  const [formData, setFormData] = useState({
    title: '',
    content: '',
    imageUrl: '',
    buttonText: '',
    buttonUrl: '',
    status: 'draft' as 'draft' | 'scheduled' | 'published' | 'archived',
    targetType: 'all' as 'all' | 'authenticated' | 'specific_role',
    targetRole: 'USER',
    priority: 0,
    startsAt: '',
    endsAt: '',
  });

  // Rich Interactive Tour Builder state
  const [enableTour, setEnableTour] = useState(false);
  const [tourBadgeLabel, setTourBadgeLabel] = useState('YENİ ÖZELLİK TURU');
  const [tourAccentColor, setTourAccentColor] = useState<AnnouncementAccentColor>('sky');
  const [tourTemplateId, setTourTemplateId] = useState<string | undefined>(undefined);
  const [tourSteps, setTourSteps] = useState<AnnouncementTourStep[]>([]);

  // Image Upload state
  const [uploadingImage, setUploadingImage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Preview Modal State
  const [previewItem, setPreviewItem] = useState<AnnouncementItem | null>(null);

  // Delete Modal State
  const [itemToDelete, setItemToDelete] = useState<AdminAnnouncementItem | null>(null);
  const [deleteSubmitting, setDeleteSubmitting] = useState(false);

  // Load announcements
  const loadAnnouncements = async () => {
    setLoading(true);
    try {
      let url = `/admin/announcements?page=${page}&limit=20`;
      if (statusFilter !== 'ALL') {
        url += `&status=${statusFilter}`;
      }
      if (searchQuery.trim()) {
        url += `&q=${encodeURIComponent(searchQuery.trim())}`;
      }

      const res = await fetchApi(url);
      const json = await res.json();
      if (json.success && json.data) {
        setItems(json.data.items || []);
        setTotal(json.data.total || 0);
      } else {
        toast.error(json.error?.message || 'Duyurular yüklenemedi.');
      }
    } catch (err: any) {
      toast.error(err.message || 'Bağlantı hatası.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAnnouncements();
  }, [page, statusFilter]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    loadAnnouncements();
  };

  const resetTourBuilder = () => {
    setEnableTour(false);
    setTourBadgeLabel('YENİ ÖZELLİK TURU');
    setTourAccentColor('sky');
    setTourTemplateId(undefined);
    setTourSteps([createBlankTourStep(0)]);
  };

  // Build current tourMeta from form state
  const buildCurrentTourMeta = (): AnnouncementTourMeta | null => {
    if (!enableTour) return null;

    const cleanedSteps: AnnouncementTourStep[] = tourSteps
      .filter((s) => s.title.trim() || s.description.trim() || s.locationPath.trim())
      .map((step, idx) => ({
        id: step.id || `step-${idx + 1}`,
        badgeText: step.badgeText?.trim() || `${idx + 1}. Adım`,
        title: step.title.trim() || formData.title.trim() || `${idx + 1}. Özellik`,
        description: step.description.trim() || formData.content.trim() || 'Yeni özellik açıklaması.',
        locationPath: step.locationPath.trim() || 'Ana Menü',
        locationRoute: step.locationRoute?.trim() || formData.buttonUrl.trim() || '/',
        howToSteps: (step.howToSteps || []).map((h) => h.trim()).filter(Boolean),
        animationKey: step.animationKey || 'spotlight',
        accentColor: step.accentColor || tourAccentColor,
      }));

    if (cleanedSteps.length === 0) return null;

    return {
      templateId: tourTemplateId,
      badgeLabel: tourBadgeLabel.trim() || 'YENİ ÖZELLİK TURU',
      accentColor: tourAccentColor,
      locationPath: cleanedSteps[0].locationPath,
      locationRoute: cleanedSteps[0].locationRoute,
      animationKey: cleanedSteps[0].animationKey,
      steps: cleanedSteps,
    };
  };

  // Open Create Form (blank or with interactive tour toggled)
  const handleOpenCreate = (withTour: boolean = false) => {
    setEditingItem(null);
    setFormData({
      title: '',
      content: '',
      imageUrl: '',
      buttonText: 'Hemen Dene',
      buttonUrl: '/',
      status: 'published',
      targetType: 'all',
      targetRole: 'USER',
      priority: 5,
      startsAt: '',
      endsAt: '',
    });
    if (withTour) {
      setEnableTour(true);
      setTourBadgeLabel('YENİ ÖZELLİK TURU');
      setTourAccentColor('sky');
      setTourTemplateId('custom_tour');
      setTourSteps([createBlankTourStep(0)]);
    } else {
      resetTourBuilder();
    }
    setIsFormOpen(true);
  };

  // Open Create Form pre-filled from a Ready Feature Template
  const handleApplyTemplateToEditor = (tpl: FeatureAnnouncementTemplate) => {
    setEditingItem(null);
    setFormData({
      title: tpl.title,
      content: tpl.content,
      imageUrl: '',
      buttonText: tpl.buttonText,
      buttonUrl: tpl.buttonUrl,
      status: 'published',
      targetType: 'all',
      targetRole: 'USER',
      priority: tpl.priority,
      startsAt: '',
      endsAt: '',
    });

    setEnableTour(true);
    setTourBadgeLabel(tpl.tourMeta.badgeLabel || 'YENİ ÖZELLİK TURU');
    setTourAccentColor(tpl.tourMeta.accentColor || 'sky');
    setTourTemplateId(tpl.id);
    setTourSteps(
      (tpl.tourMeta.steps || []).map((step, idx) => ({
        ...step,
        id: step.id || `${tpl.id}-step-${idx + 1}`,
        howToSteps: [...(step.howToSteps || [])],
      }))
    );
    setIsFormOpen(true);
  };

  // One-click publish directly from a feature template
  const handleQuickPublishTemplate = async (tpl: FeatureAnnouncementTemplate) => {
    setPublishingTemplateId(tpl.id);
    try {
      const res = await fetchApi('/admin/announcements', {
        method: 'POST',
        data: {
          title: tpl.title,
          content: tpl.content,
          imageUrl: null,
          buttonText: tpl.buttonText,
          buttonUrl: tpl.buttonUrl,
          status: 'published',
          targetType: 'all',
          targetRole: null,
          priority: tpl.priority,
          tourMeta: tpl.tourMeta,
        },
      });
      const json = await res.json();
      if (json.success) {
        toast.success(`"${tpl.name}" tüm kullanıcılar için yayına alındı!`);
        window.dispatchEvent(new CustomEvent('announcements_refresh'));
        loadAnnouncements();
      } else {
        toast.error(json.error?.message || 'Şablon yayınlanamadı.');
      }
    } catch (err: any) {
      toast.error(err.message || 'Bağlantı hatası.');
    } finally {
      setPublishingTemplateId(null);
    }
  };

  // Open Edit Form
  const handleOpenEdit = (item: AdminAnnouncementItem) => {
    setEditingItem(item);

    const formatForInput = (d?: string | null) => {
      if (!d) return '';
      try {
        const date = new Date(d);
        const pad = (n: number) => n.toString().padStart(2, '0');
        return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
      } catch {
        return '';
      }
    };

    setFormData({
      title: item.title,
      content: item.content,
      imageUrl: item.imageUrl || '',
      buttonText: item.buttonText || '',
      buttonUrl: item.buttonUrl || '',
      status: item.status,
      targetType: item.targetType,
      targetRole: item.targetRole || 'USER',
      priority: item.priority || 0,
      startsAt: formatForInput(item.startsAt),
      endsAt: formatForInput(item.endsAt),
    });

    if (item.tourMeta && (item.tourMeta.steps?.length || item.tourMeta.locationPath || item.tourMeta.animationKey)) {
      setEnableTour(true);
      setTourBadgeLabel(item.tourMeta.badgeLabel || 'YENİ ÖZELLİK TURU');
      setTourAccentColor(item.tourMeta.accentColor || 'sky');
      setTourTemplateId(item.tourMeta.templateId);
      if (item.tourMeta.steps && item.tourMeta.steps.length > 0) {
        setTourSteps(
          item.tourMeta.steps.map((s, idx) => ({
            ...s,
            id: s.id || `step-${idx + 1}`,
            howToSteps: [...(s.howToSteps || [])],
          }))
        );
      } else {
        setTourSteps([
          {
            id: 'step-1',
            badgeText: '1. Adım',
            title: item.title,
            description: item.content,
            locationPath: item.tourMeta.locationPath || 'Ana Menü',
            locationRoute: item.tourMeta.locationRoute || item.buttonUrl || '/',
            howToSteps: item.tourMeta.howToSteps || [],
            animationKey: item.tourMeta.animationKey || 'spotlight',
            accentColor: item.tourMeta.accentColor || 'sky',
          },
        ]);
      }
    } else {
      resetTourBuilder();
    }

    setIsFormOpen(true);
  };

  // Tour Step mutation helpers
  const updateTourStep = (index: number, patch: Partial<AnnouncementTourStep>) => {
    setTourSteps((prev) => prev.map((step, i) => (i === index ? { ...step, ...patch } : step)));
  };

  const addTourStep = () => {
    if (tourSteps.length >= 8) {
      toast.error('Bir özellik turunda en fazla 8 adım olabilir.');
      return;
    }
    setTourSteps((prev) => [...prev, createBlankTourStep(prev.length)]);
  };

  const removeTourStep = (index: number) => {
    if (tourSteps.length <= 1) {
      toast.error('En az 1 tur adımı kalmalıdır.');
      return;
    }
    setTourSteps((prev) => prev.filter((_, i) => i !== index));
  };

  const moveTourStep = (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= tourSteps.length) return;
    setTourSteps((prev) => {
      const copy = [...prev];
      const temp = copy[index];
      copy[index] = copy[targetIndex];
      copy[targetIndex] = temp;
      return copy;
    });
  };

  // Handle Image Upload
  const handleImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)) {
      toast.error('Lütfen geçerli bir görsel formatı seçin (JPEG, PNG, WebP).');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error('Görsel boyutu en fazla 5MB olabilir.');
      return;
    }

    setUploadingImage(true);
    try {
      const uploadData = new FormData();
      uploadData.append('file', file);

      const res = await fetchApi('/media/upload', {
        method: 'POST',
        data: uploadData,
      });

      const json = await res.json();
      if (json.success && json.data?.url) {
        setFormData((prev) => ({ ...prev, imageUrl: json.data.url }));
        toast.success('Görsel başarıyla yüklendi.');
      } else {
        toast.error(json.error?.message || 'Görsel yüklenemedi.');
      }
    } catch (err: any) {
      toast.error(err.message || 'Görsel yükleme sırasında bağlantı hatası oluştu.');
    } finally {
      setUploadingImage(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  // Submit Create or Edit Form
  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title.trim()) {
      toast.error('Duyuru başlığı boş bırakılamaz.');
      return;
    }
    if (!formData.content.trim()) {
      toast.error('Duyuru açıklaması boş bırakılamaz.');
      return;
    }

    if (enableTour) {
      const invalidStep = tourSteps.find(
        (s) => !s.title.trim() || !s.description.trim() || !s.locationPath.trim()
      );
      if (invalidStep) {
        toast.error('Lütfen tüm tur adımlarının başlık, açıklama ve "Sayfada Nerede?" alanlarını doldurun.');
        return;
      }
    }

    setFormSubmitting(true);
    try {
      const builtTourMeta = buildCurrentTourMeta();
      const payload = {
        title: formData.title.trim(),
        content: formData.content.trim(),
        imageUrl: formData.imageUrl.trim() || null,
        buttonText: formData.buttonText.trim() || null,
        buttonUrl: formData.buttonUrl.trim() || null,
        status: formData.status,
        targetType: formData.targetType,
        targetRole: formData.targetType === 'specific_role' ? formData.targetRole : null,
        priority: Number(formData.priority) || 0,
        startsAt: formData.startsAt ? new Date(formData.startsAt).toISOString() : null,
        endsAt: formData.endsAt ? new Date(formData.endsAt).toISOString() : null,
        tourMeta: builtTourMeta,
      };

      let res;
      if (editingItem) {
        res = await fetchApi(`/admin/announcements/${editingItem.id}`, {
          method: 'PUT',
          data: payload,
        });
      } else {
        res = await fetchApi('/admin/announcements', {
          method: 'POST',
          data: payload,
        });
      }

      const json = await res.json();
      if (json.success) {
        toast.success(editingItem ? 'Duyuru güncellendi.' : 'Yeni duyuru oluşturuldu.');
        setIsFormOpen(false);
        if (payload.status === 'published') {
          window.dispatchEvent(new CustomEvent('announcements_refresh'));
        }
        loadAnnouncements();
      } else {
        toast.error(json.error?.message || 'İşlem başarısız oldu.');
      }
    } catch (err: any) {
      toast.error(err.message || 'Bir hata oluştu.');
    } finally {
      setFormSubmitting(false);
    }
  };

  // Fast Publish Action
  const handlePublishNow = async (id: number) => {
    setActionLoading(id);
    try {
      const res = await fetchApi(`/admin/announcements/${id}/publish`, { method: 'POST' });
      const json = await res.json();
      if (json.success) {
        toast.success('Duyuru hemen yayına alındı.');
        window.dispatchEvent(new CustomEvent('announcements_refresh'));
        loadAnnouncements();
      } else {
        toast.error(json.error?.message || 'Yayına alınamadı.');
      }
    } catch (err: any) {
      toast.error(err.message || 'Bağlantı hatası.');
    } finally {
      setActionLoading(null);
    }
  };

  // Republish to ALL users (resets seen logs)
  const handleRepublishAll = async (id: number) => {
    setActionLoading(id);
    try {
      const res = await fetchApi(`/admin/announcements/${id}/republish-all`, { method: 'POST' });
      const json = await res.json();
      if (json.success) {
        toast.success('Duyuru tüm kullanıcılara tekrar gösterilmek üzere sıfırlandı ve yayınlandı.');
        window.dispatchEvent(new CustomEvent('announcements_refresh'));
        loadAnnouncements();
      } else {
        toast.error(json.error?.message || 'Yeniden yayınlanamadı.');
      }
    } catch (err: any) {
      toast.error(err.message || 'Bağlantı hatası.');
    } finally {
      setActionLoading(null);
    }
  };

  // Fast Archive Action
  const handleArchive = async (id: number) => {
    setActionLoading(id);
    try {
      const res = await fetchApi(`/admin/announcements/${id}/archive`, { method: 'POST' });
      const json = await res.json();
      if (json.success) {
        toast.success('Duyuru arşivlendi.');
        loadAnnouncements();
      } else {
        toast.error(json.error?.message || 'Arşivlenemedi.');
      }
    } catch (err: any) {
      toast.error(err.message || 'Bağlantı hatası.');
    } finally {
      setActionLoading(null);
    }
  };

  // Handle Delete Confirmation
  const handleDeleteConfirm = async () => {
    if (!itemToDelete) return;
    setDeleteSubmitting(true);
    try {
      const res = await fetchApi(`/admin/announcements/${itemToDelete.id}`, {
        method: 'DELETE',
      });
      const json = await res.json();
      if (json.success) {
        toast.success('Duyuru ve ilişkili istatistikler başarıyla silindi.');
        setItemToDelete(null);
        loadAnnouncements();
      } else {
        toast.error(json.error?.message || 'Silinemedi.');
      }
    } catch (err: any) {
      toast.error(err.message || 'Bağlantı hatası.');
    } finally {
      setDeleteSubmitting(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'published':
        return <Badge variant="success" dot>Yayında</Badge>;
      case 'scheduled':
        return <Badge variant="warning" dot>Zamanlandı</Badge>;
      case 'archived':
        return <Badge variant="neutral">Arşivlendi</Badge>;
      case 'draft':
      default:
        return <Badge variant="default">Taslak</Badge>;
    }
  };

  const getAudienceLabel = (type: string, role?: string | null) => {
    switch (type) {
      case 'authenticated':
        return 'Giriş Yapan Üyeler';
      case 'specific_role':
        return `Rol: ${role || 'Bilinmiyor'}`;
      case 'all':
      default:
        return 'Tüm Kullanıcılar';
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner / Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-slate-900 dark:text-slate-100 tracking-tight flex items-center gap-2.5">
            <Megaphone className="w-6 h-6 text-blue-600 dark:text-blue-400" />
            <span>Duyuru Stüdyosu & Özellik Turları</span>
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 font-medium mt-1">
            Hazır animasyonlu özellik duyuru şablonlarını tek tıkla gönderin veya yeni özellikler için adım adım rehber popup oluşturun.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <Button
            variant="outline"
            size="md"
            onClick={loadAnnouncements}
            disabled={loading}
            leftIcon={<RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />}
          >
            Yenile
          </Button>

          <Button
            variant="secondary"
            size="md"
            onClick={() => handleOpenCreate(true)}
            leftIcon={<Wand2 className="w-4 h-4 text-sky-500" />}
          >
            Yeni Özellik Turu
          </Button>

          <Button
            variant="primary"
            size="md"
            onClick={() => handleOpenCreate(false)}
            leftIcon={<Plus className="w-4 h-4" />}
            className="shadow-sm"
          >
            Klasik Duyuru
          </Button>
        </div>
      </div>

      {/* READY FEATURE ANNOUNCEMENT TEMPLATES STUDIO */}
      <Card className="p-4 sm:p-5 border-sky-200/80 dark:border-sky-500/20 bg-gradient-to-br from-sky-50/70 via-white to-indigo-50/40 dark:from-[#0A1322] dark:via-[#090F1A] dark:to-[#0C1120]">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-sky-500/15 border border-sky-500/25 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-slate-100">
                  Hazır Yeni Özellik Duyuru Şablonları
                </h3>
                <Badge variant="primary" size="sm">
                  {FEATURE_ANNOUNCEMENT_TEMPLATES.length} Şablon
                </Badge>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Animasyonlu konum rehberi ("Sayfada Nerede?") ve adım adım kullanım kılavuzu içeren modern popup şablonları.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setTemplatesOpen((prev) => !prev)}
            className="px-3 py-1.5 rounded-xl bg-white dark:bg-white/[0.06] border border-slate-200 dark:border-white/[0.1] text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.1] transition-colors shrink-0"
          >
            {templatesOpen ? 'Gizle' : 'Şablonları Aç'}
          </button>
        </div>

        <AnimatePresence initial={false}>
          {templatesOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5 pt-4">
                {FEATURE_ANNOUNCEMENT_TEMPLATES.map((tpl) => {
                  const stepsCount = tpl.tourMeta.steps?.length || 1;
                  const isPublishing = publishingTemplateId === tpl.id;
                  return (
                    <div
                      key={tpl.id}
                      className="rounded-2xl bg-white/95 dark:bg-[#0D1422] border border-slate-200/90 dark:border-white/[0.08] p-4 flex flex-col justify-between gap-3 shadow-xs hover:border-sky-400/50 transition-all"
                    >
                      <div className="space-y-2 text-left">
                        <div className="flex items-center justify-between gap-2">
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-white/[0.06] text-[10.5px] font-bold text-slate-600 dark:text-slate-300">
                            {tpl.category}
                          </span>
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-500/20 text-[10.5px] font-bold">
                            <Layers className="w-3 h-3" />
                            {stepsCount} Adımlı Tur
                          </span>
                        </div>

                        <h4 className="text-sm font-extrabold text-slate-900 dark:text-slate-100 leading-snug">
                          {tpl.name}
                        </h4>

                        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed line-clamp-2">
                          {tpl.summary}
                        </p>

                        {tpl.tourMeta.locationPath && (
                          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 pt-0.5">
                            <MapPin className="w-3 h-3 shrink-0" />
                            <span className="truncate">{tpl.tourMeta.locationPath}</span>
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 pt-2 border-t border-slate-100 dark:border-white/[0.06]">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            setPreviewItem({
                              title: tpl.title,
                              content: tpl.content,
                              buttonText: tpl.buttonText,
                              buttonUrl: tpl.buttonUrl,
                              tourMeta: tpl.tourMeta,
                            })
                          }
                          leftIcon={<Eye className="w-3.5 h-3.5" />}
                          className="text-xs px-2.5"
                        >
                          Önizle
                        </Button>

                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => handleApplyTemplateToEditor(tpl)}
                          leftIcon={<Edit3 className="w-3.5 h-3.5" />}
                          className="text-xs px-2.5"
                        >
                          Düzenle
                        </Button>

                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          disabled={isPublishing}
                          onClick={() => handleQuickPublishTemplate(tpl)}
                          leftIcon={<Send className="w-3.5 h-3.5" />}
                          className="ml-auto text-xs px-2.5"
                        >
                          {isPublishing ? 'Gönderiliyor...' : 'Yayınla'}
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </Card>

      {/* Filter and Search Bar */}
      <Card className="p-4 sm:p-5 border-slate-200 dark:border-white/[0.08]">
        <div className="flex flex-col lg:flex-row gap-4 lg:items-center justify-between">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-2 lg:pb-0 scrollbar-none">
            {[
              { id: 'ALL', label: 'Tümü' },
              { id: 'published', label: 'Yayında' },
              { id: 'scheduled', label: 'Zamanlandı' },
              { id: 'draft', label: 'Taslak' },
              { id: 'archived', label: 'Arşivlendi' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setStatusFilter(tab.id);
                  setPage(1);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                  statusFilter === tab.id
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-slate-100 dark:bg-white/[0.06] text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/[0.1]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <form onSubmit={handleSearch} className="flex items-center gap-2 max-w-md w-full">
            <Input
              type="text"
              placeholder="Duyuru başlığı veya içerik ara..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full text-xs"
            />
            <Button type="submit" variant="secondary" size="md">
              <Search className="w-4 h-4" />
            </Button>
          </form>
        </div>
      </Card>

      {/* Announcements List */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <Card key={n} className="p-5 space-y-4">
              <div className="flex justify-between items-start">
                <Skeleton className="h-6 w-3/4 rounded-md" />
                <Skeleton className="h-5 w-16 rounded-full" />
              </div>
              <Skeleton className="h-16 w-full rounded-lg" />
              <div className="flex justify-between pt-2">
                <Skeleton className="h-4 w-24 rounded" />
                <Skeleton className="h-8 w-28 rounded-lg" />
              </div>
            </Card>
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          title="Duyuru Bulunamadı"
          description={
            searchQuery
              ? `"${searchQuery}" aramasıyla eşleşen duyuru bulunamadı.`
              : 'Henüz kayıtlı duyuru yok. Yukarıdaki hazır özellik şablonlarından birini hemen yayınlayabilir veya yeni bir tur oluşturabilirsiniz.'
          }
          action={{
            label: 'Özellik Turu Oluştur',
            onClick: () => handleOpenCreate(true),
          }}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {items.map((item) => {
            const views = item.viewsCount || 0;
            const clicks = item.clicksCount || 0;
            const ctr = views > 0 ? ((clicks / views) * 100).toFixed(1) : '0';
            const tourStepsCount = item.tourMeta?.steps?.length || (item.tourMeta ? 1 : 0);

            return (
              <motion.div
                key={item.id}
                variants={fadeInVariants}
                initial="hidden"
                animate="visible"
              >
                <Card className="h-full flex flex-col justify-between overflow-hidden border-slate-200 dark:border-white/[0.08] hover:border-slate-300 dark:hover:border-white/[0.15] transition-all">
                  <div>
                    {item.imageUrl && (
                      <div className="w-full h-36 bg-slate-100 dark:bg-slate-900 overflow-hidden relative border-b border-slate-100 dark:border-white/[0.06]">
                        <img
                          src={item.imageUrl}
                          alt={item.title}
                          className="w-full h-full object-cover"
                          loading="lazy"
                        />
                        <div className="absolute top-2.5 right-2.5">
                          {getStatusBadge(item.status)}
                        </div>
                      </div>
                    )}

                    <div className="p-5 space-y-3 text-left">
                      {!item.imageUrl && (
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            {getStatusBadge(item.status)}
                            {tourStepsCount > 0 && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-500/20 text-[11px] font-bold">
                                <Sparkles className="w-3 h-3" />
                                {tourStepsCount} Adımlı Animasyonlu Tur
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] font-semibold text-slate-400">
                            ID: #{item.id}
                          </span>
                        </div>
                      )}

                      <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 tracking-tight line-clamp-1">
                        {item.title}
                      </h3>

                      <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed line-clamp-2">
                        {item.content}
                      </p>

                      {item.tourMeta?.locationPath && (
                        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                          <MapPin className="w-3 h-3 shrink-0" />
                          <span className="truncate">{item.tourMeta.locationPath}</span>
                        </div>
                      )}

                      {/* Meta Tags */}
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-white/[0.06] text-[11px] font-medium text-slate-600 dark:text-slate-300">
                          <Users className="w-3 h-3 text-slate-400" />
                          {getAudienceLabel(item.targetType, item.targetRole)}
                        </span>

                        {item.priority > 0 && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 text-[11px] font-semibold border border-amber-200/60 dark:border-amber-900/30">
                            Öncelik: +{item.priority}
                          </span>
                        )}

                        {item.buttonText && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 text-[11px] font-medium border border-blue-100 dark:border-blue-900/30">
                            Buton: {item.buttonText}
                          </span>
                        )}
                      </div>

                      {/* Metrics Box */}
                      <div className="grid grid-cols-3 gap-2 p-2.5 rounded-2xl bg-slate-50 dark:bg-[#0C121E] border border-slate-100 dark:border-white/[0.04] text-center">
                        <div>
                          <span className="text-[10px] font-medium text-slate-400 uppercase tracking-wider block">
                            Görüntüleme
                          </span>
                          <span className="text-sm font-bold text-slate-800 dark:text-slate-200">
                            {views}
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] font-medium text-slate-400 uppercase tracking-wider block">
                            Tıklanma (CTA)
                          </span>
                          <span className="text-sm font-bold text-slate-800 dark:text-slate-200">
                            {clicks}
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] font-medium text-slate-400 uppercase tracking-wider block">
                            CTR (%)
                          </span>
                          <span className="text-sm font-bold text-blue-600 dark:text-blue-400">
                            %{ctr}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Card Footer Actions */}
                  <div className="px-4 py-3 bg-slate-50/60 dark:bg-white/[0.02] border-t border-slate-100 dark:border-white/[0.06] flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setPreviewItem(item)}
                        leftIcon={<Eye className="w-3.5 h-3.5" />}
                        className="text-xs"
                      >
                        Önizle
                      </Button>

                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleOpenEdit(item)}
                        leftIcon={<Edit3 className="w-3.5 h-3.5" />}
                        className="text-xs"
                      >
                        Düzenle
                      </Button>
                    </div>

                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={actionLoading === item.id}
                        onClick={() => handleRepublishAll(item.id)}
                        title="Görüntülenme geçmişini sıfırlar ve tüm kullanıcılara tekrar gösterir"
                        leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
                        className="text-xs text-sky-600 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/30"
                      >
                        Yeniden Göster
                      </Button>

                      {item.status !== 'published' ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={actionLoading === item.id}
                          onClick={() => handlePublishNow(item.id)}
                          className="text-xs text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
                        >
                          Yayına Al
                        </Button>
                      ) : (
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={actionLoading === item.id}
                          onClick={() => handleArchive(item.id)}
                          className="text-xs text-slate-500 hover:text-slate-700 dark:hover:text-slate-200"
                        >
                          Arşivle
                        </Button>
                      )}

                      <button
                        type="button"
                        onClick={() => setItemToDelete(item)}
                        aria-label="Duyuruyu Sil"
                        className="w-8 h-8 rounded-xl flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </Card>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {total > 20 && (
        <div className="flex items-center justify-between pt-4">
          <span className="text-xs text-slate-500">
            Toplam {total} duyuru içinden {(page - 1) * 20 + 1}-{Math.min(page * 20, total)} arası
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Önceki
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page * 20 >= total}
              onClick={() => setPage((p) => p + 1)}
            >
              Sonraki
            </Button>
          </div>
        </div>
      )}

      {/* CREATE / EDIT MODAL WITH INTERACTIVE TOUR BUILDER */}
      <Modal
        isOpen={isFormOpen}
        onClose={() => !formSubmitting && setIsFormOpen(false)}
        title={editingItem ? 'Duyuruyu Düzenle' : 'Yeni Duyuru / Özellik Turu Oluştur'}
        description="Klasik duyuru veya adım adım animasyonlu özellik rehberi yapılandırın."
        size="xl"
      >
        <form onSubmit={handleFormSubmit} className="space-y-4 pt-1">
          {/* Interactive Tour Toggle Banner */}
          <div className="p-3.5 rounded-2xl bg-sky-500/10 border border-sky-500/25 flex items-center justify-between gap-3">
            <div className="text-left">
              <div className="text-xs sm:text-sm font-black text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-sky-500" />
                <span>Animasyonlu Çok Adımlı Özellik Turu</span>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                Açıldığında popup içinde animasyon sahnesi, "Sayfada Nerede?" kutusu ve "Sıradaki →" adım geçişi aktif olur.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                const next = !enableTour;
                setEnableTour(next);
                if (next && tourSteps.length === 0) {
                  setTourSteps([createBlankTourStep(0)]);
                }
              }}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition-all shrink-0 ${
                enableTour
                  ? 'bg-sky-500 text-slate-950 shadow-sm'
                  : 'bg-white dark:bg-white/[0.08] text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-white/[0.12]'
              }`}
            >
              {enableTour ? 'Tur Aktif ✓' : 'Turu Etkinleştir'}
            </button>
          </div>

          {/* Title */}
          <Input
            label="Ana Duyuru Başlığı"
            placeholder="Örn: Yeni Nesil Hikâye Stüdyosu Yayında!"
            value={formData.title}
            onChange={(e) => setFormData({ ...formData, title: e.target.value })}
            required
            maxLength={255}
          />

          {/* Content */}
          <Textarea
            label="Özet Duyuru Açıklaması"
            placeholder="Duyuru özetini buraya yazın..."
            rows={3}
            value={formData.content}
            onChange={(e) => setFormData({ ...formData, content: e.target.value })}
            required
          />

          {/* INTERACTIVE TOUR STEPS BUILDER */}
          {enableTour && (
            <div className="space-y-3 p-4 rounded-2xl bg-slate-50/90 dark:bg-[#0B1220] border border-slate-200 dark:border-white/[0.08] text-left">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-black uppercase tracking-wider text-sky-600 dark:text-sky-400 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5" />
                  <span>İnteraktif Tur Adımları ({tourSteps.length})</span>
                </div>

                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={addTourStep}
                  leftIcon={<Plus className="w-3.5 h-3.5" />}
                  className="text-xs"
                >
                  Adım Ekle
                </Button>
              </div>

              {/* Global Tour Badge & Accent */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  label="Tur Üst Rozeti"
                  placeholder="Örn: YENİ ÖZELLİK TURU"
                  value={tourBadgeLabel}
                  onChange={(e) => setTourBadgeLabel(e.target.value)}
                />

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Varsayılan Tema Rengi
                  </label>
                  <div className="flex items-center gap-2 pt-1">
                    {ACCENT_COLOR_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        title={opt.label}
                        onClick={() => setTourAccentColor(opt.value)}
                        className={`w-7 h-7 rounded-full ${opt.swatchClass} transition-transform ${
                          tourAccentColor === opt.value
                            ? 'ring-2 ring-offset-2 ring-slate-900 dark:ring-white scale-110'
                            : 'opacity-70 hover:opacity-100'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </div>

              {/* Individual Step Cards */}
              <div className="space-y-3 pt-1">
                {tourSteps.map((step, idx) => (
                  <div
                    key={step.id}
                    className="p-3.5 rounded-2xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-white/[0.08] space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
                        {idx + 1}. Adım Kartı
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => moveTourStep(idx, -1)}
                          disabled={idx === 0}
                          className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white disabled:opacity-30"
                          title="Yukarı Taşı"
                        >
                          <ChevronUp className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveTourStep(idx, 1)}
                          disabled={idx === tourSteps.length - 1}
                          className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white disabled:opacity-30"
                          title="Aşağı Taşı"
                        >
                          <ChevronDown className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeTourStep(idx)}
                          className="p-1 rounded-lg text-rose-400 hover:text-rose-600"
                          title="Adımı Kaldır"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <Input
                        label="Adım Rozeti"
                        placeholder="Örn: 1. Adım • Tasarım"
                        value={step.badgeText || ''}
                        onChange={(e) => updateTourStep(idx, { badgeText: e.target.value })}
                      />
                      <Select
                        label="Animasyon Sahnesi"
                        value={step.animationKey}
                        onChange={(e) =>
                          updateTourStep(idx, {
                            animationKey: e.target.value as FeatureAnimationKey,
                          })
                        }
                        options={ANIMATION_PRESET_OPTIONS.map((opt) => ({
                          value: opt.value,
                          label: opt.label,
                        }))}
                      />
                    </div>

                    <Input
                      label="Adım Başlığı"
                      placeholder="Örn: Tam Ekran 9:16 Hikâye Editörü"
                      value={step.title}
                      onChange={(e) => updateTourStep(idx, { title: e.target.value })}
                    />

                    <Textarea
                      label="Adım Açıklaması"
                      placeholder="Bu adımda özelliğin ne yaptığını anlatın..."
                      rows={2}
                      value={step.description}
                      onChange={(e) => updateTourStep(idx, { description: e.target.value })}
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <Input
                        label="Sayfada Nerede? (Konum Açıklaması)"
                        placeholder="Örn: Ana Sayfa Üst Şerit → 'Hikayen (+)'"
                        value={step.locationPath}
                        onChange={(e) => updateTourStep(idx, { locationPath: e.target.value })}
                      />
                      <Input
                        label="Hızlı Geçiş Sayfa Yolu (Opsiyonel)"
                        placeholder="Örn: / veya /settings?tab=child-safety"
                        value={step.locationRoute || ''}
                        onChange={(e) => updateTourStep(idx, { locationRoute: e.target.value })}
                      />
                    </div>

                    <Textarea
                      label="Nasıl Kullanılır? (Her satıra 1 adım yazın)"
                      placeholder={'Ana sayfadaki butona dokun.\nSağ menüden aracını seç.\nYayınla butonuna bas.'}
                      rows={3}
                      value={(step.howToSteps || []).join('\n')}
                      onChange={(e) =>
                        updateTourStep(idx, {
                          howToSteps: e.target.value.split('\n'),
                        })
                      }
                    />

                    <div className="flex items-center justify-between pt-1">
                      <span className="text-[11px] font-semibold text-slate-500">
                        Adım Rengi:
                      </span>
                      <div className="flex items-center gap-1.5">
                        {ACCENT_COLOR_OPTIONS.map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => updateTourStep(idx, { accentColor: opt.value })}
                            className={`w-5 h-5 rounded-full ${opt.swatchClass} ${
                              (step.accentColor || tourAccentColor) === opt.value
                                ? 'ring-2 ring-offset-1 ring-slate-900 dark:ring-white'
                                : 'opacity-60 hover:opacity-100'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Classic Image Upload Area (when tour mode is off) */}
          {!enableTour && (
            <div className="space-y-1.5 text-left">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Duyuru Görseli (Opsiyonel)
              </label>

              {formData.imageUrl ? (
                <div className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-white/[0.08] aspect-video max-h-48 bg-slate-100 dark:bg-slate-900 group">
                  <img
                    src={formData.imageUrl}
                    alt="Duyuru önizleme"
                    className="w-full h-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, imageUrl: '' })}
                    className="absolute top-2 right-2 p-1.5 rounded-full bg-slate-950/70 hover:bg-slate-950 text-white transition-all shadow-sm"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleImageFileChange}
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    className="hidden"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="md"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploadingImage}
                    leftIcon={
                      uploadingImage ? (
                        <RefreshCw className="w-4 h-4 animate-spin" />
                      ) : (
                        <Upload className="w-4 h-4" />
                      )
                    }
                    className="w-full sm:w-auto"
                  >
                    {uploadingImage ? 'Yükleniyor...' : 'Görsel Yükle (Max 5MB)'}
                  </Button>

                  <Input
                    type="url"
                    placeholder="Veya görsel URL'si yapıştırın (https://...)"
                    value={formData.imageUrl}
                    onChange={(e) => setFormData({ ...formData, imageUrl: e.target.value })}
                    className="flex-1 text-xs"
                  />
                </div>
              )}
            </div>
          )}

          {/* Button CTA settings */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <Input
              label="Son Adım Buton Metni (CTA)"
              placeholder="Örn: Hemen Dene"
              value={formData.buttonText}
              onChange={(e) => setFormData({ ...formData, buttonText: e.target.value })}
            />

            <Input
              label="Son Adım Hedef Sayfa / URL"
              placeholder="Örn: /explore veya https://..."
              value={formData.buttonUrl}
              onChange={(e) => setFormData({ ...formData, buttonUrl: e.target.value })}
            />
          </div>

          {/* Target Audience & Priority */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Select
              label="Hedef Kitle"
              value={formData.targetType}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  targetType: e.target.value as 'all' | 'authenticated' | 'specific_role',
                })
              }
              options={[
                { value: 'all', label: 'Tüm Kullanıcılar' },
                { value: 'authenticated', label: 'Yalnızca Üyeler' },
                { value: 'specific_role', label: 'Belirli Rol' },
              ]}
            />

            {formData.targetType === 'specific_role' ? (
              <Select
                label="Hedef Rol"
                value={formData.targetRole}
                onChange={(e) => setFormData({ ...formData, targetRole: e.target.value })}
                options={[
                  { value: 'USER', label: 'Kullanıcı (USER)' },
                  { value: 'MODERATOR', label: 'Moderatör (MODERATOR)' },
                  { value: 'ADMIN', label: 'Yönetici (ADMIN)' },
                ]}
              />
            ) : (
              <Input
                label="Öncelik Puanı (0-100)"
                type="number"
                min={0}
                max={100}
                value={formData.priority}
                onChange={(e) =>
                  setFormData({ ...formData, priority: parseInt(e.target.value, 10) || 0 })
                }
              />
            )}

            <Select
              label="Yayın Durumu"
              value={formData.status}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  status: e.target.value as 'draft' | 'scheduled' | 'published' | 'archived',
                })
              }
              options={[
                { value: 'published', label: 'Hemen Yayına Al' },
                { value: 'scheduled', label: 'Zamanlandı' },
                { value: 'draft', label: 'Taslak Olarak Kaydet' },
                { value: 'archived', label: 'Arşivlendi' },
              ]}
            />
          </div>

          {/* Timing (Starts At / Ends At) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Yayın Başlangıç Tarihi (Opsiyonel)"
              type="datetime-local"
              value={formData.startsAt}
              onChange={(e) => setFormData({ ...formData, startsAt: e.target.value })}
            />

            <Input
              label="Yayın Bitiş Tarihi (Opsiyonel)"
              type="datetime-local"
              value={formData.endsAt}
              onChange={(e) => setFormData({ ...formData, endsAt: e.target.value })}
            />
          </div>

          {/* Modal Actions */}
          <div className="flex items-center justify-between pt-4 border-t border-slate-100 dark:border-white/[0.08]">
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={() => {
                setPreviewItem({
                  title: formData.title || 'Örnek Özellik Başlığı',
                  content: formData.content || 'Örnek duyuru metni burada görüntülenecektir.',
                  imageUrl: formData.imageUrl || null,
                  buttonText: formData.buttonText || null,
                  buttonUrl: formData.buttonUrl || null,
                  tourMeta: buildCurrentTourMeta(),
                });
              }}
              leftIcon={<Eye className="w-4 h-4" />}
            >
              Canlı Önizle
            </Button>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                size="md"
                disabled={formSubmitting}
                onClick={() => setIsFormOpen(false)}
              >
                İptal
              </Button>

              <Button
                type="submit"
                variant="primary"
                size="md"
                disabled={formSubmitting}
                className="min-w-28"
              >
                {formSubmitting
                  ? 'Kaydediliyor...'
                  : editingItem
                  ? 'Güncelle'
                  : 'Oluştur'}
              </Button>
            </div>
          </div>
        </form>
      </Modal>

      {/* PREVIEW MODAL (Above form Modal z-[10000]) */}
      <AnimatePresence>
        {previewItem && (
          <div className="fixed inset-0 z-[10050] flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
            <div
              className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs"
              onClick={() => setPreviewItem(null)}
            />
            <div className="relative z-10 w-full max-w-[460px] my-auto">
              <AnnouncementModalContent
                announcement={previewItem}
                onClose={() => setPreviewItem(null)}
                isPreview={true}
              />
            </div>
          </div>
        )}
      </AnimatePresence>

      {/* DELETE CONFIRMATION MODAL */}
      <Modal
        isOpen={Boolean(itemToDelete)}
        onClose={() => !deleteSubmitting && setItemToDelete(null)}
        title="Duyuruyu Sil"
        size="sm"
      >
        <div className="space-y-4 pt-1">
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            <strong>"{itemToDelete?.title}"</strong> başlıklı duyuruyu silmek istediğinizden emin misiniz? Bu işlem geri alınamaz ve duyuruya ait tüm görüntülenme/tıklanma kayıtları da kaldırılacaktır.
          </p>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              variant="outline"
              size="md"
              disabled={deleteSubmitting}
              onClick={() => setItemToDelete(null)}
            >
              Vazgeç
            </Button>
            <Button
              variant="danger"
              size="md"
              disabled={deleteSubmitting}
              onClick={handleDeleteConfirm}
            >
              {deleteSubmitting ? 'Siliniyor...' : 'Evet, Kalıcı Olarak Sil'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
