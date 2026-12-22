import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import type { ActiveSnooze, Alarm, Reminder, WorldCity } from '../types/alarm';
import {
  cancelAlarmNotifications,
  initializeNotifications,
  scheduleAlarmNotification,
  scheduleReminderNotification,
  scheduleSnoozeNotification,
} from '../utils/alarmScheduler';
import { DEFAULT_WORLD_CITIES, jsDayToDayIndex } from '../utils/timeHelpers';

const STORAGE_ALARMS_KEY = '@smartwake_alarms_v1';
const STORAGE_PREFS_KEY = '@smartwake_prefs_v1';
const STORAGE_CITIES_KEY = '@smartwake_world_cities_v1';
const STORAGE_REMINDERS_KEY = '@smartwake_reminders_v1';

const SEED_REMINDERS: Reminder[] = [
  {
    id: 'rem_hydrate',
    title: 'Drink a tall glass of water',
    note: 'Rehydrate immediately after waking up',
    dueTime: '07:00',
    repeat: 'daily',
    category: 'Health',
    priority: 'high',
    completed: false,
    createdAt: Date.now() - 400000,
  },
  {
    id: 'rem_vitamins',
    title: 'Take morning vitamins',
    note: 'With breakfast or light snack',
    dueTime: '08:30',
    repeat: 'daily',
    category: 'Health',
    priority: 'medium',
    completed: false,
    createdAt: Date.now() - 300000,
  },
  {
    id: 'rem_plan_day',
    title: 'Review top 3 priorities',
    note: 'Write down the key outcome before checking messages',
    dueTime: '09:15',
    repeat: 'daily',
    category: 'Work',
    priority: 'medium',
    completed: false,
    createdAt: Date.now() - 200000,
  },
  {
    id: 'rem_bag',
    title: 'Pack gym bag for tomorrow',
    note: 'Shoes, towel, bottle, and fresh socks',
    dueTime: '21:30',
    repeat: 'once',
    category: 'Personal',
    priority: 'low',
    completed: true,
    createdAt: Date.now() - 100000,
  },
];

const SEED_ALARMS: Alarm[] = [
  {
    id: 'alarm_morning_workout',
    hour: 6,
    minute: 30,
    label: 'Morning Workout',
    enabled: true,
    repeatDays: [0, 1, 2, 3, 4],
    ringtone: 'sunrise_chime',
    vibrate: true,
    gradualFadeIn: true,
    snoozeDuration: 5,
    maxSnoozes: 3,
    mission: 'math',
    createdAt: Date.now() - 300000,
  },
  {
    id: 'alarm_deep_work',
    hour: 8,
    minute: 0,
    label: 'Standup & Deep Work',
    enabled: true,
    repeatDays: [0, 1, 2, 3, 4],
    ringtone: 'pulse_radar',
    vibrate: true,
    gradualFadeIn: false,
    snoozeDuration: 10,
    maxSnoozes: 2,
    mission: 'shake',
    createdAt: Date.now() - 200000,
  },
  {
    id: 'alarm_weekend_reset',
    hour: 9,
    minute: 15,
    label: 'Weekend Slow Wake',
    enabled: false,
    repeatDays: [5, 6],
    ringtone: 'alpine_bell',
    vibrate: false,
    gradualFadeIn: true,
    snoozeDuration: 15,
    maxSnoozes: 3,
    mission: 'none',
    createdAt: Date.now() - 100000,
  },
];

export type AlarmInput = Omit<Alarm, 'id' | 'createdAt' | 'notificationIds'>;
export type ReminderInput = Omit<Reminder, 'id' | 'createdAt' | 'notificationId' | 'completed'>;

