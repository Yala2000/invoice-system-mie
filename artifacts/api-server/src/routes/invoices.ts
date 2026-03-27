import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import {
  clientsTable,
  articlesTable,
  invoicesTable,
  invoiceLinesTable,
} from "@workspace/db/schema";
import { eq, ilike, or, sql, and, desc } from "drizzle-orm";
import {
  CreateInvoiceBody,
  UpdateInvoiceBody,
  UpdateInvoiceStatusBody,
  CreateCreditNoteBody,
  ListInvoicesQueryParams,
  GetInvoiceParams,
  UpdateInvoiceParams,
  DeleteInvoiceParams,
  UpdateInvoiceStatusParams,
  CreateCreditNoteParams,
  GetInvoicePdfParams,
  GetInvoicePrintParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

const LOCKED_STATUSES = ["paid", "pending"];

function generateInvoiceNumber(type: string, count: number): string {
  const year = new Date().getFullYear();
  const seq = String(count + 1).padStart(4, "0");
  if (type === "credit_note") return `AV-${year}-${seq}`;
  return `FAC-${year}-${seq}`;
}

function formatInvoice(inv: Record<string, unknown>, client: Record<string, unknown> | null = null, lines: Record<string, unknown>[] = []) {
  return {
    ...inv,
    totalHT: parseFloat(String(inv.totalHT)),
    totalTVA: parseFloat(String(inv.totalTVA)),
    totalTTC: parseFloat(String(inv.totalTTC)),
    clientNom: client ? (client as { nom: string }).nom : inv.clientNom,
    clientEmail: client ? (client as { email: string }).email : inv.clientEmail,
    lignes: lines.map((l) => ({
      ...l,
      quantite: parseFloat(String(l.quantite)),
      prixUnitaireHT: parseFloat(String(l.prixUnitaireHT)),
      tauxTVA: parseFloat(String(l.tauxTVA)),
      totalHT: parseFloat(String(l.totalHT)),
      totalTVA: parseFloat(String(l.totalTVA)),
      totalTTC: parseFloat(String(l.totalTTC)),
    })),
    client,
  };
}

router.get("/", async (req, res) => {
  try {
    const query = ListInvoicesQueryParams.parse(req.query);
    const conditions = [];

    if (query.status) conditions.push(eq(invoicesTable.statut, query.status));
    if (query.clientId) conditions.push(eq(invoicesTable.clientId, query.clientId));

    const invoices = await db
      .select({
        id: invoicesTable.id,
        numero: invoicesTable.numero,
        type: invoicesTable.type,
        clientId: invoicesTable.clientId,
        clientNom: clientsTable.nom,
        clientEmail: clientsTable.email,
        statut: invoicesTable.statut,
        totalHT: invoicesTable.totalHT,
        totalTVA: invoicesTable.totalTVA,
        totalTTC: invoicesTable.totalTTC,
        dateEmission: invoicesTable.dateEmission,
        dateEcheance: invoicesTable.dateEcheance,
        dateCreation: invoicesTable.createdAt,
        notes: invoicesTable.notes,
        originalInvoiceId: invoicesTable.originalInvoiceId,
      })
      .from(invoicesTable)
      .leftJoin(clientsTable, eq(invoicesTable.clientId, clientsTable.id))
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(invoicesTable.createdAt));

    let result = invoices;
    if (query.search) {
      const s = query.search.toLowerCase();
      result = invoices.filter(
        (inv) =>
          inv.numero.toLowerCase().includes(s) ||
          (inv.clientNom ?? "").toLowerCase().includes(s)
      );
    }

    res.json(
      result.map((inv) => ({
        ...inv,
        totalHT: parseFloat(String(inv.totalHT)),
        totalTVA: parseFloat(String(inv.totalTVA)),
        totalTTC: parseFloat(String(inv.totalTTC)),
      }))
    );
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Erreur serveur" });
  }
});

