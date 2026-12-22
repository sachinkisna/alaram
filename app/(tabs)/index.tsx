import React, { useMemo } from 'react';
import {
  ActivityIndicator,
  FlatList,
  SafeAreaView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { AlarmClock, BellRing, Palette, Plus, X } from 'lucide-react-native';
import { AlarmCard } from '../../components/AlarmCard';
import { FONTS, type ThemePalette } from '../../constants/theme';
import { useAlarms } from '../../context/AlarmContext';
import { useTheme } from '../../context/ThemeContext';
import type { Alarm } from '../../types/alarm';
import {
  formatClockParts,
  formatCountdown,
  formatFullDate,
  getNextScheduledAlarm,
} from '../../utils/timeHelpers';

export default function AlarmsScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isWide = width >= 920;
  const { theme, openThemePicker } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const {
    alarms,
    isHydrated,
    is24Hour,
    now,
    activeSnooze,
    toggleTimeFormat,
    toggleAlarm,
    deleteAlarm,
    triggerTestAlarm,
    cancelActiveSnooze,
  } = useAlarms();

  const clockParts = useMemo(() => formatClockParts(now, is24Hour), [now, is24Hour]);
  const fullDate = useMemo(() => formatFullDate(now), [now]);
  const nextScheduled = useMemo(
    () => getNextScheduledAlarm(alarms, now, activeSnooze),
    [alarms, now, activeSnooze]
  );

  const countdownText = useMemo(() => {
    if (!nextScheduled) return 'No active alarms';
    const prefix = nextScheduled.isSnooze ? 'Snoozed · rings in' : 'Alarm in';
    return formatCountdown(nextScheduled.triggerDate, now, prefix);
  }, [nextScheduled, now]);

  const activeCount = useMemo(() => alarms.filter((a) => a.enabled).length, [alarms]);

  const handleOpenCreate = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    router.push('/alarm-modal');
  };

  const handleEditAlarm = (alarm: Alarm) => {
    Haptics.selectionAsync().catch(() => {});
    router.push({ pathname: '/alarm-modal', params: { id: alarm.id } });
  };

  const handleTestAlarm = (alarm?: Alarm) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    triggerTestAlarm(alarm?.id);
  };

  const renderClockHero = () => (
    <View style={[styles.heroCard, isWide && styles.heroCardWide]}>
      {/* Top bar inside hero: Brand title + theme switcher + 12h/24h toggle */}
      <View style={styles.heroTopBar}>
        <Text style={styles.brandWordmark}>SmartWake</Text>

        <View style={styles.heroTopControls}>
          <TouchableOpacity
            style={styles.themeBtn}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              openThemePicker();
            }}
            accessibilityLabel="Change theme"
          >
            <Palette size={16} color={theme.textPrimary} />
          </TouchableOpacity>

          <View style={styles.formatToggle}>
            <TouchableOpacity
              style={[styles.formatBtn, !is24Hour && styles.formatBtnActive]}
              onPress={() => {
                if (is24Hour) {
                  Haptics.selectionAsync().catch(() => {});
                  toggleTimeFormat();
                }
              }}
              accessibilityLabel="Switch to 12-hour clock"
            >
              <Text style={[styles.formatBtnText, !is24Hour && styles.formatBtnTextActive]}>
                12H
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.formatBtn, is24Hour && styles.formatBtnActive]}
              onPress={() => {
                if (!is24Hour) {
                  Haptics.selectionAsync().catch(() => {});
                  toggleTimeFormat();
                }
              }}
              accessibilityLabel="Switch to 24-hour clock"
            >
              <Text style={[styles.formatBtnText, is24Hour && styles.formatBtnTextActive]}>
                24H
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* Live digital clock readout */}
      <View style={styles.clockSection}>
        <Text style={styles.dateText}>{fullDate}</Text>
        <View style={styles.clockDigitsRow}>
          <Text style={[styles.clockMain, isWide && styles.clockMainWide]}>
            {clockParts.time}
          </Text>
          <View style={styles.clockSideStack}>
            <Text style={styles.clockSeconds}>{clockParts.seconds}</Text>
            {clockParts.period ? (
              <Text style={styles.clockPeriod}>{clockParts.period}</Text>
            ) : null}
          </View>
        </View>

        {/* Next alarm countdown */}
        <View style={styles.countdownRow}>
          <AlarmClock
            size={15}
            color={nextScheduled ? theme.accent : theme.textMuted}
          />
          <Text
            style={[
              styles.countdownText,
              nextScheduled ? styles.countdownTextActive : styles.countdownTextMuted,
            ]}
          >
            {countdownText}
          </Text>
          {nextScheduled ? (
            <>
              <Text style={styles.countdownSep}>·</Text>
              <Text style={styles.countdownLabel} numberOfLines={1}>
                {nextScheduled.label}
              </Text>
            </>
          ) : null}
        </View>
      </View>

      {/* Active snooze banner if snoozed */}
      {activeSnooze ? (
        <View style={styles.snoozeBanner}>
          <View style={styles.snoozeBannerLeft}>
            <Text style={styles.snoozeBannerTitle}>Snooze Active</Text>
            <Text style={styles.snoozeBannerMeta}>
              {activeSnooze.alarmLabel} · Snooze #{activeSnooze.snoozesUsed}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.snoozeCancelBtn}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              cancelActiveSnooze();
            }}
            accessibilityLabel="Cancel active snooze"
          >
            <X size={14} color={theme.textPrimary} />
            <Text style={styles.snoozeCancelText}>Dismiss</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {/* Primary action row: Test Alarm Now + Add Alarm */}
      <View style={styles.heroActions}>
        <TouchableOpacity
          style={styles.testAlarmBtn}
          onPress={() => handleTestAlarm()}
          accessibilityLabel="Test Alarm Now"
        >
          <BellRing size={16} color={theme.accentText} />
          <Text style={styles.testAlarmBtnText}>Test Alarm Now</Text>
        </TouchableOpacity>

        {isWide ? (
          <TouchableOpacity
            style={styles.addSecondaryBtn}
            onPress={handleOpenCreate}
            accessibilityLabel="Create new alarm"
          >
            <Plus size={16} color={theme.textPrimary} />
            <Text style={styles.addSecondaryBtnText}>New Alarm</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );

  const renderEmptyState = () => (
    <View style={styles.emptyBox}>
      <AlarmClock size={32} color={theme.textMuted} />
      <Text style={styles.emptyTitle}>No alarms set</Text>
      <Text style={styles.emptySubtitle}>
        Tap the + button to schedule an alarm with custom tones and wake-up missions.
      </Text>
      <TouchableOpacity style={styles.emptyCta} onPress={handleOpenCreate}>
        <Plus size={16} color={theme.accentText} />
        <Text style={styles.emptyCtaText}>Add First Alarm</Text>
      </TouchableOpacity>
    </View>
  );

  const renderAlarmsSectionHeader = () => (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>Scheduled Alarms</Text>
      <Text style={styles.sectionMeta}>
        {activeCount} active · {alarms.length} total
      </Text>
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      {!isHydrated ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator color={theme.accent} size="large" />
        </View>
      ) : isWide ? (
        <View style={styles.wideWrapper}>
          <View style={styles.wideLeftCol}>{renderClockHero()}</View>
          <View style={styles.wideRightCol}>
            {renderAlarmsSectionHeader()}
            <FlatList
              data={alarms}
              keyExtractor={(item) => item.id}
              renderItem={({ item }) => (
                <AlarmCard
                  alarm={item}
                  is24Hour={is24Hour}
                  onPress={handleEditAlarm}
                  onToggle={(id, val) => {
                    toggleAlarm(id, val);
                  }}
                  onDelete={(id) => {
                    deleteAlarm(id);
                  }}
                  onTest={(a) => handleTestAlarm(a)}
                />
              )}
              ListEmptyComponent={renderEmptyState}
              ItemSeparatorComponent={() => <View style={styles.listGap} />}
              contentContainerStyle={styles.wideListContent}
              showsVerticalScrollIndicator={false}
            />
          </View>
        </View>
      ) : (
        <FlatList
          data={alarms}
          keyExtractor={(item) => item.id}
          ListHeaderComponent={
            <View style={styles.mobileHeaderStack}>
              {renderClockHero()}
              {renderAlarmsSectionHeader()}
            </View>
          }
          renderItem={({ item }) => (
            <AlarmCard
              alarm={item}
              is24Hour={is24Hour}
              onPress={handleEditAlarm}
              onToggle={(id, val) => {
                toggleAlarm(id, val);
              }}
              onDelete={(id) => {
                deleteAlarm(id);
              }}
              onTest={(a) => handleTestAlarm(a)}
            />
          )}
          ListEmptyComponent={renderEmptyState}
          ItemSeparatorComponent={() => <View style={styles.listGap} />}
          contentContainerStyle={styles.mobileListContent}
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* Floating "+" Action Button in thumb zone */}
      <TouchableOpacity
        style={[styles.fab, isWide && styles.fabWide]}
        onPress={handleOpenCreate}
        activeOpacity={0.85}
        accessibilityLabel="Create new alarm"
      >
        <Plus size={26} color={theme.accentText} />
      </TouchableOpacity>
    </SafeAreaView>
  );
}

