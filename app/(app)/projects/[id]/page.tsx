import { eq } from "drizzle-orm"
import { notFound } from "next/navigation"

import { getDb } from "@/db"
import { actionItems, products } from "@/db/schema"
import { ProjectDetail } from "@/components/work/project-detail"

export const dynamic = "force-dynamic"

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  let product: typeof products.$inferSelect | null = null
  let linked: { id: string; title: string; status: string; type: string; planId: string | null }[] = []

  try {
    const db = getDb()
    const rows = await db.select().from(products).where(eq(products.id, id)).limit(1)
    product = rows[0] ?? null
    if (product) {
      linked = await db
        .select({
          id: actionItems.id,
          title: actionItems.title,
          status: actionItems.status,
          type: actionItems.type,
          planId: actionItems.planId,
        })
        .from(actionItems)
        .where(eq(actionItems.productId, product.id))
    }
  } catch {
    product = null
  }

  if (!product) notFound()

  return (
    <ProjectDetail
      project={{
        id: product.id,
        name: product.name,
        pitch: product.pitch,
        customer: product.customer,
        stage: product.stage,
        mrrUsd: product.mrrUsd,
        notes: product.notes,
        kenyaFit: product.kenyaFit,
        globalPotential: product.globalPotential,
        marketNotes: product.marketNotes,
        stageHistory: product.stageHistory,
        createdAt: product.createdAt.toISOString().slice(0, 10),
      }}
      actions={linked}
    />
  )
}
