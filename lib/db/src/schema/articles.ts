import { pgTable, serial, text, timestamp, numeric, integer, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const articlesTable = pgTable("articles", {
  id: serial("id").primaryKey(),
  nom: text("nom").notNull(),
  description: text("description"),
  prixUnitaireHT: numeric("prix_unitaire_ht", { precision: 10, scale: 2 }).notNull(),
  tauxTVA: numeric("taux_tva", { precision: 5, scale: 2 }).notNull().default("20.00"),
  stock: integer("stock").notNull().default(0),
  unite: text("unite").default("unité"),
  reference: text("reference"),
  categorie: text("categorie"),
  actif: boolean("actif").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertArticleSchema = createInsertSchema(articlesTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertArticle = z.infer<typeof insertArticleSchema>;
export type Article = typeof articlesTable.$inferSelect;
