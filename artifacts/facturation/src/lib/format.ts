import { format, parseISO } from "date-fns";
import { fr } from "date-fns/locale";

export function formatCurrency(amount: number | null | undefined): string {
  if (amount === null || amount === undefined) return "0,00 €";
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: 2,
  }).format(amount);
}

export function formatDate(dateString: string | null | undefined): string {
  if (!dateString) return "-";
  try {
    const date = parseISO(dateString);
    return format(date, "dd MMM yyyy", { locale: fr });
  } catch (e) {
    return dateString;
  }
}

export function formatDateTime(dateString: string | null | undefined): string {
  if (!dateString) return "-";
  try {
    const date = parseISO(dateString);
    return format(date, "dd MMM yyyy à HH:mm", { locale: fr });
  } catch (e) {
    return dateString;
  }
}
