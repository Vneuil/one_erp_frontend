/**
 * Definisi template import untuk semua master data.
 * `required` mengikuti validasi form dan server; ubah di sini bila aturan form berubah.
 */
import { bankingApi, type CashBankAccountType } from "@/lib/api/banking";
import { currencyApi } from "@/lib/api/currency";
import { customersApi, type CustomerType } from "@/lib/api/customers";
import { financeApi, type ImportAccountRow, type OtherPartyCategory } from "@/lib/api/finance";
import { hrmApi } from "@/lib/api/hrm";
import { inventoryApi } from "@/lib/api/inventory";
import { fetchAllPages } from "@/lib/api/pagination";
import { pricingApi } from "@/lib/api/pricing";
import {
  certificationsApi,
  productCategoriesApi,
  productsApi,
  rootCategories,
  subCategoriesOf,
  unitsOfMeasureApi,
} from "@/lib/api/products";
import { salesmenApi } from "@/lib/api/salesmen";
import { shippingMethodsApi } from "@/lib/api/shipping-methods";
import { certificationBodiesApi, supplierCertificatesApi, supplierCodesApi, suppliersApi } from "@/lib/api/suppliers";
import { CERT_SCHEME_SUGGESTIONS } from "@/lib/utils/certificate-status";
import { validateNikInput, validateNpwpInput } from "@/lib/utils/tax-id";
import type { Choice, ImportColumn, ImportRow } from "./excel-template";
import type { ImportSpec } from "./types";

const str = (r: ImportRow, k: string) => (r[k] === undefined ? "" : String(r[k]));
const num = (r: ImportRow, k: string) => (typeof r[k] === "number" ? (r[k] as number) : 0);
const bool = (r: ImportRow, k: string, fallback: boolean) => (typeof r[k] === "boolean" ? (r[k] as boolean) : fallback);
const key = (...parts: (string | undefined)[]) => parts.map((p) => (p ?? "").trim()).join("|");
const names = (list: { name: string }[]): Choice[] => list.map((x) => ({ label: x.name }));
const unique = (list: (string | undefined)[]): Choice[] =>
  Array.from(new Set(list.filter((x): x is string => Boolean(x)))).map((label) => ({ label }));
const taxIdError = (r: ImportRow) => validateNpwpInput(str(r, "npwp")) || validateNikInput(str(r, "nik")) || undefined;
const dateOrderError = (r: ImportRow) =>
  str(r, "validFrom") && str(r, "validUntil") && str(r, "validUntil") < str(r, "validFrom")
    ? "Berlaku Sampai tidak boleh sebelum Berlaku Mulai"
    : undefined;

const col = (key: string, header: string, extra: Partial<ImportColumn> = {}): ImportColumn => ({ key, header, ...extra });
const req = (key: string, header: string, extra: Partial<ImportColumn> = {}): ImportColumn => ({ key, header, required: true, ...extra });

// ---------------------------------------------------------------- Produk & kategori

export const productImport = ({ canEditPrices }: { canEditPrices: boolean }): ImportSpec => ({
  id: "products",
  label: "Produk",
  fileName: "master-produk",
  hint: "Kode produk (SKU) dibuat otomatis. Stok awal selalu 0; isi stok lewat transaksi stok atau stock opname.",
  load: async () => {
    const [categories, units, currencies, certs, products] = await Promise.all([
      productCategoriesApi.list().then((r) => r.data || []),
      unitsOfMeasureApi.list().then((r) => r.data || []),
      currencyApi.list().then((r) => r.data || []),
      certificationsApi.list().then((r) => r.data || []),
      fetchAllPages((p) => productsApi.list(p)),
    ]);
    const roots = rootCategories(categories);
    const subs = roots.flatMap((c) => subCategoriesOf(categories, c.name));
    const certByText = new Map(certs.flatMap((c) => [[c.code.toLowerCase(), c.code], [c.name.toLowerCase(), c.code]]));
    const certList = (r: ImportRow) => str(r, "certifications").split(",").map((s) => s.trim()).filter(Boolean);
    return {
      columns: [
        req("name", "Nama Produk", { width: 34, example: "Gula Semut Organik 25 kg" }),
        req("category", "Kategori", { choices: names(roots) }),
        col("subCategory", "Sub Kategori", { choices: unique(subs.map((s) => s.name)), note: "Wajib bila kategori punya sub kategori." }),
        req("unit", "Satuan", {
          choices: units.map((u) => ({ label: u.symbol || u.name, aliases: [u.name] })),
          example: units[0]?.symbol,
        }),
        col("productType", "Jenis", { choices: [{ label: "Barang", value: "barang" }, { label: "Jasa", value: "jasa" }], note: "Kosong = Barang." }),
        req("currency", "Mata Uang", { choices: unique(["IDR", ...currencies.map((c) => c.code)]), example: "IDR" }),
        col("barcode", "Barcode"),
        ...(canEditPrices
          ? [col("costPrice", "Harga Beli", { type: "number" }), col("sellingPrice", "Harga Jual", { type: "number" })]
          : []),
        col("safetyStock", "Stok Minimum", { type: "number" }),
        col("grade", "Grade Mutu"),
        col("density", "Berat Jenis (kg/liter)", { type: "number" }),
        col("purchaseUnit", "Satuan Beli", { note: "Mis. Jerigen." }),
        col("purchaseUnitSize", "Isi per Satuan Beli", { type: "number" }),
        col("certifications", "Sertifikasi", { note: "Kode sertifikasi, pisahkan dengan koma." }),
        col("hsCode", "HS Code"),
        col("countryOfOrigin", "Country of Origin", { note: "Kosong = Indonesia." }),
        col("remarks", "Keterangan", { width: 40 }),
      ],
      existing: products.filter((p) => !p.variantOf).map((p) => p.name),
      keyOf: (r) => str(r, "name"),
      check: (r) => {
        const options = subCategoriesOf(categories, str(r, "category"));
        const sub = str(r, "subCategory").toLowerCase();
        if (options.length && !sub) return `Sub Kategori wajib diisi untuk kategori ${str(r, "category")}`;
        if (sub && !options.some((o) => o.name.toLowerCase() === sub)) return `Sub Kategori "${str(r, "subCategory")}" bukan bagian dari ${str(r, "category")}`;
        const unknown = certList(r).find((c) => !certByText.has(c.toLowerCase()));
        return unknown ? `Sertifikasi "${unknown}" tidak ada di master` : undefined;
      },
      create: async (r) => {
        const service = str(r, "productType") === "jasa";
        const purchaseUnit = str(r, "purchaseUnit");
        await productsApi.create({
          name: str(r, "name"),
          category: str(r, "category"),
          subCategory: str(r, "subCategory"),
          unit: str(r, "unit"),
          productType: service ? "jasa" : "barang",
          currency: str(r, "currency"),
          barcode: str(r, "barcode"),
          costPrice: num(r, "costPrice"),
          sellingPrice: num(r, "sellingPrice"),
          stock: 0,
          safetyStock: service ? 0 : num(r, "safetyStock"),
          status: "Active",
          grade: str(r, "grade") || undefined,
          density: num(r, "density") || undefined,
          purchaseUnit: purchaseUnit || undefined,
          purchaseUnitSize: purchaseUnit ? num(r, "purchaseUnitSize") || undefined : undefined,
          certifications: certList(r).map((c) => certByText.get(c.toLowerCase())).join(", ") || undefined,
          hsCode: str(r, "hsCode") || undefined,
          countryOfOrigin: str(r, "countryOfOrigin") || "Indonesia",
          remarks: str(r, "remarks") || undefined,
        });
      },
    };
  },
});

