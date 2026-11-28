const eur = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 0 });
const eur2 = new Intl.NumberFormat("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const fmt = (x: number) => `${eur.format(Math.round(x))}\u00a0€`;
export const fmt2 = (x: number) => `${eur2.format(x)}\u00a0€`;
export const fmtSigned = (x: number) => `${x >= 0 ? "+" : "−"}${eur.format(Math.abs(Math.round(x)))}\u00a0€`;
