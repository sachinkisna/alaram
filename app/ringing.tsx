import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  PanResponder,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  Vibration,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Audio } from 'expo-av';
import * as Haptics from 'expo-haptics';
import { Accelerometer } from 'expo-sensors';
import {
  BellRing,
  Calculator,
  ChevronRight,
  Delete,
  Smartphone,
  Volume2,
  VolumeX,
} from 'lucide-react-native';
import {
  BarcodeMission,
  BreathingMission,
  MemoryTilesMission,
  NumberOrderMission,
  PatternLockMission,
  SimonSaysMission,
  StepCounterMission,
  StroopColorMission,
  TypingMission,
  WordScrambleMission,
} from '../components/WakeUpMissions';
import { FONTS, type ThemePalette } from '../constants/theme';
import { useAlarms } from '../context/AlarmContext';
import { useTheme } from '../context/ThemeContext';
import { getRingtoneDataUri, getRingtoneName } from '../utils/ringtoneAssets';
import { formatClockParts } from '../utils/timeHelpers';

interface MathProblem {
  prompt: string;
  answer: number;
}

const MATH_TARGET_COUNT = 3;
const SHAKE_TARGET_COUNT = 30;
const SLIDE_THUMB_SIZE = 58;

function generateMathProblems(count: number): MathProblem[] {
  const problems: MathProblem[] = [];
  for (let i = 0; i < count; i++) {
    const mode = i % 3;
    if (mode === 0) {
      const a = 14 + Math.floor(Math.random() * 38);
      const b = 12 + Math.floor(Math.random() * 35);
      problems.push({ prompt: `${a} + ${b}`, answer: a + b });
    } else if (mode === 1) {
      const a = 4 + Math.floor(Math.random() * 8);
      const b = 3 + Math.floor(Math.random() * 7);
      problems.push({ prompt: `${a} × ${b}`, answer: a * b });
    } else {
      const b = 11 + Math.floor(Math.random() * 29);
      const ans = 14 + Math.floor(Math.random() * 45);
      const a = b + ans;
      problems.push({ prompt: `${a} − ${b}`, answer: ans });
    }
  }
  return problems;
}

