import React, { useCallback, useEffect, useState } from "react";
import {
  History,
  Search,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  Lock,
} from "lucide-react";
import { adminApi } from "./adminApi";
import type { AuditLogItem } from "./types";

export function AuditLogSection() {
  const [items, setItems] = useState<AuditLogItem[]>([]);
  const [availableActions, setAvailableActions] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  const [q, setQ] = useState("");
  const [actionFilter, setActionFilter] = useState("");
  const [ipFilter, setIpFilter] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [expandedId, setExpandedId] = useState<number | null>(null);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.getAuditLogs({
        page,
        limit: 30,
        q: q.trim() || undefined,
        action: actionFilter || undefined,
        ip: ipFilter.trim() || undefined,
        from: fromDate || undefined,
        to: toDate || undefined,
      });
      if (res.success && res.data) {
        setItems(res.data.items);
        setTotal(res.data.total);
        setTotalPages(res.data.totalPages);
        setAvailableActions(res.data.availableActions);
      }
    } finally {
      setLoading(false);
    }
  }, [page, q, actionFilter, ipFilter, fromDate, toDate]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-[var(--md-sys-color-on-surface)]">
            Denetim İzi (Salt Okunur)
          </h1>
          <p className="mt-1 text-sm text-[var(--md-sys-color-on-surface-variant)]">
            Tüm kritik moderasyon, hukuk ve yapılandırma işlemleri silinemez/değiştirilemez olarak kaydedilir
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs text-[var(--md-sys-color-on-surface-variant)]">
          <Lock className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
          <span className="tabular-nums">Toplam {total.toLocaleString("tr-TR")} kalıcı kayıt</span>
          <button
            type="button"
            onClick={loadLogs}
            className="ml-2 p-2 rounded-full bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)]"
            aria-label="Yenile"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="rounded-[24px] bg-[var(--md-sys-color-surface-container-low)] p-4 border border-[var(--md-sys-color-outline-variant)]/50 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={q}
            onChange={(e) => {
              setPage(1);
              setQ(e.target.value);
            }}
            placeholder="Yönetici, hedef veya gerekçe..."
            className="w-full pl-9 pr-3 py-2 rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--md-sys-color-outline-variant)] text-sm text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
          />
        </div>

        <select
          value={actionFilter}
          onChange={(e) => {
            setPage(1);
            setActionFilter(e.target.value);
          }}
          className="rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--md-sys-color-outline-variant)] px-3 py-2 text-sm text-[var(--md-sys-color-on-surface)]"
        >
          <option value="">Tüm İşlem Türleri</option>
          {availableActions.map((act) => (
            <option key={act} value={act}>
              {act}
            </option>
          ))}
        </select>

        <input
          type="text"
          value={ipFilter}
          onChange={(e) => {
            setPage(1);
            setIpFilter(e.target.value);
          }}
          placeholder="IP adresi (cf-connecting-ip)..."
          className="rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--md-sys-color-outline-variant)] px-3 py-2 text-sm font-mono text-[var(--md-sys-color-on-surface)]"
        />

        <input
          type="date"
          value={fromDate}
          onChange={(e) => {
            setPage(1);
            setFromDate(e.target.value);
          }}
          className="rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--md-sys-color-outline-variant)] px-3 py-2 text-sm text-[var(--md-sys-color-on-surface)]"
        />

        <input
          type="date"
          value={toDate}
          onChange={(e) => {
            setPage(1);
            setToDate(e.target.value);
          }}
          className="rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--md-sys-color-outline-variant)] px-3 py-2 text-sm text-[var(--md-sys-color-on-surface)]"
        />
      </div>

      {/* Append-Only Timeline */}
      <div className="rounded-[24px] bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)]/50 overflow-hidden">
        {loading && items.length === 0 ? (
          <div className="p-8 text-center text-sm text-[var(--md-sys-color-on-surface-variant)]">
            Denetim kayıtları yükleniyor...
          </div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center">
            <History className="w-8 h-8 mx-auto text-[var(--md-sys-color-on-surface-variant)]" />
            <div className="mt-2 text-sm text-[var(--md-sys-color-on-surface-variant)]">
              Seçili filtrelerle eşleşen denetim kaydı bulunamadı.
            </div>
          </div>
        ) : (
          <div className="divide-y divide-[var(--md-sys-color-outline-variant)]/40">
            {items.map((row) => {
              const isExpanded = expandedId === row.id;
              return (
                <div key={row.id} className="px-5 py-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-x-2 text-xs tabular-nums">
                        <span className="font-mono font-bold text-[var(--md-sys-color-primary)]">
                          {row.action}
                        </span>
                        <span className="text-[var(--md-sys-color-on-surface-variant)]">·</span>
                        <span className="font-mono text-[var(--md-sys-color-on-surface)]">
                          {row.targetType}:{row.targetId}
                        </span>
                        <span className="text-[var(--md-sys-color-on-surface-variant)]">·</span>
                        <span className="text-[var(--md-sys-color-on-surface)] font-medium">
                          @{row.actorUsername || row.actorId}
                        </span>
                        {row.ipAddress && (
                          <>
                            <span className="text-[var(--md-sys-color-on-surface-variant)]">·</span>
                            <span className="font-mono text-[var(--md-sys-color-on-surface-variant)]">
                              IP {row.ipAddress}
                            </span>
                          </>
                        )}
                      </div>

                      {row.reason && (
                        <p className="text-sm text-[var(--md-sys-color-on-surface)]">{row.reason}</p>
                      )}
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-mono text-xs tabular-nums text-[var(--md-sys-color-on-surface-variant)]">
                        {new Date(row.createdAt).toLocaleString("tr-TR")}
                      </span>
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : row.id)}
                        className="p-1.5 rounded-full hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface-variant)]"
                        aria-label="Detay"
                      >
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="mt-3 rounded-2xl bg-[var(--md-sys-color-surface)] p-3.5 border border-[var(--md-sys-color-outline-variant)]/50 space-y-2 text-xs font-mono">
                      {row.userAgent && (
                        <div className="text-[var(--md-sys-color-on-surface-variant)] break-all">
                          UA: {row.userAgent}
                        </div>
                      )}
                      {row.metadataJson && (
                        <pre className="overflow-auto text-[11px] text-[var(--md-sys-color-on-surface)]">
                          {JSON.stringify(row.metadataJson, null, 2)}
                        </pre>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-[var(--md-sys-color-on-surface-variant)]">
          <span className="tabular-nums">
            Sayfa {page} / {totalPages}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-4 py-1.5 rounded-full bg-[var(--md-sys-color-surface-container-high)] disabled:opacity-40"
            >
              Önceki
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="px-4 py-1.5 rounded-full bg-[var(--md-sys-color-surface-container-high)] disabled:opacity-40"
            >
              Sonraki
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
