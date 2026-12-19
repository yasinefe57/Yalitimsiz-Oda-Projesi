import './global.css';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Moon, Radio, Settings, Shield, Sun } from 'lucide-react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBadge, type StatusTone } from './src/components/ui/StatusBadge';
import { ToastBanner } from './src/components/ui/ToastBanner';
import { ServerConfigProvider } from './src/context/ServerConfigContext';
import { ThemeProvider, useTheme } from './src/context/ThemeContext';
import { ToastProvider } from './src/context/ToastContext';
import { LiveControlScreen } from './src/screens/LiveControlScreen';
import { ServerSettingsScreen } from './src/screens/ServerSettingsScreen';
import { RADIUS } from './src/theme/tokens';
import type { WsConnectionStatus } from './src/types/api';

type ActiveTab = 'control' | 'settings';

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
  const [activeTab, setActiveTab] = useState<ActiveTab>('control');
  const [wsStatus, setWsStatus] = useState<WsConnectionStatus>('connecting');

  const wsBadge = getWsBadge(wsStatus);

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
            onPress={toggleTheme}
            accessibilityRole="button"
            accessibilityLabel="Temayı değiştir"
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
              <Sun size={17} color={palette.statusWarning} />
            ) : (
              <Moon size={17} color={palette.accent} />
            )}
          </Pressable>
        </View>
      </View>

      <View style={styles.content}>
        {activeTab === 'control' ? (
          <LiveControlScreen
            onOpenSettings={() => setActiveTab('settings')}
            onSocketStatusChange={setWsStatus}
          />
        ) : (
          <ServerSettingsScreen onConnected={() => setActiveTab('control')} />
        )}
      </View>

      <View
        style={[
          styles.bottomBar,
          { backgroundColor: palette.surfaceGlass, borderTopColor: palette.borderGlass },
        ]}
      >
        <Pressable
          onPress={() => setActiveTab('control')}
          style={[
            styles.tabItem,
            activeTab === 'control' && { backgroundColor: palette.accentSoft },
          ]}
        >
          <Radio
            size={19}
            color={activeTab === 'control' ? palette.accent : palette.textSecondary}
          />
          <Text
            style={[
              styles.tabLabel,
              { color: activeTab === 'control' ? palette.accent : palette.textSecondary },
            ]}
          >
            Canlı Kontrol
          </Text>
        </Pressable>

        <Pressable
          onPress={() => setActiveTab('settings')}
          style={[
            styles.tabItem,
            activeTab === 'settings' && { backgroundColor: palette.accentSoft },
          ]}
        >
          <Settings
            size={19}
            color={activeTab === 'settings' ? palette.accent : palette.textSecondary}
          />
          <Text
            style={[
              styles.tabLabel,
              { color: activeTab === 'settings' ? palette.accent : palette.textSecondary },
            ]}
          >
            Sunucu Ayarları
          </Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <ToastProvider>
          <ServerConfigProvider>
            <AppShell />
          </ServerConfigProvider>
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
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  brandIcon: {
    width: 34,
    height: 34,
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
    width: 36,
    height: 36,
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
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
    borderTopWidth: 1,
  },
  tabItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 11,
    borderRadius: RADIUS.md,
  },
  tabLabel: {
    fontSize: 13,
    fontWeight: '700',
  },
});
