"use client";

import { createdByColumn } from "@/components/shared/people";
import { SearchSelect } from "@/components/ui/search-select";
import { CurrencyOptions } from "@/components/shared/currency-options";
import * as React from "react";
import { Plus, Eye, Send, Ban, FilePlus2, Printer, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable, Column } from "@/components/data-table/data-table";
import { StatusBadge } from "@/components/shared/status-badge";
import {
  GlobalModal,
  GlobalModalFooter,
  GlobalModalHeader,
  GlobalModalTitle,
} from "@/components/shared/global-modal";
import { Input } from "@/components/ui/input";
import { useConfirm, useAlert } from "@/components/shared/confirm-modal";
import { usePermission } from "@/lib/hooks/use-permission";
import { customersApi, CustomerItem, formatShipTo, formatOfficeAddress } from "@/lib/api/customers";
import { productsApi, unitsOfMeasureApi, ProductItem, isProductActive } from "@/lib/api/products";
import { currencyApi, CurrencyItem } from "@/lib/api/currency";
import { pickDefaultTaxRate, pricingApi, PaymentTermItem, TaxRateItem, DeliveryTermItem } from "@/lib/api/pricing";
import { bankingApi, BankAccountItem } from "@/lib/api/banking";
import { TradeInvoicePrintDialog } from "@/components/sales/print/trade-invoice-print-dialog";
import { DeliveryTermSelect } from "@/components/sales/delivery-term-select";
import { SearchableCustomerSelect } from "@/components/sales/searchable-customer-select";
import { PortOfLoadingSelect } from "@/components/sales/port-of-loading-select";
import { CountrySelect } from "@/components/shared/country-select";
import { fetchAllPages } from "@/lib/api/pagination";
import {
  salesApi,
  tradeInvoicesApi,
  customerPosApi,
  TradeInvoice,
  TradeKind,
  TRADE_KIND_LABEL,
  isContractKind,
  SalesOrderItem,
  QuotationItem,
  CustomerPOItem,
} from "@/lib/api/sales";
import { defaultNetWeightKg } from "@/lib/net-weight";

const todayISO = () => new Date().toISOString().slice(0, 10);
const DEFAULT_UNITS = ["kg", "MT", "pcs", "liter", "jerigen", "sak", "box"];

const fmt = (n: number, cur = "IDR") =>
  `${cur} ${n.toLocaleString("id-ID", { maximumFractionDigits: 2 })}`;
const selectClass =
  "flex h-10 w-full rounded-lg border border-border bg-white px-3 py-2 text-sm shadow-xs";

type Source = "po" | "order" | "quotation" | "pi";
interface DraftLine {
  productId: string;
  itemCode: string;
  description: string;
  unit: string;
  countryOfOrigin: string;
  hsCode: string;
  netWeightKg: number;
  quantity: number;
  unitPrice: number;
}

const emptyLine = (): DraftLine => ({
  productId: "",
  itemCode: "",
  description: "",
  unit: "",
  countryOfOrigin: "",
  hsCode: "",
  netWeightKg: 0,
  quantity: 1,
  unitPrice: 0,
});

/** Master Pelanggan cukup mengisi salah satu dari No. Telp, HP, atau WhatsApp. */
const customerPhone = (c?: CustomerItem) =>
  c?.contactPhone || c?.contactMobile || c?.contactWhatsapp || c?.phone || "";

