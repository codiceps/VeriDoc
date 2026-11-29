import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';

const MONTH_NAMES = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
] as const;

const WEEKDAYS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'] as const;

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

/** Konversi "YYYY-MM-DD" → "DD/MM/YYYY" untuk tampilan input tanggal. */
export function formatIsoToDisplay(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

function parseIsoDate(iso: string): { year: number; month: number; day: number } | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const year = Number(iso.slice(0, 4));
  const month = Number(iso.slice(5, 7)) - 1; // 0-indexed
  const day = Number(iso.slice(8, 10));
  if (month < 0 || month > 11 || day < 1 || day > 31) return null;
  return { year, month, day };
}

function toIsoDate(year: number, month: number, day: number): string {
  return `${year}-${pad2(month + 1)}-${pad2(day)}`;
}

// ── Dropdown Picker (Program Studi, Semester, dll.) ──────────────────────────

type SelectFieldProps = {
  testID?: string;
  label: string;
  placeholder?: string;
  value: string;
  options: readonly string[];
  hasError?: boolean;
  onChange: (value: string) => void;
};

export function SelectField({
  testID,
  label,
  placeholder = 'Pilih',
  value,
  options,
  hasError,
  onChange,
}: SelectFieldProps) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const [open, setOpen] = useState(false);

  return (
    <>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={() => setOpen(true)}
        style={({ pressed }) => [
          styles.trigger,
          hasError && styles.triggerError,
          pressed && styles.triggerPressed,
        ]}>
        <Text
          style={[
            styles.triggerText,
            !value && { color: colors.text.muted },
          ]}
          numberOfLines={1}>
          {value || placeholder}
        </Text>
        <Ionicons name="chevron-down" size={18} color={colors.text.secondary} />
      </Pressable>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.overlay} onPress={() => setOpen(false)}>
          <Pressable style={styles.dialogCard} onPress={() => {}}>
            <View style={styles.dialogHeader}>
              <Text style={styles.dialogTitle}>{label}</Text>
              <Pressable
                hitSlop={10}
                onPress={() => setOpen(false)}
                style={styles.closeBtn}>
                <Ionicons name="close" size={18} color={colors.text.secondary} />
              </Pressable>
            </View>

            <ScrollView style={styles.optionList} bounces={false}>
              {options.map((opt) => {
                const selected = value === opt;
                return (
                  <Pressable
                    key={opt}
                    testID={testID ? `${testID}-opt-${opt}` : undefined}
                    onPress={() => {
                      onChange(opt);
                      setOpen(false);
                    }}
                    style={({ pressed }) => [
                      styles.optionRow,
                      selected && styles.optionRowSelected,
                      pressed && styles.optionRowPressed,
                    ]}>
                    <Text
                      style={[
                        styles.optionText,
                        selected && { color: colors.primary, fontWeight: '700' },
                      ]}>
                      {opt}
                    </Text>
                    {selected ? (
                      <Ionicons name="checkmark" size={18} color={colors.primary} />
                    ) : null}
                  </Pressable>
                );
              })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

// ── Calendar Date Picker (Tanggal Lulus, dll.) ───────────────────────────────

type DatePickerFieldProps = {
  testID?: string;
  label: string;
  placeholder?: string;
  value: string;
  hasError?: boolean;
  onChange: (isoDate: string) => void;
};

type CalendarCell = {
  key: string;
  year: number;
  month: number;
  day: number;
  inCurrentMonth: boolean;
};

export function DatePickerField({
  testID,
  label,
  placeholder = 'dd/mm/yyyy',
  value,
  hasError,
  onChange,
}: DatePickerFieldProps) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);

  const today = useMemo(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth(), day: now.getDate() };
  }, []);

  const parsedValue = useMemo(() => parseIsoDate(value), [value]);

  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState(parsedValue?.year ?? today.year);
  const [viewMonth, setViewMonth] = useState(parsedValue?.month ?? today.month);
  const [pickingYear, setPickingYear] = useState(false);

  const openPicker = () => {
    const base = parseIsoDate(value) ?? today;
    setViewYear(base.year);
    setViewMonth(base.month);
    setPickingYear(false);
    setOpen(true);
  };

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const calendarCells = useMemo<CalendarCell[]>(() => {
    const firstWeekday = new Date(viewYear, viewMonth, 1).getDay(); // 0=Sun..6=Sat
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const prevMonthYear = viewMonth === 0 ? viewYear - 1 : viewYear;
    const prevMonth = viewMonth === 0 ? 11 : viewMonth - 1;
    const daysInPrevMonth = new Date(prevMonthYear, prevMonth + 1, 0).getDate();
    const nextMonthYear = viewMonth === 11 ? viewYear + 1 : viewYear;
    const nextMonth = viewMonth === 11 ? 0 : viewMonth + 1;

    const cells: CalendarCell[] = [];

    for (let i = firstWeekday - 1; i >= 0; i--) {
      const d = daysInPrevMonth - i;
      cells.push({
        key: `p-${prevMonthYear}-${prevMonth}-${d}`,
        year: prevMonthYear,
        month: prevMonth,
        day: d,
        inCurrentMonth: false,
      });
    }

    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({
        key: `c-${viewYear}-${viewMonth}-${d}`,
        year: viewYear,
        month: viewMonth,
        day: d,
        inCurrentMonth: true,
      });
    }

    const totalCells = cells.length <= 35 ? 35 : 42;
    for (let d = 1; cells.length < totalCells; d++) {
      cells.push({
        key: `n-${nextMonthYear}-${nextMonth}-${d}`,
        year: nextMonthYear,
        month: nextMonth,
        day: d,
        inCurrentMonth: false,
      });
    }

    return cells;
  }, [viewYear, viewMonth]);

  const yearList = useMemo(() => {
    const years: number[] = [];
    for (let y = today.year + 2; y >= today.year - 20; y--) {
      years.push(y);
    }
    return years;
  }, [today.year]);

  const displayText = value ? formatIsoToDisplay(value) : '';

  return (
    <>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={openPicker}
        style={({ pressed }) => [
          styles.trigger,
          hasError && styles.triggerError,
          pressed && styles.triggerPressed,
        ]}>
        <Text
          style={[
            styles.triggerText,
            !displayText && { color: colors.text.muted },
          ]}
          numberOfLines={1}>
          {displayText || placeholder}
        </Text>
        <Ionicons name="calendar-outline" size={18} color={colors.text.secondary} />
      </Pressable>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.overlay} onPress={() => setOpen(false)}>
          <Pressable style={styles.dialogCard} onPress={() => {}}>
            {/* Header bulan & tahun + navigasi */}
            <View style={styles.calHeader}>
              <Pressable
                onPress={() => setPickingYear((p) => !p)}
                style={({ pressed }) => [styles.monthYearBtn, pressed && { opacity: 0.7 }]}>
                <Text style={styles.monthYearText}>
                  {MONTH_NAMES[viewMonth]} {viewYear}
                </Text>
                <Ionicons
                  name={pickingYear ? 'caret-up' : 'caret-down'}
                  size={13}
                  color={colors.text.primary}
                />
              </Pressable>

              {!pickingYear ? (
                <View style={styles.navArrows}>
                  <Pressable
                    hitSlop={8}
                    onPress={goPrevMonth}
                    accessibilityLabel="Bulan sebelumnya"
                    style={({ pressed }) => [styles.navArrowBtn, pressed && styles.navArrowPressed]}>
                    <Ionicons name="chevron-back" size={18} color={colors.text.primary} />
                  </Pressable>
                  <Pressable
                    hitSlop={8}
                    onPress={goNextMonth}
                    accessibilityLabel="Bulan berikutnya"
                    style={({ pressed }) => [styles.navArrowBtn, pressed && styles.navArrowPressed]}>
                    <Ionicons name="chevron-forward" size={18} color={colors.text.primary} />
                  </Pressable>
                </View>
              ) : null}
            </View>

            {pickingYear ? (
              <ScrollView style={styles.yearScroll} contentContainerStyle={styles.yearGrid}>
                {yearList.map((yr) => {
                  const active = yr === viewYear;
                  return (
                    <Pressable
                      key={yr}
                      onPress={() => {
                        setViewYear(yr);
                        setPickingYear(false);
                      }}
                      style={[
                        styles.yearPill,
                        active && { backgroundColor: colors.primary },
                      ]}>
                      <Text
                        style={[
                          styles.yearPillText,
                          active && { color: colors.onBrand, fontWeight: '700' },
                        ]}>
                        {yr}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            ) : (
              <View style={styles.calBody}>
                {/* Baris nama hari */}
                <View style={styles.weekRow}>
                  {WEEKDAYS.map((wd) => (
                    <Text key={wd} style={styles.weekdayLabel}>
                      {wd}
                    </Text>
                  ))}
                </View>

                {/* Grid tanggal */}
                <View style={styles.daysGrid}>
                  {calendarCells.map((cell) => {
                    const isSelected =
                      parsedValue !== null &&
                      parsedValue.year === cell.year &&
                      parsedValue.month === cell.month &&
                      parsedValue.day === cell.day;
                    const isToday =
                      today.year === cell.year &&
                      today.month === cell.month &&
                      today.day === cell.day;

                    return (
                      <Pressable
                        key={cell.key}
                        onPress={() => {
                          onChange(toIsoDate(cell.year, cell.month, cell.day));
                          setOpen(false);
                        }}
                        style={({ pressed }) => [
                          styles.dayCell,
                          isSelected && { backgroundColor: colors.primary },
                          !isSelected && isToday && styles.dayCellToday,
                          pressed && !isSelected && { backgroundColor: colors.surface3 },
                        ]}>
                        <Text
                          style={[
                            styles.dayText,
                            !cell.inCurrentMonth && { color: colors.text.subtle, opacity: 0.55 },
                            isSelected && { color: colors.onBrand, fontWeight: '700' },
                            !isSelected && isToday && { color: colors.primary, fontWeight: '700' },
                          ]}>
                          {cell.day}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            )}

            {/* Footer: Bersihkan & Hari Ini */}
            <View style={styles.calFooter}>
              <Pressable
                onPress={() => {
                  onChange('');
                  setOpen(false);
                }}
                style={({ pressed }) => [styles.calFooterBtn, pressed && { opacity: 0.7 }]}>
                <Text style={[styles.calFooterText, { color: colors.text.secondary }]}>
                  Bersihkan
                </Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  onChange(toIsoDate(today.year, today.month, today.day));
                  setOpen(false);
                }}
                style={({ pressed }) => [styles.calFooterBtn, pressed && { opacity: 0.7 }]}>
                <Text style={[styles.calFooterText, { color: colors.primary, fontWeight: '700' }]}>
                  Hari Ini
                </Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const makeStyles = (colors: typeof import('@/constants/theme').colors) =>
  StyleSheet.create({
    trigger: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.line2,
      borderRadius: 12,
      paddingHorizontal: 14,
      minHeight: 46,
      gap: 8,
    },
    triggerError: {
      borderColor: colors.danger,
    },
    triggerPressed: {
      backgroundColor: colors.surface2,
    },
    triggerText: {
      flex: 1,
      fontSize: 14,
      color: colors.text.primary,
    },
    overlay: {
      flex: 1,
      backgroundColor: 'rgba(10, 18, 32, 0.55)',
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: 16,
    },
    dialogCard: {
      width: '100%',
      maxWidth: 360,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.line,
      borderRadius: 24,
      overflow: 'hidden',
      shadowColor: '#19221b',
      shadowOffset: { width: 0, height: 12 },
      shadowOpacity: 0.22,
      shadowRadius: 24,
      elevation: 12,
    },
    dialogHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 20,
      paddingVertical: 16,
      borderBottomWidth: 1,
      borderBottomColor: colors.line,
    },
    dialogTitle: {
      fontSize: 16,
      fontWeight: '700',
      color: colors.text.primary,
    },
    closeBtn: {
      width: 30,
      height: 30,
      borderRadius: 15,
      backgroundColor: colors.surface3,
      alignItems: 'center',
      justifyContent: 'center',
    },
    optionList: {
      maxHeight: 340,
      paddingVertical: 6,
    },
    optionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 20,
      paddingVertical: 14,
    },
    optionRowSelected: {
      backgroundColor: colors.primarySoft,
    },
    optionRowPressed: {
      backgroundColor: colors.surface2,
    },
    optionText: {
      fontSize: 15,
      fontWeight: '500',
      color: colors.text.primary,
    },
    // Calendar styles
    calHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 18,
      paddingVertical: 14,
      borderBottomWidth: 1,
      borderBottomColor: colors.line,
    },
    monthYearBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingVertical: 4,
      paddingHorizontal: 6,
      borderRadius: 8,
    },
    monthYearText: {
      fontSize: 15,
      fontWeight: '700',
      color: colors.text.primary,
    },
    navArrows: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    navArrowBtn: {
      width: 34,
      height: 34,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.surface3,
    },
    navArrowPressed: {
      opacity: 0.7,
    },
    calBody: {
      paddingHorizontal: 12,
      paddingTop: 12,
      paddingBottom: 8,
    },
    weekRow: {
      flexDirection: 'row',
      marginBottom: 6,
    },
    weekdayLabel: {
      flex: 1,
      textAlign: 'center',
      fontSize: 12,
      fontWeight: '600',
      color: colors.text.subtle,
    },
    daysGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
    },
    dayCell: {
      width: '14.2857%',
      aspectRatio: 1,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 10,
    },
    dayCellToday: {
      borderWidth: 1,
      borderColor: colors.primary,
    },
    dayText: {
      fontSize: 13.5,
      fontWeight: '500',
      color: colors.text.primary,
    },
    yearScroll: {
      maxHeight: 260,
    },
    yearGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      padding: 14,
      gap: 8,
    },
    yearPill: {
      width: '30.5%',
      paddingVertical: 10,
      borderRadius: 10,
      alignItems: 'center',
      backgroundColor: colors.surface2,
    },
    yearPillText: {
      fontSize: 14,
      fontWeight: '500',
      color: colors.text.primary,
    },
    calFooter: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 20,
      paddingVertical: 12,
      borderTopWidth: 1,
      borderTopColor: colors.line,
      backgroundColor: colors.surface2,
    },
    calFooterBtn: {
      paddingVertical: 6,
      paddingHorizontal: 8,
    },
    calFooterText: {
      fontSize: 13.5,
      fontWeight: '600',
    },
  });
