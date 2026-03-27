import React, { useState } from "react";
import { useListArticles, useCreateArticle, useUpdateArticle, useDeleteArticle } from "@workspace/api-client-react";
import { Plus, Search, MoreVertical, Edit, Trash2, AlertTriangle } from "lucide-react";
import { formatCurrency } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useToast } from "@/hooks/use-toast";

const articleSchema = z.object({
  nom: z.string().min(2, "Le nom est requis"),
  description: z.string().optional(),
  reference: z.string().optional(),
  prixUnitaireHT: z.coerce.number().min(0, "Doit être positif"),
  tauxTVA: z.coerce.number().min(0, "Doit être positif"),
  stock: z.coerce.number().int(),
  unite: z.string().optional(),
});

type ArticleFormData = z.infer<typeof articleSchema>;

export default function Articles() {
  const [search, setSearch] = useState("");
  const { data: articles, isLoading, refetch } = useListArticles({ search });
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingArticle, setEditingArticle] = useState<any>(null);
  const { toast } = useToast();

  const createMut = useCreateArticle({ mutation: { onSuccess: () => { refetch(); setIsModalOpen(false); toast({ title: "Article créé" }); } }});
  const updateMut = useUpdateArticle({ mutation: { onSuccess: () => { refetch(); setIsModalOpen(false); toast({ title: "Article modifié" }); } }});
  const deleteMut = useDeleteArticle({ mutation: { onSuccess: () => { refetch(); toast({ title: "Article supprimé" }); } }});

  const form = useForm<ArticleFormData>({
    resolver: zodResolver(articleSchema),
    defaultValues: {
      nom: "", description: "", reference: "", prixUnitaireHT: 0, tauxTVA: 20, stock: 0, unite: "pièce"
    }
  });

  const openModal = (article?: any) => {
    if (article) {
      setEditingArticle(article);
      form.reset(article);
    } else {
      setEditingArticle(null);
      form.reset({ nom: "", description: "", reference: "", prixUnitaireHT: 0, tauxTVA: 20, stock: 0, unite: "pièce" });
    }
    setIsModalOpen(true);
  };

  const onSubmit = (data: ArticleFormData) => {
    if (editingArticle) {
      updateMut.mutate({ id: editingArticle.id, data: { ...data, actif: true } });
    } else {
      createMut.mutate({ data: { ...data, actif: true } });
    }
  };

  const handleDelete = (id: number) => {
    if (confirm("Êtes-vous sûr de vouloir supprimer cet article ?")) {
      deleteMut.mutate({ id });
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Catalogue Articles</h1>
          <p className="text-muted-foreground mt-1">Gérez vos produits, services et niveaux de stock.</p>
        </div>
        <Button onClick={() => openModal()} className="rounded-xl shadow-md">
          <Plus className="w-4 h-4 mr-2" />
          Nouvel article
        </Button>
      </div>

      <div className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden">
        <div className="p-4 border-b border-border bg-muted/20">
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input 
              placeholder="Rechercher par nom ou référence..." 
              className="pl-9 bg-background rounded-xl border-border/60 focus-visible:ring-primary/20"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-muted-foreground uppercase bg-muted/30">
              <tr>
                <th className="px-6 py-4 font-medium">Référence</th>
                <th className="px-6 py-4 font-medium">Nom de l'article</th>
                <th className="px-6 py-4 font-medium text-right">Prix HT</th>
                <th className="px-6 py-4 font-medium text-right">TVA</th>
                <th className="px-6 py-4 font-medium text-center">Stock</th>
                <th className="px-6 py-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr><td colSpan={6} className="p-8 text-center"><div className="animate-spin w-6 h-6 border-2 border-primary border-t-transparent rounded-full mx-auto"></div></td></tr>
              ) : articles?.length === 0 ? (
                <tr><td colSpan={6} className="p-8 text-center text-muted-foreground">Aucun article trouvé.</td></tr>
              ) : (
                articles?.map((article) => {
                  const isLowStock = article.stock <= 5;
                  const isOutOfStock = article.stock <= 0;
                  
                  return (
                  <tr key={article.id} className="hover:bg-muted/30 transition-colors group">
                    <td className="px-6 py-4 font-mono text-muted-foreground text-xs">{article.reference || '-'}</td>
                    <td className="px-6 py-4">
                      <div className="font-semibold text-foreground">{article.nom}</div>
                      {article.description && <div className="text-xs text-muted-foreground truncate max-w-xs">{article.description}</div>}
                    </td>
                    <td className="px-6 py-4 text-right font-medium text-foreground">{formatCurrency(article.prixUnitaireHT)}</td>
                    <td className="px-6 py-4 text-right text-muted-foreground">{article.tauxTVA}%</td>
                    <td className="px-6 py-4 text-center">
                      <div className={`inline-flex items-center justify-center px-2.5 py-1 rounded-full text-xs font-bold ${
                        isOutOfStock ? 'bg-destructive/10 text-destructive' : 
                        isLowStock ? 'bg-warning/20 text-amber-700' : 'bg-secondary text-secondary-foreground'
                      }`}>
                        {isOutOfStock || isLowStock ? <AlertTriangle className="w-3 h-3 mr-1" /> : null}
                        {article.stock} {article.unite}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="opacity-0 group-hover:opacity-100 transition-opacity">
                            <MoreVertical className="w-4 h-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => openModal(article)} className="cursor-pointer">
                            <Edit className="w-4 h-4 mr-2" />
                            Modifier
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleDelete(article.id)} className="text-destructive cursor-pointer">
                            <Trash2 className="w-4 h-4 mr-2" />
                            Supprimer
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </td>
                  </tr>
                )})
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="sm:max-w-[550px] rounded-2xl">
          <DialogHeader>
            <DialogTitle>{editingArticle ? "Modifier l'article" : "Nouvel article"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 pt-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2 sm:col-span-1">
                <label className="text-sm font-medium">Référence</label>
                <Input {...form.register("reference")} className="mt-1.5 font-mono" placeholder="REF-001" />
              </div>
              <div className="col-span-2 sm:col-span-1">
                <label className="text-sm font-medium">Nom de l'article *</label>
                <Input {...form.register("nom")} className="mt-1.5" />
                {form.formState.errors.nom && <p className="text-xs text-destructive mt-1">{form.formState.errors.nom.message}</p>}
              </div>
              
              <div className="col-span-2">
                <label className="text-sm font-medium">Description</label>
                <Input {...form.register("description")} className="mt-1.5" />
              </div>
              
              <div className="col-span-1">
                <label className="text-sm font-medium">Prix Unitaire HT (€) *</label>
                <Input type="number" step="0.01" {...form.register("prixUnitaireHT")} className="mt-1.5" />
                {form.formState.errors.prixUnitaireHT && <p className="text-xs text-destructive mt-1">{form.formState.errors.prixUnitaireHT.message}</p>}
              </div>
              <div className="col-span-1">
                <label className="text-sm font-medium">Taux TVA (%) *</label>
                <Input type="number" step="0.1" {...form.register("tauxTVA")} className="mt-1.5" />
              </div>
              
              <div className="col-span-1">
                <label className="text-sm font-medium">Stock en main *</label>
                <Input type="number" {...form.register("stock")} className="mt-1.5" />
              </div>
              <div className="col-span-1">
                <label className="text-sm font-medium">Unité (ex: pièce, h, kg)</label>
                <Input {...form.register("unite")} className="mt-1.5" />
              </div>
            </div>
            <DialogFooter className="pt-4">
              <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)}>Annuler</Button>
              <Button type="submit" disabled={createMut.isPending || updateMut.isPending}>
                {createMut.isPending || updateMut.isPending ? "Enregistrement..." : "Enregistrer"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
