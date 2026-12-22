import { getMissionMeta } from '../constants/missions';
import type { ActiveSnooze, Alarm, DayIndex, MissionType, WorldCity } from '../types/alarm';

export const DAY_SHORT_LABELS: string[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const DAY_SINGLE_LETTERS: string[] = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

/** Convert JS Date.getDay() (0=Sun..6=Sat) to DayIndex (0=Mon..6=Sun) */
export function jsDayToDayIndex(jsDay: number): DayIndex {
  return ((jsDay + 6) % 7) as DayIndex;
}

export function pad2(n: number): string {
  return String(Math.floor(n)).padStart(2, '0');
}

export function formatClockParts(date: Date, is24Hour: boolean): {
  time: string;
  seconds: string;
  period: string;
} {
  const h24 = date.getHours();
  const min = date.getMinutes();
  const sec = date.getSeconds();

  if (is24Hour) {
    return {
      time: `${pad2(h24)}:${pad2(min)}`,
      seconds: pad2(sec),
      period: '',
    };
  }
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return {
    time: `${pad2(h12)}:${pad2(min)}`,
    seconds: pad2(sec),
    period,
  };
}

export function formatAlarmTime(hour: number, minute: number, is24Hour: boolean): {
  time: string;
  period: string;
} {
  if (is24Hour) {
    return { time: `${pad2(hour)}:${pad2(minute)}`, period: '' };
  }
  const period = hour >= 12 ? 'PM' : 'AM';
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return { time: `${pad2(h12)}:${pad2(minute)}`, period };
}

export function formatFullDate(date: Date): string {
  return date.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });
}

export function formatRepeatSummary(days: DayIndex[]): string {
  if (days.length === 0) return 'Once';
  if (days.length === 7) return 'Every day';
  const sorted = [...days].sort((a, b) => a - b);
  if (sorted.length === 5 && sorted.every((d, i) => d === i)) {
    return 'Weekdays';
  }
  if (sorted.length === 2 && sorted[0] === 5 && sorted[1] === 6) {
    return 'Weekends';
  }
  return sorted.map((d) => DAY_SHORT_LABELS[d]).join(', ');
}

export function getMissionLabel(mission: MissionType): string {
  return getMissionMeta(mission).shortLabel;
}

export function getNextAlarmOccurrence(alarm: Alarm, now: Date): Date | null {
  if (!alarm.enabled) return null;

  const base = new Date(now);
  base.setSeconds(0, 0);

  // One-time alarm
  if (alarm.repeatDays.length === 0) {
    const candidate = new Date(base);
    candidate.setHours(alarm.hour, alarm.minute, 0, 0);
    if (candidate.getTime() <= now.getTime()) {
      candidate.setDate(candidate.getDate() + 1);
    }
    return candidate;
  }

  // Repeating alarm: scan next 8 days
  for (let offset = 0; offset < 8; offset++) {
    const candidate = new Date(base);
    candidate.setDate(base.getDate() + offset);
    candidate.setHours(alarm.hour, alarm.minute, 0, 0);

    const dayIdx = jsDayToDayIndex(candidate.getDay());
    if (alarm.repeatDays.includes(dayIdx) && candidate.getTime() > now.getTime()) {
      return candidate;
    }
  }

  return null;
}

export function getNextScheduledAlarm(
  alarms: Alarm[],
  now: Date,
  activeSnooze: ActiveSnooze | null
): { alarmId: string; label: string; triggerDate: Date; isSnooze: boolean } | null {
  let best: { alarmId: string; label: string; triggerDate: Date; isSnooze: boolean } | null = null;

  if (activeSnooze && activeSnooze.triggerAt > now.getTime()) {
    best = {
      alarmId: activeSnooze.alarmId,
      label: activeSnooze.alarmLabel,
      triggerDate: new Date(activeSnooze.triggerAt),
      isSnooze: true,
    };
  }

  for (const alarm of alarms) {
    if (!alarm.enabled) continue;
    const next = getNextAlarmOccurrence(alarm, now);
    if (!next) continue;
    if (!best || next.getTime() < best.triggerDate.getTime()) {
      best = {
        alarmId: alarm.id,
        label: alarm.label || 'Alarm',
        triggerDate: next,
        isSnooze: false,
      };
    }
  }

  return best;
}