export const categoryImport: ImportSpec = {
  id: "categories",
  label: "Kategori Barang",
  fileName: "master-kategori",
  load: async () => {
    const list = (await productCategoriesApi.list()).data || [];
    const byId = new Map(list.map((c) => [c.id, c.name]));
    const parents = new Map<string, string>();
    for (const c of list) {
      parents.set(c.name.toLowerCase(), c.id);
      if (c.path) parents.set(c.path.toLowerCase(), c.id);
    }
    return {
      columns: [
        req("name", "Nama Kategori", { width: 30 }),
        col("code", "Kode Kategori", { note: "Kosong = dibuat otomatis." }),
        col("parent", "Kategori Induk", {
          choices: unique(list.map((c) => c.path || c.name)),
          freeText: true,
          note: "Kosong = kategori utama. Induk baru harus ditulis di baris sebelumnya.",
        }),
      ],
      existing: list.map((c) => key(c.parentId ? byId.get(c.parentId) : "", c.name)),
      keyOf: (r) => key(str(r, "parent").split(">").pop(), str(r, "name")),
      check: (r, earlier) => {
        const parent = str(r, "parent").toLowerCase();
        if (!parent || parents.has(parent) || earlier.some((e) => str(e, "name").toLowerCase() === parent)) return undefined;
        return `Kategori Induk "${str(r, "parent")}" tidak ditemukan`;
      },
      create: async (r) => {
        const parent = str(r, "parent");
        const parentId = parent ? parents.get(parent.toLowerCase()) : undefined;
        if (parent && !parentId) throw new Error(`Kategori Induk "${parent}" gagal dibuat`);
        const res = await productCategoriesApi.create(str(r, "name"), str(r, "code") || undefined, parentId);
        parents.set(str(r, "name").toLowerCase(), res.data.id);
      },
    };
  },
};

export const unitImport: ImportSpec = {
  id: "units",
  label: "Satuan Ukuran",
  fileName: "master-satuan",
  load: async () => {
    const list = (await unitsOfMeasureApi.list()).data || [];
    return {
      columns: [req("name", "Nama Satuan", { example: "Kilogram" }), col("symbol", "Simbol", { example: "KG" })],
      existing: list.flatMap((u) => [`n:${u.name}`, ...(u.symbol ? [`s:${u.symbol}`] : [])]),
      keyOf: (r) => [`n:${str(r, "name")}`, ...(str(r, "symbol") ? [`s:${str(r, "symbol")}`] : [])],
      create: async (r) => {
        await unitsOfMeasureApi.create(str(r, "name"), str(r, "symbol"));
      },
    };
  },
};

export const certificationImport: ImportSpec = {
  id: "certifications",
  label: "Sertifikasi Produk",
  fileName: "master-sertifikasi",
  hint: "Lampiran sertifikat diunggah satu per satu setelah import.",
  load: async () => {
    const list = (await certificationsApi.list()).data || [];
    return {
      columns: [
        req("code", "Kode Sertifikasi"),
        req("name", "Nama Sertifikasi", { width: 34 }),
        col("description", "Deskripsi", { width: 40 }),
        col("validFrom", "Berlaku Dari", { type: "date" }),
        col("validUntil", "Berlaku Sampai", { type: "date" }),
        col("isActive", "Aktif", { type: "boolean", note: "Kosong = Ya." }),
      ],
      existing: list.map((c) => c.code),
      keyOf: (r) => str(r, "code"),
      check: dateOrderError,
      create: async (r) => {
        await certificationsApi.create({
          code: str(r, "code"),
          name: str(r, "name"),
          description: str(r, "description"),
          validFrom: str(r, "validFrom") || undefined,
          validUntil: str(r, "validUntil") || undefined,
          isActive: bool(r, "isActive", true),
        });
      },
    };
  },
};

// ---------------------------------------------------------------- Mata uang & wilayah

export const currencyImport: ImportSpec = {
  id: "currencies",
  label: "Mata Uang",
  fileName: "master-mata-uang",
  load: async () => {
    const list = (await currencyApi.list()).data || [];
    return {
      columns: [req("code", "Kode", { example: "USD" }), req("name", "Nama", { example: "US Dollar" }), col("symbol", "Simbol", { example: "$" })],
      existing: list.map((c) => c.code),
      keyOf: (r) => str(r, "code"),
      create: async (r) => {
        await currencyApi.create(str(r, "code").toUpperCase(), str(r, "name"), str(r, "symbol"));
      },
    };
  },
};

