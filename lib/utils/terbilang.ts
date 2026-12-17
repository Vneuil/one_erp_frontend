/**
 * Utility function to convert numbers into Indonesian words (Terbilang).
 * Example: 561600000 -> "Lima Ratus Enam Puluh Satu Juta Enam Ratus Ribu Rupiah"
 */

const BILANGAN = [
  "",
  "Satu",
  "Dua",
  "Tiga",
  "Empat",
  "Lima",
  "Enam",
  "Tujuh",
  "Delapan",
  "Sembilan",
  "Sepuluh",
  "Sebelas",
];

export function terbilang(num: number): string {
  const n = Math.floor(Math.abs(num));
  if (n === 0) return "Nol";

  function sebut(x: number): string {
    if (x < 12) {
      return BILANGAN[x];
    } else if (x < 20) {
      return sebut(x - 10) + " Belas";
    } else if (x < 100) {
      return sebut(Math.floor(x / 10)) + " Puluh " + sebut(x % 10);
    } else if (x < 200) {
      return "Seratus " + sebut(x - 100);
    } else if (x < 1000) {
      return sebut(Math.floor(x / 100)) + " Ratus " + sebut(x % 100);
    } else if (x < 2000) {
      return "Seribu " + sebut(x - 1000);
    } else if (x < 1000000) {
      return sebut(Math.floor(x / 1000)) + " Ribu " + sebut(x % 1000);
    } else if (x < 1000000000) {
      return sebut(Math.floor(x / 1000000)) + " Juta " + sebut(x % 1000000);
    } else if (x < 1000000000000) {
      return sebut(Math.floor(x / 1000000000)) + " Miliar " + sebut(x % 1000000000);
    } else if (x < 1000000000000000) {
      return sebut(Math.floor(x / 1000000000000)) + " Triliun " + sebut(x % 1000000000000);
    }
    return "";
  }

  return sebut(n).replace(/\s+/g, " ").trim();
}

export function getCurrencyWord(code: string): string {
  const c = (code || "IDR").toUpperCase().trim();
  switch (c) {
    case "IDR":
      return "Rupiah";
    case "USD":
      return "US Dollar";
    case "EUR":
      return "Euro";
    case "SGD":
      return "Dollar Singapura";
    case "CNY":
      return "Yuan";
    case "JPY":
      return "Yen";
    case "GBP":
      return "Poundsterling";
    case "MYR":
      return "Ringgit";
    case "AUD":
      return "Dollar Australia";
    default:
      return code;
  }
}

export function terbilangCurrency(
  num: number,
  currencyCode: string = "IDR",
  customCurrencyName?: string
): string {
  const unit = customCurrencyName || getCurrencyWord(currencyCode);
  if (!num || num === 0) return `Nol ${unit}`;
  const kata = terbilang(num);
  return kata ? `${kata} ${unit}` : `Nol ${unit}`;
}

export function terbilangRupiah(num: number): string {
  return terbilangCurrency(num, "IDR");
}

const EN_ONES = [
  "",
  "One",
  "Two",
  "Three",
  "Four",
  "Five",
  "Six",
  "Seven",
  "Eight",
  "Nine",
  "Ten",
  "Eleven",
  "Twelve",
  "Thirteen",
  "Fourteen",
  "Fifteen",
  "Sixteen",
  "Seventeen",
  "Eighteen",
  "Nineteen",
];
const EN_TENS = [
  "",
  "",
  "Twenty",
  "Thirty",
  "Forty",
  "Fifty",
  "Sixty",
  "Seventy",
  "Eighty",
  "Ninety",
];
const EN_SCALES = ["", "Thousand", "Million", "Billion", "Trillion"];

function enChunk(n: number): string {
  if (n === 0) return "";
  if (n < 20) return EN_ONES[n];
  if (n < 100) {
    const t = EN_TENS[Math.floor(n / 10)];
    const o = EN_ONES[n % 10];
    return o ? `${t}-${o}` : t;
  }
  const h = `${EN_ONES[Math.floor(n / 100)]} Hundred`;
  const rem = enChunk(n % 100);
  return rem ? `${h} ${rem}` : h;
}

export function numberToWordsEnglish(num: number): string {
  const n = Math.floor(Math.abs(num));
  if (n === 0) return "Zero";
  let rem = n;
  let scaleIdx = 0;
  const parts: string[] = [];
  while (rem > 0) {
    const chunk = rem % 1000;
    if (chunk > 0) {
      const label = EN_SCALES[scaleIdx] ? `${enChunk(chunk)} ${EN_SCALES[scaleIdx]}` : enChunk(chunk);
      parts.unshift(label);
    }
    rem = Math.floor(rem / 1000);
    scaleIdx++;
  }
  return parts.join(" ").trim();
}

export function getEnglishCurrencyWord(code: string): { major: string; minor: string } {
  const c = (code || "IDR").toUpperCase().trim();
  switch (c) {
    case "IDR":
      return { major: "Indonesian Rupiah", minor: "Sen" };
    case "USD":
      return { major: "US Dollars", minor: "Cents" };
    case "EUR":
      return { major: "Euros", minor: "Cents" };
    case "SGD":
      return { major: "Singapore Dollars", minor: "Cents" };
    case "AUD":
      return { major: "Australian Dollars", minor: "Cents" };
    case "GBP":
      return { major: "Pounds Sterling", minor: "Pence" };
    default:
      return { major: c, minor: "Cents" };
  }
}

export function numberToWordsCurrencyEnglish(num: number, currencyCode: string = "USD"): string {
  const abs = Math.abs(num || 0);
  const whole = Math.floor(abs);
  const cents = Math.round((abs - whole) * 100);
  const { major, minor } = getEnglishCurrencyWord(currencyCode);
  const wholeWords = numberToWordsEnglish(whole);
  if (cents > 0) {
    return `${wholeWords} ${major} and ${numberToWordsEnglish(cents)} ${minor}`;
  }
  return `${wholeWords} ${major}`;
}
