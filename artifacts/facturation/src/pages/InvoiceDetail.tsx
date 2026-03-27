import React from "react";
import { useRoute, Link, useLocation } from "wouter";
import { useGetInvoice, useUpdateInvoiceStatus, useCreateCreditNote } from "@workspace/api-client-react";
import { ArrowLeft, Download, Printer, Edit, FileText, Lock, RefreshCcw } from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/format";
import { InvoiceBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";

export default function InvoiceDetail() {
  const [, params] = useRoute("/invoices/:id");
  const [, setLocation] = useLocation();
  const id = params?.id ? parseInt(params.id) : 0;
  
  const { data: invoice, isLoading, refetch } = useGetInvoice(id);
  const { toast } = useToast();
  
  const statusMut = useUpdateInvoiceStatus({
    mutation: {
      onSuccess: () => { refetch(); toast({ title: "Statut mis à jour" }); },
      onError: (err: any) => toast({ title: "Erreur", description: err.message, variant: "destructive" })
    }
  });

  const creditNoteMut = useCreateCreditNote({
    mutation: {
      onSuccess: (res) => { 
        toast({ title: "Avoir créé avec succès" }); 
        setLocation(`/invoices/${res.id}`);
      }
    }
  });

  if (isLoading) return <div className="p-12 text-center">Chargement...</div>;
  if (!invoice) return <div className="p-12 text-center text-destructive">Facture introuvable</div>;

  const isLocked = invoice.statut === 'paid' || invoice.statut === 'cancelled' || invoice.type === 'credit_note';
  const canEdit = invoice.statut === 'draft';

  const handleStatusChange = (newStatus: "draft"|"pending"|"paid"|"cancelled") => {
    if (confirm(`Passer la facture en statut : ${newStatus} ?`)) {
      statusMut.mutate({ id, data: { statut: newStatus } });
    }
  };

  const handleCreateCreditNote = () => {
    const raison = prompt("Raison de l'avoir :");
    if (raison) {
      creditNoteMut.mutate({ id, data: { raison } });
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-12 animate-in fade-in">
      <Link href="/invoices" className="inline-flex items-center text-sm font-medium text-muted-foreground hover:text-foreground">
        <ArrowLeft className="w-4 h-4 mr-1" /> Retour
      </Link>

      {/* Action Bar */}
      <div className="bg-card border border-border rounded-2xl p-4 shadow-sm flex flex-col md:flex-row justify-between items-center gap-4">
        <div className="flex items-center gap-4">
          <div className="text-2xl font-bold font-mono tracking-tight">{invoice.numero}</div>
          <InvoiceBadge status={invoice.statut} />
          {isLocked && <div className="flex items-center text-xs font-medium text-muted-foreground bg-muted px-2 py-1 rounded-md"><Lock className="w-3 h-3 mr-1"/> Verrouillée</div>}
        </div>
        
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex gap-1 mr-4">
            {invoice.statut === 'draft' && <Button variant="outline" size="sm" onClick={() => handleStatusChange('pending')}>Valider</Button>}
            {invoice.statut === 'pending' && <Button variant="outline" size="sm" className="bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100" onClick={() => handleStatusChange('paid')}>Marquer Payée</Button>}
            {(invoice.statut === 'draft' || invoice.statut === 'pending') && <Button variant="outline" size="sm" className="text-rose-600 border-rose-200 hover:bg-rose-50" onClick={() => handleStatusChange('cancelled')}>Annuler</Button>}
          </div>

          {!isLocked && canEdit && (
            <Link href={`/invoices/${invoice.id}/edit`}>
              <Button variant="secondary" size="sm"><Edit className="w-4 h-4 mr-2" /> Modifier</Button>
            </Link>
          )}
          
          {(invoice.statut === 'paid' || invoice.statut === 'pending') && invoice.type === 'invoice' && (
            <Button variant="secondary" size="sm" onClick={handleCreateCreditNote} disabled={creditNoteMut.isPending}>
              <RefreshCcw className="w-4 h-4 mr-2" /> Créer un avoir
            </Button>
          )}

          <a href={`/invoices/${invoice.id}/print`} target="_blank" rel="noopener noreferrer">
            <Button variant="outline" size="sm"><Printer className="w-4 h-4 mr-2" /> Imprimer</Button>
          </a>
          <a href={`/api/invoices/${invoice.id}/pdf`} target="_blank" rel="noopener noreferrer">
            <Button size="sm"><Download className="w-4 h-4 mr-2" /> PDF</Button>
          </a>
        </div>
      </div>

      {/* Invoice Document Preview */}
      <Card className="border-border shadow-lg bg-white text-slate-900 mx-auto overflow-hidden">
        <CardContent className="p-8 sm:p-12">
          {/* Header */}
          <div className="flex justify-between items-start border-b border-slate-200 pb-8 mb-8">
            <div>
              <div className="flex items-center gap-2 text-2xl font-bold text-slate-900 mb-4 tracking-tight">
                <div className="w-8 h-8 bg-blue-600 text-white rounded flex items-center justify-center"><FileText className="w-5 h-5"/></div>
                FacturoPro
              </div>
              <div className="text-sm text-slate-600 space-y-1">
                <p>123 Avenue des Champs-Élysées</p>
                <p>75008 Paris, France</p>
                <p>SIRET: 123 456 789 00012</p>
              </div>
            </div>
            <div className="text-right">
              <div className="text-3xl font-light text-slate-400 mb-2 uppercase tracking-widest">
                {invoice.type === 'credit_note' ? 'Avoir' : 'Facture'}
              </div>
              <div className="text-xl font-bold text-slate-900 font-mono">{invoice.numero}</div>
              {invoice.originalInvoiceId && <div className="text-sm text-slate-500 mt-1">Ref Facture: FAC-{invoice.originalInvoiceId}</div>}
            </div>
          </div>

          {/* Meta & Client */}
          <div className="flex justify-between items-start mb-12">
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-x-4 text-sm">
                <span className="text-slate-500">Date d'émission:</span>
                <span className="font-medium">{formatDate(invoice.dateEmission)}</span>
                
                {invoice.dateEcheance && (
                  <>
                    <span className="text-slate-500">Échéance:</span>
                    <span className="font-medium">{formatDate(invoice.dateEcheance)}</span>
                  </>
                )}
              </div>
            </div>
            <div className="bg-slate-50 p-4 rounded-lg w-72">
              <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Facturé à</div>
              <div className="font-bold text-lg text-slate-900">{invoice.client.nom}</div>
              <div className="text-sm text-slate-600 mt-1 space-y-0.5">
                <p>{invoice.client.adresse}</p>
                <p>{invoice.client.codePostal} {invoice.client.ville}</p>
                {invoice.client.pays && <p>{invoice.client.pays}</p>}
                {invoice.client.siret && <p className="mt-2 font-mono text-xs">SIRET: {invoice.client.siret}</p>}
              </div>
            </div>
          </div>

          {/* Lines */}
          <table className="w-full text-sm text-left mb-8">
            <thead className="text-xs uppercase text-slate-500 border-b-2 border-slate-200">
              <tr>
                <th className="py-3 font-medium">Description</th>
                <th className="py-3 font-medium text-center">Qté</th>
                <th className="py-3 font-medium text-right">Prix Unitaire HT</th>
                <th className="py-3 font-medium text-right">TVA</th>
                <th className="py-3 font-medium text-right">Total HT</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {invoice.lignes.map((ligne) => (
                <tr key={ligne.id}>
                  <td className="py-4">
                    <div className="font-medium text-slate-900">{ligne.articleNom}</div>
                    {ligne.description && <div className="text-slate-500 text-xs mt-0.5">{ligne.description}</div>}
                  </td>
                  <td className="py-4 text-center">{ligne.quantite}</td>
                  <td className="py-4 text-right">{formatCurrency(ligne.prixUnitaireHT)}</td>
                  <td className="py-4 text-right text-slate-500">{ligne.tauxTVA}%</td>
                  <td className="py-4 text-right font-medium">{formatCurrency(ligne.totalHT)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Totals */}
          <div className="flex justify-end mb-12">
            <div className="w-80 space-y-3">
              <div className="flex justify-between text-sm text-slate-600">
                <span>Total HT</span>
                <span className="font-medium">{formatCurrency(invoice.totalHT)}</span>
              </div>
              <div className="flex justify-between text-sm text-slate-600">
                <span>Total TVA</span>
                <span className="font-medium">{formatCurrency(invoice.totalTVA)}</span>
              </div>
              <div className="flex justify-between items-center border-t-2 border-slate-900 pt-3">
                <span className="font-bold text-slate-900 uppercase">Total TTC</span>
                <span className="text-2xl font-bold text-slate-900">{formatCurrency(invoice.totalTTC)}</span>
              </div>
            </div>
          </div>

          {/* Notes */}
          {invoice.notes && (
            <div className="border-t border-slate-200 pt-6">
              <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Notes & Conditions</div>
              <div className="text-sm text-slate-600 whitespace-pre-wrap">{invoice.notes}</div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