export const exchangeRateImport: ImportSpec = {
  id: "exchange-rates",
  label: "Kurs Harian",
  fileName: "kurs-harian",
  load: async () => {
    const [currencies, rates] = await Promise.all([
      currencyApi.list().then((r) => r.data || []),
      currencyApi.listRates().then((r) => r.data || []),
    ]);
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
    return {
      columns: [
        req("currency", "Mata Uang", { choices: currencies.filter((c) => !c.isBase).map((c) => ({ label: c.code })) }),
        req("rate", "Kurs ke Mata Uang Dasar", { type: "number" }),
        col("date", "Tanggal", { type: "date", note: "Kosong = hari ini." }),
      ],
      existing: rates.map((x) => key(x.currencyCode, x.rateDate.slice(0, 10))),
      keyOf: (r) => key(str(r, "currency"), str(r, "date") || today),
      check: (r) => (num(r, "rate") > 0 ? undefined : "Kurs harus lebih dari 0"),
      create: async (r) => {
        await currencyApi.setRate(str(r, "currency"), num(r, "rate"), str(r, "date") || today);
      },
    };
  },
};

export const countryImport: ImportSpec = {
  id: "countries",
  label: "Negara",
  fileName: "master-negara",
  load: async () => {
    const [countries, currencies] = await Promise.all([
      customersApi.listCountries().then((r) => r.data || []),
      currencyApi.list().then((r) => r.data || []),
    ]);
    return {
      columns: [
        req("name", "Nama Negara"),
        col("currencyId", "Mata Uang", { choices: currencies.map((c) => ({ label: c.code, value: c.id })) }),
      ],
      existing: countries.map((c) => c.name),
      keyOf: (r) => str(r, "name"),
      create: async (r) => {
        await customersApi.createCountry(str(r, "name"), str(r, "currencyId") || undefined);
      },
    };
  },
};

export const cityImport: ImportSpec = {
  id: "cities",
  label: "Kota",
  fileName: "master-kota",
  load: async () => {
    const [countries, cities] = await Promise.all([
      customersApi.listCountries().then((r) => r.data || []),
      customersApi.listCities().then((r) => r.data || []),
    ]);
    return {
      columns: [
        req("countryId", "Negara", { choices: countries.map((c) => ({ label: c.name, value: c.id })) }),
        req("name", "Nama Kota"),
      ],
      existing: cities.map((c) => key(c.countryId, c.name)),
      keyOf: (r) => key(str(r, "countryId"), str(r, "name")),
      create: async (r) => {
        await customersApi.createCity(str(r, "countryId"), str(r, "name"));
      },
    };
  },
};

// ---------------------------------------------------------------- Pelanggan

export const customerImport: ImportSpec = {
  id: "customers",
  label: "Pelanggan",
  fileName: "master-pelanggan",
  hint: "Kode pelanggan dibuat otomatis. Alamat kirim tambahan diisi lewat tombol Edit.",
  load: async () => {
    const [customers, countries, cities, currencies, types, terms] = await Promise.all([
      fetchAllPages((p) => customersApi.list(p)),
      customersApi.listCountries().then((r) => r.data || []),
      customersApi.listCities().then((r) => r.data || []),
      currencyApi.list().then((r) => r.data || []),
      pricingApi.listCustomerTypes().then((r) => r.data || []),
      pricingApi.listPaymentTerms().then((r) => r.data || []),
    ]);
    const b2bNote = "Wajib untuk tipe B2B dan B2B&B2C.";
    const phoneNote = "B2B wajib mengisi minimal satu: Telepon, HP, atau WhatsApp.";
    return {
      columns: [
        req("customerType", "Tipe Pelanggan", { choices: [{ label: "B2B" }, { label: "B2C" }, { label: "B2B&B2C" }], example: "B2B" }),
        req("name", "Nama Pelanggan", { width: 34 }),
        col("contactPerson", "Contact Person", { note: b2bNote }),
        col("contactPhone", "Telepon", { note: phoneNote }),
        col("contactMobile", "HP", { note: phoneNote }),
        col("contactWhatsapp", "WhatsApp", { note: phoneNote }),
        col("email", "Email"),
        col("customerTypeId", "Jenis Pelanggan", { choices: types.map((t) => ({ label: t.name, value: t.id })) }),
        col("paymentTermId", "Termin Pembayaran", { choices: terms.map((t) => ({ label: t.name, value: t.id })) }),
        col("saleType", "Jenis Penjualan", { choices: [{ label: "Lokal", value: "local" }, { label: "Ekspor", value: "export" }], note: "Kosong = Lokal." }),
        col("currencyId", "Mata Uang", { choices: currencies.map((c) => ({ label: c.code, value: c.id })) }),
        col("countryId", "Negara", { choices: countries.map((c) => ({ label: c.name, value: c.id })) }),
        col("city", "Kota", { choices: unique(cities.map((c) => c.name)), freeText: true }),
        col("province", "Provinsi"),
        col("postalCode", "Kode Pos"),
        col("address", "Alamat", { width: 40 }),
        col("npwp", "NPWP"),
        col("nik", "NIK"),
      ],
      existing: customers.map((c) => c.name),
      keyOf: (r) => str(r, "name"),
      check: (r) => {
        if (str(r, "customerType") !== "B2C") {
          if (!str(r, "contactPerson")) return "Contact Person wajib diisi untuk pelanggan B2B";
          if (!str(r, "contactPhone") && !str(r, "contactMobile") && !str(r, "contactWhatsapp")) return "Isi minimal satu: Telepon, HP, atau WhatsApp";
        }
        return taxIdError(r);
      },
      create: async (r) => {
        const countryId = str(r, "countryId");
        const currencyId = str(r, "currencyId");
        const city = cities.find((c) => c.name.toLowerCase() === str(r, "city").toLowerCase() && (!countryId || c.countryId === countryId));
        const type = types.find((t) => t.id === str(r, "customerTypeId"));
        const term = terms.find((t) => t.id === str(r, "paymentTermId"));
        await customersApi.create({
          customerType: str(r, "customerType") as CustomerType,
          customerTypeId: type?.id,
          customerTypeName: type?.name,
          paymentTermId: term?.id,
          paymentTermName: term?.name,
          name: str(r, "name"),
          email: str(r, "email"),
          phone: "",
          address: str(r, "address"),
          city: str(r, "city"),
          cityId: city?.id,
          countryId: countryId || undefined,
          countryName: countries.find((c) => c.id === countryId)?.name ?? "",
          currencyId: currencyId || undefined,
          currencyCode: currencies.find((c) => c.id === currencyId)?.code ?? "",
          saleType: str(r, "saleType") === "export" ? "export" : "local",
          province: str(r, "province"),
          postalCode: str(r, "postalCode"),
          npwp: str(r, "npwp"),
          nik: str(r, "nik"),
          contactPerson: str(r, "contactPerson"),
          contactPhone: str(r, "contactPhone"),
          contactMobile: str(r, "contactMobile"),
          contactWhatsapp: str(r, "contactWhatsapp"),
          shippingAddresses: [],
        });
      },
    };
  },
};

