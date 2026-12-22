import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Audio } from 'expo-av';
import * as Haptics from 'expo-haptics';
import {
  Check,
  Play,
  Square,
  Trash2,
  X,
} from 'lucide-react-native';
import { TimeWheelPicker } from '../components/TimeWheelPicker';
import {
  MISSION_CATALOG,
  MISSION_CATEGORIES,
  MissionIcon,
} from '../constants/missions';
import type { ThemePalette } from '../constants/theme';
import { useAlarms } from '../context/AlarmContext';
import { useTheme } from '../context/ThemeContext';
import type {
  DayIndex,
  MaxSnoozeLimit,
  MissionCategory,
  MissionType,
  RingtoneId,
  SnoozeDuration,
} from '../types/alarm';
import { getRingtoneDataUri, RINGTONES } from '../utils/ringtoneAssets';
import { DAY_SHORT_LABELS } from '../utils/timeHelpers';

const ALL_DAYS: DayIndex[] = [0, 1, 2, 3, 4, 5, 6];
const WEEKDAYS: DayIndex[] = [0, 1, 2, 3, 4];
const WEEKENDS: DayIndex[] = [5, 6];

const SNOOZE_OPTIONS: Array<{ value: SnoozeDuration; label: string }> = [
  { value: 0, label: 'Off' },
  { value: 5, label: '5 min' },
  { value: 10, label: '10 min' },
  { value: 15, label: '15 min' },
];

const MAX_SNOOZE_OPTIONS: Array<{ value: MaxSnoozeLimit; label: string }> = [
  { value: 1, label: '1×' },
  { value: 2, label: '2×' },
  { value: 3, label: '3×' },
  { value: 5, label: '5×' },
  { value: 99, label: 'Unlimited' },
];



