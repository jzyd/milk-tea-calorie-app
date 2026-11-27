import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  FlatList,
  ScrollView,
  RefreshControl,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '@/components/Icon';
import dayjs from 'dayjs';
import { Screen } from '@/components/Screen';
import { Button, BottomSheet, Spinner, Chip } from '@/heroui';
import { useAuth } from '@/contexts/AuthContext';
import { getSupabaseClient } from '@/lib/supabase';
import type { MilkTeaProduct, MilkTeaTopping, TeaRecord } from '@/lib/types';
import { toDateKey } from '@/lib/types';

interface TodaySummary {
  totalCalories: number;
  totalCups: number;
}

/** 通用搜索框：带放大镜图标与一键清除 */
function SearchField({
  value,
  onChangeText,
  placeholder,
}: {
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
}) {
  return (
    <View className="flex-row items-center rounded-xl border border-border bg-field px-3 h-10">
      <Icon name="search" size={16} colorKey="muted" />
      <TextInput
        className="flex-1 text-foreground text-sm px-2"
        placeholder={placeholder}
        placeholderTextColor="#9ca3af"
        value={value}
        onChangeText={onChangeText}
        returnKeyType="search"
      />
      {value ? (
        <Pressable onPress={() => onChangeText('')} hitSlop={8}>
          <Icon name="close-circle" size={15} colorKey="muted" />
        </Pressable>
      ) : null}
    </View>
  );
}

/** 区域标题 */
function SectionLabel({ icon, text }: { icon: React.ComponentProps<typeof Icon>['name']; text: string }) {
  return (
    <View className="flex-row items-center gap-1.5 mb-2">
      <Icon name={icon} size={14} colorKey="accent" />
      <Text className="text-foreground text-sm font-semibold">{text}</Text>
    </View>
  );
}

