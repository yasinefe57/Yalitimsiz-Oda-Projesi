import { memo, useCallback, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Download,
  FileSpreadsheet,
  FileText,
  Filter,
  History,
  Printer,
  RotateCcw,
  Search,
} from 'lucide-react';
import type { FocusSession } from '../../types/api';
import { EmptyState } from '../ui/EmptyState';
import { GlassCard } from '../ui/GlassCard';
import { SkeletonBlock } from '../ui/SkeletonLoader';
import { StatusBadge } from '../ui/StatusBadge';

export interface SessionReportsTableProps {
  sessions: FocusSession[];
  isLoading: boolean;
  isExportingCsv: boolean;
  onExportCsv: () => void;
  onExportPdf: () => void;
}

type StatusFilter = 'all' | 'completed' | 'active';
type ScoreFilter = 'all' | 'high' | 'medium' | 'low';
type SortField = 'started_at' | 'target_duration_minutes' | 'focus_score' | 'interruption_count';
type SortDirection = 'asc' | 'desc';

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('tr-TR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getActualDurationMinutes(session: FocusSession): number | null {
  if (!session.ended_at) return null;
  const start = new Date(session.started_at).getTime();
  const end = new Date(session.ended_at).getTime();
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return null;
  return Math.max(1, Math.round((end - start) / 60_000));
}