// ---------------------------------------------------------------- Vendor

const supplierChoices = (list: { id: string; code: string; name: string }[]): Choice[] =>
  list.map((s) => ({ label: s.code ? `${s.code} - ${s.name}` : s.name, value: s.id, aliases: [s.code, s.name].filter(Boolean) }));

export const supplierImport: ImportSpec = {
  id: "suppliers",
  label: "Vendor",
  fileName: "master-vendor",
  hint: "Kode vendor dibuat otomatis dari Tipe Vendor.",
  load: async () => {
    const [suppliers, types, terms, categories, countries] = await Promise.all([
      fetchAllPages((p) => suppliersApi.list(p)),
      suppliersApi.types().then((r) => r.data || []),
      pricingApi.listPaymentTerms().then((r) => r.data || []),
      productCategoriesApi.list().then((r) => r.data || []),
      customersApi.listCountries().then((r) => r.data || []),
    ]);
    return {
      columns: [
        req("name", "Nama Vendor", { width: 34 }),
        col("vendorType", "Tipe Vendor", { choices: types.map((t) => ({ label: `${t.code} - ${t.label}`, value: t.code, aliases: [t.label] })), note: "Menentukan awalan kode vendor." }),
        col("category", "Kategori Pasokan", { choices: unique(categories.map((c) => c.name)), freeText: true }),
        col("vendorGroup", "Grup Vendor", { choices: [{ label: "Baru", value: "baru" }, { label: "Lama", value: "lama" }] }),
        col("contactPerson", "Contact Person"),
        col("email", "Email"),
        col("phone", "Telepon"),
        col("paymentTerm", "Payment Term", { choices: names(terms) }),
        col("country", "Negara", { choices: names(countries), freeText: true, note: "Kosong = Indonesia." }),
        col("city", "Kota", { note: "Kosong = Semarang untuk vendor dalam negeri." }),
        col("province", "Provinsi"),
        col("postalCode", "Kode Pos"),
        col("address", "Alamat", { width: 40 }),
        col("npwp", "NPWP"),
        col("nik", "NIK"),
        col("joinedSystemDate", "Tanggal Masuk Sistem", { type: "date" }),
        col("firstPurchaseDate", "Tanggal First Purchase", { type: "date" }),
      ],
      existing: suppliers.map((s) => s.name),
      keyOf: (r) => str(r, "name"),
      check: taxIdError,
      create: async (r) => {
        const country = str(r, "country") || "Indonesia";
        const group = str(r, "vendorGroup");
        await suppliersApi.create({
          name: str(r, "name"),
          vendorType: str(r, "vendorType") || undefined,
          category: str(r, "category"),
          vendorGroup: group === "baru" || group === "lama" ? group : undefined,
          contactPerson: str(r, "contactPerson"),
          email: str(r, "email"),
          phone: str(r, "phone"),
          paymentTerm: str(r, "paymentTerm"),
          country,
          city: str(r, "city") || (country.toLowerCase() === "indonesia" ? "Semarang" : ""),
          province: str(r, "province"),
          postalCode: str(r, "postalCode"),
          address: str(r, "address"),
          npwp: str(r, "npwp"),
          nik: str(r, "nik"),
          joinedSystemDate: str(r, "joinedSystemDate") || undefined,
          firstPurchaseDate: str(r, "firstPurchaseDate"),
        });
      },
    };
  },
};

export const supplierCodeImport: ImportSpec = {
  id: "supplier-codes",
  label: "Kode Vendor",
  fileName: "master-kode-vendor",
  load: async () => {
    const [suppliers, codes, types] = await Promise.all([
      fetchAllPages((p) => suppliersApi.list(p)),
      supplierCodesApi.list().then((r) => r.data || []),
      suppliersApi.types().then((r) => r.data || []),
    ]);
    const identity = (supplierId: string, type: string, batch: string, code: string) => (code ? `c:${code}` : key(supplierId, type, batch));
    return {
      columns: [
        req("supplierId", "Vendor", { choices: supplierChoices(suppliers), width: 40 }),
        req("vendorType", "Tipe Vendor", { choices: types.map((t) => ({ label: `${t.code} - ${t.label}`, value: t.code, aliases: [t.label] })) }),
        col("code", "Kode Vendor", { note: "Kosong = dibuat otomatis." }),
        col("batchCode", "Kode Traceability", { note: "2-4 huruf, mis. PW." }),
        col("description", "Keterangan", { width: 40 }),
      ],
      existing: codes.flatMap((c) => [`c:${c.code}`, key(c.supplierId, c.vendorType, c.batchCode)]),
      keyOf: (r) => identity(str(r, "supplierId"), str(r, "vendorType"), str(r, "batchCode"), str(r, "code")),
      create: async (r) => {
        await supplierCodesApi.create({
          supplierId: str(r, "supplierId"),
          vendorType: str(r, "vendorType"),
          code: str(r, "code") || undefined,
          batchCode: str(r, "batchCode") || undefined,
          description: str(r, "description") || undefined,
        });
      },
    };
  },
};

