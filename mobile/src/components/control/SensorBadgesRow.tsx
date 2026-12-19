import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BellRing, Sun, Volume2 } from 'lucide-react-native';
import { GlassCard } from '../ui/GlassCard';
import { SkeletonLoader } from '../ui/SkeletonLoader';
import { StatusBadge, type StatusTone } from '../ui/StatusBadge';
import { useTheme } from '../../context/ThemeContext';
import { RADIUS } from '../../theme/tokens';
import type { SensorReading } from '../../types/api';

interface SensorBadgesRowProps {
  reading: SensorReading | null;
  loading: boolean;
}

function getNoiseMeta(noiseDb: number): { label: string; tone: StatusTone; percent: number } {
  const percent = Math.min(100, Math.max(5, Math.round((noiseDb / 100) * 100)));
  if (noiseDb >= 70) return { label: 'Yüksek', tone: 'focus', percent };
  if (noiseDb >= 50) return { label: 'Orta', tone: 'warning', percent };
  return { label: 'Sessiz', tone: 'available', percent };
}

function getLightMeta(ldr: number): { label: string; tone: StatusTone; percent: number } {
  const percent = Math.min(100, Math.max(5, Math.round((ldr / 1023) * 100)));
  if (ldr >= 650) return { label: 'Parlak', tone: 'warning', percent };
  if (ldr >= 280) return { label: 'Normal', tone: 'available', percent };
  return { label: 'Loş', tone: 'accent', percent };
}

export const SensorBadgesRow = React.memo(function SensorBadgesRow({
  reading,
  loading,
}: SensorBadgesRowProps) {
  const { palette } = useTheme();

  if (loading && !reading) {
    return (
      <View style={styles.row}>
        <GlassCard style={styles.halfCard}>
          <SkeletonLoader width={84} height={16} />
          <SkeletonLoader width={68} height={28} />
          <SkeletonLoader width="100%" height={6} borderRadius={999} />
        </GlassCard>
        <GlassCard style={styles.halfCard}>
          <SkeletonLoader width={84} height={16} />
          <SkeletonLoader width={68} height={28} />
          <SkeletonLoader width="100%" height={6} borderRadius={999} />
        </GlassCard>
      </View>
    );
  }

  const noise = reading ? getNoiseMeta(reading.noise_level) : null;
  const light = reading ? getLightMeta(reading.ldr_value) : null;

  const toneColor = (tone: StatusTone) => {
    switch (tone) {
      case 'focus':
        return palette.statusFocus;
      case 'warning':
        return palette.statusWarning;
      case 'available':
        return palette.statusAvailable;
      case 'accent':
        return palette.accent;
      default:
        return palette.textMuted;
    }
  };

  return (
    <View style={styles.wrapper}>
      <View style={styles.row}>
        <GlassCard style={styles.halfCard}>
          <View style={styles.cardHeader}>
            <Volume2 size={16} color={noise ? toneColor(noise.tone) : palette.textMuted} />
            <Text style={[styles.label, { color: palette.textSecondary }]}>Gürültü</Text>
          </View>

          <View style={styles.valueRow}>
            <Text style={[styles.metricValue, { color: palette.textPrimary }]}>
              {reading ? `${Math.round(reading.noise_level)}` : '—'}
            </Text>
            <Text style={[styles.metricUnit, { color: palette.textMuted }]}>dB</Text>
          </View>

          {noise ? (
            <>
              <View style={[styles.barTrack, { backgroundColor: palette.surfaceElevated }]}>
                <View
                  style={[
                    styles.barFill,
                    { width: `${noise.percent}%`, backgroundColor: toneColor(noise.tone) },
                  ]}
                />
              </View>
              <StatusBadge label={noise.label} tone={noise.tone} compact />
            </>
          ) : (
            <StatusBadge label="Veri bekleniyor" tone="neutral" compact />
          )}
        </GlassCard>

        <GlassCard style={styles.halfCard}>
          <View style={styles.cardHeader}>
            <Sun size={16} color={light ? toneColor(light.tone) : palette.textMuted} />
            <Text style={[styles.label, { color: palette.textSecondary }]}>Ortam Işığı</Text>
          </View>

          <View style={styles.valueRow}>
            <Text style={[styles.metricValue, { color: palette.textPrimary }]}>
              {reading ? `${reading.ldr_value}` : '—'}
            </Text>
            <Text style={[styles.metricUnit, { color: palette.textMuted }]}>LDR</Text>
          </View>

          {light ? (
            <>
              <View style={[styles.barTrack, { backgroundColor: palette.surfaceElevated }]}>
                <View
                  style={[
                    styles.barFill,
                    { width: `${light.percent}%`, backgroundColor: toneColor(light.tone) },
                  ]}
                />
              </View>
              <StatusBadge label={light.label} tone={light.tone} compact />
            </>
          ) : (
            <StatusBadge label="Veri bekleniyor" tone="neutral" compact />
          )}
        </GlassCard>
      </View>

      {reading?.knock_detected ? (
        <GlassCard accentBorderColor={palette.statusWarning} style={styles.knockBanner}>
          <BellRing size={18} color={palette.statusWarning} />
          <Text style={[styles.knockText, { color: palette.statusWarning }]}>
            Kapı tıklaması algılandı!
          </Text>
        </GlassCard>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  wrapper: {
    gap: 10,
  },
  row: {
    flexDirection: 'row',
    gap: 12,
  },
  halfCard: {
    flex: 1,
    gap: 10,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
  },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
  },
  metricValue: {
    fontSize: 26,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  metricUnit: {
    fontSize: 12,
    fontWeight: '600',
  },
  barTrack: {
    height: 6,
    borderRadius: RADIUS.full,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: RADIUS.full,
  },
  knockBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
  },
  knockText: {
    fontSize: 13,
    fontWeight: '700',
  },
});
