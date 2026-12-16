import { sql } from "drizzle-orm"
import {
  bigserial,
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  real,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core"
import { createId } from "@paralleldrive/cuid2"
import type { ReportJSON } from "../lib/report/schema"
import type { FunnelReport } from "../lib/engine/funnel"

const pk = () => text("id").primaryKey().$defaultFn(() => createId())
const ts = (name: string) => timestamp(name, { withTimezone: true })
const created = () => ts("created_at").notNull().defaultNow()

export const runStatus = pgEnum("run_status", [
  "QUEUED",
  "RUNNING",
  "READY",
  "SENDING",
  "SENT",
  "FAILED",
  "CANCELLED",
])
export const runTrigger = pgEnum("run_trigger", [
  "ACTIVATION",
  "MANUAL",
  "TIMED",
  "SCHEDULE",
  "CATCHUP",
])
export const eventLevel = pgEnum("event_level", ["INFO", "SUCCESS", "EMPTY", "WARN", "FAIL"])
export const itemType = pgEnum("item_type", [
  "ACTION",
  "RECOMMENDATION",
  "RESEARCH",
  "PLAN",
  "TECH",
  "PROJECT",
])
export const itemStatus = pgEnum("item_status", [
  "SUGGESTED",
  "ACCEPTED",
  "IN_PROGRESS",
  "DONE",
  "DISMISSED",
])
export const horizon = pgEnum("horizon", ["TODAY", "WEEK", "MONTH", "QUARTER", "YEAR"])
export const ring = pgEnum("ring", ["ADOPT", "TRIAL", "ASSESS", "HOLD"])
export const planStatus = pgEnum("plan_status", ["DRAFT", "ACTIVE", "EXECUTED", "ABANDONED"])
export const productStage = pgEnum("product_stage", [
  "IDEA",
  "VALIDATING",
  "BUILDING",
  "LAUNCHED",
  "PAYING",
])
export const goalKind = pgEnum("goal_kind", ["SHORT", "LONG"])

export const settings = pgTable("settings", {
  id: integer("id").primaryKey().default(1),
  active: boolean("active").notNull().default(false),
  runOnActivate: boolean("run_on_activate").notNull().default(true),
  timezone: text("timezone").notNull().default("Africa/Nairobi"),
  deliveryTimes: text("delivery_times")
    .array()
    .notNull()
    .default(sql`ARRAY['07:00']::text[]`),
  leadMinutes: integer("lead_minutes").notNull().default(25),
  holdUntilDeliveryTime: boolean("hold_until_delivery_time").notNull().default(true),
  recipientEmail: text("recipient_email"),
  senderLabel: text("sender_label").notNull().default("Openheim"),
  theme: text("theme").notNull().default("butter"), // butter | bottle | indigo (see lib/theme.ts)
  profileContext: jsonb("profile_context")
    .$type<{ bio: string; stack: string[]; goals: string[]; location: string }>()
    .notNull(),
  modelChain: jsonb("model_chain")
    .$type<{ fast: string[]; smart: string[]; fallback: string[] }>()
    .notNull(),
  dailySearchBudget: integer("daily_search_budget").notNull().default(60),
  maxArticlesPerReport: integer("max_articles_per_report").notNull().default(30),
  maxTestRunsPerDay: integer("max_test_runs_per_day").notNull().default(10),
  passcodeHash: text("passcode_hash"),
  passcodeSalt: text("passcode_salt"),
  passcodeRecoveryHash: text("passcode_recovery_hash"),
  passcodeUpdatedAt: ts("passcode_updated_at"),
  updatedAt: ts("updated_at")
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
})

export const topics = pgTable("topics", {
  id: pk(),
  name: text("name").notNull().unique(),
  queries: text("queries").array().notNull().default(sql`'{}'::text[]`),
  weight: integer("weight").notNull().default(3),
  enabled: boolean("enabled").notNull().default(true),
})

export const watchEntities = pgTable("watch_entities", {
  id: pk(),
  name: text("name").notNull().unique(),
  kind: text("kind").notNull(),
  aliases: text("aliases").array().notNull().default(sql`'{}'::text[]`),
  handles: jsonb("handles").$type<{
    x?: string
    github?: string
    youtube?: string
    site?: string
  }>(),
  weight: integer("weight").notNull().default(3),
  enabled: boolean("enabled").notNull().default(true),
})

export const sourceFeeds = pgTable("source_feeds", {
  id: pk(),
  name: text("name").notNull(),
  kind: text("kind").notNull(),
  url: text("url"),
  config: jsonb("config").$type<Record<string, unknown>>(),
  enabled: boolean("enabled").notNull().default(true),
  lastStatus: text("last_status"),
  lastCheckedAt: ts("last_checked_at"),
  failStreak: integer("fail_streak").notNull().default(0),
})

export const reports = pgTable("reports", {
  id: pk(),
  number: integer("number").notNull().generatedAlwaysAsIdentity().unique(),
  localDate: text("local_date").notNull(),
  headline: text("headline").notNull(),
  json: jsonb("json").$type<ReportJSON>().notNull(),
  html: text("html").notNull(),
  text: text("text").notNull(),
  emailStatus: text("email_status").notNull().default("NOT_SENT"),
  resendId: text("resend_id"),
  sentAt: ts("sent_at"),
  createdAt: created(),
})

export type DossierPayload = {
  question?: string
  headline?: string
  background?: string
  currentState?: string
  keySources?: { title: string; url: string; source?: string }[]
  openQuestions?: string[]
  whatAlexShouldDo?: string[]
  generatedAt?: string
}

export const runs = pgTable("runs", {
  id: pk(),
  trigger: runTrigger("trigger").notNull(),
  mode: text("mode").notNull().default("DAILY"),
  seedQuery: text("seed_query"),
  status: runStatus("status").notNull().default("QUEUED"),
  slotKey: text("slot_key").unique(),
  sendRequested: boolean("send_requested").notNull().default(false),
  sendAt: ts("send_at"),
  holdUntilSendAt: boolean("hold_until_send_at").notNull().default(false),
  cursor: jsonb("cursor").$type<Record<string, unknown>>(),
  lockedUntil: ts("locked_until"),
  stats: jsonb("stats").$type<{
    queries: number
    sitesFound: number
    failures: number
    empties: number
    llmCalls: number
    tokens: number
    funnel?: FunnelReport
  }>(),
  error: text("error"),
  nextSeq: integer("next_seq").notNull().default(1),
  reportId: text("report_id").unique().references(() => reports.id),
  startedAt: ts("started_at").notNull().defaultNow(),
  finishedAt: ts("finished_at"),
})

export const runEvents = pgTable(
  "run_events",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    runId: text("run_id")
      .notNull()
      .references(() => runs.id, { onDelete: "cascade" }),
    seq: integer("seq").notNull(),
    at: ts("at").notNull().defaultNow(),
    stage: text("stage").notNull(),
    kind: text("kind").notNull(),
    level: eventLevel("level").notNull(),
    message: text("message").notNull(),
    meta: jsonb("meta").$type<Record<string, unknown>>(),
  },
  (t) => [uniqueIndex("run_events_run_seq").on(t.runId, t.seq)],
)