interface AlarmContextValue {
  alarms: Alarm[];
  reminders: Reminder[];
  isHydrated: boolean;
  is24Hour: boolean;
  now: Date;
  worldCities: WorldCity[];
  ringingAlarm: Alarm | null;
  ringingSnoozesUsed: number;
  activeSnooze: ActiveSnooze | null;
  toggleTimeFormat: () => void;
  addAlarm: (input: AlarmInput) => Promise<Alarm>;
  updateAlarm: (id: string, updates: Partial<AlarmInput>) => Promise<void>;
  toggleAlarm: (id: string, enabled?: boolean) => Promise<void>;
  deleteAlarm: (id: string) => Promise<void>;
  addReminder: (input: ReminderInput) => Promise<Reminder>;
  updateReminder: (id: string, updates: Partial<ReminderInput>) => Promise<void>;
  toggleReminderComplete: (id: string) => Promise<void>;
  deleteReminder: (id: string) => Promise<void>;
  clearCompletedReminders: () => Promise<void>;
  addWorldCity: (city: WorldCity) => void;
  removeWorldCity: (cityId: string) => void;
  triggerAlarmRinging: (alarm: Alarm, snoozesUsed?: number) => void;
  triggerTestAlarm: (alarmId?: string) => void;
  snoozeActiveAlarm: () => Promise<void>;
  dismissActiveAlarm: () => Promise<void>;
  cancelActiveSnooze: () => void;
}

const AlarmContext = createContext<AlarmContextValue | null>(null);