export default function SelectScreen() {
  const insets = useSafeAreaInsets();
  const { isAuthenticated } = useAuth();

  const [products, setProducts] = useState<MilkTeaProduct[]>([]);
  const [toppings, setToppings] = useState<MilkTeaTopping[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // 区域一：直接搜索（作用于主列表）
  const [searchText, setSearchText] = useState('');
  const [activeBrand, setActiveBrand] = useState<string>('全部');

  // 区域二：三个搜索框
  const [brandSearchText, setBrandSearchText] = useState('');
  const [teaSearchText, setTeaSearchText] = useState('');
  const [toppingSearchText, setToppingSearchText] = useState('');

  const [todaySummary, setTodaySummary] = useState<TodaySummary>({ totalCalories: 0, totalCups: 0 });

  const [selectedProduct, setSelectedProduct] = useState<MilkTeaProduct | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [adding, setAdding] = useState(false);
  const [addSuccess, setAddSuccess] = useState(false);

  const brands = useMemo(() => {
    const set = new Set(products.map((p) => p.brand));
    return ['全部', ...Array.from(set).sort()];
  }, [products]);

  // 区域一：直接搜索 + 品牌筛选 → 主列表
  const filteredProducts = useMemo(() => {
    const keyword = searchText.trim().toLowerCase();
    return products.filter((p) => {
      const brandMatch = activeBrand === '全部' || p.brand === activeBrand;
      const keywordMatch =
        !keyword ||
        p.name.toLowerCase().includes(keyword) ||
        p.brand.toLowerCase().includes(keyword);
      return brandMatch && keywordMatch;
    });
  }, [products, activeBrand, searchText]);

  // 区域二 - 搜索框 1：品牌搜索
  const matchedBrands = useMemo(() => {
    const keyword = brandSearchText.trim().toLowerCase();
    if (!keyword) return [];
    return brands.filter((b) => b !== '全部' && b.toLowerCase().includes(keyword));
  }, [brands, brandSearchText]);

  // 区域二 - 搜索框 2：奶茶热量搜索（限定当前品牌）
  const teaSearchResults = useMemo(() => {
    const keyword = teaSearchText.trim().toLowerCase();
    if (!keyword) return [];
    return products
      .filter((p) => {
        const brandMatch = activeBrand === '全部' || p.brand === activeBrand;
        const keywordMatch =
          p.name.toLowerCase().includes(keyword) || p.brand.toLowerCase().includes(keyword);
        return brandMatch && keywordMatch;
      })
      .slice(0, 6);
  }, [products, activeBrand, teaSearchText]);

  // 区域二 - 搜索框 3：小料热量搜索
  const matchedToppings = useMemo(() => {
    const keyword = toppingSearchText.trim().toLowerCase();
    const list = toppings.filter(
      (t) => !keyword || t.name.toLowerCase().includes(keyword)
    );
    return keyword ? list : list.slice(0, 8);
  }, [toppings, toppingSearchText]);

  const loadTodaySummary = useCallback(async () => {
    try {
      const supabase = getSupabaseClient();
      const today = toDateKey(new Date());
      const { data, error } = await supabase
        .from('tea_records')
        .select('calories, quantity')
        .eq('record_date', today);
      if (error) {
        console.error('Failed to load today records:', error);
        return;
      }
      const rows = (data ?? []) as Array<{ calories: number; quantity: number }>;
      setTodaySummary({
        totalCalories: rows.reduce((sum, r) => sum + r.calories * r.quantity, 0),
        totalCups: rows.reduce((sum, r) => sum + r.quantity, 0),
      });
    } catch (err) {
      console.error('loadTodaySummary failed:', err);
    }
  }, []);

  const loadProducts = useCallback(async () => {
    try {
      const supabase = getSupabaseClient();
      const { data, error } = await supabase
        .from('milk_tea_products')
        .select('id, name, brand, calories, emoji, description, is_active')
        .eq('is_active', true)
        .order('brand', { ascending: true })
        .order('calories', { ascending: true });
      if (error) {
        console.error('Failed to load products:', error);
        return;
      }
      setProducts((data ?? []) as MilkTeaProduct[]);
    } catch (err) {
      console.error('loadProducts failed:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadToppings = useCallback(async () => {
    try {
      const supabase = getSupabaseClient();
      const { data, error } = await supabase
        .from('milk_tea_toppings')
        .select('id, name, calories, unit, emoji, description, is_active')
        .eq('is_active', true)
        .order('calories', { ascending: false });
      if (error) {
        console.error('Failed to load toppings:', error);
        return;
      }
      setToppings((data ?? []) as MilkTeaTopping[]);
    } catch (err) {
      console.error('loadToppings failed:', err);
    }
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return;
    loadProducts();
    loadToppings();
    loadTodaySummary();
  }, [isAuthenticated, loadProducts, loadToppings, loadTodaySummary]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([loadProducts(), loadToppings(), loadTodaySummary()]);
    setRefreshing(false);
  }, [loadProducts, loadToppings, loadTodaySummary]);

  const openProductSheet = (product: MilkTeaProduct) => {
    setSelectedProduct(product);
    setQuantity(1);
    setAddSuccess(false);
  };

  const handleAddRecord = async () => {
    if (!selectedProduct) return;
    setAdding(true);
    try {
      const supabase = getSupabaseClient();
      const { error } = await supabase.from('tea_records').insert({
        product_id: selectedProduct.id,
        product_name: selectedProduct.name,
        brand: selectedProduct.brand,
        emoji: selectedProduct.emoji,
        calories: selectedProduct.calories,
        quantity,
        record_date: toDateKey(new Date()),
      });
      if (error) {
        console.error('Failed to add record:', error);
        setAddSuccess(false);
        return;
      }
      setAddSuccess(true);
      await loadTodaySummary();
      setTimeout(() => {
        setSelectedProduct(null);
        setAddSuccess(false);
      }, 700);
    } catch (err) {
      console.error('handleAddRecord failed:', err);
    } finally {
      setAdding(false);
    }
  };

  const handleSelectBrand = (brand: string) => {
    setActiveBrand(brand);
    setBrandSearchText('');
    setTeaSearchText('');
  };

  const renderProduct = ({ item }: { item: MilkTeaProduct }) => (
    <Pressable
      className="flex-1 mx-1.5 mb-3 rounded-2xl border border-border bg-card p-4"
      onPress={() => openProductSheet(item)}
    >
      <View className="items-center">
        <Text className="text-4xl mb-2">{item.emoji}</Text>
        <Text className="text-foreground text-sm font-semibold text-center" numberOfLines={1}>
          {item.name}
        </Text>
        <Text className="text-muted text-xs mt-0.5" numberOfLines={1}>
          {item.brand}
        </Text>
      </View>
      <View className="flex-row items-center justify-center gap-1 mt-2.5">
        <Text className="text-accent text-lg font-bold">{item.calories}</Text>
        <Text className="text-muted text-xs">kcal/杯</Text>
      </View>
    </Pressable>
  );

  const listHeader = (
    <View>
      <View className="px-4 pt-1">
        <Text className="text-foreground text-2xl font-bold">选择奶茶</Text>
      </View>

      {/* 区域一：直接搜索 */}
      <View className="px-4 mt-4">
        <SectionLabel icon="search" text="直接搜索" />
        <SearchField
          value={searchText}
          onChangeText={setSearchText}
          placeholder="搜索奶茶名称或品牌，立即查找"
        />
      </View>

      {/* 今日统计 */}
      <View className="mx-4 mt-4 rounded-2xl bg-accent-soft px-5 py-4 flex-row items-center">
        <View className="flex-1">
          <Text className="text-muted text-xs">今日已摄入</Text>
          <View className="flex-row items-baseline gap-1 mt-1">
            <Text className="text-accent text-3xl font-bold">{todaySummary.totalCalories}</Text>
            <Text className="text-muted text-sm">kcal</Text>
          </View>
        </View>
        <View className="items-end">
          <Text className="text-muted text-xs">今日杯数</Text>
          <Text className="text-foreground text-xl font-bold mt-1">{todaySummary.totalCups} 杯</Text>
        </View>
      </View>

      {/* 区域二：分类查询（三个搜索框） */}
      <View className="mx-4 mt-4 rounded-2xl border border-border bg-card px-4 py-4">
        <SectionLabel icon="options-outline" text="分类查询" />

        {/* 搜索框 1：奶茶品牌 */}
        <Text className="text-muted text-xs mb-1.5">1. 搜索奶茶品牌</Text>
        <SearchField
          value={brandSearchText}
          onChangeText={setBrandSearchText}
          placeholder="输入品牌名，如：喜茶、一点点"
        />
        {matchedBrands.length > 0 ? (
          <View className="flex-row flex-wrap gap-2 mt-2.5">
            {matchedBrands.map((brand) => (
              <Pressable key={brand} onPress={() => handleSelectBrand(brand)}>
                <Chip variant="primary" size="sm">
                  <Chip.Label>{brand}</Chip.Label>
                </Chip>
              </Pressable>
            ))}
          </View>
        ) : null}

        {/* 搜索框 2：奶茶具体热量 */}
        <Text className="text-muted text-xs mb-1.5 mt-4">
          2. 查奶茶热量{activeBrand !== '全部' ? `（${activeBrand}）` : ''}
        </Text>
        <SearchField
          value={teaSearchText}
          onChangeText={setTeaSearchText}
          placeholder="输入奶茶名称，查看具体热量"
        />
        {teaSearchResults.length > 0 ? (
          <View className="mt-2.5 rounded-xl border border-border overflow-hidden">
            {teaSearchResults.map((item, index) => (
              <Pressable
                key={item.id}
                className={`flex-row items-center px-3 py-2.5 bg-field ${
                  index > 0 ? 'border-t border-border/60' : ''
                }`}
                onPress={() => openProductSheet(item)}
              >
                <Text className="text-xl">{item.emoji}</Text>
                <View className="flex-1 mx-2.5">
                  <Text className="text-foreground text-sm font-medium" numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text className="text-muted text-[11px]" numberOfLines={1}>
                    {item.brand}
                  </Text>
                </View>
                <Text className="text-accent text-sm font-bold">{item.calories} kcal</Text>
                <Icon name="chevron-forward" size={14} colorKey="muted" />
              </Pressable>
            ))}
          </View>
        ) : null}

        {/* 搜索框 3：小料热量 */}
        <Text className="text-muted text-xs mb-1.5 mt-4">3. 查小料热量</Text>
        <SearchField
          value={toppingSearchText}
          onChangeText={setToppingSearchText}
          placeholder="输入小料，如：珍珠、红豆、茶冻"
        />
        {matchedToppings.length > 0 ? (
          <View className="mt-2.5 rounded-xl border border-border overflow-hidden">
            {matchedToppings.map((item, index) => (
              <View
                key={item.id}
                className={`flex-row items-center px-3 py-2.5 bg-field ${
                  index > 0 ? 'border-t border-border/60' : ''
                }`}
              >
                <Text className="text-xl">{item.emoji}</Text>
                <View className="flex-1 mx-2.5">
                  <Text className="text-foreground text-sm font-medium" numberOfLines={1}>
                    {item.name}
                  </Text>
                  {item.description ? (
                    <Text className="text-muted text-[11px]" numberOfLines={1}>
                      {item.description}
                    </Text>
                  ) : null}
                </View>
                <Text className="text-accent text-sm font-bold">
                  {item.calories} kcal/{item.unit}
                </Text>
              </View>
            ))}
          </View>
        ) : null}
      </View>

      {/* 品牌快速筛选 */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        className="mt-4"
        contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}
      >
        {brands.map((brand) => (
          <Pressable key={brand} onPress={() => setActiveBrand(brand)}>
            <Chip variant={activeBrand === brand ? 'primary' : 'soft'} size="sm">
              <Chip.Label>{brand}</Chip.Label>
            </Chip>
          </Pressable>
        ))}
      </ScrollView>

      <View className="px-4 mt-5 mb-3 flex-row items-center justify-between">
        <Text className="text-foreground text-base font-semibold">
          {activeBrand === '全部' ? '全部奶茶' : activeBrand}
        </Text>
        <Text className="text-muted text-xs">{filteredProducts.length} 款</Text>
      </View>
    </View>
  );

  if (loading) {
    return (
      <Screen>
        {listHeader}
        <View className="flex-1 items-center justify-center">
          <Spinner size="lg" />
          <Text className="text-muted text-sm mt-3">正在加载奶茶菜单…</Text>
        </View>
      </Screen>
    );
  }

  return (
    <Screen safeAreaEdges={['top', 'left', 'right']}>
      <FlatList
        data={filteredProducts}
        keyExtractor={(item) => item.id}
        numColumns={2}
        columnWrapperStyle={{ paddingHorizontal: 12.5 }}
        ListHeaderComponent={listHeader}
        renderItem={renderProduct}
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
        ListEmptyComponent={
          <View className="items-center py-16">
            <Text className="text-5xl mb-3">🔍</Text>
            <Text className="text-muted text-sm">没有找到符合条件的奶茶</Text>
          </View>
        }
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#9ca3af" />
        }
      />

      {/* 选择数量确认 */}
      <BottomSheet
        isOpen={!!selectedProduct}
        onOpenChange={(open: boolean) => {
          if (!open) setSelectedProduct(null);
        }}
      >
        <BottomSheet.Portal>
          <BottomSheet.Overlay />
          <BottomSheet.Content>
            <BottomSheet.Title>确认记录</BottomSheet.Title>
            {selectedProduct ? (
              <View className="px-5 pb-2">
                <View className="flex-row items-center gap-3">
                  <Text className="text-4xl">{selectedProduct.emoji}</Text>
                  <View className="flex-1">
                    <Text className="text-foreground text-base font-semibold">{selectedProduct.name}</Text>
                    <Text className="text-muted text-xs mt-0.5">
                      {selectedProduct.brand} · {selectedProduct.calories} kcal/杯
                    </Text>
                  </View>
                </View>

                <View className="flex-row items-center justify-between mt-6">
                  <Text className="text-foreground text-sm font-medium">数量</Text>
                  <View className="flex-row items-center gap-4">
                    <Pressable
                      onPress={() => setQuantity((q) => Math.max(1, q - 1))}
                      className="w-9 h-9 rounded-full border border-border items-center justify-center"
                    >
                      <Icon name="remove" size={18} colorKey="foreground" />
                    </Pressable>
                    <Text className="text-foreground text-lg font-bold w-6 text-center">{quantity}</Text>
                    <Pressable
                      onPress={() => setQuantity((q) => Math.min(9, q + 1))}
                      className="w-9 h-9 rounded-full border border-border items-center justify-center"
                    >
                      <Icon name="add" size={18} colorKey="foreground" />
                    </Pressable>
                  </View>
                </View>

                <View className="flex-row items-center justify-between mt-4 rounded-xl bg-accent-soft px-4 py-3">
                  <Text className="text-muted text-sm">本次记录热量</Text>
                  <Text className="text-accent text-lg font-bold">
                    {selectedProduct.calories * quantity} kcal
                  </Text>
                </View>

                <Button
                  variant="primary"
                  onPress={handleAddRecord}
                  isDisabled={adding}
                  className="mt-5"
                >
                  {addSuccess ? (
                    <Button.Label>✓ 已记录</Button.Label>
                  ) : adding ? (
                    <Button.Label>记录中…</Button.Label>
                  ) : (
                    <Button.Label>记录这杯奶茶</Button.Label>
                  )}
                </Button>
              </View>
            ) : null}
          </BottomSheet.Content>
        </BottomSheet.Portal>
      </BottomSheet>
    </Screen>
  );
}
