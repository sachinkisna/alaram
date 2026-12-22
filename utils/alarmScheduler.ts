import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { getMissionMeta } from '../constants/missions';
import type { Alarm } from '../types/alarm';
import { getNextAlarmOccurrence } from './timeHelpers';

const ALARM_CHANNEL_ID = 'smartwake-alarms';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function initializeNotifications(): Promise<boolean> {
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(ALARM_CHANNEL_ID, {
        name: 'SmartWake Alarms',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 450, 250, 450],
        lightColor: '#F59E0B',
        sound: 'default',
        lockscreenVisibility: 1,
        bypassDnd: true,
      });
    }

    const existing = await Notifications.getPermissionsAsync();
    if (existing.status === 'granted') {
      return true;
    }
    const requested = await Notifications.requestPermissionsAsync();
    return requested.status === 'granted';
  } catch {
    return false;
  }
}

export async function cancelAlarmNotifications(notificationIds?: string[]): Promise<void> {
  if (!notificationIds || notificationIds.length === 0) return;
  for (const id of notificationIds) {
    try {
      await Notifications.cancelScheduledNotificationAsync(id);
    } catch {
      // Notification may already have fired or been cleared
    }
  }
}

export async function scheduleAlarmNotification(alarm: Alarm): Promise<string[]> {
  if (!alarm.enabled) return [];

  const nextDate = getNextAlarmOccurrence(alarm, new Date());
  if (!nextDate) return [];

  const secondsUntil = Math.max(2, Math.floor((nextDate.getTime() - Date.now()) / 1000));
  const ids: string[] = [];

  try {
    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title: alarm.label || 'SmartWake Alarm',
        body: getMissionMeta(alarm.mission).notificationBody,
        sound: true,
        priority: 'max',
        vibrate: alarm.vibrate ? [0, 400, 200, 400] : [],
        data: { alarmId: alarm.id },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: secondsUntil,
        channelId: ALARM_CHANNEL_ID,
      },
    });
    ids.push(id);
  } catch {
    // Graceful fallback when running in restricted notification environments
  }

  return ids;
}

export async function scheduleSnoozeNotification(
  alarm: Alarm,
  snoozeMinutes: number
): Promise<string | null> {
  try {
    return await Notifications.scheduleNotificationAsync({
      content: {
        title: `${alarm.label || 'Alarm'} (Snoozed)`,
        body: 'Snooze finished — time to wake up.',
        sound: true,
        priority: 'max',
        data: { alarmId: alarm.id, isSnooze: true },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: Math.max(5, snoozeMinutes * 60),
        channelId: ALARM_CHANNEL_ID,
      },
    });
  } catch {
    return null;
  }
}

export async function scheduleReminderNotification(
  reminder: import('../types/alarm').Reminder
): Promise<string | null> {
  if (reminder.completed || !reminder.dueTime) return null;
  const [hh, mm] = reminder.dueTime.split(':').map((s) => parseInt(s, 10));
  if (Number.isNaN(hh) || Number.isNaN(mm)) return null;

  const now = new Date();
  const target = new Date(now);
  target.setHours(hh, mm, 0, 0);
  if (target.getTime() <= now.getTime()) {
    target.setDate(target.getDate() + 1);
  }
  const secondsUntil = Math.max(5, Math.floor((target.getTime() - now.getTime()) / 1000));

  try {
    return await Notifications.scheduleNotificationAsync({
      content: {
        title: `Reminder: ${reminder.title}`,
        body: reminder.note || `${reminder.category} · ${reminder.priority} priority`,
        sound: true,
        priority: 'high',
        data: { reminderId: reminder.id },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: secondsUntil,
        channelId: ALARM_CHANNEL_ID,
      },
    });
  } catch {
    return null;
  }
}
