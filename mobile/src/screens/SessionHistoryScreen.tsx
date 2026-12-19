import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
  type ListRenderItem,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { History, RefreshCw, WifiOff } from 'lucide-react-native';
import { SessionDetailModal } from '../components/history/SessionDetailModal';
import { SessionHistoryItem } from '../components/history/SessionHistoryItem';
import { EmptyState } from '../components/ui/EmptyState';
import { GlassCard } from '../components/ui/GlassCard';
import { SkeletonLoader } from '../components/ui/SkeletonLoader';
import { useServerConfig } from '../context/ServerConfigContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { ApiError } from '../lib/apiClient';
import { RADIUS } from '../theme/tokens';
import type { FocusSession } from '../types/api';

type HistoryFilter = 'all' | 'completed' | 'clean';

const PAGE_SIZE = 20;

const FILTER_OPTIONS: { key: HistoryFilter; label: string }[] = [
  { key: 'all', label: 'Tümü' },
  { key: 'completed', label: 'Tamamlanan' },
  { key: 'clean', label: 'Kesintisiz' },
];

interface SessionHistoryScreenProps {
  onOpenSettings: () => void;
}

const keyExtractor = (item: FocusSession) => String(item.id);

export const SessionHistoryScreen = React.memo(function SessionHistoryScreen({
  onOpenSettings,
}: SessionHistoryScreenProps) {
  const { palette } = useTheme();
  const { isHydrated, apiClient } = useServerConfig();
  const { showToast } = useToast();

  const [sessions, setSessions] = useState<FocusSession[]>([]);
  const [filter, setFilter] = useState<HistoryFilter>('all');
  const [selectedSession, setSelectedSession] = useState<FocusSession | null>(null);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isMountedRef = useRef(true);
  const offsetRef = useRef(0);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const fetchSessions = useCallback(
    async (mode: 'initial' | 'refresh' | 'more') => {
      if (mode === 'initial') setLoading(true);
      if (mode === 'refresh') setRefreshing(true);
      if (mode === 'more') setLoadingMore(true);

      const nextOffset = mode === 'more' ? offsetRef.current : 0;
      if (mode !== 'more') {
        setErrorMessage(null);
      }

      try {
        const batch = await apiClient.listSessions({
          limit: PAGE_SIZE,
          offset: nextOffset,
        });
        if (!isMountedRef.current) return;

        if (mode === 'more') {
          setSessions((prev) => {
            const seen = new Set(prev.map((s) => s.id));
            const unique = batch.filter((s) => !seen.has(s.id));
            return [...prev, ...unique];
          });
          offsetRef.current = nextOffset + batch.length;
        } else {
          setSessions(batch);
          offsetRef.current = batch.length;
        }
        setHasMore(batch.length === PAGE_SIZE);
      } catch (err) {
        if (!isMountedRef.current) return;
        const message =
          err instanceof ApiError
            ? err.detail
            : err instanceof Error
              ? err.message
              : 'Geçmiş seanslar yüklenemedi.';
        setErrorMessage(message);
        if (mode === 'initial') {
          showToast({
            title: 'Geçmiş Alınamadı',
            message,
            variant: 'error',
          });
        }
      } finally {
        if (isMountedRef.current) {
          setLoading(false);
          setRefreshing(false);
          setLoadingMore(false);
        }
      }
    },
    [apiClient, showToast],
  );

  useEffect(() => {
    if (!isHydrated) return;
    void fetchSessions('initial');
  }, [fetchSessions, isHydrated]);

  const handleRefresh = useCallback(() => {
    void fetchSessions('refresh');
  }, [fetchSessions]);

  const handleLoadMore = useCallback(() => {
    if (loading || refreshing || loadingMore || !hasMore || errorMessage) return;
    void fetchSessions('more');
  }, [errorMessage, fetchSessions, hasMore, loading, loadingMore, refreshing]);

  const handleSelectSession = useCallback((session: FocusSession) => {
    Haptics.selectionAsync().catch(() => {});
    setSelectedSession(session);
  }, []);

  const handleCloseModal = useCallback(() => {
    setSelectedSession(null);
  }, []);

  const filteredSessions = useMemo(() => {
    switch (filter) {
      case 'completed':
        return sessions.filter((s) => !s.is_active);
      case 'clean':
        return sessions.filter((s) => s.interruption_count === 0);
      default:
        return sessions;
    }
  }, [filter, sessions]);

  const renderItem: ListRenderItem<FocusSession> = useCallback(
    ({ item }) => <SessionHistoryItem session={item} onPress={handleSelectSession} />,
    [handleSelectSession],
  );

  const listHeader = useMemo(
    () => (
      <View style={styles.headerBlock}>
        <Text style={[styles.heading, { color: palette.textPrimary }]}>Geçmiş Seanslar</Text>
        <Text style={[styles.subheading, { color: palette.textSecondary }]}>
          Detay ve kesinti kaydını incelemek için bir seansa dokunun
        </Text>

        <View style={styles.filterRow}>
          {FILTER_OPTIONS.map((opt) => {
            const active = filter === opt.key;
            return (
              <Pressable
                key={opt.key}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setFilter(opt.key);
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={[
                  styles.filterChip,
                  {
                    backgroundColor: active ? palette.accentSoft : palette.surfaceElevated,
                    borderColor: active ? palette.accent : palette.borderGlass,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.filterLabel,
                    { color: active ? palette.accent : palette.textSecondary },
                  ]}
                >
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {errorMessage && sessions.length > 0 ? (
          <GlassCard accentBorderColor={palette.statusWarning} style={styles.errorBanner}>
            <View style={styles.errorRow}>
              <WifiOff size={15} color={palette.statusWarning} />
              <Text style={[styles.errorText, { color: palette.textSecondary }]} numberOfLines={2}>
                {errorMessage}
              </Text>
              <Pressable
                onPress={handleRefresh}
                accessibilityRole="button"
                style={[
                  styles.retryPill,
                  { backgroundColor: palette.accentSoft, borderColor: palette.accent },
                ]}
              >
                <RefreshCw size={12} color={palette.accent} />
                <Text style={[styles.retryPillText, { color: palette.accent }]}>Yenile</Text>
              </Pressable>
            </View>
          </GlassCard>
        ) : null}
      </View>
    ),
    [errorMessage, filter, handleRefresh, palette, sessions.length],
  );

  const listEmpty = useMemo(() => {
    if (loading) {
      return (
        <View style={styles.skeletonList}>
          {[0, 1, 2, 3].map((idx) => (
            <GlassCard key={idx} style={styles.skeletonCard}>
              <View style={styles.skeletonTop}>
                <SkeletonLoader width={140} height={16} />
                <SkeletonLoader width={68} height={22} borderRadius={999} />
              </View>
              <SkeletonLoader width="70%" height={14} />
            </GlassCard>
          ))}
        </View>
      );
    }

    if (errorMessage && sessions.length === 0) {
      return (
        <GlassCard>
          <EmptyState
            icon={<WifiOff size={24} color={palette.statusFocus} />}
            title="Seans Geçmişine Ulaşılamıyor"
            description={errorMessage}
            actionLabel="Sunucu Ayarlarına Git"
            onAction={onOpenSettings}
          />
        </GlassCard>
      );
    }

    return (
      <GlassCard>
        <EmptyState
          icon={<History size={24} color={palette.textMuted} />}
          title={filter === 'all' ? 'Henüz Seans Kaydı Yok' : 'Bu Filtrede Seans Bulunamadı'}
          description={
            filter === 'all'
              ? 'Canlı Kontrol ekranından ilk odak seansınızı başlattığınızda geçmiş burada listelenir.'
              : 'Farklı bir filtre seçerek diğer odak seanslarınızı görüntüleyebilirsiniz.'
          }
          actionLabel={filter !== 'all' ? 'Tümünü Göster' : undefined}
          onAction={filter !== 'all' ? () => setFilter('all') : undefined}
        />
      </GlassCard>
    );
  }, [errorMessage, filter, loading, onOpenSettings, palette, sessions.length]);

  const listFooter = useMemo(() => {
    if (!loadingMore) return null;
    return (
      <View style={styles.footerLoader}>
        <ActivityIndicator size="small" color={palette.accent} />
        <Text style={[styles.footerText, { color: palette.textMuted }]}>
          Daha fazla seans yükleniyor...
        </Text>
      </View>
    );
  }, [loadingMore, palette]);

  return (
    <View style={styles.container}>
      <FlatList
        data={filteredSessions}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={listEmpty}
        ListFooterComponent={listFooter}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        initialNumToRender={10}
        maxToRenderPerBatch={10}
        windowSize={7}
        removeClippedSubviews
        onEndReached={handleLoadMore}
        onEndReachedThreshold={0.4}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={palette.accent}
          />
        }
      />

      <SessionDetailModal session={selectedSession} onClose={handleCloseModal} />
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  listContent: {
    padding: 16,
    paddingBottom: 32,
  },
  headerBlock: {
    gap: 10,
    marginBottom: 14,
  },
  heading: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  subheading: {
    fontSize: 13,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
  },
  filterChip: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: RADIUS.full,
    paddingVertical: 9,
    minHeight: 40,
  },
  filterLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  errorBanner: {
    marginTop: 2,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  errorText: {
    flex: 1,
    fontSize: 12,
  },
  retryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderRadius: RADIUS.full,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  retryPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  skeletonList: {
    gap: 12,
  },
  skeletonCard: {
    gap: 10,
  },
  skeletonTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  footerLoader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
  },
  footerText: {
    fontSize: 12,
  },
});