router.post("/", async (req, res) => {
  try {
    const body = CreateInvoiceBody.parse(req.body);

    const [client] = await db.select().from(clientsTable).where(eq(clientsTable.id, body.clientId));
    if (!client) return res.status(400).json({ error: "Client introuvable" });

    for (const ligne of body.lignes) {
      const [article] = await db.select().from(articlesTable).where(eq(articlesTable.id, ligne.articleId));
      if (!article) return res.status(400).json({ error: `Article ${ligne.articleId} introuvable` });
      if (article.stock === 0 && article.actif) {
        return res.status(400).json({ error: `Stock épuisé pour "${article.nom}"`, details: "stock_empty" });
      }
    }

    const [countResult] = await db.select({ count: sql<number>`COUNT(*)` }).from(invoicesTable);
    const numero = generateInvoiceNumber(body.statut === "credit_note" ? "credit_note" : "invoice", Number(countResult.count));

    let totalHT = 0;
    let totalTVA = 0;

    const lignesData = await Promise.all(
      body.lignes.map(async (ligne) => {
        const [article] = await db.select().from(articlesTable).where(eq(articlesTable.id, ligne.articleId));
        const prix = ligne.prixUnitaireHT ?? parseFloat(article.prixUnitaireHT);
        const tva = parseFloat(article.tauxTVA);
        const qty = ligne.quantite;
        const lineHT = prix * qty;
        const lineTVA = lineHT * (tva / 100);
        totalHT += lineHT;
        totalTVA += lineTVA;
        return {
          articleId: ligne.articleId,
          articleNom: article.nom,
          articleReference: article.reference ?? null,
          description: ligne.description ?? article.description ?? null,
          quantite: String(qty),
          prixUnitaireHT: String(prix),
          tauxTVA: String(tva),
          totalHT: String(lineHT),
          totalTVA: String(lineTVA),
          totalTTC: String(lineHT + lineTVA),
        };
      })
    );

    const totalTTC = totalHT + totalTVA;

    const [invoice] = await db
      .insert(invoicesTable)
      .values({
        numero,
        type: "invoice",
        clientId: body.clientId,
        statut: body.statut ?? "draft",
        totalHT: String(totalHT),
        totalTVA: String(totalTVA),
        totalTTC: String(totalTTC),
        dateEmission: new Date(),
        dateEcheance: body.dateEcheance ? new Date(body.dateEcheance) : null,
        notes: body.notes ?? null,
        stockDeduit: false,
      })
      .returning();

    const lines = await db
      .insert(invoiceLinesTable)
      .values(lignesData.map((l) => ({ ...l, invoiceId: invoice.id })))
      .returning();

    if (body.statut === "pending" || body.statut === "paid") {
      await deductStock(body.lignes);
      await db.update(invoicesTable).set({ stockDeduit: true }).where(eq(invoicesTable.id, invoice.id));
    }

    res.status(201).json(
      formatInvoice({ ...invoice, dateCreation: invoice.createdAt }, client, lines)
    );
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Erreur serveur" });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const { id } = GetInvoiceParams.parse({ id: parseInt(req.params.id) });

    const [inv] = await db.select().from(invoicesTable).where(eq(invoicesTable.id, id));
    if (!inv) return res.status(404).json({ error: "Facture introuvable" });

    const [client] = await db.select().from(clientsTable).where(eq(clientsTable.id, inv.clientId));
    const lines = await db.select().from(invoiceLinesTable).where(eq(invoiceLinesTable.invoiceId, id));

    res.json(
      formatInvoice(
        { ...inv, dateCreation: inv.createdAt, clientNom: client?.nom, clientEmail: client?.email },
        client,
        lines
      )
    );
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Erreur serveur" });
  }
});