export const articles = pgTable("articles", {
  id: pk(),
  url: text("url").notNull().unique(),
  title: text("title").notNull(),
  source: text("source").notNull(),
  author: text("author"),
  publishedAt: ts("published_at"),
  excerpt: text("excerpt").notNull(),
  contentHash: text("content_hash").notNull(),
  engagement: jsonb("engagement"),
  firstSeenAt: ts("first_seen_at").notNull().defaultNow(),
})

export const findings = pgTable(
  "findings",
  {
    id: pk(),
    runId: text("run_id")
      .notNull()
      .references(() => runs.id, { onDelete: "cascade" }),
    articleId: text("article_id")
      .notNull()
      .references(() => articles.id),
    topic: text("topic").notNull(),
    entities: text("entities").array().notNull().default(sql`'{}'::text[]`),
    summary: text("summary").notNull(),
    whyItMatters: text("why_it_matters").notNull(),
    kenyaAngle: text("kenya_angle"),
    globalOverlap: text("global_overlap"),
    sentiment: real("sentiment").notNull(),
    hype: real("hype").notNull(),
    importance: integer("importance").notNull(),
    confidence: integer("confidence").notNull(),
    kind: text("kind").notNull(),
    createdAt: created(),
  },
  (t) => [index("findings_run").on(t.runId)],
)

export const plans = pgTable("plans", {
  id: pk(),
  title: text("title").notNull(),
  objective: text("objective").notNull(),
  horizon: horizon("horizon").notNull(),
  status: planStatus("status").notNull().default("DRAFT"),
  retrospective: text("retrospective"),
  createdAt: created(),
  executedAt: ts("executed_at"),
})

export const planSteps = pgTable("plan_steps", {
  id: pk(),
  planId: text("plan_id")
    .notNull()
    .references(() => plans.id, { onDelete: "cascade" }),
  order: integer("order").notNull(),
  text: text("text").notNull(),
  done: boolean("done").notNull().default(false),
  doneAt: ts("done_at"),
})

export const products = pgTable("products", {
  id: pk(),
  name: text("name").notNull(),
  pitch: text("pitch").notNull(),
  customer: text("customer"),
  stage: productStage("stage").notNull().default("IDEA"),
  mrrUsd: real("mrr_usd").notNull().default(0),
  notes: text("notes"),
  kenyaFit: integer("kenya_fit").notNull().default(3),
  globalPotential: integer("global_potential").notNull().default(3),
  marketNotes: text("market_notes"),
  stageHistory: jsonb("stage_history")
    .$type<{ stage: string; at: string }[]>()
    .notNull()
    .default(sql`'[]'::jsonb`),
  createdAt: created(),
})

