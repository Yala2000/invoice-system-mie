import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { invoicesTable, invoiceLinesTable, clientsTable } from "@workspace/db/schema";
import { eq, gte, lte, and, desc } from "drizzle-orm";
import { ExportSalesQueryParams } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/sales", async (req, res) => {
  try {
    const query = ExportSalesQueryParams.parse(req.query);
    const conditions = [];

    if (query.from) conditions.push(gte(invoicesTable.dateEmission, new Date(query.from)));
    if (query.to) conditions.push(lte(invoicesTable.dateEmission, new Date(query.to)));

    const invoices = await db
      .select({
        numero: invoicesTable.numero,
        type: invoicesTable.type,
        statut: invoicesTable.statut,
        clientNom: clientsTable.nom,
        clientEmail: clientsTable.email,
        totalHT: invoicesTable.totalHT,
        totalTVA: invoicesTable.totalTVA,
        totalTTC: invoicesTable.totalTTC,
        dateEmission: invoicesTable.dateEmission,
        dateEcheance: invoicesTable.dateEcheance,
        notes: invoicesTable.notes,
      })
      .from(invoicesTable)
      .leftJoin(clientsTable, eq(invoicesTable.clientId, clientsTable.id))
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(invoicesTable.dateEmission));

    const statusLabels: Record<string, string> = {
      draft: "Brouillon",
      pending: "En attente",
      paid: "Payée",
      cancelled: "Annulée",
    };

    const headers = [
      "Numéro",
      "Type",
      "Statut",
      "Client",
      "Email client",
      "Total HT (€)",
      "Total TVA (€)",
      "Total TTC (€)",
      "Date d'émission",
      "Date d'échéance",
      "Notes",
    ];

    const rows = invoices.map((inv) => [
      inv.numero,
      inv.type === "credit_note" ? "Avoir" : "Facture",
      statusLabels[inv.statut] ?? inv.statut,
      inv.clientNom ?? "",
      inv.clientEmail ?? "",
      parseFloat(String(inv.totalHT)).toFixed(2),
      parseFloat(String(inv.totalTVA)).toFixed(2),
      parseFloat(String(inv.totalTTC)).toFixed(2),
      inv.dateEmission ? new Date(inv.dateEmission).toLocaleDateString("fr-FR") : "",
      inv.dateEcheance ? new Date(inv.dateEcheance).toLocaleDateString("fr-FR") : "",
      inv.notes ?? "",
    ]);

    const csvContent = [headers, ...rows]
      .map((row) =>
        row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")
      )
      .join("\n");

    const bom = "\uFEFF";
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="ventes-${new Date().toISOString().split("T")[0]}.csv"`
    );
    res.send(bom + csvContent);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Erreur serveur" });
  }
});

export default router;
