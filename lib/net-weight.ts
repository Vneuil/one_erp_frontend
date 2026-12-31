/**
 * Berat bersih (kg) bawaan satu baris PI / SC / CI. Samakan dengan defaultNetWeightKg di backend
 * (sales/application/trade.go).
 */
export function defaultNetWeightKg(qty: number, unit?: string, product?: { sku?: string; name?: string }): number {
  const q = Number(qty) || 0;
  if (q <= 0) return 0;
  const round = (n: number) => Math.round(n * 100) / 100;
  switch ((unit || "").trim().toLowerCase()) {
    case "kg":
    case "kgs":
    case "kilogram":
    case "kilograms":
      return round(q);
    case "mt":
    case "ton":
    case "tons":
    case "metric ton":
    case "metric tons":
      return round(q * 1000);
    case "g":
    case "gr":
    case "gram":
    case "grams":
      return round(q / 1000);
    case "l":
    case "liter":
    case "litre":
    case "ml":
      return 0;
    default:
      return round(q * packWeightKg(product));
  }
}

/**
 * Isi per kemasan barang jadi, dibaca dari namanya ("... 7 kg", "1x25 kg"). Hanya untuk kode FG-:
 * nama kemasan ("Box 12,5 kg") dan jasa ("Timbangan 0-300 kg") juga memuat "kg".
 */
function packWeightKg(product?: { sku?: string; name?: string }): number {
  if (!product?.sku?.toUpperCase().startsWith("FG-")) return 0;
  const matches = [...(product.name || "").matchAll(/(?:(\d+)\s*[x×]\s*)?(\d+(?:[.,]\d+)?)\s*(kg|gr|g)\b/gi)];
  const m = matches[matches.length - 1];
  if (!m) return 0;
  const size = Number(m[2].replace(",", ".")) * (m[1] ? Number(m[1]) : 1);
  return m[3].toLowerCase() === "kg" ? size : size / 1000;
}

/** Volume (liter) satu baris: dari satuan, atau isi kemasan di nama barang jadi ("... 5 L", "500 ml"). */
export function lineLiters(qty: number, unit?: string, product?: { sku?: string; name?: string }): number {
  const q = Number(qty) || 0;
  if (q <= 0) return 0;
  const round = (n: number) => Math.round(n * 100) / 100;
  const u = (unit || "").trim().toLowerCase();
  if (["l", "ltr", "liter", "litre"].includes(u)) return round(q);
  if (u === "ml") return round(q / 1000);
  if (!product?.sku?.toUpperCase().startsWith("FG-")) return 0;
  const matches = [...(product.name || "").matchAll(/(?:(\d+)\s*[x×]\s*)?(\d+(?:[.,]\d+)?)\s*(liter|litre|ltr|ml|l)\b/gi)];
  const m = matches[matches.length - 1];
  if (!m) return 0;
  const size = Number(m[2].replace(",", ".")) * (m[1] ? Number(m[1]) : 1);
  return round(q * (m[3].toLowerCase() === "ml" ? size / 1000 : size));
}
