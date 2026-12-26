import type { ProfitLossReport } from "@/lib/api/finance";

export interface ProfitLossRow {
  kind: "header" | "line" | "subtotal" | "grand";
  label: string;
  /** Costs are negative, so they print in parentheses like the printed statement. */
  amount?: number;
  /** Share of total sales, in percent. Undefined when there are no sales. */
  pct?: number;
}

const EXPENSE_SECTIONS = [
  { key: "marketing", title: "Biaya Usaha" },
  { key: "admin_general", title: "Biaya Administrasi dan Umum" },
  { key: "other", title: "Biaya Lain-lain" },
];

/** One statement layout shared by the dashboard table and the Excel export. */
export function buildProfitLossRows(pnl: ProfitLossReport): ProfitLossRow[] {
  const sales = Number(pnl.revenue) || 0;
  const lines = pnl.lines || [];
  const rows: ProfitLossRow[] = [];

  const add = (kind: ProfitLossRow["kind"], label: string, value: number) => {
    const amount = Number(value) || 0;
    rows.push({ kind, label, amount, pct: sales !== 0 ? (amount / sales) * 100 : undefined });
  };
  const section = (title: string, match: (s: string) => boolean, sign: 1 | -1, totalLabel: string, total: number) => {
    rows.push({ kind: "header", label: title });
    lines.filter((l) => match(l.section)).forEach((l) => add("line", l.name, sign * l.amount));
    add("subtotal", totalLabel, sign * total);
  };
  const sum = (match: (s: string) => boolean) =>
    lines.filter((l) => match(l.section)).reduce((acc, l) => acc + l.amount, 0);

  section("Penjualan", (s) => s === "revenue", 1, "Jumlah Penjualan", sales);
  section("Harga Pokok Penjualan", (s) => s === "cogs", -1, "Jumlah Harga Pokok Penjualan", pnl.costOfGoodsSold);
  add("grand", "Laba Kotor Penjualan", pnl.grossProfit);

  const known = ["revenue", "cogs", "marketing", "admin_general"];
  EXPENSE_SECTIONS.forEach(({ key, title }) => {
    const match = (s: string) => (key === "other" ? !known.includes(s) : s === key);
    if (!lines.some((l) => match(l.section))) return;
    section(title, match, -1, `Jumlah ${title}`, sum(match));
  });
  add("subtotal", "Jumlah Beban Operasional", -pnl.operatingExpense);
  add("grand", "Laba Bersih", pnl.netProfit);
  return rows;
}

/** Accounting style: 1,234 or (1,234). */
export function formatStatementNumber(value: number, decimals = 0): string {
  const text = Math.abs(value).toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return value < 0 && Number(text.replace(/,/g, "")) !== 0 ? `(${text})` : text;
}
