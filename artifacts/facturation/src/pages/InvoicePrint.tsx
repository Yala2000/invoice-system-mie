import React, { useEffect } from "react";
import { useRoute } from "wouter";
import { useGetInvoice } from "@workspace/api-client-react";
import { formatCurrency, formatDate } from "@/lib/format";
import { FileText } from "lucide-react";

export default function InvoicePrint() {
  const [, params] = useRoute("/invoices/:id/print");
  const id = params?.id ? parseInt(params.id) : 0;
  
  const { data: invoice, isLoading } = useGetInvoice(id);

  // Auto trigger print when loaded
  useEffect(() => {
    if (!isLoading && invoice) {
      setTimeout(() => {
        window.print();
      }, 500);
    }
  }, [isLoading, invoice]);

  if (isLoading) return <div className="p-12 text-center no-print">Préparation de l'impression...</div>;
  if (!invoice) return <div className="p-12 text-center text-red-600 no-print">Facture introuvable</div>;

  return (
    <div className="bg-white text-black min-h-screen p-8 print:p-0 max-w-[210mm] mx-auto text-[11pt] font-sans">
      <div className="no-print mb-8 bg-blue-50 border border-blue-200 text-blue-800 p-4 rounded-lg flex justify-between items-center">
        <span>Vue d'impression. Utilisez Ctrl+P ou Cmd+P pour imprimer.</span>
        <button onClick={() => window.print()} className="bg-blue-600 text-white px-4 py-2 rounded font-medium text-sm">Imprimer maintenant</button>
      </div>

      <div className="print-content">
        {/* Header */}
        <div className="flex justify-between items-start border-b-2 border-gray-900 pb-8 mb-8">
          <div>
            <div className="flex items-center gap-2 text-3xl font-bold text-gray-900 mb-4">
              FacturoPro
            </div>
            <div className="text-gray-600 space-y-1">
              <p>123 Avenue des Champs-Élysées</p>
              <p>75008 Paris, France</p>
              <p>SIRET: 123 456 789 00012</p>
              <p>TVA Intracom.: FR 12 123456789</p>
            </div>
          </div>
          <div className="text-right">
            <div className="text-4xl font-light text-gray-400 mb-2 uppercase tracking-widest">
              {invoice.type === 'credit_note' ? 'AVOIR' : 'FACTURE'}
            </div>
            <div className="text-2xl font-bold text-gray-900 font-mono">{invoice.numero}</div>
            <div className="mt-4 grid grid-cols-2 gap-x-4 text-right justify-end">
               <span className="text-gray-500">Date :</span>
               <span className="font-medium">{formatDate(invoice.dateEmission)}</span>
               {invoice.dateEcheance && (
                 <>
                   <span className="text-gray-500">Échéance :</span>
                   <span className="font-medium">{formatDate(invoice.dateEcheance)}</span>
                 </>
               )}
            </div>
          </div>
        </div>

        {/* Client Box */}
        <div className="flex justify-end mb-12">
          <div className="border border-gray-300 p-6 rounded w-80">
            <div className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Facturé à :</div>
            <div className="font-bold text-lg text-gray-900">{invoice.client.nom}</div>
            <div className="text-gray-700 mt-2 space-y-1">
              <p>{invoice.client.adresse}</p>
              <p>{invoice.client.codePostal} {invoice.client.ville}</p>
              {invoice.client.pays && <p>{invoice.client.pays}</p>}
              {invoice.client.siret && <p className="mt-3 font-mono text-sm">SIRET: {invoice.client.siret}</p>}
            </div>
          </div>
        </div>

        {/* Table */}
        <table className="w-full text-left mb-8 border-collapse">
          <thead className="text-sm text-gray-900 border-y-2 border-gray-900 bg-gray-50">
            <tr>
              <th className="py-3 px-2 font-bold w-1/2">Désignation</th>
              <th className="py-3 px-2 font-bold text-center">Qté</th>
              <th className="py-3 px-2 font-bold text-right">PU HT</th>
              <th className="py-3 px-2 font-bold text-right">TVA</th>
              <th className="py-3 px-2 font-bold text-right">Total HT</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {invoice.lignes.map((ligne) => (
              <tr key={ligne.id}>
                <td className="py-4 px-2">
                  <div className="font-bold text-gray-900">{ligne.articleNom}</div>
                  {ligne.description && <div className="text-gray-600 text-sm mt-1">{ligne.description}</div>}
                </td>
                <td className="py-4 px-2 text-center align-top">{ligne.quantite}</td>
                <td className="py-4 px-2 text-right align-top">{formatCurrency(ligne.prixUnitaireHT)}</td>
                <td className="py-4 px-2 text-right text-gray-500 align-top">{ligne.tauxTVA}%</td>
                <td className="py-4 px-2 text-right font-bold align-top">{formatCurrency(ligne.totalHT)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Totals Box */}
        <div className="flex justify-end mb-16">
          <div className="w-72">
            <div className="flex justify-between py-2 border-b border-gray-200">
              <span className="text-gray-600">Total HT</span>
              <span className="font-bold">{formatCurrency(invoice.totalHT)}</span>
            </div>
            <div className="flex justify-between py-2 border-b border-gray-200">
              <span className="text-gray-600">Total TVA</span>
              <span className="font-bold">{formatCurrency(invoice.totalTVA)}</span>
            </div>
            <div className="flex justify-between py-4 bg-gray-900 text-white px-4 mt-2 rounded">
              <span className="font-bold uppercase tracking-wider">Net à payer TTC</span>
              <span className="text-xl font-bold">{formatCurrency(invoice.totalTTC)}</span>
            </div>
          </div>
        </div>

        {/* Footer / Notes */}
        <div className="mt-auto pt-8 border-t border-gray-300 text-sm text-gray-600">
          {invoice.notes && (
            <div className="mb-6">
              <strong className="text-gray-900">Notes :</strong>
              <div className="whitespace-pre-wrap mt-1">{invoice.notes}</div>
            </div>
          )}
          <div className="text-center text-xs text-gray-500 mt-12 space-y-1">
            <p>En cas de retard de paiement, une pénalité égale à 3 fois le taux d'intérêt légal sera exigible.</p>
            <p>Indemnité forfaitaire pour frais de recouvrement en cas de retard de paiement : 40€.</p>
            <p>TVA non applicable, art. 293 B du CGI. (Exemple si auto-entrepreneur)</p>
          </div>
        </div>
      </div>
    </div>
  );
}