export const certificationBodyImport: ImportSpec = {
  id: "certification-bodies",
  label: "Lembaga Sertifikasi",
  fileName: "master-lembaga-sertifikasi",
  load: async () => {
    const list = (await certificationBodiesApi.list()).data || [];
    return {
      columns: [
        req("name", "Nama Lembaga", { width: 34 }),
        col("shortName", "Singkatan"),
        col("country", "Negara"),
        col("website", "Website"),
        col("contact", "Kontak"),
        col("notes", "Catatan", { width: 40 }),
        col("isActive", "Aktif", { type: "boolean", note: "Kosong = Ya." }),
      ],
      existing: list.map((b) => b.name),
      keyOf: (r) => str(r, "name"),
      create: async (r) => {
        await certificationBodiesApi.create({
          name: str(r, "name"),
          shortName: str(r, "shortName"),
          country: str(r, "country"),
          website: str(r, "website"),
          contact: str(r, "contact"),
          notes: str(r, "notes"),
          isActive: bool(r, "isActive", true),
        });
      },
    };
  },
};

export const supplierCertificateImport: ImportSpec = {
  id: "supplier-certificates",
  label: "Sertifikat Vendor",
  fileName: "sertifikat-vendor",
  hint: "Lampiran sertifikat diunggah satu per satu setelah import.",
  load: async () => {
    const [suppliers, bodies, certs] = await Promise.all([
      fetchAllPages((p) => suppliersApi.list(p)),
      certificationBodiesApi.list().then((r) => r.data || []),
      supplierCertificatesApi.list().then((r) => r.data || []),
    ]);
    return {
      columns: [
        req("supplierId", "Vendor", { choices: supplierChoices(suppliers), width: 40 }),
        req("scheme", "Jenis Sertifikat", { choices: CERT_SCHEME_SUGGESTIONS.map((label) => ({ label })), freeText: true }),
        req("number", "No. Sertifikat", { width: 28 }),
        col("issuerId", "Lembaga Sertifikasi", {
          choices: bodies.filter((b) => b.isActive).map((b) => ({ label: b.name, value: b.id, aliases: b.shortName ? [b.shortName] : [] })),
        }),
        col("validFrom", "Berlaku Mulai", { type: "date" }),
        col("validUntil", "Berlaku Sampai", { type: "date" }),
        col("notes", "Catatan", { width: 40 }),
      ],
      existing: certs.map((c) => key(c.supplierId, c.scheme, c.number)),
      keyOf: (r) => key(str(r, "supplierId"), str(r, "scheme"), str(r, "number")),
      check: dateOrderError,
      create: async (r) => {
        await supplierCertificatesApi.create({
          supplierId: str(r, "supplierId"),
          scheme: str(r, "scheme"),
          number: str(r, "number"),
          issuerId: str(r, "issuerId") || undefined,
          validFrom: str(r, "validFrom"),
          validUntil: str(r, "validUntil"),
          notes: str(r, "notes"),
        });
      },
    };
  },
};

// ---------------------------------------------------------------- Gudang, harga & ketentuan, penjualan

export const warehouseImport: ImportSpec = {
  id: "warehouses",
  label: "Gudang",
  fileName: "master-gudang",
  hint: "Kode gudang dibuat otomatis.",
  load: async () => {
    const list = (await inventoryApi.listWarehouses({ perPage: 500, includeInactive: true })).data || [];
    return {
      columns: [req("name", "Nama Gudang", { width: 34 }), col("address", "Alamat", { width: 50 })],
      existing: list.map((w) => w.name),
      keyOf: (r) => str(r, "name"),
      create: async (r) => {
        await inventoryApi.createWarehouse({ name: str(r, "name"), address: str(r, "address"), isActive: true });
      },
    };
  },
};

export const paymentTermImport: ImportSpec = {
  id: "payment-terms",
  label: "Termin Pembayaran",
  fileName: "master-termin-pembayaran",
  load: async () => {
    const list = (await pricingApi.listPaymentTerms()).data || [];
    return {
      columns: [req("name", "Nama Termin", { example: "Net 30" }), req("days", "Jumlah Hari", { type: "integer", example: "30" })],
      existing: list.map((t) => t.name),
      keyOf: (r) => str(r, "name"),
      check: (r) => (num(r, "days") < 0 ? "Jumlah Hari tidak boleh negatif" : undefined),
      create: async (r) => {
        await pricingApi.createPaymentTerm(str(r, "name"), num(r, "days"));
      },
    };
  },
};

export const deliveryTermImport: ImportSpec = {
  id: "delivery-terms",
  label: "Delivery Term",
  fileName: "master-delivery-term",
  load: async () => {
    const list = (await pricingApi.listDeliveryTerms()).data || [];
    return {
      columns: [req("name", "Nama", { example: "FOB" }), col("description", "Keterangan", { width: 50 })],
      existing: list.map((t) => t.name),
      keyOf: (r) => str(r, "name"),
      create: async (r) => {
        await pricingApi.createDeliveryTerm(str(r, "name"), str(r, "description"));
      },
    };
  },
};

export const customerTypeImport: ImportSpec = {
  id: "customer-types",
  label: "Jenis Pelanggan",
  fileName: "master-jenis-pelanggan",
  load: async () => {
    const list = (await pricingApi.listCustomerTypes()).data || [];
    return {
      columns: [req("name", "Nama Jenis Pelanggan", { width: 34 })],
      existing: list.map((t) => t.name),
      keyOf: (r) => str(r, "name"),
      create: async (r) => {
        await pricingApi.createCustomerType(str(r, "name"));
      },
    };
  },
};

export const taxRateImport: ImportSpec = {
  id: "tax-rates",
  label: "Tarif Pajak",
  fileName: "master-tarif-pajak",
  load: async () => {
    const list = (await pricingApi.listTaxRates()).data || [];
    return {
      columns: [
        req("name", "Nama Pajak", { example: "PPN 11%" }),
        req("rate", "Persen", { type: "number", example: "11" }),
        col("isDefault", "Jadikan Default", { type: "boolean", note: "Kosong = Tidak." }),
      ],
      existing: list.map((t) => t.name),
      keyOf: (r) => str(r, "name"),
      check: (r) => (num(r, "rate") < 0 || num(r, "rate") > 100 ? "Persen harus 0 - 100" : undefined),
      create: async (r) => {
        await pricingApi.createTaxRate(str(r, "name"), num(r, "rate"), bool(r, "isDefault", false));
      },
    };
  },
};

