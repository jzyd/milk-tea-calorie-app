import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, Pressable, ScrollView, RefreshControl } from 'react-native';
import { Icon } from '@/components/Icon';
import dayjs from 'dayjs';
import { Screen } from '@/components/Screen';
import { Spinner, Dialog, Button } from '@/heroui';
import { useAuth } from '@/contexts/AuthContext';
import { getSupabaseClient } from '@/lib/supabase';
import type { TeaRecord } from '@/lib/types';
import { toDateKey } from '@/lib/types';


const WEEK_LABELS = ['日', '一', '二', '三', '四', '五', '六'];

interface DayAggregation {
  totalCalories: number;
  totalCups: number;
  recordCount: number;
}

export default function SummaryScreen() {
  const { isAuthenticated } = useAuth();

  const [currentMonth, setCurrentMonth] = useState(() => dayjs().startOf('month'));
  const [records, setRecords] = useState<TeaRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedDate, setSelectedDate] = useState<string>(() => toDateKey(new Date()));
  const [deletingRecord, setDeletingRecord] = useState<TeaRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const monthStart = currentMonth.startOf('month').format('YYYY-MM-DD');
  const monthEnd = currentMonth.endOf('month').format('YYYY-MM-DD');

  const loadRecords = useCallback(async () => {
    try {
      const supabase = getSupabaseClient();
      const { data, error } = await supabase
        .from('tea_records')
        .select('*')
        .gte('record_date', monthStart)
        .lte('record_date', monthEnd)
        .order('created_at', { ascending: false });
      if (error) {
        console.error('Failed to load records:', error);
        return;
      }
      setRecords((data ?? []) as TeaRecord[]);
    } catch (err) {
      console.error('loadRecords failed:', err);
    } finally {
      setLoading(false);
    }
  }, [monthStart, monthEnd]);

  useEffect(() => {
    if (!isAuthenticated) return;
    loadRecords();
  }, [isAuthenticated, loadRecords]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadRecords();
    setRefreshing(false);
  }, [loadRecords]);

  // 按日聚合
  const byDate = useMemo(() => {
    const map = new Map<string, DayAggregation>();
    for (const record of records) {
      const entry = map.get(record.record_date) ?? {
        totalCalories: 0,
        totalCups: 0,
        recordCount: 0,
      };
      entry.totalCalories += record.calories * record.quantity;
      entry.totalCups += record.quantity;
      entry.recordCount += 1;
      map.set(record.record_date, entry);
    }
    return map;
  }, [records]);

  // 月汇总
  const monthSummary = useMemo(() => {
    let totalCalories = 0;
    let totalCups = 0;
    let recordedDays = 0;
    let bestDay: { date: string; calories: number } | null = null;
    for (const [date, agg] of byDate) {
      totalCalories += agg.totalCalories;
      totalCups += agg.totalCups;
      recordedDays += 1;
      if (!bestDay || agg.totalCalories > bestDay.calories) {
        bestDay = { date, calories: agg.totalCalories };
      }
    }
    return {
      totalCalories,
      totalCups,
      recordedDays,
      avgPerRecordedDay: recordedDays > 0 ? Math.round(totalCalories / recordedDays) : 0,
      bestDay,
    };
  }, [byDate]);

  // 日历网格（含当月前后补位空格）
  const calendarCells = useMemo(() => {
    const firstDay = currentMonth.startOf('month');
    const daysInMonth = currentMonth.daysInMonth();
    const leadingBlanks = firstDay.day();
    const cells: Array<{ dateKey: string; dayNumber: number; isToday: boolean } | null> = [];
    for (let i = 0; i < leadingBlanks; i++) {
      cells.push(null);
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const date = currentMonth.date(d);
      cells.push({
        dateKey: date.format('YYYY-MM-DD'),
        dayNumber: d,
        isToday: date.isSame(dayjs(), 'day'),
      });
    }
    return cells;
  }, [currentMonth]);

  const selectedDayRecords = useMemo(
    () => records.filter((r) => r.record_date === selectedDate),
    [records, selectedDate]
  );

  const handleDeleteRecord = async () => {
    if (!deletingRecord) return;
    setDeleting(true);
    try {
      const supabase = getSupabaseClient();
      const { error } = await supabase.from('tea_records').delete().eq('id', deletingRecord.id);
      if (error) {
        console.error('Failed to delete record:', error);
        return;
      }
      setDeletingRecord(null);
      await loadRecords();
    } catch (err) {
      console.error('handleDeleteRecord failed:', err);
    } finally {
      setDeleting(false);
    }
  };

  const selectedAgg = byDate.get(selectedDate);

  return (
    <Screen safeAreaEdges={['top', 'left', 'right']}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 32 }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#9ca3af" />
        }
      >
        <View className="px-4 pt-1 pb-4 flex-row items-center justify-between">
          <Text className="text-foreground text-2xl font-bold">热量汇总</Text>
        </View>

        {/* 月份切换 */}
        <View className="mx-4 flex-row items-center justify-between rounded-2xl border border-border bg-card px-2 py-2">
          <Pressable
            className="p-2"
            onPress={() => setCurrentMonth((m) => m.subtract(1, 'month'))}
          >
            <Icon name="chevron-back" size={20} colorKey="foreground" />
          </Pressable>
          <Text className="text-foreground text-base font-semibold">
            {currentMonth.format('YYYY年M月')}
          </Text>
          <Pressable
            className="p-2"
            onPress={() => setCurrentMonth((m) => m.add(1, 'month'))}
          >
            <Icon name="chevron-forward" size={20} colorKey="foreground" />
          </Pressable>
        </View>

        {/* 月汇总统计 */}
        <View className="mx-4 mt-3 rounded-2xl bg-accent-soft px-5 py-4">
          <View className="flex-row items-center">
            <View className="flex-1">
              <Text className="text-muted text-xs">本月总热量</Text>
              <View className="flex-row items-baseline gap-1 mt-1">
                <Text className="text-accent text-2xl font-bold">{monthSummary.totalCalories}</Text>
                <Text className="text-muted text-xs">kcal</Text>
              </View>
            </View>
            <View className="flex-1">
              <Text className="text-muted text-xs">本月杯数</Text>
              <View className="flex-row items-baseline gap-1 mt-1">
                <Text className="text-foreground text-2xl font-bold">{monthSummary.totalCups}</Text>
                <Text className="text-muted text-xs">杯</Text>
              </View>
            </View>
            <View className="flex-1">
              <Text className="text-muted text-xs">记录天数</Text>
              <View className="flex-row items-baseline gap-1 mt-1">
                <Text className="text-foreground text-2xl font-bold">{monthSummary.recordedDays}</Text>
                <Text className="text-muted text-xs">天</Text>
              </View>
            </View>
          </View>
          {monthSummary.recordedDays > 0 ? (
            <View className="flex-row items-center justify-between mt-3 pt-3 border-t border-border/60">
              <Text className="text-muted text-xs">
                记录日均 {monthSummary.avgPerRecordedDay} kcal
              </Text>
              <Text className="text-muted text-xs">
                最高单日 {monthSummary.bestDay?.date.slice(5)} · {monthSummary.bestDay?.calories} kcal
              </Text>
            </View>
          ) : null}
        </View>

        {/* 日历 */}
        <View className="mx-4 mt-4 rounded-2xl border border-border bg-card px-3 py-4">
          <View className="flex-row">
            {WEEK_LABELS.map((label) => (
              <View key={label} className="flex-1 items-center">
                <Text className="text-muted text-xs font-medium">{label}</Text>
              </View>
            ))}
          </View>
          <View className="flex-row flex-wrap mt-2">
            {calendarCells.map((cell, index) => {
              if (!cell) {
                return <View key={`blank-${index}`} className="w-[14.28%] h-16" />;
              }
              const agg = byDate.get(cell.dateKey);
              const isSelected = cell.dateKey === selectedDate;
              return (
                <Pressable
                  key={cell.dateKey}
                  className="w-[14.28%] h-16 items-center justify-start pt-1.5"
                  onPress={() => setSelectedDate(cell.dateKey)}
                >
                  <View
                    className={`w-8 h-8 rounded-full items-center justify-center ${
                      isSelected ? 'bg-accent' : cell.isToday ? 'bg-accent-soft' : ''
                    }`}
                  >
                    <Text
                      className={`text-sm font-medium ${
                        isSelected
                          ? 'text-primary-foreground'
                          : cell.isToday
                            ? 'text-accent'
                            : 'text-foreground'
                      }`}
                    >
                      {cell.dayNumber}
                    </Text>
                  </View>
                  {agg ? (
                    <View className="items-center mt-0.5">
                      <Text className="text-accent text-[10px] font-semibold">
                        {agg.totalCalories}
                      </Text>
                      <View className="w-1 h-1 rounded-full bg-accent mt-0.5" />
                    </View>
                  ) : (
                    <Text className="text-muted-foreground/40 text-[10px] mt-0.5">·</Text>
                  )}
                </Pressable>
              );
            })}
          </View>
          <View className="flex-row items-center justify-center gap-4 mt-2 pt-3 border-t border-border/60">
            <View className="flex-row items-center gap-1.5">
              <View className="w-2 h-2 rounded-full bg-accent" />
              <Text className="text-muted text-[11px]">有记录的日子</Text>
            </View>
            <View className="flex-row items-center gap-1.5">
              <View className="w-2 h-2 rounded-full border border-accent" />
              <Text className="text-muted text-[11px]">今天</Text>
            </View>
          </View>
        </View>

        {/* 选中日期记录 */}
        <View className="px-4 mt-5">
          <View className="flex-row items-center justify-between">
            <Text className="text-foreground text-base font-semibold">
              {dayjs(selectedDate).format('M月D日')} 的记录
            </Text>
            {selectedAgg ? (
              <Text className="text-accent text-sm font-semibold">
                共 {selectedAgg.totalCalories} kcal · {selectedAgg.totalCups} 杯
              </Text>
            ) : null}
          </View>

          {loading ? (
            <View className="items-center py-10">
              <Spinner size="md" />
            </View>
          ) : selectedDayRecords.length === 0 ? (
            <View className="items-center py-10">
              <Text className="text-4xl mb-2">🧋</Text>
              <Text className="text-muted text-sm">这一天还没有奶茶记录</Text>
            </View>
          ) : (
            <View className="mt-3 gap-2.5">
              {selectedDayRecords.map((record) => (
                <View
                  key={record.id}
                  className="flex-row items-center rounded-2xl border border-border bg-card px-4 py-3"
                >
                  <Text className="text-2xl">{record.emoji}</Text>
                  <View className="flex-1 mx-3">
                    <Text className="text-foreground text-sm font-semibold" numberOfLines={1}>
                      {record.product_name}
                    </Text>
                    <Text className="text-muted text-xs mt-0.5">
                      {record.brand ? `${record.brand} · ` : ''}
                      {dayjs(record.created_at).format('HH:mm')}
                    </Text>
                  </View>
                  <View className="items-end mr-3">
                    <Text className="text-accent text-sm font-bold">
                      {record.calories * record.quantity} kcal
                    </Text>
                    <Text className="text-muted text-[11px]">
                      {record.calories} × {record.quantity}
                    </Text>
                  </View>
                  <Pressable
                    className="p-1.5"
                    onPress={() => setDeletingRecord(record)}
                  >
                    <Icon name="trash-outline" size={18} colorKey="danger" />
                  </Pressable>
                </View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>

      {/* 删除确认 */}
      <Dialog
        isOpen={!!deletingRecord}
        onOpenChange={(open: boolean) => {
          if (!open) setDeletingRecord(null);
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay />
          <Dialog.Content>
            <Dialog.Title>删除这条记录？</Dialog.Title>
            <Dialog.Description>
              {deletingRecord
                ? `${deletingRecord.product_name}（${deletingRecord.calories * deletingRecord.quantity} kcal）将从${dayjs(deletingRecord.record_date).format('M月D日')}的记录中移除。`
                : ''}
            </Dialog.Description>
            <View className="flex-row gap-3 mt-5">
              <Button variant="outline" className="flex-1" onPress={() => setDeletingRecord(null)}>
                <Button.Label>取消</Button.Label>
              </Button>
              <Button variant="danger" className="flex-1" onPress={handleDeleteRecord} isDisabled={deleting}>
                <Button.Label>{deleting ? '删除中…' : '删除'}</Button.Label>
              </Button>
            </View>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog>
    </Screen>
  );
}
