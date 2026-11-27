export interface MilkTeaProduct {
  id: string;
  name: string;
  brand: string;
  calories: number;
  emoji: string;
  description: string | null;
  is_active: boolean;
}

export interface MilkTeaTopping {
  id: string;
  name: string;
  calories: number;
  unit: string;
  emoji: string;
  description: string | null;
  is_active: boolean;
}

export interface TeaRecord {
  id: string;
  user_id: string;
  product_id: string | null;
  product_name: string;
  brand: string | null;
  emoji: string;
  calories: number;
  quantity: number;
  record_date: string;
  created_at: string;
}

/** 用户头像可选的预设 emoji */
export const AVATAR_EMOJIS = [
  '🧋', '🥤', '🍵', '🥭', '🍓', '🍇', '🍠', '🍋', '🫖', '🍰',
] as const;

/** 格式化为 YYYY-MM-DD（本地时区） */
export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