export const salesmanImport: ImportSpec = {
  id: "salesmen",
  label: "Salesman",
  fileName: "master-salesman",
  load: async () => {
    const list = await fetchAllPages((p) => salesmenApi.list(p));
    return {
      columns: [
        req("code", "Kode", { example: "SLM-001" }),
        req("name", "Nama", { width: 30 }),
        col("email", "Email"),
        col("phone", "Telepon"),
        col("territory", "Wilayah"),
        col("commissionRate", "Komisi (%)", { type: "number" }),
      ],
      existing: list.map((s) => s.code),
      keyOf: (r) => str(r, "code"),
      create: async (r) => {
        await salesmenApi.create({
          code: str(r, "code"),
          name: str(r, "name"),
          email: str(r, "email"),
          phone: str(r, "phone"),
          territory: str(r, "territory"),
          commissionRate: num(r, "commissionRate"),
        });
      },
    };
  },
};

export const shippingMethodImport: ImportSpec = {
  id: "shipping-methods",
  label: "Metode Pengiriman",
  fileName: "master-metode-pengiriman",
  load: async () => {
    const list = await fetchAllPages((p) => shippingMethodsApi.list(p));
    return {
      columns: [
        req("code", "Kode", { example: "REG" }),
        req("name", "Nama", { width: 30 }),
        col("carrier", "Kurir"),
        col("estimatedDays", "Estimasi (hari)", { type: "integer" }),
        col("cost", "Biaya", { type: "number" }),
      ],
      existing: list.map((s) => s.code),
      keyOf: (r) => str(r, "code"),
      create: async (r) => {
        await shippingMethodsApi.create({
          code: str(r, "code"),
          name: str(r, "name"),
          carrier: str(r, "carrier"),
          estimatedDays: num(r, "estimatedDays"),
          cost: num(r, "cost"),
        });
      },
    };
  },
};

// ---------------------------------------------------------------- Karyawan

export const employeeImport = ({ canViewSalary }: { canViewSalary: boolean }): ImportSpec => ({
  id: "employees",
  label: "Karyawan",
  fileName: "data-karyawan",
  hint: "Setiap baris membuat akun login untuk email tersebut dengan role default (EMPLOYEE). Role akses, fasilitas, dan job description diatur setelah import.",
  load: async () => {
    const employees = await fetchAllPages((p) => hrmApi.listEmployees(p));
    const contract: Choice[] = [
      { label: "Probation 3 Bulan", value: "PROBATION_3M" },
      { label: "Kontrak 1 Tahun", value: "CONTRACT_1Y" },
      { label: "Karyawan Tetap", value: "PERMANENT" },
      { label: "Freelance", value: "FREELANCE" },
    ];
    return {
      columns: [
        req("nip", "NIP", { example: "EMP-021" }),
        req("name", "Nama Lengkap", { width: 30 }),
        req("email", "Email Login", { width: 30, example: "nama@perusahaan.com" }),
        col("phone", "No. HP / WhatsApp"),
        col("nik", "NIK (KTP)"),
        col("npwp", "NPWP"),
        col("ptkpStatus", "Status PTKP", { choices: ["TK/0", "TK/1", "TK/2", "TK/3", "K/0", "K/1", "K/2", "K/3"].map((label) => ({ label })), note: "Kosong = TK/0." }),
        col("hasNpwp", "Memiliki NPWP", { type: "boolean", note: "Kosong = Ya. Tidak = PPh 21 120%." }),
        col("gender", "Jenis Kelamin", { choices: [{ label: "Laki-laki" }, { label: "Perempuan" }] }),
        col("maritalStatus", "Status Pernikahan", { choices: [{ label: "Belum Menikah" }, { label: "Menikah" }, { label: "Cerai" }] }),
        col("birthPlace", "Tempat Lahir"),
        col("birthDate", "Tanggal Lahir", { type: "date" }),
        col("originCity", "Kota Asal"),
        col("address", "Alamat Domisili", { width: 40 }),
        col("emergencyContactName", "Nama Kontak Darurat"),
        col("emergencyContactPhone", "No. Kontak Darurat"),
        col("department", "Departemen", { choices: unique(employees.map((e) => e.department)), freeText: true, note: "Kosong = Operasional." }),
        col("role", "Jabatan", { note: "Kosong = Staff." }),
        col("contractStatus", "Status Kontrak", { choices: contract, note: "Kosong = Probation 3 Bulan." }),
        col("contractStartDate", "Mulai Kontrak", { type: "date" }),
        col("contractEndDate", "Akhir Kontrak", { type: "date" }),
        col("joinDate", "Tanggal Bergabung", { type: "date", note: "Kosong = hari ini." }),
        col("lastEducation", "Pendidikan Terakhir", { choices: ["SD", "SMP", "SMA/SMK", "D3", "S1", "S2", "S3"].map((label) => ({ label })) }),
        col("educationMajor", "Jurusan"),
        col("educationInstitution", "Institusi / Sekolah"),
        col("skills", "Skill", { note: "Pisahkan dengan koma." }),
        ...(canViewSalary
          ? [
              col("baseSalary", "Gaji Pokok Bulanan", { type: "number" }),
              col("weeklyDailyRate", "Tarif Harian Freelance", { type: "number" }),
              col("isAttendanceDeductionExempt", "Bebas Potongan Kehadiran", { type: "boolean" }),
            ]
          : []),
      ],
      existing: employees.flatMap((e) => [`nip:${e.nip}`, ...(e.email ? [`email:${e.email}`] : [])]),
      keyOf: (r) => [`nip:${str(r, "nip")}`, `email:${str(r, "email")}`],
      check: (r) => (/^\S+@\S+\.\S+$/.test(str(r, "email")) ? taxIdError(r) : "Email Login tidak valid"),
      create: async (r) => {
        const contractStatus = str(r, "contractStatus") || "PROBATION_3M";
        const npwp = str(r, "npwp");
        const res = await hrmApi.createEmployee({
          nip: str(r, "nip"),
          name: str(r, "name"),
          email: str(r, "email"),
          phone: str(r, "phone"),
          nik: str(r, "nik"),
          ...(npwp ? { npwp } : {}),
          hasNpwp: npwp ? true : bool(r, "hasNpwp", true),
          ptkpStatus: str(r, "ptkpStatus") || "TK/0",
          gender: str(r, "gender"),
          maritalStatus: str(r, "maritalStatus"),
          birthPlace: str(r, "birthPlace"),
          birthDate: str(r, "birthDate"),
          originCity: str(r, "originCity"),
          address: str(r, "address"),
          emergencyContactName: str(r, "emergencyContactName"),
          emergencyContactPhone: str(r, "emergencyContactPhone"),
          department: str(r, "department") || "Operasional",
          role: str(r, "role") || "Staff",
          contractStatus,
          payCycle: contractStatus === "FREELANCE" ? "WEEKLY" : "MONTHLY",
          contractStartDate: str(r, "contractStartDate"),
          contractEndDate: str(r, "contractEndDate"),
          joinDate: str(r, "joinDate") || new Date().toISOString().slice(0, 10),
          status: "Active",
          lastEducation: str(r, "lastEducation"),
          educationMajor: str(r, "educationMajor"),
          educationInstitution: str(r, "educationInstitution"),
          skills: str(r, "skills").split(",").map((s) => s.trim()).filter(Boolean),
          facilities: [],
          ...(canViewSalary
            ? {
                baseSalary: num(r, "baseSalary"),
                weeklyDailyRate: num(r, "weeklyDailyRate"),
                isAttendanceDeductionExempt: bool(r, "isAttendanceDeductionExempt", false),
              }
            : {}),
        });
        const account = res.data?.provisionedAccount;
        if (account?.temporaryPassword) {
          return { NIP: str(r, "nip"), Nama: str(r, "name"), "Email Login": account.email, "Password Sementara": account.temporaryPassword };
        }
      },
    };
  },
});