router.put("/:id", async (req, res) => {
  try {
    const { id } = UpdateInvoiceParams.parse({ id: parseInt(req.params.id) });
    const [existing] = await db.select().from(invoicesTable).where(eq(invoicesTable.id, id));
    if (!existing) return res.status(404).json({ error: "Facture introuvable" });

    if (LOCKED_STATUSES.includes(existing.statut)) {
      return res.status(400).json({ error: "Cette facture est verrouillée et ne peut plus être modifiée" });
    }

    const body = UpdateInvoiceBody.parse(req.body);

    if (body.lignes && body.lignes.length > 0) {
      await db.delete(invoiceLinesTable).where(eq(invoiceLinesTable.invoiceId, id));

      let totalHT = 0;
      let totalTVA = 0;

      const lignesData = await Promise.all(
        body.lignes.map(async (ligne) => {
          const [article] = await db.select().from(articlesTable).where(eq(articlesTable.id, ligne.articleId));
          if (!article) throw new Error(`Article ${ligne.articleId} introuvable`);
          const prix = ligne.prixUnitaireHT ?? parseFloat(article.prixUnitaireHT);
          const tva = parseFloat(article.tauxTVA);
          const qty = ligne.quantite;
          const lineHT = prix * qty;
          const lineTVA = lineHT * (tva / 100);
          totalHT += lineHT;
          totalTVA += lineTVA;
          return {
            invoiceId: id,
            articleId: ligne.articleId,
            articleNom: article.nom,
            articleReference: article.reference ?? null,
            description: ligne.description ?? article.description ?? null,
            quantite: String(qty),
            prixUnitaireHT: String(prix),
            tauxTVA: String(tva),
            totalHT: String(lineHT),
            totalTVA: String(lineTVA),
            totalTTC: String(lineHT + lineTVA),
          };
        })
      );

      const totalTTC = totalHT + totalTVA;
      await db.insert(invoiceLinesTable).values(lignesData);

      const [updated] = await db
        .update(invoicesTable)
        .set({
          clientId: body.clientId ?? existing.clientId,
          totalHT: String(totalHT),
          totalTVA: String(totalTVA),
          totalTTC: String(totalTTC),
          dateEcheance: body.dateEcheance ? new Date(body.dateEcheance) : existing.dateEcheance,
          notes: body.notes ?? existing.notes,
          updatedAt: new Date(),
        })
        .where(eq(invoicesTable.id, id))
        .returning();

      const [client] = await db.select().from(clientsTable).where(eq(clientsTable.id, updated.clientId));
      const lines = await db.select().from(invoiceLinesTable).where(eq(invoiceLinesTable.invoiceId, id));
      return res.json(formatInvoice({ ...updated, dateCreation: updated.createdAt }, client, lines));
    }

    const [updated] = await db
      .update(invoicesTable)
      .set({
        clientId: body.clientId ?? existing.clientId,
        dateEcheance: body.dateEcheance ? new Date(body.dateEcheance) : existing.dateEcheance,
        notes: body.notes ?? existing.notes,
        updatedAt: new Date(),
      })
      .where(eq(invoicesTable.id, id))
      .returning();

    const [client] = await db.select().from(clientsTable).where(eq(clientsTable.id, updated.clientId));
    const lines = await db.select().from(invoiceLinesTable).where(eq(invoiceLinesTable.invoiceId, id));
    res.json(formatInvoice({ ...updated, dateCreation: updated.createdAt }, client, lines));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Erreur serveur" });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const { id } = DeleteInvoiceParams.parse({ id: parseInt(req.params.id) });
    const [existing] = await db.select().from(invoicesTable).where(eq(invoicesTable.id, id));
    if (!existing) return res.status(404).json({ error: "Facture introuvable" });

    if (LOCKED_STATUSES.includes(existing.statut)) {
      return res.status(400).json({ error: "Cette facture verrouillée ne peut pas être supprimée" });
    }

    await db.delete(invoicesTable).where(eq(invoicesTable.id, id));
    res.status(204).send();
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Erreur serveur" });
  }
});

router.patch("/:id/status", async (req, res) => {
  try {
    const { id } = UpdateInvoiceStatusParams.parse({ id: parseInt(req.params.id) });
    const { statut } = UpdateInvoiceStatusBody.parse(req.body);

    const [existing] = await db.select().from(invoicesTable).where(eq(invoicesTable.id, id));
    if (!existing) return res.status(404).json({ error: "Facture introuvable" });

    const shouldDeductStock =
      !existing.stockDeduit &&
      (statut === "pending" || statut === "paid") &&
      (existing.statut === "draft");

    if (shouldDeductStock) {
      const lines = await db.select().from(invoiceLinesTable).where(eq(invoiceLinesTable.invoiceId, id));
      for (const line of lines) {
        const qty = parseFloat(String(line.quantite));
        await db
          .update(articlesTable)
          .set({ stock: sql`GREATEST(0, ${articlesTable.stock} - ${Math.ceil(qty)})` })
          .where(eq(articlesTable.id, line.articleId));
      }
    }

    const shouldRestoreStock =
      existing.stockDeduit &&
      statut === "cancelled" &&
      LOCKED_STATUSES.includes(existing.statut);

    if (shouldRestoreStock) {
      const lines = await db.select().from(invoiceLinesTable).where(eq(invoiceLinesTable.invoiceId, id));
      for (const line of lines) {
        const qty = parseFloat(String(line.quantite));
        await db
          .update(articlesTable)
          .set({ stock: sql`${articlesTable.stock} + ${Math.ceil(qty)}` })
          .where(eq(articlesTable.id, line.articleId));
      }
    }

    const [updated] = await db
      .update(invoicesTable)
      .set({
        statut,
        stockDeduit: shouldDeductStock ? true : shouldRestoreStock ? false : existing.stockDeduit,
        updatedAt: new Date(),
      })
      .where(eq(invoicesTable.id, id))
      .returning();

    const [client] = await db.select().from(clientsTable).where(eq(clientsTable.id, updated.clientId));
    res.json(formatInvoice({ ...updated, dateCreation: updated.createdAt, clientNom: client?.nom, clientEmail: client?.email }, client));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Erreur serveur" });
  }
});

