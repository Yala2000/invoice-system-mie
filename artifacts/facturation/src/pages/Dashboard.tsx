import React from "react";
import { useGetDashboardStats, useListInvoices } from "@workspace/api-client-react";
import { formatCurrency } from "@/lib/format";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Euro, FileText, CheckCircle2, Clock, AlertCircle, Users, Package } from "lucide-react";
import { InvoiceBadge } from "@/components/StatusBadge";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";

export default function Dashboard() {
  const { data: stats, isLoading: statsLoading } = useGetDashboardStats();
  const { data: recentInvoices, isLoading: invoicesLoading } = useListInvoices(); // Ideally this would accept a limit param

  if (statsLoading || invoicesLoading) {
    return <div className="flex items-center justify-center h-64"><div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full"></div></div>;
  }

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Tableau de bord</h1>
          <p className="text-muted-foreground mt-1">Bienvenue sur votre espace de facturation.</p>
        </div>
        <Link href="/invoices/new" className="inline-flex items-center justify-center whitespace-nowrap rounded-xl text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground hover:bg-primary/90 shadow-md shadow-primary/20 h-10 px-4 py-2">
          Nouvelle facture
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
        <StatCard 
          title="Chiffre d'affaires (Mois)" 
          value={formatCurrency(stats?.chiffreAffaireMois)} 
          icon={Euro}
          description="Total encaissé ce mois"
          color="bg-primary/10 text-primary"
        />
        <StatCard 
          title="Factures en attente" 
          value={stats?.facturesEnAttente?.toString() || "0"} 
          icon={Clock}
          description="En attente de paiement"
          color="bg-amber-500/10 text-amber-600"
        />
        <StatCard 
          title="Factures payées" 
          value={stats?.facturesPayees?.toString() || "0"} 
          icon={CheckCircle2}
          description="Total des factures réglées"
          color="bg-emerald-500/10 text-emerald-600"
        />
        <StatCard 
          title="Articles stock bas" 
          value={stats?.articlesStockBas?.toString() || "0"} 
          icon={AlertCircle}
          description="À réapprovisionner"
          color="bg-rose-500/10 text-rose-600"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold">Factures récentes</h2>
            <Link href="/invoices" className="text-sm font-medium text-primary hover:underline">Voir tout</Link>
          </div>
          <Card className="border-border shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-xs text-muted-foreground uppercase bg-muted/50 border-b border-border">
                  <tr>
                    <th className="px-6 py-4 font-medium">N° Facture</th>
                    <th className="px-6 py-4 font-medium">Client</th>
                    <th className="px-6 py-4 font-medium">Montant TTC</th>
                    <th className="px-6 py-4 font-medium">Statut</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {recentInvoices?.slice(0, 5).map((invoice) => (
                    <tr key={invoice.id} className="bg-card hover:bg-muted/30 transition-colors">
                      <td className="px-6 py-4 font-mono font-medium text-foreground">
                        <Link href={`/invoices/${invoice.id}`} className="hover:text-primary transition-colors">
                          {invoice.numero}
                        </Link>
                      </td>
                      <td className="px-6 py-4">{invoice.clientNom}</td>
                      <td className="px-6 py-4 font-medium">{formatCurrency(invoice.totalTTC)}</td>
                      <td className="px-6 py-4">
                        <InvoiceBadge status={invoice.statut} />
                      </td>
                    </tr>
                  ))}
                  {(!recentInvoices || recentInvoices.length === 0) && (
                    <tr>
                      <td colSpan={4} className="px-6 py-8 text-center text-muted-foreground">
                        Aucune facture trouvée.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>

        <div className="space-y-4">
          <h2 className="text-xl font-semibold">Actions rapides</h2>
          <Card className="border-border shadow-sm">
            <CardContent className="p-6 flex flex-col gap-3">
              <Link href="/clients" className="flex items-center gap-3 p-3 rounded-xl border border-border hover:border-primary/50 hover:bg-primary/5 transition-all group">
                <div className="p-2 rounded-lg bg-primary/10 text-primary group-hover:scale-110 transition-transform">
                  <Users className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-medium">Gérer les clients</div>
                  <div className="text-xs text-muted-foreground">Ajouter ou modifier</div>
                </div>
              </Link>
              <Link href="/articles" className="flex items-center gap-3 p-3 rounded-xl border border-border hover:border-primary/50 hover:bg-primary/5 transition-all group">
                <div className="p-2 rounded-lg bg-primary/10 text-primary group-hover:scale-110 transition-transform">
                  <Package className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-medium">Catalogue articles</div>
                  <div className="text-xs text-muted-foreground">Mettre à jour le stock</div>
                </div>
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function StatCard({ title, value, icon: Icon, description, color }: any) {
  return (
    <Card className="border-border/60 shadow-sm hover:shadow-md transition-shadow">
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
        <div className={`p-2 rounded-lg ${color}`}>
          <Icon className="w-4 h-4" />
        </div>
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold tracking-tight text-foreground">{value}</div>
        <p className="text-xs text-muted-foreground mt-1">{description}</p>
      </CardContent>
    </Card>
  );
}
