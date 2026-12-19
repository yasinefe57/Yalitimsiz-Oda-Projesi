import './global.css';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { StatusBar } from 'expo-status-bar';
import { BarChart3, History, Moon, Radio, Settings, Shield, Sun } from 'lucide-react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBadge, type StatusTone } from './src/components/ui/StatusBadge';
import { ToastBanner } from './src/components/ui/ToastBanner';
import { LiveRoomProvider, useLiveRoom } from './src/context/LiveRoomContext';
import { NotificationsProvider } from './src/context/NotificationsContext';
import { ServerConfigProvider } from './src/context/ServerConfigContext';
import { ThemeProvider, useTheme } from './src/context/ThemeContext';
import { ToastProvider } from './src/context/ToastContext';
import { AnalyticsScreen } from './src/screens/AnalyticsScreen';
import { LiveControlScreen } from './src/screens/LiveControlScreen';
import { ServerSettingsScreen } from './src/screens/ServerSettingsScreen';
import { SessionHistoryScreen } from './src/screens/SessionHistoryScreen';
import { RADIUS } from './src/theme/tokens';
import type { WsConnectionStatus } from './src/types/api';

type ActiveTab = 'control' | 'analytics' | 'history' | 'settings';

const TABS: {
  key: ActiveTab;
  label: string;
  accessibilityLabel: string;
}[] = [
  { key: 'control', label: 'Canlı', accessibilityLabel: 'Canlı Kontrol sekmesi' },
  { key: 'analytics', label: 'Analitik', accessibilityLabel: 'Odak Analitiği sekmesi' },
  { key: 'history', label: 'Geçmiş', accessibilityLabel: 'Geçmiş Seanslar sekmesi' },
  { key: 'settings', label: 'Ayarlar', accessibilityLabel: 'Sunucu ve Bildirim Ayarları sekmesi' },
];

function getWsBadge(status: WsConnectionStatus): { label: string; tone: StatusTone } {
  switch (status) {
    case 'connected':
      return { label: 'CANLI', tone: 'available' };
    case 'connecting':
      return { label: 'BAĞLANIYOR', tone: 'accent' };
    case 'reconnecting':
      return { label: 'YENİDEN', tone: 'warning' };
    default:
      return { label: 'ÇEVRİMDIŞI', tone: 'focus' };
  }
}

function AppShell() {
  const { palette, isDark, toggleTheme } = useTheme();
  const { wsStatus } = useLiveRoom();
  const [activeTab, setActiveTab] = useState<ActiveTab>('control');

  const fadeAnim = useRef(new Animated.Value(1)).current;
  const slideAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    fadeAnim.setValue(0.35);
    slideAnim.setValue(8);
    const anim = Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 180,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 180,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);
    anim.start();
    return () => {
      anim.stop();
    };
  }, [activeTab, fadeAnim, slideAnim]);

  const handleSelectTab = useCallback((tab: ActiveTab) => {
    setActiveTab((prev) => {
      if (prev !== tab) {
        Haptics.selectionAsync().catch(() => {});
      }
      return tab;
    });
  }, []);

  const handleOpenSettings = useCallback(() => {
    handleSelectTab('settings');
  }, [handleSelectTab]);

  const handleConnected = useCallback(() => {
    handleSelectTab('control');
  }, [handleSelectTab]);

  const handleToggleTheme = useCallback(() => {
    Haptics.selectionAsync().catch(() => {});
    toggleTheme();
  }, [toggleTheme]);

  const wsBadge = getWsBadge(wsStatus);

  const renderTabIcon = (key: ActiveTab, color: string) => {
    switch (key) {
      case 'control':
        return <Radio size={19} color={color} />;
      case 'analytics':
        return <BarChart3 size={19} color={color} />;
      case 'history':
        return <History size={19} color={color} />;
      default:
        return <Settings size={19} color={color} />;
    }
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: palette.bgCanvas }]}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <ToastBanner />

      <View
        style={[
          styles.topBar,
          { backgroundColor: palette.surfaceGlass, borderBottomColor: palette.borderGlass },
        ]}
      >
        <View style={styles.brandRow}>
          <View style={[styles.brandIcon, { backgroundColor: palette.accentSoft }]}>
            <Shield size={18} color={palette.accent} />
          </View>
          <View>
            <Text style={[styles.brandTitle, { color: palette.textPrimary }]}>OdakGuard</Text>
            <Text style={[styles.brandSub, { color: palette.textMuted }]}>{palette.label}</Text>
          </View>
        </View>

        <View style={styles.topActions}>
          <StatusBadge label={wsBadge.label} tone={wsBadge.tone} compact />
          <Pressable
            onPress={handleToggleTheme}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={isDark ? 'Daylight temasına geç' : 'Focus Dark temasına geç'}
            style={({ pressed }) => [
              styles.themeBtn,
              {
                backgroundColor: palette.surfaceElevated,
                borderColor: palette.borderGlass,
                opacity: pressed ? 0.72 : 1,
              },
            ]}
          >
            {isDark ? (
              <Sun size={18} color={palette.statusWarning} />
            ) : (
              <Moon size={18} color={palette.accent} />
            )}
          </Pressable>
        </View>
      </View>

      <Animated.View
        style={[
          styles.content,
          {
            opacity: fadeAnim,
            transform: [{ translateY: slideAnim }],
          },
        ]}
      >
        {activeTab === 'control' ? (
          <LiveControlScreen onOpenSettings={handleOpenSettings} />
        ) : activeTab === 'analytics' ? (
          <AnalyticsScreen onOpenSettings={handleOpenSettings} />
        ) : activeTab === 'history' ? (
          <SessionHistoryScreen onOpenSettings={handleOpenSettings} />
        ) : (
          <ServerSettingsScreen onConnected={handleConnected} />
        )}
      </Animated.View>

      <View
        accessibilityRole="tablist"
        style={[
          styles.bottomBar,
          { backgroundColor: palette.surfaceGlass, borderTopColor: palette.borderGlass },
        ]}
      >
        {TABS.map((tab) => {
          const active = activeTab === tab.key;
          const color = active ? palette.accent : palette.textSecondary;
          return (
            <Pressable
              key={tab.key}
              onPress={() => handleSelectTab(tab.key)}
              accessibilityRole="tab"
              accessibilityLabel={tab.accessibilityLabel}
              accessibilityState={{ selected: active }}
              style={({ pressed }) => [
                styles.tabItem,
                active && { backgroundColor: palette.accentSoft },
                pressed && { opacity: 0.8 },
              ]}
            >
              {renderTabIcon(tab.key, color)}
              <Text style={[styles.tabLabel, { color }]} numberOfLines={1}>
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <ToastProvider>
          <NotificationsProvider>
            <ServerConfigProvider>
              <LiveRoomProvider>
                <AppShell />
              </LiveRoomProvider>
            </ServerConfigProvider>
          </NotificationsProvider>
        </ToastProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderBottomWidth: 1,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  brandIcon: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTitle: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  brandSub: {
    fontSize: 11,
    fontWeight: '600',
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  themeBtn: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flex: 1,
  },
  bottomBar: {
    flexDirection: 'row',
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 6,
    borderTopWidth: 1,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 8,
    minHeight: 50,
    borderRadius: RADIUS.md,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '700',
  },
});
