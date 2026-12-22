import React, { useMemo, useRef, useState } from 'react';
import {
  Animated,
  PanResponder,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { Play, Trash2 } from 'lucide-react-native';
import { MissionIcon } from '../constants/missions';
import { FONTS, type ThemePalette } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import type { Alarm, DayIndex } from '../types/alarm';
import { getRingtoneName } from '../utils/ringtoneAssets';
import {
  DAY_SINGLE_LETTERS,
  formatAlarmTime,
  formatRepeatSummary,
  getMissionLabel,
} from '../utils/timeHelpers';

interface AlarmCardProps {
  alarm: Alarm;
  is24Hour: boolean;
  onPress: (alarm: Alarm) => void;
  onToggle: (id: string, value: boolean) => void;
  onDelete: (id: string) => void;
  onTest: (alarm: Alarm) => void;
}

const SWIPE_OPEN_X = -88;
const SWIPE_DELETE_THRESHOLD = -165;

export function AlarmCard({
  alarm,
  is24Hour,
  onPress,
  onToggle,
  onDelete,
  onTest,
}: AlarmCardProps) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const translateX = useRef(new Animated.Value(0)).current;
  const currentOffset = useRef(0);
  const [isSwipedOpen, setIsSwipedOpen] = useState(false);

  const snapTo = (toValue: number) => {
    currentOffset.current = toValue;
    setIsSwipedOpen(toValue < -20);
    Animated.spring(translateX, {
      toValue,
      useNativeDriver: true,
      friction: 8,
      tension: 80,
    }).start();
  };

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_evt, gs) =>
        Math.abs(gs.dx) > 12 && Math.abs(gs.dx) > Math.abs(gs.dy) * 1.4,
      onPanResponderMove: (_evt, gs) => {
        const nextX = Math.min(0, Math.max(-210, currentOffset.current + gs.dx));
        translateX.setValue(nextX);
      },
      onPanResponderRelease: (_evt, gs) => {
        const finalX = currentOffset.current + gs.dx;
        if (finalX < SWIPE_DELETE_THRESHOLD) {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
          onDelete(alarm.id);
          return;
        }
        if (finalX < -44) {
          Haptics.selectionAsync().catch(() => {});
          snapTo(SWIPE_OPEN_X);
        } else {
          snapTo(0);
        }
      },
      onPanResponderTerminate: () => {
        snapTo(0);
      },
    })
  ).current;

  const { time, period } = formatAlarmTime(alarm.hour, alarm.minute, is24Hour);
  const repeatText = formatRepeatSummary(alarm.repeatDays);
  const ringtoneText = getRingtoneName(alarm.ringtone);
  const snoozeText = alarm.snoozeDuration > 0 ? `Snooze ${alarm.snoozeDuration}m` : 'No snooze';

  const handleToggle = (nextVal: boolean) => {
    Haptics.selectionAsync().catch(() => {});
    onToggle(alarm.id, nextVal);
  };

  const handleCardPress = () => {
    if (isSwipedOpen) {
      snapTo(0);
      return;
    }
    onPress(alarm);
  };

  const handleDeletePress = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
    onDelete(alarm.id);
  };

  return (
    <View style={styles.outerContainer}>
      <View style={styles.deleteBackdrop}>
        <TouchableOpacity
          style={styles.deleteButton}
          onPress={handleDeletePress}
          accessibilityLabel={`Delete ${alarm.label || 'alarm'}`}
        >
          <Trash2 size={18} color={theme.white} />
          <Text style={styles.deleteButtonText}>Delete</Text>
        </TouchableOpacity>
      </View>

      <Animated.View
        style={[
          styles.card,
          !alarm.enabled && styles.cardDisabled,
          { transform: [{ translateX }] },
        ]}
        {...panResponder.panHandlers}
      >
        <View style={styles.cardTouchable}>
          <View style={styles.topRow}>
            <TouchableOpacity
              style={styles.timeGroupTap}
              onPress={handleCardPress}
              activeOpacity={0.75}
              accessibilityLabel={`Edit alarm ${time} ${period} ${alarm.label}`}
            >
              <View style={styles.timeGroup}>
                <Text
                  style={[
                    styles.timeText,
                    !alarm.enabled && styles.timeTextDisabled,
                  ]}
                >
                  {time}
                </Text>
                {period ? (
                  <Text
                    style={[
                      styles.periodText,
                      !alarm.enabled && styles.textMuted,
                    ]}
                  >
                    {period}
                  </Text>
                ) : null}
              </View>
            </TouchableOpacity>

            <View style={styles.rightControls}>
              <TouchableOpacity
                style={styles.iconActionBtn}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                  onTest(alarm);
                }}
                accessibilityLabel={`Preview ${alarm.label || 'alarm'} ringing`}
              >
                <Play size={14} color={theme.accent} />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.iconActionBtn}
                onPress={handleDeletePress}
                accessibilityLabel={`Remove ${alarm.label || 'alarm'}`}
              >
                <Trash2 size={14} color={theme.textMuted} />
              </TouchableOpacity>

              <Switch
                value={alarm.enabled}
                onValueChange={handleToggle}
                trackColor={{ false: theme.switchOff, true: theme.accent }}
                thumbColor={theme.white}
                accessibilityLabel={`Toggle ${alarm.label || 'alarm'}`}
              />
            </View>
          </View>

          <TouchableOpacity
            style={styles.cardDetailsTap}
            onPress={handleCardPress}
            activeOpacity={0.8}
            accessibilityLabel={`Edit details for ${alarm.label || 'alarm'}`}
          >
            <View style={styles.metaRow}>
              <Text
                style={[styles.labelText, !alarm.enabled && styles.textMuted]}
                numberOfLines={1}
              >
                {alarm.label || 'Alarm'}
              </Text>
              <Text style={styles.dotSep}>·</Text>
              <Text style={styles.metaText} numberOfLines={1}>
                {repeatText}
              </Text>
            </View>

            <View style={styles.bottomRow}>
              <View style={styles.daysRow}>
                {DAY_SINGLE_LETTERS.map((letter, index) => {
                  const dayIdx = index as DayIndex;
                  const isSelected = alarm.repeatDays.includes(dayIdx);
                  return (
                    <View
                      key={`${alarm.id}_day_${index}`}
                      style={[
                        styles.dayPill,
                        isSelected && alarm.enabled && styles.dayPillActive,
                        isSelected && !alarm.enabled && styles.dayPillActiveMuted,
                      ]}
                    >
                      <Text
                        style={[
                          styles.dayLetter,
                          isSelected && alarm.enabled && styles.dayLetterActive,
                          isSelected && !alarm.enabled && styles.dayLetterActiveMuted,
                        ]}
                      >
                        {letter}
                      </Text>
                    </View>
                  );
                })}
              </View>

              <View style={styles.missionContainer}>
                <MissionIcon
                  mission={alarm.mission}
                  size={13}
                  color={alarm.mission !== 'none' && alarm.enabled ? theme.accent : theme.textMuted}
                />
                <Text
                  style={[
                    styles.missionText,
                    alarm.mission !== 'none' && alarm.enabled && styles.missionTextActive,
                  ]}
                >
                  {getMissionLabel(alarm.mission)}
                </Text>
              </View>
            </View>

            <View style={styles.subFooter}>
              <Text style={styles.subFooterText}>
                {ringtoneText} · {snoozeText}
                {alarm.gradualFadeIn ? ' · Fade-in' : ''}
              </Text>
            </View>
          </TouchableOpacity>
        </View>
      </Animated.View>
    </View>
  );
}

