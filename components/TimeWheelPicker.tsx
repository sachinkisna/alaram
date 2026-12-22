import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { FONTS, type ThemePalette } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import { pad2 } from '../utils/timeHelpers';

interface TimeWheelPickerProps {
  hour: number; // 0 - 23
  minute: number; // 0 - 59
  is24Hour: boolean;
  onChange: (hour: number, minute: number) => void;
}

const QUICK_TIMES = [
  { label: '06:00', hour: 6, minute: 0 },
  { label: '06:30', hour: 6, minute: 30 },
  { label: '07:00', hour: 7, minute: 0 },
  { label: '07:30', hour: 7, minute: 30 },
  { label: '08:00', hour: 8, minute: 0 },
];

export function TimeWheelPicker({ hour, minute, is24Hour, onChange }: TimeWheelPickerProps) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const isPM = hour >= 12;
  const displayHour = is24Hour ? hour : hour % 12 === 0 ? 12 : hour % 12;

  const stepHour = (delta: number) => {
    Haptics.selectionAsync().catch(() => {});
    const nextHour = (hour + delta + 24) % 24;
    onChange(nextHour, minute);
  };

  const stepMinute = (delta: number) => {
    Haptics.selectionAsync().catch(() => {});
    const nextMinute = (minute + delta + 60) % 60;
    onChange(hour, nextMinute);
  };

  const setPeriod = (targetPM: boolean) => {
    if (targetPM === isPM) return;
    Haptics.selectionAsync().catch(() => {});
    const nextHour = targetPM ? (hour % 12) + 12 : hour % 12;
    onChange(nextHour, minute);
  };

  const selectHourOption = (hVal: number) => {
    Haptics.selectionAsync().catch(() => {});
    if (is24Hour) {
      onChange(hVal, minute);
    } else {
      const normalized = hVal === 12 ? 0 : hVal;
      onChange(isPM ? normalized + 12 : normalized, minute);
    }
  };

  const selectMinuteOption = (mVal: number) => {
    Haptics.selectionAsync().catch(() => {});
    onChange(hour, mVal);
  };

  const hourChoices = is24Hour
    ? Array.from({ length: 24 }, (_, i) => i)
    : Array.from({ length: 12 }, (_, i) => i + 1);

  const minuteChoices = Array.from({ length: 12 }, (_, i) => i * 5);

  return (
    <View style={styles.container}>
      <View style={styles.drumRow}>
        <View style={styles.drumColumn}>
          <TouchableOpacity
            style={styles.stepButton}
            onPress={() => stepHour(1)}
            accessibilityLabel="Increase hour"
          >
            <ChevronUp size={22} color={theme.textSecondary} />
          </TouchableOpacity>
          <View style={styles.digitBox}>
            <Text style={styles.digitText}>{pad2(displayHour)}</Text>
            <Text style={styles.unitLabel}>HR</Text>
          </View>
          <TouchableOpacity
            style={styles.stepButton}
            onPress={() => stepHour(-1)}
            accessibilityLabel="Decrease hour"
          >
            <ChevronDown size={22} color={theme.textSecondary} />
          </TouchableOpacity>
        </View>

        <Text style={styles.colon}>:</Text>

        <View style={styles.drumColumn}>
          <TouchableOpacity
            style={styles.stepButton}
            onPress={() => stepMinute(1)}
            accessibilityLabel="Increase minute"
          >
            <ChevronUp size={22} color={theme.textSecondary} />
          </TouchableOpacity>
          <View style={styles.digitBox}>
            <Text style={styles.digitText}>{pad2(minute)}</Text>
            <Text style={styles.unitLabel}>MIN</Text>
          </View>
          <TouchableOpacity
            style={styles.stepButton}
            onPress={() => stepMinute(-1)}
            accessibilityLabel="Decrease minute"
          >
            <ChevronDown size={22} color={theme.textSecondary} />
          </TouchableOpacity>
        </View>

        {!is24Hour ? (
          <View style={styles.periodColumn}>
            <TouchableOpacity
              style={[styles.periodBtn, !isPM && styles.periodBtnActive]}
              onPress={() => setPeriod(false)}
              accessibilityLabel="Select AM"
            >
              <Text style={[styles.periodBtnText, !isPM && styles.periodBtnTextActive]}>AM</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.periodBtn, isPM && styles.periodBtnActive]}
              onPress={() => setPeriod(true)}
              accessibilityLabel="Select PM"
            >
              <Text style={[styles.periodBtnText, isPM && styles.periodBtnTextActive]}>PM</Text>
            </TouchableOpacity>
          </View>
        ) : null}
      </View>

      <View style={styles.stripBlock}>
        <Text style={styles.stripLabel}>Hour</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.stripRow}
        >
          {hourChoices.map((h) => {
            const active = displayHour === h;
            return (
              <TouchableOpacity
                key={`hr_${h}`}
                style={[styles.choiceBtn, active && styles.choiceBtnActive]}
                onPress={() => selectHourOption(h)}
              >
                <Text style={[styles.choiceText, active && styles.choiceTextActive]}>
                  {pad2(h)}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <View style={styles.stripBlock}>
        <Text style={styles.stripLabel}>Minute (tap or fine-tune ±1m above)</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.stripRow}
        >
          {minuteChoices.map((m) => {
            const active = minute === m;
            return (
              <TouchableOpacity
                key={`min_${m}`}
                style={[styles.choiceBtn, active && styles.choiceBtnActive]}
                onPress={() => selectMinuteOption(m)}
              >
                <Text style={[styles.choiceText, active && styles.choiceTextActive]}>
                  {pad2(m)}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <View style={styles.presetsRow}>
        {QUICK_TIMES.map((preset) => {
          const isCurrent = hour === preset.hour && minute === preset.minute;
          return (
            <TouchableOpacity
              key={preset.label}
              style={[styles.presetBtn, isCurrent && styles.presetBtnActive]}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                onChange(preset.hour, preset.minute);
              }}
            >
              <Text style={[styles.presetText, isCurrent && styles.presetTextActive]}>
                {preset.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const createStyles = (theme: ThemePalette) =>
  StyleSheet.create({
    container: {
      backgroundColor: theme.surface,
      borderRadius: 22,
      borderWidth: 1,
      borderColor: theme.border,
      padding: 18,
      gap: 16,
    },
    drumRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 12,
    },
    drumColumn: {
      alignItems: 'center',
      gap: 8,
    },
    stepButton: {
      width: 84,
      height: 40,
      borderRadius: 12,
      backgroundColor: theme.surfaceElevated,
      borderWidth: 1,
      borderColor: theme.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    digitBox: {
      width: 96,
      height: 82,
      borderRadius: 16,
      backgroundColor: theme.bg,
      borderWidth: 1,
      borderColor: theme.borderStrong,
      alignItems: 'center',
      justifyContent: 'center',
    },
    digitText: {
      fontFamily: FONTS.mono,
      fontSize: 44,
      fontWeight: '700',
      color: theme.textPrimary,
      fontVariant: ['tabular-nums'],
      lineHeight: 48,
    },
    unitLabel: {
      fontSize: 10,
      fontWeight: '600',
      color: theme.textMuted,
      letterSpacing: 1,
      marginTop: 2,
    },
    colon: {
      fontFamily: FONTS.mono,
      fontSize: 38,
      fontWeight: '700',
      color: theme.accent,
      marginBottom: 4,
    },
    periodColumn: {
      gap: 8,
      marginLeft: 4,
    },
    periodBtn: {
      width: 58,
      height: 44,
      borderRadius: 12,
      backgroundColor: theme.surfaceElevated,
      borderWidth: 1,
      borderColor: theme.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    periodBtnActive: {
      backgroundColor: theme.accentSoft,
      borderColor: theme.accent,
    },
    periodBtnText: {
      fontSize: 14,
      fontWeight: '700',
      color: theme.textSecondary,
    },
    periodBtnTextActive: {
      color: theme.accent,
    },
    stripBlock: {
      gap: 8,
    },
    stripLabel: {
      fontSize: 12,
      fontWeight: '500',
      color: theme.textMuted,
    },
    stripRow: {
      flexDirection: 'row',
      gap: 6,
      paddingVertical: 2,
    },
    choiceBtn: {
      minWidth: 44,
      height: 38,
      borderRadius: 10,
      backgroundColor: theme.surfaceElevated,
      borderWidth: 1,
      borderColor: theme.border,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 8,
    },
    choiceBtnActive: {
      backgroundColor: theme.accent,
      borderColor: theme.accent,
    },
    choiceText: {
      fontFamily: FONTS.mono,
      fontSize: 14,
      fontWeight: '600',
      color: theme.textSecondary,
      fontVariant: ['tabular-nums'],
    },
    choiceTextActive: {
      color: theme.accentText,
      fontWeight: '700',
    },
    presetsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
      paddingTop: 10,
      borderTopWidth: 1,
      borderTopColor: theme.border,
    },
    presetBtn: {
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: 10,
      backgroundColor: theme.surfaceElevated,
      borderWidth: 1,
      borderColor: theme.border,
    },
    presetBtnActive: {
      backgroundColor: theme.accentSoft,
      borderColor: theme.accentBorder,
    },
    presetText: {
      fontFamily: FONTS.mono,
      fontSize: 12,
      fontWeight: '600',
      color: theme.textSecondary,
      fontVariant: ['tabular-nums'],
    },
    presetTextActive: {
      color: theme.accent,
    },
  });
