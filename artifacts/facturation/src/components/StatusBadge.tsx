import React from "react";
import { Badge } from "@/components/ui/badge";

type InvoiceStatus = "draft" | "pending" | "paid" | "cancelled";

const statusConfig: Record<InvoiceStatus, { label: string; className: string }> = {
  draft: {
    label: "Brouillon",
    className: "bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200",
  },
  pending: {
    label: "En attente",
    className: "bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100",
  },
  paid: {
    label: "Payée",
    className: "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100",
  },
  cancelled: {
    label: "Annulée",
    className: "bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100",
  },
};

export function InvoiceBadge({ status }: { status: InvoiceStatus | string }) {
  const config = statusConfig[status as InvoiceStatus] || {
    label: status,
    className: "bg-slate-100 text-slate-700",
  };

  return (
    <Badge variant="outline" className={`font-medium ${config.className}`}>
      {config.label}
    </Badge>
  );
}
