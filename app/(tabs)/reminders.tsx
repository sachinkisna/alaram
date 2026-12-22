import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Modal,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import {
  Bell,
  Check,
  CheckSquare,
  Clock,
  Palette,
  Plus,
  Repeat,
  Trash2,
  X,
} from 'lucide-react-native';
import { FONTS, type ThemePalette } from '../../constants/theme';
import { useAlarms } from '../../context/AlarmContext';
import { useTheme } from '../../context/ThemeContext';
import type {
  Reminder,
  ReminderCategory,
  ReminderPriority,
  ReminderRepeat,
} from '../../types/alarm';
import { formatAlarmTime } from '../../utils/timeHelpers';

type StatusFilter = 'all' | 'pending' | 'completed';

const CATEGORIES: ReminderCategory[] = ['Personal', 'Health', 'Work', 'Errands'];
const PRIORITIES: Array<{ id: ReminderPriority; label: string }> = [
  { id: 'low', label: 'Low' },
  { id: 'medium', label: 'Medium' },
  { id: 'high', label: 'High' },
];

const QUICK_DUE_TIMES = ['07:00', '09:00', '12:30', '17:00', '21:00'];

function formatDueTimeLabel(dueTime: string | null, is24Hour: boolean): string {
  if (!dueTime) return 'Anytime';
  const [h, m] = dueTime.split(':').map((n) => parseInt(n, 10));
  if (Number.isNaN(h) || Number.isNaN(m)) return dueTime;
  const formatted = formatAlarmTime(h, m, is24Hour);
  return formatted.period ? `${formatted.time} ${formatted.period}` : formatted.time;
}

