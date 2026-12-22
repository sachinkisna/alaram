import React, { useMemo } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { AlarmClock, CheckSquare, Moon } from 'lucide-react-native';
import AlarmsScreen from '../app/(tabs)/index';
import RemindersScreen from '../app/(tabs)/reminders';
import SleepAndWorldClockScreen from '../app/(tabs)/sleep';
import AlarmModalScreen from '../app/alarm-modal';
import RingingScreen from '../app/ringing';
import { ThemePickerModal } from '../components/ThemePickerModal';
import type { ThemePalette } from '../constants/theme';
import { AlarmProvider } from '../context/AlarmContext';
import { ThemeProvider, useTheme } from '../context/ThemeContext';
import { ExpoRouterProvider, useRouterInternal } from './runtime/expo-router';

function ExpoAppShell() {
  const { current, activeTab, setActiveTab } = useRouterInternal();
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  if (current.pathname === '/ringing') {
    return (
      <View style={styles.root}>
        <RingingScreen />
        <ThemePickerModal />
      </View>
    );
  }

  if (current.pathname === '/alarm-modal') {
    return (
      <View style={styles.root}>
        <AlarmModalScreen />
        <ThemePickerModal />
      </View>
    );
  }

  const isAlarmsActive = activeTab === 'index';
  const isRemindersActive = activeTab === 'reminders';
  const isSleepActive = activeTab === 'sleep';

  return (
    <View style={styles.root}>
      <View style={styles.screenBody}>
        {isAlarmsActive ? (
          <AlarmsScreen />
        ) : isRemindersActive ? (
          <RemindersScreen />
        ) : (
          <SleepAndWorldClockScreen />
        )}
      </View>

      {/* Bottom Tab Navigation matching /app/(tabs)/_layout.tsx */}
      <View style={styles.tabBarOuter}>
        <View style={styles.tabBarInner}>
          <TouchableOpacity
            style={styles.tabItem}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setActiveTab('index');
            }}
            accessibilityLabel="Alarms tab"
          >
            <AlarmClock
              size={21}
              color={isAlarmsActive ? theme.accent : theme.textMuted}
            />
            <Text
              style={[
                styles.tabLabel,
                isAlarmsActive && styles.tabLabelActive,
              ]}
            >
              Alarms
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.tabItem}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setActiveTab('reminders');
            }}
            accessibilityLabel="Reminders tab"
          >
            <CheckSquare
              size={21}
              color={isRemindersActive ? theme.accent : theme.textMuted}
            />
            <Text
              style={[
                styles.tabLabel,
                isRemindersActive && styles.tabLabelActive,
              ]}
            >
              Reminders
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.tabItem}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setActiveTab('sleep');
            }}
            accessibilityLabel="World and Sleep tab"
          >
            <Moon
              size={21}
              color={isSleepActive ? theme.accent : theme.textMuted}
            />
            <Text
              style={[
                styles.tabLabel,
                isSleepActive && styles.tabLabelActive,
              ]}
            >
              World & Sleep
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <ThemePickerModal />
    </View>
  );
}

export default function App() {
  return (
    <ExpoRouterProvider>
      <SafeAreaProvider>
        <ThemeProvider>
          <AlarmProvider>
            <ExpoAppShell />
          </AlarmProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </ExpoRouterProvider>
  );
}

const createStyles = (theme: ThemePalette) =>
  StyleSheet.create({
    root: {
      flex: 1,
      height: '100vh',
      backgroundColor: theme.bg,
      overflow: 'hidden',
    },
    screenBody: {
      flex: 1,
      overflow: 'hidden',
    },
    tabBarOuter: {
      height: 62,
      backgroundColor: theme.navBg,
      borderTopWidth: 1,
      borderTopColor: theme.border,
      justifyContent: 'center',
      alignItems: 'center',
      flexShrink: 0,
    },
    tabBarInner: {
      flexDirection: 'row',
      width: '100%',
      maxWidth: 520,
      height: '100%',
    },
    tabItem: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 4,
      minHeight: 48,
    },
    tabLabel: {
      fontSize: 11,
      fontWeight: '600',
      color: theme.textMuted,
    },
    tabLabelActive: {
      color: theme.accent,
    },
  });