export const attendanceLocationImport: ImportSpec = {
  id: "attendance-locations",
  label: "Lokasi Absensi",
  fileName: "lokasi-absensi",
  load: async () => {
    const list = (await hrmApi.listAttendanceLocations()).data || [];
    return {
      columns: [
        req("name", "Nama Lokasi", { example: "Kantor Pusat" }),
        req("latitude", "Latitude", { type: "number", example: "-7.0051" }),
        req("longitude", "Longitude", { type: "number", example: "110.4381" }),
        col("radius", "Radius (m)", { type: "integer", note: "Kosong = 100. Minimal 10." }),
      ],
      existing: list.map((l) => l.name),
      keyOf: (r) => str(r, "name"),
      check: (r) => {
        if (Math.abs(num(r, "latitude")) > 90 || Math.abs(num(r, "longitude")) > 180) return "Koordinat di luar jangkauan";
        return r.radius !== undefined && num(r, "radius") < 10 ? "Radius minimal 10 m" : undefined;
      },
      create: async (r) => {
        await hrmApi.createAttendanceLocation({
          name: str(r, "name"),
          latitude: num(r, "latitude"),
          longitude: num(r, "longitude"),
          radiusMeters: num(r, "radius") || 100,
        });
      },
    };
  },
};

// ---------------------------------------------------------------- Keuangan

export const bankImport: ImportSpec = {
  id: "banks",
  label: "Bank",
  fileName: "master-bank",
  load: async () => {
    const list = (await bankingApi.listBanks({ activeOnly: false })).data || [];
    return {
      columns: [
        req("code", "Kode Bank", { example: "BCA" }),
        req("name", "Nama Lengkap Bank", { width: 34, example: "Bank Central Asia" }),
        col("shortName", "Singkatan"),
        col("swiftCode", "Kode SWIFT"),
        col("biClearingCode", "Kode Kliring BI"),
      ],
      existing: list.map((b) => b.code),
      keyOf: (r) => str(r, "code"),
      create: async (r) => {
        await bankingApi.createBank({
          code: str(r, "code").toUpperCase(),
          name: str(r, "name"),
          shortName: str(r, "shortName"),
          swiftCode: str(r, "swiftCode"),
          biClearingCode: str(r, "biClearingCode"),
          isActive: true,
        });
      },
    };
  },
};