export const actionItems = pgTable(
  "action_items",
  {
    id: pk(),
    reportId: text("report_id").references(() => reports.id),
    type: itemType("type").notNull(),
    title: text("title").notNull(),
    detail: text("detail").notNull(),
    horizon: horizon("horizon").notNull().default("WEEK"),
    ring: ring("ring"),
    impact: integer("impact").notNull().default(3),
    effort: integer("effort").notNull().default(3),
    sourceUrls: text("source_urls").array().notNull().default(sql`'{}'::text[]`),
    status: itemStatus("status").notNull().default("SUGGESTED"),
    dossier: jsonb("dossier").$type<DossierPayload | null>(),
    outcomeNote: text("outcome_note"),
    completedAt: ts("completed_at"),
    planId: text("plan_id").references(() => plans.id),
    productId: text("product_id").references(() => products.id),
    createdAt: created(),
  },
  (t) => [index("action_items_type_status").on(t.type, t.status)],
)

export const goals = pgTable("goals", {
  id: pk(),
  title: text("title").notNull(),
  kind: goalKind("kind").notNull(),
  targetDate: ts("target_date"),
  metricLabel: text("metric_label"),
  target: real("target"),
  current: real("current").notNull().default(0),
  progressHistory: jsonb("progress_history")
    .$type<{ at: string; current: number }[]>()
    .notNull()
    .default(sql`'[]'::jsonb`),
  done: boolean("done").notNull().default(false),
})

export const achievements = pgTable("achievements", {
  id: pk(),
  title: text("title").notNull(),
  detail: text("detail"),
  points: integer("points").notNull().default(1),
  category: text("category").notNull(),
  at: ts("at").notNull().defaultNow(),
})

export const skills = pgTable("skills", {
  id: pk(),
  name: text("name").notNull().unique(),
  group: text("group").notNull(),
})

export const skillRatings = pgTable("skill_ratings", {
  id: pk(),
  skillId: text("skill_id")
    .notNull()
    .references(() => skills.id),
  level: integer("level").notNull(),
  note: text("note"),
  at: ts("at").notNull().defaultNow(),
})

export const dailyLogs = pgTable("daily_logs", {
  id: pk(),
  localDate: text("local_date").notNull().unique(),
  hoursLearned: real("hours_learned").notNull().default(0),
  hoursBuilt: real("hours_built").notNull().default(0),
  shipped: boolean("shipped").notNull().default(false),
  note: text("note"),
})

/**
 * One tick per tracked skill/goal per day. Powers the calendar, streaks and
 * the endless-climb altitude.
 */
export const progressTicks = pgTable(
  "progress_ticks",
  {
    id: pk(),
    localDate: text("local_date").notNull(),
    kind: text("kind").notNull(), // SKILL | GOAL
    refId: text("ref_id").notNull(),
    note: text("note"),
    createdAt: created(),
  },
  (t) => [
    uniqueIndex("progress_ticks_day_ref").on(t.localDate, t.kind, t.refId),
    index("progress_ticks_day").on(t.localDate),
  ],
)

export const reportFeedback = pgTable("report_feedback", {
  id: pk(),
  reportId: text("report_id")
    .notNull()
    .unique()
    .references(() => reports.id),
  usefulness: integer("usefulness").notNull(),
  actedOn: boolean("acted_on").notNull().default(false),
  note: text("note"),
  at: ts("at").notNull().defaultNow(),
})

export const modelUsage = pgTable(
  "model_usage",
  {
    id: pk(),
    model: text("model").notNull(),
    day: text("day").notNull(),
    requests: integer("requests").notNull().default(0),
    tokensIn: integer("tokens_in").notNull().default(0),
    tokensOut: integer("tokens_out").notNull().default(0),
    rateLimited: integer("rate_limited").notNull().default(0),
    failures: integer("failures").notNull().default(0),
  },
  (t) => [uniqueIndex("model_usage_model_day").on(t.model, t.day)],
)

export const searchUsage = pgTable(
  "search_usage",
  {
    id: pk(),
    provider: text("provider").notNull(),
    period: text("period").notNull(),
    count: integer("count").notNull().default(0),
  },
  (t) => [uniqueIndex("search_usage_provider_period").on(t.provider, t.period)],
)

export type Settings = typeof settings.$inferSelect
export type Topic = typeof topics.$inferSelect
export type WatchEntity = typeof watchEntities.$inferSelect
export type SourceFeed = typeof sourceFeeds.$inferSelect
export type Report = typeof reports.$inferSelect
export type Run = typeof runs.$inferSelect
export type RunEvent = typeof runEvents.$inferSelect
export type Article = typeof articles.$inferSelect
export type Finding = typeof findings.$inferSelect
export type Plan = typeof plans.$inferSelect
export type PlanStep = typeof planSteps.$inferSelect
export type Product = typeof products.$inferSelect
export type ActionItem = typeof actionItems.$inferSelect
export type Goal = typeof goals.$inferSelect
export type Achievement = typeof achievements.$inferSelect
export type Skill = typeof skills.$inferSelect
export type SkillRating = typeof skillRatings.$inferSelect
export type DailyLog = typeof dailyLogs.$inferSelect
export type ProgressTick = typeof progressTicks.$inferSelect
export type ReportFeedback = typeof reportFeedback.$inferSelect
export type ModelUsage = typeof modelUsage.$inferSelect
export type SearchUsage = typeof searchUsage.$inferSelect
