import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Modal,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import {
  AlarmClock,
  Check,
  Globe,
  Minus,
  Moon,
  Palette,
  Plus,
  Search,
  Sun,
  Trash2,
  X,
} from 'lucide-react-native';
import { FONTS, type ThemePalette } from '../../constants/theme';
import { useAlarms } from '../../context/AlarmContext';
import { useTheme } from '../../context/ThemeContext';
import type { WorldCity } from '../../types/alarm';
import {
  calculateBedtimesForWake,
  calculateWakeTimesFromNow,
  formatAlarmTime,
  getCityClockInfo,
  WORLD_CITY_CATALOG,
} from '../../utils/timeHelpers';

type CalculatorMode = 'sleep_now' | 'wake_at';

export default function SleepAndWorldClockScreen() {
  const { width } = useWindowDimensions();
  const isWide = width >= 920;
  const { theme, openThemePicker } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const {
    now,
    is24Hour,
    worldCities,
    addWorldCity,
    removeWorldCity,
    addAlarm,
  } = useAlarms();

  const [mode, setMode] = useState<CalculatorMode>('sleep_now');
  const [targetWakeHour, setTargetWakeHour] = useState<number>(7);
  const [targetWakeMinute, setTargetWakeMinute] = useState<number>(0);
  const [justCreatedKey, setJustCreatedKey] = useState<string | null>(null);
  const [cityModalVisible, setCityModalVisible] = useState<boolean>(false);
  const [citySearch, setCitySearch] = useState<string>('');

  const cycleOptions = useMemo(() => {
    if (mode === 'sleep_now') {
      return calculateWakeTimesFromNow(now);
    }
    return calculateBedtimesForWake(targetWakeHour, targetWakeMinute);
  }, [mode, now, targetWakeHour, targetWakeMinute]);

  const targetWakeFormatted = useMemo(
    () => formatAlarmTime(targetWakeHour, targetWakeMinute, is24Hour),
    [targetWakeHour, targetWakeMinute, is24Hour]
  );

  const filteredCatalog = useMemo(() => {
    const q = citySearch.trim().toLowerCase();
    const savedIds = new Set(worldCities.map((c) => c.id));
    return WORLD_CITY_CATALOG.filter((c) => {
      if (savedIds.has(c.id)) return false;
      if (!q) return true;
      return (
        c.city.toLowerCase().includes(q) ||
        c.country.toLowerCase().includes(q) ||
        c.timeZone.toLowerCase().includes(q)
      );
    });
  }, [citySearch, worldCities]);

  const adjustTargetWake = (deltaMinutes: number) => {
    Haptics.selectionAsync().catch(() => {});
    const total = (targetWakeHour * 60 + targetWakeMinute + deltaMinutes + 1440) % 1440;
    setTargetWakeHour(Math.floor(total / 60));
    setTargetWakeMinute(total % 60);
  };

  const handleQuickSetAlarm = async (hour: number, minute: number, cycles: number) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    const key = `${hour}:${minute}:${cycles}`;
    await addAlarm({
      hour,
      minute,
      label: `Sleep Cycle (${cycles} cycles)`,
      enabled: true,
      repeatDays: [],
      ringtone: 'sunrise_chime',
      vibrate: true,
      gradualFadeIn: true,
      snoozeDuration: 5,
      maxSnoozes: 3,
      mission: 'none',
    });
    setJustCreatedKey(key);
    setTimeout(() => {
      setJustCreatedKey((curr) => (curr === key ? null : curr));
    }, 2600);
  };

  const handleAddCity = (city: WorldCity) => {
    Haptics.selectionAsync().catch(() => {});
    addWorldCity(city);
    setCityModalVisible(false);
    setCitySearch('');
  };

  const renderSleepCalculator = () => (
    <View style={styles.panel}>
      <View style={styles.panelHeader}>
        <View style={styles.panelTitleGroup}>
          <Text style={styles.panelTitle}>Sleep Cycle Calculator</Text>
          <Text style={styles.panelSubtitle}>
            Based on 90-minute REM cycles plus 15 min average fall-asleep time
          </Text>
        </View>
      </View>

      {/* Mode segmented switch */}
      <View style={styles.modeSwitch}>
        <TouchableOpacity
          style={[styles.modeBtn, mode === 'sleep_now' && styles.modeBtnActive]}
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            setMode('sleep_now');
          }}
        >
          <Text
            style={[
              styles.modeBtnText,
              mode === 'sleep_now' && styles.modeBtnTextActive,
            ]}
          >
            Sleep Now
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.modeBtn, mode === 'wake_at' && styles.modeBtnActive]}
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            setMode('wake_at');
          }}
        >
          <Text
            style={[
              styles.modeBtnText,
              mode === 'wake_at' && styles.modeBtnTextActive,
            ]}
          >
            Wake At Target
          </Text>
        </TouchableOpacity>
      </View>

      {mode === 'sleep_now' ? (
        <Text style={styles.promptLine}>
          If you head to bed right now, aim to wake at one of these cycle boundaries:
        </Text>
      ) : (
        <View style={styles.targetWakeBar}>
          <View>
            <Text style={styles.targetWakeLabel}>Target Wake Time</Text>
            <View style={styles.targetWakeDigitsRow}>
              <Text style={styles.targetWakeDigits}>{targetWakeFormatted.time}</Text>
              {targetWakeFormatted.period ? (
                <Text style={styles.targetWakePeriod}>{targetWakeFormatted.period}</Text>
              ) : null}
            </View>
          </View>

          <View style={styles.stepperGroup}>
            <TouchableOpacity
              style={styles.stepperBtn}
              onPress={() => adjustTargetWake(-15)}
              accessibilityLabel="Subtract 15 minutes"
            >
              <Minus size={16} color={theme.textPrimary} />
            </TouchableOpacity>
            <Text style={styles.stepperUnit}>15m</Text>
            <TouchableOpacity
              style={styles.stepperBtn}
              onPress={() => adjustTargetWake(15)}
              accessibilityLabel="Add 15 minutes"
            >
              <Plus size={16} color={theme.textPrimary} />
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Cycle Option Cards */}
      <View style={styles.cycleList}>
        {cycleOptions.map((opt) => {
          const formatted = formatAlarmTime(opt.hour, opt.minute, is24Hour);
          const isOptimal = opt.quality === 'Optimal';
          const key = `${opt.hour}:${opt.minute}:${opt.cycles}`;
          const isCreated = justCreatedKey === key;

          return (
            <View
              key={`cycle_${opt.cycles}`}
              style={[styles.cycleRow, isOptimal && styles.cycleRowOptimal]}
            >
              <View style={styles.cycleLeft}>
                <View style={styles.cycleTimeRow}>
                  <Text style={styles.cycleTime}>{formatted.time}</Text>
                  {formatted.period ? (
                    <Text style={styles.cyclePeriod}>{formatted.period}</Text>
                  ) : null}
                </View>
                <Text style={styles.cycleMeta}>
                  {opt.cycles} cycles · {opt.durationLabel} · {opt.quality}
                </Text>
                <Text style={styles.cycleNote}>{opt.note}</Text>
              </View>

              {mode === 'sleep_now' ? (
                <TouchableOpacity
                  style={[
                    styles.setCycleAlarmBtn,
                    isCreated && styles.setCycleAlarmBtnDone,
                  ]}
                  onPress={() => handleQuickSetAlarm(opt.hour, opt.minute, opt.cycles)}
                  accessibilityLabel={`Set alarm for ${formatted.time} ${formatted.period}`}
                >
                  {isCreated ? (
                    <>
                      <Check size={14} color={theme.white} />
                      <Text style={styles.setCycleAlarmTextDone}>Added</Text>
                    </>
                  ) : (
                    <>
                      <AlarmClock size={14} color={theme.accent} />
                      <Text style={styles.setCycleAlarmText}>Set Alarm</Text>
                    </>
                  )}
                </TouchableOpacity>
              ) : (
                <Text style={styles.bedtimeLabel}>Bedtime</Text>
              )}
            </View>
          );
        })}
      </View>
    </View>
  );

  const renderWorldClock = () => (
    <View style={styles.panel}>
      <View style={styles.worldHeader}>
        <View style={styles.panelTitleGroup}>
          <Text style={styles.panelTitle}>World Clock</Text>
          <Text style={styles.panelSubtitle}>
            {worldCities.length} saved {worldCities.length === 1 ? 'city' : 'cities'}
          </Text>
        </View>

        <TouchableOpacity
          style={styles.addCityBtn}
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            setCityModalVisible(true);
          }}
          accessibilityLabel="Add world city"
        >
          <Plus size={15} color={theme.accentText} />
          <Text style={styles.addCityBtnText}>Add City</Text>
        </TouchableOpacity>
      </View>

      {worldCities.length === 0 ? (
        <View style={styles.emptyCities}>
          <Globe size={28} color={theme.textMuted} />
          <Text style={styles.emptyCitiesText}>No saved world cities yet.</Text>
        </View>
      ) : (
        <View style={styles.cityList}>
          {worldCities.map((city) => {
            const info = getCityClockInfo(city.timeZone, now, is24Hour);
            return (
              <View key={city.id} style={styles.cityRow}>
                <View style={styles.cityLeft}>
                  <View style={styles.cityNameRow}>
                    {info.isDaytime ? (
                      <Sun size={14} color={theme.accent} />
                    ) : (
                      <Moon size={14} color={theme.textSecondary} />
                    )}
                    <Text style={styles.cityName}>{city.city}</Text>
                  </View>
                  <Text style={styles.cityMeta}>
                    {city.country} · {info.relativeDayOffset}
                  </Text>
                </View>

                <View style={styles.cityRight}>
                  <View style={styles.cityTimeRow}>
                    <Text style={styles.cityTime}>{info.time}</Text>
                    {info.period ? (
                      <Text style={styles.cityPeriod}>{info.period}</Text>
                    ) : null}
                  </View>
                  <TouchableOpacity
                    style={styles.removeCityBtn}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      removeWorldCity(city.id);
                    }}
                    accessibilityLabel={`Remove ${city.city}`}
                  >
                    <Trash2 size={14} color={theme.textMuted} />
                  </TouchableOpacity>
                </View>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          isWide && styles.scrollContentWide,
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.pageHeader}>
          <View style={styles.pageHeaderText}>
            <Text style={styles.pageTitle}>World & Sleep</Text>
            <Text style={styles.pageSubtitle}>
              Align wake times with natural 90-minute cycles and track global time zones
            </Text>
          </View>
          <TouchableOpacity
            style={styles.themeBtn}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              openThemePicker();
            }}
            accessibilityLabel="Change theme"
          >
            <Palette size={17} color={theme.textPrimary} />
          </TouchableOpacity>
        </View>

        {isWide ? (
          <View style={styles.wideGrid}>
            <View style={styles.wideCol}>{renderSleepCalculator()}</View>
            <View style={styles.wideCol}>{renderWorldClock()}</View>
          </View>
        ) : (
          <View style={styles.mobileStack}>
            {renderSleepCalculator()}
            {renderWorldClock()}
          </View>
        )}
      </ScrollView>

      {/* Add World City Modal */}
      <Modal
        visible={cityModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setCityModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add World City</Text>
              <TouchableOpacity
                style={styles.modalCloseBtn}
                onPress={() => setCityModalVisible(false)}
                accessibilityLabel="Close city picker"
              >
                <X size={20} color={theme.textSecondary} />
              </TouchableOpacity>
            </View>

            <View style={styles.searchWrap}>
              <Search size={16} color={theme.textMuted} />
              <TextInput
                value={citySearch}
                onChangeText={setCitySearch}
                placeholder="Search city or country..."
                placeholderTextColor={theme.textMuted}
                style={styles.searchInput}
                autoFocus
              />
            </View>

            <FlatList
              data={filteredCatalog}
              keyExtractor={(item) => item.id}
              renderItem={({ item }) => {
                const preview = getCityClockInfo(item.timeZone, now, is24Hour);
                return (
                  <TouchableOpacity
                    style={styles.catalogRow}
                    onPress={() => handleAddCity(item)}
                  >
                    <View style={styles.catalogLeft}>
                      <Text style={styles.catalogCity}>{item.city}</Text>
                      <Text style={styles.catalogCountry}>
                        {item.country} · {preview.relativeDayOffset}
                      </Text>
                    </View>
                    <Text style={styles.catalogTime}>
                      {preview.time} {preview.period}
                    </Text>
                  </TouchableOpacity>
                );
              }}
              ListEmptyComponent={
                <View style={styles.emptySearch}>
                  <Text style={styles.emptyCitiesText}>No matching cities available.</Text>
                </View>
              }
              contentContainerStyle={styles.catalogList}
              showsVerticalScrollIndicator={false}
            />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const createStyles = (theme: ThemePalette) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: theme.bg,
    },
    scrollContent: {
      paddingHorizontal: 16,
      paddingTop: 18,
      paddingBottom: 92,
      gap: 18,
    },
    scrollContentWide: {
      maxWidth: 1220,
      width: '100%',
      alignSelf: 'center',
      paddingHorizontal: 28,
      paddingTop: 28,
    },
    pageHeader: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: 12,
    },
    pageHeaderText: {
      flex: 1,
      gap: 4,
    },
    themeBtn: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    pageTitle: {
      fontSize: 24,
      fontWeight: '700',
      color: theme.textPrimary,
      letterSpacing: -0.4,
    },
    pageSubtitle: {
      fontSize: 14,
      color: theme.textSecondary,
    },
    wideGrid: {
      flexDirection: 'row',
      gap: 24,
      alignItems: 'flex-start',
    },
    wideCol: {
      flex: 1,
    },
    mobileStack: {
      gap: 18,
    },
    panel: {
      backgroundColor: theme.surface,
      borderRadius: 22,
      borderWidth: 1,
      borderColor: theme.border,
      padding: 18,
      gap: 16,
    },
    panelHeader: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
    },
    worldHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
    },
    panelTitleGroup: {
      flex: 1,
      gap: 3,
    },
    panelTitle: {
      fontSize: 17,
      fontWeight: '700',
      color: theme.textPrimary,
    },
    panelSubtitle: {
      fontSize: 13,
      color: theme.textMuted,
      lineHeight: 18,
    },
    modeSwitch: {
      flexDirection: 'row',
      backgroundColor: theme.bg,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: theme.border,
      padding: 4,
      gap: 4,
    },
    modeBtn: {
      flex: 1,
      height: 38,
      borderRadius: 9,
      alignItems: 'center',
      justifyContent: 'center',
    },
    modeBtnActive: {
      backgroundColor: theme.surfaceElevated,
    },
    modeBtnText: {
      fontSize: 13,
      fontWeight: '600',
      color: theme.textMuted,
    },
    modeBtnTextActive: {
      color: theme.textPrimary,
    },
    promptLine: {
      fontSize: 13,
      color: theme.textSecondary,
      lineHeight: 19,
    },
    targetWakeBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: theme.bg,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: theme.borderStrong,
      paddingHorizontal: 16,
      paddingVertical: 14,
    },
    targetWakeLabel: {
      fontSize: 12,
      fontWeight: '500',
      color: theme.textMuted,
    },
    targetWakeDigitsRow: {
      flexDirection: 'row',
      alignItems: 'baseline',
      gap: 6,
      marginTop: 2,
    },
    targetWakeDigits: {
      fontFamily: FONTS.mono,
      fontSize: 30,
      fontWeight: '700',
      color: theme.textPrimary,
      fontVariant: ['tabular-nums'],
    },
    targetWakePeriod: {
      fontSize: 13,
      fontWeight: '700',
      color: theme.accent,
    },
    stepperGroup: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    stepperBtn: {
      width: 38,
      height: 38,
      borderRadius: 11,
      backgroundColor: theme.surfaceElevated,
      borderWidth: 1,
      borderColor: theme.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    stepperUnit: {
      fontFamily: FONTS.mono,
      fontSize: 12,
      fontWeight: '600',
      color: theme.textSecondary,
    },
    cycleList: {
      gap: 10,
    },
    cycleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: theme.bg,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: theme.border,
      paddingHorizontal: 15,
      paddingVertical: 14,
      gap: 12,
    },
    cycleRowOptimal: {
      borderColor: theme.accentBorder,
      backgroundColor: theme.accentSoft,
    },
    cycleLeft: {
      flex: 1,
      gap: 3,
    },
    cycleTimeRow: {
      flexDirection: 'row',
      alignItems: 'baseline',
      gap: 5,
    },
    cycleTime: {
      fontFamily: FONTS.mono,
      fontSize: 26,
      fontWeight: '700',
      color: theme.textPrimary,
      fontVariant: ['tabular-nums'],
    },
    cyclePeriod: {
      fontSize: 12,
      fontWeight: '700',
      color: theme.accent,
    },
    cycleMeta: {
      fontSize: 12,
      fontWeight: '600',
      color: theme.textSecondary,
    },
    cycleNote: {
      fontSize: 12,
      color: theme.textMuted,
    },
    setCycleAlarmBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 12,
      paddingVertical: 10,
      borderRadius: 12,
      backgroundColor: theme.surfaceElevated,
      borderWidth: 1,
      borderColor: theme.borderStrong,
    },
    setCycleAlarmBtnDone: {
      backgroundColor: theme.success,
      borderColor: theme.success,
    },
    setCycleAlarmText: {
      fontSize: 12,
      fontWeight: '700',
      color: theme.textPrimary,
    },
    setCycleAlarmTextDone: {
      fontSize: 12,
      fontWeight: '700',
      color: theme.white,
    },
    bedtimeLabel: {
      fontSize: 12,
      fontWeight: '600',
      color: theme.textMuted,
    },
    addCityBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: theme.accent,
      paddingHorizontal: 13,
      paddingVertical: 9,
      borderRadius: 12,
    },
    addCityBtnText: {
      fontSize: 13,
      fontWeight: '700',
      color: theme.accentText,
    },
    emptyCities: {
      alignItems: 'center',
      paddingVertical: 28,
      gap: 8,
    },
    emptyCitiesText: {
      fontSize: 14,
      color: theme.textMuted,
    },
    cityList: {
      gap: 10,
    },
    cityRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: theme.bg,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: theme.border,
      paddingHorizontal: 15,
      paddingVertical: 14,
      gap: 10,
    },
    cityLeft: {
      flex: 1,
      gap: 3,
    },
    cityNameRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
    },
    cityName: {
      fontSize: 15,
      fontWeight: '700',
      color: theme.textPrimary,
    },
    cityMeta: {
      fontSize: 12,
      color: theme.textMuted,
    },
    cityRight: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    cityTimeRow: {
      flexDirection: 'row',
      alignItems: 'baseline',
      gap: 4,
    },
    cityTime: {
      fontFamily: FONTS.mono,
      fontSize: 22,
      fontWeight: '700',
      color: theme.textPrimary,
      fontVariant: ['tabular-nums'],
    },
    cityPeriod: {
      fontSize: 11,
      fontWeight: '700',
      color: theme.textSecondary,
    },
    removeCityBtn: {
      width: 34,
      height: 34,
      borderRadius: 10,
      backgroundColor: theme.surfaceElevated,
      alignItems: 'center',
      justifyContent: 'center',
    },
    modalBackdrop: {
      flex: 1,
      backgroundColor: theme.overlay,
      justifyContent: 'flex-end',
      alignItems: 'center',
    },
    modalSheet: {
      width: '100%',
      maxWidth: 560,
      maxHeight: '80%',
      backgroundColor: theme.surface,
      borderTopLeftRadius: 26,
      borderTopRightRadius: 26,
      borderWidth: 1,
      borderColor: theme.borderStrong,
      padding: 18,
      gap: 14,
    },
    modalHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    modalTitle: {
      fontSize: 17,
      fontWeight: '700',
      color: theme.textPrimary,
    },
    modalCloseBtn: {
      width: 36,
      height: 36,
      borderRadius: 10,
      backgroundColor: theme.surfaceElevated,
      alignItems: 'center',
      justifyContent: 'center',
    },
    searchWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: theme.bg,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: theme.borderStrong,
      paddingHorizontal: 12,
      height: 44,
    },
    searchInput: {
      flex: 1,
      fontSize: 14,
      color: theme.textPrimary,
    },
    catalogList: {
      paddingBottom: 20,
      gap: 6,
    },
    catalogRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 14,
      paddingVertical: 13,
      borderRadius: 12,
      backgroundColor: theme.bg,
      borderWidth: 1,
      borderColor: theme.border,
    },
    catalogLeft: {
      gap: 2,
    },
    catalogCity: {
      fontSize: 15,
      fontWeight: '600',
      color: theme.textPrimary,
    },
    catalogCountry: {
      fontSize: 12,
      color: theme.textMuted,
    },
    catalogTime: {
      fontFamily: FONTS.mono,
      fontSize: 15,
      fontWeight: '600',
      color: theme.accent,
      fontVariant: ['tabular-nums'],
    },
    emptySearch: {
      paddingVertical: 24,
      alignItems: 'center',
    },
  });
