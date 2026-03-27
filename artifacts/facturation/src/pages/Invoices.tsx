import React, { useState } from "react";
import { useListInvoices, useExportSales } from "@workspace/api-client-react";
import { Plus, Search, Filter, Download, MoreVertical, Eye, Printer, FileText } from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { InvoiceBadge } from "@/components/StatusBadge";
import { Link } from "wouter";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

export default function Invoices() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  
  // Use typed params as expected by generated hook
  const queryParams: any = {};
  if (search) queryParams.search = search;
  if (statusFilter !== "all") queryParams.status = statusFilter;

  const { data: invoices, isLoading } = useListInvoices(queryParams);

  const handleExport = async () => {
    try {
      const result = await fetch('/api/exports/sales?format=csv');
      const blob = await result.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `export-factures-${new Date().toISOString().split('T')[0]}.csv`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (e) {
      console.error("Export failed", e);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Factures</h1>
          <p className="text-muted-foreground mt-1">Gérez vos factures et suivez les paiements.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={handleExport} className="rounded-xl">
            <Download className="w-4 h-4 mr-2" />
            Exporter CSV
          </Button>
          <Link href="/invoices/new">
            <Button className="rounded-xl shadow-md">
              <Plus className="w-4 h-4 mr-2" />
              Nouvelle facture
            </Button>
          </Link>
        </div>
      </div>

      <div className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden">
        <div className="p-4 border-b border-border bg-muted/20 flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input 
              placeholder="Rechercher par numéro ou client..." 
              className="pl-9 bg-background rounded-xl border-border/60"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-muted-foreground" />
            <select 
              className="text-sm bg-background border border-border/60 rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-primary/20"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">Tous les statuts</option>
              <option value="draft">Brouillon</option>
              <option value="pending">En attente</option>
              <option value="paid">Payée</option>
              <option value="cancelled">Annulée</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-muted-foreground uppercase bg-muted/30">
              <tr>
                <th className="px-6 py-4 font-medium">N° Facture</th>
                <th className="px-6 py-4 font-medium">Date d'émission</th>
                <th className="px-6 py-4 font-medium">Client</th>
                <th className="px-6 py-4 font-medium text-right">Montant HT</th>
                <th className="px-6 py-4 font-medium text-right">Montant TTC</th>
                <th className="px-6 py-4 font-medium text-center">Statut</th>
                <th className="px-6 py-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr><td colSpan={7} className="p-8 text-center"><div className="animate-spin w-6 h-6 border-2 border-primary border-t-transparent rounded-full mx-auto"></div></td></tr>
              ) : invoices?.length === 0 ? (
                <tr><td colSpan={7} className="p-12 text-center">
                  <div className="flex flex-col items-center justify-center text-muted-foreground">
                    <FileText className="w-12 h-12 mb-3 text-muted-foreground/50" />
                    <p>Aucune facture trouvée.</p>
                  </div>
                </td></tr>
              ) : (
                invoices?.map((invoice) => (
                  <tr key={invoice.id} className="hover:bg-muted/30 transition-colors group">
                    <td className="px-6 py-4 font-mono font-medium text-foreground">
                      <Link href={`/invoices/${invoice.id}`} className="hover:text-primary transition-colors">
                        {invoice.numero}
                      </Link>
                      {invoice.type === 'credit_note' && <span className="ml-2 text-[10px] bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded uppercase">Avoir</span>}
                    </td>
                    <td className="px-6 py-4 text-muted-foreground">{formatDate(invoice.dateEmission)}</td>
                    <td className="px-6 py-4 font-medium">{invoice.clientNom}</td>
                    <td className="px-6 py-4 text-right text-muted-foreground">{formatCurrency(invoice.totalHT)}</td>
                    <td className="px-6 py-4 text-right font-bold text-foreground">{formatCurrency(invoice.totalTTC)}</td>
                    <td className="px-6 py-4 text-center">
                      <InvoiceBadge status={invoice.statut} />
                    </td>
                    <td className="px-6 py-4 text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="opacity-0 group-hover:opacity-100 transition-opacity">
                            <MoreVertical className="w-4 h-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem asChild>
                            <Link href={`/invoices/${invoice.id}`} className="cursor-pointer flex items-center">
                              <Eye className="w-4 h-4 mr-2" />
                              Voir détails
                            </Link>
                          </DropdownMenuItem>
                          <DropdownMenuItem asChild>
                            <a href={`/api/invoices/${invoice.id}/pdf`} target="_blank" rel="noopener noreferrer" className="cursor-pointer flex items-center">
                              <Download className="w-4 h-4 mr-2" />
                              Télécharger PDF
                            </a>
                          </DropdownMenuItem>
                          <DropdownMenuItem asChild>
                            <a href={`/invoices/${invoice.id}/print`} target="_blank" rel="noopener noreferrer" className="cursor-pointer flex items-center">
                              <Printer className="w-4 h-4 mr-2" />
                              Imprimer
                            </a>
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
    </div>
  );
}
