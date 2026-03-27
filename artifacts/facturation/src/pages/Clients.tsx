import React, { useState } from "react";
import { useListClients, useCreateClient, useUpdateClient, useDeleteClient } from "@workspace/api-client-react";
import { Plus, Search, MoreVertical, Edit, Trash2, Mail, Phone, ExternalLink } from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useToast } from "@/hooks/use-toast";
import { Link } from "wouter";

const clientSchema = z.object({
  nom: z.string().min(2, "Le nom est requis"),
  email: z.string().email("Email invalide"),
  telephone: z.string().optional(),
  adresse: z.string().optional(),
  ville: z.string().optional(),
  codePostal: z.string().optional(),
  pays: z.string().optional(),
  siret: z.string().optional(),
});

type ClientFormData = z.infer<typeof clientSchema>;

export default function Clients() {
  const [search, setSearch] = useState("");
  const { data: clients, isLoading, refetch } = useListClients({ search });
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<any>(null);
  const { toast } = useToast();

  const createMut = useCreateClient({ mutation: { onSuccess: () => { refetch(); setIsModalOpen(false); toast({ title: "Client créé" }); } }});
  const updateMut = useUpdateClient({ mutation: { onSuccess: () => { refetch(); setIsModalOpen(false); toast({ title: "Client modifié" }); } }});
  const deleteMut = useDeleteClient({ mutation: { onSuccess: () => { refetch(); toast({ title: "Client supprimé" }); } }});

  const form = useForm<ClientFormData>({
    resolver: zodResolver(clientSchema),
    defaultValues: {
      nom: "", email: "", telephone: "", adresse: "", ville: "", codePostal: "", pays: "", siret: ""
    }
  });

  const openModal = (client?: any) => {
    if (client) {
      setEditingClient(client);
      form.reset(client);
    } else {
      setEditingClient(null);
      form.reset({ nom: "", email: "", telephone: "", adresse: "", ville: "", codePostal: "", pays: "France", siret: "" });
    }
    setIsModalOpen(true);
  };

  const onSubmit = (data: ClientFormData) => {
    if (editingClient) {
      updateMut.mutate({ id: editingClient.id, data });
    } else {
      createMut.mutate({ data });
    }
  };

  const handleDelete = (id: number) => {
    if (confirm("Êtes-vous sûr de vouloir supprimer ce client ?")) {
      deleteMut.mutate({ id });
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Clients</h1>
          <p className="text-muted-foreground mt-1">Gérez votre base de contacts clients.</p>
        </div>
        <Button onClick={() => openModal()} className="rounded-xl shadow-md">
          <Plus className="w-4 h-4 mr-2" />
          Nouveau client
        </Button>
      </div>

      <div className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden">
        <div className="p-4 border-b border-border bg-muted/20">
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input 
              placeholder="Rechercher un client..." 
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
                <th className="px-6 py-4 font-medium">Nom & Contact</th>
                <th className="px-6 py-4 font-medium">Adresse</th>
                <th className="px-6 py-4 font-medium text-right">CA Total</th>
                <th className="px-6 py-4 font-medium text-center">Factures</th>
                <th className="px-6 py-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr><td colSpan={5} className="p-8 text-center"><div className="animate-spin w-6 h-6 border-2 border-primary border-t-transparent rounded-full mx-auto"></div></td></tr>
              ) : clients?.length === 0 ? (
                <tr><td colSpan={5} className="p-8 text-center text-muted-foreground">Aucun client trouvé.</td></tr>
              ) : (
                clients?.map((client) => (
                  <tr key={client.id} className="hover:bg-muted/30 transition-colors group">
                    <td className="px-6 py-4">
                      <div className="font-semibold text-foreground">{client.nom}</div>
                      <div className="text-xs text-muted-foreground mt-1 flex flex-col gap-0.5">
                        <span className="flex items-center gap-1"><Mail className="w-3 h-3"/> {client.email}</span>
                        {client.telephone && <span className="flex items-center gap-1"><Phone className="w-3 h-3"/> {client.telephone}</span>}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-muted-foreground">
                      {client.ville ? `${client.ville} ${client.codePostal ? `(${client.codePostal})` : ''}` : '-'}
                    </td>
                    <td className="px-6 py-4 text-right font-medium text-foreground">
                      {formatCurrency(client.totalAchats)}
                    </td>
                    <td className="px-6 py-4 text-center">
                      <span className="inline-flex items-center justify-center px-2 py-1 rounded-full bg-primary/10 text-primary text-xs font-semibold">
                        {client.nombreFactures || 0}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="opacity-0 group-hover:opacity-100 transition-opacity">
                            <MoreVertical className="w-4 h-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-40">
                          <DropdownMenuItem asChild>
                             <Link href={`/clients/${client.id}`} className="cursor-pointer flex items-center">
                               <ExternalLink className="w-4 h-4 mr-2" />
                               Voir détails
                             </Link>
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => openModal(client)} className="cursor-pointer">
                            <Edit className="w-4 h-4 mr-2" />
                            Modifier
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleDelete(client.id)} className="text-destructive cursor-pointer focus:text-destructive">
                            <Trash2 className="w-4 h-4 mr-2" />
                            Supprimer
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="sm:max-w-[500px] rounded-2xl">
          <DialogHeader>
            <DialogTitle>{editingClient ? "Modifier le client" : "Nouveau client"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 pt-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2">
                <label className="text-sm font-medium">Nom de l'entreprise / Contact *</label>
                <Input {...form.register("nom")} className="mt-1.5" />
                {form.formState.errors.nom && <p className="text-xs text-destructive mt-1">{form.formState.errors.nom.message}</p>}
              </div>
              <div className="col-span-2 sm:col-span-1">
                <label className="text-sm font-medium">Email *</label>
                <Input {...form.register("email")} type="email" className="mt-1.5" />
                {form.formState.errors.email && <p className="text-xs text-destructive mt-1">{form.formState.errors.email.message}</p>}
              </div>
              <div className="col-span-2 sm:col-span-1">
                <label className="text-sm font-medium">Téléphone</label>
                <Input {...form.register("telephone")} className="mt-1.5" />
              </div>
              <div className="col-span-2">
                <label className="text-sm font-medium">Adresse</label>
                <Input {...form.register("adresse")} className="mt-1.5" />
              </div>
              <div className="col-span-1">
                <label className="text-sm font-medium">Code Postal</label>
                <Input {...form.register("codePostal")} className="mt-1.5" />
              </div>
              <div className="col-span-1">
                <label className="text-sm font-medium">Ville</label>
                <Input {...form.register("ville")} className="mt-1.5" />
              </div>
              <div className="col-span-2">
                <label className="text-sm font-medium">N° SIRET</label>
                <Input {...form.register("siret")} className="mt-1.5" />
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
