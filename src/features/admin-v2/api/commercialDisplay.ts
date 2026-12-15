import type { SemesterOfferingPaymentMethod } from "./adminCommercialApi";

export const paymentMethods: Record<SemesterOfferingPaymentMethod, string> = {
  instapay: "InstaPay",
  wallet: "Mobile wallet",
  bank_transfer: "Bank transfer",
  cash: "Cash",
  other: "Other manual method",
};

export function paymentMethodName(method: string) {
  return paymentMethods[method as SemesterOfferingPaymentMethod] ?? method.replaceAll("_", " ");
}

export function formatMoney(minor: number, currency: string) {
  try {
    return new Intl.NumberFormat("en", { style: "currency", currency, maximumFractionDigits: 2 }).format(minor / 100);
  } catch {
    return `${(minor / 100).toLocaleString()} ${currency}`;
  }
}
