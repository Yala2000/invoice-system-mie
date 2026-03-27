import { pgTable, serial, text, timestamp, numeric, integer, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { clientsTable } from "./clients";
import { articlesTable } from "./articles";

export const invoicesTable = pgTable("invoices", {
  id: serial("id").primaryKey(),
  numero: text("numero").notNull().unique(),
  type: text("type").notNull().default("invoice"), // 'invoice' | 'credit_note'
  clientId: integer("client_id").notNull().references(() => clientsTable.id),
  statut: text("statut").notNull().default("draft"), // draft | pending | paid | cancelled
  totalHT: numeric("total_ht", { precision: 12, scale: 2 }).notNull().default("0"),
  totalTVA: numeric("total_tva", { precision: 12, scale: 2 }).notNull().default("0"),
  totalTTC: numeric("total_ttc", { precision: 12, scale: 2 }).notNull().default("0"),
  dateEmission: timestamp("date_emission").defaultNow().notNull(),
  dateEcheance: timestamp("date_echeance"),
  notes: text("notes"),
  originalInvoiceId: integer("original_invoice_id"),
  stockDeduit: boolean("stock_deduit").default(false).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const invoiceLinesTable = pgTable("invoice_lines", {
  id: serial("id").primaryKey(),
  invoiceId: integer("invoice_id").notNull().references(() => invoicesTable.id, { onDelete: "cascade" }),
  articleId: integer("article_id").notNull().references(() => articlesTable.id),
  articleNom: text("article_nom").notNull(),
  articleReference: text("article_reference"),
  description: text("description"),
  quantite: numeric("quantite", { precision: 10, scale: 2 }).notNull(),
  prixUnitaireHT: numeric("prix_unitaire_ht", { precision: 10, scale: 2 }).notNull(),
  tauxTVA: numeric("taux_tva", { precision: 5, scale: 2 }).notNull(),
  totalHT: numeric("total_ht", { precision: 12, scale: 2 }).notNull(),
  totalTVA: numeric("total_tva", { precision: 12, scale: 2 }).notNull(),
  totalTTC: numeric("total_ttc", { precision: 12, scale: 2 }).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertInvoiceSchema = createInsertSchema(invoicesTable).omit({ id: true, createdAt: true, updatedAt: true });
export const insertInvoiceLineSchema = createInsertSchema(invoiceLinesTable).omit({ id: true, createdAt: true });
export type InsertInvoice = z.infer<typeof insertInvoiceSchema>;
export type InsertInvoiceLine = z.infer<typeof insertInvoiceLineSchema>;
export type Invoice = typeof invoicesTable.$inferSelect;
export type InvoiceLine = typeof invoiceLinesTable.$inferSelect;