export default function RingingScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const {
    ringingAlarm,
    ringingSnoozesUsed,
    now,
    is24Hour,
    snoozeActiveAlarm,
    dismissActiveAlarm,
  } = useAlarms();

  const soundRef = useRef<Audio.Sound | null>(null);
  const fadeTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const hapticTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const isStoppingRef = useRef<boolean>(false);

  const [audioVolume, setAudioVolume] = useState<number>(
    ringingAlarm?.gradualFadeIn ? 0.18 : 1.0
  );
  const [audioMutedByPolicy, setAudioMutedByPolicy] = useState<boolean>(false);

  // Math Challenge State
  const [mathProblems] = useState<MathProblem[]>(() => generateMathProblems(MATH_TARGET_COUNT));
  const [mathIndex, setMathIndex] = useState<number>(0);
  const [mathInput, setMathInput] = useState<string>('');
  const [mathError, setMathError] = useState<boolean>(false);
  const mathShakeAnim = useRef(new Animated.Value(0)).current;

  // Shake Challenge State
  const [shakeCount, setShakeCount] = useState<number>(0);
  const lastShakeTsRef = useRef<number>(0);
  const shakeScaleAnim = useRef(new Animated.Value(1)).current;

  // Slide to Dismiss State
  const [trackWidth, setTrackWidth] = useState<number>(290);
  const trackWidthRef = useRef<number>(290);
  trackWidthRef.current = trackWidth;
  const slideX = useRef(new Animated.Value(0)).current;

  // Breathing Ring Pulse
  const pulseAnim = useRef(new Animated.Value(0)).current;

  const stopAlarmMedia = useCallback(async () => {
    isStoppingRef.current = true;
    if (fadeTimerRef.current) {
      clearInterval(fadeTimerRef.current);
      fadeTimerRef.current = null;
    }
    if (hapticTimerRef.current) {
      clearInterval(hapticTimerRef.current);
      hapticTimerRef.current = null;
    }
    Vibration.cancel();
    if (soundRef.current) {
      try {
        await soundRef.current.stopAsync();
        await soundRef.current.unloadAsync();
      } catch {
        // Ignore teardown errors
      }
      soundRef.current = null;
    }
  }, []);

  const handleCompleteDismiss = useCallback(async () => {
    await stopAlarmMedia();
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    await dismissActiveAlarm();
  }, [dismissActiveAlarm, stopAlarmMedia]);

  const handleSnooze = useCallback(async () => {
    await stopAlarmMedia();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    await snoozeActiveAlarm();
  }, [snoozeActiveAlarm, stopAlarmMedia]);

  // If navigated directly without an active alarm, safely return to main screen
  useEffect(() => {
    if (!ringingAlarm) {
      router.replace('/');
    }
  }, [ringingAlarm, router]);

  // Pulse visual ring animation
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1, duration: 900, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 0, duration: 900, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulseAnim]);

  // Audio loop + gradual volume fade-in + continuous haptics
  useEffect(() => {
    if (!ringingAlarm) return;
    isStoppingRef.current = false;

    const startMedia = async () => {
      try {
        await Audio.setAudioModeAsync({
          playsInSilentModeIOS: true,
          staysActiveInBackground: true,
          shouldDuckAndroid: false,
          playThroughEarpieceAndroid: false,
        });

        const initialVol = ringingAlarm.gradualFadeIn ? 0.18 : 1.0;
        const uri = getRingtoneDataUri(ringingAlarm.ringtone);
        const { sound, status } = await Audio.Sound.createAsync(
          { uri },
          { shouldPlay: true, isLooping: true, volume: initialVol }
        );

        if (isStoppingRef.current) {
          await sound.unloadAsync();
          return;
        }

        soundRef.current = sound;
        setAudioVolume(initialVol);
        if (!status.isPlaying) {
          setAudioMutedByPolicy(true);
        }

        if (ringingAlarm.gradualFadeIn) {
          let currentVol = initialVol;
          fadeTimerRef.current = setInterval(() => {
            currentVol = Math.min(1.0, currentVol + 0.055);
            setAudioVolume(currentVol);
            soundRef.current?.setVolumeAsync(currentVol).catch(() => {});
            if (currentVol >= 1.0 && fadeTimerRef.current) {
              clearInterval(fadeTimerRef.current);
              fadeTimerRef.current = null;
            }
          }, 1000);
        }
      } catch {
        setAudioMutedByPolicy(true);
      }
    };

    startMedia();

    if (ringingAlarm.vibrate) {
      const firePulse = () => {
        if (isStoppingRef.current) return;
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
        Vibration.vibrate([0, 350, 180, 350]);
      };
      firePulse();
      hapticTimerRef.current = setInterval(firePulse, 1200);
    }

    return () => {
      stopAlarmMedia();
    };
  }, [ringingAlarm, stopAlarmMedia]);

  // Accelerometer listener for Shake Phone mission
  const incrementShake = useCallback(() => {
    const nowTs = Date.now();
    if (nowTs - lastShakeTsRef.current < 130) return;
    lastShakeTsRef.current = nowTs;

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    Animated.sequence([
      Animated.timing(shakeScaleAnim, { toValue: 1.08, duration: 75, useNativeDriver: true }),
      Animated.timing(shakeScaleAnim, { toValue: 1, duration: 110, useNativeDriver: true }),
    ]).start();

    setShakeCount((prev) => {
      const next = prev + 1;
      if (next >= SHAKE_TARGET_COUNT) {
        setTimeout(() => {
          handleCompleteDismiss();
        }, 120);
      }
      return Math.min(SHAKE_TARGET_COUNT, next);
    });
  }, [handleCompleteDismiss, shakeScaleAnim]);

  useEffect(() => {
    if (!ringingAlarm || ringingAlarm.mission !== 'shake') return;
    Accelerometer.setUpdateInterval(90);
    const sub = Accelerometer.addListener(({ x, y, z }) => {
      const magnitude = Math.sqrt(x * x + y * y + z * z);
      if (magnitude > 1.78) {
        incrementShake();
      }
    });
    return () => sub.remove();
  }, [ringingAlarm, incrementShake]);

  // PanResponder for Slide-to-Dismiss (Normal mission)
  const slidePanResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderMove: (_evt, gs) => {
          const maxSlide = Math.max(40, trackWidthRef.current - SLIDE_THUMB_SIZE - 12);
          const clamped = Math.max(0, Math.min(maxSlide, gs.dx));
          slideX.setValue(clamped);
        },
        onPanResponderRelease: (_evt, gs) => {
          const maxSlide = Math.max(40, trackWidthRef.current - SLIDE_THUMB_SIZE - 12);
          if (gs.dx >= maxSlide * 0.8) {
            Animated.timing(slideX, {
              toValue: maxSlide,
              duration: 120,
              useNativeDriver: true,
            }).start(() => {
              handleCompleteDismiss();
            });
          } else {
            Animated.spring(slideX, {
              toValue: 0,
              useNativeDriver: true,
              friction: 7,
            }).start();
          }
        },
      }),
    [handleCompleteDismiss, slideX]
  );

  // Math Keypad Handlers
  const handleMathDigit = (digit: string) => {
    Haptics.selectionAsync().catch(() => {});
    setMathError(false);
    setMathInput((prev) => (prev.length < 4 ? prev + digit : prev));
  };

  const handleMathBackspace = () => {
    Haptics.selectionAsync().catch(() => {});
    setMathError(false);
    setMathInput((prev) => prev.slice(0, -1));
  };

  const handleMathClear = () => {
    Haptics.selectionAsync().catch(() => {});
    setMathError(false);
    setMathInput('');
  };

  const handleMathSubmit = () => {
    const currentProblem = mathProblems[mathIndex];
    if (!currentProblem) return;
    const parsed = parseInt(mathInput, 10);

    if (parsed === currentProblem.answer) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setMathInput('');
      setMathError(false);
      if (mathIndex + 1 >= MATH_TARGET_COUNT) {
        handleCompleteDismiss();
      } else {
        setMathIndex((prev) => prev + 1);
      }
    } else {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      setMathError(true);
      setMathInput('');
      Animated.sequence([
        Animated.timing(mathShakeAnim, { toValue: 10, duration: 55, useNativeDriver: true }),
        Animated.timing(mathShakeAnim, { toValue: -10, duration: 55, useNativeDriver: true }),
        Animated.timing(mathShakeAnim, { toValue: 6, duration: 50, useNativeDriver: true }),
        Animated.timing(mathShakeAnim, { toValue: 0, duration: 50, useNativeDriver: true }),
      ]).start();
    }
  };

  if (!ringingAlarm) {
    return null;
  }

  const clockParts = formatClockParts(now, is24Hour);
  const canSnooze =
    ringingAlarm.snoozeDuration > 0 && ringingSnoozesUsed < ringingAlarm.maxSnoozes;
  const snoozesRemaining =
    ringingAlarm.maxSnoozes >= 99
      ? 'Unlimited'
      : `${ringingAlarm.maxSnoozes - ringingSnoozesUsed} left`;

  const currentProblem = mathProblems[mathIndex];
  const shakePercent = Math.round((shakeCount / SHAKE_TARGET_COUNT) * 100);

  const ringScale = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.18],
  });
  const ringOpacity = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.55, 0.12],
  });

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Top Alarm Header + Audio Indicator */}
        <View style={styles.topHeader}>
          <View style={styles.bellOrbit}>
            <Animated.View
              style={[
                styles.pulseRing,
                { transform: [{ scale: ringScale }], opacity: ringOpacity },
              ]}
            />
            <View style={styles.bellCore}>
              <BellRing size={26} color={theme.accentText} />
            </View>
          </View>

          <View style={styles.timeReadoutWrap}>
            <View style={styles.timeReadoutRow}>
              <Text style={styles.clockDigits}>{clockParts.time}</Text>
              {clockParts.period ? (
                <Text style={styles.clockPeriod}>{clockParts.period}</Text>
              ) : null}
            </View>
            <Text style={styles.alarmLabel}>{ringingAlarm.label || 'Alarm'}</Text>
            <View style={styles.toneMetaRow}>
              <Volume2 size={13} color={theme.accent} />
              <Text style={styles.toneMetaText}>
                {getRingtoneName(ringingAlarm.ringtone)} · {Math.round(audioVolume * 100)}% vol
                {ringingAlarm.vibrate ? ' · Vibrating' : ''}
              </Text>
            </View>
          </View>

          {audioMutedByPolicy ? (
            <TouchableOpacity
              style={styles.unlockAudioBtn}
              onPress={async () => {
                await soundRef.current?.playAsync();
                setAudioMutedByPolicy(false);
              }}
            >
              <VolumeX size={15} color={theme.accent} />
              <Text style={styles.unlockAudioText}>Tap to unmute alarm sound</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {/* Active Wake-Up Mission / Dismiss Control */}
        <View style={styles.missionContainer}>
          {ringingAlarm.mission === 'math' && currentProblem ? (
            <View style={styles.missionCard}>
              <View style={styles.missionHeader}>
                <Calculator size={16} color={theme.accent} />
                <Text style={styles.missionHeaderText}>
                  Math Challenge · Problem {mathIndex + 1} of {MATH_TARGET_COUNT}
                </Text>
              </View>

              {/* Progress steps */}
              <View style={styles.stepBarRow}>
                {Array.from({ length: MATH_TARGET_COUNT }).map((_, idx) => (
                  <View
                    key={`step_${idx}`}
                    style={[
                      styles.stepBarSegment,
                      idx < mathIndex && styles.stepBarDone,
                      idx === mathIndex && styles.stepBarCurrent,
                    ]}
                  />
                ))}
              </View>

              <Animated.View
                style={[
                  styles.equationBox,
                  mathError && styles.equationBoxError,
                  { transform: [{ translateX: mathShakeAnim }] },
                ]}
              >
                <Text style={styles.equationPrompt}>{currentProblem.prompt} =</Text>
                <Text style={styles.equationInput}>
                  {mathInput || (mathError ? 'Try again' : '?')}
                </Text>
              </Animated.View>

              {/* Interactive Math Keypad */}
              <View style={styles.keypad}>
                {[
                  ['1', '2', '3'],
                  ['4', '5', '6'],
                  ['7', '8', '9'],
                ].map((row, rIdx) => (
                  <View key={`row_${rIdx}`} style={styles.keypadRow}>
                    {row.map((digit) => (
                      <TouchableOpacity
                        key={digit}
                        style={styles.keyBtn}
                        onPress={() => handleMathDigit(digit)}
                      >
                        <Text style={styles.keyBtnText}>{digit}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                ))}

                <View style={styles.keypadRow}>
                  <TouchableOpacity
                    style={[styles.keyBtn, styles.keyBtnSecondary]}
                    onPress={handleMathClear}
                  >
                    <Text style={styles.keyBtnSecondaryText}>Clear</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.keyBtn}
                    onPress={() => handleMathDigit('0')}
                  >
                    <Text style={styles.keyBtnText}>0</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.keyBtn, styles.keyBtnSecondary]}
                    onPress={handleMathBackspace}
                    accessibilityLabel="Backspace"
                  >
                    <Delete size={20} color={theme.textPrimary} />
                  </TouchableOpacity>
                </View>

                <TouchableOpacity
                  style={[
                    styles.submitMathBtn,
                    !mathInput && styles.submitMathBtnDisabled,
                  ]}
                  onPress={handleMathSubmit}
                  disabled={!mathInput}
                >
                  <Text style={styles.submitMathBtnText}>Submit Answer</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : ringingAlarm.mission === 'shake' ? (
            <View style={styles.missionCard}>
              <View style={styles.missionHeader}>
                <Smartphone size={16} color={theme.accent} />
                <Text style={styles.missionHeaderText}>
                  Shake Mission · Stop Sound at {SHAKE_TARGET_COUNT} Shakes
                </Text>
              </View>

              <Animated.View
                style={[
                  styles.shakeCounterWrap,
                  { transform: [{ scale: shakeScaleAnim }] },
                ]}
              >
                <Text style={styles.shakeNumber}>{shakeCount}</Text>
                <Text style={styles.shakeDenominator}>/ {SHAKE_TARGET_COUNT} shakes</Text>
              </Animated.View>

              {/* Progress bar */}
              <View style={styles.progressTrack}>
                <View
                  style={[
                    styles.progressFill,
                    { width: `${shakePercent}%` },
                  ]}
                />
              </View>

              <TouchableOpacity
                style={styles.shakeActionPad}
                onPress={incrementShake}
                activeOpacity={0.75}
                accessibilityLabel="Shake phone or tap repeatedly to count shakes"
              >
                <Smartphone size={26} color={theme.accentText} />
                <Text style={styles.shakeActionTitle}>Shake Phone Now</Text>
                <Text style={styles.shakeActionSub}>
                  Live accelerometer active · or tap rapidly on desktop
                </Text>
              </TouchableOpacity>
            </View>
          ) : ringingAlarm.mission === 'memory_tiles' ? (
            <MemoryTilesMission onComplete={handleCompleteDismiss} />
          ) : ringingAlarm.mission === 'simon_says' ? (
            <SimonSaysMission onComplete={handleCompleteDismiss} />
          ) : ringingAlarm.mission === 'number_order' ? (
            <NumberOrderMission onComplete={handleCompleteDismiss} />
          ) : ringingAlarm.mission === 'stroop_color' ? (
            <StroopColorMission onComplete={handleCompleteDismiss} />
          ) : ringingAlarm.mission === 'typing' ? (
            <TypingMission onComplete={handleCompleteDismiss} />
          ) : ringingAlarm.mission === 'word_scramble' ? (
            <WordScrambleMission onComplete={handleCompleteDismiss} />
          ) : ringingAlarm.mission === 'pattern_lock' ? (
            <PatternLockMission onComplete={handleCompleteDismiss} />
          ) : ringingAlarm.mission === 'barcode_scan' ? (
            <BarcodeMission onComplete={handleCompleteDismiss} />
          ) : ringingAlarm.mission === 'steps' ? (
            <StepCounterMission onComplete={handleCompleteDismiss} />
          ) : ringingAlarm.mission === 'breathing' ? (
            <BreathingMission onComplete={handleCompleteDismiss} />
          ) : (
            <View style={styles.missionCard}>
              <Text style={styles.slideHint}>Drag slider all the way right to silence</Text>
              <View
                style={styles.slideTrack}
                onLayout={(e) => {
                  const w = e.nativeEvent.layout.width;
                  if (w > 120) setTrackWidth(w);
                }}
              >
                <Text style={styles.slideTrackLabel}>Slide to Dismiss</Text>
                <Animated.View
                  style={[
                    styles.slideThumb,
                    { transform: [{ translateX: slideX }] },
                  ]}
                  {...slidePanResponder.panHandlers}
                >
                  <ChevronRight size={26} color={theme.accentText} />
                </Animated.View>
              </View>
            </View>
          )}
        </View>

        {/* Bottom Snooze Action */}
        <View style={styles.footerActions}>
          {canSnooze ? (
            <TouchableOpacity
              style={styles.snoozeBtn}
              onPress={handleSnooze}
              accessibilityLabel={`Snooze for ${ringingAlarm.snoozeDuration} minutes`}
            >
              <Text style={styles.snoozeBtnTitle}>
                Snooze {ringingAlarm.snoozeDuration} min
              </Text>
              <Text style={styles.snoozeBtnMeta}>{snoozesRemaining}</Text>
            </TouchableOpacity>
          ) : (
            <Text style={styles.noSnoozeNote}>
              {ringingAlarm.snoozeDuration === 0
                ? 'Snooze disabled for this alarm'
                : 'Maximum snooze limit reached — complete mission to stop'}
            </Text>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (theme: ThemePalette) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: theme.ringingBg,
    },
    scrollContent: {
      flexGrow: 1,
      justifyContent: 'space-between',
      paddingHorizontal: 20,
      paddingTop: 32,
      paddingBottom: 32,
      maxWidth: 520,
      width: '100%',
      alignSelf: 'center',
      gap: 24,
    },
    topHeader: {
      alignItems: 'center',
      gap: 16,
    },
    bellOrbit: {
      width: 82,
      height: 82,
      alignItems: 'center',
      justifyContent: 'center',
    },
    pulseRing: {
      position: 'absolute',
      width: 82,
      height: 82,
      borderRadius: 41,
      backgroundColor: theme.accent,
    },
    bellCore: {
      width: 56,
      height: 56,
      borderRadius: 28,
      backgroundColor: theme.accent,
      alignItems: 'center',
      justifyContent: 'center',
    },
    timeReadoutWrap: {
      alignItems: 'center',
      gap: 6,
    },
    timeReadoutRow: {
      flexDirection: 'row',
      alignItems: 'baseline',
      gap: 8,
    },
    clockDigits: {
      fontFamily: FONTS.mono,
      fontSize: 64,
      fontWeight: '700',
      color: theme.textPrimary,
      letterSpacing: -2,
      fontVariant: ['tabular-nums'],
      lineHeight: 70,
    },
    clockPeriod: {
      fontSize: 20,
      fontWeight: '700',
      color: theme.accent,
    },
    alarmLabel: {
      fontSize: 22,
      fontWeight: '700',
      color: theme.textPrimary,
      textAlign: 'center',
    },
    toneMetaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginTop: 2,
    },
    toneMetaText: {
      fontSize: 13,
      fontWeight: '500',
      color: theme.textSecondary,
      fontVariant: ['tabular-nums'],
    },
    unlockAudioBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderRadius: 12,
      backgroundColor: theme.accentSoft,
      borderWidth: 1,
      borderColor: theme.accent,
    },
    unlockAudioText: {
      fontSize: 13,
      fontWeight: '600',
      color: theme.accent,
    },
    missionContainer: {
      width: '100%',
    },
    missionCard: {
      backgroundColor: theme.surface,
      borderRadius: 24,
      borderWidth: 1,
      borderColor: theme.borderStrong,
      padding: 20,
      gap: 16,
    },
    missionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
    },
    missionHeaderText: {
      fontSize: 14,
      fontWeight: '700',
      color: theme.textPrimary,
    },
    stepBarRow: {
      flexDirection: 'row',
      gap: 8,
    },
    stepBarSegment: {
      flex: 1,
      height: 5,
      borderRadius: 3,
      backgroundColor: theme.surfaceElevated,
    },
    stepBarCurrent: {
      backgroundColor: theme.accent,
    },
    stepBarDone: {
      backgroundColor: theme.success,
    },
    equationBox: {
      backgroundColor: theme.bg,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: theme.borderStrong,
      paddingVertical: 18,
      paddingHorizontal: 16,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 14,
    },
    equationBoxError: {
      borderColor: theme.danger,
      backgroundColor: theme.dangerSoft,
    },
    equationPrompt: {
      fontFamily: FONTS.mono,
      fontSize: 32,
      fontWeight: '700',
      color: theme.textPrimary,
      fontVariant: ['tabular-nums'],
    },
    equationInput: {
      fontFamily: FONTS.mono,
      fontSize: 32,
      fontWeight: '700',
      color: theme.accent,
      minWidth: 64,
      textAlign: 'center',
      fontVariant: ['tabular-nums'],
    },
    keypad: {
      gap: 10,
    },
    keypadRow: {
      flexDirection: 'row',
      gap: 10,
    },
    keyBtn: {
      flex: 1,
      height: 54,
      borderRadius: 14,
      backgroundColor: theme.surfaceElevated,
      borderWidth: 1,
      borderColor: theme.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    keyBtnSecondary: {
      backgroundColor: theme.bg,
    },
    keyBtnText: {
      fontFamily: FONTS.mono,
      fontSize: 22,
      fontWeight: '700',
      color: theme.textPrimary,
    },
    keyBtnSecondaryText: {
      fontSize: 14,
      fontWeight: '600',
      color: theme.textSecondary,
    },
    submitMathBtn: {
      height: 52,
      borderRadius: 14,
      backgroundColor: theme.accent,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 4,
    },
    submitMathBtnDisabled: {
      opacity: 0.45,
    },
    submitMathBtnText: {
      fontSize: 15,
      fontWeight: '700',
      color: theme.accentText,
    },
    shakeCounterWrap: {
      alignItems: 'center',
      paddingVertical: 10,
    },
    shakeNumber: {
      fontFamily: FONTS.mono,
      fontSize: 60,
      fontWeight: '700',
      color: theme.accent,
      fontVariant: ['tabular-nums'],
      lineHeight: 66,
    },
    shakeDenominator: {
      fontSize: 14,
      fontWeight: '600',
      color: theme.textSecondary,
    },
    progressTrack: {
      height: 10,
      borderRadius: 5,
      backgroundColor: theme.bg,
      overflow: 'hidden',
      borderWidth: 1,
      borderColor: theme.border,
    },
    progressFill: {
      height: '100%',
      backgroundColor: theme.accent,
      borderRadius: 5,
    },
    shakeActionPad: {
      borderRadius: 18,
      backgroundColor: theme.accent,
      paddingVertical: 20,
      paddingHorizontal: 16,
      alignItems: 'center',
      gap: 6,
    },
    shakeActionTitle: {
      fontSize: 17,
      fontWeight: '800',
      color: theme.accentText,
    },
    shakeActionSub: {
      fontSize: 12,
      fontWeight: '600',
      color: theme.accentText,
      opacity: 0.82,
      textAlign: 'center',
    },
    slideHint: {
      fontSize: 13,
      fontWeight: '500',
      color: theme.textSecondary,
      textAlign: 'center',
    },
    slideTrack: {
      height: 70,
      borderRadius: 35,
      backgroundColor: theme.bg,
      borderWidth: 1,
      borderColor: theme.borderStrong,
      justifyContent: 'center',
      paddingHorizontal: 6,
      position: 'relative',
      overflow: 'hidden',
    },
    slideTrackLabel: {
      position: 'absolute',
      left: 0,
      right: 0,
      textAlign: 'center',
      fontSize: 15,
      fontWeight: '700',
      color: theme.textSecondary,
      letterSpacing: 0.4,
    },
    slideThumb: {
      width: SLIDE_THUMB_SIZE,
      height: SLIDE_THUMB_SIZE,
      borderRadius: SLIDE_THUMB_SIZE / 2,
      backgroundColor: theme.accent,
      alignItems: 'center',
      justifyContent: 'center',
    },
    footerActions: {
      alignItems: 'center',
      gap: 8,
    },
    snoozeBtn: {
      width: '100%',
      height: 58,
      borderRadius: 16,
      backgroundColor: theme.surfaceElevated,
      borderWidth: 1,
      borderColor: theme.borderStrong,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 10,
    },
    snoozeBtnTitle: {
      fontSize: 16,
      fontWeight: '700',
      color: theme.textPrimary,
    },
    snoozeBtnMeta: {
      fontSize: 13,
      fontWeight: '600',
      color: theme.textMuted,
    },
    noSnoozeNote: {
      fontSize: 13,
      color: theme.textMuted,
      textAlign: 'center',
    },
  });
