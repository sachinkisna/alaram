import React from 'react';
import {
  Calculator,
  Eye,
  Footprints,
  Grid3x3,
  Keyboard,
  ListOrdered,
  Palette,
  ScanBarcode,
  Shuffle,
  Smartphone,
  Volume2,
  Waypoints,
  Wind,
} from 'lucide-react-native';
import type { MissionCategory, MissionType } from '../types/alarm';

export interface MissionMeta {
  id: MissionType;
  title: string;
  shortLabel: string;
  category: Exclude<MissionCategory, 'All'> | 'Default';
  difficulty: 'Easy' | 'Medium' | 'Hard';
  description: string;
  notificationBody: string;
}

export const MISSION_CATALOG: MissionMeta[] = [
  {
    id: 'none',
    title: 'None (Normal Dismiss)',
    shortLabel: 'Normal dismiss',
    category: 'Default',
    difficulty: 'Easy',
    description: 'Slide to silence the alarm directly',
    notificationBody: 'Tap to open alarm controls.',
  },
  {
    id: 'math',
    title: 'Math Challenge',
    shortLabel: 'Math · 3 problems',
    category: 'Cognitive',
    difficulty: 'Medium',
    description: 'Solve 3 arithmetic problems before sound stops',
    notificationBody: 'Wake-Up Mission: Solve 3 math problems to dismiss.',
  },
  {
    id: 'shake',
    title: 'Shake Phone',
    shortLabel: 'Shake · 30×',
    category: 'Physical',
    difficulty: 'Medium',
    description: 'Shake device 30 times to confirm you are awake',
    notificationBody: 'Wake-Up Mission: Shake your phone 30 times to dismiss.',
  },
  {
    id: 'memory_tiles',
    title: 'Memory Tiles',
    shortLabel: 'Memory · 3 rounds',
    category: 'Cognitive',
    difficulty: 'Medium',
    description: 'Memorize and tap illuminated tiles on a 4×4 grid',
    notificationBody: 'Wake-Up Mission: Repeat 3 memory tile patterns to dismiss.',
  },
  {
    id: 'simon_says',
    title: 'Color Sequence',
    shortLabel: 'Sequence · 3 rounds',
    category: 'Cognitive',
    difficulty: 'Medium',
    description: 'Watch and echo the glowing 4-color sequence',
    notificationBody: 'Wake-Up Mission: Repeat the color sequence to dismiss.',
  },
  {
    id: 'number_order',
    title: 'Ascending Numbers',
    shortLabel: 'Order · 1 to 16',
    category: 'Focus',
    difficulty: 'Medium',
    description: 'Tap shuffled tiles in strict order from 1 to 16',
    notificationBody: 'Wake-Up Mission: Tap numbers 1 to 16 in order to dismiss.',
  },
  {
    id: 'stroop_color',
    title: 'Color Match (Stroop)',
    shortLabel: 'Stroop · 5 rounds',
    category: 'Cognitive',
    difficulty: 'Hard',
    description: 'Tap the ink color of the word, not what it spells',
    notificationBody: 'Wake-Up Mission: Pass 5 Stroop color checks to dismiss.',
  },
  {
    id: 'typing',
    title: 'Affirmation Typing',
    shortLabel: 'Typing · 2 phrases',
    category: 'Focus',
    difficulty: 'Medium',
    description: 'Type 2 short morning sentences with exact spelling',
    notificationBody: 'Wake-Up Mission: Type 2 focus affirmations to dismiss.',
  },
  {
    id: 'word_scramble',
    title: 'Word Scramble',
    shortLabel: 'Scramble · 3 words',
    category: 'Cognitive',
    difficulty: 'Easy',
    description: 'Unscramble 3 morning words by tapping letter tiles',
    notificationBody: 'Wake-Up Mission: Unscramble 3 words to dismiss.',
  },
  {
    id: 'pattern_lock',
    title: 'Dot Pattern Recall',
    shortLabel: 'Pattern · 3 rounds',
    category: 'Cognitive',
    difficulty: 'Hard',
    description: 'Memorize and re-tap a path across a 3×3 dot matrix',
    notificationBody: 'Wake-Up Mission: Recreate 3 dot patterns to dismiss.',
  },
  {
    id: 'barcode_scan',
    title: 'Code / Barcode Check',
    shortLabel: 'Barcode · 6-digit',
    category: 'Focus',
    difficulty: 'Hard',
    description: 'Match a 6-digit target code using the scanner keypad',
    notificationBody: 'Wake-Up Mission: Verify the barcode target code to dismiss.',
  },
  {
    id: 'steps',
    title: 'Walk & Step Counter',
    shortLabel: 'Steps · 20 steps',
    category: 'Physical',
    difficulty: 'Hard',
    description: 'Take 20 brisk steps using the motion sensor to silence',
    notificationBody: 'Wake-Up Mission: Walk 20 steps to dismiss.',
  },
  {
    id: 'breathing',
    title: 'Guided Breath Reset',
    shortLabel: 'Breath · 3 cycles',
    category: 'Focus',
    difficulty: 'Easy',
    description: 'Complete 3 calm 4-2-4 inhale-hold-exhale breath cycles',
    notificationBody: 'Wake-Up Mission: Complete 3 guided breaths to dismiss.',
  },
];

export const MISSION_CATEGORIES: MissionCategory[] = [
  'All',
  'Cognitive',
  'Physical',
  'Focus',
];

export function getMissionMeta(id: MissionType): MissionMeta {
  return MISSION_CATALOG.find((m) => m.id === id) ?? MISSION_CATALOG[0];
}

export function MissionIcon({
  mission,
  size = 16,
  color,
}: {
  mission: MissionType;
  size?: number;
  color: string;
}) {
  switch (mission) {
    case 'math':
      return <Calculator size={size} color={color} />;
    case 'shake':
      return <Smartphone size={size} color={color} />;
    case 'memory_tiles':
      return <Grid3x3 size={size} color={color} />;
    case 'simon_says':
      return <Palette size={size} color={color} />;
    case 'number_order':
      return <ListOrdered size={size} color={color} />;
    case 'stroop_color':
      return <Eye size={size} color={color} />;
    case 'typing':
      return <Keyboard size={size} color={color} />;
    case 'word_scramble':
      return <Shuffle size={size} color={color} />;
    case 'pattern_lock':
      return <Waypoints size={size} color={color} />;
    case 'barcode_scan':
      return <ScanBarcode size={size} color={color} />;
    case 'steps':
      return <Footprints size={size} color={color} />;
    case 'breathing':
      return <Wind size={size} color={color} />;
    default:
      return <Volume2 size={size} color={color} />;
  }
}
