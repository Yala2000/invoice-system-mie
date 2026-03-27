import React from "react";
import { useRoute, Link } from "wouter";
import { useGetClient } from "@workspace/api-client-react";
import { ArrowLeft, Mail, Phone, MapPin, Building, FileText } from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/format";
import { InvoiceBadge } from "@/components/StatusBadge";
import { Card, CardContent } from "@/components/ui/card";

export default function ClientDetail() {
  const [, params] = useRoute("/clients/:id");
  const id = params?.id ? parseInt(params.id) : 0;
  
  const { data: client, isLoading } = useGetClient(id);

  if (isLoading) return <div className="p-8 text-center">Chargement...</div>;
  if (!client) return <div className="p-8 text-center text-destructive">Client introuvable</div>;

  return (
    <div className="space-y-6 max-w-5xl mx-auto animate-in fade-in">
      <Link href="/clients" className="inline-flex items-center text-sm font-medium text-muted-foreground hover:text-foreground mb-2">
        <ArrowLeft className="w-4 h-4 mr-1" /> Retour aux clients
      </Link>
      
      <div className="flex flex-col md:flex-row gap-6">
        {/* Left Column - Details */}
        <div className="w-full md:w-1/3 space-y-6">
          <Card className="border-border shadow-sm overflow-hidden">
            <div className="bg-primary/5 p-6 border-b border-border">
              <div className="w-16 h-16 rounded-2xl bg-white shadow-sm flex items-center justify-center text-2xl font-bold text-primary mb-4">
                {client.nom.charAt(0).toUpperCase()}
              </div>
              <h1 className="text-2xl font-bold text-foreground">{client.nom}</h1>
              <p className="text-sm text-muted-foreground mt-1">Client depuis le {formatDate(client.createdAt)}</p>
            </div>
            <CardContent className="p-6 space-y-4">
              <div className="flex items-start gap-3 text-sm">
                <Mail className="w-4 h-4 text-muted-foreground mt-0.5" />
                <div>
                  <div className="font-medium text-foreground">Email</div>
                  <a href={`mailto:${client.email}`} className="text-primary hover:underline">{client.email}</a>
                </div>
              </div>
              {client.telephone && (
                <div className="flex items-start gap-3 text-sm">
                  <Phone className="w-4 h-4 text-muted-foreground mt-0.5" />
                  <div>
                    <div className="font-medium text-foreground">Téléphone</div>
                    <div className="text-muted-foreground">{client.telephone}</div>
                  </div>
                </div>
              )}
              {(client.adresse || client.ville) && (
                <div className="flex items-start gap-3 text-sm">
                  <MapPin className="w-4 h-4 text-muted-foreground mt-0.5" />
                  <div>
                    <div className="font-medium text-foreground">Adresse</div>
                    <div className="text-muted-foreground">
                      {client.adresse}<br/>
                      {client.codePostal} {client.ville}<br/>
                      {client.pays}
                    </div>
                  </div>
                </div>
              )}
              {client.siret && (
                <div className="flex items-start gap-3 text-sm">
                  <Building className="w-4 h-4 text-muted-foreground mt-0.5" />
                  <div>
                    <div className="font-medium text-foreground">SIRET</div>
                    <div className="text-muted-foreground font-mono">{client.siret}</div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="border-border shadow-sm">
            <CardContent className="p-6">
              <h3 className="font-semibold text-lg mb-4">Synthèse</h3>
              <div className="space-y-4">
                <div>
                  <div className="text-sm text-muted-foreground">Chiffre d'affaires total</div>
                  <div className="text-2xl font-bold text-primary">{formatCurrency(client.totalAchats)}</div>
                </div>
                <div>
                  <div className="text-sm text-muted-foreground">Factures générées</div>
                  <div className="text-xl font-semibold text-foreground">{client.nombreFactures || 0}</div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Column - Invoices */}
        <div className="w-full md:w-2/3 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold flex items-center gap-2">
              <FileText className="w-5 h-5 text-muted-foreground" />
              Historique des factures
            </h2>
            <Link href={`/invoices/new?clientId=${client.id}`} className="text-sm font-medium text-primary hover:underline bg-primary/10 px-3 py-1.5 rounded-lg">
              + Créer une facture
            </Link>
          </div>
          
          <Card className="border-border shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-xs text-muted-foreground uppercase bg-muted/30">
                  <tr>
                    <th className="px-6 py-4 font-medium">Numéro</th>
                    <th className="px-6 py-4 font-medium">Date</th>
                    <th className="px-6 py-4 font-medium text-right">Montant</th>
                    <th className="px-6 py-4 font-medium text-center">Statut</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {!client.invoices || client.invoices.length === 0 ? (
                    <tr><td colSpan={4} className="p-8 text-center text-muted-foreground">Aucune facture pour ce client.</td></tr>
                  ) : (
                    client.invoices.map((inv) => (
                      <tr key={inv.id} className="hover:bg-muted/30 transition-colors">
                        <td className="px-6 py-4 font-mono font-medium">
                          <Link href={`/invoices/${inv.id}`} className="hover:text-primary transition-colors">{inv.numero}</Link>
                        </td>
                        <td className="px-6 py-4 text-muted-foreground">{formatDate(inv.dateEmission)}</td>
                        <td className="px-6 py-4 text-right font-medium text-foreground">{formatCurrency(inv.totalTTC)}</td>
                        <td className="px-6 py-4 text-center"><InvoiceBadge status={inv.statut} /></td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
