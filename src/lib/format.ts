/** Display-only rounding. Calculations are never rounded to cents. */
export function usd(n: number): string {
  const abs = Math.abs(n);
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: abs >= 100 ? 0 : 2,
  }).format(n);
}

export function pct(n: number): string {
  return `${Math.round(n * 100)}%`;
}
