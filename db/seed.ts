import "dotenv/config"
import { eq, inArray } from "drizzle-orm"
import { getDb } from "./index"
import { goals, settings, skills, sourceFeeds, topics, watchEntities } from "./schema"
import { env } from "../lib/env"

const topicSeeds = [
  {
    name: "AI model releases",
    weight: 5,
    queries: ['"AI model" release this week', "new AI model launched today", "frontier model announcement"],
  },
  {
    name: "Open-source & open-weights models",
    weight: 5,
    queries: ["open weights model release", "open source LLM this week", "Apache 2.0 model release"],
  },
  {
    name: "Agentic AI, MCP & coding agents",
    weight: 5,
    queries: ["agentic AI announcement", "MCP server release", "coding agent launch"],
  },
  {
    name: "LLM inference & serving",
    weight: 4,
    queries: ["vLLM release", "llama.cpp update", "LLM quantization benchmark"],
  },
  {
    name: "GPUs, hardware & cloud GPU pricing",
    weight: 4,
    queries: ["GPU pricing cloud", "AI chip announcement", "NVIDIA GPU release"],
  },
  {
    name: "Self-hosting, Kubernetes & AI infra",
    weight: 4,
    queries: ["self-host LLM Kubernetes", "AI infrastructure open source", "Traefik Longhorn AI"],
  },
  {
    name: "Fine-tuning, training & voice models",
    weight: 3,
    queries: ["fine-tuning LLM techniques", "voice model release", "open speech model"],
  },
  {
    name: "Dev tooling & Next.js/TypeScript/Python ecosystem",
    weight: 3,
    queries: ["Next.js release", "TypeScript tooling news", "Python AI tooling release"],
  },
  {
    name: "SaaS, automations & solutions for businesses",
    weight: 4,
    queries: ["AI automation small business", "SaaS launch AI", "workflow automation product"],
  },
  {
    name: "Africa/Kenya tech, fintech & AI opportunities",
    weight: 3,
    queries: ["Kenya fintech news", "Africa AI startup", "Nairobi tech news"],
  },
  {
    name: "Forward-deployed engineering & AI job market",
    weight: 3,
    queries: ['"forward deployed engineer" AI', "AI engineer hiring trends", "LLM infrastructure jobs"],
  },
  {
    name: "Kenyan market needs & opportunities",
    weight: 5,
    queries: [
      "Kenya SME software gap",
      "M-Pesa developer opportunity",
      "Nairobi fintech launch",
      "Kenyan agriculture technology",
      "Kenya health tech startup",
    ],
  },
  {
    name: "Global → Kenya opportunity overlaps",
    weight: 5,
    queries: [
      "AI product opportunity Africa",
      "vertical SaaS emerging markets",
      "open source AI business model",
      "Europe AI regulation opportunity",
      "Asia AI hardware price collapse",
    ],
  },
  {
    name: "East African & African tech ecosystem",
    weight: 4,
    queries: [
      "TechCabal funding news",
      "African startup launch",
      "Kenya startup funding",
      "East Africa digital economy",
    ],
  },
]

