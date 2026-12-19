import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { BellRing, Calendar, Clock, ShieldCheck, Sun, Volume2, X } from 'lucide-react-native';
import { StatusBadge } from '../ui/StatusBadge';
import { useServerConfig } from '../../context/ServerConfigContext';
import { useTheme } from '../../context/ThemeContext';
import { RADIUS } from '../../theme/tokens';
import type { FocusSession, InterruptionLog, InterruptionType } from '../../types/api';

interface SessionDetailModalProps {
  session: FocusSession | null;
  onClose: () => void;
}

function formatFullDateTime(iso: string | null): string {
  if (!iso) return 'Devam ediyor';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('tr-TR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleTimeString('tr-TR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function getInterruptionLabel(type: InterruptionType): string {
  switch (type) {
    case 'knock':
      return 'Kapı Tıklaması';
    case 'noise':
      return 'Ortam Gürültüsü';
    default:
      return 'Işık Değişimi';
  }
}

export const SessionDetailModal = React.memo(function SessionDetailModal({
  session,
  onClose,
}: SessionDetailModalProps) {
  const { palette } = useTheme();
  const { apiClient } = useServerConfig();
  const [interruptions, setInterruptions] = useState<InterruptionLog[]>([]);
  const [loadingInterruptions, setLoadingInterruptions] = useState(false);

  useEffect(() => {
    if (!session) {
      setInterruptions([]);
      return;
    }

    let active = true;
    setLoadingInterruptions(true);
    apiClient
      .listInterruptions({ sessionId: session.id, limit: 30 })
      .then((rows) => {
        if (active) setInterruptions(rows);
      })
      .catch(() => {
        if (active) setInterruptions([]);
      })
      .finally(() => {
        if (active) setLoadingInterruptions(false);
      });

    return () => {
      active = false;
    };
  }, [apiClient, session]);

  if (!session) return null;

  const startMs = new Date(session.started_at).getTime();
  const endMs = session.ended_at ? new Date(session.ended_at).getTime() : Date.now();
  const durationMinutes =
    Number.isNaN(startMs) || Number.isNaN(endMs)
      ? session.target_duration_minutes
      : Math.max(1, Math.round((endMs - startMs) / 60000));

  const score = session.focus_score !== null ? Math.round(session.focus_score) : null;

  const renderIcon = (type: InterruptionType) => {
    if (type === 'knock') return <BellRing size={14} color={palette.statusFocus} />;
    if (type === 'noise') return <Volume2 size={14} color={palette.statusWarning} />;
    return <Sun size={14} color={palette.accent} />;
  };

  return (
    <Modal
      visible={Boolean(session)}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable style={styles.backdropTap} onPress={onClose} accessibilityLabel="Kapat" />
        <View
          style={[
            styles.sheet,
            { backgroundColor: palette.bgCanvas, borderColor: palette.borderGlassStrong },
          ]}
        >
          <View style={[styles.sheetHeader, { borderBottomColor: palette.borderGlass }]}>
            <View>
              <Text style={[styles.sheetTitle, { color: palette.textPrimary }]}>
                Seans #{session.id} Özeti
              </Text>
              <Text style={[styles.sheetSub, { color: palette.textMuted }]}>
                Mod: {session.mode.toUpperCase()}
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Detay penceresini kapat"
              style={[
                styles.closeBtn,
                { backgroundColor: palette.surfaceElevated, borderColor: palette.borderGlass },
              ]}
            >
              <X size={18} color={palette.textPrimary} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.sheetBody} showsVerticalScrollIndicator={false}>
            <View style={styles.kpiRow}>
              <View
                style={[
                  styles.kpiBox,
                  { backgroundColor: palette.surfaceElevated, borderColor: palette.borderGlass },
                ]}
              >
                <Text style={[styles.kpiLabel, { color: palette.textMuted }]}>Odak Skoru</Text>
                <Text style={[styles.kpiValue, { color: palette.accent }]}>
                  {score !== null ? `${score}/100` : 'Aktif'}
                </Text>
              </View>
              <View
                style={[
                  styles.kpiBox,
                  { backgroundColor: palette.surfaceElevated, borderColor: palette.borderGlass },
                ]}
              >
                <Text style={[styles.kpiLabel, { color: palette.textMuted }]}>Süre</Text>
                <Text style={[styles.kpiValue, { color: palette.textPrimary }]}>
                  {durationMinutes} dk
                </Text>
              </View>
              <View
                style={[
                  styles.kpiBox,
                  { backgroundColor: palette.surfaceElevated, borderColor: palette.borderGlass },
                ]}
              >
                <Text style={[styles.kpiLabel, { color: palette.textMuted }]}>Kesinti</Text>
                <Text
                  style={[
                    styles.kpiValue,
                    {
                      color:
                        session.interruption_count === 0
                          ? palette.statusAvailable
                          : palette.statusWarning,
                    },
                  ]}
                >
                  {session.interruption_count}
                </Text>
              </View>
            </View>

            <View
              style={[
                styles.infoBlock,
                { backgroundColor: palette.surfaceElevated, borderColor: palette.borderGlass },
              ]}
            >
              <View style={styles.infoRow}>
                <Calendar size={14} color={palette.textSecondary} />
                <Text style={[styles.infoLabel, { color: palette.textSecondary }]}>Başlangıç:</Text>
                <Text style={[styles.infoVal, { color: palette.textPrimary }]}>
                  {formatFullDateTime(session.started_at)}
                </Text>
              </View>
              <View style={styles.infoRow}>
                <Clock size={14} color={palette.textSecondary} />
                <Text style={[styles.infoLabel, { color: palette.textSecondary }]}>Bitiş:</Text>
                <Text style={[styles.infoVal, { color: palette.textPrimary }]}>
                  {formatFullDateTime(session.ended_at)}
                </Text>
              </View>
              <View style={styles.infoRow}>
                <Clock size={14} color={palette.textSecondary} />
                <Text style={[styles.infoLabel, { color: palette.textSecondary }]}>Hedef Süre:</Text>
                <Text style={[styles.infoVal, { color: palette.textPrimary }]}>
                  {session.target_duration_minutes} dakika
                </Text>
              </View>
            </View>

            {session.notes ? (
              <View
                style={[
                  styles.notesBox,
                  { backgroundColor: palette.surfaceElevated, borderColor: palette.borderGlass },
                ]}
              >
                <Text style={[styles.sectionTitle, { color: palette.textPrimary }]}>Seans Notu</Text>
                <Text style={[styles.notesContent, { color: palette.textSecondary }]}>
                  {session.notes}
                </Text>
              </View>
            ) : null}

            <View style={styles.interruptionsSection}>
              <View style={styles.sectionHeader}>
                <Text style={[styles.sectionTitle, { color: palette.textPrimary }]}>
                  Seans Kesinti Kayıtları
                </Text>
                <StatusBadge
                  label={`${interruptions.length} kayıt`}
                  tone={interruptions.length === 0 ? 'available' : 'warning'}
                  dot={false}
                  compact
                />
              </View>

              {loadingInterruptions ? (
                <View style={styles.loadingWrap}>
                  <ActivityIndicator size="small" color={palette.accent} />
                  <Text style={[styles.loadingText, { color: palette.textMuted }]}>
                    Kesinti kayıtları yükleniyor...
                  </Text>
                </View>
              ) : interruptions.length === 0 ? (
                <View
                  style={[
                    styles.cleanBox,
                    {
                      backgroundColor: palette.statusAvailableSoft,
                      borderColor: palette.statusAvailable,
                    },
                  ]}
                >
                  <ShieldCheck size={18} color={palette.statusAvailable} />
                  <Text style={[styles.cleanText, { color: palette.statusAvailable }]}>
                    Bu seansta hiç kesinti kaydedilmedi.
                  </Text>
                </View>
              ) : (
                <View style={styles.intList}>
                  {interruptions.map((item) => (
                    <View
                      key={item.id}
                      style={[
                        styles.intRow,
                        {
                          backgroundColor: palette.surfaceElevated,
                          borderColor: palette.borderGlass,
                        },
                      ]}
                    >
                      {renderIcon(item.type)}
                      <View style={styles.intContent}>
                        <Text style={[styles.intTitle, { color: palette.textPrimary }]}>
                          {getInterruptionLabel(item.type)} · Şiddet {item.severity}/5
                        </Text>
                        <Text style={[styles.intDetail, { color: palette.textSecondary }]}>
                          {item.details ?? item.source}
                        </Text>
                      </View>
                      <Text style={[styles.intTime, { color: palette.textMuted }]}>
                        {formatTime(item.timestamp)}
                      </Text>
                    </View>
                  ))}
                </View>
              )}
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
});

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.68)',
    justifyContent: 'flex-end',
  },
  backdropTap: {
    flex: 1,
  },
  sheet: {
    maxHeight: '82%',
    borderTopLeftRadius: RADIUS.xl,
    borderTopRightRadius: RADIUS.xl,
    borderWidth: 1,
    overflow: 'hidden',
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  sheetTitle: {
    fontSize: 17,
    fontWeight: '800',
  },
  sheetSub: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetBody: {
    padding: 18,
    gap: 14,
    paddingBottom: 30,
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 10,
  },
  kpiBox: {
    flex: 1,
    borderWidth: 1,
    borderRadius: RADIUS.md,
    paddingVertical: 12,
    paddingHorizontal: 10,
    alignItems: 'center',
    gap: 4,
  },
  kpiLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  kpiValue: {
    fontSize: 17,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  infoBlock: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    padding: 12,
    gap: 8,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  infoLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  infoVal: {
    fontSize: 12,
    fontWeight: '700',
    flex: 1,
    textAlign: 'right',
  },
  notesBox: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    padding: 12,
    gap: 6,
  },
  notesContent: {
    fontSize: 13,
    lineHeight: 19,
  },
  interruptionsSection: {
    gap: 10,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  loadingWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 16,
  },
  loadingText: {
    fontSize: 12,
  },
  cleanBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: RADIUS.md,
    padding: 12,
  },
  cleanText: {
    fontSize: 13,
    fontWeight: '600',
    flex: 1,
  },
  intList: {
    gap: 8,
  },
  intRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: RADIUS.md,
    padding: 10,
  },
  intContent: {
    flex: 1,
    gap: 2,
  },
  intTitle: {
    fontSize: 12,
    fontWeight: '700',
  },
  intDetail: {
    fontSize: 11,
    lineHeight: 15,
  },
  intTime: {
    fontSize: 11,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
});
