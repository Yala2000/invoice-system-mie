import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { articlesTable } from "@workspace/db/schema";
import { eq, ilike, or } from "drizzle-orm";
import {
  CreateArticleBody,
  UpdateArticleBody,
  ListArticlesQueryParams,
  GetArticleParams,
  UpdateArticleParams,
  DeleteArticleParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/", async (req, res) => {
  try {
    const query = ListArticlesQueryParams.parse(req.query);
    let articles;
    if (query.search) {
      const search = `%${query.search}%`;
      articles = await db
        .select()
        .from(articlesTable)
        .where(or(ilike(articlesTable.nom, search), ilike(articlesTable.reference ?? articlesTable.nom, search)));
    } else {
      articles = await db.select().from(articlesTable).orderBy(articlesTable.nom);
    }

    res.json(
      articles.map((a) => ({
        ...a,
        prixUnitaireHT: parseFloat(a.prixUnitaireHT),
        tauxTVA: parseFloat(a.tauxTVA),
      }))
    );
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Erreur serveur" });
  }
});

router.post("/", async (req, res) => {
  try {
    const body = CreateArticleBody.parse(req.body);
    const [article] = await db
      .insert(articlesTable)
      .values({
        ...body,
        prixUnitaireHT: String(body.prixUnitaireHT),
        tauxTVA: String(body.tauxTVA ?? 20),
        stock: body.stock ?? 0,
        actif: body.actif ?? true,
      })
      .returning();
    res.status(201).json({
      ...article,
      prixUnitaireHT: parseFloat(article.prixUnitaireHT),
      tauxTVA: parseFloat(article.tauxTVA),
    });
  } catch (err) {
    req.log.error(err);
    res.status(400).json({ error: "Données invalides" });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const { id } = GetArticleParams.parse({ id: parseInt(req.params.id) });
    const [article] = await db.select().from(articlesTable).where(eq(articlesTable.id, id));
    if (!article) return res.status(404).json({ error: "Article introuvable" });
    res.json({
      ...article,
      prixUnitaireHT: parseFloat(article.prixUnitaireHT),
      tauxTVA: parseFloat(article.tauxTVA),
    });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Erreur serveur" });
  }
});

router.put("/:id", async (req, res) => {
  try {
    const { id } = UpdateArticleParams.parse({ id: parseInt(req.params.id) });
    const body = UpdateArticleBody.parse(req.body);
    const updateData: Record<string, unknown> = { ...body, updatedAt: new Date() };
    if (body.prixUnitaireHT !== undefined) updateData.prixUnitaireHT = String(body.prixUnitaireHT);
    if (body.tauxTVA !== undefined) updateData.tauxTVA = String(body.tauxTVA);

    const [article] = await db
      .update(articlesTable)
      .set(updateData as Parameters<typeof db.update>[0] extends { set: (v: infer V) => unknown } ? V : never)
      .where(eq(articlesTable.id, id))
      .returning();
    if (!article) return res.status(404).json({ error: "Article introuvable" });
    res.json({
      ...article,
      prixUnitaireHT: parseFloat(article.prixUnitaireHT),
      tauxTVA: parseFloat(article.tauxTVA),
    });
  } catch (err) {
    req.log.error(err);
    res.status(400).json({ error: "Données invalides" });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const { id } = DeleteArticleParams.parse({ id: parseInt(req.params.id) });
    await db.delete(articlesTable).where(eq(articlesTable.id, id));
    res.status(204).send();
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Erreur serveur" });
  }
});

export default router;
