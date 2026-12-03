const DEFAULT_ERROR_MESSAGE = "Terjadi kesalahan. Silakan coba lagi.";

type ErrorLike = {
  message?: unknown;
  status?: unknown;
  name?: unknown;
};

function extractStatus(err: unknown): number | undefined {
  if (err && typeof err === "object" && "status" in err) {
    const s = (err as ErrorLike).status;
    if (typeof s === "number" && Number.isFinite(s)) return s;
  }
  return undefined;
}

function extractRawMessage(err: unknown): string {
  if (typeof err === "string") return err.trim();
  if (err instanceof Error) return err.message.trim();
  if (err && typeof err === "object" && "message" in err) {
    const msg = (err as ErrorLike).message;
    if (typeof msg === "string") return msg.trim();
  }
  return "";
}

function messageForStatus(status?: number): string | null {
  switch (status) {
    case 401:
      return "Sesi Anda telah berakhir. Silakan login kembali.";
    case 403:
      return "Anda tidak memiliki izin untuk melakukan tindakan ini.";
    case 404:
      return "Data yang diminta tidak ditemukan.";
    case 408:
    case 504:
      return "Server memerlukan waktu terlalu lama untuk merespons. Silakan coba lagi.";
    case 413:
      return "Ukuran berkas atau data terlalu besar untuk diunggah.";
    case 429:
      return "Terlalu banyak permintaan. Silakan tunggu sebentar lalu coba lagi.";
    case 500:
    case 502:
    case 503:
      return "Terjadi gangguan sementara pada server. Silakan coba lagi beberapa saat.";
    default:
      return null;
  }
}

/**
 * Translates raw network, JSON parse, HTTP status, or backend technical errors
 * into plain, informative Bahasa Indonesia messages for end users.
 */
export function getUserFriendlyErrorMessage(
  err: unknown,
  fallback = DEFAULT_ERROR_MESSAGE
): string {
  const status = extractStatus(err);
  const raw = extractRawMessage(err);
  const lower = raw.toLowerCase();
  const isAbort =
    (err instanceof Error && err.name === "AbortError") ||
    (err && typeof err === "object" && (err as ErrorLike).name === "AbortError");

  if (
    isAbort ||
    lower.includes("timed out") ||
    lower.includes("timeout") ||
    lower.includes("aborted")
  ) {
    return "Permintaan memakan waktu terlalu lama. Silakan coba lagi.";
  }

  if (
    lower.includes("failed to fetch") ||
    lower.includes("networkerror") ||
    lower.includes("load failed") ||
    lower.includes("econnrefused") ||
    lower.includes("err_network") ||
    lower.includes("net::err_")
  ) {
    return "Tidak dapat terhubung ke server. Periksa koneksi internet Anda lalu coba lagi.";
  }

  if (
    lower.includes("unexpected token") ||
    lower.includes("is not valid json") ||
    lower.includes("unexpected end of json") ||
    lower.includes("syntaxerror")
  ) {
    return "Server sedang mengalami gangguan sementara. Silakan coba lagi beberapa saat.";
  }

  if (
    /cannot unmarshal.*(unitpcs|quantitypcs|quantity|qty)/i.test(raw)
  ) {
    return "Format jumlah unit tidak valid. Pastikan diisi dengan angka yang benar.";
  }

  if (/cannot unmarshal.*(int|float|number)/i.test(raw)) {
    return "Format angka tidak valid. Pastikan kolom angka diisi dengan angka yang benar.";
  }

  if (
    lower.includes("cannot unmarshal") ||
    lower.includes("json:") ||
    lower.includes("invalid payload") ||
    lower.includes("invalid request body")
  ) {
    return "Format data yang dikirim tidak valid. Silakan periksa kembali isian formulir Anda.";
  }

  if (
    lower.includes("invalid uuid") ||
    /invalid .+ format/i.test(raw)
  ) {
    return "Format data referensi tidak valid. Silakan muat ulang halaman dan coba lagi.";
  }

  if (
    lower.includes("duplicate key") ||
    lower.includes("violates unique")
  ) {
    return "Data yang sama sudah tercatat sebelumnya. Silakan periksa kembali.";
  }

  if (lower.includes("violates foreign key")) {
    return "Data tidak dapat diproses karena masih terkait dengan data lain.";
  }

  if (lower.includes("record not found")) {
    return "Data tidak ditemukan.";
  }

  if (
    lower.includes("pq:") ||
    lower.includes("sqlstate") ||
    lower.includes("sql:") ||
    lower.includes("gorm") ||
    lower.includes("runtime error") ||
    lower.includes("nil pointer") ||
    lower.includes("dial tcp") ||
    lower.includes("strconv.") ||
    lower.includes("unexpected eof")
  ) {
    return messageForStatus(status) ?? fallback;
  }

  const genericEnglish = new Set([
    "",
    "an unexpected error occurred",
    "internal server error",
    "bad gateway",
    "service unavailable",
    "gateway timeout",
    "unauthorized",
    "forbidden",
    "not found",
    "bad request",
  ]);
  if (genericEnglish.has(lower)) {
    return messageForStatus(status) ?? fallback;
  }

  return raw || messageForStatus(status) || fallback;
}

/**
 * Formats an action failure message with a friendly Indonesian prefix while
 * avoiding duplicate prefixes or raw technical logs.
 */
export function formatActionError(prefix: string, err: unknown): string {
  const cleanPrefix = prefix.trim().replace(/[:.\s]+$/, "");
  const msg = getUserFriendlyErrorMessage(err, `${cleanPrefix}. Silakan coba lagi.`);
  if (
    msg.toLowerCase().startsWith("gagal") ||
    msg.toLowerCase() === cleanPrefix.toLowerCase()
  ) {
    return msg;
  }
  return `${cleanPrefix}. ${msg}`;
}
