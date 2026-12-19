import type {
  AnalyticsSummary,
  FocusSession,
  HeatmapResponse,
  RecommendationsResponse,
} from '../types/api';

export interface PrintableReportData {
  rangeDays: number;
  summary: AnalyticsSummary | null;
  heatmap: HeatmapResponse | null;
  recommendations: RecommendationsResponse | null;
  sessions: FocusSession[];
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('tr-TR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatDuration(minutes: number): string {
  if (minutes < 60) return `${Math.round(minutes)} dk`;
  const hrs = Math.floor(minutes / 60);
  const mins = Math.round(minutes % 60);
  return mins > 0 ? `${hrs} sa ${mins} dk` : `${hrs} sa`;
}

function formatRecovery(seconds: number): string {
  if (seconds <= 0) return '0 sn';
  if (seconds < 60) return `${Math.round(seconds)} sn`;
  const mins = Math.floor(seconds / 60);
  const rem = Math.round(seconds % 60);
  return rem > 0 ? `${mins} dk ${rem} sn` : `${mins} dk`;
}

const DAY_TR: Record<string, string> = {
  Mon: 'Pazartesi',
  Tue: 'Salı',
  Wed: 'Çarşamba',
  Thu: 'Perşembe',
  Fri: 'Cuma',
  Sat: 'Cumartesi',
  Sun: 'Pazar',
};

const PRIORITY_TR: Record<string, string> = {
  high: 'Yüksek Öncelik',
  medium: 'Orta Öncelik',
  low: 'Düşük Öncelik',
};

export function buildPrintableReportHtml(data: PrintableReportData): string {
  const generatedAt = new Date().toLocaleString('tr-TR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const summary = data.summary;
  const heatmap = data.heatmap;
  const recs = data.recommendations?.recommendations ?? [];

  const peakLabel =
    heatmap?.peak_day && heatmap.peak_hour !== null
      ? `${DAY_TR[heatmap.peak_day] ?? heatmap.peak_day}, ${String(heatmap.peak_hour).padStart(2, '0')}:00`
      : 'Veri yok';

  const sessionRows = data.sessions
    .slice(0, 50)
    .map((session) => {
      const score = session.focus_score !== null ? `${Math.round(session.focus_score)}/100` : '—';
      const status = session.is_active ? 'Aktif' : 'Tamamlandı';
      const notes = session.notes ? escapeHtml(session.notes) : '—';
      return `
        <tr>
          <td>#${session.id}</td>
          <td>${escapeHtml(formatDateTime(session.started_at))}</td>
          <td>${escapeHtml(session.mode)}</td>
          <td>${session.target_duration_minutes} dk</td>
          <td><strong>${score}</strong></td>
          <td>${session.interruption_count}</td>
          <td>${status}</td>
          <td>${notes}</td>
        </tr>
      `;
    })
    .join('');

  const recItems = recs
    .map(
      (item) => `
      <div class="rec-card">
        <div class="rec-head">
          <strong>${escapeHtml(item.title)}</strong>
          <span class="badge badge-${item.priority}">${escapeHtml(PRIORITY_TR[item.priority] ?? item.priority)}</span>
        </div>
        <p>${escapeHtml(item.description)}</p>
        ${item.metric_hint ? `<div class="rec-hint">${escapeHtml(item.metric_hint)}</div>` : ''}
      </div>
    `,
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="tr">
<head>
  <meta charset="UTF-8" />
  <title>OdakGuard IoT — Odak Analitik Raporu</title>
  <style>
    @page {
      size: A4;
      margin: 14mm;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      color: #0f172a;
      background: #ffffff;
      font-size: 12px;
      line-height: 1.5;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      border-bottom: 2px solid #4f46e5;
      padding-bottom: 12px;
      margin-bottom: 18px;
    }
    .brand { font-size: 20px; font-weight: 800; color: #0f172a; margin: 0; }
    .subtitle { font-size: 11px; color: #475569; margin: 2px 0 0; }
    .meta { text-align: right; font-size: 11px; color: #475569; }
    h2 {
      font-size: 13px;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #4f46e5;
      margin: 18px 0 10px;
      border-bottom: 1px solid #e2e8f0;
      padding-bottom: 4px;
    }
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 10px;
    }
    .kpi-card {
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 10px 12px;
      background: #f8fafc;
    }
    .kpi-label { font-size: 10px; color: #64748b; text-transform: uppercase; letter-spacing: 0.04em; }
    .kpi-value { font-size: 18px; font-weight: 700; color: #0f172a; margin-top: 2px; }
    .kpi-sub { font-size: 10px; color: #475569; margin-top: 2px; }
    .two-col {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
    }
    .box {
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 10px 12px;
    }
    .row-kv {
      display: flex;
      justify-content: space-between;
      padding: 4px 0;
      border-bottom: 1px dashed #e2e8f0;
    }
    .row-kv:last-child { border-bottom: none; }
    .rec-card {
      border: 1px solid #e2e8f0;
      border-left: 3px solid #4f46e5;
      border-radius: 6px;
      padding: 8px 10px;
      margin-bottom: 8px;
      page-break-inside: avoid;
    }
    .rec-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 4px;
    }
    .rec-card p { margin: 0; color: #334155; }
    .rec-hint { margin-top: 4px; font-size: 10px; color: #4f46e5; font-weight: 600; }
    .badge {
      font-size: 9px;
      font-weight: 700;
      padding: 2px 6px;
      border-radius: 999px;
      text-transform: uppercase;
    }
    .badge-high { background: #ffe4e6; color: #be123c; }
    .badge-medium { background: #fef3c7; color: #b45309; }
    .badge-low { background: #dcfce7; color: #15803d; }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 11px;
    }
    th, td {
      border: 1px solid #e2e8f0;
      padding: 6px 8px;
      text-align: left;
    }
    th {
      background: #f1f5f9;
      font-weight: 700;
      color: #334155;
    }
    tr { page-break-inside: avoid; }
    .empty { color: #64748b; font-style: italic; padding: 8px 0; }
    .footer {
      margin-top: 20px;
      padding-top: 8px;
      border-top: 1px solid #e2e8f0;
      font-size: 10px;
      color: #64748b;
      display: flex;
      justify-content: space-between;
    }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1 class="brand">OdakGuard IoT</h1>
      <p class="subtitle">İleri Odak Analitik &amp; Kesinti Performans Raporu</p>
    </div>
    <div class="meta">
      <div><strong>Dönem:</strong> Son ${data.rangeDays} Gün</div>
      <div><strong>Oluşturulma:</strong> ${escapeHtml(generatedAt)}</div>
    </div>
  </div>

  <h2>Özet Performans Göstergeleri</h2>
  <div class="kpi-grid">
    <div class="kpi-card">
      <div class="kpi-label">Ortalama Odak Skoru</div>
      <div class="kpi-value">${summary ? `${Math.round(summary.average_focus_score)}/100` : '—'}</div>
      <div class="kpi-sub">En iyi: ${summary ? Math.round(summary.best_focus_score) : 0}/100</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Toplam Odak Süresi</div>
      <div class="kpi-value">${summary ? escapeHtml(formatDuration(summary.total_focus_minutes)) : '—'}</div>
      <div class="kpi-sub">${summary?.completed_sessions ?? 0} tamamlanan seans</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Toplam Kesinti</div>
      <div class="kpi-value">${summary?.total_interruptions ?? 0}</div>
      <div class="kpi-sub">Zirve: ${escapeHtml(peakLabel)}</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Ort. Toparlanma Süresi</div>
      <div class="kpi-value">${summary ? escapeHtml(formatRecovery(summary.recovery.avg_recovery_seconds)) : '—'}</div>
      <div class="kpi-sub">Seri: ${summary?.current_streak_days ?? 0} gün</div>
    </div>
  </div>

  <h2>Kesinti Dağılımı &amp; Toparlanma Analizi</h2>
  <div class="two-col">
    <div class="box">
      <div class="row-kv"><span>Kapı Tıklaması (Knock)</span><strong>${summary?.interruptions_by_type.knock ?? 0}</strong></div>
      <div class="row-kv"><span>Işık Değişimi (LDR)</span><strong>${summary?.interruptions_by_type.light ?? 0}</strong></div>
      <div class="row-kv"><span>Yüksek Gürültü (Noise)</span><strong>${summary?.interruptions_by_type.noise ?? 0}</strong></div>
    </div>
    <div class="box">
      <div class="row-kv"><span>Medyan Toparlanma</span><strong>${summary ? escapeHtml(formatRecovery(summary.recovery.median_recovery_seconds)) : '—'}</strong></div>
      <div class="row-kv"><span>En Uzun Kesintisiz Seans</span><strong>${summary ? escapeHtml(formatDuration(summary.longest_uninterrupted_minutes)) : '—'}</strong></div>
      <div class="row-kv"><span>Toparlanan / Toparlanamayan</span><strong>${summary ? `${summary.recovery.recovered_interruptions} / ${summary.recovery.unrecovered_interruptions}` : '—'}</strong></div>
    </div>
  </div>

  <h2>Akıllı Çalışma Önerileri</h2>
  ${recItems || '<p class="empty">Bu dönem için öneri oluşturmaya yetecek veri bulunamadı.</p>'}

  <h2>Geçmiş Seans Raporları (${data.sessions.length} kayıt)</h2>
  ${
    data.sessions.length > 0
      ? `<table>
          <thead>
            <tr>
              <th>ID</th>
              <th>Başlangıç</th>
              <th>Mod</th>
              <th>Hedef</th>
              <th>Skor</th>
              <th>Kesinti</th>
              <th>Durum</th>
              <th>Not</th>
            </tr>
          </thead>
          <tbody>${sessionRows}</tbody>
        </table>`
      : '<p class="empty">Kayıtlı seans bulunmuyor.</p>'
  }

  <div class="footer">
    <span>OdakGuard IoT Platformu</span>
    <span>Otomatik oluşturulan yazdırılabilir analitik raporu</span>
  </div>
</body>
</html>`;
}

export function triggerPrintablePdfReport(data: PrintableReportData): void {
  const html = buildPrintableReportHtml(data);
  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentDocument ?? iframe.contentWindow?.document;
  if (!doc || !iframe.contentWindow) {
    document.body.removeChild(iframe);
    throw new Error('Yazdırma görünümü hazırlanamadı.');
  }

  doc.open();
  doc.write(html);
  doc.close();

  const cleanup = () => {
    window.setTimeout(() => {
      if (iframe.parentNode) {
        iframe.parentNode.removeChild(iframe);
      }
    }, 1000);
  };

  iframe.contentWindow.focus();
  iframe.contentWindow.onafterprint = cleanup;
  iframe.contentWindow.print();
  // Fallback cleanup if onafterprint does not fire in some browsers
  window.setTimeout(cleanup, 60_000);
}
