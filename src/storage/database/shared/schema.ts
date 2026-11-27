import { pgTable, serial, timestamp, varchar, text, integer, boolean, date, uuid, index } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

export const healthCheck = pgTable("health_check", {
	id: serial().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow(),
});

// 奶茶产品库：公开可读（预置数据，仅通过 service role / SQL 维护）
export const milkTeaProducts = pgTable(
	"milk_tea_products",
	{
		id: varchar("id", { length: 36 }).primaryKey().default(sql`gen_random_uuid()`),
		name: varchar("name", { length: 128 }).notNull(),
		brand: varchar("brand", { length: 64 }).notNull(),
		calories: integer("calories").notNull(),
		emoji: varchar("emoji", { length: 16 }).notNull().default("🧋"),
		description: text("description"),
		is_active: boolean("is_active").default(true).notNull(),
		created_at: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
	},
	(table) => [
		index("milk_tea_products_brand_idx").on(table.brand),
		index("milk_tea_products_is_active_idx").on(table.is_active),
	]
);

// 奶茶小料库：公开可读（预置数据，仅通过 service role / SQL 维护）
export const milkTeaToppings = pgTable(
	"milk_tea_toppings",
	{
		id: varchar("id", { length: 36 }).primaryKey().default(sql`gen_random_uuid()`),
		name: varchar("name", { length: 64 }).notNull(),
		calories: integer("calories").notNull(),
		unit: varchar("unit", { length: 16 }).notNull().default("份"),
		emoji: varchar("emoji", { length: 16 }).notNull().default("🥣"),
		description: text("description"),
		is_active: boolean("is_active").default(true).notNull(),
		created_at: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
	},
	(table) => [index("milk_tea_toppings_name_idx").on(table.name)]
);

// 用户奶茶饮用记录：用户私有数据（RLS 场景 D）
export const teaRecords = pgTable(
	"tea_records",
	{
		id: varchar("id", { length: 36 }).primaryKey().default(sql`gen_random_uuid()`),
		user_id: uuid("user_id").notNull().default(sql`auth.uid()`),
		product_id: varchar("product_id", { length: 36 }).references(() => milkTeaProducts.id, { onDelete: "set null" }),
		product_name: varchar("product_name", { length: 128 }).notNull(),
		brand: varchar("brand", { length: 64 }),
		emoji: varchar("emoji", { length: 16 }).notNull().default("🧋"),
		calories: integer("calories").notNull(),
		quantity: integer("quantity").default(1).notNull(),
		record_date: date("record_date").notNull(),
		created_at: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
	},
	(table) => [
		index("tea_records_user_id_idx").on(table.user_id),
		index("tea_records_record_date_idx").on(table.record_date),
		index("tea_records_user_date_idx").on(table.user_id, table.record_date),
	]
);

// 用户资料：用户私有数据（RLS 场景 D），id 对应 auth.users.id
export const userProfiles = pgTable(
	"user_profiles",
	{
		id: uuid("id").primaryKey().default(sql`auth.uid()`),
		username: varchar("username", { length: 64 }).notNull(),
		avatar_url: text("avatar_url"),
		theme: varchar("theme", { length: 16 }).default("system").notNull(),
		is_member: boolean("is_member").default(false).notNull(),
		membership_expires_at: timestamp("membership_expires_at", { withTimezone: true }),
		created_at: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
		updated_at: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
	},
	(table) => [index("user_profiles_theme_idx").on(table.theme)]
);
