import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AlertTriangle, BellRing, ShieldCheck, Sun, Volume2 } from 'lucide-react-native';
import { EmptyState } from '../ui/EmptyState';
import { GlassCard } from '../ui/GlassCard';
import { SkeletonLoader } from '../ui/SkeletonLoader';
import { StatusBadge } from '../ui/StatusBadge';
import { useTheme } from '../../context/ThemeContext';
import { RADIUS } from '../../theme/tokens';
import type { InterruptionLog, InterruptionType } from '../../types/api';

interface InterruptionAlertListProps {
  interruptions: InterruptionLog[];
  loading: boolean;
}

const TYPE_META: Record<InterruptionType, { title: string; badge: string }> = {
  knock: { title: 'Kapı Tıklaması', badge: 'KAPI' },
  light: { title: 'Ani Işık Değişimi', badge: 'IŞIK' },
  noise: { title: 'Yüksek Gürültü', badge: 'GÜRÜLTÜ' },
};

export const InterruptionAlertList = React.memo(function InterruptionAlertList({
  interruptions,
  loading,
}: InterruptionAlertListProps) {
  const { palette } = useTheme();

  const renderTypeIcon = (type: InterruptionType) => {
    switch (type) {
      case 'knock':
        return <BellRing size={17} color={palette.statusWarning} />;
      case 'light':
        return <Sun size={17} color={palette.statusWarning} />;
      case 'noise':
        return <Volume2 size={17} color={palette.statusFocus} />;
      default:
        return <AlertTriangle size={17} color={palette.statusWarning} />;
    }
  };

  return (
    <GlassCard style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.titleRow}>
          <AlertTriangle size={18} color={palette.statusWarning} />
          <Text style={[styles.title, { color: palette.textPrimary }]}>Canlı Kesinti Uyarıları</Text>
        </View>
        <StatusBadge
          label={`${interruptions.length} kayıt`}
          tone={interruptions.length > 0 ? 'warning' : 'neutral'}
          dot={false}
          compact
        />
      </View>

      {loading && interruptions.length === 0 ? (
        <View style={styles.skeletonList}>
          <SkeletonLoader width="100%" height={60} borderRadius={RADIUS.md} />
          <SkeletonLoader width="100%" height={60} borderRadius={RADIUS.md} />
        </View>
      ) : interruptions.length === 0 ? (
        <EmptyState
          icon={<ShieldCheck size={22} color={palette.statusAvailable} />}
          title="Henüz kesinti yok"
          description="Kapı tıklaması, ani ışık artışı veya yüksek gürültü algılandığında uyarı kartları anlık olarak burada görünür."
        />
      ) : (
        <View style={styles.list}>
          {interruptions.slice(0, 8).map((item) => {
            const meta = TYPE_META[item.type] ?? { title: 'Kesinti', badge: 'UYARI' };
            const highSeverity = item.severity >= 4;
            return (
              <View
                key={item.id}
                style={[
                  styles.alertCard,
                  {
                    backgroundColor: palette.surfaceElevated,
                    borderColor: highSeverity ? palette.statusFocusGlow : palette.borderGlass,
                  },
                ]}
              >
                <View
                  style={[
                    styles.iconBox,
                    {
                      backgroundColor: highSeverity
                        ? palette.statusFocusSoft
                        : palette.statusWarningSoft,
                    },
                  ]}
                >
                  {renderTypeIcon(item.type)}
                </View>

                <View style={styles.alertBody}>
                  <View style={styles.alertTop}>
                    <Text style={[styles.alertTitle, { color: palette.textPrimary }]}>
                      {meta.title}
                    </Text>
                    <Text style={[styles.alertTime, { color: palette.textMuted }]}>
                      {new Date(item.timestamp).toLocaleTimeString('tr-TR', {
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      })}
                    </Text>
                  </View>

                  <Text
                    style={[styles.alertDetails, { color: palette.textSecondary }]}
                    numberOfLines={2}
                  >
                    {item.details ?? `Kaynak: ${item.source} · Şiddet: ${item.severity}/5`}
                  </Text>
                </View>

                <StatusBadge
                  label={`S${item.severity}`}
                  tone={highSeverity ? 'focus' : 'warning'}
                  dot={false}
                  compact
                />
              </View>
            );
          })}
        </View>
      )}
    </GlassCard>
  );
});

const styles = StyleSheet.create({
  card: {
    gap: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
  },
  skeletonList: {
    gap: 10,
  },
  list: {
    gap: 10,
  },
  alertCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADIUS.md,
    borderWidth: 1,
    padding: 12,
    gap: 10,
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  alertBody: {
    flex: 1,
    gap: 3,
  },
  alertTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  alertTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  alertTime: {
    fontSize: 11,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  alertDetails: {
    fontSize: 12,
    lineHeight: 16,
  },
});