const createStyles = (theme: ThemePalette) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: theme.bg,
    },
    loadingWrap: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    mobileHeaderStack: {
      gap: 20,
      marginBottom: 14,
    },
    mobileListContent: {
      paddingHorizontal: 16,
      paddingTop: 14,
      paddingBottom: 108,
    },
    wideWrapper: {
      flex: 1,
      flexDirection: 'row',
      width: '100%',
      maxWidth: 1220,
      alignSelf: 'center',
      paddingHorizontal: 28,
      paddingTop: 28,
      paddingBottom: 24,
      gap: 28,
    },
    wideLeftCol: {
      width: 420,
      flexShrink: 0,
    },
    wideRightCol: {
      flex: 1,
      gap: 14,
    },
    wideListContent: {
      paddingBottom: 96,
    },
    heroCard: {
      backgroundColor: theme.surface,
      borderRadius: 24,
      borderWidth: 1,
      borderColor: theme.border,
      padding: 20,
      gap: 18,
    },
    heroCardWide: {
      padding: 26,
      gap: 22,
    },
    heroTopBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
    },
    heroTopControls: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    themeBtn: {
      width: 34,
      height: 34,
      borderRadius: 10,
      backgroundColor: theme.bg,
      borderWidth: 1,
      borderColor: theme.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    brandWordmark: {
      fontSize: 18,
      fontWeight: '700',
      color: theme.textPrimary,
      letterSpacing: -0.3,
    },
    formatToggle: {
      flexDirection: 'row',
      backgroundColor: theme.bg,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: theme.border,
      padding: 3,
      gap: 2,
    },
    formatBtn: {
      paddingHorizontal: 11,
      paddingVertical: 5,
      borderRadius: 7,
    },
    formatBtnActive: {
      backgroundColor: theme.surfaceElevated,
    },
    formatBtnText: {
      fontSize: 12,
      fontWeight: '600',
      color: theme.textMuted,
    },
    formatBtnTextActive: {
      color: theme.textPrimary,
    },
    clockSection: {
      gap: 6,
    },
    dateText: {
      fontSize: 14,
      fontWeight: '500',
      color: theme.textSecondary,
    },
    clockDigitsRow: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      gap: 10,
    },
    clockMain: {
      fontFamily: FONTS.mono,
      fontSize: 56,
      fontWeight: '700',
      color: theme.textPrimary,
      letterSpacing: -2,
      lineHeight: 62,
      fontVariant: ['tabular-nums'],
    },
    clockMainWide: {
      fontSize: 68,
      lineHeight: 74,
    },
    clockSideStack: {
      paddingBottom: 6,
      gap: 2,
    },
    clockSeconds: {
      fontFamily: FONTS.mono,
      fontSize: 20,
      fontWeight: '500',
      color: theme.textMuted,
      fontVariant: ['tabular-nums'],
    },
    clockPeriod: {
      fontSize: 13,
      fontWeight: '700',
      color: theme.accent,
      letterSpacing: 0.6,
    },
    countdownRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginTop: 6,
    },
    countdownText: {
      fontSize: 13,
      fontWeight: '600',
      fontVariant: ['tabular-nums'],
    },
    countdownTextActive: {
      color: theme.accent,
    },
    countdownTextMuted: {
      color: theme.textMuted,
    },
    countdownSep: {
      fontSize: 13,
      color: theme.textMuted,
    },
    countdownLabel: {
      fontSize: 13,
      color: theme.textSecondary,
      flexShrink: 1,
    },
    snoozeBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: theme.accentSoft,
      borderWidth: 1,
      borderColor: theme.accentBorder,
      borderRadius: 14,
      paddingHorizontal: 14,
      paddingVertical: 11,
      gap: 12,
    },
    snoozeBannerLeft: {
      gap: 2,
      flex: 1,
    },
    snoozeBannerTitle: {
      fontSize: 13,
      fontWeight: '700',
      color: theme.accent,
    },
    snoozeBannerMeta: {
      fontSize: 12,
      color: theme.textPrimary,
    },
    snoozeCancelBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 10,
      paddingVertical: 7,
      borderRadius: 10,
      backgroundColor: theme.surfaceElevated,
      borderWidth: 1,
      borderColor: theme.borderStrong,
    },
    snoozeCancelText: {
      fontSize: 12,
      fontWeight: '600',
      color: theme.textPrimary,
    },
    heroActions: {
      flexDirection: 'row',
      gap: 10,
    },
    testAlarmBtn: {
      flex: 1,
      height: 46,
      borderRadius: 14,
      backgroundColor: theme.accent,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      paddingHorizontal: 16,
    },
    testAlarmBtnText: {
      fontSize: 14,
      fontWeight: '700',
      color: theme.accentText,
    },
    addSecondaryBtn: {
      height: 46,
      borderRadius: 14,
      backgroundColor: theme.surfaceElevated,
      borderWidth: 1,
      borderColor: theme.borderStrong,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingHorizontal: 16,
    },
    addSecondaryBtnText: {
      fontSize: 14,
      fontWeight: '600',
      color: theme.textPrimary,
    },
    sectionHeader: {
      flexDirection: 'row',
      alignItems: 'baseline',
      justifyContent: 'space-between',
      paddingHorizontal: 2,
    },
    sectionTitle: {
      fontSize: 16,
      fontWeight: '700',
      color: theme.textPrimary,
    },
    sectionMeta: {
      fontSize: 13,
      fontWeight: '500',
      color: theme.textMuted,
      fontVariant: ['tabular-nums'],
    },
    listGap: {
      height: 12,
    },
    emptyBox: {
      backgroundColor: theme.surface,
      borderRadius: 22,
      borderWidth: 1,
      borderColor: theme.border,
      padding: 32,
      alignItems: 'center',
      gap: 10,
    },
    emptyTitle: {
      fontSize: 17,
      fontWeight: '700',
      color: theme.textPrimary,
      marginTop: 4,
    },
    emptySubtitle: {
      fontSize: 14,
      color: theme.textSecondary,
      textAlign: 'center',
      lineHeight: 20,
      maxWidth: 300,
    },
    emptyCta: {
      marginTop: 8,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: theme.accent,
      paddingHorizontal: 18,
      paddingVertical: 11,
      borderRadius: 12,
    },
    emptyCtaText: {
      fontSize: 14,
      fontWeight: '700',
      color: theme.accentText,
    },
    fab: {
      position: 'absolute',
      right: 20,
      bottom: 20,
      width: 58,
      height: 58,
      borderRadius: 18,
      backgroundColor: theme.accent,
      alignItems: 'center',
      justifyContent: 'center',
      shadowColor: theme.accent,
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.35,
      shadowRadius: 16,
      elevation: 8,
    },
    fabWide: {
      right: 32,
      bottom: 32,
    },
  });
