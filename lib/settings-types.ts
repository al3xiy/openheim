import type { Settings } from "@/db/schema"

export type ProfileContext = Settings["profileContext"]
export type ModelChain = { fast: string[]; smart: string[]; fallback: string[] }

export const DEFAULT_PROFILE: ProfileContext = {
  bio: "Alex Njoroge is a Kenyan software engineer in Nairobi building toward senior agentic-AI and LLM-infrastructure work. He wants to ship paying SaaS products for Kenyan businesses that can expand across Africa and globally.",
  stack: ["Next.js", "React", "TypeScript", "Python", "Node.js"],
  goals: [
    "Become a senior Agentic-AI & LLM-infrastructure engineer",
    "Land a forward-deployed-engineering role",
    "Ship paying products with a Kenya-first, global-next lens",
  ],
  location: "Nairobi, Kenya (EAT, UTC+3)",
}

export const DEFAULT_MODEL_CHAIN: ModelChain = {
  fast: ["openai/gpt-oss-20b"],
  smart: ["openai/gpt-oss-120b"],
  fallback: ["qwen/qwen3.8-27b", "openai/gpt-oss-20b"],
}

export const DEFAULT_SETTINGS = {
  active: false,
  runOnActivate: true,
  timezone: "Africa/Nairobi",
  deliveryTimes: ["07:00"],
  leadMinutes: 25,
  holdUntilDeliveryTime: true,
  recipientEmail: null,
  senderLabel: "Openheim",
  profileContext: DEFAULT_PROFILE,
  modelChain: DEFAULT_MODEL_CHAIN,
  dailySearchBudget: 20,
  maxArticlesPerReport: 30,
  maxTestRunsPerDay: 10,
}
