import { sql } from "drizzle-orm"
import { pgTable, serial, varchar, timestamp, boolean, integer, numeric, index } from "drizzle-orm/pg-core"

// 系统表 - 禁止删除
export const healthCheck = pgTable("health_check", {
	id: serial().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow(),
});

// 用户表
export const users = pgTable(
	"users",
	{
		id: serial().primaryKey(),
		openid: varchar("openid", { length: 64 }).notNull().unique(),
		nickname: varchar("nickname", { length: 50 }).notNull(),
		avatar: varchar("avatar", { length: 500 }),
		beans: integer("beans").notNull().default(1000),
		level: integer("level").notNull().default(1),
		experience: integer("experience").notNull().default(0),
		createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
		updatedAt: timestamp("updated_at", { withTimezone: true }),
	},
	(table) => [
		index("users_openid_idx").on(table.openid),
	]
);

// 游戏房间表
export const rooms = pgTable(
	"rooms",
	{
		id: serial().primaryKey(),
		roomNumber: varchar("room_number", { length: 10 }).notNull().unique(),
		creatorId: integer("creator_id").notNull().references(() => users.id),
		status: varchar("status", { length: 20 }).notNull().default("waiting"),
		baseBeans: integer("base_beans").notNull().default(100),
		maxPlayers: integer("max_players").notNull().default(3),
		currentPlayers: integer("current_players").notNull().default(0),
		roomType: varchar("room_type", { length: 20 }).notNull().default("single"), // single / multi
		createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
		updatedAt: timestamp("updated_at", { withTimezone: true }),
	},
	(table) => [
		index("rooms_room_number_idx").on(table.roomNumber),
		index("rooms_creator_id_idx").on(table.creatorId),
		index("rooms_status_idx").on(table.status),
	]
);

// 房间玩家关联表
export const roomPlayers = pgTable(
	"room_players",
	{
		id: serial().primaryKey(),
		roomId: integer("room_id").notNull().references(() => rooms.id, { onDelete: "cascade" }),
		userId: integer("user_id").notNull().references(() => users.id),
		position: integer("position").notNull(),
		isReady: boolean("is_ready").notNull().default(false),
		joinedAt: timestamp("joined_at", { withTimezone: true }).defaultNow().notNull(),
	},
	(table) => [
		index("room_players_room_id_idx").on(table.roomId),
		index("room_players_user_id_idx").on(table.userId),
	]
);

// 游戏记录表
export const games = pgTable(
	"games",
	{
		id: serial().primaryKey(),
		roomId: integer("room_id").notNull().references(() => rooms.id),
		landlordId: integer("landlord_id").references(() => users.id),
		status: varchar("status", { length: 20 }).notNull().default("playing"),
		winner: varchar("winner", { length: 20 }),
		multiplier: integer("multiplier").notNull().default(1),
		createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
		finishedAt: timestamp("finished_at", { withTimezone: true }),
	},
	(table) => [
		index("games_room_id_idx").on(table.roomId),
		index("games_landlord_id_idx").on(table.landlordId),
		index("games_status_idx").on(table.status),
	]
);

// 游戏详细记录表
export const gameRecords = pgTable(
	"game_records",
	{
		id: serial().primaryKey(),
		gameId: integer("game_id").notNull().references(() => games.id, { onDelete: "cascade" }),
		userId: integer("user_id").notNull().references(() => users.id),
		isLandlord: boolean("is_landlord").notNull().default(false),
		isWinner: boolean("is_winner").notNull().default(false),
		cards: varchar("cards", { length: 100 }),
		beansChange: integer("beans_change").notNull().default(0),
		createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
	},
	(table) => [
		index("game_records_game_id_idx").on(table.gameId),
		index("game_records_user_id_idx").on(table.userId),
	]
);
