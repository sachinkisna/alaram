import React from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { Check, Moon, Sun, X } from 'lucide-react-native';
import { THEME_LIST, type ThemePalette } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';

export function ThemePickerModal() {
  const { theme, themeId, setThemeId, pickerVisible, closeThemePicker } = useTheme();
  const styles = React.useMemo(() => createStyles(theme), [theme]);

  const handleSelect = (id: ThemePalette['id']) => {
    Haptics.selectionAsync().catch(() => {});
    setThemeId(id);
  };

  return (
    <Modal
      visible={pickerVisible}
      transparent
      animationType="fade"
      onRequestClose={closeThemePicker}
    >
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={styles.headerText}>
              <Text style={styles.title}>Appearance & Themes</Text>
              <Text style={styles.subtitle}>
                Switch instantly between light and dark palettes
              </Text>
            </View>
            <TouchableOpacity
              style={styles.closeBtn}
              onPress={closeThemePicker}
              accessibilityLabel="Close theme picker"
            >
              <X size={19} color={theme.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.grid}
          >
            {THEME_LIST.map((item) => {
              const selected = item.id === themeId;
              return (
                <TouchableOpacity
                  key={item.id}
                  style={[
                    styles.card,
                    {
                      backgroundColor: item.surface,
                      borderColor: selected ? theme.accent : item.borderStrong,
                      borderWidth: selected ? 2 : 1,
                    },
                  ]}
                  onPress={() => handleSelect(item.id)}
                  activeOpacity={0.82}
                  accessibilityLabel={`Select ${item.name} theme`}
                >
                  {/* Mini preview strip */}
                  <View
                    style={[
                      styles.swatchStrip,
                      { backgroundColor: item.bg, borderColor: item.border },
                    ]}
                  >
                    <View
                      style={[
                        styles.swatchDot,
                        { backgroundColor: item.surfaceElevated },
                      ]}
                    />
                    <View
                      style={[
                        styles.swatchDot,
                        { backgroundColor: item.textPrimary },
                      ]}
                    />
                    <View
                      style={[
                        styles.swatchDotAccent,
                        { backgroundColor: item.accent },
                      ]}
                    />
                  </View>

                  <View style={styles.cardTopRow}>
                    <View style={styles.nameRow}>
                      {item.isDark ? (
                        <Moon size={13} color={item.textSecondary} />
                      ) : (
                        <Sun size={13} color={item.accent} />
                      )}
                      <Text
                        style={[styles.cardName, { color: item.textPrimary }]}
                        numberOfLines={1}
                      >
                        {item.name}
                      </Text>
                    </View>

                    {selected ? (
                      <View
                        style={[
                          styles.checkBadge,
                          { backgroundColor: item.accent },
                        ]}
                      >
                        <Check size={12} color={item.accentText} />
                      </View>
                    ) : null}
                  </View>

                  <Text
                    style={[styles.cardDesc, { color: item.textSecondary }]}
                    numberOfLines={2}
                  >
                    {item.description}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <TouchableOpacity style={styles.doneBtn} onPress={closeThemePicker}>
            <Text style={styles.doneBtnText}>Done</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const createStyles = (theme: ThemePalette) =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: theme.overlay,
      justifyContent: 'center',
      alignItems: 'center',
      padding: 18,
    },
    sheet: {
      width: '100%',
      maxWidth: 520,
      maxHeight: '84%',
      backgroundColor: theme.surface,
      borderRadius: 24,
      borderWidth: 1,
      borderColor: theme.borderStrong,
      padding: 20,
      gap: 16,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: 12,
    },
    headerText: {
      flex: 1,
      gap: 3,
    },
    title: {
      fontSize: 18,
      fontWeight: '700',
      color: theme.textPrimary,
    },
    subtitle: {
      fontSize: 13,
      color: theme.textSecondary,
    },
    closeBtn: {
      width: 36,
      height: 36,
      borderRadius: 11,
      backgroundColor: theme.surfaceElevated,
      borderWidth: 1,
      borderColor: theme.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    grid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      gap: 12,
      paddingVertical: 2,
    },
    card: {
      width: '48%',
      borderRadius: 16,
      padding: 13,
      gap: 9,
    },
    swatchStrip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 10,
      paddingVertical: 9,
      borderRadius: 10,
      borderWidth: 1,
    },
    swatchDot: {
      width: 14,
      height: 14,
      borderRadius: 7,
    },
    swatchDotAccent: {
      width: 24,
      height: 14,
      borderRadius: 7,
      marginLeft: 'auto',
    },
    cardTopRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 6,
    },
    nameRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      flex: 1,
    },
    cardName: {
      fontSize: 14,
      fontWeight: '700',
      flexShrink: 1,
    },
    checkBadge: {
      width: 20,
      height: 20,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
    },
    cardDesc: {
      fontSize: 12,
      lineHeight: 16,
    },
    doneBtn: {
      height: 46,
      borderRadius: 13,
      backgroundColor: theme.accent,
      alignItems: 'center',
      justifyContent: 'center',
    },
    doneBtnText: {
      fontSize: 14,
      fontWeight: '700',
      color: theme.accentText,
    },
  });
