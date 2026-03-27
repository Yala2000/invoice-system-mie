import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { invoicesTable, clientsTable, articlesTable } from "@workspace/db/schema";
import { eq, sql, and, gte } from "drizzle-orm";

const router: IRouter = Router();

router.get("/stats", async (req, res) => {
  try {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const [totalFactures] = await db
      .select({ count: sql<number>`COUNT(*)` })
      .from(invoicesTable);

    const [facturesPayees] = await db
      .select({ count: sql<number>`COUNT(*)` })
      .from(invoicesTable)
      .where(eq(invoicesTable.statut, "paid"));

    const [facturesEnAttente] = await db
      .select({ count: sql<number>`COUNT(*)` })
      .from(invoicesTable)
      .where(eq(invoicesTable.statut, "pending"));

    const [facturesBrouillon] = await db
      .select({ count: sql<number>`COUNT(*)` })
      .from(invoicesTable)
      .where(eq(invoicesTable.statut, "draft"));

    const [caTotal] = await db
      .select({
        total: sql<number>`COALESCE(SUM(CAST(${invoicesTable.totalTTC} AS NUMERIC)), 0)`,
      })
      .from(invoicesTable)
      .where(eq(invoicesTable.statut, "paid"));

    const [caMois] = await db
      .select({
        total: sql<number>`COALESCE(SUM(CAST(${invoicesTable.totalTTC} AS NUMERIC)), 0)`,
      })
      .from(invoicesTable)
      .where(
        and(
          eq(invoicesTable.statut, "paid"),
          gte(invoicesTable.dateEmission, startOfMonth)
        )
      );

    const [totalClients] = await db
      .select({ count: sql<number>`COUNT(*)` })
      .from(clientsTable);

    const [totalArticles] = await db
      .select({ count: sql<number>`COUNT(*)` })
      .from(articlesTable)
      .where(eq(articlesTable.actif, true));

    const [articlesStockBas] = await db
      .select({ count: sql<number>`COUNT(*)` })
      .from(articlesTable)
      .where(sql`${articlesTable.stock} <= 5 AND ${articlesTable.actif} = true`);

    res.json({
      totalFactures: Number(totalFactures.count),
      facturesPayees: Number(facturesPayees.count),
      facturesEnAttente: Number(facturesEnAttente.count),
      facturesBrouillon: Number(facturesBrouillon.count),
      chiffreAffaireMois: parseFloat(String(caMois.total)),
      chiffreAffaireTotal: parseFloat(String(caTotal.total)),
      totalClients: Number(totalClients.count),
      totalArticles: Number(totalArticles.count),
      articlesStockBas: Number(articlesStockBas.count),
    });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Erreur serveur" });
  }
});

export default router;
