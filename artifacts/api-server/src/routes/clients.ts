import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { clientsTable, invoicesTable } from "@workspace/db/schema";
import { eq, ilike, or, sql } from "drizzle-orm";
import {
  CreateClientBody,
  UpdateClientBody,
  ListClientsQueryParams,
  GetClientParams,
  UpdateClientParams,
  DeleteClientParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/", async (req, res) => {
  try {
    const query = ListClientsQueryParams.parse(req.query);
    let clientsQuery = db.select().from(clientsTable);

    if (query.search) {
      const search = `%${query.search}%`;
      const results = await db
        .select()
        .from(clientsTable)
        .where(or(ilike(clientsTable.nom, search), ilike(clientsTable.email, search)));

      const withStats = await Promise.all(
        results.map(async (client) => {
          const stats = await db
            .select({
              totalAchats: sql<number>`COALESCE(SUM(CAST(${invoicesTable.totalTTC} AS NUMERIC)), 0)`,
              nombreFactures: sql<number>`COUNT(*)`,
            })
            .from(invoicesTable)
            .where(eq(invoicesTable.clientId, client.id));
          return { ...client, ...stats[0] };
        })
      );
      return res.json(withStats);
    }

    const clients = await db.select().from(clientsTable).orderBy(clientsTable.nom);
    const withStats = await Promise.all(
      clients.map(async (client) => {
        const stats = await db
          .select({
            totalAchats: sql<number>`COALESCE(SUM(CAST(${invoicesTable.totalTTC} AS NUMERIC)), 0)`,
            nombreFactures: sql<number>`COUNT(*)`,
          })
          .from(invoicesTable)
          .where(eq(invoicesTable.clientId, client.id));
        return { ...client, ...stats[0] };
      })
    );
    res.json(withStats);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Erreur serveur" });
  }
});

router.post("/", async (req, res) => {
  try {
    const body = CreateClientBody.parse(req.body);
    const [client] = await db.insert(clientsTable).values(body).returning();
    res.status(201).json({ ...client, totalAchats: 0, nombreFactures: 0 });
  } catch (err) {
    req.log.error(err);
    res.status(400).json({ error: "Données invalides" });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const { id } = GetClientParams.parse({ id: parseInt(req.params.id) });
    const [client] = await db.select().from(clientsTable).where(eq(clientsTable.id, id));
    if (!client) return res.status(404).json({ error: "Client introuvable" });

    const stats = await db
      .select({
        totalAchats: sql<number>`COALESCE(SUM(CAST(${invoicesTable.totalTTC} AS NUMERIC)), 0)`,
        nombreFactures: sql<number>`COUNT(*)`,
      })
      .from(invoicesTable)
      .where(eq(invoicesTable.clientId, id));

    const invoices = await db.select().from(invoicesTable).where(eq(invoicesTable.clientId, id)).orderBy(invoicesTable.dateEmission);

    res.json({ ...client, ...stats[0], invoices });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Erreur serveur" });
  }
});

router.put("/:id", async (req, res) => {
  try {
    const { id } = UpdateClientParams.parse({ id: parseInt(req.params.id) });
    const body = UpdateClientBody.parse(req.body);
    const [client] = await db
      .update(clientsTable)
      .set({ ...body, updatedAt: new Date() })
      .where(eq(clientsTable.id, id))
      .returning();
    if (!client) return res.status(404).json({ error: "Client introuvable" });
    res.json(client);
  } catch (err) {
    req.log.error(err);
    res.status(400).json({ error: "Données invalides" });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const { id } = DeleteClientParams.parse({ id: parseInt(req.params.id) });
    await db.delete(clientsTable).where(eq(clientsTable.id, id));
    res.status(204).send();
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Erreur serveur" });
  }
});

export default router;