export function formatCountdown(targetDate: Date, now: Date, prefix = 'Alarm in'): string {
  const diffMs = Math.max(0, targetDate.getTime() - now.getTime());
  const totalMinutes = Math.ceil(diffMs / 60000);
  if (diffMs < 60000) {
    const secs = Math.max(1, Math.ceil(diffMs / 1000));
    return `${prefix} ${secs}s`;
  }
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;

  if (days > 0) {
    return `${prefix} ${days}d ${hours}h`;
  }
  if (hours > 0 && minutes > 0) {
    return `${prefix} ${hours}h ${minutes}m`;
  }
  if (hours > 0) {
    return `${prefix} ${hours}h`;
  }
  return `${prefix} ${minutes}m`;
}

export interface SleepCycleOption {
  cycles: number;
  durationLabel: string;
  hour: number;
  minute: number;
  quality: 'Optimal' | 'Recommended' | 'Minimum' | 'Extended';
  note: string;
}

/**
 * 90-minute REM sleep cycles + 15-minute average sleep onset latency.
 */
export function calculateWakeTimesFromNow(now: Date): SleepCycleOption[] {
  const onsetMinutes = 15;
  const specs: Array<{ cycles: number; quality: SleepCycleOption['quality']; note: string }> = [
    { cycles: 6, quality: 'Extended', note: 'Deep recovery & athletic rest' },
    { cycles: 5, quality: 'Optimal', note: 'Peak cognitive clarity' },
    { cycles: 4, quality: 'Recommended', note: 'Solid short-night baseline' },
    { cycles: 3, quality: 'Minimum', note: 'Light cycle emergency wake' },
  ];

  return specs.map((spec) => {
    const sleepMins = spec.cycles * 90;
    const wake = new Date(now.getTime() + (onsetMinutes + sleepMins) * 60000);
    const hrs = Math.floor(sleepMins / 60);
    const mins = sleepMins % 60;
    return {
      cycles: spec.cycles,
      durationLabel: mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`,
      hour: wake.getHours(),
      minute: wake.getMinutes(),
      quality: spec.quality,
      note: spec.note,
    };
  });
}

export function calculateBedtimesForWake(wakeHour: number, wakeMinute: number): SleepCycleOption[] {
  const onsetMinutes = 15;
  const target = new Date();
  target.setHours(wakeHour, wakeMinute, 0, 0);

  const specs: Array<{ cycles: number; quality: SleepCycleOption['quality']; note: string }> = [
    { cycles: 6, quality: 'Extended', note: 'Full 9-hour restorative sleep' },
    { cycles: 5, quality: 'Optimal', note: 'Most adults wake refreshed' },
    { cycles: 4, quality: 'Recommended', note: 'Complete 4 REM cycles' },
    { cycles: 3, quality: 'Minimum', note: 'Minimum clean cycle exit' },
  ];

  return specs.map((spec) => {
    const sleepMins = spec.cycles * 90;
    const bed = new Date(target.getTime() - (onsetMinutes + sleepMins) * 60000);
    const hrs = Math.floor(sleepMins / 60);
    const mins = sleepMins % 60;
    return {
      cycles: spec.cycles,
      durationLabel: mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`,
      hour: bed.getHours(),
      minute: bed.getMinutes(),
      quality: spec.quality,
      note: spec.note,
    };
  });
}

