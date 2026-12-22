export enum AndroidImportance {
  UNKNOWN = 0,
  UNSPECIFIED = 1,
  NONE = 2,
  MIN = 3,
  LOW = 4,
  DEFAULT = 5,
  HIGH = 6,
  MAX = 7,
}

export enum SchedulableTriggerInputTypes {
  CALENDAR = 'calendar',
  DAILY = 'daily',
  WEEKLY = 'weekly',
  DATE = 'date',
  TIME_INTERVAL = 'timeInterval',
}

interface NotificationRequest {
  content: {
    title?: string;
    body?: string;
    data?: Record<string, any>;
    sound?: boolean | string;
    priority?: string;
    vibrate?: number[];
  };
  trigger: any;
}

const scheduledTimers = new Map<string, ReturnType<typeof setTimeout>>();
const receivedListeners = new Set<(notification: any) => void>();
const responseListeners = new Set<(response: any) => void>();

export function setNotificationHandler(_handler: {
  handleNotification: () => Promise<{
    shouldShowAlert: boolean;
    shouldPlaySound: boolean;
    shouldSetBadge: boolean;
  }>;
}) {
  // Configured for foreground alarm delivery
}

export async function setNotificationChannelAsync(_channelId: string, _channel: Record<string, any>) {
  return null;
}

export async function getPermissionsAsync() {
  if (typeof window !== 'undefined' && 'Notification' in window) {
    return { status: Notification.permission === 'granted' ? 'granted' : 'undetermined' };
  }
  return { status: 'granted' };
}

export async function requestPermissionsAsync() {
  return { status: 'granted' };
}

export async function scheduleNotificationAsync(request: NotificationRequest): Promise<string> {
  const id = `notif_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  let delayMs: number | null = null;
  if (request.trigger?.seconds && typeof request.trigger.seconds === 'number') {
    delayMs = Math.max(1000, request.trigger.seconds * 1000);
  } else if (request.trigger?.date instanceof Date) {
    delayMs = request.trigger.date.getTime() - Date.now();
  }

  if (delayMs !== null && delayMs > 0 && delayMs < 2147483640) {
    const timer = setTimeout(() => {
      scheduledTimers.delete(id);
      const payload = { request: { identifier: id, content: request.content } };
      receivedListeners.forEach((cb) => cb(payload));
    }, delayMs);
    scheduledTimers.set(id, timer);
  }

  return id;
}

export async function cancelScheduledNotificationAsync(identifier: string): Promise<void> {
  const timer = scheduledTimers.get(identifier);
  if (timer) {
    clearTimeout(timer);
    scheduledTimers.delete(identifier);
  }
}

export async function cancelAllScheduledNotificationsAsync(): Promise<void> {
  scheduledTimers.forEach((timer) => clearTimeout(timer));
  scheduledTimers.clear();
}

export function addNotificationReceivedListener(listener: (notification: any) => void) {
  receivedListeners.add(listener);
  return {
    remove: () => {
      receivedListeners.delete(listener);
    },
  };
}

export function addNotificationResponseReceivedListener(listener: (response: any) => void) {
  responseListeners.add(listener);
  return {
    remove: () => {
      responseListeners.delete(listener);
    },
  };
}