const entitySeeds: {
  name: string
  kind: string
  aliases?: string[]
  handles?: { x?: string; github?: string; youtube?: string; site?: string }
  weight?: number
}[] = [
  { name: "Anthropic", kind: "COMPANY", handles: { x: "AnthropicAI", site: "anthropic.com" } },
  { name: "OpenAI", kind: "COMPANY", handles: { x: "OpenAI", site: "openai.com" } },
  { name: "Google DeepMind", kind: "COMPANY", aliases: ["Gemini"], handles: { x: "GoogleDeepMind", site: "deepmind.google" } },
  { name: "DeepSeek", kind: "COMPANY", handles: { x: "deepseek_ai", site: "deepseek.com" } },
  { name: "Qwen", kind: "COMPANY", aliases: ["Alibaba Qwen"], handles: { x: "Alibaba_Qwen" } },
  { name: "Meta AI", kind: "COMPANY", handles: { x: "AIatMeta", site: "ai.meta.com" } },
  { name: "Mistral", kind: "COMPANY", handles: { x: "MistralAI", site: "mistral.ai" } },
  { name: "xAI", kind: "COMPANY", handles: { x: "xai", site: "x.ai" } },
  { name: "NVIDIA", kind: "COMPANY", handles: { x: "nvidia", site: "nvidia.com" } },
  { name: "Hugging Face", kind: "COMPANY", handles: { x: "huggingface", github: "huggingface", site: "huggingface.co" } },
  { name: "Groq", kind: "COMPANY", handles: { x: "GroqInc", site: "groq.com" } },
  { name: "OpenCode", kind: "PROJECT", handles: { github: "sst/opencode", site: "opencode.ai" } },
  { name: "Vercel", kind: "COMPANY", handles: { x: "vercel", github: "vercel", site: "vercel.com" } },
  { name: "vLLM", kind: "PROJECT", handles: { github: "vllm-project/vllm" } },
  { name: "llama.cpp", kind: "PROJECT", handles: { github: "ggml-org/llama.cpp" } },
  { name: "Ollama", kind: "PROJECT", handles: { x: "ollama", github: "ollama/ollama" } },
  { name: "LiteLLM", kind: "PROJECT", handles: { github: "BerriAI/litellm" } },
  { name: "Theo", kind: "PERSON", aliases: ["t3.gg"], handles: { x: "theo", youtube: "UCbRP3c757lWg9M-U7TyEkXA" } },
  { name: "ThePrimeagen", kind: "PERSON", handles: { youtube: "UC8ENHE5xdFSwx71u3fDH5Xw" } },
  { name: "Simon Willison", kind: "PERSON", handles: { site: "simonwillison.net" } },
  { name: "Andrej Karpathy", kind: "PERSON", handles: { x: "karpathy", youtube: "UCXUPKJO5MZQN11PqgIvyuvQ" } },
  { name: "Safaricom", kind: "COMPANY", handles: { x: "SafaricomPLC", site: "safaricom.co.ke" } },
  { name: "M-PESA", kind: "PROJECT", aliases: ["M-Pesa", "Mpesa"], handles: { site: "m-pesaafrica.com" } },
  { name: "Equity Bank", kind: "COMPANY", handles: { x: "EquityGroup", site: "equitygroupholdings.com" } },
  { name: "KCB", kind: "COMPANY", handles: { x: "KCBGroup", site: "kcbgroup.com" } },
  { name: "Flutterwave", kind: "COMPANY", handles: { x: "theflutterwave", site: "flutterwave.com" } },
  { name: "M-KOPA", kind: "COMPANY", handles: { x: "MKOPA", site: "m-kopa.com" } },
  { name: "Twiga Foods", kind: "COMPANY", handles: { x: "TwigaFoods", site: "twigafoods.com" } },
  { name: "Africa's Talking", kind: "COMPANY", handles: { x: "AfricasTalking", site: "africastalking.com" } },
  { name: "Andela", kind: "COMPANY", handles: { x: "Andela", site: "andela.com" } },
  { name: "iHub", kind: "COMPANY", handles: { site: "ihub.co.ke" } },
  { name: "TechCabal", kind: "PUBLICATION", handles: { x: "TechCabal", site: "techcabal.com" } },
]

const feedSeeds: { name: string; kind: string; url: string | null; config?: Record<string, unknown> }[] = [
  { name: "Hacker News", kind: "HN", url: null },
  { name: "GitHub releases", kind: "GITHUB", url: null },
  { name: "Hugging Face", kind: "HF", url: null },
  { name: "arXiv cs.CL / cs.AI / cs.LG", kind: "ARXIV", url: null },
  { name: "Hugging Face blog", kind: "RSS", url: "https://huggingface.co/blog/feed.xml" },
  { name: "NVIDIA technical blog", kind: "RSS", url: "https://blogs.nvidia.com/feed/" },
  { name: "Simon Willison", kind: "RSS", url: "https://simonwillison.net/atom/everything/" },
  { name: "Latent Space", kind: "RSS", url: "https://www.latent.space/feed" },
  { name: "Import AI", kind: "RSS", url: "https://importai.substack.com/feed" },
  { name: "Vercel blog", kind: "RSS", url: "https://vercel.com/atom" },
  { name: "Theo (t3.gg)", kind: "YOUTUBE", url: "UCbRP3c757lWg9M-U7TyEkXA" },
  { name: "ThePrimeagen", kind: "YOUTUBE", url: "UC8ENHE5xdFSwx71u3fDH5Xw" },
  { name: "r/LocalLLaMA", kind: "REDDIT", url: "https://www.reddit.com/r/LocalLLaMA/.rss" },
  { name: "r/MachineLearning", kind: "REDDIT", url: "https://www.reddit.com/r/MachineLearning/.rss" },
  { name: "TechCabal", kind: "RSS", url: "https://techcabal.com/feed/" },
  { name: "Rest of World", kind: "RSS", url: "https://restofworld.org/feed/latest/" },
  { name: "Disrupt Africa", kind: "RSS", url: "https://disrupt-africa.com/feed/" },
  { name: "Lobsters", kind: "RSS", url: "https://lobste.rs/rss" },
  { name: "dev.to AI", kind: "RSS", url: "https://dev.to/feed/tag/ai" },
  { name: "Product Hunt", kind: "RSS", url: "https://www.producthunt.com/feed" },
  { name: "OpenAI news", kind: "RSS", url: "https://openai.com/news/rss.xml" },
  { name: "Google AI blog", kind: "RSS", url: "https://blog.google/technology/ai/rss/" },
  { name: "Mistral", kind: "RSS", url: "https://mistral.ai/rss.xml" },
]