router.post("/:id/credit-note", async (req, res) => {
  try {
    const { id } = CreateCreditNoteParams.parse({ id: parseInt(req.params.id) });
    const body = CreateCreditNoteBody.parse(req.body);

    const [original] = await db.select().from(invoicesTable).where(eq(invoicesTable.id, id));
    if (!original) return res.status(404).json({ error: "Facture introuvable" });

    const originalLines = await db.select().from(invoiceLinesTable).where(eq(invoiceLinesTable.invoiceId, id));

    const [countResult] = await db.select({ count: sql<number>`COUNT(*)` }).from(invoicesTable);
    const numero = generateInvoiceNumber("credit_note", Number(countResult.count));

    const linesToUse = body.lignes && body.lignes.length > 0
      ? await Promise.all(
          body.lignes.map(async (ligne) => {
            const [article] = await db.select().from(articlesTable).where(eq(articlesTable.id, ligne.articleId));
            if (!article) throw new Error(`Article ${ligne.articleId} introuvable`);
            const prix = ligne.prixUnitaireHT ?? parseFloat(article.prixUnitaireHT);
            const tva = parseFloat(article.tauxTVA);
            const qty = ligne.quantite;
            const lineHT = prix * qty;
            const lineTVA = lineHT * (tva / 100);
            return {
              articleId: ligne.articleId,
              articleNom: article.nom,
              articleReference: article.reference ?? null,
              description: ligne.description ?? null,
              quantite: String(qty),
              prixUnitaireHT: String(prix),
              tauxTVA: String(tva),
              totalHT: String(lineHT),
              totalTVA: String(lineTVA),
              totalTTC: String(lineHT + lineTVA),
            };
          })
        )
      : originalLines.map((l) => ({
          articleId: l.articleId,
          articleNom: l.articleNom,
          articleReference: l.articleReference ?? null,
          description: l.description ?? null,
          quantite: l.quantite,
          prixUnitaireHT: l.prixUnitaireHT,
          tauxTVA: l.tauxTVA,
          totalHT: l.totalHT,
          totalTVA: l.totalTVA,
          totalTTC: l.totalTTC,
        }));

    const totalHT = linesToUse.reduce((sum, l) => sum + parseFloat(String(l.totalHT)), 0);
    const totalTVA = linesToUse.reduce((sum, l) => sum + parseFloat(String(l.totalTVA)), 0);
    const totalTTC = totalHT + totalTVA;

    const [creditNote] = await db
      .insert(invoicesTable)
      .values({
        numero,
        type: "credit_note",
        clientId: original.clientId,
        statut: "pending",
        totalHT: String(totalHT),
        totalTVA: String(totalTVA),
        totalTTC: String(totalTTC),
        dateEmission: new Date(),
        notes: body.raison,
        originalInvoiceId: id,
        stockDeduit: false,
      })
      .returning();

    await db.insert(invoiceLinesTable).values(linesToUse.map((l) => ({ ...l, invoiceId: creditNote.id })));

    const [client] = await db.select().from(clientsTable).where(eq(clientsTable.id, creditNote.clientId));
    res.status(201).json(formatInvoice({ ...creditNote, dateCreation: creditNote.createdAt, clientNom: client?.nom }, client));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Erreur serveur" });
  }
});