export const SessionReportsTable = memo(function SessionReportsTable({
  sessions,
  isLoading,
  isExportingCsv,
  onExportCsv,
  onExportPdf,
}: SessionReportsTableProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [scoreFilter, setScoreFilter] = useState<ScoreFilter>('all');
  const [sortField, setSortField] = useState<SortField>('started_at');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');

  const handleSort = useCallback((field: SortField) => {
    setSortField((prevField) => {
      if (prevField === field) {
        setSortDirection((prevDir) => (prevDir === 'asc' ? 'desc' : 'asc'));
        return prevField;
      }
      setSortDirection('desc');
      return field;
    });
  }, []);

  const handleResetFilters = useCallback(() => {
    setSearchQuery('');
    setStatusFilter('all');
    setScoreFilter('all');
  }, []);

  const hasActiveFilters =
    searchQuery.trim().length > 0 || statusFilter !== 'all' || scoreFilter !== 'all';

  const filteredAndSorted = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    const filtered = sessions.filter((session) => {
      if (statusFilter === 'active' && !session.is_active) return false;
      if (statusFilter === 'completed' && session.is_active) return false;

      if (scoreFilter !== 'all') {
        const score = session.focus_score;
        if (score === null) return false;
        if (scoreFilter === 'high' && score < 80) return false;
        if (scoreFilter === 'medium' && (score < 50 || score >= 80)) return false;
        if (scoreFilter === 'low' && score >= 50) return false;
      }

      if (query.length > 0) {
        const haystack = `#${session.id} ${session.mode} ${session.notes ?? ''}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }

      return true;
    });

    const direction = sortDirection === 'asc' ? 1 : -1;

    return [...filtered].sort((a, b) => {
      switch (sortField) {
        case 'started_at':
          return (
            (new Date(a.started_at).getTime() - new Date(b.started_at).getTime()) * direction
          );
        case 'target_duration_minutes':
          return (a.target_duration_minutes - b.target_duration_minutes) * direction;
        case 'focus_score':
          return ((a.focus_score ?? -1) - (b.focus_score ?? -1)) * direction;
        case 'interruption_count':
          return (a.interruption_count - b.interruption_count) * direction;
      }
    });
  }, [sessions, searchQuery, statusFilter, scoreFilter, sortField, sortDirection]);

  const renderSortIcon = (field: SortField) => {
    if (sortField !== field) {
      return <ArrowUpDown className="h-3.5 w-3.5 opacity-50" />;
    }
    return sortDirection === 'asc' ? (
      <ArrowUp className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
    ) : (
      <ArrowDown className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
    );
  };

  return (
    <GlassCard>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div
            className="flex h-9 w-9 items-center justify-center rounded-xl"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
          >
            <History className="h-4.5 w-4.5" />
          </div>
          <div>
            <h3 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>
              Geçmiş Seans Raporları
            </h3>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Toplam {sessions.length} kayıt • Görüntülenen: {filteredAndSorted.length}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onExportCsv}
            disabled={isExportingCsv}
            className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            style={{
              backgroundColor: 'var(--surface-elevated)',
              color: 'var(--text-primary)',
              border: '1px solid var(--border-glass)',
            }}
          >
            {isExportingCsv ? (
              <Download className="h-3.5 w-3.5 animate-bounce" />
            ) : (
              <FileSpreadsheet className="h-3.5 w-3.5" style={{ color: 'var(--status-available)' }} />
            )}
            <span>{isExportingCsv ? 'İndiriliyor...' : 'CSV İndir'}</span>
          </button>

          <button
            type="button"
            onClick={onExportPdf}
            className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            <Printer className="h-3.5 w-3.5" />
            <span>PDF Rapor</span>
          </button>
        </div>
      </div>

      {/* Filters bar */}
      <div className="mb-4 grid grid-cols-1 gap-2.5 sm:grid-cols-12">
        <div className="relative sm:col-span-5">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2"
            style={{ color: 'var(--text-muted)' }}
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Not, mod veya #ID ile ara..."
            aria-label="Seanslarda ara"
            className="w-full rounded-xl py-2 pr-3 pl-9 text-xs outline-none transition-colors"
            style={{
              backgroundColor: 'var(--surface-elevated)',
              color: 'var(--text-primary)',
              border: '1px solid var(--border-glass)',
            }}
          />
        </div>

        <div className="flex items-center gap-2 sm:col-span-3">
          <Filter className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--text-muted)' }} />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
            aria-label="Durum filtresi"
            className="w-full rounded-xl px-2.5 py-2 text-xs outline-none"
            style={{
              backgroundColor: 'var(--surface-elevated)',
              color: 'var(--text-primary)',
              border: '1px solid var(--border-glass)',
            }}
          >
            <option value="all">Tüm Durumlar</option>
            <option value="completed">Tamamlandı</option>
            <option value="active">Aktif</option>
          </select>
        </div>

        <div className="flex items-center gap-2 sm:col-span-3">
          <select
            value={scoreFilter}
            onChange={(e) => setScoreFilter(e.target.value as ScoreFilter)}
            aria-label="Skor filtresi"
            className="w-full rounded-xl px-2.5 py-2 text-xs outline-none"
            style={{
              backgroundColor: 'var(--surface-elevated)',
              color: 'var(--text-primary)',
              border: '1px solid var(--border-glass)',
            }}
          >
            <option value="all">Tüm Skorlar</option>
            <option value="high">Yüksek (80+)</option>
            <option value="medium">Orta (50–79)</option>
            <option value="low">Düşük (&lt;50)</option>
          </select>
        </div>

        <div className="flex items-center justify-end sm:col-span-1">
          {hasActiveFilters ? (
            <button
              type="button"
              onClick={handleResetFilters}
              title="Filtreleri sıfırla"
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl transition-opacity hover:opacity-80"
              style={{
                backgroundColor: 'var(--surface-elevated)',
                color: 'var(--text-secondary)',
                border: '1px solid var(--border-glass)',
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>
      </div>

      {/* Table / Loading / Empty states */}
      {isLoading && sessions.length === 0 ? (
        <div className="space-y-2.5">
          {Array.from({ length: 5 }).map((_, idx) => (
            <SkeletonBlock key={idx} className="h-11 w-full" />
          ))}
        </div>
      ) : sessions.length === 0 ? (
        <EmptyState
          icon={<FileText className="h-5 w-5" />}
          title="Henüz kayıtlı odak seansı yok"
          description="Pomodoro zamanlayıcısından yeni bir odak seansı başlattığınızda seans geçmişi ve skorlar burada listelenecek."
        />
      ) : filteredAndSorted.length === 0 ? (
        <EmptyState
          icon={<Search className="h-5 w-5" />}
          title="Filtrelere uyan seans bulunamadı"
          description="Arama kelimesini veya skor/durum filtrelerini değiştirerek tekrar deneyin."
          action={
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-white"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Filtreleri Temizle</span>
            </button>
          }
        />
      ) : (
        <div className="overflow-x-auto rounded-xl" style={{ border: '1px solid var(--border-glass)' }}>
          <table className="w-full min-w-[680px] border-collapse text-left text-xs">
            <thead>
              <tr
                style={{
                  backgroundColor: 'var(--surface-elevated)',
                  borderBottom: '1px solid var(--border-glass)',
                  color: 'var(--text-secondary)',
                }}
              >
                <th className="px-3.5 py-2.5 font-semibold">Seans</th>
                <th className="px-3.5 py-2.5 font-semibold">
                  <button
                    type="button"
                    onClick={() => handleSort('started_at')}
                    className="inline-flex items-center gap-1 font-semibold hover:opacity-80"
                  >
                    <span>Tarih</span>
                    {renderSortIcon('started_at')}
                  </button>
                </th>
                <th className="px-3.5 py-2.5 font-semibold">
                  <button
                    type="button"
                    onClick={() => handleSort('target_duration_minutes')}
                    className="inline-flex items-center gap-1 font-semibold hover:opacity-80"
                  >
                    <span>Süre</span>
                    {renderSortIcon('target_duration_minutes')}
                  </button>
                </th>
                <th className="px-3.5 py-2.5 font-semibold">
                  <button
                    type="button"
                    onClick={() => handleSort('focus_score')}
                    className="inline-flex items-center gap-1 font-semibold hover:opacity-80"
                  >
                    <span>Odak Skoru</span>
                    {renderSortIcon('focus_score')}
                  </button>
                </th>
                <th className="px-3.5 py-2.5 font-semibold">
                  <button
                    type="button"
                    onClick={() => handleSort('interruption_count')}
                    className="inline-flex items-center gap-1 font-semibold hover:opacity-80"
                  >
                    <span>Kesinti</span>
                    {renderSortIcon('interruption_count')}
                  </button>
                </th>
                <th className="px-3.5 py-2.5 font-semibold">Durum</th>
                <th className="px-3.5 py-2.5 font-semibold">Not</th>
              </tr>
            </thead>
            <tbody>
              {filteredAndSorted.map((session) => {
                const actualMins = getActualDurationMinutes(session);
                const score = session.focus_score;
                const scoreVariant =
                  score === null
                    ? 'neutral'
                    : score >= 80
                      ? 'available'
                      : score >= 50
                        ? 'warning'
                        : 'focus';

                return (
                  <tr
                    key={session.id}
                    className="transition-colors hover:bg-white/[0.02]"
                    style={{ borderBottom: '1px solid var(--border-glass)' }}
                  >
                    <td className="px-3.5 py-3">
                      <span className="font-mono font-semibold" style={{ color: 'var(--text-primary)' }}>
                        #{session.id}
                      </span>
                      <span
                        className="ml-1.5 rounded-md px-1.5 py-0.5 text-[10px] font-medium uppercase"
                        style={{
                          backgroundColor: 'var(--surface-elevated)',
                          color: 'var(--text-secondary)',
                        }}
                      >
                        {session.mode}
                      </span>
                    </td>
                    <td className="px-3.5 py-3 font-mono" style={{ color: 'var(--text-secondary)' }}>
                      {formatDateTime(session.started_at)}
                    </td>
                    <td className="px-3.5 py-3" style={{ color: 'var(--text-primary)' }}>
                      <span className="font-semibold">{session.target_duration_minutes} dk</span>
                      {actualMins !== null ? (
                        <span className="ml-1 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                          ({actualMins} dk gerçek)
                        </span>
                      ) : null}
                    </td>
                    <td className="px-3.5 py-3">
                      {score !== null ? (
                        <StatusBadge
                          variant={scoreVariant}
                          label={`${Math.round(score)}/100`}
                          className="!px-2 !py-0.5 !text-[11px]"
                        />
                      ) : (
                        <span style={{ color: 'var(--text-muted)' }}>—</span>
                      )}
                    </td>
                    <td className="px-3.5 py-3 font-mono font-semibold" style={{ color: 'var(--text-primary)' }}>
                      {session.interruption_count}
                    </td>
                    <td className="px-3.5 py-3">
                      <StatusBadge
                        variant={session.is_active ? 'accent' : 'available'}
                        label={session.is_active ? 'Aktif' : 'Tamamlandı'}
                        pulse={session.is_active}
                        className="!px-2 !py-0.5 !text-[11px]"
                      />
                    </td>
                    <td
                      className="max-w-[200px] truncate px-3.5 py-3"
                      title={session.notes ?? undefined}
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {session.notes || '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </GlassCard>
  );
});