const goalSeeds: {
  title: string
  kind: "SHORT" | "LONG"
  metricLabel?: string
  target?: number
  current?: number
}[] = [
  {
    title: "Become a senior Agentic-AI & LLM-infrastructure engineer",
    kind: "LONG",
  },
  { title: "Land a forward-deployed-engineering role", kind: "LONG" },
  {
    title: "Ship and reach ~3 paying products",
    kind: "LONG",
    metricLabel: "paying products",
    target: 3,
    current: 0,
  },
  {
    title:
      "Master the open-source AI stack (Hugging Face, LiteLLM, vLLM, Kubernetes, ChromaDB, FAISS, LibreChat, llama.cpp, CUDA, Traefik, Longhorn, quantization, fine-tuning)",
    kind: "LONG",
  },
  {
    title: "Use Openheim daily for 30 days",
    kind: "SHORT",
    metricLabel: "days used",
    target: 30,
    current: 0,
  },
  {
    title: "Complete 2 deep-dive dossiers on agentic AI frameworks",
    kind: "SHORT",
    metricLabel: "dossiers",
    target: 2,
    current: 0,
  },
  {
    title: "Publish 4 technical write-ups about the stack",
    kind: "SHORT",
    metricLabel: "write-ups",
    target: 4,
    current: 0,
  },
  {
    title: "Launch a Kenya-first product that can grow across Africa and the diaspora",
    kind: "LONG",
    metricLabel: "paying customers",
    target: 10,
    current: 0,
  },
  {
    title: "Build one AI workflow that solves a real Kenyan business problem",
    kind: "SHORT",
    metricLabel: "validated workflows",
    target: 1,
    current: 0,
  },
  {
    title: "Map 20 Kenyan market needs and validate 5 with real users",
    kind: "SHORT",
    metricLabel: "validated needs",
    target: 5,
    current: 0,
  },
]

const skillSeeds = [
  { name: "Next.js / React / TypeScript", group: "Frontend" },
  { name: "Python", group: "Languages" },
  { name: "Node.js", group: "Languages" },
  { name: "LLM serving (vLLM / llama.cpp)", group: "AI infrastructure" },
  { name: "Kubernetes", group: "Infrastructure" },
  { name: "RAG & vector DBs (ChromaDB / FAISS)", group: "AI engineering" },
  { name: "Fine-tuning & quantization", group: "AI engineering" },
  { name: "Agent frameworks & MCP", group: "AI engineering" },
  { name: "Voice & speech models", group: "AI engineering" },
  { name: "Product & sales (customer discovery)", group: "Product" },
  { name: "Kenyan market research & customer discovery", group: "Market" },
  { name: "M-Pesa & fintech integrations", group: "Market" },
  { name: "Cross-border & global go-to-market", group: "Market" },
]

