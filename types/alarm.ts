export type RingtoneId = 'sunrise_chime' | 'pulse_radar' | 'alpine_bell';

export type ThemeId = 'obsidian' | 'light' | 'ocean' | 'forest' | 'sunset' | 'sand';

export type MissionType =
  | 'none'
  | 'math'
  | 'shake'
  | 'memory_tiles'
  | 'simon_says'
  | 'typing'
  | 'word_scramble'
  | 'number_order'
  | 'stroop_color'
  | 'pattern_lock'
  | 'barcode_scan'
  | 'steps'
  | 'breathing';

export type MissionCategory = 'All' | 'Cognitive' | 'Physical' | 'Focus';

export type SnoozeDuration = 0 | 5 | 10 | 15;

export type MaxSnoozeLimit = 1 | 2 | 3 | 5 | 99;

/** 0 = Mon, 1 = Tue, 2 = Wed, 3 = Thu, 4 = Fri, 5 = Sat, 6 = Sun */
export type DayIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface Alarm {
  id: string;
  hour: number; // 0 - 23
  minute: number; // 0 - 59
  label: string;
  enabled: boolean;
  repeatDays: DayIndex[]; // empty array = one-time alarm
  ringtone: RingtoneId;
  vibrate: boolean;
  gradualFadeIn: boolean;
  snoozeDuration: SnoozeDuration;
  maxSnoozes: MaxSnoozeLimit;
  mission: MissionType;
  notificationIds?: string[];
  createdAt: number;
}

export type ReminderCategory = 'Personal' | 'Health' | 'Work' | 'Errands';
export type ReminderPriority = 'low' | 'medium' | 'high';
export type ReminderRepeat = 'once' | 'daily';

export interface Reminder {
  id: string;
  title: string;
  note: string;
  dueTime: string | null; // "HH:mm" 24h or null for untimed
  repeat: ReminderRepeat;
  category: ReminderCategory;
  priority: ReminderPriority;
  completed: boolean;
  notificationId?: string | null;
  createdAt: number;
}

export interface WorldCity {
  id: string;
  city: string;
  country: string;
  timeZone: string;
}

export interface ActiveSnooze {
  alarmId: string;
  alarmLabel: string;
  triggerAt: number; // epoch ms
  snoozesUsed: number;
}
