import React, { useState, useEffect } from "react";
import { useRoute, useLocation, Link } from "wouter";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useListClients, useListArticles, useCreateInvoice, useUpdateInvoice, useGetInvoice } from "@workspace/api-client-react";
import { ArrowLeft, Plus, Trash2, Save, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { formatCurrency } from "@/lib/format";

const invoiceSchema = z.object({
  clientId: z.coerce.number().min(1, "Veuillez sélectionner un client"),
  dateEcheance: z.string().optional(),
  notes: z.string().optional(),
  statut: z.enum(["draft", "pending"]).default("draft"),
  lignes: z.array(z.object({
    articleId: z.coerce.number().min(1, "Article requis"),
    quantite: z.coerce.number().min(1, "Quantité > 0"),
    prixUnitaireHT: z.coerce.number().min(0),
    description: z.string().optional(),
    tauxTVA: z.coerce.number().optional() // kept for local calc state
  })).min(1, "Ajoutez au moins une ligne")
});

type InvoiceFormData = z.infer<typeof invoiceSchema>;

export default function InvoiceForm() {
  const [match, params] = useRoute("/invoices/:id/edit");
  const isEditing = match && params?.id !== "new";
  const invoiceId = isEditing ? parseInt(params!.id) : 0;
  
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  
  const { data: clients, isLoading: loadingClients } = useListClients();
  const { data: articles, isLoading: loadingArticles } = useListArticles();
  const { data: existingInvoice, isLoading: loadingInvoice } = useGetInvoice(invoiceId, { query: { enabled: isEditing } });

  const createMut = useCreateInvoice({ mutation: { 
    onSuccess: (res) => { toast({ title: "Facture créée" }); setLocation(`/invoices/${res.id}`); },
    onError: (err: any) => { toast({ title: "Erreur", description: err.message, variant: "destructive" }); }
  }});
  
  const updateMut = useUpdateInvoice({ mutation: {
    onSuccess: (res) => { toast({ title: "Facture mise à jour" }); setLocation(`/invoices/${res.id}`); },
    onError: (err: any) => { toast({ title: "Erreur", description: err.message, variant: "destructive" }); }
  }});

  const form = useForm<InvoiceFormData>({
    resolver: zodResolver(invoiceSchema),
    defaultValues: {
      clientId: 0,
      lignes: [{ articleId: 0, quantite: 1, prixUnitaireHT: 0, description: "", tauxTVA: 20 }],
      statut: "draft",
      notes: ""
    }
  });

  const { fields, append, remove } = useFieldArray({ control: form, name: "lignes" });

  useEffect(() => {
    if (isEditing && existingInvoice) {
      form.reset({
        clientId: existingInvoice.clientId,
        dateEcheance: existingInvoice.dateEcheance ? existingInvoice.dateEcheance.split('T')[0] : "",
        notes: existingInvoice.notes || "",
        statut: existingInvoice.statut as any,
        lignes: existingInvoice.lignes.map(l => ({
          articleId: l.articleId,
          quantite: l.quantite,
          prixUnitaireHT: l.prixUnitaireHT,
          description: l.description || "",
          tauxTVA: l.tauxTVA
        }))
      });
    }
  }, [isEditing, existingInvoice, form]);

  // Watch values for live calculation
  const watchLignes = form.watch("lignes");
  
  // Handle article selection auto-fill
  const handleArticleSelect = (index: number, articleId: string) => {
    const id = parseInt(articleId);
    const article = articles?.find(a => a.id === id);
    if (article) {
      form.setValue(`lignes.${index}.prixUnitaireHT`, article.prixUnitaireHT);
      form.setValue(`lignes.${index}.description`, article.description || article.nom);
      form.setValue(`lignes.${index}.tauxTVA`, article.tauxTVA);
    }
  };

  // Calculations
  const totals = watchLignes.reduce((acc, ligne) => {
    const q = Number(ligne.quantite) || 0;
    const p = Number(ligne.prixUnitaireHT) || 0;
    const t = Number(ligne.tauxTVA) || 0;
    
    const ht = q * p;
    const tva = ht * (t / 100);
    
    return {
      ht: acc.ht + ht,
      tva: acc.tva + tva,
      ttc: acc.ttc + ht + tva
    };
  }, { ht: 0, tva: 0, ttc: 0 });

  const onSubmit = (data: InvoiceFormData) => {
    // Check stock warnings before submit if moving to pending
    if (data.statut === "pending") {
      const stockErrors = data.lignes.map(l => {
        const article = articles?.find(a => a.id === l.articleId);
        if (article && article.stock < l.quantite) {
          return `${article.nom} (Stock: ${article.stock})`;
        }
        return null;
      }).filter(Boolean);

      if (stockErrors.length > 0) {
        if (!window.confirm(`Attention, stock insuffisant pour:\n${stockErrors.join('\n')}\n\nVoulez-vous quand même valider?`)) {
          return;
        }
      }
    }

    if (isEditing) {
      updateMut.mutate({ id: invoiceId, data });
    } else {
      createMut.mutate({ data: data as any });
    }
  };

  if ((isEditing && loadingInvoice) || loadingClients || loadingArticles) {
    return <div className="p-12 text-center">Chargement...</div>;
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-24">
      <Link href="/invoices" className="inline-flex items-center text-sm font-medium text-muted-foreground hover:text-foreground">
        <ArrowLeft className="w-4 h-4 mr-1" /> Retour aux factures
      </Link>

      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight">
          {isEditing ? `Modifier Facture ${existingInvoice?.numero}` : "Nouvelle Facture"}
        </h1>
      </div>

      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
        {/* Header Info */}
        <Card className="border-border shadow-sm">
          <CardContent className="p-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="text-sm font-medium text-foreground block mb-2">Client *</label>
                <select 
                  className="w-full bg-background border border-border rounded-xl px-4 py-2.5 outline-none focus:border-primary focus:ring-1 focus:ring-primary/20 transition-all"
                  {...form.register("clientId")}
                >
                  <option value="0">-- Sélectionner un client --</option>
                  {clients?.map(c => <option key={c.id} value={c.id}>{c.nom} ({c.siret ? `SIRET: ${c.siret}` : c.email})</option>)}
                </select>
                {form.formState.errors.clientId && <p className="text-xs text-destructive mt-1">{form.formState.errors.clientId.message}</p>}
              </div>
              <div>
                <label className="text-sm font-medium text-foreground block mb-2">Date d'échéance</label>
                <Input type="date" {...form.register("dateEcheance")} className="rounded-xl px-4 py-2.5 h-auto" />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Lines */}
        <Card className="border-border shadow-sm overflow-hidden">
          <div className="bg-muted/20 p-4 border-b border-border flex justify-between items-center">
            <h2 className="font-semibold text-lg">Lignes de facturation</h2>
            <Button type="button" variant="outline" size="sm" onClick={() => append({ articleId: 0, quantite: 1, prixUnitaireHT: 0, description: "", tauxTVA: 20 })}>
              <Plus className="w-4 h-4 mr-2" /> Ajouter une ligne
            </Button>
          </div>
          <div className="p-0 overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-muted-foreground uppercase bg-muted/10 border-b border-border">
                <tr>
                  <th className="px-4 py-3 font-medium w-1/3">Article</th>
                  <th className="px-4 py-3 font-medium w-1/4">Description</th>
                  <th className="px-4 py-3 font-medium w-24">Quantité</th>
                  <th className="px-4 py-3 font-medium w-32">Prix HT</th>
                  <th className="px-4 py-3 font-medium w-24">TVA %</th>
                  <th className="px-4 py-3 font-medium w-32 text-right">Total TTC</th>
                  <th className="px-4 py-3 font-medium w-12"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {fields.map((field, index) => {
                  const articleId = watchLignes[index]?.articleId;
                  const selectedArticle = articles?.find(a => a.id === Number(articleId));
                  const stockWarning = selectedArticle && Number(watchLignes[index]?.quantite) > selectedArticle.stock;
                  
                  const rowHT = (Number(watchLignes[index]?.quantite) || 0) * (Number(watchLignes[index]?.prixUnitaireHT) || 0);
                  const rowTTC = rowHT * (1 + (Number(watchLignes[index]?.tauxTVA) || 0) / 100);

                  return (
                    <tr key={field.id} className="bg-card">
                      <td className="px-4 py-3">
                        <select 
                          className={`w-full bg-background border rounded-lg px-3 py-2 text-sm outline-none focus:border-primary transition-all ${stockWarning ? 'border-amber-400 focus:border-amber-500' : 'border-border'}`}
                          {...form.register(`lignes.${index}.articleId`)}
                          onChange={(e) => {
                            form.register(`lignes.${index}.articleId`).onChange(e);
                            handleArticleSelect(index, e.target.value);
                          }}
                        >
                          <option value="0">-- Choisir --</option>
                          {articles?.map(a => <option key={a.id} value={a.id}>{a.reference} - {a.nom} (Stock: {a.stock})</option>)}
                        </select>
                        {stockWarning && <div className="text-[10px] text-amber-600 mt-1 flex items-center"><AlertTriangle className="w-3 h-3 mr-1"/> Stock: {selectedArticle.stock}</div>}
                      </td>
                      <td className="px-4 py-3">
                        <Input {...form.register(`lignes.${index}.description`)} className="h-9 text-sm" placeholder="Détails (optionnel)" />
                      </td>
                      <td className="px-4 py-3">
                        <Input type="number" step="0.01" {...form.register(`lignes.${index}.quantite`)} className="h-9 text-sm text-center" />
                      </td>
                      <td className="px-4 py-3">
                        <Input type="number" step="0.01" {...form.register(`lignes.${index}.prixUnitaireHT`)} className="h-9 text-sm text-right" />
                      </td>
                      <td className="px-4 py-3">
                        <Input type="number" step="0.1" {...form.register(`lignes.${index}.tauxTVA`)} className="h-9 text-sm text-center" />
                      </td>
                      <td className="px-4 py-3 text-right font-medium">
                        {formatCurrency(rowTTC)}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <Button type="button" variant="ghost" size="icon" className="text-destructive hover:bg-destructive/10 h-8 w-8" onClick={() => remove(index)}>
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            {form.formState.errors.lignes && <p className="text-sm text-destructive p-4 border-t border-border">{form.formState.errors.lignes.message}</p>}
          </div>
        </Card>

        {/* Totals & Footer */}
        <div className="flex flex-col md:flex-row justify-between items-start gap-6">
          <div className="w-full md:w-1/2 space-y-4">
            <label className="text-sm font-medium block">Notes / Mentions légales</label>
            <textarea 
              className="w-full bg-background border border-border rounded-xl p-4 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary/20 min-h-[120px]"
              placeholder="Conditions de paiement, RIB, mentions spécifiques..."
              {...form.register("notes")}
            />
          </div>
          
          <Card className="w-full md:w-80 border-border shadow-md bg-secondary/30">
            <CardContent className="p-6 space-y-3">
              <div className="flex justify-between text-muted-foreground">
                <span>Total HT</span>
                <span className="font-medium text-foreground">{formatCurrency(totals.ht)}</span>
              </div>
              <div className="flex justify-between text-muted-foreground">
                <span>Total TVA</span>
                <span className="font-medium text-foreground">{formatCurrency(totals.tva)}</span>
              </div>
              <div className="pt-3 border-t border-border flex justify-between items-center">
                <span className="text-lg font-bold text-foreground">Total TTC</span>
                <span className="text-2xl font-bold text-primary">{formatCurrency(totals.ttc)}</span>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Floating Action Bar */}
        <div className="fixed bottom-0 left-0 right-0 md:left-64 bg-background/80 backdrop-blur-md border-t border-border p-4 z-10 flex justify-end gap-3 shadow-[0_-4px_20px_-10px_rgba(0,0,0,0.1)]">
          <div className="flex items-center mr-auto ml-4 md:ml-8 gap-3">
            <label className="text-sm font-medium">Statut d'enregistrement:</label>
            <select {...form.register("statut")} className="bg-background border border-border rounded-lg px-3 py-2 text-sm font-medium">
              <option value="draft">Enregistrer comme Brouillon</option>
              <option value="pending">Valider (En attente de paiement)</option>
            </select>
          </div>
          <Button type="button" variant="outline" onClick={() => setLocation("/invoices")} className="rounded-xl px-6">
            Annuler
          </Button>
          <Button type="submit" disabled={createMut.isPending || updateMut.isPending} className="rounded-xl px-8 shadow-lg shadow-primary/20">
            <Save className="w-4 h-4 mr-2" />
            {isEditing ? "Mettre à jour" : "Créer la facture"}
          </Button>
        </div>
      </form>
    </div>
  );
}