export const bankAccountImport: ImportSpec = {
  id: "bank-accounts",
  label: "Rekening Kas / Bank",
  fileName: "master-rekening",
  hint: "Setiap rekening otomatis dibuatkan sub-akun Buku Besar beserta saldo awalnya. Periksa nominal sebelum import.",
  load: async () => {
    const [accounts, banks, currencies] = await Promise.all([
      fetchAllPages((p) => bankingApi.listBankAccounts(p)),
      bankingApi.listBanks({ activeOnly: true }).then((r) => r.data || []),
      currencyApi.list().then((r) => r.data || []),
    ]);
    const bankNote = "Wajib untuk tipe Bank dan Kartu Kredit.";
    return {
      columns: [
        req("type", "Tipe Rekening", { choices: [{ label: "Kas", value: "cash" }, { label: "Bank", value: "bank" }, { label: "Kartu Kredit", value: "credit_card" }] }),
        req("name", "Nama Rekening", { width: 34 }),
        req("currency", "Mata Uang", { choices: unique(["IDR", ...currencies.map((c) => c.code)]) }),
        col("bankId", "Bank", { choices: banks.map((b) => ({ label: `${b.code} - ${b.name}`, value: b.id, aliases: [b.code, b.name] })), note: bankNote }),
        col("accountNumber", "Nomor Rekening", { note: bankNote }),
        col("accountHolder", "Atas Nama"),
        col("branch", "Cabang"),
        col("code", "Kode Singkat"),
        col("voucherPrefix", "Prefix Nomor Bukti", { note: "Kosong = dibuat otomatis; harus unik." }),
        col("openingAmount", "Saldo Awal", { type: "number", note: "Dalam mata uang rekening." }),
        col("openingRate", "Kurs Saldo Awal", { type: "number", note: "Wajib bila mata uang bukan IDR dan saldo awal diisi." }),
        col("openingDate", "Tanggal Cut-Off", { type: "date", note: "Kosong = 2026-12-01." }),
        col("creditLimit", "Limit Kartu Kredit", { type: "number" }),
      ],
      existing: accounts.flatMap((a) => [`n:${a.name}`, ...(a.accountNumber ? [`a:${a.accountNumber}`] : [])]),
      keyOf: (r) => [`n:${str(r, "name")}`, ...(str(r, "accountNumber") ? [`a:${str(r, "accountNumber")}`] : [])],
      check: (r) => {
        if (str(r, "type") !== "cash" && !str(r, "bankId")) return "Bank wajib diisi untuk rekening bank / kartu kredit";
        if (str(r, "type") !== "cash" && !str(r, "accountNumber")) return "Nomor Rekening wajib diisi untuk rekening bank / kartu kredit";
        if (str(r, "currency") !== "IDR" && num(r, "openingAmount") > 0 && num(r, "openingRate") <= 1) return "Kurs Saldo Awal wajib diisi untuk mata uang asing";
        return undefined;
      },
      create: async (r) => {
        const type = str(r, "type") as CashBankAccountType;
        const bank = type === "cash" ? undefined : banks.find((b) => b.id === str(r, "bankId"));
        const currency = str(r, "currency");
        const amount = num(r, "openingAmount");
        const rate = currency === "IDR" ? 1 : num(r, "openingRate");
        await bankingApi.createBankAccount({
          type,
          bankId: bank?.id ?? null,
          bankName: type === "cash" ? "Kas" : (bank?.name ?? ""),
          name: str(r, "name"),
          code: str(r, "code").toUpperCase(),
          accountNumber: str(r, "accountNumber"),
          accountHolder: str(r, "accountHolder"),
          branch: str(r, "branch"),
          currency,
          voucherPrefix: str(r, "voucherPrefix").toUpperCase(),
          creditLimit: type === "credit_card" ? num(r, "creditLimit") : 0,
          isActive: true,
          status: "active",
          openingDate: str(r, "openingDate") || "2026-12-01",
          openingBalanceFc: amount,
          openingRate: rate,
          openingBalance: Math.round(amount * rate * 100) / 100,
        });
      },
    };
  },
};

export const otherPartyImport: ImportSpec = {
  id: "other-parties",
  label: "Pihak Lain",
  fileName: "master-pihak-lain",
  load: async () => {
    const list = (await financeApi.listOtherParties()).data || [];
    const categories: Choice[] = [
      { label: "Internal / Dana Talangan", value: "internal" },
      { label: "Pemegang Saham", value: "pemegang_saham" },
      { label: "Vendor Jasa / KBKP", value: "vendor_jasa" },
      { label: "Lainnya", value: "lainnya" },
    ];
    return {
      columns: [
        req("name", "Nama Pihak", { width: 34 }),
        col("code", "Kode"),
        col("category", "Kategori", { choices: categories, note: "Kosong = Lainnya." }),
        col("phone", "No. Telepon / WA"),
        col("notes", "Catatan", { width: 40 }),
      ],
      existing: list.map((p) => p.name),
      keyOf: (r) => str(r, "name"),
      create: async (r) => {
        await financeApi.createOtherParty({
          name: str(r, "name"),
          code: str(r, "code") || undefined,
          category: (str(r, "category") || "lainnya") as OtherPartyCategory,
          phone: str(r, "phone"),
          notes: str(r, "notes"),
          isActive: true,
        });
      },
    };
  },
};

/** COA memakai endpoint import server (mode lewati / perbarui duplikat). Nama header sama dengan template lama. */
export const accountImport = (mode: "skip" | "upsert"): ImportSpec => ({
  id: "accounts",
  label: "Chart of Accounts",
  fileName: "coa",
  hint: mode === "upsert" ? "Mode: akun dengan kode yang sama akan DIPERBARUI." : "Mode: akun dengan kode yang sama akan dilewati.",
  load: async () => ({
    columns: [
      req("code", "Code", { example: "1101" }),
      req("name", "Name", { width: 34, example: "Kas Besar" }),
      req("type", "Type", { choices: ["asset", "liability", "equity", "revenue", "expense"].map((label) => ({ label })) }),
      col("category", "Category", {
        choices: [
          { label: "marketing", aliases: ["Biaya Pemasaran"] },
          { label: "admin_general", aliases: ["Biaya Administrasi & Umum"] },
          { label: "non_operating", aliases: ["Di Luar Usaha"] },
          { label: "cogs", aliases: ["Harga Pokok Penjualan"] },
        ],
        note: "Hanya untuk revenue / expense.",
      }),
      col("parentCode", "ParentCode", { note: "Kode akun induk." }),
      col("currency", "Currency", { note: "Kosong = IDR." }),
      col("isHeader", "IsHeader", { type: "boolean", note: "Kosong = Tidak." }),
      col("isCashBank", "IsCashBank", { type: "boolean", note: "Kosong = Tidak." }),
      col("isActive", "IsActive", { type: "boolean", note: "Kosong = Ya." }),
    ],
    keyOf: (r) => str(r, "code"),
    bulk: async (rows) => {
      const payload: ImportAccountRow[] = rows.map((r) => ({
        code: str(r, "code"),
        name: str(r, "name"),
        type: str(r, "type"),
        category: str(r, "category") || undefined,
        parentCode: str(r, "parentCode") || undefined,
        currency: str(r, "currency") || "IDR",
        isHeader: bool(r, "isHeader", false),
        isCashBank: bool(r, "isCashBank", false),
        isActive: bool(r, "isActive", true),
      }));
      const d = (await financeApi.importAccounts({ mode, rows: payload })).data;
      return {
        summary: `${d.created} ditambahkan, ${d.updated} diperbarui, ${d.skipped} dilewati.`,
        errors: (d.errors ?? []).map((e) => `${e.code || `Data ke-${e.row}`}: ${e.message}`),
      };
    },
  }),
});