export default function RemindersScreen() {
  const { theme, openThemePicker } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const { width } = useWindowDimensions();
  const isWide = width >= 920;

  const {
    reminders,
    is24Hour,
    addReminder,
    updateReminder,
    toggleReminderComplete,
    deleteReminder,
    clearCompletedReminders,
  } = useAlarms();

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<'All' | ReminderCategory>('All');

  // Create / Edit Modal state
  const [modalVisible, setModalVisible] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [dueTime, setDueTime] = useState<string>('09:00');
  const [hasDueTime, setHasDueTime] = useState<boolean>(true);
  const [repeat, setRepeat] = useState<ReminderRepeat>('once');
  const [category, setCategory] = useState<ReminderCategory>('Personal');
  const [priority, setPriority] = useState<ReminderPriority>('medium');

  const pendingCount = useMemo(
    () => reminders.filter((r) => !r.completed).length,
    [reminders]
  );
  const completedCount = useMemo(
    () => reminders.filter((r) => r.completed).length,
    [reminders]
  );
  const progressPct = useMemo(() => {
    if (reminders.length === 0) return 0;
    return Math.round((completedCount / reminders.length) * 100);
  }, [reminders.length, completedCount]);

  const filteredReminders = useMemo(() => {
    return reminders
      .filter((r) => {
        if (statusFilter === 'pending' && r.completed) return false;
        if (statusFilter === 'completed' && !r.completed) return false;
        if (categoryFilter !== 'All' && r.category !== categoryFilter) return false;
        return true;
      })
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        const ta = a.dueTime ?? '99:99';
        const tb = b.dueTime ?? '99:99';
        return ta.localeCompare(tb);
      });
  }, [reminders, statusFilter, categoryFilter]);

  const openCreateModal = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setEditingId(null);
    setTitle('');
    setNote('');
    setDueTime('09:00');
    setHasDueTime(true);
    setRepeat('once');
    setCategory('Personal');
    setPriority('medium');
    setModalVisible(true);
  };

  const openEditModal = (rem: Reminder) => {
    Haptics.selectionAsync().catch(() => {});
    setEditingId(rem.id);
    setTitle(rem.title);
    setNote(rem.note);
    setHasDueTime(Boolean(rem.dueTime));
    setDueTime(rem.dueTime ?? '09:00');
    setRepeat(rem.repeat);
    setCategory(rem.category);
    setPriority(rem.priority);
    setModalVisible(true);
  };

  const handleSave = async () => {
    const cleanTitle = title.trim();
    if (!cleanTitle) return;

    const normalizedTime = hasDueTime && /^\d{2}:\d{2}$/.test(dueTime.trim())
      ? dueTime.trim()
      : null;

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});

    const payload = {
      title: cleanTitle,
      note: note.trim(),
      dueTime: normalizedTime,
      repeat,
      category,
      priority,
    };

    if (editingId) {
      await updateReminder(editingId, payload);
    } else {
      await addReminder(payload);
    }
    setModalVisible(false);
  };

  const getPriorityColor = (p: ReminderPriority) => {
    if (p === 'high') return theme.danger;
    if (p === 'medium') return theme.accent;
    return theme.textMuted;
  };

  const renderHeaderSummary = () => (
    <View style={styles.summaryCard}>
      <View style={styles.summaryTopRow}>
        <View style={styles.summaryTitleCol}>
          <Text style={styles.pageTitle}>Reminders</Text>
          <Text style={styles.pageSubtitle}>
            {pendingCount} pending · {completedCount} completed
          </Text>
        </View>

        <View style={styles.summaryActions}>
          <TouchableOpacity
            style={styles.iconBtn}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              openThemePicker();
            }}
            accessibilityLabel="Change theme"
          >
            <Palette size={17} color={theme.textPrimary} />
          </TouchableOpacity>
          {completedCount > 0 ? (
            <TouchableOpacity
              style={styles.clearBtn}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                clearCompletedReminders();
              }}
              accessibilityLabel="Clear completed reminders"
            >
              <Text style={styles.clearBtnText}>Clear Done</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      {/* Progress Bar */}
      <View style={styles.progressSection}>
        <View style={styles.progressMetaRow}>
          <Text style={styles.progressLabel}>Daily Completion</Text>
          <Text style={styles.progressValue}>{progressPct}%</Text>
        </View>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${progressPct}%` }]} />
        </View>
      </View>

      {/* Status Segmented Filter */}
      <View style={styles.segmentTrack}>
        {(
          [
            { id: 'all', label: `All (${reminders.length})` },
            { id: 'pending', label: `Pending (${pendingCount})` },
            { id: 'completed', label: `Done (${completedCount})` },
          ] as Array<{ id: StatusFilter; label: string }>
        ).map((tab) => {
          const active = statusFilter === tab.id;
          return (
            <TouchableOpacity
              key={tab.id}
              style={[styles.segmentBtn, active && styles.segmentBtnActive]}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setStatusFilter(tab.id);
              }}
            >
              <Text
                style={[styles.segmentBtnText, active && styles.segmentBtnTextActive]}
                numberOfLines={1}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Category Filter Strip */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.categoryStrip}
      >
        {(['All', ...CATEGORIES] as Array<'All' | ReminderCategory>).map((cat) => {
          const active = categoryFilter === cat;
          return (
            <TouchableOpacity
              key={cat}
              style={[styles.catChip, active && styles.catChipActive]}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setCategoryFilter(cat);
              }}
            >
              <Text style={[styles.catChipText, active && styles.catChipTextActive]}>
                {cat}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );

  const renderReminderItem = ({ item }: { item: Reminder }) => {
    const priorityColor = getPriorityColor(item.priority);
    const dueLabel = formatDueTimeLabel(item.dueTime, is24Hour);

    return (
      <View style={[styles.remCard, item.completed && styles.remCardDone]}>
        <TouchableOpacity
          style={[styles.checkbox, item.completed && styles.checkboxDone]}
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            toggleReminderComplete(item.id);
          }}
          accessibilityLabel={item.completed ? 'Mark reminder pending' : 'Mark reminder complete'}
        >
          {item.completed ? <Check size={14} color={theme.accentText} /> : null}
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.remBodyTap}
          onPress={() => openEditModal(item)}
          activeOpacity={0.75}
        >
          <Text
            style={[styles.remTitle, item.completed && styles.remTitleDone]}
            numberOfLines={2}
          >
            {item.title}
          </Text>

          {item.note ? (
            <Text style={styles.remNote} numberOfLines={2}>
              {item.note}
            </Text>
          ) : null}

          <View style={styles.remMetaRow}>
            <View style={styles.metaInline}>
              <Clock size={12} color={item.dueTime ? theme.accent : theme.textMuted} />
              <Text style={[styles.remMetaText, item.dueTime ? { color: theme.textPrimary } : null]}>
                {dueLabel}
              </Text>
            </View>

            <Text style={styles.metaSep}>·</Text>
            <Text style={styles.remMetaText}>{item.category}</Text>

            {item.repeat === 'daily' ? (
              <>
                <Text style={styles.metaSep}>·</Text>
                <View style={styles.metaInline}>
                  <Repeat size={11} color={theme.textMuted} />
                  <Text style={styles.remMetaText}>Daily</Text>
                </View>
              </>
            ) : null}

            <Text style={styles.metaSep}>·</Text>
            <Text style={[styles.priorityLabel, { color: priorityColor }]}>
              {item.priority.charAt(0).toUpperCase() + item.priority.slice(1)}
            </Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.deleteIconBtn}
          onPress={() => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
            deleteReminder(item.id);
          }}
          accessibilityLabel={`Delete ${item.title}`}
        >
          <Trash2 size={15} color={theme.textMuted} />
        </TouchableOpacity>
      </View>
    );
  };

  const renderEmpty = () => (
    <View style={styles.emptyBox}>
      <CheckSquare size={30} color={theme.textMuted} />
      <Text style={styles.emptyTitle}>No reminders here</Text>
      <Text style={styles.emptySub}>
        Tap + to add a timed notification reminder or quick daily checklist item.
      </Text>
      <TouchableOpacity style={styles.emptyCta} onPress={openCreateModal}>
        <Plus size={16} color={theme.accentText} />
        <Text style={styles.emptyCtaText}>New Reminder</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      {isWide ? (
        <View style={styles.wideWrap}>
          <View style={styles.wideLeft}>{renderHeaderSummary()}</View>
          <View style={styles.wideRight}>
            <FlatList
              data={filteredReminders}
              keyExtractor={(item) => item.id}
              renderItem={renderReminderItem}
              ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
              ListEmptyComponent={renderEmpty}
              contentContainerStyle={styles.wideList}
              showsVerticalScrollIndicator={false}
            />
          </View>
        </View>
      ) : (
        <FlatList
          data={filteredReminders}
          keyExtractor={(item) => item.id}
          ListHeaderComponent={
            <View style={styles.mobileHeader}>{renderHeaderSummary()}</View>
          }
          renderItem={renderReminderItem}
          ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
          ListEmptyComponent={renderEmpty}
          contentContainerStyle={styles.mobileList}
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* Floating Add Button */}
      <TouchableOpacity
        style={[styles.fab, isWide && styles.fabWide]}
        onPress={openCreateModal}
        activeOpacity={0.85}
        accessibilityLabel="Add new reminder"
      >
        <Plus size={26} color={theme.accentText} />
      </TouchableOpacity>

      {/* Add / Edit Reminder Modal */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingId ? 'Edit Reminder' : 'New Reminder'}
              </Text>
              <TouchableOpacity
                style={styles.modalCloseBtn}
                onPress={() => setModalVisible(false)}
                accessibilityLabel="Close modal"
              >
                <X size={19} color={theme.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.modalBody}
            >
              <View style={styles.field}>
                <Text style={styles.fieldLabel}>Title</Text>
                <TextInput
                  value={title}
                  onChangeText={setTitle}
                  placeholder="e.g., Drink water, Take meds, Call Alex"
                  placeholderTextColor={theme.textMuted}
                  style={styles.input}
                  maxLength={70}
                  autoFocus
                />
              </View>

              <View style={styles.field}>
                <Text style={styles.fieldLabel}>Note (optional)</Text>
                <TextInput
                  value={note}
                  onChangeText={setNote}
                  placeholder="Add helpful context..."
                  placeholderTextColor={theme.textMuted}
                  style={styles.input}
                  maxLength={140}
                />
              </View>

              <View style={styles.field}>
                <View style={styles.fieldLabelRow}>
                  <Text style={styles.fieldLabel}>Reminder Time (24h HH:mm)</Text>
                  <TouchableOpacity
                    onPress={() => setHasDueTime((prev) => !prev)}
                  >
                    <Text style={styles.toggleLink}>
                      {hasDueTime ? 'Remove time' : 'Add time'}
                    </Text>
                  </TouchableOpacity>
                </View>

                {hasDueTime ? (
                  <>
                    <View style={styles.timeInputRow}>
                      <Bell size={16} color={theme.accent} />
                      <TextInput
                        value={dueTime}
                        onChangeText={setDueTime}
                        placeholder="09:00"
                        placeholderTextColor={theme.textMuted}
                        maxLength={5}
                        style={styles.timeInput}
                      />
                    </View>
                    <View style={styles.chipRow}>
                      {QUICK_DUE_TIMES.map((t) => {
                        const active = dueTime === t;
                        return (
                          <TouchableOpacity
                            key={t}
                            style={[styles.smallChip, active && styles.smallChipActive]}
                            onPress={() => {
                              Haptics.selectionAsync().catch(() => {});
                              setDueTime(t);
                            }}
                          >
                            <Text
                              style={[
                                styles.smallChipText,
                                active && styles.smallChipTextActive,
                              ]}
                            >
                              {formatDueTimeLabel(t, is24Hour)}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </>
                ) : (
                  <Text style={styles.anytimeNote}>No scheduled alert time (Anytime task)</Text>
                )}
              </View>

              <View style={styles.field}>
                <Text style={styles.fieldLabel}>Repeat</Text>
                <View style={styles.chipRow}>
                  {(['once', 'daily'] as ReminderRepeat[]).map((r) => {
                    const active = repeat === r;
                    return (
                      <TouchableOpacity
                        key={r}
                        style={[styles.flexChip, active && styles.smallChipActive]}
                        onPress={() => {
                          Haptics.selectionAsync().catch(() => {});
                          setRepeat(r);
                        }}
                      >
                        <Text
                          style={[
                            styles.smallChipText,
                            active && styles.smallChipTextActive,
                          ]}
                        >
                          {r === 'once' ? 'Once' : 'Daily'}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              <View style={styles.field}>
                <Text style={styles.fieldLabel}>Category</Text>
                <View style={styles.chipRow}>
                  {CATEGORIES.map((c) => {
                    const active = category === c;
                    return (
                      <TouchableOpacity
                        key={c}
                        style={[styles.smallChip, active && styles.smallChipActive]}
                        onPress={() => {
                          Haptics.selectionAsync().catch(() => {});
                          setCategory(c);
                        }}
                      >
                        <Text
                          style={[
                            styles.smallChipText,
                            active && styles.smallChipTextActive,
                          ]}
                        >
                          {c}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              <View style={styles.field}>
                <Text style={styles.fieldLabel}>Priority</Text>
                <View style={styles.chipRow}>
                  {PRIORITIES.map((p) => {
                    const active = priority === p.id;
                    return (
                      <TouchableOpacity
                        key={p.id}
                        style={[styles.flexChip, active && styles.smallChipActive]}
                        onPress={() => {
                          Haptics.selectionAsync().catch(() => {});
                          setPriority(p.id);
                        }}
                      >
                        <Text
                          style={[
                            styles.smallChipText,
                            active && styles.smallChipTextActive,
                          ]}
                        >
                          {p.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            </ScrollView>

            <TouchableOpacity
              style={[styles.saveBtn, !title.trim() && styles.saveBtnDisabled]}
              onPress={handleSave}
              disabled={!title.trim()}
            >
              <Check size={17} color={theme.accentText} />
              <Text style={styles.saveBtnText}>
                {editingId ? 'Save Changes' : 'Save Reminder'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const createStyles = (theme: ThemePalette) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: theme.bg,
    },
    mobileHeader: {
      marginBottom: 14,
    },
    mobileList: {
      paddingHorizontal: 16,
      paddingTop: 14,
      paddingBottom: 108,
    },
    wideWrap: {
      flex: 1,
      flexDirection: 'row',
      width: '100%',
      maxWidth: 1220,
      alignSelf: 'center',
      paddingHorizontal: 28,
      paddingTop: 28,
      paddingBottom: 24,
      gap: 28,
    },
    wideLeft: {
      width: 400,
      flexShrink: 0,
    },
    wideRight: {
      flex: 1,
    },
    wideList: {
      paddingBottom: 96,
    },
    summaryCard: {
      backgroundColor: theme.surface,
      borderRadius: 24,
      borderWidth: 1,
      borderColor: theme.border,
      padding: 20,
      gap: 16,
    },
    summaryTopRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: 12,
    },
    summaryTitleCol: {
      flex: 1,
      gap: 3,
    },
    pageTitle: {
      fontSize: 24,
      fontWeight: '700',
      color: theme.textPrimary,
      letterSpacing: -0.4,
    },
    pageSubtitle: {
      fontSize: 13,
      color: theme.textSecondary,
      fontVariant: ['tabular-nums'],
    },
    summaryActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    iconBtn: {
      width: 38,
      height: 38,
      borderRadius: 11,
      backgroundColor: theme.surfaceElevated,
      borderWidth: 1,
      borderColor: theme.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    clearBtn: {
      height: 38,
      paddingHorizontal: 12,
      borderRadius: 11,
      backgroundColor: theme.surfaceElevated,
      borderWidth: 1,
      borderColor: theme.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    clearBtnText: {
      fontSize: 12,
      fontWeight: '600',
      color: theme.textSecondary,
    },
    progressSection: {
      gap: 7,
    },
    progressMetaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    progressLabel: {
      fontSize: 12,
      fontWeight: '600',
      color: theme.textSecondary,
    },
    progressValue: {
      fontFamily: FONTS.mono,
      fontSize: 12,
      fontWeight: '700',
      color: theme.accent,
      fontVariant: ['tabular-nums'],
    },
    progressTrack: {
      height: 8,
      borderRadius: 4,
      backgroundColor: theme.bg,
      borderWidth: 1,
      borderColor: theme.border,
      overflow: 'hidden',
    },
    progressFill: {
      height: '100%',
      backgroundColor: theme.accent,
      borderRadius: 4,
    },
    segmentTrack: {
      flexDirection: 'row',
      backgroundColor: theme.bg,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: theme.border,
      padding: 3,
      gap: 3,
    },
    segmentBtn: {
      flex: 1,
      height: 36,
      borderRadius: 9,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 6,
    },
    segmentBtnActive: {
      backgroundColor: theme.surfaceElevated,
    },
    segmentBtnText: {
      fontSize: 12,
      fontWeight: '600',
      color: theme.textMuted,
    },
    segmentBtnTextActive: {
      color: theme.textPrimary,
    },
    categoryStrip: {
      flexDirection: 'row',
      gap: 7,
    },
    catChip: {
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: 10,
      backgroundColor: theme.surfaceElevated,
      borderWidth: 1,
      borderColor: theme.border,
    },
    catChipActive: {
      backgroundColor: theme.accentSoft,
      borderColor: theme.accentBorder,
    },
    catChipText: {
      fontSize: 12,
      fontWeight: '600',
      color: theme.textSecondary,
    },
    catChipTextActive: {
      color: theme.accent,
    },
    remCard: {
      backgroundColor: theme.surface,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: theme.border,
      paddingHorizontal: 15,
      paddingVertical: 14,
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 12,
    },
    remCardDone: {
      backgroundColor: theme.surfaceDisabled,
      opacity: 0.72,
    },
    checkbox: {
      width: 24,
      height: 24,
      borderRadius: 8,
      borderWidth: 2,
      borderColor: theme.borderStrong,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 2,
      backgroundColor: theme.bg,
    },
    checkboxDone: {
      backgroundColor: theme.accent,
      borderColor: theme.accent,
    },
    remBodyTap: {
      flex: 1,
      gap: 5,
    },
    remTitle: {
      fontSize: 15,
      fontWeight: '600',
      color: theme.textPrimary,
      lineHeight: 20,
    },
    remTitleDone: {
      textDecorationLine: 'line-through',
      color: theme.textMuted,
    },
    remNote: {
      fontSize: 13,
      color: theme.textSecondary,
      lineHeight: 18,
    },
    remMetaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: 6,
      marginTop: 2,
    },
    metaInline: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    remMetaText: {
      fontSize: 12,
      fontWeight: '500',
      color: theme.textMuted,
      fontVariant: ['tabular-nums'],
    },
    metaSep: {
      fontSize: 12,
      color: theme.textMuted,
    },
    priorityLabel: {
      fontSize: 12,
      fontWeight: '600',
    },
    deleteIconBtn: {
      width: 34,
      height: 34,
      borderRadius: 10,
      backgroundColor: theme.surfaceElevated,
      borderWidth: 1,
      borderColor: theme.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    emptyBox: {
      backgroundColor: theme.surface,
      borderRadius: 22,
      borderWidth: 1,
      borderColor: theme.border,
      padding: 32,
      alignItems: 'center',
      gap: 10,
    },
    emptyTitle: {
      fontSize: 17,
      fontWeight: '700',
      color: theme.textPrimary,
    },
    emptySub: {
      fontSize: 13,
      color: theme.textSecondary,
      textAlign: 'center',
      maxWidth: 290,
      lineHeight: 19,
    },
    emptyCta: {
      marginTop: 6,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: theme.accent,
      paddingHorizontal: 18,
      paddingVertical: 11,
      borderRadius: 12,
    },
    emptyCtaText: {
      fontSize: 14,
      fontWeight: '700',
      color: theme.accentText,
    },
    fab: {
      position: 'absolute',
      right: 20,
      bottom: 20,
      width: 58,
      height: 58,
      borderRadius: 18,
      backgroundColor: theme.accent,
      alignItems: 'center',
      justifyContent: 'center',
      shadowColor: theme.accent,
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.3,
      shadowRadius: 14,
      elevation: 8,
    },
    fabWide: {
      right: 32,
      bottom: 32,
    },
    modalBackdrop: {
      flex: 1,
      backgroundColor: theme.overlay,
      justifyContent: 'flex-end',
      alignItems: 'center',
    },
    modalSheet: {
      width: '100%',
      maxWidth: 540,
      maxHeight: '88%',
      backgroundColor: theme.surface,
      borderTopLeftRadius: 26,
      borderTopRightRadius: 26,
      borderWidth: 1,
      borderColor: theme.borderStrong,
      padding: 20,
      gap: 14,
    },
    modalHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    modalTitle: {
      fontSize: 18,
      fontWeight: '700',
      color: theme.textPrimary,
    },
    modalCloseBtn: {
      width: 36,
      height: 36,
      borderRadius: 10,
      backgroundColor: theme.surfaceElevated,
      alignItems: 'center',
      justifyContent: 'center',
    },
    modalBody: {
      gap: 14,
      paddingBottom: 8,
    },
    field: {
      gap: 8,
    },
    fieldLabelRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    fieldLabel: {
      fontSize: 13,
      fontWeight: '700',
      color: theme.textPrimary,
    },
    toggleLink: {
      fontSize: 12,
      fontWeight: '600',
      color: theme.accent,
    },
    input: {
      height: 46,
      borderRadius: 12,
      backgroundColor: theme.bg,
      borderWidth: 1,
      borderColor: theme.borderStrong,
      paddingHorizontal: 14,
      fontSize: 14,
      color: theme.textPrimary,
    },
    timeInputRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      height: 46,
      borderRadius: 12,
      backgroundColor: theme.bg,
      borderWidth: 1,
      borderColor: theme.borderStrong,
      paddingHorizontal: 14,
    },
    timeInput: {
      flex: 1,
      fontFamily: FONTS.mono,
      fontSize: 16,
      fontWeight: '600',
      color: theme.textPrimary,
      fontVariant: ['tabular-nums'],
    },
    anytimeNote: {
      fontSize: 13,
      color: theme.textMuted,
    },
    chipRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    smallChip: {
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 10,
      backgroundColor: theme.surfaceElevated,
      borderWidth: 1,
      borderColor: theme.border,
    },
    flexChip: {
      flex: 1,
      height: 40,
      borderRadius: 10,
      backgroundColor: theme.surfaceElevated,
      borderWidth: 1,
      borderColor: theme.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    smallChipActive: {
      backgroundColor: theme.accentSoft,
      borderColor: theme.accent,
    },
    smallChipText: {
      fontSize: 13,
      fontWeight: '600',
      color: theme.textSecondary,
    },
    smallChipTextActive: {
      color: theme.accent,
    },
    saveBtn: {
      height: 50,
      borderRadius: 14,
      backgroundColor: theme.accent,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
    },
    saveBtnDisabled: {
      opacity: 0.45,
    },
    saveBtnText: {
      fontSize: 15,
      fontWeight: '700',
      color: theme.accentText,
    },
  });