router.get("/:id/print", async (req, res) => {
  try {
    const { id } = GetInvoicePrintParams.parse({ id: parseInt(req.params.id) });
    const [inv] = await db.select().from(invoicesTable).where(eq(invoicesTable.id, id));
    if (!inv) return res.status(404).json({ error: "Facture introuvable" });

    const [client] = await db.select().from(clientsTable).where(eq(clientsTable.id, inv.clientId));
    const lines = await db.select().from(invoiceLinesTable).where(eq(invoiceLinesTable.invoiceId, id));

    const totalHT = parseFloat(String(inv.totalHT));
    const totalTVA = parseFloat(String(inv.totalTVA));
    const totalTTC = parseFloat(String(inv.totalTTC));

    const statusLabels: Record<string, string> = {
      draft: "Brouillon",
      pending: "En attente",
      paid: "Payée",
      cancelled: "Annulée",
    };

    const html = `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${inv.type === "credit_note" ? "Avoir" : "Facture"} ${inv.numero}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: 'Arial', sans-serif; font-size: 14px; color: #1a1a1a; background: white; padding: 40px; }
    .invoice { max-width: 800px; margin: 0 auto; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 40px; padding-bottom: 20px; border-bottom: 2px solid #2563eb; }
    .company-info { flex: 1; }
    .company-name { font-size: 24px; font-weight: 700; color: #2563eb; margin-bottom: 4px; }
    .company-details { font-size: 12px; color: #666; line-height: 1.6; }
    .logo-placeholder { width: 100px; height: 60px; background: #f0f4ff; border: 2px dashed #2563eb; display: flex; align-items: center; justify-content: center; font-size: 11px; color: #2563eb; border-radius: 6px; }
    .invoice-meta { margin-bottom: 30px; }
    .invoice-title { font-size: 28px; font-weight: 700; color: #1a1a1a; margin-bottom: 8px; }
    .invoice-number { font-size: 16px; color: #2563eb; font-weight: 600; margin-bottom: 4px; }
    .invoice-dates { font-size: 12px; color: #666; }
    .parties { display: flex; gap: 40px; margin-bottom: 30px; }
    .party { flex: 1; padding: 16px; background: #f8fafc; border-radius: 8px; }
    .party-label { font-size: 11px; font-weight: 700; text-transform: uppercase; color: #6b7280; margin-bottom: 8px; letter-spacing: 0.05em; }
    .party-name { font-size: 16px; font-weight: 600; margin-bottom: 4px; }
    .party-details { font-size: 12px; color: #4b5563; line-height: 1.6; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
    th { background: #2563eb; color: white; padding: 10px 12px; text-align: left; font-size: 12px; font-weight: 600; }
    th:last-child, td:last-child { text-align: right; }
    td { padding: 10px 12px; font-size: 13px; border-bottom: 1px solid #e5e7eb; }
    tr:nth-child(even) td { background: #f9fafb; }
    .totals { display: flex; justify-content: flex-end; margin-bottom: 30px; }
    .totals-table { width: 280px; }
    .totals-table td { border: none; padding: 6px 8px; }
    .totals-table .label { color: #6b7280; }
    .totals-table .grand-total { font-size: 16px; font-weight: 700; color: #2563eb; border-top: 2px solid #2563eb; padding-top: 8px; }
    .notes { padding: 16px; background: #f0f9ff; border-left: 4px solid #2563eb; border-radius: 4px; font-size: 12px; margin-bottom: 20px; }
    .footer { text-align: center; font-size: 11px; color: #9ca3af; padding-top: 20px; border-top: 1px solid #e5e7eb; }
    .status-badge { display: inline-block; padding: 4px 12px; border-radius: 20px; font-size: 11px; font-weight: 600; }
    .status-paid { background: #dcfce7; color: #166534; }
    .status-pending { background: #fef9c3; color: #854d0e; }
    .status-draft { background: #f3f4f6; color: #374151; }
    .status-cancelled { background: #fee2e2; color: #991b1b; }
    @media print { body { padding: 20px; } }
  </style>
</head>
<body>
<div class="invoice">
  <div class="header">
    <div class="company-info">
      <div class="company-name">Votre Entreprise</div>
      <div class="company-details">
        Adresse de l'entreprise<br>
        Ville, Code postal<br>
        Téléphone: +33 1 XX XX XX XX<br>
        Email: contact@entreprise.fr<br>
        SIRET: XXX XXX XXX XXXXX
      </div>
    </div>
    <div class="logo-placeholder">LOGO</div>
  </div>

  <div class="invoice-meta">
    <div class="invoice-title">${inv.type === "credit_note" ? "FACTURE D'AVOIR" : "FACTURE"}</div>
    <div class="invoice-number">N° ${inv.numero}</div>
    <div class="invoice-dates">
      Date d'émission: ${new Date(inv.dateEmission).toLocaleDateString("fr-FR")}
      ${inv.dateEcheance ? ` | Échéance: ${new Date(inv.dateEcheance).toLocaleDateString("fr-FR")}` : ""}
      | Statut: <span class="status-badge status-${inv.statut}">${statusLabels[inv.statut] ?? inv.statut}</span>
    </div>
  </div>

  <div class="parties">
    <div class="party">
      <div class="party-label">Émetteur</div>
      <div class="party-name">Votre Entreprise</div>
      <div class="party-details">contact@entreprise.fr</div>
    </div>
    <div class="party">
      <div class="party-label">Client</div>
      <div class="party-name">${client?.nom ?? "—"}</div>
      <div class="party-details">
        ${client?.email ?? ""}<br>
        ${client?.telephone ? client.telephone + "<br>" : ""}
        ${client?.adresse ? client.adresse + "<br>" : ""}
        ${client?.codePostal ? client.codePostal + " " : ""}${client?.ville ?? ""}
        ${client?.siret ? "<br>SIRET: " + client.siret : ""}
      </div>
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th>Description</th>
        <th style="text-align:center">Qté</th>
        <th style="text-align:right">PU HT</th>
        <th style="text-align:center">TVA</th>
        <th style="text-align:right">Total HT</th>
        <th style="text-align:right">Total TTC</th>
      </tr>
    </thead>
    <tbody>
      ${lines
        .map(
          (l) => `<tr>
        <td>
          <strong>${l.articleNom}</strong>
          ${l.description ? `<br><span style="color:#6b7280;font-size:11px">${l.description}</span>` : ""}
          ${l.articleReference ? `<br><span style="color:#9ca3af;font-size:11px">Réf: ${l.articleReference}</span>` : ""}
        </td>
        <td style="text-align:center">${parseFloat(String(l.quantite))}</td>
        <td style="text-align:right">${parseFloat(String(l.prixUnitaireHT)).toFixed(2)} €</td>
        <td style="text-align:center">${parseFloat(String(l.tauxTVA))}%</td>
        <td style="text-align:right">${parseFloat(String(l.totalHT)).toFixed(2)} €</td>
        <td style="text-align:right">${parseFloat(String(l.totalTTC)).toFixed(2)} €</td>
      </tr>`
        )
        .join("")}
    </tbody>
  </table>

  <div class="totals">
    <table class="totals-table">
      <tr><td class="label">Total HT</td><td style="text-align:right">${totalHT.toFixed(2)} €</td></tr>
      <tr><td class="label">TVA</td><td style="text-align:right">${totalTVA.toFixed(2)} €</td></tr>
      <tr class="grand-total"><td class="label grand-total">Total TTC</td><td class="grand-total" style="text-align:right">${totalTTC.toFixed(2)} €</td></tr>
    </table>
  </div>

  ${inv.notes ? `<div class="notes"><strong>Notes:</strong> ${inv.notes}</div>` : ""}

  <div class="footer">
    Merci pour votre confiance — Votre Entreprise — TVA intracommunautaire: FR XX XXX XXX XXX
  </div>
</div>
<script>window.onload = function() { window.print(); }</script>
</body>
</html>`;

    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.send(html);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Erreur serveur" });
  }
});

router.get("/:id/pdf", async (req, res) => {
  try {
    const { id } = GetInvoicePdfParams.parse({ id: parseInt(req.params.id) });
    const printUrl = `/api/invoices/${id}/print`;
    res.redirect(printUrl);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Erreur serveur" });
  }
});

async function deductStock(lignes: { articleId: number; quantite: number }[]) {
  for (const ligne of lignes) {
    await db
      .update(articlesTable)
      .set({ stock: sql`GREATEST(0, ${articlesTable.stock} - ${Math.ceil(ligne.quantite)})` })
      .where(eq(articlesTable.id, ligne.articleId));
  }
}

export default router;
