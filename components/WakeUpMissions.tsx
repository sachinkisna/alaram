import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { Accelerometer } from 'expo-sensors';
import {
  Check,
  Delete,
  Eye,
  Footprints,
  Grid3x3,
  Keyboard,
  ListOrdered,
  Palette,
  RotateCcw,
  ScanBarcode,
  Shuffle,
  Waypoints,
  Wind,
} from 'lucide-react-native';
import { FONTS, type ThemePalette } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';

interface MissionProps {
  onComplete: () => void;
}

function useSharedStyles() {
  const { theme } = useTheme();
  const shared = useMemo(() => createSharedStyles(theme), [theme]);
  return { theme, shared };
}

function StepProgressBar({ total, current }: { total: number; current: number }) {
  const { shared } = useSharedStyles();
  return (
    <View style={shared.stepBarRow}>
      {Array.from({ length: total }).map((_, idx) => (
        <View
          key={`p_${idx}`}
          style={[
            shared.stepBarSegment,
            idx < current && shared.stepBarDone,
            idx === current && shared.stepBarCurrent,
          ]}
        />
      ))}
    </View>
  );
}

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/* ============================================================================
 * 1. MEMORY TILES (4x4 grid, 3 rounds)
 * ============================================================================ */
export function MemoryTilesMission({ onComplete }: MissionProps) {
  const { theme, shared } = useSharedStyles();
  const TOTAL_ROUNDS = 3;
  const GRID_SIZE = 16;

  const [round, setRound] = useState(0);
  const [phase, setPhase] = useState<'showing' | 'input' | 'error'>('showing');
  const [targetTiles, setTargetTiles] = useState<number[]>([]);
  const [selectedTiles, setSelectedTiles] = useState<number[]>([]);

  const startRound = useCallback((roundIdx: number) => {
    const count = 3 + roundIdx; // 3, 4, 5 tiles
    const picks = shuffleArray(Array.from({ length: GRID_SIZE }, (_, i) => i)).slice(0, count);
    setTargetTiles(picks);
    setSelectedTiles([]);
    setPhase('showing');
  }, []);

  useEffect(() => {
    startRound(0);
  }, [startRound]);

  useEffect(() => {
    if (phase !== 'showing' || targetTiles.length === 0) return;
    const timer = setTimeout(() => {
      setPhase('input');
    }, 1500 + round * 250);
    return () => clearTimeout(timer);
  }, [phase, targetTiles, round]);

  const handleTilePress = (index: number) => {
    if (phase !== 'input' || selectedTiles.includes(index)) return;

    if (!targetTiles.includes(index)) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      setPhase('error');
      setTimeout(() => {
        startRound(round);
      }, 900);
      return;
    }

    Haptics.selectionAsync().catch(() => {});
    const next = [...selectedTiles, index];
    setSelectedTiles(next);

    if (next.length === targetTiles.length) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      if (round + 1 >= TOTAL_ROUNDS) {
        setTimeout(onComplete, 260);
      } else {
        const nextRound = round + 1;
        setRound(nextRound);
        setTimeout(() => startRound(nextRound), 550);
      }
    }
  };

  return (
    <View style={shared.card}>
      <View style={shared.header}>
        <Grid3x3 size={16} color={theme.accent} />
        <Text style={shared.headerText}>
          Memory Tiles · Round {round + 1} of {TOTAL_ROUNDS}
        </Text>
      </View>
      <StepProgressBar total={TOTAL_ROUNDS} current={round} />

      <Text style={shared.instruction}>
        {phase === 'showing'
          ? `Memorize the ${targetTiles.length} highlighted tiles`
          : phase === 'error'
            ? 'Wrong tile — resetting round'
            : `Tap all ${targetTiles.length} tiles (${selectedTiles.length}/${targetTiles.length})`}
      </Text>

      <View style={shared.grid4}>
        {Array.from({ length: GRID_SIZE }).map((_, idx) => {
          const isLit = phase === 'showing' && targetTiles.includes(idx);
          const isSelected = selectedTiles.includes(idx);
          const isMissed = phase === 'error' && targetTiles.includes(idx);
          return (
            <TouchableOpacity
              key={`mt_${idx}`}
              style={[
                shared.tile4,
                isLit && shared.tileLit,
                isSelected && shared.tileSuccess,
                isMissed && shared.tileDanger,
              ]}
              onPress={() => handleTilePress(idx)}
              activeOpacity={0.75}
              accessibilityLabel={`Tile ${idx + 1}`}
            >
              {isSelected ? <Check size={18} color={theme.white} /> : null}
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

/* ============================================================================
 * 2. SIMON SAYS / COLOR SEQUENCE (4 pads, 3 rounds)
 * ============================================================================ */
const SIMON_PADS = [
  { id: 0, label: 'Amber', color: '#F59E0B', dim: 'rgba(245, 158, 11, 0.2)' },
  { id: 1, label: 'Teal', color: '#14B8A6', dim: 'rgba(20, 184, 166, 0.2)' },
  { id: 2, label: 'Coral', color: '#F43F5E', dim: 'rgba(244, 63, 94, 0.2)' },
  { id: 3, label: 'Sky', color: '#38BDF8', dim: 'rgba(56, 189, 248, 0.2)' },
];

export function SimonSaysMission({ onComplete }: MissionProps) {
  const { theme, shared } = useSharedStyles();
  const TOTAL_ROUNDS = 3;
  const [round, setRound] = useState(0);
  const [sequence, setSequence] = useState<number[]>([]);
  const [inputSeq, setInputSeq] = useState<number[]>([]);
  const [activePad, setActivePad] = useState<number | null>(null);
  const [phase, setPhase] = useState<'showing' | 'input' | 'error'>('showing');

  const buildSequence = useCallback((roundIdx: number) => {
    const length = 3 + roundIdx; // 3, 4, 5 steps
    return Array.from({ length }, () => Math.floor(Math.random() * 4));
  }, []);

  const playSequence = useCallback((seq: number[]) => {
    setPhase('showing');
    setInputSeq([]);
    setActivePad(null);

    let step = 0;
    const timers: ReturnType<typeof setTimeout>[] = [];

    const runStep = () => {
      if (step >= seq.length) {
        setActivePad(null);
        setPhase('input');
        return;
      }
      const padId = seq[step];
      setActivePad(padId);
      timers.push(
        setTimeout(() => {
          setActivePad(null);
          step += 1;
          timers.push(setTimeout(runStep, 220));
        }, 480)
      );
    };

    timers.push(setTimeout(runStep, 450));
    return () => timers.forEach(clearTimeout);
  }, []);

  useEffect(() => {
    const initial = buildSequence(0);
    setSequence(initial);
    return playSequence(initial);
  }, [buildSequence, playSequence]);

  const handlePadPress = (padId: number) => {
    if (phase !== 'input') return;

    setActivePad(padId);
    setTimeout(() => setActivePad(null), 180);

    const expected = sequence[inputSeq.length];
    if (padId !== expected) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      setPhase('error');
      setTimeout(() => {
        playSequence(sequence);
      }, 850);
      return;
    }

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const nextInput = [...inputSeq, padId];
    setInputSeq(nextInput);

    if (nextInput.length === sequence.length) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      if (round + 1 >= TOTAL_ROUNDS) {
        setTimeout(onComplete, 260);
      } else {
        const nextRound = round + 1;
        setRound(nextRound);
        const nextSeq = buildSequence(nextRound);
        setSequence(nextSeq);
        setTimeout(() => playSequence(nextSeq), 550);
      }
    }
  };

  return (
    <View style={shared.card}>
      <View style={shared.header}>
        <Palette size={16} color={theme.accent} />
        <Text style={shared.headerText}>
          Color Sequence · Round {round + 1} of {TOTAL_ROUNDS}
        </Text>
      </View>
      <StepProgressBar total={TOTAL_ROUNDS} current={round} />

      <Text style={shared.instruction}>
        {phase === 'showing'
          ? 'Watch the glowing pad sequence carefully'
          : phase === 'error'
            ? 'Mismatch — replaying sequence'
            : `Repeat the sequence (${inputSeq.length}/${sequence.length})`}
      </Text>

      <View style={shared.simonGrid}>
        {SIMON_PADS.map((pad) => {
          const lit = activePad === pad.id;
          return (
            <TouchableOpacity
              key={`simon_${pad.id}`}
              style={[
                shared.simonPad,
                {
                  backgroundColor: lit ? pad.color : pad.dim,
                  borderColor: pad.color,
                },
              ]}
              onPress={() => handlePadPress(pad.id)}
              activeOpacity={0.8}
              accessibilityLabel={`${pad.label} pad`}
            >
              <Text
                style={[
                  shared.simonPadLabel,
                  { color: lit ? '#0A0B0E' : pad.color },
                ]}
              >
                {pad.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {phase === 'input' ? (
        <TouchableOpacity
          style={shared.ghostBtn}
          onPress={() => playSequence(sequence)}
        >
          <RotateCcw size={14} color={theme.textSecondary} />
          <Text style={shared.ghostBtnText}>Replay Sequence</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

/* ============================================================================
 * 3. ASCENDING NUMBERS 1-16
 * ============================================================================ */
export function NumberOrderMission({ onComplete }: MissionProps) {
  const { theme, shared } = useSharedStyles();
  const TOTAL = 16;
  const [numbers] = useState<number[]>(() =>
    shuffleArray(Array.from({ length: TOTAL }, (_, i) => i + 1))
  );
  const [nextNum, setNextNum] = useState(1);
  const [wrongNum, setWrongNum] = useState<number | null>(null);

  const handlePress = (num: number) => {
    if (num < nextNum) return;

    if (num !== nextNum) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      setWrongNum(num);
      setTimeout(() => setWrongNum(null), 450);
      return;
    }

    Haptics.selectionAsync().catch(() => {});
    if (num === TOTAL) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setNextNum(TOTAL + 1);
      setTimeout(onComplete, 200);
    } else {
      setNextNum(num + 1);
    }
  };

  const progress = Math.round(((nextNum - 1) / TOTAL) * 100);

  return (
    <View style={shared.card}>
      <View style={shared.header}>
        <ListOrdered size={16} color={theme.accent} />
        <Text style={shared.headerText}>
          Ascending Numbers · Next: {Math.min(nextNum, TOTAL)}
        </Text>
      </View>

      <View style={shared.progressTrack}>
        <View style={[shared.progressFill, { width: `${progress}%` }]} />
      </View>

      <Text style={shared.instruction}>Tap tiles in order from 1 to 16</Text>

      <View style={shared.grid4}>
        {numbers.map((num) => {
          const done = num < nextNum;
          const isWrong = wrongNum === num;
          return (
            <TouchableOpacity
              key={`no_${num}`}
              style={[
                shared.tile4,
                done && shared.tileDoneMuted,
                isWrong && shared.tileDanger,
              ]}
              onPress={() => handlePress(num)}
              disabled={done}
            >
              <Text
                style={[
                  shared.numTileText,
                  done && shared.numTileTextDone,
                  isWrong && { color: theme.white },
                ]}
              >
                {num}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

/* ============================================================================
 * 4. STROOP COLOR MATCH (5 rounds)
 * ============================================================================ */
const STROOP_COLORS = [
  { name: 'AMBER', hex: '#F59E0B' },
  { name: 'RED', hex: '#EF4444' },
  { name: 'BLUE', hex: '#38BDF8' },
  { name: 'GREEN', hex: '#10B981' },
];

interface StroopRound {
  word: string;
  inkName: string;
  inkHex: string;
}

function makeStroopRound(): StroopRound {
  const ink = STROOP_COLORS[Math.floor(Math.random() * STROOP_COLORS.length)];
  const otherWords = STROOP_COLORS.filter((c) => c.name !== ink.name);
  const word = otherWords[Math.floor(Math.random() * otherWords.length)];
  return { word: word.name, inkName: ink.name, inkHex: ink.hex };
}

export function StroopColorMission({ onComplete }: MissionProps) {
  const { theme, shared } = useSharedStyles();
  const TOTAL_ROUNDS = 5;
  const [round, setRound] = useState(0);
  const [challenge, setChallenge] = useState<StroopRound>(() => makeStroopRound());
  const [errorMsg, setErrorMsg] = useState(false);

  const handleAnswer = (colorName: string) => {
    if (colorName !== challenge.inkName) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      setErrorMsg(true);
      setChallenge(makeStroopRound());
      setTimeout(() => setErrorMsg(false), 700);
      return;
    }

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setErrorMsg(false);
    if (round + 1 >= TOTAL_ROUNDS) {
      setTimeout(onComplete, 200);
    } else {
      setRound((r) => r + 1);
      setChallenge(makeStroopRound());
    }
  };

  return (
    <View style={shared.card}>
      <View style={shared.header}>
        <Eye size={16} color={theme.accent} />
        <Text style={shared.headerText}>
          Color Match · {round + 1} of {TOTAL_ROUNDS}
        </Text>
      </View>
      <StepProgressBar total={TOTAL_ROUNDS} current={round} />

      <Text style={shared.instruction}>
        {errorMsg
          ? 'Tap the INK COLOR, not the text word!'
          : 'Select the color of the text below'}
      </Text>

      <View style={[shared.displayBox, errorMsg && shared.displayBoxError]}>
        <Text style={[shared.stroopWord, { color: challenge.inkHex }]}>
          {challenge.word}
        </Text>
      </View>

      <View style={shared.simonGrid}>
        {STROOP_COLORS.map((c) => (
          <TouchableOpacity
            key={c.name}
            style={shared.stroopBtn}
            onPress={() => handleAnswer(c.name)}
          >
            <View style={[shared.colorSwatch, { backgroundColor: c.hex }]} />
            <Text style={shared.stroopBtnText}>{c.name}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

/* ============================================================================
 * 5. AFFIRMATION TYPING (2 phrases)
 * ============================================================================ */
const AFFIRMATIONS = [
  'I am awake and ready for today',
  'Sharp focus starts this morning',
  'Consistency beats motivation daily',
  'Feet on the floor and move forward',
];

export function TypingMission({ onComplete }: MissionProps) {
  const { theme, shared } = useSharedStyles();
  const [phrases] = useState<string[]>(() => shuffleArray(AFFIRMATIONS).slice(0, 2));
  const [index, setIndex] = useState(0);
  const [value, setValue] = useState('');
  const [error, setError] = useState(false);

  const target = phrases[index] ?? AFFIRMATIONS[0];

  const handleCheck = () => {
    if (value.trim().toLowerCase() === target.toLowerCase()) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setValue('');
      setError(false);
      if (index + 1 >= phrases.length) {
        onComplete();
      } else {
        setIndex((i) => i + 1);
      }
    } else {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      setError(true);
    }
  };

  return (
    <View style={shared.card}>
      <View style={shared.header}>
        <Keyboard size={16} color={theme.accent} />
        <Text style={shared.headerText}>
          Affirmation Typing · {index + 1} of {phrases.length}
        </Text>
      </View>
      <StepProgressBar total={phrases.length} current={index} />

      <Text style={shared.instruction}>Type the sentence below exactly</Text>

      <View style={shared.quoteBox}>
        <Text style={shared.quoteText}>{target}</Text>
      </View>

      <TextInput
        value={value}
        onChangeText={(t) => {
          setError(false);
          setValue(t);
        }}
        placeholder="Type phrase here..."
        placeholderTextColor={theme.textMuted}
        style={[shared.textInput, error && shared.inputError]}
        onSubmitEditing={handleCheck}
        returnKeyType="done"
        autoFocus
      />

      {error ? (
        <Text style={shared.errorCaption}>Spelling did not match — check and retry.</Text>
      ) : null}

      <TouchableOpacity
        style={[shared.primaryBtn, !value.trim() && shared.btnDisabled]}
        onPress={handleCheck}
        disabled={!value.trim()}
      >
        <Text style={shared.primaryBtnText}>Verify Phrase</Text>
      </TouchableOpacity>
    </View>
  );
}

/* ============================================================================
 * 6. WORD SCRAMBLE (3 words)
 * ============================================================================ */
const SCRAMBLE_WORDS = ['WAKE', 'SUN', 'RISE', 'FOCUS', 'MORN', 'ALERT', 'LIGHT', 'SPARK'];

interface ScrambleState {
  word: string;
  letters: Array<{ id: string; char: string; used: boolean }>;
}

function makeScramble(word: string): ScrambleState {
  let chars = shuffleArray(word.split(''));
  if (chars.join('') === word) {
    chars = [...chars.slice(1), chars[0]];
  }
  return {
    word,
    letters: chars.map((char, idx) => ({ id: `${word}_${idx}`, char, used: false })),
  };
}

export function WordScrambleMission({ onComplete }: MissionProps) {
  const { theme, shared } = useSharedStyles();
  const [words] = useState<string[]>(() => shuffleArray(SCRAMBLE_WORDS).slice(0, 3));
  const [round, setRound] = useState(0);
  const [state, setState] = useState<ScrambleState>(() => makeScramble(words[0]));
  const [pickedIds, setPickedIds] = useState<string[]>([]);
  const [isWrong, setIsWrong] = useState(false);

  const builtWord = useMemo(
    () =>
      pickedIds
        .map((id) => state.letters.find((l) => l.id === id)?.char ?? '')
        .join(''),
    [pickedIds, state.letters]
  );

  const handlePick = (id: string) => {
    if (pickedIds.includes(id)) return;
    Haptics.selectionAsync().catch(() => {});
    setIsWrong(false);
    const nextPicked = [...pickedIds, id];
    setPickedIds(nextPicked);

    if (nextPicked.length === state.word.length) {
      const candidate = nextPicked
        .map((pid) => state.letters.find((l) => l.id === pid)?.char ?? '')
        .join('');
      if (candidate === state.word) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        if (round + 1 >= words.length) {
          setTimeout(onComplete, 260);
        } else {
          const nextIdx = round + 1;
          setTimeout(() => {
            setRound(nextIdx);
            setState(makeScramble(words[nextIdx]));
            setPickedIds([]);
          }, 420);
        }
      } else {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
        setIsWrong(true);
        setTimeout(() => {
          setPickedIds([]);
          setIsWrong(false);
        }, 650);
      }
    }
  };

  const handleReset = () => {
    Haptics.selectionAsync().catch(() => {});
    setPickedIds([]);
    setIsWrong(false);
  };

  return (
    <View style={shared.card}>
      <View style={shared.header}>
        <Shuffle size={16} color={theme.accent} />
        <Text style={shared.headerText}>
          Word Scramble · Word {round + 1} of {words.length}
        </Text>
      </View>
      <StepProgressBar total={words.length} current={round} />

      <Text style={shared.instruction}>Tap the letter tiles in the right order</Text>

      <View style={[shared.displayBox, isWrong && shared.displayBoxError]}>
        <Text style={shared.scrambleAnswer}>
          {builtWord || '_ '.repeat(state.word.length).trim()}
        </Text>
      </View>

      <View style={shared.letterRow}>
        {state.letters.map((tile) => {
          const used = pickedIds.includes(tile.id);
          return (
            <TouchableOpacity
              key={tile.id}
              style={[shared.letterTile, used && shared.tileDoneMuted]}
              onPress={() => handlePick(tile.id)}
              disabled={used}
            >
              <Text
                style={[
                  shared.letterTileText,
                  used && { color: theme.textMuted },
                ]}
              >
                {tile.char}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <TouchableOpacity style={shared.ghostBtn} onPress={handleReset}>
        <RotateCcw size={14} color={theme.textSecondary} />
        <Text style={shared.ghostBtnText}>Clear Letters</Text>
      </TouchableOpacity>
    </View>
  );
}

/* ============================================================================
 * 7. DOT PATTERN RECALL (3x3 matrix, 3 rounds)
 * ============================================================================ */
export function PatternLockMission({ onComplete }: MissionProps) {
  const { theme, shared } = useSharedStyles();
  const TOTAL_ROUNDS = 3;
  const [round, setRound] = useState(0);
  const [pattern, setPattern] = useState<number[]>([]);
  const [input, setInput] = useState<number[]>([]);
  const [highlightIdx, setHighlightIdx] = useState<number | null>(null);
  const [phase, setPhase] = useState<'showing' | 'input' | 'error'>('showing');

  const generatePattern = useCallback((roundIdx: number) => {
    const length = 3 + roundIdx; // 3, 4, 5 dots
    return shuffleArray([0, 1, 2, 3, 4, 5, 6, 7, 8]).slice(0, length);
  }, []);

  const showPattern = useCallback((seq: number[]) => {
    setPhase('showing');
    setInput([]);
    let step = 0;
    const timers: ReturnType<typeof setTimeout>[] = [];

    const tick = () => {
      if (step >= seq.length) {
        setHighlightIdx(null);
        setPhase('input');
        return;
      }
      setHighlightIdx(seq[step]);
      timers.push(
        setTimeout(() => {
          setHighlightIdx(null);
          step += 1;
          timers.push(setTimeout(tick, 200));
        }, 420)
      );
    };

    timers.push(setTimeout(tick, 400));
    return () => timers.forEach(clearTimeout);
  }, []);

  useEffect(() => {
    const first = generatePattern(0);
    setPattern(first);
    return showPattern(first);
  }, [generatePattern, showPattern]);

  const handleDotPress = (dotIdx: number) => {
    if (phase !== 'input' || input.includes(dotIdx)) return;

    const expected = pattern[input.length];
    if (dotIdx !== expected) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      setPhase('error');
      setTimeout(() => showPattern(pattern), 850);
      return;
    }

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const next = [...input, dotIdx];
    setInput(next);

    if (next.length === pattern.length) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      if (round + 1 >= TOTAL_ROUNDS) {
        setTimeout(onComplete, 260);
      } else {
        const nextRound = round + 1;
        setRound(nextRound);
        const nextPat = generatePattern(nextRound);
        setPattern(nextPat);
        setTimeout(() => showPattern(nextPat), 500);
      }
    }
  };

  return (
    <View style={shared.card}>
      <View style={shared.header}>
        <Waypoints size={16} color={theme.accent} />
        <Text style={shared.headerText}>
          Dot Pattern Recall · Round {round + 1} of {TOTAL_ROUNDS}
        </Text>
      </View>
      <StepProgressBar total={TOTAL_ROUNDS} current={round} />

      <Text style={shared.instruction}>
        {phase === 'showing'
          ? 'Follow the dot order closely'
          : phase === 'error'
            ? 'Wrong dot — replaying pattern'
            : `Tap the dots in order (${input.length}/${pattern.length})`}
      </Text>

      <View style={shared.grid3}>
        {Array.from({ length: 9 }).map((_, idx) => {
          const isLit = highlightIdx === idx;
          const orderPos = input.indexOf(idx);
          const isSelected = orderPos >= 0;
          return (
            <TouchableOpacity
              key={`dot_${idx}`}
              style={[
                shared.dotCell,
                isLit && shared.tileLit,
                isSelected && shared.tileSuccess,
                phase === 'error' && pattern.includes(idx) && shared.tileDanger,
              ]}
              onPress={() => handleDotPress(idx)}
            >
              {isSelected ? (
                <Text style={shared.dotOrderText}>{orderPos + 1}</Text>
              ) : (
                <View style={[shared.dotCore, isLit && shared.dotCoreLit]} />
              )}
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

/* ============================================================================
 * 8. BARCODE / 6-DIGIT SECURITY CODE VERIFICATION
 * ============================================================================ */
export function BarcodeMission({ onComplete }: MissionProps) {
  const { theme, shared } = useSharedStyles();
  const [targetCode] = useState<string>(() =>
    String(100000 + Math.floor(Math.random() * 899999))
  );
  const [entry, setEntry] = useState('');
  const [isError, setIsError] = useState(false);

  const pushDigit = (d: string) => {
    Haptics.selectionAsync().catch(() => {});
    setIsError(false);
    if (entry.length >= 6) return;
    const next = entry + d;
    setEntry(next);

    if (next.length === 6) {
      if (next === targetCode) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        setTimeout(onComplete, 220);
      } else {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
        setIsError(true);
        setTimeout(() => {
          setEntry('');
          setIsError(false);
        }, 650);
      }
    }
  };

  const bars = useMemo(
    () =>
      targetCode.split('').flatMap((ch, idx) => {
        const n = parseInt(ch, 10);
        return [
          { id: `b1_${idx}`, width: 2 + (n % 3) * 2 },
          { id: `b2_${idx}`, width: 1 + ((n + idx) % 2) * 2 },
          { id: `b3_${idx}`, width: 3 },
        ];
      }),
    [targetCode]
  );

  return (
    <View style={shared.card}>
      <View style={shared.header}>
        <ScanBarcode size={16} color={theme.accent} />
        <Text style={shared.headerText}>Barcode & Code Verification</Text>
      </View>

      <Text style={shared.instruction}>Enter the 6-digit morning code shown on the label</Text>

      <View style={shared.barcodeBox}>
        <View style={shared.barcodeBars}>
          {bars.map((bar) => (
            <View
              key={bar.id}
              style={[shared.barcodeStripe, { width: bar.width }]}
            />
          ))}
        </View>
        <Text style={shared.barcodeDigits}>{targetCode}</Text>
      </View>

      <View style={[shared.displayBox, isError && shared.displayBoxError]}>
        <Text style={shared.codeEntryText}>
          {entry.padEnd(6, '•').split('').join(' ')}
        </Text>
      </View>

      <View style={shared.keypad}>
        {[
          ['1', '2', '3'],
          ['4', '5', '6'],
          ['7', '8', '9'],
        ].map((row, ri) => (
          <View key={`bc_${ri}`} style={shared.keypadRow}>
            {row.map((d) => (
              <TouchableOpacity
                key={d}
                style={shared.keyBtn}
                onPress={() => pushDigit(d)}
              >
                <Text style={shared.keyBtnText}>{d}</Text>
              </TouchableOpacity>
            ))}
          </View>
        ))}
        <View style={shared.keypadRow}>
          <TouchableOpacity
            style={[shared.keyBtn, shared.keyBtnSec]}
            onPress={() => {
              setEntry('');
              setIsError(false);
            }}
          >
            <Text style={shared.keyBtnSecText}>Clear</Text>
          </TouchableOpacity>
          <TouchableOpacity style={shared.keyBtn} onPress={() => pushDigit('0')}>
            <Text style={shared.keyBtnText}>0</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[shared.keyBtn, shared.keyBtnSec]}
            onPress={() => setEntry((prev) => prev.slice(0, -1))}
          >
            <Delete size={19} color={theme.textPrimary} />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

/* ============================================================================
 * 9. WALK & STEP COUNTER (20 steps)
 * ============================================================================ */
export function StepCounterMission({ onComplete }: MissionProps) {
  const { theme, shared } = useSharedStyles();
  const TARGET_STEPS = 20;
  const [steps, setSteps] = useState(0);
  const lastStepRef = useRef(0);
  const pulse = useRef(new Animated.Value(1)).current;

  const recordStep = useCallback(() => {
    const nowTs = Date.now();
    if (nowTs - lastStepRef.current < 240) return;
    lastStepRef.current = nowTs;

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    Animated.sequence([
      Animated.timing(pulse, { toValue: 1.07, duration: 75, useNativeDriver: true }),
      Animated.timing(pulse, { toValue: 1, duration: 110, useNativeDriver: true }),
    ]).start();

    setSteps((prev) => {
      const next = prev + 1;
      if (next >= TARGET_STEPS) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        setTimeout(onComplete, 180);
      }
      return Math.min(TARGET_STEPS, next);
    });
  }, [onComplete, pulse]);

  useEffect(() => {
    Accelerometer.setUpdateInterval(100);
    const sub = Accelerometer.addListener(({ x, y, z }) => {
      const mag = Math.sqrt(x * x + y * y + z * z);
      if (mag > 1.38) {
        recordStep();
      }
    });
    return () => sub.remove();
  }, [recordStep]);

  const pct = Math.round((steps / TARGET_STEPS) * 100);

  return (
    <View style={shared.card}>
      <View style={shared.header}>
        <Footprints size={16} color={theme.accent} />
        <Text style={shared.headerText}>
          Walk & Step Counter · {TARGET_STEPS} Steps
        </Text>
      </View>

      <Animated.View style={[shared.counterCenter, { transform: [{ scale: pulse }] }]}>
        <Text style={shared.counterBig}>{steps}</Text>
        <Text style={shared.counterSub}>/ {TARGET_STEPS} steps</Text>
      </Animated.View>

      <View style={shared.progressTrack}>
        <View style={[shared.progressFill, { width: `${pct}%` }]} />
      </View>

      <TouchableOpacity style={shared.actionPad} onPress={recordStep} activeOpacity={0.78}>
        <Footprints size={26} color={theme.accentText} />
        <Text style={shared.actionPadTitle}>Log Step / Walk</Text>
        <Text style={shared.actionPadSub}>
          Motion sensor counts steps · or tap steadily to simulate
        </Text>
      </TouchableOpacity>
    </View>
  );
}

/* ============================================================================
 * 10. GUIDED BREATH RESET (3 cycles: Inhale 4s -> Hold 2s -> Exhale 4s)
 * ============================================================================ */
type BreathStage = 'ready' | 'inhale' | 'hold' | 'exhale';

const STAGE_DURATIONS: Record<Exclude<BreathStage, 'ready'>, number> = {
  inhale: 4,
  hold: 2,
  exhale: 4,
};

export function BreathingMission({ onComplete }: MissionProps) {
  const { theme, shared } = useSharedStyles();
  const TOTAL_CYCLES = 3;
  const [cycle, setCycle] = useState(0);
  const [stage, setStage] = useState<BreathStage>('ready');
  const [countdown, setCountdown] = useState(4);
  const orbScale = useRef(new Animated.Value(0.7)).current;

  useEffect(() => {
    if (stage === 'ready') return;

    const targetScale = stage === 'exhale' ? 0.68 : 1.12;
    Animated.timing(orbScale, {
      toValue: targetScale,
      duration: STAGE_DURATIONS[stage] * 950,
      useNativeDriver: true,
    }).start();

    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev > 1) return prev - 1;

        if (stage === 'inhale') {
          setStage('hold');
          Haptics.selectionAsync().catch(() => {});
          return STAGE_DURATIONS.hold;
        }
        if (stage === 'hold') {
          setStage('exhale');
          Haptics.selectionAsync().catch(() => {});
          return STAGE_DURATIONS.exhale;
        }
        // exhale finished
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        if (cycle + 1 >= TOTAL_CYCLES) {
          setTimeout(onComplete, 200);
          return 0;
        }
        setCycle((c) => c + 1);
        setStage('inhale');
        return STAGE_DURATIONS.inhale;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [stage, cycle, onComplete, orbScale]);

  const stageLabel =
    stage === 'ready'
      ? 'Start Calm Wake'
      : stage === 'inhale'
        ? 'Inhale Slowly'
        : stage === 'hold'
          ? 'Hold Breath'
          : 'Exhale Fully';

  return (
    <View style={shared.card}>
      <View style={shared.header}>
        <Wind size={16} color={theme.accent} />
        <Text style={shared.headerText}>
          Guided Breath Reset · Cycle {cycle + 1} of {TOTAL_CYCLES}
        </Text>
      </View>
      <StepProgressBar total={TOTAL_CYCLES} current={cycle} />

      <View style={shared.breathArena}>
        <Animated.View
          style={[
            shared.breathOrbOuter,
            { transform: [{ scale: orbScale }] },
          ]}
        >
          <View style={shared.breathOrbInner}>
            <Text style={shared.breathNumber}>
              {stage === 'ready' ? '4-2-4' : countdown}
            </Text>
          </View>
        </Animated.View>
        <Text style={shared.breathLabel}>{stageLabel}</Text>
      </View>

      {stage === 'ready' ? (
        <TouchableOpacity
          style={shared.primaryBtn}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
            setStage('inhale');
            setCountdown(STAGE_DURATIONS.inhale);
          }}
        >
          <Text style={shared.primaryBtnText}>Begin Breathing Cycles</Text>
        </TouchableOpacity>
      ) : (
        <Text style={shared.instruction}>
          Follow the expanding ring to ground your wake-up
        </Text>
      )}
    </View>
  );
}

const createSharedStyles = (theme: ThemePalette) =>
  StyleSheet.create({
    card: {
      backgroundColor: theme.surface,
      borderRadius: 24,
      borderWidth: 1,
      borderColor: theme.borderStrong,
      padding: 20,
      gap: 14,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
    },
    headerText: {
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
    instruction: {
      fontSize: 13,
      color: theme.textSecondary,
      textAlign: 'center',
      lineHeight: 18,
    },
    progressTrack: {
      height: 9,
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
    grid4: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      gap: 8,
    },
    tile4: {
      width: '23%',
      height: 58,
      borderRadius: 14,
      backgroundColor: theme.surfaceElevated,
      borderWidth: 1,
      borderColor: theme.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    grid3: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      gap: 10,
    },
    dotCell: {
      width: '30.5%',
      height: 68,
      borderRadius: 16,
      backgroundColor: theme.bg,
      borderWidth: 1,
      borderColor: theme.borderStrong,
      alignItems: 'center',
      justifyContent: 'center',
    },
    dotCore: {
      width: 14,
      height: 14,
      borderRadius: 7,
      backgroundColor: theme.textMuted,
    },
    dotCoreLit: {
      width: 22,
      height: 22,
      borderRadius: 11,
      backgroundColor: theme.accentText,
    },
    dotOrderText: {
      fontFamily: FONTS.mono,
      fontSize: 20,
      fontWeight: '700',
      color: theme.white,
    },
    tileLit: {
      backgroundColor: theme.accent,
      borderColor: theme.accent,
    },
    tileSuccess: {
      backgroundColor: theme.success,
      borderColor: theme.success,
    },
    tileDanger: {
      backgroundColor: theme.danger,
      borderColor: theme.danger,
    },
    tileDoneMuted: {
      backgroundColor: theme.bg,
      borderColor: theme.border,
      opacity: 0.4,
    },
    numTileText: {
      fontFamily: FONTS.mono,
      fontSize: 18,
      fontWeight: '700',
      color: theme.textPrimary,
      fontVariant: ['tabular-nums'],
    },
    numTileTextDone: {
      color: theme.textMuted,
    },
    simonGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      gap: 10,
    },
    simonPad: {
      width: '48%',
      height: 76,
      borderRadius: 16,
      borderWidth: 1.5,
      alignItems: 'center',
      justifyContent: 'center',
    },
    simonPadLabel: {
      fontSize: 15,
      fontWeight: '700',
    },
    displayBox: {
      backgroundColor: theme.bg,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: theme.borderStrong,
      paddingVertical: 16,
      paddingHorizontal: 14,
      alignItems: 'center',
      justifyContent: 'center',
    },
    displayBoxError: {
      borderColor: theme.danger,
      backgroundColor: theme.dangerSoft,
    },
    stroopWord: {
      fontFamily: FONTS.mono,
      fontSize: 34,
      fontWeight: '800',
      letterSpacing: 3,
    },
    stroopBtn: {
      width: '48%',
      height: 54,
      borderRadius: 14,
      backgroundColor: theme.surfaceElevated,
      borderWidth: 1,
      borderColor: theme.border,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
    },
    colorSwatch: {
      width: 12,
      height: 12,
      borderRadius: 6,
    },
    stroopBtnText: {
      fontSize: 14,
      fontWeight: '700',
      color: theme.textPrimary,
    },
    quoteBox: {
      backgroundColor: theme.bg,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: theme.accentBorder,
      padding: 16,
      alignItems: 'center',
    },
    quoteText: {
      fontSize: 17,
      fontWeight: '700',
      color: theme.accent,
      textAlign: 'center',
      lineHeight: 24,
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
    inputError: {
      borderColor: theme.danger,
    },
    errorCaption: {
      fontSize: 12,
      color: theme.danger,
      textAlign: 'center',
    },
    primaryBtn: {
      height: 50,
      borderRadius: 14,
      backgroundColor: theme.accent,
      alignItems: 'center',
      justifyContent: 'center',
    },
    primaryBtnText: {
      fontSize: 15,
      fontWeight: '700',
      color: theme.accentText,
    },
    btnDisabled: {
      opacity: 0.45,
    },
    ghostBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      height: 40,
      borderRadius: 11,
      backgroundColor: theme.bg,
      borderWidth: 1,
      borderColor: theme.border,
    },
    ghostBtnText: {
      fontSize: 13,
      fontWeight: '600',
      color: theme.textSecondary,
    },
    scrambleAnswer: {
      fontFamily: FONTS.mono,
      fontSize: 28,
      fontWeight: '700',
      color: theme.accent,
      letterSpacing: 6,
    },
    letterRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'center',
      gap: 8,
    },
    letterTile: {
      width: 48,
      height: 52,
      borderRadius: 13,
      backgroundColor: theme.surfaceElevated,
      borderWidth: 1,
      borderColor: theme.borderStrong,
      alignItems: 'center',
      justifyContent: 'center',
    },
    letterTileText: {
      fontFamily: FONTS.mono,
      fontSize: 20,
      fontWeight: '700',
      color: theme.textPrimary,
    },
    barcodeBox: {
      backgroundColor: theme.white,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: theme.border,
      paddingVertical: 14,
      paddingHorizontal: 20,
      alignItems: 'center',
      gap: 8,
    },
    barcodeBars: {
      flexDirection: 'row',
      alignItems: 'stretch',
      justifyContent: 'center',
      gap: 4,
      height: 46,
    },
    barcodeStripe: {
      backgroundColor: '#0A0B0E',
      borderRadius: 1,
    },
    barcodeDigits: {
      fontFamily: FONTS.mono,
      fontSize: 20,
      fontWeight: '700',
      color: '#0A0B0E',
      letterSpacing: 5,
      fontVariant: ['tabular-nums'],
    },
    codeEntryText: {
      fontFamily: FONTS.mono,
      fontSize: 24,
      fontWeight: '700',
      color: theme.accent,
      letterSpacing: 2,
      fontVariant: ['tabular-nums'],
    },
    keypad: {
      gap: 8,
    },
    keypadRow: {
      flexDirection: 'row',
      gap: 8,
    },
    keyBtn: {
      flex: 1,
      height: 48,
      borderRadius: 12,
      backgroundColor: theme.surfaceElevated,
      borderWidth: 1,
      borderColor: theme.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    keyBtnSec: {
      backgroundColor: theme.bg,
    },
    keyBtnText: {
      fontFamily: FONTS.mono,
      fontSize: 20,
      fontWeight: '700',
      color: theme.textPrimary,
    },
    keyBtnSecText: {
      fontSize: 13,
      fontWeight: '600',
      color: theme.textSecondary,
    },
    counterCenter: {
      alignItems: 'center',
      paddingVertical: 8,
    },
    counterBig: {
      fontFamily: FONTS.mono,
      fontSize: 58,
      fontWeight: '700',
      color: theme.accent,
      lineHeight: 64,
      fontVariant: ['tabular-nums'],
    },
    counterSub: {
      fontSize: 14,
      fontWeight: '600',
      color: theme.textSecondary,
    },
    actionPad: {
      borderRadius: 18,
      backgroundColor: theme.accent,
      paddingVertical: 18,
      paddingHorizontal: 16,
      alignItems: 'center',
      gap: 6,
    },
    actionPadTitle: {
      fontSize: 17,
      fontWeight: '800',
      color: theme.accentText,
    },
    actionPadSub: {
      fontSize: 12,
      fontWeight: '600',
      color: theme.accentText,
      opacity: 0.82,
      textAlign: 'center',
    },
    breathArena: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 20,
      gap: 18,
    },
    breathOrbOuter: {
      width: 128,
      height: 128,
      borderRadius: 64,
      backgroundColor: theme.accentSoft,
      borderWidth: 2,
      borderColor: theme.accent,
      alignItems: 'center',
      justifyContent: 'center',
    },
    breathOrbInner: {
      width: 78,
      height: 78,
      borderRadius: 39,
      backgroundColor: theme.accent,
      alignItems: 'center',
      justifyContent: 'center',
    },
    breathNumber: {
      fontFamily: FONTS.mono,
      fontSize: 24,
      fontWeight: '800',
      color: theme.accentText,
      fontVariant: ['tabular-nums'],
    },
    breathLabel: {
      fontSize: 16,
      fontWeight: '700',
      color: theme.textPrimary,
    },
  });