export default function TradeInvoicesPage() {
  const { canView: canUseTradeDocs, canDelete: canDeleteTradeDocs } = usePermission("trade-invoices");
  const { canCreate: canCreatePackingList } = usePermission("packing-lists");
  const confirm = useConfirm();
  const alert = useAlert();

  const [tab, setTab] = React.useState<TradeKind>("PI");
  const [items, setItems] = React.useState<TradeInvoice[]>([]);
  const [allPi, setAllPi] = React.useState<TradeInvoice[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [view, setView] = React.useState<TradeInvoice | null>(null);
  const [printTarget, setPrintTarget] = React.useState<TradeInvoice | null>(null);

  const [createOpen, setCreateOpen] = React.useState(false);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [source, setSource] = React.useState<Source>("po");

  const [customers, setCustomers] = React.useState<CustomerItem[]>([]);
  const [allProducts, setAllProducts] = React.useState<ProductItem[]>([]);
  const productMap = React.useMemo(
    () => new Map(allProducts.map((p) => [p.id, p])),
    [allProducts]
  );
  const products = React.useMemo(
    () => allProducts.filter(isProductActive),
    [allProducts]
  );
  const [bankAccounts, setBankAccounts] = React.useState<BankAccountItem[]>([]);

  const [poCustomerId, setPoCustomerId] = React.useState("");
  const [customerNameInput, setCustomerNameInput] = React.useState("");
  const [contactPerson, setContactPerson] = React.useState("");
  const [contactPhone, setContactPhone] = React.useState("");
  const [billingAddress, setBillingAddress] = React.useState("");
  const [shippingAddress, setShippingAddress] = React.useState("");
  const [bankAccountId, setBankAccountId] = React.useState("");

  const [poNumber, setPoNumber] = React.useState("");
  const [poFileKey, setPoFileKey] = React.useState("");
  const [poFileName, setPoFileName] = React.useState("");
  const [uploading, setUploading] = React.useState(false);
  const [dpPercent, setDpPercent] = React.useState("50");
  const [poLines, setPoLines] = React.useState<DraftLine[]>([emptyLine()]);
  const [sourceId, setSourceId] = React.useState("");
  const [orders, setOrders] = React.useState<SalesOrderItem[]>([]);
  const [quotes, setQuotes] = React.useState<QuotationItem[]>([]);
  const [paymentTerms, setPaymentTerms] = React.useState<PaymentTermItem[]>([]);
  const [taxRates, setTaxRates] = React.useState<TaxRateItem[]>([]);
  const [deliveryTerms, setDeliveryTerms] = React.useState<DeliveryTermItem[]>([]);
  const [paymentTermId, setPaymentTermId] = React.useState("");
  const [paymentTerm, setPaymentTerm] = React.useState("");
  const [taxRateId, setTaxRateId] = React.useState("");
  const [issueDate, setIssueDate] = React.useState(todayISO);
  const [unitOptions, setUnitOptions] = React.useState<string[]>(DEFAULT_UNITS);
  const [customerPOs, setCustomerPOs] = React.useState<CustomerPOItem[]>([]);
  const [expandedLineLabels, setExpandedLineLabels] = React.useState<Record<number, boolean>>({});
  const [deliveryTermId, setDeliveryTermId] = React.useState("");
  const [incoterm, setIncoterm] = React.useState("");
  const [shipmentSchedule, setShipmentSchedule] = React.useState("");
  const [portOfLoading, setPortOfLoading] = React.useState("");
  const [destination, setDestination] = React.useState("");
  const [additionalCostLabel, setAdditionalCostLabel] = React.useState("Trucking Cost");
  const [additionalCost, setAdditionalCost] = React.useState("0");
  const [emklCost, setEmklCost] = React.useState("");
  const [freightCost, setFreightCost] = React.useState("");
  const [transportCost, setTransportCost] = React.useState("");
  const [saleType, setSaleType] = React.useState<"local" | "export">("export");
  const [saleTypeFilter, setSaleTypeFilter] = React.useState<"" | "local" | "export">("");
  const [grossWeightKg, setGrossWeightKg] = React.useState("0");
  const [notes, setNotes] = React.useState("");
  const [vatExempt, setVatExempt] = React.useState<boolean | null>(null);
  const [currencies, setCurrencies] = React.useState<CurrencyItem[]>([]);
  const [tradeCurrency, setTradeCurrency] = React.useState("IDR");
  const baseCurrencyCode = React.useMemo(() => currencies.find((c) => c.isBase)?.code || "IDR", [currencies]);
  const [linkedCustomerPoId, setLinkedCustomerPoId] = React.useState<string | undefined>(
    undefined
  );
  const [linkedQuotationNumber, setLinkedQuotationNumber] = React.useState<
    string | undefined
  >(undefined);
  const [saving, setSaving] = React.useState(false);
  const [copyPiId, setCopyPiId] = React.useState("");

  const load = React.useCallback(() => {
    pricingApi
      .listPaymentTerms()
      .then((r) => setPaymentTerms(r.data || []))
      .catch(() => undefined);
    pricingApi
      .listDeliveryTerms()
      .then((r) => setDeliveryTerms(r.data || []))
      .catch(() => undefined);
    pricingApi
      .listTaxRates()
      .then((r) => {
        const list = r.data || [];
        setTaxRates(list);
        const def = pickDefaultTaxRate(list);
        if (def) {
          setTaxRateId((prev) => prev || def.id);
        }
      })
      .catch(() => undefined);
    Promise.all([
      tradeInvoicesApi.list({ kind: tab, perPage: 100 }),
      tradeInvoicesApi.list({ kind: "PI", perPage: 100 }),
      tradeInvoicesApi.list({ kind: "SC", perPage: 100 }),
    ])
      .then(([cur, pis, scs]) => {
        setItems(cur.data || []);
        setAllPi([...(pis.data || []), ...(scs.data || [])]);
        setError(null);
      })
      .catch((e) =>
        setError(e instanceof Error ? e.message : "Failed to load PI/CI")
      )
      .finally(() => setLoading(false));
  }, [tab]);

  React.useEffect(() => {
    if (canUseTradeDocs) load();
  }, [canUseTradeDocs, load]);

  React.useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const fromQuoId = params.get("fromQuotationId");
      const fromCustomerPoId = params.get("fromCustomerPoId");
      const viewId = params.get("viewId") || params.get("id");

      if (viewId) {
        tradeInvoicesApi
          .get(viewId)
          .then((res) => {
            if (res.data) setView(res.data);
          })
          .catch(() => undefined);
      }

      if (fromQuoId) {
        setTab("PI");
        setEditingId(null);
        setSource("quotation");
        setSourceId(fromQuoId);
        setDpPercent("50");
        setIssueDate(todayISO());
        setCreateOpen(true);
        if (fromCustomerPoId) setLinkedCustomerPoId(fromCustomerPoId);
        salesApi
          .getQuotation(fromQuoId)
          .then((res) => {
            if (res.data) {
              if (res.data.currency) setTradeCurrency(res.data.currency);
              if (res.data.customerPoId) setLinkedCustomerPoId(res.data.customerPoId);
              if (res.data.customerPoNumber) setPoNumber(res.data.customerPoNumber);
              if (res.data.quotationNumber)
                setLinkedQuotationNumber(res.data.quotationNumber);
            }
          })
          .catch(() => undefined);
      } else if (fromCustomerPoId) {
        setTab("PI");
        setEditingId(null);
        setSource("po");
        setSourceId(fromCustomerPoId);
        setLinkedCustomerPoId(fromCustomerPoId);
        setDpPercent("50");
        setIssueDate(todayISO());
        setCreateOpen(true);
        customerPosApi
          .get(fromCustomerPoId)
          .then((res) => {
            if (res.data) {
              const po = res.data;
              if (po.customerId) setPoCustomerId(po.customerId);
              if (po.customerName) setCustomerNameInput(po.customerName);
              if (po.poNumber) setPoNumber(po.poNumber);
              if (po.attachment) setPoFileKey(po.attachment);
              if (po.notes) setNotes(po.notes);
              if (po.currency) setTradeCurrency(po.currency);
              if (po.lines && po.lines.length > 0) {
                setPoLines(
                  po.lines.map((l) => ({
                    ...emptyLine(),
                    productId: l.productId || "",
                    itemCode: l.productId ? productMap.get(l.productId)?.sku || "" : "",
                    description: l.productName || "",
                    unit: l.unit || "",
                    netWeightKg: defaultNetWeightKg(l.quantity, l.unit || "", productMap.get(l.productId || "")),
                    quantity: l.quantity,
                    unitPrice: l.unitPrice,
                  }))
                );
              }
            }
          })
          .catch(() => undefined);
      }
    }
  }, []);

  React.useEffect(() => {
    productsApi
      .list({ perPage: 500 })
      .then((r) => setAllProducts(r.data || []))
      .catch(() => undefined);
  }, []);

  React.useEffect(() => {
    if (!createOpen) return;
    salesApi
      .listOrders({ perPage: 100 })
      .then((r) => setOrders(r.data || []))
      .catch(() => undefined);
    salesApi
      .listQuotations({ perPage: 100 })
      .then((r) => setQuotes(r.data || []))
      .catch(() => undefined);
    fetchAllPages((p) => customersApi.list(p))
      .then((all) => setCustomers(all.filter((c) => c.status?.toLowerCase() !== "inactive")))
      .catch(() => undefined);
    productsApi
      .list({ perPage: 500 })
      .then((r) => setAllProducts(r.data || []))
      .catch(() => undefined);
    currencyApi
      .list()
      .then((r) => setCurrencies(r.data || []))
      .catch(() => undefined);
    bankingApi
      .listBankAccounts({ perPage: 100 })
      .then((r) =>
        setBankAccounts(
          (r.data || []).filter((b) => b.type === "bank" && b.isActive !== false)
        )
      )
      .catch(() => undefined);
    pricingApi
      .listDeliveryTerms()
      .then((r) => setDeliveryTerms(r.data || []))
      .catch(() => undefined);
    customerPosApi
      .list({ perPage: 100 })
      .then((r) => setCustomerPOs(r.data || []))
      .catch(() => undefined);
    unitsOfMeasureApi
      .list()
      .then((r) => {
        const fromMaster = (r.data || [])
          .map((u) => (u.symbol || u.name || "").trim())
          .filter(Boolean);
        const seen = new Set<string>();
        setUnitOptions(
          [...fromMaster, ...DEFAULT_UNITS].filter((u) => {
            const k = u.toLowerCase();
            if (seen.has(k)) return false;
            seen.add(k);
            return true;
          })
        );
      })
      .catch(() => undefined);
  }, [createOpen]);

  /** Sumber dokumen yang data pelanggannya sudah diisikan, supaya editan user tidak tertimpa. */
  const appliedSource = React.useRef("");

  // Sumber selain "pilih pelanggan" (SO, penawaran, PI, PO Masuk): isi kontak,
  // alamat, mata uang dan tujuan dari dokumen sumber, lalu dari Master Pelanggan.
  React.useEffect(() => {
    if (!createOpen || editingId || !sourceId || customers.length === 0) return;

    const doc:
      | (Partial<Pick<TradeInvoice, "contactPerson" | "contactPhone" | "billingAddress" | "shippingAddress" | "currency" | "saleType" | "vatExempt" | "destination" | "paymentTermId" | "paymentTerm">> &
          Pick<TradeInvoice, "customerName"> & { customerId?: string })
      | undefined =
      source === "order"
        ? orders.find((o) => o.id === sourceId)
        : source === "quotation"
        ? quotes.find((q) => q.id === sourceId)
        : source === "pi"
        ? allPi.find((p) => p.id === sourceId)
        : undefined;
    if (source !== "po" && !doc) return;

    const customerId = source === "po" ? poCustomerId : doc?.customerId;
    const name = (source === "po" ? customerNameInput : doc?.customerName || "").trim().toLowerCase();
    const c =
      customers.find((x) => x.id === customerId) ??
      customers.find((x) => !!name && x.name.trim().toLowerCase() === name);
    if (source === "po" && !c) return;

    const key = `${source}:${sourceId}:${c?.id || ""}`;
    if (appliedSource.current === key) return;
    appliedSource.current = key;

    const currency = doc?.currency || c?.currencyCode || baseCurrencyCode;
    const nextSaleType: "local" | "export" =
      doc?.saleType ?? (c?.saleType === "export" || currency.toUpperCase() !== "IDR" ? "export" : "local");
    const defShip = c?.shippingAddresses?.find((a) => a.isDefault) || c?.shippingAddresses?.[0];

    setPoCustomerId(c?.id || "");
    setContactPerson(doc?.contactPerson || c?.contactPerson || "");
    setContactPhone(doc?.contactPhone || customerPhone(c));
    setBillingAddress(doc?.billingAddress || (c ? formatOfficeAddress(c) : ""));
    setShippingAddress(doc?.shippingAddress || (defShip ? formatShipTo(defShip) : ""));
    if (doc?.paymentTermId || c?.paymentTermId) {
      setPaymentTermId(doc?.paymentTermId || c?.paymentTermId || "");
      setPaymentTerm(doc?.paymentTerm || c?.paymentTermName || "");
    } else if (doc?.paymentTerm || c?.paymentTermName) {
      const ptName = doc?.paymentTerm || c?.paymentTermName || "";
      setPaymentTerm(ptName);
      const matched = paymentTerms.find((p) => p.name === ptName);
      if (matched) setPaymentTermId(matched.id);
    } else {
      setPaymentTermId("");
      setPaymentTerm("");
    }
    // PO Masuk sudah membawa mata uangnya sendiri.
    if (source !== "po") setTradeCurrency(currency);
    setSaleType(nextSaleType);
    setVatExempt(doc?.vatExempt || nextSaleType === "export" ? true : null);
    setDestination(doc?.destination || c?.countryName || "");
  }, [createOpen, editingId, source, sourceId, poCustomerId, customerNameInput, customers, orders, quotes, allPi, paymentTerms, baseCurrencyCode]);

  const resetForm = (kind: TradeKind, fromPi?: TradeInvoice) => {
    appliedSource.current = "";
    setEditingId(null);
    setCopyPiId("");
    setTab(kind);
    setSource(fromPi ? "pi" : isContractKind(kind) ? "po" : "order");
    setPoCustomerId(fromPi?.customerId || "");
    setCustomerNameInput(fromPi?.customerName || "");
    setContactPerson(fromPi?.contactPerson || "");
    setContactPhone(fromPi?.contactPhone || "");
    setBillingAddress(fromPi?.billingAddress || "");
    setShippingAddress(fromPi?.shippingAddress || "");
    setBankAccountId(fromPi?.bankAccountId || "");
    setPoNumber(fromPi?.customerPoNumber || "");
    setPoFileKey("");
    setPoFileName("");
    setDpPercent(fromPi?.dpPercent !== undefined ? String(fromPi.dpPercent) : "50");
    setTradeCurrency(fromPi?.currency || "IDR");
    setIssueDate(todayISO());
    setExpandedLineLabels({});
    setPoLines([emptyLine()]);
    setSourceId(fromPi?.id ?? "");
    setPaymentTermId(fromPi?.paymentTermId || "");
    setPaymentTerm(fromPi?.paymentTerm || "");
    setDeliveryTermId(fromPi?.deliveryTermId || "");
    setIncoterm(fromPi?.incoterm || "");
    setShipmentSchedule(fromPi?.shipmentSchedule || "");
    setPortOfLoading(fromPi?.portOfLoading || "");
    setDestination(fromPi?.destination || "");
    setAdditionalCostLabel("Trucking Cost");
    setAdditionalCost("0");
    setEmklCost("");
    setFreightCost("");
    setTransportCost("");
    setSaleType(fromPi?.saleType === "local" ? "local" : "export");
    setGrossWeightKg("0");
    setNotes(fromPi?.notes || "");
    setVatExempt(fromPi ? (fromPi.vatExempt ? true : null) : null);
  };

  const openCreate = (kind: TradeKind, fromPi?: TradeInvoice) => {
    resetForm(kind, fromPi);
    setView(null);
    setCreateOpen(true);
  };

  const openEditDraft = (doc: TradeInvoice) => {
    setEditingId(doc.id);
    setTab(doc.kind);
    setSource("po");
    setSourceId("");
    setPoCustomerId(doc.customerId || "");
    setCustomerNameInput(doc.customerName || "");
    setContactPerson(doc.contactPerson || "");
    setContactPhone(doc.contactPhone || "");
    setBillingAddress(doc.billingAddress || "");
    setShippingAddress(doc.shippingAddress || "");
    setBankAccountId(doc.bankAccountId || "");
    setPoNumber(doc.customerPoNumber || "");
    setPoFileKey(doc.customerPoAttachment || "");
    setPoFileName("");
    setDpPercent(String(doc.dpPercent ?? 0));
    setTradeCurrency(doc.currency || "IDR");
    setIssueDate(doc.issueDate || "");
    setPaymentTermId(doc.paymentTermId || "");
    setPaymentTerm(doc.paymentTerm || "");
    setTaxRateId(doc.taxRateId || "");
    setDeliveryTermId(doc.deliveryTermId || "");
    setIncoterm(doc.incoterm || "");
    setShipmentSchedule(doc.shipmentSchedule || "");
    setPortOfLoading(doc.portOfLoading || "");
    setDestination(doc.destination || "");
    setAdditionalCostLabel(doc.additionalCostLabel || "Trucking Cost");
    setAdditionalCost(String(doc.additionalCost ?? 0));
    setEmklCost(doc.emklCost ? String(doc.emklCost) : "");
    setFreightCost(doc.freightCost ? String(doc.freightCost) : "");
    setTransportCost(doc.transportCost ? String(doc.transportCost) : "");
    setSaleType(doc.saleType === "local" ? "local" : "export");
    setGrossWeightKg(String(doc.grossWeightKg ?? 0));
    setNotes(doc.notes || "");
    setVatExempt(doc.vatExempt ? true : null);
    setExpandedLineLabels({});
    setPoLines(
      (doc.lines || []).length > 0
        ? doc.lines.map((l) => ({
            productId: l.productId || "",
            itemCode: l.itemCode || "",
            description: l.description || "",
            unit: l.unit || "",
            countryOfOrigin: l.countryOfOrigin || "",
            hsCode: l.hsCode || "",
            netWeightKg: l.netWeightKg || 0,
            quantity: l.quantity,
            unitPrice: l.unitPrice,
          }))
        : [emptyLine()]
    );
    setView(null);
    setCreateOpen(true);
  };

  const copyFromPi = async (piId: string) => {
    setCopyPiId(piId);
    if (!piId) return;
    let pi: TradeInvoice | undefined = allPi.find((x) => x.id === piId);
    if (!pi || !pi.lines || pi.lines.length === 0) {
      try {
        const r = await tradeInvoicesApi.get(piId);
        pi = r.data || pi;
      } catch {
        /* fall back to list data */
      }
    }
    if (!pi) return;
    // PO Masuk number / file / issue date are per-document, so they are not copied.
    setPoCustomerId(pi.customerId || "");
    setCustomerNameInput(pi.customerName || "");
    setContactPerson(pi.contactPerson || "");
    setContactPhone(pi.contactPhone || "");
    setBillingAddress(pi.billingAddress || "");
    setShippingAddress(pi.shippingAddress || "");
    setBankAccountId(pi.bankAccountId || "");
    setDpPercent(pi.dpPercent !== undefined ? String(pi.dpPercent) : "50");
    setTradeCurrency(pi.currency || "IDR");
    setPaymentTermId(pi.paymentTermId || "");
    setPaymentTerm(pi.paymentTerm || "");
    if (pi.taxRateId) setTaxRateId(pi.taxRateId);
    setDeliveryTermId(pi.deliveryTermId || "");
    setIncoterm(pi.incoterm || "");
    setShipmentSchedule(pi.shipmentSchedule || "");
    setPortOfLoading(pi.portOfLoading || "");
    setDestination(pi.destination || customers.find((c) => c.id === pi.customerId)?.countryName || "");
    setAdditionalCostLabel(pi.additionalCostLabel || "Trucking Cost");
    setAdditionalCost(String(pi.additionalCost ?? 0));
    setGrossWeightKg(String(pi.grossWeightKg ?? 0));
    setNotes(pi.notes || "");
    setVatExempt(pi.vatExempt ? true : null);
    setPoLines(
      (pi.lines || []).length > 0
        ? pi.lines.map((l) => ({
            productId: l.productId || "",
            itemCode: l.itemCode || "",
            description: l.description || "",
            unit: l.unit || "",
            countryOfOrigin: l.countryOfOrigin || "",
            hsCode: l.hsCode || "",
            netWeightKg: l.netWeightKg || 0,
            quantity: l.quantity,
            unitPrice: l.unitPrice,
          }))
        : [emptyLine()]
    );
  };

  const poCustomer = customers.find((c) => c.id === poCustomerId);
  const shipToOptions = poCustomer
    ? [
        ...(poCustomer.shippingAddresses || []).map((a, i) => ({
          key: `ship-${i}`,
          label: [a.label, a.shipToParty, a.city].filter(Boolean).join(" · ") || `Shipping address ${i + 1}`,
          text: formatShipTo(a),
        })),
        { key: "office", label: "Office address", text: formatOfficeAddress(poCustomer) },
      ].filter((o) => o.text)
    : [];

  const updatePoLine = (i: number, patch: Partial<DraftLine>) =>
    setPoLines((ls) => ls.map((l, idx) => (idx === i ? { ...l, ...patch } : l)));

  const applyLastPrice = async (
    i: number,
    customerName: string,
    productId: string
  ) => {
    if (!customerName || !productId) return;
    try {
      const r = await salesApi.lastSalePrice(customerName, productId);
      if (r.data?.unitPrice) updatePoLine(i, { unitPrice: r.data.unitPrice });
    } catch {
      /* leave user price as-is */
    }
  };

  const onPickProduct = (i: number, productId: string) => {
    const prod = productMap.get(productId);
    const currentQty = poLines[i]?.quantity || 1;
    const nextUnit = prod?.unit || "";
    updatePoLine(i, {
      productId,
      itemCode: prod?.sku || "",
      description: prod?.name || "",
      unit: nextUnit,
      hsCode: prod?.hsCode || "",
      countryOfOrigin: prod?.countryOfOrigin || "",
      netWeightKg: defaultNetWeightKg(currentQty, nextUnit, prod),
    });
    if (poCustomer) void applyLastPrice(i, poCustomer.name, productId);
  };

  const applyCustomerPO = (poId: string) => {
    const po = customerPOs.find((p) => p.id === poId);
    if (!po) {
      setLinkedCustomerPoId(undefined);
      return;
    }
    setLinkedCustomerPoId(po.id);
    if (po.poNumber) setPoNumber(po.poNumber);
    if (po.attachment) setPoFileKey(po.attachment);
    if (po.notes) setNotes(po.notes);
    if (po.currency) setTradeCurrency(po.currency);
    if (po.lines && po.lines.length > 0) {
      setPoLines(
        po.lines.map((l) => {
          const unit = l.unit || (l.productId ? productMap.get(l.productId)?.unit || "" : "");
          return {
            ...emptyLine(),
            productId: l.productId || "",
            itemCode: l.productId ? productMap.get(l.productId)?.sku || "" : "",
            description: l.productName || (l.productId ? productMap.get(l.productId)?.name || "" : ""),
            unit,
            netWeightKg: defaultNetWeightKg(l.quantity, unit, productMap.get(l.productId || "")),
            quantity: l.quantity,
            unitPrice: l.unitPrice,
          };
        })
      );
    }
  };

  const onPickCustomer = (id: string) => {
    setPoCustomerId(id);
    const c = customers.find((x) => x.id === id);
    if (c) {
      setCustomerNameInput(c.name);
      const curr = c.currencyCode || baseCurrencyCode;
      setTradeCurrency(curr);
      const nextSaleType: "local" | "export" =
        c.saleType === "export" || (curr && curr.toUpperCase() !== "IDR") ? "export" : "local";
      setSaleType(nextSaleType);
      setVatExempt(nextSaleType === "export" ? true : null);
      setContactPerson(c.contactPerson || "");
      setContactPhone(customerPhone(c));
      setBillingAddress(formatOfficeAddress(c));
      const defShip =
        c.shippingAddresses?.find((a) => a.isDefault) || c.shippingAddresses?.[0];
      setShippingAddress(defShip ? formatShipTo(defShip) : "");
      setDestination(c.countryName || "");
      if (c.paymentTermId) {
        setPaymentTermId(c.paymentTermId);
        setPaymentTerm(c.paymentTermName || "");
      } else if (c.paymentTermName) {
        setPaymentTerm(c.paymentTermName);
        const matched = paymentTerms.find((p) => p.name === c.paymentTermName);
        if (matched) setPaymentTermId(matched.id);
      }
      poLines.forEach(
        (l, i) => l.productId && void applyLastPrice(i, c.name, l.productId)
      );
    }
  };

  const onUpload = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      const r = await salesApi.uploadAttachment(file);
      setPoFileKey(r.data.key);
      setPoFileName(r.data.filename || file.name);
    } catch (err) {
      await alert({
        title: "Upload Failed",
        message: err instanceof Error ? err.message : "Server error",
        variant: "destructive",
      });
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const selectedTr = taxRates.find((t) => t.id === taxRateId);

    if (editingId) {
      const validLines = poLines.filter(
        (l) => l.productId || l.description.trim()
      );
      if (
        !customerNameInput.trim() ||
        validLines.length === 0 ||
        !validLines.some((l) => l.quantity > 0)
      ) {
        await alert({
          title: "Incomplete data",
          message:
            "Customer name is required, with at least 1 item line with quantity > 0.",
          variant: "warning",
        });
        return;
      }
      setSaving(true);
      try {
        const res = await tradeInvoicesApi.update(editingId, {
          customerId: poCustomerId || undefined,
          customerName: customerNameInput.trim(),
          contactPerson: contactPerson.trim(),
          contactPhone: contactPhone.trim(),
          bankAccountId: bankAccountId,
          customerPoNumber: poNumber.trim(),
          dpPercent: Number(dpPercent) || 0,
          billingAddress: billingAddress.trim(),
          shippingAddress: shippingAddress.trim(),
          currency: tradeCurrency || undefined,
          issueDate: issueDate || undefined,
          paymentTermId: paymentTermId || undefined,
          paymentTerm: paymentTerm || undefined,
          taxRateId: taxRateId || undefined,
          vatRate: vatExempt === true ? 0 : selectedTr?.rate,
          vatExempt: vatExempt === true,
          deliveryTermId: deliveryTermId,
          incoterm: incoterm.trim(),
          shipmentSchedule: shipmentSchedule.trim(),
          portOfLoading: portOfLoading.trim(),
          destination: destination.trim(),
          additionalCostLabel: additionalCostLabel.trim(),
          additionalCost: Number(additionalCost) || 0,
          emklCost: Number(emklCost) > 0 ? Number(emklCost) : undefined,
          freightCost: Number(freightCost) > 0 ? Number(freightCost) : undefined,
          transportCost: Number(transportCost) > 0 ? Number(transportCost) : undefined,
          saleType,
          grossWeightKg: Number(grossWeightKg) || 0,
          notes: notes.trim(),
          lines: validLines.map((l) => {
            const p = l.productId ? productMap.get(l.productId) : undefined;
            return {
              productId: l.productId || undefined,
              itemCode: l.itemCode || p?.sku || "",
              description: l.description || p?.name || "",
              countryOfOrigin: l.countryOfOrigin || p?.countryOfOrigin || "",
              hsCode: l.hsCode || p?.hsCode || "",
              netWeightKg: Number(l.netWeightKg) || 0,
              unit: l.unit || p?.unit || "",
              quantity: Number(l.quantity) || 0,
              unitPrice: Number(l.unitPrice) || 0,
            };
          }),
        });
        setCreateOpen(false);
        setView(res.data);
        load();
      } catch (err) {
        await alert({
          title: "Failed to Update Document",
          message: err instanceof Error ? err.message : "Server error",
          variant: "destructive",
        });
      } finally {
        setSaving(false);
      }
      return;
    }

    if (source !== "po" && !sourceId) return;
    if (source === "po") {
      const lines = poLines.filter((l) => l.productId || l.description.trim());
      if (
        (!poCustomer && !customerNameInput.trim()) ||
        lines.length === 0 ||
        !lines.some((l) => l.quantity > 0) ||
        lines.some((l) => l.quantity < 0 || l.unitPrice < 0)
      ) {
        await alert({
          title: "Incomplete data",
          message:
            "Select a customer and add at least one item with quantity > 0 and a valid price.",
          variant: "warning",
        });
        return;
      }
    }

    setSaving(true);
    try {
      await tradeInvoicesApi.create({
        kind: tab,
        currency: tradeCurrency || undefined,
        issueDate: issueDate || undefined,
        dpPercent: Number(dpPercent) || 0,
        customerPoId:
          (linkedCustomerPoId ||
            (source === "po" && sourceId ? sourceId : undefined)) ||
          undefined,
        customerPoNumber: poNumber.trim() || undefined,
        quotationNumber:
          source === "quotation" && linkedQuotationNumber
            ? linkedQuotationNumber
            : undefined,
        customerId: poCustomerId || undefined,
        contactPerson: contactPerson.trim() || undefined,
        contactPhone: contactPhone.trim() || undefined,
        bankAccountId: bankAccountId || undefined,
        billingAddress: billingAddress.trim() || undefined,
        shippingAddress: shippingAddress.trim() || undefined,
        ...(source === "po"
          ? {
              customerName: poCustomer?.name || customerNameInput.trim(),
              customerPoAttachment: poFileKey || undefined,
              lines: poLines
                .filter((l) => l.productId || l.description.trim())
                .map((l) => {
                  const p = l.productId ? productMap.get(l.productId) : undefined;
                  return {
                    productId: l.productId || undefined,
                    itemCode: l.itemCode || p?.sku || "",
                    description: l.description || p?.name || "",
                    countryOfOrigin: l.countryOfOrigin || p?.countryOfOrigin || "",
                    hsCode: l.hsCode || p?.hsCode || "",
                    netWeightKg: Number(l.netWeightKg) || 0,
                    unit: l.unit || p?.unit || "",
                    quantity: Number(l.quantity) || 0,
                    unitPrice: Number(l.unitPrice) || 0,
                  };
                }),
            }
          : {}),
        salesOrderId: source === "order" && sourceId ? sourceId : undefined,
        quotationId: source === "quotation" && sourceId ? sourceId : undefined,
        parentId: source === "pi" && sourceId ? sourceId : undefined,
        paymentTermId: paymentTermId || undefined,
        paymentTerm: paymentTerm || undefined,
        taxRateId: taxRateId || undefined,
        vatRate: vatExempt === true ? 0 : selectedTr?.rate,
        deliveryTermId: deliveryTermId || undefined,
        incoterm: incoterm.trim() || undefined,
        shipmentSchedule: shipmentSchedule.trim() || undefined,
        portOfLoading: portOfLoading.trim() || undefined,
        destination: destination.trim() || undefined,
        additionalCostLabel: additionalCostLabel.trim() || undefined,
        additionalCost: Number(additionalCost) || 0,
        emklCost: Number(emklCost) > 0 ? Number(emklCost) : undefined,
        freightCost: Number(freightCost) > 0 ? Number(freightCost) : undefined,
        transportCost: Number(transportCost) > 0 ? Number(transportCost) : undefined,
        saleType,
        grossWeightKg: Number(grossWeightKg) || 0,
        notes: notes.trim() || undefined,
        vatExempt: vatExempt ?? undefined,
      });
      setCreateOpen(false);
      load();
    } catch (err) {
      console.error("Gagal membuat trade invoice:", err);
      await alert({
        title: "Failed to Create Document",
        message: err instanceof Error ? err.message : "Server error",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const makeOrder = async (pi: TradeInvoice, dpPaid: boolean) => {
    const ok = await confirm({
      title: dpPaid ? "Create SO (DP received)" : "Create SO (DP to follow)",
      message: dpPaid
        ? `Create a Sales Order from ${pi.number} with the DP already received?`
        : `Create a Sales Order from ${pi.number} now, DP not yet received. PR/PO and production can start; tick DP on the SO once the transfer arrives.`,
      confirmText: "Create SO",
      cancelText: "Cancel",
    });
    if (!ok) return;
    try {
      const res = await tradeInvoicesApi.createOrder(pi.id, { dpPaid });
      await alert({
        title: "SO created",
        message: `Sales Order ${res.data.orderNumber} created from ${pi.number}.`,
      });
      setView(null);
      load();
    } catch (err) {
      await alert({
        title: "Failed to create SO",
        message: err instanceof Error ? err.message : "Server error",
        variant: "destructive",
      });
    }
  };

  const act = async (inv: TradeInvoice, action: "issue" | "cancel") => {
    const ok = await confirm({
      title: action === "issue" ? `Issue ${inv.kind}` : `Cancel ${inv.kind}`,
      message:
        action === "issue"
          ? `Issue ${inv.number}? An issued document can no longer be edited.`
          : `Cancel ${inv.number}?`,
      confirmText: action === "issue" ? "Issue" : "Cancel Document",
      cancelText: "Back",
      variant: action === "cancel" ? "destructive" : "default",
    });
    if (!ok) return;
    try {
      const res =
        action === "issue"
          ? await tradeInvoicesApi.issue(inv.id)
          : await tradeInvoicesApi.cancel(inv.id);
      setView(res.data);
      load();
    } catch (err) {
      await alert({
        title: "Failed",
        message: err instanceof Error ? err.message : "Server error",
        variant: "destructive",
      });
    }
  };

  const remove = async (inv: TradeInvoice) => {
    const ok = await confirm({
      title: `Delete ${inv.kind} Draft`,
      message: `Are you sure you want to delete draft ${inv.number}? Deleted data cannot be recovered.`,
      confirmText: "Delete",
      cancelText: "Cancel",
      variant: "destructive",
    });
    if (!ok) return;
    try {
      await tradeInvoicesApi.delete(inv.id);
      setView(null);
      load();
    } catch (err) {
      await alert({
        title: "Delete Failed",
        message: err instanceof Error ? err.message : "Server error",
        variant: "destructive",
      });
    }
  };

  if (!canUseTradeDocs) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="PI / Sales Contract / Commercial Invoice"
          description="This menu is for superadmin, admin, the sales team and accountants."
        />
        <div
          role="alert"
          className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"
        >
          You do not have access to the PI/CI menu. Contact a superadmin or admin.
        </div>
      </div>
    );
  }

  const columns: Column<TradeInvoice>[] = [
    {
      key: "number",
      header: "Number",
      sortable: true,
      render: (i) => (
        <span className="font-mono text-xs font-bold text-brand-primary">
          {i.number}
        </span>
      ),
    },
    {
      key: "customerName",
      header: "Customer",
      sortable: true,
      render: (i) => <span className="text-xs font-medium">{i.customerName}</span>,
    },
    {
      key: "issueDate",
      header: "Date",
      render: (i) => <span className="text-xs">{i.issueDate}</span>,
    },
    {
      key: "vat",
      header: "VAT",
      render: (i) => (
        <span className="text-xs text-muted-foreground">
          {i.vatExempt ? "Off (export)" : `${i.vatRate}%`}
        </span>
      ),
    },
    {
      key: "total",
      header: "Total",
      align: "right",
      render: (i) => (
        <span className="text-xs font-semibold">{fmt(i.total, i.currency)}</span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (i) => (
        <StatusBadge
          status={
            i.status === "issued"
              ? "approved"
              : i.status === "cancelled"
              ? "cancelled"
              : "draft"
          }
          label={
            i.status === "issued"
              ? "Issued"
              : i.status === "cancelled"
              ? "Cancelled"
              : "Draft"
          }
        />
      ),
    },
    createdByColumn<TradeInvoice>(),
    {
      key: "id",
      header: "Actions",
      render: (i) => (
        <div className="flex items-center gap-1.5">
          <Button
            size="sm"
            variant="outline"
            className="h-7 px-2 text-[11px] gap-1"
            onClick={() => setView(i)}
          >
            <Eye className="h-3 w-3" /> View
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="h-7 px-2 text-[11px] gap-1"
            onClick={() => setPrintTarget(i)}
            title="Print / Preview PDF"
          >
            <Printer className="h-3 w-3" /> PDF
          </Button>
          {i.status === "draft" && canDeleteTradeDocs && (
            <Button
              size="sm"
              variant="ghost"
              className="h-7 px-2 text-[11px] gap-1 text-rose-700"
              onClick={() => remove(i)}
              title="Delete draft"
            >
              <Trash2 className="h-3 w-3" /> Delete
            </Button>
          )}
          {i.kind === "CI" && i.status !== "cancelled" && canCreatePackingList && (
            <Button
              size="sm"
              variant="outline"
              className="h-7 px-2 text-[11px] gap-1"
              onClick={() => {
                window.location.href = `/sales/packing-lists?fromCiId=${encodeURIComponent(i.id)}`;
              }}
              title="Create a Packing List from this CI"
            >
              <FilePlus2 className="h-3 w-3" /> Create PL
            </Button>
          )}
        </div>
      ),
    },
  ];

  const sourceOptions =
    source === "order"
      ? orders.map((o) => ({
          id: o.id,
          label: `${o.orderNumber} — ${o.customerName}`,
        }))
      : source === "quotation"
      ? quotes.map((q) => ({
          id: q.id,
          label: `${q.quotationNumber} — ${q.customerName}`,
        }))
      : allPi
          .filter((p) => p.status === "issued")
          .map((p) => ({ id: p.id, label: `${p.number} — ${p.customerName}` }));

  const displayedItems = React.useMemo(() => {
    return items.filter((inv) => {
      if (saleTypeFilter && (inv.saleType || (inv.currency && inv.currency !== "IDR" ? "export" : "local")) !== saleTypeFilter) {
        return false;
      }
      if (allProducts.length === 0 || !inv.lines || inv.lines.length === 0) return true;
      return inv.lines.every((l) => {
        if (!l.productId) return true;
        const p = productMap.get(l.productId);
        return p ? isProductActive(p) : false;
      });
    });
  }, [items, allProducts, productMap, saleTypeFilter]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="PI / Sales Contract / Commercial Invoice"
        description="Record the buyer's PO to issue a Proforma Invoice (PI) or Sales Contract (SC) and bill the DP (0-100%), or issue a Commercial Invoice (CI) when goods are ready to ship."
      >
        <Button
          onClick={() => openCreate(tab)}
          variant="gradient"
          size="sm"
          className="h-9 gap-1.5 text-xs font-semibold"
        >
          <Plus className="h-3.5 w-3.5" /> Create New
        </Button>
      </PageHeader>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-2">
          {(["PI", "SC", "CI"] as TradeKind[]).map((k) => (
            <Button
              key={k}
              size="sm"
              variant={tab === k ? "gradient" : "outline"}
              onClick={() => setTab(k)}
            >
              {TRADE_KIND_LABEL[k]}
            </Button>
          ))}
        </div>
        <select
          aria-label="Filter by sale type"
          value={saleTypeFilter}
          onChange={(e) => setSaleTypeFilter(e.target.value as "" | "local" | "export")}
          className="h-9 rounded-lg border border-border bg-white px-2.5 text-xs text-foreground shadow-xs"
        >
          <option value="">All (Local &amp; Export)</option>
          <option value="local">Local</option>
          <option value="export">Export</option>
        </select>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
        >
          {error}
        </div>
      )}
      <DataTable
        columns={columns}
        data={displayedItems}
        isLoading={loading}
        searchKey="customerName"
        searchPlaceholder="Search customer..."
      />

      <GlobalModal
        open={createOpen}
        onOpenChange={setCreateOpen}
        size="4xl"
        title={
          <>
            {editingId ? "Edit Draft" : "Create"}{" "}
            {TRADE_KIND_LABEL[tab]}
          </>
        }
      >
        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          {!editingId && (
            <div className="space-y-1">
              <label className="font-semibold">Source</label>
              <select
                className={selectClass}
                value={source}
                onChange={(e) => {
                  setSource(e.target.value as Source);
                  setSourceId("");
                }}
              >
                {isContractKind(tab) && (
                  <option value="po">Customer PO (main flow)</option>
                )}
                <option value="order">Sales Order</option>
                <option value="quotation">Quotation</option>
                {tab === "CI" && (
                  <option value="pi">Issued PI / Sales Contract</option>
                )}
              </select>
            </div>
          )}

          {!editingId && source !== "po" ? (
            <div className="space-y-2 rounded-lg border border-border p-3 bg-slate-50/40">
              <div className="space-y-1">
                <label className="font-semibold">Source document *</label>
                <SearchSelect
                  className={selectClass}
                  value={sourceId}
                  onChange={(e) => setSourceId(e.target.value)}
                  required
                >
                  <option value="">— Select —</option>
                  {sourceOptions.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.label}
                    </option>
                  ))}
                </SearchSelect>
              </div>
            </div>
          ) : (
            <div className="space-y-3 rounded-lg border border-border p-3">
              {!editingId && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <span className="font-semibold">
                      Price or quantity on the buyer's PO not right? (Agree = False)
                    </span>
                    <p className="text-[11px] text-amber-700">
                      Do not issue the PI yet. Create a counter-offer Quotation
                      (counter-offer) ke pembeli untuk negosiasi ulang.
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 text-xs border-amber-300 text-amber-900 hover:bg-amber-100 whitespace-nowrap font-medium"
                    onClick={() => {
                      const params = new URLSearchParams();
                      if (poCustomer?.name) params.set("customer", poCustomer.name);
                      if (poNumber) params.set("refPo", poNumber);
                      window.location.href = `/sales/quotations?new=true&${params.toString()}`;
                    }}
                  >
                    Create Counter Quotation
                  </Button>
                </div>
              )}

              {!editingId && isContractKind(tab) && source === "po" && (
                <div className="space-y-1 rounded-lg border border-sky-200 bg-sky-50 p-2.5">
                  <label className="font-semibold">
                    Copy from a previous PI (optional)
                  </label>
                  <SearchSelect
                    className={selectClass}
                    value={copyPiId}
                    onChange={(e) => void copyFromPi(e.target.value)}
                  >
                    <option value="">— No, fill in manually —</option>
                    {allPi.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.number} — {p.customerName} ({fmt(p.total, p.currency)})
                      </option>
                    ))}
                  </SearchSelect>
                  <p className="text-[11px] text-sky-800">
                    Customer, items, prices and terms are copied from the selected PI. Fill in the customer PO number and document yourself; every field stays editable.
                  </p>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-semibold">Customer *</label>
                  <SearchableCustomerSelect
                    customers={customers}
                    value={poCustomerId}
                    placeholder="— Select / search customer —"
                    onChange={(c) => onPickCustomer(c?.id || "")}
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-semibold">Customer Name on Document</label>
                  <Input
                    value={customerNameInput}
                    onChange={(e) => setCustomerNameInput(e.target.value)}
                    placeholder="Filled from customer"
                  />
                </div>
              </div>

              {!editingId && poCustomer && (() => {
                const matchingPOs = customerPOs.filter(
                  (po) =>
                    !["cancelled", "rejected"].includes((po.status || "").toLowerCase()) &&
                    (po.customerId === poCustomer.id ||
                      po.customerName.trim().toLowerCase() === poCustomer.name.trim().toLowerCase())
                );
                if (matchingPOs.length === 0) return null;
                return (
                  <div className="space-y-1 rounded-lg border border-sky-200 bg-sky-50/60 p-2.5">
                    <label className="font-semibold text-sky-900">
                      Ambil dari PO Masuk Pelanggan (Opsional)
                    </label>
                    <SearchSelect
                      className={selectClass}
                      value={linkedCustomerPoId || ""}
                      onChange={(e) => applyCustomerPO(e.target.value)}
                    >
                      <option value="">— Pilih PO Masuk untuk mengisi No. PO &amp; Produk otomatis —</option>
                      {matchingPOs.map((po) => (
                        <option key={po.id} value={po.id}>
                          {po.poNumber} ({po.lines?.length || 0} item • {po.currency || "IDR"})
                        </option>
                      ))}
                    </SearchSelect>
                  </div>
                );
              })()}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-semibold">Customer PO Number (optional)</label>
                  <Input
                    value={poNumber}
                    onChange={(e) => setPoNumber(e.target.value)}
                    placeholder="PO 018-0725"
                  />
                </div>
                {!editingId && (
                  <div className="space-y-1">
                    <label className="font-semibold">Customer PO Document (optional)</label>
                    <Input
                      type="file"
                      accept=".pdf,.png,.jpg,.jpeg"
                      disabled={uploading}
                      onChange={(e) => onUpload(e.target.files?.[0])}
                    />
                    {poFileName && (
                      <span className="text-[10px] text-emerald-700">
                        Terunggah: {poFileName}
                      </span>
                    )}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <label className="font-semibold">Items &amp; prices *</label>
                {poLines.map((l, i) => {
                  const showLabelOverrides = !l.productId || Boolean(expandedLineLabels[i]);
                  const hasCustomUnit =
                    !!l.unit && !unitOptions.some((u) => u.toLowerCase() === l.unit.toLowerCase());
                  return (
                    <div
                      key={i}
                      className="p-2 rounded border border-slate-200 bg-slate-50/50 space-y-2"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_5rem_6.5rem_7rem_auto] gap-2 items-center">
                        <SearchSelect
                          className={selectClass}
                          value={l.productId}
                          onChange={(e) => onPickProduct(i, e.target.value)}
                        >
                          <option value="">— Product —</option>
                          {products.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.sku} — {p.name}
                            </option>
                          ))}
                        </SearchSelect>
                        <Input
                          type="number"
                          min={0}
                          step="0.001"
                          aria-label="Quantity"
                          placeholder="Qty"
                          value={l.quantity}
                          onChange={(e) => {
                            const nextQty = Number(e.target.value);
                            const prevAuto = defaultNetWeightKg(l.quantity, l.unit, productMap.get(l.productId));
                            const patch: Partial<DraftLine> = { quantity: nextQty };
                            if (!l.netWeightKg || l.netWeightKg === prevAuto) {
                              patch.netWeightKg = defaultNetWeightKg(nextQty, l.unit, productMap.get(l.productId));
                            }
                            updatePoLine(i, patch);
                          }}
                        />
                        <SearchSelect
                          aria-label="Unit / UOM"
                          className="flex h-10 w-full rounded-lg border border-border bg-white px-2 py-2 text-xs shadow-xs"
                          value={l.unit}
                          onChange={(e) => {
                            const nextUnit = e.target.value;
                            const prevAuto = defaultNetWeightKg(l.quantity, l.unit, productMap.get(l.productId));
                            const patch: Partial<DraftLine> = { unit: nextUnit };
                            if (!l.netWeightKg || l.netWeightKg === prevAuto) {
                              patch.netWeightKg = defaultNetWeightKg(l.quantity, nextUnit, productMap.get(l.productId));
                            }
                            updatePoLine(i, patch);
                          }}
                        >
                          <option value="">— UOM —</option>
                          {hasCustomUnit && <option value={l.unit}>{l.unit}</option>}
                          {unitOptions.map((u) => (
                            <option key={u} value={u}>
                              {u}
                            </option>
                          ))}
                        </SearchSelect>
                        <Input
                          type="number"
                          min={0}
                          step="any"
                          aria-label="Unit price"
                          placeholder="Price"
                          value={l.unitPrice}
                          onChange={(e) =>
                            updatePoLine(i, { unitPrice: Number(e.target.value) })
                          }
                        />
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={poLines.length === 1}
                          onClick={() =>
                            setPoLines((ls) => ls.filter((_, idx) => idx !== i))
                          }
                        >
                          ×
                        </Button>
                      </div>

                      {l.productId && (
                        <div className="flex justify-end">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedLineLabels((prev) => ({ ...prev, [i]: !prev[i] }))
                            }
                            className="text-[10px] font-medium text-brand-primary hover:underline"
                          >
                            {showLabelOverrides
                              ? "Sembunyikan override kode / deskripsi cetak"
                              : "Ubah kode / deskripsi cetak"}
                          </button>
                        </div>
                      )}

                      {showLabelOverrides && (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <Input
                            placeholder="Item Code / SKU"
                            value={l.itemCode}
                            onChange={(e) => updatePoLine(i, { itemCode: e.target.value })}
                            className="h-8 text-xs bg-white"
                          />
                          <Input
                            placeholder="Printed description"
                            value={l.description}
                            onChange={(e) =>
                              updatePoLine(i, { description: e.target.value })
                            }
                            className="h-8 text-xs bg-white sm:col-span-2"
                          />
                        </div>
                      )}

                      {tab === "CI" && (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <Input
                            type="number"
                            min={0}
                            step="0.1"
                            placeholder="Net Weight (Kg)"
                            value={l.netWeightKg || ""}
                            onChange={(e) =>
                              updatePoLine(i, { netWeightKg: Number(e.target.value) })
                            }
                            className="h-8 text-xs bg-white"
                          />
                          <Input
                            placeholder="Country of Origin (e.g. Indonesia)"
                            value={l.countryOfOrigin}
                            onChange={(e) =>
                              updatePoLine(i, { countryOfOrigin: e.target.value })
                            }
                            className="h-8 text-xs bg-white"
                          />
                          <Input
                            placeholder="HS Code (e.g. 1702.90.00)"
                            value={l.hsCode}
                            onChange={(e) => updatePoLine(i, { hsCode: e.target.value })}
                            className="h-8 text-xs bg-white"
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setPoLines((ls) => [...ls, emptyLine()])}
                >
                  <Plus className="h-3 w-3 mr-1" /> Add item
                </Button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
            <div className="space-y-1">
              <label className="font-semibold">Invoice Address</label>
              <textarea
                value={billingAddress}
                onChange={(e) => setBillingAddress(e.target.value)}
                rows={3}
                className="flex w-full rounded-lg border border-border bg-white px-3 py-1.5 text-xs"
              />
            </div>
            <div className="space-y-1">
              <label className="font-semibold">Shipping Address (Deliver To)</label>
              {poCustomer && (
                <SearchSelect
                  aria-label="Pick a shipping address from Customer Master"
                  className={selectClass}
                  value={shipToOptions.find((o) => o.text === shippingAddress)?.key ?? ""}
                  onChange={(e) => {
                    const picked = shipToOptions.find((o) => o.key === e.target.value);
                    if (picked) setShippingAddress(picked.text);
                  }}
                >
                  <option value="">— Pick from Customer Master —</option>
                  {shipToOptions.map((o) => (
                    <option key={o.key} value={o.key}>
                      {o.label}
                    </option>
                  ))}
                </SearchSelect>
              )}
              <textarea
                value={shippingAddress}
                onChange={(e) => setShippingAddress(e.target.value)}
                rows={4}
                className="flex w-full rounded-lg border border-border bg-white px-3 py-1.5 text-xs"
              />
            </div>
          </div>

          {/* Shared Metadata & Bank */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="font-semibold">Document Date</label>
              <Input
                type="date"
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <label className="font-semibold">Contact Person (UP)</label>
              <Input
                value={contactPerson}
                onChange={(e) => setContactPerson(e.target.value)}
                placeholder="Customer contact name"
              />
            </div>
            <div className="space-y-1">
              <label className="font-semibold">Contact Phone</label>
              <Input
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="+62..."
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="font-semibold">Currency</label>
              <select
                className={selectClass}
                value={tradeCurrency}
                onChange={(e) => setTradeCurrency(e.target.value)}
              >
                <CurrencyOptions value={tradeCurrency} />
              </select>
            </div>
            <div className="space-y-1">
              <label className="font-semibold">Payment Bank Account</label>
              <SearchSelect
                className={selectClass}
                value={bankAccountId}
                onChange={(e) => setBankAccountId(e.target.value)}
              >
                <option value="">Automatic (Company / Currency default)</option>
                {bankAccounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.bankName} — {acc.accountNumber} ({acc.currency})
                  </option>
                ))}
              </SearchSelect>
            </div>
            <div className="space-y-1">
              <label className="font-semibold">DP / Deposit (%)</label>
              <Input
                type="number"
                min={0}
                max={100}
                step="0.01"
                value={dpPercent}
                onChange={(e) => setDpPercent(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="font-semibold">Term of Payment (TOP)</label>
              <SearchSelect
                className={selectClass}
                value={paymentTermId}
                onChange={(e) => {
                  const pt = paymentTerms.find((p) => p.id === e.target.value);
                  setPaymentTermId(e.target.value);
                  setPaymentTerm(pt ? pt.name : "");
                }}
              >
                <option value="">-- Select TOP --</option>
                {paymentTerms.map((pt) => (
                  <option key={pt.id} value={pt.id}>
                    {pt.name} ({pt.days} hari)
                  </option>
                ))}
              </SearchSelect>
            </div>
            {vatExempt !== true && (
              <div className="space-y-1">
                <label className="font-semibold">Tax Rate (VAT)</label>
                <SearchSelect
                  className={selectClass}
                  value={taxRateId}
                  onChange={(e) => setTaxRateId(e.target.value)}
                >
                  <option value="">
                    {(() => {
                      const def = pickDefaultTaxRate(taxRates);
                      return def
                        ? `-- Default (${def.name} ${def.rate}%) --`
                        : "-- Select tax rate --";
                    })()}
                  </option>
                  {taxRates.map((tr) => (
                    <option key={tr.id} value={tr.id}>
                      {tr.name} ({tr.rate}%)
                    </option>
                  ))}
                </SearchSelect>
              </div>
            )}
            <div className="space-y-1">
              <label className="font-semibold">Delivery Term (Incoterm)</label>
              <DeliveryTermSelect
                deliveryTermId={deliveryTermId}
                value={incoterm}
                deliveryTerms={deliveryTerms}
                onChange={(id, name) => {
                  setDeliveryTermId(id);
                  setIncoterm(name);
                }}
                onCreated={(created) =>
                  setDeliveryTerms((prev) =>
                    [...prev.filter((x) => x.id !== created.id), created].sort((a, b) =>
                      a.name.localeCompare(b.name)
                    )
                  )
                }
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="font-semibold">Shipment Schedule</label>
              <Input
                value={shipmentSchedule}
                onChange={(e) => setShipmentSchedule(e.target.value)}
                placeholder="e.g. in Nov 2026"
              />
            </div>
            {tab === "CI" && (
              <>
                <div className="space-y-1">
                  <label className="font-semibold">Port of Loading</label>
                  <PortOfLoadingSelect
                    className={selectClass}
                    value={portOfLoading}
                    onChange={setPortOfLoading}
                    used={items.map((i) => i.portOfLoading)}
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-semibold">Destination</label>
                  <CountrySelect className={selectClass} value={destination} onChange={setDestination} />
                </div>
              </>
            )}
          </div>

          {tab === "CI" && (() => {
            const totalNetWeightKg =
              source === "po" || editingId
                ? poLines.reduce(
                    (s, l) => s + (Number(l.netWeightKg) || defaultNetWeightKg(l.quantity, l.unit, productMap.get(l.productId || ""))),
                    0
                  )
                : source === "pi"
                ? (allPi.find((p) => p.id === sourceId)?.lines || []).reduce(
                    (s, l) => s + (Number(l.netWeightKg) || defaultNetWeightKg(l.quantity, l.unit, productMap.get(l.productId || ""))),
                    0
                  )
                : source === "order"
                ? (orders.find((o) => o.id === sourceId)?.lines || []).reduce(
                    (s, l) =>
                      s +
                      defaultNetWeightKg(
                        l.quantity,
                        productMap.get(l.productId)?.unit || "",
                        productMap.get(l.productId)
                      ),
                    0
                  )
                : 0;
            return (
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div className="space-y-1">
                  <label className="font-semibold">Additional Cost Label</label>
                  <Input
                    value={additionalCostLabel}
                    onChange={(e) => setAdditionalCostLabel(e.target.value)}
                    placeholder="Trucking Cost"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-semibold">Additional Cost Amount</label>
                  <Input
                    type="number"
                    min={0}
                    step="any"
                    value={additionalCost}
                    onChange={(e) => setAdditionalCost(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-semibold">Total Net Weight (kg)</label>
                  <div className="flex h-10 items-center rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-bold text-emerald-800">
                    {totalNetWeightKg.toLocaleString("id-ID", { maximumFractionDigits: 2 })} kg
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="font-semibold">Gross Weight Total (kg)</label>
                  <Input
                    type="number"
                    min={0}
                    step="0.01"
                    value={grossWeightKg}
                    onChange={(e) => setGrossWeightKg(e.target.value)}
                  />
                </div>
              </div>
            );
          })()}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-lg border border-border/80 bg-slate-50/50 p-3">
            <div className="space-y-1">
              <label className="font-semibold">Biaya EMKL ({tradeCurrency})</label>
              <Input
                type="number"
                min={0}
                step="any"
                value={emklCost}
                onChange={(e) => setEmklCost(e.target.value)}
                placeholder="0"
              />
            </div>
            <div className="space-y-1">
              <label className="font-semibold">Biaya Freight ({tradeCurrency})</label>
              <Input
                type="number"
                min={0}
                step="any"
                value={freightCost}
                onChange={(e) => setFreightCost(e.target.value)}
                placeholder="0"
              />
            </div>
            <div className="space-y-1">
              <label className="font-semibold">Biaya Transport ({tradeCurrency})</label>
              <Input
                type="number"
                min={0}
                step="any"
                value={transportCost}
                onChange={(e) => setTransportCost(e.target.value)}
                placeholder="0"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
            <div className="space-y-1">
              <label className="font-semibold">Sale Type</label>
              <select
                className={selectClass}
                value={saleType}
                onChange={(e) => {
                  const next = e.target.value as "local" | "export";
                  setSaleType(next);
                  setVatExempt(next === "export" ? true : null);
                }}
              >
                <option value="local">Local (VAT on by default)</option>
                <option value="export">Export (VAT-free by default)</option>
              </select>
            </div>
            <label className="flex items-center gap-2 pt-4">
              <input
                type="checkbox"
                checked={vatExempt === true}
                onChange={(e) => setVatExempt(e.target.checked ? true : null)}
              />
              <span className="font-medium">VAT exempt (export)</span>
            </label>
          </div>
          <div className="space-y-1">
            <label className="font-semibold">Payment Note</label>
            <Input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Leave empty to use the company default note"
            />
          </div>
          <GlobalModalFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setCreateOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="gradient"
              size="sm"
              disabled={saving || uploading || (!editingId && source !== "po" && !sourceId)}
            >
              {saving ? "Saving..." : editingId ? "Save Changes" : "Save Draft"}
            </Button>
          </GlobalModalFooter>
        </form>
      </GlobalModal>

      <GlobalModal open={!!view} onOpenChange={(o) => !o && setView(null)} size="2xl">
        {view && (
          <>
            <GlobalModalHeader>
              <GlobalModalTitle>
                {view.number}
              </GlobalModalTitle>
            </GlobalModalHeader>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-muted-foreground block">Customer</span>
                <strong>{view.customerName}</strong>
              </div>
              <div>
                <span className="text-muted-foreground block">Date</span>
                {view.issueDate}
              </div>
              <div>
                <span className="text-muted-foreground block">Payment Term</span>
                {view.paymentTerm || "-"}
              </div>
              <div>
                <span className="text-muted-foreground block">Delivery Term (Incoterm)</span>
                {view.incoterm || "-"}
              </div>
              <div className="col-span-2">
                <span className="text-muted-foreground block">Shipping address</span>
                {view.shippingAddress || "-"}
              </div>
              {(view.customerPoNumber || view.customerPoAttachment) && (
                <div className="col-span-2">
                  <span className="text-muted-foreground block">Customer PO</span>
                  {view.customerPoNumber || "(uploaded document)"}
                </div>
              )}
              {view.quotationNumber && (
                <div className="col-span-2">
                  <span className="text-muted-foreground block">
                    Based on Quotation
                  </span>
                  {view.quotationNumber}
                </div>
              )}
              {!!view.dpPercent && (
                <div className="col-span-2">
                  <span className="text-muted-foreground block">DP / Deposit</span>
                  {view.dpPercent}% = {fmt(view.dpAmount ?? 0, view.currency)}
                </div>
              )}
            </div>
            <div className="erp-table-wrap">
              <table className="erp-table text-xs">
                <thead className="bg-slate-50 text-muted-foreground">
                  <tr>
                    <th className="p-2 text-left">Description</th>
                    <th className="p-2 text-right">Qty</th>
                    <th className="p-2 text-right">Price</th>
                    <th className="p-2 text-right">Subtotal</th>
                  </tr>
                </thead>
                <tbody>
                  {view.lines.map((l, i) => (
                    <tr key={l.id ?? i} className="border-t border-border">
                      <td className="p-2">
                        {l.description ||
                          (l.productId
                            ? productMap.get(l.productId)?.name
                            : undefined) ||
                          l.productId?.slice(0, 8)}
                      </td>
                      <td className="p-2 text-right whitespace-nowrap">
                        {l.quantity}
                        {l.unit && <span className="text-muted-foreground"> {l.unit}</span>}
                      </td>
                      <td className="p-2 text-right">
                        {fmt(l.unitPrice, view.currency)}
                      </td>
                      <td className="p-2 text-right">
                        {fmt(l.subtotal ?? l.quantity * l.unitPrice, view.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="text-xs">
                  <tr className="border-t border-border">
                    <td colSpan={3} className="p-2 text-right">
                      Subtotal
                    </td>
                    <td className="p-2 text-right">
                      {fmt(view.subtotal, view.currency)}
                    </td>
                  </tr>
                  <tr>
                    <td colSpan={3} className="p-2 text-right">
                      {view.vatExempt
                        ? "VAT (off — export)"
                        : `VAT ${view.vatRate}%`}
                    </td>
                    <td className="p-2 text-right">
                      {fmt(view.vatAmount, view.currency)}
                    </td>
                  </tr>
                  <tr className="font-bold">
                    <td colSpan={3} className="p-2 text-right">
                      Total
                    </td>
                    <td className="p-2 text-right">
                      {fmt(view.total, view.currency)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
            {view.notes && (
              <p className="text-xs text-muted-foreground">Notes: {view.notes}</p>
            )}
            <GlobalModalFooter className="gap-2 flex-wrap">
              <Button
                size="sm"
                variant="outline"
                className="gap-1"
                onClick={() => setPrintTarget(view)}
              >
                <Printer className="h-3 w-3" /> Print / PDF
              </Button>
              {view.status === "draft" && (
                <>
                  <Button
                    size="sm"
                    variant="outline"
                    className="gap-1"
                    onClick={() => openEditDraft(view)}
                  >
                    <Pencil className="h-3 w-3" /> Edit Draft
                  </Button>
                  <Button
                    size="sm"
                    variant="gradient"
                    className="gap-1"
                    onClick={() => act(view, "issue")}
                  >
                    <Send className="h-3 w-3" /> Issue
                  </Button>
                  {canDeleteTradeDocs && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="gap-1 border-rose-200 text-rose-700"
                      onClick={() => remove(view)}
                    >
                      <Trash2 className="h-3 w-3" /> Delete Draft
                    </Button>
                  )}
                </>
              )}
              {isContractKind(view.kind) &&
                view.status === "issued" &&
                !view.salesOrderId && (
                  <>
                    <Button
                      size="sm"
                      variant="gradient"
                      className="gap-1"
                      onClick={() => makeOrder(view, true)}
                    >
                      Create SO — DP received
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="gap-1"
                      onClick={() => makeOrder(view, false)}
                    >
                      Create SO — DP to follow
                    </Button>
                  </>
                )}
              {isContractKind(view.kind) && view.salesOrderId && (
                <span className="text-[11px] text-emerald-700 self-center">
                  SO already created from this {view.kind}
                </span>
              )}
              {isContractKind(view.kind) && view.status === "issued" && (
                <Button
                  size="sm"
                  variant="outline"
                  className="gap-1"
                  onClick={() => openCreate("CI", view)}
                >
                  <FilePlus2 className="h-3 w-3" /> Create CI from this {view.kind}
                </Button>
              )}
              {view.kind === "CI" && view.status !== "cancelled" && (
                <Button
                  size="sm"
                  variant="gradient"
                  className="gap-1"
                  onClick={() => {
                    window.location.href = `/sales/invoices?fromCiId=${encodeURIComponent(view.id)}`;
                  }}
                >
                  <FilePlus2 className="h-3 w-3" /> Buat Nota / Invoice (AR &amp; Pajak)
                </Button>
              )}
              {view.kind === "CI" && view.status !== "cancelled" && canCreatePackingList && (
                <Button
                  size="sm"
                  variant="outline"
                  className="gap-1"
                  onClick={() => {
                    window.location.href = `/sales/packing-lists?fromCiId=${encodeURIComponent(view.id)}`;
                  }}
                >
                  <FilePlus2 className="h-3 w-3" /> Create Packing List
                </Button>
              )}
              {view.status !== "cancelled" && (
                <Button
                  size="sm"
                  variant="outline"
                  className="gap-1 border-rose-200 text-rose-700"
                  onClick={() => act(view, "cancel")}
                >
                  <Ban className="h-3 w-3" /> Cancel
                </Button>
              )}
            </GlobalModalFooter>
          </>
        )}
      </GlobalModal>

      <TradeInvoicePrintDialog
        open={!!printTarget}
        onOpenChange={(o) => !o && setPrintTarget(null)}
        invoice={printTarget}
      />
    </div>
  );
}
