import type { ThemeId } from '../types/alarm';

export interface ThemePalette {
  id: ThemeId;
  name: string;
  description: string;
  isDark: boolean;
  bg: string;
  navBg: string;
  surface: string;
  surfaceElevated: string;
  surfaceDisabled: string;
  border: string;
  borderStrong: string;
  divider: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  accentText: string; // High-contrast text placed on accent background
  accentSoft: string;
  accentBorder: string;
  danger: string;
  dangerSoft: string;
  dangerBorder: string;
  success: string;
  successSoft: string;
  overlay: string;
  switchOff: string;
  white: string;
  black: string;
  ringingBg: string;
}

export const THEMES: Record<ThemeId, ThemePalette> = {
  obsidian: {
    id: 'obsidian',
    name: 'Midnight',
    description: 'Deep obsidian with warm amber',
    isDark: true,
    bg: '#0A0B0E',
    navBg: '#0E1015',
    surface: '#13151B',
    surfaceElevated: '#1A1D26',
    surfaceDisabled: '#101217',
    border: 'rgba(255, 255, 255, 0.08)',
    borderStrong: 'rgba(255, 255, 255, 0.14)',
    divider: 'rgba(255, 255, 255, 0.06)',
    textPrimary: '#F4F5F7',
    textSecondary: '#9CA3AF',
    textMuted: '#636B7B',
    accent: '#F59E0B',
    accentText: '#0A0B0E',
    accentSoft: 'rgba(245, 158, 11, 0.14)',
    accentBorder: 'rgba(245, 158, 11, 0.35)',
    danger: '#EF4444',
    dangerSoft: 'rgba(239, 68, 68, 0.15)',
    dangerBorder: 'rgba(239, 68, 68, 0.35)',
    success: '#10B981',
    successSoft: 'rgba(16, 185, 129, 0.14)',
    overlay: 'rgba(0, 0, 0, 0.72)',
    switchOff: '#272B36',
    white: '#FFFFFF',
    black: '#000000',
    ringingBg: '#07080B',
  },
  light: {
    id: 'light',
    name: 'Pure White',
    description: 'Crisp daylight white & cobalt',
    isDark: false,
    bg: '#F4F6FA',
    navBg: '#FFFFFF',
    surface: '#FFFFFF',
    surfaceElevated: '#EEF2F7',
    surfaceDisabled: '#F8FAFC',
    border: 'rgba(15, 23, 42, 0.09)',
    borderStrong: 'rgba(15, 23, 42, 0.16)',
    divider: 'rgba(15, 23, 42, 0.07)',
    textPrimary: '#0F172A',
    textSecondary: '#475569',
    textMuted: '#64748B',
    accent: '#2563EB',
    accentText: '#FFFFFF',
    accentSoft: 'rgba(37, 99, 235, 0.1)',
    accentBorder: 'rgba(37, 99, 235, 0.3)',
    danger: '#DC2626',
    dangerSoft: 'rgba(220, 38, 38, 0.1)',
    dangerBorder: 'rgba(220, 38, 38, 0.28)',
    success: '#059669',
    successSoft: 'rgba(5, 150, 105, 0.1)',
    overlay: 'rgba(15, 23, 42, 0.45)',
    switchOff: '#CBD5E1',
    white: '#FFFFFF',
    black: '#000000',
    ringingBg: '#EEF2F7',
  },
  sand: {
    id: 'sand',
    name: 'Warm Paper',
    description: 'Soft ivory light & burnt amber',
    isDark: false,
    bg: '#F6F2EA',
    navBg: '#FCF9F3',
    surface: '#FFFDF8',
    surfaceElevated: '#EFE9DC',
    surfaceDisabled: '#F7F3EB',
    border: 'rgba(58, 42, 26, 0.1)',
    borderStrong: 'rgba(58, 42, 26, 0.18)',
    divider: 'rgba(58, 42, 26, 0.08)',
    textPrimary: '#241B12',
    textSecondary: '#5E4B38',
    textMuted: '#7A6753',
    accent: '#C2410C',
    accentText: '#FFFFFF',
    accentSoft: 'rgba(194, 65, 12, 0.11)',
    accentBorder: 'rgba(194, 65, 12, 0.3)',
    danger: '#B91C1C',
    dangerSoft: 'rgba(185, 28, 28, 0.1)',
    dangerBorder: 'rgba(185, 28, 28, 0.28)',
    success: '#15803D',
    successSoft: 'rgba(21, 128, 61, 0.1)',
    overlay: 'rgba(36, 27, 18, 0.48)',
    switchOff: '#D6CCB8',
    white: '#FFFFFF',
    black: '#000000',
    ringingBg: '#F0E9DC',
  },
  ocean: {
    id: 'ocean',
    name: 'Deep Ocean',
    description: 'Abyssal navy with sky cyan',
    isDark: true,
    bg: '#07111E',
    navBg: '#0A1626',
    surface: '#0E1C2F',
    surfaceElevated: '#152740',
    surfaceDisabled: '#0B1626',
    border: 'rgba(148, 197, 255, 0.1)',
    borderStrong: 'rgba(148, 197, 255, 0.18)',
    divider: 'rgba(148, 197, 255, 0.08)',
    textPrimary: '#EDF4FC',
    textSecondary: '#94ADC9',
    textMuted: '#637C99',
    accent: '#38BDF8',
    accentText: '#07111E',
    accentSoft: 'rgba(56, 189, 248, 0.14)',
    accentBorder: 'rgba(56, 189, 248, 0.35)',
    danger: '#F87171',
    dangerSoft: 'rgba(248, 113, 113, 0.15)',
    dangerBorder: 'rgba(248, 113, 113, 0.35)',
    success: '#34D399',
    successSoft: 'rgba(52, 211, 153, 0.14)',
    overlay: 'rgba(3, 8, 16, 0.76)',
    switchOff: '#1F334D',
    white: '#FFFFFF',
    black: '#000000',
    ringingBg: '#050C16',
  },
  forest: {
    id: 'forest',
    name: 'Nordic Pine',
    description: 'Deep slate green & emerald',
    isDark: true,
    bg: '#08120F',
    navBg: '#0C1814',
    surface: '#101F1A',
    surfaceElevated: '#172C25',
    surfaceDisabled: '#0D1915',
    border: 'rgba(167, 243, 208, 0.09)',
    borderStrong: 'rgba(167, 243, 208, 0.17)',
    divider: 'rgba(167, 243, 208, 0.07)',
    textPrimary: '#ECFDF5',
    textSecondary: '#93B5A6',
    textMuted: '#5D7D70',
    accent: '#10B981',
    accentText: '#052E16',
    accentSoft: 'rgba(16, 185, 129, 0.15)',
    accentBorder: 'rgba(16, 185, 129, 0.35)',
    danger: '#F87171',
    dangerSoft: 'rgba(248, 113, 113, 0.15)',
    dangerBorder: 'rgba(248, 113, 113, 0.35)',
    success: '#34D399',
    successSoft: 'rgba(52, 211, 153, 0.15)',
    overlay: 'rgba(4, 10, 8, 0.76)',
    switchOff: '#223B32',
    white: '#FFFFFF',
    black: '#000000',
    ringingBg: '#060D0B',
  },
  sunset: {
    id: 'sunset',
    name: 'Ember Dusk',
    description: 'Warm charcoal plum & coral',
    isDark: true,
    bg: '#120C10',
    navBg: '#171015',
    surface: '#1E151B',
    surfaceElevated: '#291D25',
    surfaceDisabled: '#181016',
    border: 'rgba(255, 210, 224, 0.09)',
    borderStrong: 'rgba(255, 210, 224, 0.16)',
    divider: 'rgba(255, 210, 224, 0.07)',
    textPrimary: '#FAF2F5',
    textSecondary: '#BEA1AD',
    textMuted: '#866977',
    accent: '#FB7185',
    accentText: '#1F0A10',
    accentSoft: 'rgba(251, 113, 133, 0.15)',
    accentBorder: 'rgba(251, 113, 133, 0.35)',
    danger: '#EF4444',
    dangerSoft: 'rgba(239, 68, 68, 0.15)',
    dangerBorder: 'rgba(239, 68, 68, 0.35)',
    success: '#34D399',
    successSoft: 'rgba(52, 211, 153, 0.14)',
    overlay: 'rgba(10, 6, 9, 0.76)',
    switchOff: '#3A2934',
    white: '#FFFFFF',
    black: '#000000',
    ringingBg: '#0C080B',
  },
};

export const THEME_LIST: ThemePalette[] = [
  THEMES.obsidian,
  THEMES.light,
  THEMES.sand,
  THEMES.ocean,
  THEMES.forest,
  THEMES.sunset,
];

// Default alias retained for any static fallback reference
export const COLORS = THEMES.obsidian;

export const FONTS = {
  mono: 'monospace',
} as const;
