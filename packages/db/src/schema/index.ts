import { jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core";

export type AccessOverrides = {
	features?: string[];
	expiresAt?: string | null;
	reason?: string;
};

export const appUser = pgTable("app_user", {
	userId: text("user_id").primaryKey(),
	stripeCustomerId: text("stripe_customer_id").unique(),
	stripeCoursePassCheckoutSessionId: text(
		"stripe_course_pass_checkout_session_id",
	).unique(),
	coursePassGrantedAt: timestamp("course_pass_granted_at", {
		withTimezone: true,
	}),
	coursePassRevokedAt: timestamp("course_pass_revoked_at", {
		withTimezone: true,
	}),
	accessOverrides: jsonb("access_overrides").$type<AccessOverrides>(),
	createdAt: timestamp("created_at", { withTimezone: true })
		.defaultNow()
		.notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true })
		.defaultNow()
		.notNull(),
});

export type AppUser = typeof appUser.$inferSelect;