export default function AlarmModalScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { alarms, is24Hour, addAlarm, updateAlarm, deleteAlarm } = useAlarms();
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const existing = useMemo(() => alarms.find((a) => a.id === id), [alarms, id]);
  const isEditing = Boolean(existing);

  const [hour, setHour] = useState<number>(existing?.hour ?? 7);
  const [minute, setMinute] = useState<number>(existing?.minute ?? 0);
  const [label, setLabel] = useState<string>(existing?.label ?? '');
  const [repeatDays, setRepeatDays] = useState<DayIndex[]>(
    existing?.repeatDays ?? [0, 1, 2, 3, 4]
  );
  const [ringtone, setRingtone] = useState<RingtoneId>(
    existing?.ringtone ?? 'sunrise_chime'
  );
  const [vibrate, setVibrate] = useState<boolean>(existing?.vibrate ?? true);
  const [gradualFadeIn, setGradualFadeIn] = useState<boolean>(
    existing?.gradualFadeIn ?? true
  );
  const [snoozeDuration, setSnoozeDuration] = useState<SnoozeDuration>(
    existing?.snoozeDuration ?? 5
  );
  const [maxSnoozes, setMaxSnoozes] = useState<MaxSnoozeLimit>(
    existing?.maxSnoozes ?? 3
  );
  const [mission, setMission] = useState<MissionType>(existing?.mission ?? 'none');
  const [missionCategory, setMissionCategory] = useState<MissionCategory>('All');
  const [previewingId, setPreviewingId] = useState<RingtoneId | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  const visibleMissions = useMemo(() => {
    if (missionCategory === 'All') return MISSION_CATALOG;
    return MISSION_CATALOG.filter(
      (m) => m.category === missionCategory || m.id === 'none'
    );
  }, [missionCategory]);

  const previewSoundRef = useRef<Audio.Sound | null>(null);

  const stopPreview = async () => {
    if (previewSoundRef.current) {
      try {
        await previewSoundRef.current.stopAsync();
        await previewSoundRef.current.unloadAsync();
      } catch {
        // Ignore cleanup errors
      }
      previewSoundRef.current = null;
    }
    setPreviewingId(null);
  };

  useEffect(() => {
    return () => {
      stopPreview();
    };
  }, []);

  const handleTogglePreview = async (toneId: RingtoneId) => {
    Haptics.selectionAsync().catch(() => {});
    if (previewingId === toneId) {
      await stopPreview();
      return;
    }
    await stopPreview();
    try {
      await Audio.setAudioModeAsync({
        playsInSilentModeIOS: true,
        staysActiveInBackground: false,
      });
      const uri = getRingtoneDataUri(toneId);
      const { sound } = await Audio.Sound.createAsync(
        { uri },
        { shouldPlay: true, isLooping: true, volume: 0.85 }
      );
      previewSoundRef.current = sound;
      setPreviewingId(toneId);
    } catch {
      setPreviewingId(null);
    }
  };

  const toggleDay = (day: DayIndex) => {
    Haptics.selectionAsync().catch(() => {});
    setRepeatDays((prev) =>
      prev.includes(day)
        ? prev.filter((d) => d !== day)
        : [...prev, day].sort((a, b) => a - b)
    );
  };

  const applyDayPreset = (preset: DayIndex[]) => {
    Haptics.selectionAsync().catch(() => {});
    setRepeatDays([...preset]);
  };

  const isPresetMatch = (preset: DayIndex[]) =>
    preset.length === repeatDays.length && preset.every((d, i) => repeatDays[i] === d);

  const handleClose = async () => {
    await stopPreview();
    router.back();
  };

  const handleSave = async () => {
    if (isSaving) return;
    setIsSaving(true);
    await stopPreview();
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});

    const payload = {
      hour,
      minute,
      label: label.trim() || 'Alarm',
      enabled: true,
      repeatDays,
      ringtone,
      vibrate,
      gradualFadeIn,
      snoozeDuration,
      maxSnoozes,
      mission,
    };

    if (existing) {
      await updateAlarm(existing.id, payload);
    } else {
      await addAlarm(payload);
    }

    router.back();
  };

  const handleDelete = async () => {
    if (!existing) return;
    await stopPreview();
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
    await deleteAlarm(existing.id);
    router.back();
  };

  const containerMaxWidth = width >= 920 ? 740 : undefined;

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Sticky modal header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.headerActionBtn}
          onPress={handleClose}
          accessibilityLabel="Cancel"
        >
          <X size={20} color={theme.textSecondary} />
          <Text style={styles.headerCancelText}>Cancel</Text>
        </TouchableOpacity>

        <Text style={styles.headerTitle}>
          {isEditing ? 'Edit Alarm' : 'New Alarm'}
        </Text>

        <TouchableOpacity
          style={styles.headerSaveBtn}
          onPress={handleSave}
          disabled={isSaving}
          accessibilityLabel="Save alarm"
        >
          <Check size={17} color={theme.accentText} />
          <Text style={styles.headerSaveText}>Save</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          containerMaxWidth ? { maxWidth: containerMaxWidth, width: '100%', alignSelf: 'center' } : null,
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* 1. Hour & Minute Picker */}
        <TimeWheelPicker
          hour={hour}
          minute={minute}
          is24Hour={is24Hour}
          onChange={(h, m) => {
            setHour(h);
            setMinute(m);
          }}
        />

        {/* 2. Custom Label Input */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionLabel}>Alarm Label</Text>
          <TextInput
            value={label}
            onChangeText={setLabel}
            placeholder="e.g., Morning Workout, Medication, Flight"
            placeholderTextColor={theme.textMuted}
            maxLength={40}
            returnKeyType="done"
            style={styles.textInput}
          />
        </View>

        {/* 3. Repeat Days Selector */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionLabel}>Repeat Schedule</Text>

          <View style={styles.presetRow}>
            {[
              { label: 'Every day', days: ALL_DAYS },
              { label: 'Weekdays', days: WEEKDAYS },
              { label: 'Weekends', days: WEEKENDS },
              { label: 'Once', days: [] as DayIndex[] },
            ].map((preset) => {
              const active = isPresetMatch(preset.days);
              return (
                <TouchableOpacity
                  key={preset.label}
                  style={[styles.chipBtn, active && styles.chipBtnActive]}
                  onPress={() => applyDayPreset(preset.days)}
                >
                  <Text style={[styles.chipBtnText, active && styles.chipBtnTextActive]}>
                    {preset.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={styles.daysGrid}>
            {ALL_DAYS.map((dayIdx) => {
              const selected = repeatDays.includes(dayIdx);
              return (
                <TouchableOpacity
                  key={dayIdx}
                  style={[styles.daySelectBtn, selected && styles.daySelectBtnActive]}
                  onPress={() => toggleDay(dayIdx)}
                  accessibilityLabel={`Toggle ${DAY_SHORT_LABELS[dayIdx]}`}
                >
                  <Text
                    style={[
                      styles.daySelectText,
                      selected && styles.daySelectTextActive,
                    ]}
                  >
                    {DAY_SHORT_LABELS[dayIdx]}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* 4. Sound, Vibration & Gradual Fade-In */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionLabel}>Ringtone & Haptics</Text>

          <View style={styles.ringtoneList}>
            {RINGTONES.map((tone) => {
              const isSelected = ringtone === tone.id;
              const isPlaying = previewingId === tone.id;
              return (
                <View
                  key={tone.id}
                  style={[styles.ringtoneRow, isSelected && styles.ringtoneRowSelected]}
                >
                  <TouchableOpacity
                    style={styles.ringtoneMainTap}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      setRingtone(tone.id);
                    }}
                  >
                    <View
                      style={[
                        styles.radioOuter,
                        isSelected && styles.radioOuterActive,
                      ]}
                    >
                      {isSelected ? <View style={styles.radioInner} /> : null}
                    </View>
                    <View style={styles.ringtoneInfo}>
                      <Text style={styles.ringtoneTitle}>{tone.name}</Text>
                      <Text style={styles.ringtoneSubtitle}>{tone.subtitle}</Text>
                    </View>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.previewBtn,
                      isPlaying && styles.previewBtnActive,
                    ]}
                    onPress={() => handleTogglePreview(tone.id)}
                    accessibilityLabel={`${isPlaying ? 'Stop' : 'Preview'} ${tone.name}`}
                  >
                    {isPlaying ? (
                      <Square size={13} color={theme.accentText} />
                    ) : (
                      <Play size={13} color={theme.accent} />
                    )}
                    <Text
                      style={[
                        styles.previewBtnText,
                        isPlaying && styles.previewBtnTextActive,
                      ]}
                    >
                      {isPlaying ? 'Stop' : 'Preview'}
                    </Text>
                  </TouchableOpacity>
                </View>
              );
            })}
          </View>

          <View style={styles.divider} />

          <View style={styles.switchRow}>
            <View style={styles.switchInfo}>
              <Text style={styles.switchTitle}>Vibration</Text>
              <Text style={styles.switchSubtitle}>
                Continuous haptic pulses while alarm rings
              </Text>
            </View>
            <Switch
              value={vibrate}
              onValueChange={(v) => {
                Haptics.selectionAsync().catch(() => {});
                setVibrate(v);
              }}
              trackColor={{ false: theme.switchOff, true: theme.accent }}
              thumbColor={theme.white}
            />
          </View>

          <View style={styles.divider} />

          <View style={styles.switchRow}>
            <View style={styles.switchInfo}>
              <Text style={styles.switchTitle}>Gradual Volume Fade-In</Text>
              <Text style={styles.switchSubtitle}>
                Smoothly ramps volume to max over 15 seconds
              </Text>
            </View>
            <Switch
              value={gradualFadeIn}
              onValueChange={(v) => {
                Haptics.selectionAsync().catch(() => {});
                setGradualFadeIn(v);
              }}
              trackColor={{ false: theme.switchOff, true: theme.accent }}
              thumbColor={theme.white}
            />
          </View>
        </View>

        {/* 5. Snooze Settings */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionLabel}>Snooze Duration</Text>
          <View style={styles.segmentRow}>
            {SNOOZE_OPTIONS.map((opt) => {
              const active = snoozeDuration === opt.value;
              return (
                <TouchableOpacity
                  key={opt.value}
                  style={[styles.segmentBtn, active && styles.segmentBtnActive]}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setSnoozeDuration(opt.value);
                  }}
                >
                  <Text
                    style={[
                      styles.segmentBtnText,
                      active && styles.segmentBtnTextActive,
                    ]}
                  >
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {snoozeDuration > 0 ? (
            <View style={styles.maxSnoozeWrap}>
              <Text style={styles.subLabel}>Maximum Snooze Limit</Text>
              <View style={styles.segmentRow}>
                {MAX_SNOOZE_OPTIONS.map((opt) => {
                  const active = maxSnoozes === opt.value;
                  return (
                    <TouchableOpacity
                      key={opt.value}
                      style={[styles.segmentBtn, active && styles.segmentBtnActive]}
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => {});
                        setMaxSnoozes(opt.value);
                      }}
                    >
                      <Text
                        style={[
                          styles.segmentBtnText,
                          active && styles.segmentBtnTextActive,
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          ) : null}
        </View>

        {/* 6. Wake-Up Mission (13 total modes) */}
        <View style={styles.sectionCard}>
          <View style={styles.missionSectionHeader}>
            <Text style={styles.sectionLabel}>Wake-Up Mission</Text>
            <Text style={styles.missionCountMeta}>
              {MISSION_CATALOG.length - 1} challenges
            </Text>
          </View>

          <View style={styles.presetRow}>
            {MISSION_CATEGORIES.map((cat) => {
              const active = missionCategory === cat;
              return (
                <TouchableOpacity
                  key={cat}
                  style={[styles.chipBtn, active && styles.chipBtnActive]}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setMissionCategory(cat);
                  }}
                >
                  <Text style={[styles.chipBtnText, active && styles.chipBtnTextActive]}>
                    {cat}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={styles.missionList}>
            {visibleMissions.map((opt) => {
              const selected = mission === opt.id;
              return (
                <TouchableOpacity
                  key={opt.id}
                  style={[styles.missionOption, selected && styles.missionOptionSelected]}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setMission(opt.id);
                  }}
                >
                  <View
                    style={[
                      styles.missionIconWrap,
                      selected && styles.missionIconWrapActive,
                    ]}
                  >
                    <MissionIcon
                      mission={opt.id}
                      size={18}
                      color={selected ? theme.accentText : theme.textSecondary}
                    />
                  </View>

                  <View style={styles.missionTextCol}>
                    <View style={styles.missionTitleRow}>
                      <Text style={styles.missionTitle}>{opt.title}</Text>
                      {opt.id !== 'none' ? (
                        <Text style={styles.missionMetaText}>
                          {opt.category} · {opt.difficulty}
                        </Text>
                      ) : null}
                    </View>
                    <Text style={styles.missionDesc}>{opt.description}</Text>
                  </View>

                  <View
                    style={[
                      styles.radioOuter,
                      selected && styles.radioOuterActive,
                    ]}
                  >
                    {selected ? <View style={styles.radioInner} /> : null}
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Delete Button (Edit mode only) */}
        {isEditing ? (
          <TouchableOpacity
            style={styles.deleteAlarmBtn}
            onPress={handleDelete}
            accessibilityLabel="Delete alarm"
          >
            <Trash2 size={17} color={theme.danger} />
            <Text style={styles.deleteAlarmBtnText}>Delete Alarm</Text>
          </TouchableOpacity>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (theme: ThemePalette) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: theme.bg,
    },
    header: {
      height: 60,
      paddingHorizontal: 16,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      borderBottomWidth: 1,
      borderBottomColor: theme.border,
      backgroundColor: theme.navBg,
    },
    headerActionBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      minHeight: 40,
      paddingHorizontal: 6,
    },
    headerCancelText: {
      fontSize: 15,
      fontWeight: '500',
      color: theme.textSecondary,
    },
    headerTitle: {
      fontSize: 16,
      fontWeight: '700',
      color: theme.textPrimary,
    },
    headerSaveBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: theme.accent,
      paddingHorizontal: 14,
      paddingVertical: 9,
      borderRadius: 12,
    },
    headerSaveText: {
      fontSize: 14,
      fontWeight: '700',
      color: theme.accentText,
    },
    scroll: {
      flex: 1,
    },
    scrollContent: {
      padding: 16,
      paddingBottom: 48,
      gap: 16,
    },
    sectionCard: {
      backgroundColor: theme.surface,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: theme.border,
      padding: 18,
      gap: 14,
    },
    sectionLabel: {
      fontSize: 14,
      fontWeight: '700',
      color: theme.textPrimary,
    },
    subLabel: {
      fontSize: 13,
      fontWeight: '600',
      color: theme.textSecondary,
    },
    textInput: {
      height: 48,
      borderRadius: 12,
      backgroundColor: theme.bg,
      borderWidth: 1,
      borderColor: theme.borderStrong,
      paddingHorizontal: 14,
      fontSize: 15,
      color: theme.textPrimary,
    },
    presetRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    chipBtn: {
      paddingHorizontal: 13,
      paddingVertical: 8,
      borderRadius: 10,
      backgroundColor: theme.surfaceElevated,
      borderWidth: 1,
      borderColor: theme.border,
    },
    chipBtnActive: {
      backgroundColor: theme.accentSoft,
      borderColor: theme.accent,
    },
    chipBtnText: {
      fontSize: 13,
      fontWeight: '600',
      color: theme.textSecondary,
    },
    chipBtnTextActive: {
      color: theme.accent,
    },
    daysGrid: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      gap: 6,
    },
    daySelectBtn: {
      flex: 1,
      height: 44,
      borderRadius: 12,
      backgroundColor: theme.bg,
      borderWidth: 1,
      borderColor: theme.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    daySelectBtnActive: {
      backgroundColor: theme.accent,
      borderColor: theme.accent,
    },
    daySelectText: {
      fontSize: 12,
      fontWeight: '700',
      color: theme.textSecondary,
    },
    daySelectTextActive: {
      color: theme.accentText,
    },
    ringtoneList: {
      gap: 8,
    },
    ringtoneRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: 12,
      borderRadius: 14,
      backgroundColor: theme.bg,
      borderWidth: 1,
      borderColor: theme.border,
      gap: 10,
    },
    ringtoneRowSelected: {
      borderColor: theme.accentBorder,
      backgroundColor: theme.accentSoft,
    },
    ringtoneMainTap: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    ringtoneInfo: {
      flex: 1,
      gap: 2,
    },
    ringtoneTitle: {
      fontSize: 14,
      fontWeight: '600',
      color: theme.textPrimary,
    },
    ringtoneSubtitle: {
      fontSize: 12,
      color: theme.textMuted,
    },
    previewBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 11,
      paddingVertical: 8,
      borderRadius: 10,
      backgroundColor: theme.surfaceElevated,
      borderWidth: 1,
      borderColor: theme.border,
    },
    previewBtnActive: {
      backgroundColor: theme.accent,
      borderColor: theme.accent,
    },
    previewBtnText: {
      fontSize: 12,
      fontWeight: '600',
      color: theme.textPrimary,
    },
    previewBtnTextActive: {
      color: theme.accentText,
    },
    radioOuter: {
      width: 20,
      height: 20,
      borderRadius: 10,
      borderWidth: 2,
      borderColor: theme.textMuted,
      alignItems: 'center',
      justifyContent: 'center',
    },
    radioOuterActive: {
      borderColor: theme.accent,
    },
    radioInner: {
      width: 10,
      height: 10,
      borderRadius: 5,
      backgroundColor: theme.accent,
    },
    divider: {
      height: 1,
      backgroundColor: theme.border,
    },
    switchRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 14,
    },
    switchInfo: {
      flex: 1,
      gap: 2,
    },
    switchTitle: {
      fontSize: 14,
      fontWeight: '600',
      color: theme.textPrimary,
    },
    switchSubtitle: {
      fontSize: 12,
      color: theme.textMuted,
    },
    segmentRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    segmentBtn: {
      flex: 1,
      minWidth: 68,
      height: 42,
      borderRadius: 12,
      backgroundColor: theme.bg,
      borderWidth: 1,
      borderColor: theme.border,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 8,
    },
    segmentBtnActive: {
      backgroundColor: theme.accentSoft,
      borderColor: theme.accent,
    },
    segmentBtnText: {
      fontSize: 13,
      fontWeight: '600',
      color: theme.textSecondary,
    },
    segmentBtnTextActive: {
      color: theme.accent,
    },
    maxSnoozeWrap: {
      gap: 10,
      paddingTop: 10,
      borderTopWidth: 1,
      borderTopColor: theme.border,
    },
    missionList: {
      gap: 10,
    },
    missionOption: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      padding: 14,
      borderRadius: 14,
      backgroundColor: theme.bg,
      borderWidth: 1,
      borderColor: theme.border,
    },
    missionOptionSelected: {
      borderColor: theme.accent,
      backgroundColor: theme.accentSoft,
    },
    missionIconWrap: {
      width: 38,
      height: 38,
      borderRadius: 11,
      backgroundColor: theme.surfaceElevated,
      alignItems: 'center',
      justifyContent: 'center',
    },
    missionIconWrapActive: {
      backgroundColor: theme.accent,
    },
    missionTextCol: {
      flex: 1,
      gap: 2,
    },
    missionSectionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    missionCountMeta: {
      fontSize: 12,
      fontWeight: '600',
      color: theme.textMuted,
    },
    missionTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      flexWrap: 'wrap',
      gap: 6,
    },
    missionMetaText: {
      fontSize: 11,
      fontWeight: '500',
      color: theme.textMuted,
    },
    missionTitle: {
      fontSize: 14,
      fontWeight: '700',
      color: theme.textPrimary,
    },
    missionDesc: {
      fontSize: 12,
      color: theme.textMuted,
      lineHeight: 17,
    },
    deleteAlarmBtn: {
      height: 50,
      borderRadius: 14,
      backgroundColor: theme.dangerSoft,
      borderWidth: 1,
      borderColor: theme.dangerBorder,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
    },
    deleteAlarmBtnText: {
      fontSize: 14,
      fontWeight: '700',
      color: theme.danger,
    },
  });