const createStyles = (theme: ThemePalette) =>
  StyleSheet.create({
    outerContainer: {
      position: 'relative',
      borderRadius: 20,
      overflow: 'hidden',
      backgroundColor: theme.danger,
    },
    deleteBackdrop: {
      ...StyleSheet.absoluteFillObject,
      flexDirection: 'row',
      justifyContent: 'flex-end',
      alignItems: 'center',
      backgroundColor: theme.danger,
      paddingRight: 6,
    },
    deleteButton: {
      width: 80,
      height: '100%',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 4,
    },
    deleteButtonText: {
      color: theme.white,
      fontSize: 12,
      fontWeight: '600',
    },
    card: {
      backgroundColor: theme.surface,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: theme.border,
    },
    cardDisabled: {
      backgroundColor: theme.surfaceDisabled,
      borderColor: theme.divider,
    },
    cardTouchable: {
      paddingHorizontal: 18,
      paddingVertical: 16,
      gap: 10,
    },
    topRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
    },
    timeGroupTap: {
      flex: 1,
      justifyContent: 'center',
    },
    cardDetailsTap: {
      gap: 10,
    },
    timeGroup: {
      flexDirection: 'row',
      alignItems: 'baseline',
      gap: 6,
    },
    timeText: {
      fontFamily: FONTS.mono,
      fontSize: 38,
      fontWeight: '600',
      color: theme.textPrimary,
      letterSpacing: -1,
      fontVariant: ['tabular-nums'],
    },
    timeTextDisabled: {
      color: theme.textMuted,
    },
    periodText: {
      fontSize: 14,
      fontWeight: '600',
      color: theme.textSecondary,
      letterSpacing: 0.4,
    },
    rightControls: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    iconActionBtn: {
      width: 34,
      height: 34,
      borderRadius: 10,
      backgroundColor: theme.surfaceElevated,
      borderWidth: 1,
      borderColor: theme.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    metaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    labelText: {
      fontSize: 15,
      fontWeight: '600',
      color: theme.textPrimary,
      maxWidth: '65%',
    },
    dotSep: {
      fontSize: 14,
      color: theme.textMuted,
    },
    metaText: {
      fontSize: 13,
      fontWeight: '500',
      color: theme.textSecondary,
    },
    textMuted: {
      color: theme.textMuted,
    },
    bottomRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      flexWrap: 'wrap',
      gap: 10,
      marginTop: 2,
    },
    daysRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
    },
    dayPill: {
      width: 24,
      height: 24,
      borderRadius: 8,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.surfaceElevated,
    },
    dayPillActive: {
      backgroundColor: theme.accentSoft,
      borderWidth: 1,
      borderColor: theme.accentBorder,
    },
    dayPillActiveMuted: {
      backgroundColor: theme.divider,
    },
    dayLetter: {
      fontSize: 11,
      fontWeight: '600',
      color: theme.textMuted,
    },
    dayLetterActive: {
      color: theme.accent,
    },
    dayLetterActiveMuted: {
      color: theme.textSecondary,
    },
    missionContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
    },
    missionText: {
      fontSize: 12,
      fontWeight: '600',
      color: theme.textSecondary,
    },
    missionTextActive: {
      color: theme.accent,
    },
    subFooter: {
      paddingTop: 8,
      borderTopWidth: 1,
      borderTopColor: theme.divider,
    },
    subFooterText: {
      fontSize: 12,
      color: theme.textMuted,
    },
  });