export const WORLD_CITY_CATALOG: WorldCity[] = [
  { id: 'nyc', city: 'New York', country: 'United States', timeZone: 'America/New_York' },
  { id: 'sf', city: 'San Francisco', country: 'United States', timeZone: 'America/Los_Angeles' },
  { id: 'chi', city: 'Chicago', country: 'United States', timeZone: 'America/Chicago' },
  { id: 'tor', city: 'Toronto', country: 'Canada', timeZone: 'America/Toronto' },
  { id: 'mex', city: 'Mexico City', country: 'Mexico', timeZone: 'America/Mexico_City' },
  { id: 'sao', city: 'São Paulo', country: 'Brazil', timeZone: 'America/Sao_Paulo' },
  { id: 'lon', city: 'London', country: 'United Kingdom', timeZone: 'Europe/London' },
  { id: 'par', city: 'Paris', country: 'France', timeZone: 'Europe/Paris' },
  { id: 'ber', city: 'Berlin', country: 'Germany', timeZone: 'Europe/Berlin' },
  { id: 'zur', city: 'Zurich', country: 'Switzerland', timeZone: 'Europe/Zurich' },
  { id: 'ist', city: 'Istanbul', country: 'Turkey', timeZone: 'Europe/Istanbul' },
  { id: 'cai', city: 'Cairo', country: 'Egypt', timeZone: 'Africa/Cairo' },
  { id: 'dxb', city: 'Dubai', country: 'UAE', timeZone: 'Asia/Dubai' },
  { id: 'mum', city: 'Mumbai', country: 'India', timeZone: 'Asia/Kolkata' },
  { id: 'blr', city: 'Bengaluru', country: 'India', timeZone: 'Asia/Kolkata' },
  { id: 'bkk', city: 'Bangkok', country: 'Thailand', timeZone: 'Asia/Bangkok' },
  { id: 'sin', city: 'Singapore', country: 'Singapore', timeZone: 'Asia/Singapore' },
  { id: 'hkg', city: 'Hong Kong', country: 'China', timeZone: 'Asia/Hong_Kong' },
  { id: 'sel', city: 'Seoul', country: 'South Korea', timeZone: 'Asia/Seoul' },
  { id: 'tyo', city: 'Tokyo', country: 'Japan', timeZone: 'Asia/Tokyo' },
  { id: 'syd', city: 'Sydney', country: 'Australia', timeZone: 'Australia/Sydney' },
  { id: 'akl', city: 'Auckland', country: 'New Zealand', timeZone: 'Pacific/Auckland' },
  { id: 'hon', city: 'Honolulu', country: 'United States', timeZone: 'Pacific/Honolulu' },
  { id: 'rey', city: 'Reykjavik', country: 'Iceland', timeZone: 'Atlantic/Reykjavik' },
];

export const DEFAULT_WORLD_CITIES: WorldCity[] = [
  WORLD_CITY_CATALOG[0], // New York
  WORLD_CITY_CATALOG[6], // London
  WORLD_CITY_CATALOG[19], // Tokyo
  WORLD_CITY_CATALOG[16], // Singapore
];

export function getCityClockInfo(timeZone: string, now: Date, is24Hour: boolean): {
  time: string;
  period: string;
  relativeDayOffset: string;
  isDaytime: boolean;
} {
  try {
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: !is24Hour,
    });
    const parts = formatter.formatToParts(now);
    const hourStr = parts.find((p) => p.type === 'hour')?.value ?? '12';
    const minStr = parts.find((p) => p.type === 'minute')?.value ?? '00';
    const period = is24Hour ? '' : (parts.find((p) => p.type === 'dayPeriod')?.value ?? '').toUpperCase();

    const hour24Parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hour: 'numeric',
      hour12: false,
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
    }).formatToParts(now);

    const cityHour24 = parseInt(hour24Parts.find((p) => p.type === 'hour')?.value ?? '12', 10) % 24;
    const cityYear = parseInt(hour24Parts.find((p) => p.type === 'year')?.value ?? '2026', 10);
    const cityMonth = parseInt(hour24Parts.find((p) => p.type === 'month')?.value ?? '1', 10);
    const cityDay = parseInt(hour24Parts.find((p) => p.type === 'day')?.value ?? '1', 10);

    const localDateKey = now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
    const cityDateKey = cityYear * 10000 + cityMonth * 100 + cityDay;

    let dayLabel = 'Today';
    if (cityDateKey > localDateKey) dayLabel = 'Tomorrow';
    else if (cityDateKey < localDateKey) dayLabel = 'Yesterday';

    // Compute hour difference cleanly
    const cityUtcMinutes = Date.UTC(cityYear, cityMonth - 1, cityDay, cityHour24, now.getMinutes()) / 60000;
    const localUtcMinutes = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours(), now.getMinutes()) / 60000;
    const diffHours = Math.round(((cityUtcMinutes - localUtcMinutes) / 60) * 2) / 2;

    const sign = diffHours >= 0 ? '+' : '';
    const offsetStr = diffHours === 0 ? 'Same time' : `${sign}${diffHours} hrs`;

    return {
      time: `${hourStr}:${minStr}`,
      period,
      relativeDayOffset: `${dayLabel}, ${offsetStr}`,
      isDaytime: cityHour24 >= 6 && cityHour24 < 19,
    };
  } catch {
    return {
      time: '--:--',
      period: '',
      relativeDayOffset: 'Local',
      isDaytime: true,
    };
  }
}