export function AlarmProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [alarms, setAlarms] = useState<Alarm[]>([]);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [is24Hour, setIs24Hour] = useState<boolean>(false);
  const [worldCities, setWorldCities] = useState<WorldCity[]>(DEFAULT_WORLD_CITIES);
  const [isHydrated, setIsHydrated] = useState<boolean>(false);
  const [now, setNow] = useState<Date>(() => new Date());
  const [ringingAlarm, setRingingAlarm] = useState<Alarm | null>(null);
  const [ringingSnoozesUsed, setRingingSnoozesUsed] = useState<number>(0);
  const [activeSnooze, setActiveSnooze] = useState<ActiveSnooze | null>(null);

  const lastFiredMinuteRef = useRef<string>('');
  const snoozeNotifIdRef = useRef<string | null>(null);
  const alarmsRef = useRef<Alarm[]>(alarms);
  alarmsRef.current = alarms;

  const remindersRef = useRef<Reminder[]>(reminders);
  remindersRef.current = reminders;

  const ringingAlarmRef = useRef<Alarm | null>(ringingAlarm);
  ringingAlarmRef.current = ringingAlarm;

  const activeSnoozeRef = useRef<ActiveSnooze | null>(activeSnooze);
  activeSnoozeRef.current = activeSnooze;

  // Hydrate persisted state from AsyncStorage on boot
  useEffect(() => {
    let mounted = true;
    (async () => {
      await initializeNotifications();
      try {
        const [storedAlarms, storedReminders, storedPrefs, storedCities] = await Promise.all([
          AsyncStorage.getItem(STORAGE_ALARMS_KEY),
          AsyncStorage.getItem(STORAGE_REMINDERS_KEY),
          AsyncStorage.getItem(STORAGE_PREFS_KEY),
          AsyncStorage.getItem(STORAGE_CITIES_KEY),
        ]);

        if (!mounted) return;

        if (storedAlarms !== null) {
          const parsed = JSON.parse(storedAlarms) as Alarm[];
          setAlarms(Array.isArray(parsed) ? parsed : SEED_ALARMS);
        } else {
          setAlarms(SEED_ALARMS);
          await AsyncStorage.setItem(STORAGE_ALARMS_KEY, JSON.stringify(SEED_ALARMS));
        }

        if (storedReminders !== null) {
          const parsedRem = JSON.parse(storedReminders) as Reminder[];
          setReminders(Array.isArray(parsedRem) ? parsedRem : SEED_REMINDERS);
        } else {
          setReminders(SEED_REMINDERS);
          await AsyncStorage.setItem(STORAGE_REMINDERS_KEY, JSON.stringify(SEED_REMINDERS));
        }

        if (storedPrefs !== null) {
          const prefs = JSON.parse(storedPrefs) as { is24Hour?: boolean };
          if (typeof prefs.is24Hour === 'boolean') {
            setIs24Hour(prefs.is24Hour);
          }
        }

        if (storedCities !== null) {
          const parsedCities = JSON.parse(storedCities) as WorldCity[];
          if (Array.isArray(parsedCities) && parsedCities.length > 0) {
            setWorldCities(parsedCities);
          }
        }
      } catch {
        if (mounted) {
          setAlarms(SEED_ALARMS);
          setReminders(SEED_REMINDERS);
        }
      } finally {
        if (mounted) {
          setIsHydrated(true);
        }
      }
    })();

    return () => {
      mounted = false;
    };
  }, []);

  const persistAlarms = useCallback(async (nextAlarms: Alarm[]) => {
    try {
      await AsyncStorage.setItem(STORAGE_ALARMS_KEY, JSON.stringify(nextAlarms));
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  const persistReminders = useCallback(async (nextReminders: Reminder[]) => {
    try {
      await AsyncStorage.setItem(STORAGE_REMINDERS_KEY, JSON.stringify(nextReminders));
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  const triggerAlarmRinging = useCallback(
    (alarm: Alarm, snoozesUsed = 0) => {
      setRingingAlarm(alarm);
      setRingingSnoozesUsed(snoozesUsed);
      router.push({ pathname: '/ringing', params: { alarmId: alarm.id } });
    },
    [router]
  );

  // Listen for notification taps/arrivals when app is foregrounded
  useEffect(() => {
    const receivedSub = Notifications.addNotificationReceivedListener((notification) => {
      const alarmId = notification?.request?.content?.data?.alarmId as string | undefined;
      if (!alarmId || ringingAlarmRef.current) return;
      const found = alarmsRef.current.find((a) => a.id === alarmId);
      if (found) {
        triggerAlarmRinging(found, activeSnoozeRef.current?.snoozesUsed ?? 0);
      }
    });

    const responseSub = Notifications.addNotificationResponseReceivedListener((response) => {
      const alarmId = response?.notification?.request?.content?.data?.alarmId as string | undefined;
      if (!alarmId) return;
      const found = alarmsRef.current.find((a) => a.id === alarmId);
      if (found) {
        triggerAlarmRinging(found, activeSnoozeRef.current?.snoozesUsed ?? 0);
      }
    });

    return () => {
      receivedSub.remove();
      responseSub.remove();
    };
  }, [triggerAlarmRinging]);

  // 1-second precision clock ticker + live alarm & snooze trigger check
  useEffect(() => {
    const timer = setInterval(() => {
      const current = new Date();
      setNow(current);

      if (ringingAlarmRef.current) return;

      // 1. Check active snooze timer
      const currentSnooze = activeSnoozeRef.current;
      if (currentSnooze && current.getTime() >= currentSnooze.triggerAt) {
        const target = alarmsRef.current.find((a) => a.id === currentSnooze.alarmId);
        setActiveSnooze(null);
        if (target) {
          triggerAlarmRinging(target, currentSnooze.snoozesUsed);
          return;
        }
      }

      // 2. Check scheduled alarms on minute boundary
      const minuteKey = `${current.getFullYear()}-${current.getMonth()}-${current.getDate()}-${current.getHours()}-${current.getMinutes()}`;
      if (current.getSeconds() <= 2 && lastFiredMinuteRef.current !== minuteKey) {
        const todayIdx = jsDayToDayIndex(current.getDay());
        const matching = alarmsRef.current.find(
          (a) =>
            a.enabled &&
            a.hour === current.getHours() &&
            a.minute === current.getMinutes() &&
            (a.repeatDays.length === 0 || a.repeatDays.includes(todayIdx))
        );

        if (matching) {
          lastFiredMinuteRef.current = minuteKey;
          triggerAlarmRinging(matching, 0);
        }
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [triggerAlarmRinging]);

  const toggleTimeFormat = useCallback(() => {
    setIs24Hour((prev) => {
      const next = !prev;
      AsyncStorage.setItem(STORAGE_PREFS_KEY, JSON.stringify({ is24Hour: next })).catch(() => {});
      return next;
    });
  }, []);

  const addAlarm = useCallback(
    async (input: AlarmInput): Promise<Alarm> => {
      const newAlarm: Alarm = {
        ...input,
        id: `alarm_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        createdAt: Date.now(),
      };
      const notificationIds = await scheduleAlarmNotification(newAlarm);
      const finalized: Alarm = { ...newAlarm, notificationIds };

      setAlarms((prev) => {
        const next = [...prev, finalized].sort(
          (a, b) => a.hour * 60 + a.minute - (b.hour * 60 + b.minute)
        );
        persistAlarms(next);
        return next;
      });
      return finalized;
    },
    [persistAlarms]
  );

  const updateAlarm = useCallback(
    async (id: string, updates: Partial<AlarmInput>): Promise<void> => {
      const existing = alarmsRef.current.find((a) => a.id === id);
      if (!existing) return;

      await cancelAlarmNotifications(existing.notificationIds);
      const merged: Alarm = { ...existing, ...updates };
      const notificationIds = merged.enabled ? await scheduleAlarmNotification(merged) : [];
      const finalized: Alarm = { ...merged, notificationIds };

      setAlarms((prev) => {
        const next = prev
          .map((a) => (a.id === id ? finalized : a))
          .sort((a, b) => a.hour * 60 + a.minute - (b.hour * 60 + b.minute));
        persistAlarms(next);
        return next;
      });
    },
    [persistAlarms]
  );

  const toggleAlarm = useCallback(
    async (id: string, explicitValue?: boolean): Promise<void> => {
      const existing = alarmsRef.current.find((a) => a.id === id);
      if (!existing) return;
      const nextEnabled = explicitValue !== undefined ? explicitValue : !existing.enabled;
      await updateAlarm(id, { enabled: nextEnabled });
    },
    [updateAlarm]
  );

  const deleteAlarm = useCallback(
    async (id: string): Promise<void> => {
      const existing = alarmsRef.current.find((a) => a.id === id);
      if (existing) {
        await cancelAlarmNotifications(existing.notificationIds);
      }
      if (activeSnoozeRef.current?.alarmId === id) {
        setActiveSnooze(null);
      }
      setAlarms((prev) => {
        const next = prev.filter((a) => a.id !== id);
        persistAlarms(next);
        return next;
      });
    },
    [persistAlarms]
  );

  const addReminder = useCallback(
    async (input: ReminderInput): Promise<Reminder> => {
      const base: Reminder = {
        ...input,
        id: `rem_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        completed: false,
        createdAt: Date.now(),
      };
      const notificationId = await scheduleReminderNotification(base);
      const finalized: Reminder = { ...base, notificationId };

      setReminders((prev) => {
        const next = [finalized, ...prev];
        persistReminders(next);
        return next;
      });
      return finalized;
    },
    [persistReminders]
  );

  const updateReminder = useCallback(
    async (id: string, updates: Partial<ReminderInput>): Promise<void> => {
      const existing = remindersRef.current.find((r) => r.id === id);
      if (!existing) return;

      if (existing.notificationId) {
        await cancelAlarmNotifications([existing.notificationId]);
      }
      const merged: Reminder = { ...existing, ...updates };
      const notificationId = merged.completed
        ? null
        : await scheduleReminderNotification(merged);
      const finalized: Reminder = { ...merged, notificationId };

      setReminders((prev) => {
        const next = prev.map((r) => (r.id === id ? finalized : r));
        persistReminders(next);
        return next;
      });
    },
    [persistReminders]
  );

  const toggleReminderComplete = useCallback(
    async (id: string): Promise<void> => {
      const existing = remindersRef.current.find((r) => r.id === id);
      if (!existing) return;

      const nextCompleted = !existing.completed;
      if (existing.notificationId) {
        await cancelAlarmNotifications([existing.notificationId]);
      }
      const merged: Reminder = { ...existing, completed: nextCompleted };
      const notificationId = nextCompleted
        ? null
        : await scheduleReminderNotification(merged);
      const finalized: Reminder = { ...merged, notificationId };

      setReminders((prev) => {
        const next = prev.map((r) => (r.id === id ? finalized : r));
        persistReminders(next);
        return next;
      });
    },
    [persistReminders]
  );

  const deleteReminder = useCallback(
    async (id: string): Promise<void> => {
      const existing = remindersRef.current.find((r) => r.id === id);
      if (existing?.notificationId) {
        await cancelAlarmNotifications([existing.notificationId]);
      }
      setReminders((prev) => {
        const next = prev.filter((r) => r.id !== id);
        persistReminders(next);
        return next;
      });
    },
    [persistReminders]
  );

  const clearCompletedReminders = useCallback(async (): Promise<void> => {
    const completed = remindersRef.current.filter((r) => r.completed && r.notificationId);
    for (const r of completed) {
      if (r.notificationId) {
        await cancelAlarmNotifications([r.notificationId]);
      }
    }
    setReminders((prev) => {
      const next = prev.filter((r) => !r.completed);
      persistReminders(next);
      return next;
    });
  }, [persistReminders]);

  const addWorldCity = useCallback((city: WorldCity) => {
    setWorldCities((prev) => {
      if (prev.some((c) => c.id === city.id)) return prev;
      const next = [...prev, city];
      AsyncStorage.setItem(STORAGE_CITIES_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const removeWorldCity = useCallback((cityId: string) => {
    setWorldCities((prev) => {
      const next = prev.filter((c) => c.id !== cityId);
      AsyncStorage.setItem(STORAGE_CITIES_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const triggerTestAlarm = useCallback(
    (alarmId?: string) => {
      const explicit = alarmId ? alarmsRef.current.find((a) => a.id === alarmId) : undefined;
      const candidate =
        explicit ??
        alarmsRef.current.find((a) => a.enabled) ??
        alarmsRef.current[0] ??
        SEED_ALARMS[0];
      triggerAlarmRinging(candidate, 0);
    },
    [triggerAlarmRinging]
  );

  const snoozeActiveAlarm = useCallback(async () => {
    const active = ringingAlarmRef.current;
    if (!active || active.snoozeDuration <= 0) return;

    const nextSnoozesUsed = ringingSnoozesUsed + 1;
    const triggerAt = Date.now() + active.snoozeDuration * 60 * 1000;

    if (snoozeNotifIdRef.current) {
      await cancelAlarmNotifications([snoozeNotifIdRef.current]);
    }
    snoozeNotifIdRef.current = await scheduleSnoozeNotification(active, active.snoozeDuration);

    setActiveSnooze({
      alarmId: active.id,
      alarmLabel: active.label || 'Alarm',
      triggerAt,
      snoozesUsed: nextSnoozesUsed,
    });
    setRingingAlarm(null);
    router.replace('/');
  }, [ringingSnoozesUsed, router]);

  const dismissActiveAlarm = useCallback(async () => {
    const active = ringingAlarmRef.current;
    setRingingAlarm(null);
    setRingingSnoozesUsed(0);
    setActiveSnooze(null);

    if (snoozeNotifIdRef.current) {
      await cancelAlarmNotifications([snoozeNotifIdRef.current]);
      snoozeNotifIdRef.current = null;
    }

    // Auto-disable one-time alarm once dismissed
    if (active && active.repeatDays.length === 0) {
      await updateAlarm(active.id, { enabled: false });
    }

    router.replace('/');
  }, [router, updateAlarm]);

  const cancelActiveSnooze = useCallback(() => {
    setActiveSnooze(null);
    if (snoozeNotifIdRef.current) {
      cancelAlarmNotifications([snoozeNotifIdRef.current]).catch(() => {});
      snoozeNotifIdRef.current = null;
    }
  }, []);

  const value = useMemo<AlarmContextValue>(
    () => ({
      alarms,
      reminders,
      isHydrated,
      is24Hour,
      now,
      worldCities,
      ringingAlarm,
      ringingSnoozesUsed,
      activeSnooze,
      toggleTimeFormat,
      addAlarm,
      updateAlarm,
      toggleAlarm,
      deleteAlarm,
      addReminder,
      updateReminder,
      toggleReminderComplete,
      deleteReminder,
      clearCompletedReminders,
      addWorldCity,
      removeWorldCity,
      triggerAlarmRinging,
      triggerTestAlarm,
      snoozeActiveAlarm,
      dismissActiveAlarm,
      cancelActiveSnooze,
    }),
    [
      alarms,
      reminders,
      isHydrated,
      is24Hour,
      now,
      worldCities,
      ringingAlarm,
      ringingSnoozesUsed,
      activeSnooze,
      toggleTimeFormat,
      addAlarm,
      updateAlarm,
      toggleAlarm,
      deleteAlarm,
      addReminder,
      updateReminder,
      toggleReminderComplete,
      deleteReminder,
      clearCompletedReminders,
      addWorldCity,
      removeWorldCity,
      triggerAlarmRinging,
      triggerTestAlarm,
      snoozeActiveAlarm,
      dismissActiveAlarm,
      cancelActiveSnooze,
    ]
  );

  return <AlarmContext.Provider value={value}>{children}</AlarmContext.Provider>;
}

export function useAlarms(): AlarmContextValue {
  const ctx = useContext(AlarmContext);
  if (!ctx) {
    throw new Error('useAlarms must be used inside an AlarmProvider');
  }
  return ctx;
}