async function seed() {
  if (!env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not set. Cannot seed.")
  }
  const db = getDb()

  await db
    .insert(settings)
    .values({
      id: 1,
      active: false,
      runOnActivate: true,
      timezone: "Africa/Nairobi",
      deliveryTimes: ["07:00"],
      leadMinutes: 25,
      holdUntilDeliveryTime: true,
      senderLabel: "Openheim",
      profileContext: {
        bio: "Alex Njoroge is a Kenyan software engineer in Nairobi aiming for senior agentic-AI and LLM-infrastructure roles and forward-deployed-engineering roles. He builds with Next.js, React, TypeScript, Python and Node.js, and wants to build paying SaaS and automations for Kenyan businesses that can expand across Africa and into global markets. He cares about M-Pesa/fintech, SMEs, agriculture, health, education, logistics and climate, and wants to spot Europe/US/Asia trends early enough to use them first in Kenya.",
        stack: ["Next.js", "React", "TypeScript", "Python", "Node.js", "Postgres", "Drizzle", "M-Pesa APIs"],
        goals: [
          "Become a senior Agentic-AI & LLM-infrastructure engineer",
          "Land a forward-deployed-engineering role",
          "Ship and reach ~3 paying products by end of 2027",
          "Master the open-source AI stack",
          "Build a Kenya-first product with global reach",
          "Use global AI trends to solve Kenyan market needs first",
        ],
        location: "Nairobi, Kenya (EAT, UTC+3)",
      },
      modelChain: {
        fast: ["openai/gpt-oss-20b"],
        smart: ["openai/gpt-oss-120b"],
        fallback: ["qwen/qwen3.8-27b", "openai/gpt-oss-20b"],
      },
      dailySearchBudget: 60,
      maxArticlesPerReport: 30,
      maxTestRunsPerDay: 10,
    })
    .onConflictDoNothing()

  // Keep the reader lens current on re-seed without touching activation state,
  // delivery times or budgets the user may have changed.
  await db
    .update(settings)
    .set({
      profileContext: {
        bio: "Alex Njoroge is a Kenyan software engineer in Nairobi aiming for senior agentic-AI and LLM-infrastructure roles and forward-deployed-engineering roles. He builds with Next.js, React, TypeScript, Python and Node.js, and wants to build paying SaaS and automations for Kenyan businesses that can expand across Africa and into global markets. He cares about M-Pesa/fintech, SMEs, agriculture, health, education, logistics and climate, and wants to spot Europe/US/Asia trends early enough to use them first in Kenya.",
        stack: ["Next.js", "React", "TypeScript", "Python", "Node.js", "Postgres", "Drizzle", "M-Pesa APIs"],
        goals: [
          "Become a senior Agentic-AI & LLM-infrastructure engineer",
          "Land a forward-deployed-engineering role",
          "Ship and reach ~3 paying products by end of 2027",
          "Master the open-source AI stack",
          "Build a Kenya-first product with global reach",
          "Use global AI trends to solve Kenyan market needs first",
        ],
        location: "Nairobi, Kenya (EAT, UTC+3)",
      },
      modelChain: {
        fast: ["openai/gpt-oss-20b"],
        smart: ["openai/gpt-oss-120b"],
        fallback: ["qwen/qwen3.8-27b", "openai/gpt-oss-20b"],
      },
    })
    .where(eq(settings.id, 1))

  for (const t of topicSeeds) {
    await db.insert(topics).values(t).onConflictDoNothing()
  }
  for (const e of entitySeeds) {
    await db
      .insert(watchEntities)
      .values({
        name: e.name,
        kind: e.kind,
        aliases: e.aliases ?? [],
        handles: e.handles ?? {},
        weight: e.weight ?? 3,
        enabled: true,
      })
      .onConflictDoNothing()
  }
  const existingFeeds = new Set(
    (await db.select({ name: sourceFeeds.name }).from(sourceFeeds)).map((row) => row.name),
  )
  for (const f of feedSeeds) {
    if (existingFeeds.has(f.name)) continue
    await db
      .insert(sourceFeeds)
      .values({ name: f.name, kind: f.kind, url: f.url, config: f.config ?? {}, enabled: true })
  }
  // Re-enable Reddit feeds now that a search fallback exists for blocked RSS.
  await db
    .update(sourceFeeds)
    .set({ enabled: true, failStreak: 0 })
    .where(inArray(sourceFeeds.name, ["r/LocalLLaMA", "r/MachineLearning"]))
  const existingGoals = new Set((await db.select({ title: goals.title }).from(goals)).map((row) => row.title))
  for (const g of goalSeeds) {
    if (existingGoals.has(g.title)) continue
    await db.insert(goals).values({
      title: g.title,
      kind: g.kind,
      metricLabel: g.metricLabel ?? null,
      target: g.target ?? null,
      current: g.current ?? 0,
      progressHistory: [],
    })
  }
  for (const s of skillSeeds) {
    await db.insert(skills).values(s).onConflictDoNothing()
  }

  console.log("Seed complete: settings, topics, watchlist, feeds, goals, skills.")
}

seed().catch((error) => {
  console.error(error)
  process.exit(1)
})
