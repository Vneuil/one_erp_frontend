"use client";

import { createdByColumn, withApprovalBy } from "@/components/shared/people";
import { SearchSelect } from "@/components/ui/search-select";
import { CurrencyOptions } from "@/components/shared/currency-options";
import { useNavigationAccess } from "@/providers/navigation-access";
import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  Download,
  Upload,
  Paperclip,
  Loader2,
  ExternalLink,
  FileSpreadsheet,
  RefreshCw,
  ShoppingBag,
  Store,
  FileText,
  PenTool,
  CheckCircle2,
  Truck,
  Building2,
  ChevronRight,
  TrendingUp,
  Check,
  X,
  Eye,
  Edit,
  Send,
  CreditCard,
  FileCheck,
  AlertTriangle,
  Scale,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { SearchableCustomerSelect } from "@/components/sales/searchable-customer-select";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable, Column } from "@/components/data-table/data-table";
import { StatusBadge } from "@/components/shared/status-badge";
import { MoneyDisplay } from "@/components/shared/money-display";
import {
  ChannelBadge,
  OrderSourceType,
  MarketplacePlatform,
} from "@/components/shared/channel-badge";
import {
  GlobalModal,
  GlobalModalHeader,
  GlobalModalTitle,
  GlobalModalDescription,
  GlobalModalFooter,
} from "@/components/shared/global-modal";
import { Input } from "@/components/ui/input";
import { downloadCsv } from "@/lib/utils/csv";

interface SalesOrderItem {
  productId: string;
  sku: string;
  name: string;
  qty: number;
  unit?: string;
  unitPrice: number;
  subtotal: number;
}

export function extractUnitWeightKg(specOrName?: string): number | null {
  if (!specOrName) return null;
  const str = specOrName.toLowerCase().replace(/,/g, ".");
  // Pattern 1: e.g. "1x12.5 kg" or "2 x 5 kg" or "1*25kg"
  const multMatch = str.match(/(\d+(?:\.\d+)?)\s*(?:x|\*)\s*(\d+(?:\.\d+)?)\s*(kg|kilo|gr|gram|g|ton)/i);
  if (multMatch) {
    const mult = parseFloat(multMatch[1]);
    const val = parseFloat(multMatch[2]);
    const unit = multMatch[3].toLowerCase();
    let w = mult * val;
    if (unit === "gr" || unit === "gram" || unit === "g") w /= 1000;
    else if (unit === "ton") w *= 1000;
    return w > 0 ? w : null;
  }
  // Pattern 2: e.g. "12.5 kg" or "25kg" or "500 gr"
  const singleMatch = str.match(/(\d+(?:\.\d+)?)\s*(kg|kilo|gr|gram|g|ton)\b/i);
  if (singleMatch) {
    const val = parseFloat(singleMatch[1]);
    const unit = singleMatch[2].toLowerCase();
    let w = val;
    if (unit === "gr" || unit === "gram" || unit === "g") w /= 1000;
    else if (unit === "ton") w *= 1000;
    return w > 0 ? w : null;
  }
  return null;
}

export function getProductWeightKg(product?: { name?: string; packagingSpec?: string } | null): number | null {
  if (!product) return null;
  return extractUnitWeightKg(product.packagingSpec) || extractUnitWeightKg(product.name);
}

interface SalesOrder {
  id: string;
  orderNumber: string;
  source: OrderSourceType;
  platform?: MarketplacePlatform;
  storeName?: string;
  externalOrderId?: string;
  quotationRef?: string;
  posBranch?: string;
  posCashier?: string;
  customerName: string;
  orderDate: string;
  deliveryDate: string;
  shippingCourier?: string;
  trackingNumber?: string;
  customerPoNumber?: string;
  customerPoAttachment?: string;
  dpPaid?: boolean;
  dpPercent?: number;
  dpAmount?: number;
  invoiceDocType?: string;
  invoiceDocAttachment?: string;
  invoiceDocNumber?: string;
  shippingAddress?: string;
  packagingAvailability?: PackagingAvailability;
  coaStatus?: CoaStatus;
  productionStatus?: ProductionStatus;
  vatExempt?: boolean;
  vatRate?: number;
  saleType?: "local" | "export";
  emklCost?: number;
  freightCost?: number;
  transportCost?: number;
  revision?: number;
  rejectionReason?: string;
  rejectedBy?: string;
  totalAmount: number;
  currency?: string;
  baseAmount?: number;
  paymentTerms: string;
  status: string;
  createdByEmail?: string;
  items: SalesOrderItem[];
  // editable mirrors the backend's own restriction in UpdateOrder: only
  // orders with neither a marketplace origin nor a POS channel may be
  // edited - marketplace orders must stay in sync with their source, and
  // POS sales are completed, already-paid transactions.
  editable: boolean;
}

import { salesApi, customerPosApi, tradeInvoicesApi, SalesOrderItem as ApiSO, SalesOrderLineInput, SalesOrderRevision, PackagingAvailability, CoaStatus, ProductionStatus, CustomerPOItem, TradeInvoice } from "@/lib/api/sales";
import { currencyApi, CurrencyItem } from "@/lib/api/currency";
import { formatCurrency } from "@/lib/utils";
import { useRole } from "@/lib/hooks/use-role";
import { useIsOwnDocument } from "@/lib/hooks/use-own-document";
import { marketplaceApi } from "@/lib/api/marketplace";
import { productsApi, ProductItem, isProductActive } from "@/lib/api/products";
import { inventoryApi, WarehouseItem, StockLevelItem, isWarehouseActive } from "@/lib/api/inventory";
import { customersApi, CustomerItem, formatShipTo, formatOfficeAddress } from "@/lib/api/customers";
import { Textarea } from "@/components/ui/textarea";
import { pricingApi, pickDefaultTaxRate, PaymentTermItem, TaxRateItem } from "@/lib/api/pricing";
import { useConfirm, useAlert, usePrompt } from "@/components/shared/confirm-modal";
import { useAppStore } from "@/stores/app-store";
import { approvalApi, ApprovalRequest } from "@/lib/api/approval";
import { ApprovalTimeline, canUserApprove } from "@/components/shared/approval-timeline";
import { usePermission } from "@/lib/hooks/use-permission";

export default function SalesOrdersPage() {
  const router = useRouter();
  const { canApprove, canViewPrices, roleName, roleNames, roleIds } = useNavigationAccess();
  const {
    canCreate: canCreateSales,
    canApprove: canApproveSales,
    canViewPrices: canSeePrices,
    canEditPrices,
  } = usePermission("sales");
  const { canEdit: isOwner } = usePermission("final-doc-override");
  const mayApprove = canApproveSales || canApprove("sales");
  const isOwn = useIsOwnDocument();
  const currentUser = useAppStore((s) => s.currentUser);
  const confirm = useConfirm();
  const alert = useAlert();
  const prompt = usePrompt();
  const [orders, setOrders] = React.useState<SalesOrder[]>([]);
  const [activeApprovals, setActiveApprovals] = React.useState<Record<string, ApprovalRequest>>({});
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [selectedChannel, setSelectedChannel] = React.useState<string>("all");
  const [selectedStatusFilter, setSelectedStatusFilter] = React.useState<string>("all");
  const [saleTypeFilter, setSaleTypeFilter] = React.useState<"" | "local" | "export">("");
  const [saleType, setSaleType] = React.useState<"local" | "export">("local");
  const [emklCost, setEmklCost] = React.useState("");
  const [freightCost, setFreightCost] = React.useState("");
  const [transportCost, setTransportCost] = React.useState("");
  const [selectedOrder, setSelectedOrder] = React.useState<SalesOrder | null>(null);
  const [isSyncing, setIsSyncing] = React.useState(false);
  const [syncSuccessMessage, setSyncSuccessMessage] = React.useState<string | null>(null);
  const [isCreateOpen, setIsCreateOpen] = React.useState(false);
  const [sourceCustomerPOs, setSourceCustomerPOs] = React.useState<CustomerPOItem[]>([]);
  const [sourceTradeDocs, setSourceTradeDocs] = React.useState<TradeInvoice[]>([]);
  const [selectedSourceKey, setSelectedSourceKey] = React.useState("");
  const [newCustomerId, setNewCustomerId] = React.useState("");
  const [customerPoNumber, setCustomerPoNumber] = React.useState("");
  const [customerPoAttachment, setCustomerPoAttachment] = React.useState("");
  const [isUploadingPoDoc, setIsUploadingPoDoc] = React.useState(false);
  const [uploadedPoFileName, setUploadedPoFileName] = React.useState<string | null>(null);
  const [uploadedPoFileSize, setUploadedPoFileSize] = React.useState<number | null>(null);
  const poFileInputRef = React.useRef<HTMLInputElement>(null);
  const [isDownloadingPoDoc, setIsDownloadingPoDoc] = React.useState(false);
  const [dpPaid, setDpPaid] = React.useState(false);
  const [dpPercent, setDpPercent] = React.useState<number>(30);
  const [, setDpAmount] = React.useState("0");
  const [invoiceDocType, setInvoiceDocType] = React.useState<string>("PO_MASUK");
  const [invoiceDocNumber, setInvoiceDocNumber] = React.useState("");
  const [invoiceDocAttachment, setInvoiceDocAttachment] = React.useState("");
  const invoiceDocFileInputRef = React.useRef<HTMLInputElement>(null);

  // Post-approval Upload states (when SO was approved without DP)
  const [isPostApprovalUploadOpen, setIsPostApprovalUploadOpen] = React.useState(false);
  const [postApprovalOrder, setPostApprovalOrder] = React.useState<SalesOrder | null>(null);
  const [postDocType, setPostDocType] = React.useState<string>("PO_MASUK");
  const [postDocNumber, setPostDocNumber] = React.useState("");
  const [postDocAttachment, setPostDocAttachment] = React.useState("");
  const [postDocFileName, setPostDocFileName] = React.useState<string | null>(null);
  const [postDocFileSize, setPostDocFileSize] = React.useState<number | null>(null);
  const [isUploadingPostDoc, setIsUploadingPostDoc] = React.useState(false);
  const [isSubmittingPostDoc, setIsSubmittingPostDoc] = React.useState(false);
  const postDocFileInputRef = React.useRef<HTMLInputElement>(null);
  const [shippingAddress, setShippingAddress] = React.useState("");
  const [shippingCourier, setShippingCourier] = React.useState("");
  const [customers, setCustomers] = React.useState<CustomerItem[]>([]);
  const [customersLoading, setCustomersLoading] = React.useState(false);
  const [customersError, setCustomersError] = React.useState(false);
  const [customerReload, setCustomerReload] = React.useState(0);
  const [newDeliveryDate, setNewDeliveryDate] = React.useState("");
  const [allProducts, setAllProducts] = React.useState<ProductItem[]>([]);
  const productMap = React.useMemo(() => new Map(allProducts.map((p) => [p.id, p])), [allProducts]);
  const products = React.useMemo(() => allProducts.filter(isProductActive), [allProducts]);
  const [warehouses, setWarehouses] = React.useState<WarehouseItem[]>([]);
  const [newWarehouseId, setNewWarehouseId] = React.useState("");
  const [currencies, setCurrencies] = React.useState<CurrencyItem[]>([]);
  const [orderCurrency, setOrderCurrency] = React.useState("IDR");
  const baseCurrencyCode = React.useMemo(() => currencies.find((c) => c.isBase)?.code || "IDR", [currencies]);
  const [orderLines, setOrderLines] = React.useState<SalesOrderLineInput[]>([]);
  const [lineProductId, setLineProductId] = React.useState("");
  const [lineQty, setLineQty] = React.useState("1");
  const [linePrice, setLinePrice] = React.useState("");
  const [packagingAvailability, setPackagingAvailability] = React.useState<PackagingAvailability>("pending");
  const [coaStatus, setCoaStatus] = React.useState<CoaStatus>("pending");
  const [productionStatus, setProductionStatus] = React.useState<ProductionStatus>("not_started");
  const [selectedShipAddrId, setSelectedShipAddrId] = React.useState("");
  const [warehouseStock, setWarehouseStock] = React.useState<{ warehouseId: string; items: StockLevelItem[]; error: boolean } | null>(null);
  const [stockReload] = React.useState(0);
  const stockLoading = !!newWarehouseId && warehouseStock?.warehouseId !== newWarehouseId;
  const stockError = warehouseStock?.warehouseId === newWarehouseId && warehouseStock.error;
  const warehouseProducts = products.map((product) => {
    const stock = warehouseStock?.warehouseId === newWarehouseId
      ? warehouseStock.items.find((item) => item.productId === product.id && item.warehouseId === newWarehouseId)
      : undefined;
    return { ...product, stock: stock ? stock.available : 0 };
  });

  React.useEffect(() => {
    if (!isCreateOpen || !newWarehouseId) return;
    let cancelled = false;
    const loadStock = async () => {
      try {
        const items: StockLevelItem[] = [];
        let page = 1;
        let totalPages = 1;
        do {
          const res = await inventoryApi.listStockLevels({ page, perPage: 100 });
          if (cancelled) return;
          items.push(...(res.data || []).filter((item) => item.warehouseId === newWarehouseId));
          totalPages = res.meta?.totalPages || 1;
          page += 1;
        } while (page <= totalPages);
        setWarehouseStock({ warehouseId: newWarehouseId, items, error: false });
      } catch {
        if (!cancelled) setWarehouseStock({ warehouseId: newWarehouseId, items: [], error: true });
      }
    };
    void loadStock();
    return () => { cancelled = true; };
  }, [isCreateOpen, newWarehouseId, stockReload]);

  React.useEffect(() => {
    if (!isCreateOpen) return;
    let cancelled = false;
    Promise.all([
      customerPosApi.list({ perPage: 100 }).catch(() => ({ data: [] as CustomerPOItem[] })),
      tradeInvoicesApi.list({ kind: "PI", perPage: 100 }).catch(() => ({ data: [] as TradeInvoice[] })),
      tradeInvoicesApi.list({ kind: "SC", perPage: 100 }).catch(() => ({ data: [] as TradeInvoice[] })),
    ]).then(([poRes, piRes, scRes]) => {
      if (cancelled) return;
      setSourceCustomerPOs(
        (poRes.data || []).filter((po) => !["cancelled", "rejected"].includes((po.status || "").toLowerCase()))
      );
      setSourceTradeDocs(
        [...(piRes.data || []), ...(scRes.data || [])].filter((doc) => doc.status !== "cancelled")
      );
    });
    return () => {
      cancelled = true;
    };
  }, [isCreateOpen]);

  const applySoSource = (key: string) => {
    setSelectedSourceKey(key);
    if (!key) return;
    const matchCustomer = (id?: string, name?: string) =>
      customers.find((c) => id && c.id === id) ||
      customers.find((c) => name && c.name.trim().toLowerCase() === name.trim().toLowerCase());

    if (key.startsWith("po:")) {
      const po = sourceCustomerPOs.find((x) => x.id === key.slice(3));
      if (!po) return;
      const cust = matchCustomer(po.customerId, po.customerName);
      setNewCustomerId(cust?.id || po.customerId || "");
      const curr = po.currency || cust?.currencyCode || baseCurrencyCode;
      setOrderCurrency(curr);
      const nextSaleType: "local" | "export" =
        cust?.saleType === "export" || curr.toUpperCase() !== "IDR" ? "export" : "local";
      setSaleType(nextSaleType);
      setApplyPpn(nextSaleType === "local");
      if (po.paymentTermId || cust?.paymentTermId) {
        setSelectedPaymentTermId(po.paymentTermId || cust?.paymentTermId || "");
        setSelectedPaymentTerm(po.paymentTerm || cust?.paymentTermName || "");
      } else if (po.paymentTerm || cust?.paymentTermName) {
        const ptName = po.paymentTerm || cust?.paymentTermName || "";
        setSelectedPaymentTerm(ptName);
        const matched = paymentTerms.find((p) => p.name === ptName);
        if (matched) setSelectedPaymentTermId(matched.id);
      }
      const def = cust?.shippingAddresses?.find((a) => a.isDefault) || cust?.shippingAddresses?.[0];
      setShippingAddress(def ? formatShipTo(def) : cust ? formatOfficeAddress(cust) : "");
      setSelectedShipAddrId("");
      setInvoiceDocType("PO_MASUK");
      setCustomerPoNumber(po.poNumber || "");
      setInvoiceDocNumber(po.poNumber || "");
      setCustomerPoAttachment(po.attachment || "");
      setInvoiceDocAttachment(po.attachment || "");
      setUploadedPoFileName(po.attachment ? `Dari PO Masuk (${po.poNumber || "terlampir"})` : null);
      setUploadedPoFileSize(null);
      setOrderLines(
        (po.lines || [])
          .filter((l) => Boolean(l.productId))
          .map((l) => ({
            productId: l.productId as string,
            quantity: Number(l.quantity) || 1,
            unitPrice: Number(l.unitPrice) || 0,
          }))
      );
      return;
    }

    if (key.startsWith("ti:")) {
      const doc = sourceTradeDocs.find((x) => x.id === key.slice(3));
      if (!doc) return;
      const cust = matchCustomer(doc.customerId, doc.customerName);
      setNewCustomerId(cust?.id || doc.customerId || "");
      const curr = doc.currency || cust?.currencyCode || baseCurrencyCode;
      setOrderCurrency(curr);
      const nextSaleType: "local" | "export" =
        doc.saleType === "export" || doc.vatExempt || curr.toUpperCase() !== "IDR" ? "export" : "local";
      setSaleType(nextSaleType);
      setApplyPpn(!doc.vatExempt);
      if (doc.paymentTermId || cust?.paymentTermId) {
        setSelectedPaymentTermId(doc.paymentTermId || cust?.paymentTermId || "");
        setSelectedPaymentTerm(doc.paymentTerm || cust?.paymentTermName || "");
      } else if (doc.paymentTerm || cust?.paymentTermName) {
        const ptName = doc.paymentTerm || cust?.paymentTermName || "";
        setSelectedPaymentTerm(ptName);
        const matched = paymentTerms.find((p) => p.name === ptName);
        if (matched) setSelectedPaymentTermId(matched.id);
      }
      const def = cust?.shippingAddresses?.find((a) => a.isDefault) || cust?.shippingAddresses?.[0];
      setShippingAddress(doc.shippingAddress || (def ? formatShipTo(def) : cust ? formatOfficeAddress(cust) : ""));
      setSelectedShipAddrId("");
      setInvoiceDocType("PI_KELUAR");
      setCustomerPoNumber(doc.customerPoNumber || doc.number || "");
      setInvoiceDocNumber(doc.number || "");
      setCustomerPoAttachment(doc.customerPoAttachment || "");
      setInvoiceDocAttachment(doc.customerPoAttachment || "");
      setUploadedPoFileName(doc.customerPoAttachment ? `Dari ${doc.kind} (${doc.number})` : null);
      setUploadedPoFileSize(null);
      if (typeof doc.dpPercent === "number" && doc.dpPercent >= 0) {
        setDpPercent(doc.dpPercent);
      }
      setEmklCost(doc.emklCost ? String(doc.emklCost) : "");
      setFreightCost(doc.freightCost ? String(doc.freightCost) : "");
      setTransportCost(doc.transportCost ? String(doc.transportCost) : "");
      setOrderLines(
        (doc.lines || [])
          .filter((l) => Boolean(l.productId))
          .map((l) => ({
            productId: l.productId as string,
            quantity: Number(l.quantity) || 1,
            unitPrice: Number(l.unitPrice) || 0,
          }))
      );
    }
  };

  const resetCustomerOptions = () => {
    setCustomersLoading(true);
    setCustomersError(false);
    setCustomers([]);
  };

  React.useEffect(() => {
    if (!isCreateOpen) return;
    let cancelled = false;
    const loadCustomers = async () => {
      try {
        const allCustomers: CustomerItem[] = [];
        let page = 1;
        let totalPages = 1;
        do {
          const res = await customersApi.list({ page, perPage: 100 });
          if (cancelled) return;
          allCustomers.push(...(res.data || []));
          totalPages = res.meta?.totalPages || 1;
          page += 1;
        } while (page <= totalPages);
        setCustomers(allCustomers);
        setNewCustomerId((id) => allCustomers.some((customer) => customer.id === id) ? id : "");
      } catch {
        if (!cancelled) setCustomersError(true);
      } finally {
        if (!cancelled) setCustomersLoading(false);
      }
    };
    void loadCustomers();
    return () => { cancelled = true; };
  }, [isCreateOpen, customerReload]);

  const [paymentTerms, setPaymentTerms] = React.useState<PaymentTermItem[]>([]);
  const [taxRates, setTaxRates] = React.useState<TaxRateItem[]>([]);
  const [selectedPaymentTermId, setSelectedPaymentTermId] = React.useState("");
  const [selectedPaymentTerm, setSelectedPaymentTerm] = React.useState("");
  const [selectedTaxRateId, setSelectedTaxRateId] = React.useState("");
  const [selectedVatRate, setSelectedVatRate] = React.useState(12);
  const [applyPpn, setApplyPpn] = React.useState(true);
  const [discountPercent, setDiscountPercent] = React.useState("0");
  const [discountType, setDiscountType] = React.useState<"percent" | "amount">("percent");

  const loadCatalog = React.useCallback(() => {
    (async () => {
      const allProducts: ProductItem[] = [];
      let page = 1;
      let totalPages = 1;
      do {
        const res = await productsApi.list({ page, perPage: 100 });
        allProducts.push(...(res.data || []));
        totalPages = res.meta?.totalPages || 1;
        page += 1;
      } while (page <= totalPages);
      setAllProducts(allProducts);
    })()
      .catch((err) => console.warn("Failed to load products for SO line items", err));
    inventoryApi
      .listWarehouses({ perPage: 100 })
      .then((res) => {
        // Inactive warehouses (e.g. a closed Jakarta WH) must never be selectable.
        const list = (res.data || []).filter(
          (w) => isWarehouseActive(w) && !String(w.name || "").toLowerCase().includes("inactive")
        );
        setWarehouses(list);
        setNewWarehouseId((prev) => (list.some((w) => w.id === prev) ? prev : list[0]?.id || ""));
      })
      .catch((err) => console.warn("Failed to load warehouses for SO", err));

    currencyApi
      .list()
      .then((res) => {
        const list = res.data || [];
        setCurrencies(list);
        const base = list.find((c) => c.isBase);
        if (base) {
          setOrderCurrency(base.code);
        } else if (list.length > 0 && !list.some((c) => c.code === "IDR")) {
          setOrderCurrency(list[0].code);
        }
      })
      .catch((err) => console.warn("Failed to load currencies for SO", err));
    pricingApi.listPaymentTerms().then((res) => setPaymentTerms(res.data || [])).catch(() => {});
    pricingApi.listTaxRates().then((res) => {
      const list = res.data || [];
      setTaxRates(list);
      const def = pickDefaultTaxRate(list);
      if (def) {
        setSelectedTaxRateId((prev) => {
          if (!prev) {
            setSelectedVatRate(def.rate);
            return def.id;
          }
          return prev;
        });
      }
    }).catch(() => {});
  }, []);

  React.useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  const subtotalAmount = React.useMemo(
    () => orderLines.reduce((sum, l) => sum + l.quantity * l.unitPrice, 0),
    [orderLines]
  );
  const discountAmount = React.useMemo(
    () =>
      discountType === "percent"
        ? Math.round((subtotalAmount * (Number(discountPercent) || 0)) / 100)
        : Math.min(Math.max(Number(discountPercent) || 0, 0), subtotalAmount),
    [subtotalAmount, discountPercent, discountType]
  );
  const ppnAmount = React.useMemo(
    () => (applyPpn ? Math.round((subtotalAmount - discountAmount) * (selectedVatRate / 100)) : 0),
    [subtotalAmount, discountAmount, applyPpn, selectedVatRate]
  );
  const newTotalAmount = subtotalAmount - discountAmount + ppnAmount;

  const handleAddLine = async () => {
    if (!lineProductId) return;
    const product = warehouseProducts.find((p) => p.id === lineProductId);
    if (!product || stockLoading) return;
    const qty = Number(lineQty);
    if (!Number.isInteger(qty) || qty < 1) {
      await alert({
        title: "Jumlah Tidak Valid",
        message: "Masukkan jumlah pesanan yang valid (minimal 1).",
        variant: "warning",
      });
      return;
    }
    // Start from what this customer last paid for the product (editable); an explicit price wins.
    let price = canEditPrices ? Math.max(0, Number(linePrice) || 0) : 0;
    const customerName = customers.find((c) => c.id === newCustomerId)?.name;
    if (canEditPrices && !price && customerName) {
      try {
        const r = await salesApi.lastSalePrice(customerName, product.id);
        price = r.data?.unitPrice ?? 0;
      } catch {
        /* no sales history: the price is typed by hand */
      }
    }
    setOrderLines((prev) => {
      const existing = prev.find((l) => l.productId === lineProductId);
      if (existing) {
        return prev.map((l) => (l.productId === lineProductId ? { ...l, quantity: l.quantity + qty } : l));
      }
      // Prices are no longer taken from Master Produk: superadmin/admin type them here.
      return [...prev, { productId: product.id, quantity: qty, unitPrice: price }];
    });
    setLineProductId("");
    setLineQty("1");
    setLinePrice("");
  };

  const handleRemoveLine = (productId: string) => {
    setOrderLines((prev) => prev.filter((l) => l.productId !== productId));
  };

  const handlePoFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      await alert({
        title: "Ukuran File Terlalu Besar",
        message: "Maksimal ukuran dokumen adalah 10 MB.",
        variant: "destructive",
      });
      if (poFileInputRef.current) poFileInputRef.current.value = "";
      return;
    }

    setIsUploadingPoDoc(true);
    try {
      const res = await salesApi.uploadAttachment(file);
      if (res.data) {
        setCustomerPoAttachment(res.data.key);
        setUploadedPoFileName(res.data.filename);
        setUploadedPoFileSize(res.data.size);
      }
    } catch (err) {
      await alert({
        title: "Gagal Mengunggah Dokumen",
        message: err instanceof Error ? err.message : "Gagal mengunggah dokumen ke Cloudflare R2.",
        variant: "destructive",
      });
      if (poFileInputRef.current) poFileInputRef.current.value = "";
    } finally {
      setIsUploadingPoDoc(false);
    }
  };

  const handleRemovePoFile = () => {
    setCustomerPoAttachment("");
    setUploadedPoFileName(null);
    setUploadedPoFileSize(null);
    if (poFileInputRef.current) poFileInputRef.current.value = "";
  };

  const handleDownloadAttachment = async (order: SalesOrder) => {
    if (!order.customerPoAttachment) return;

    if (!canSeePrices) {
      await alert({
        title: "Akses Dibatasi",
        message: "Anda tidak memiliki wewenang untuk mengunduh dokumen PO Pembeli.",
        variant: "destructive",
      });
      return;
    }

    // Backward compatibility jika berupa tautan eksternal
    if (order.customerPoAttachment.startsWith("http://") || order.customerPoAttachment.startsWith("https://")) {
      window.open(order.customerPoAttachment, "_blank", "noopener,noreferrer");
      return;
    }

    setIsDownloadingPoDoc(true);
    try {
      const res = await salesApi.downloadAttachment(order.id);
      if ("blob" in res) {
        const url = URL.createObjectURL(res.blob);
        const link = document.createElement("a");
        link.href = url;
        const keyParts = order.customerPoAttachment.split("/");
        const defaultName = keyParts[keyParts.length - 1] || `${order.orderNumber}-PO-Document`;
        link.download = res.filename || defaultName;
        link.click();
        URL.revokeObjectURL(url);
      } else {
        await alert({
          title: "Gagal Mengunduh Dokumen",
          message: "Tidak dapat mengunduh dokumen dari storage.",
          variant: "destructive",
        });
      }
    } catch (err) {
      await alert({
        title: "Gagal Mengunduh Dokumen",
        message: err instanceof Error ? err.message : "Terjadi kesalahan saat mengunduh dokumen dari Cloudflare R2.",
        variant: "destructive",
      });
    } finally {
      setIsDownloadingPoDoc(false);
    }
  };

  const handleDownloadInvoiceAttachment = async (order: SalesOrder) => {
    if (!order.invoiceDocAttachment) return;

    if (!canSeePrices) {
      await alert({
        title: "Akses Dibatasi",
        message: "Anda tidak memiliki wewenang untuk mengunduh dokumen transaksi ini.",
        variant: "destructive",
      });
      return;
    }

    if (order.invoiceDocAttachment.startsWith("http://") || order.invoiceDocAttachment.startsWith("https://")) {
      window.open(order.invoiceDocAttachment, "_blank", "noopener,noreferrer");
      return;
    }

    try {
      const res = await salesApi.downloadAttachmentByKey(order.invoiceDocAttachment);
      if ("blob" in res) {
        const url = URL.createObjectURL(res.blob);
        const link = document.createElement("a");
        link.href = url;
        const keyParts = order.invoiceDocAttachment.split("/");
        const defaultName = keyParts[keyParts.length - 1] || `${order.orderNumber}-${order.invoiceDocType || "Invoice"}-Document`;
        link.download = res.filename || defaultName;
        link.click();
        URL.revokeObjectURL(url);
      } else {
        await alert({
          title: "Gagal Mengunduh Dokumen",
          message: "Tidak dapat mengunduh dokumen dari storage.",
          variant: "destructive",
        });
      }
    } catch (err) {
      await alert({
        title: "Gagal Mengunduh Dokumen",
        message: err instanceof Error ? err.message : "Terjadi kesalahan saat mengunduh dokumen dari Cloudflare R2.",
        variant: "destructive",
      });
    }
  };

  const openPostApprovalUpload = (order: SalesOrder) => {
    setPostApprovalOrder(order);
    setPostDocType((order.invoiceDocType as string) || "PO_MASUK");
    setPostDocNumber(order.invoiceDocNumber || order.customerPoNumber || "");
    const existingFile = order.invoiceDocAttachment || order.customerPoAttachment || "";
    setPostDocAttachment(existingFile);
    setPostDocFileName(existingFile ? existingFile.split("/").pop() || null : null);
    setPostDocFileSize(null);
    if (postDocFileInputRef.current) postDocFileInputRef.current.value = "";
    setIsPostApprovalUploadOpen(true);
  };

  const handlePostDocUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      await alert({
        title: "Ukuran File Terlalu Besar",
        message: "Maksimal ukuran dokumen adalah 10 MB.",
        variant: "destructive",
      });
      if (postDocFileInputRef.current) postDocFileInputRef.current.value = "";
      return;
    }

    setIsUploadingPostDoc(true);
    try {
      const res = await salesApi.uploadAttachment(file);
      if (res.data) {
        setPostDocAttachment(res.data.key);
        setPostDocFileName(res.data.filename);
        setPostDocFileSize(res.data.size);
      }
    } catch (err) {
      await alert({
        title: "Gagal Mengunggah Dokumen",
        message: err instanceof Error ? err.message : "Gagal mengunggah dokumen ke Cloudflare R2.",
        variant: "destructive",
      });
      if (postDocFileInputRef.current) postDocFileInputRef.current.value = "";
    } finally {
      setIsUploadingPostDoc(false);
    }
  };

  const handleRemovePostDoc = () => {
    setPostDocAttachment("");
    setPostDocFileName(null);
    setPostDocFileSize(null);
    if (postDocFileInputRef.current) postDocFileInputRef.current.value = "";
  };

  const handleSavePostApprovalDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!postApprovalOrder) return;
    if (!postDocAttachment) {
      await alert({
        title: "Dokumen Wajib Diunggah",
        message: "Silakan pilih dan unggah dokumen PO Masuk (PO Pembeli) atau PI Keluar (PI Internal) terlebih dahulu.",
        variant: "destructive",
      });
      return;
    }

    setIsSubmittingPostDoc(true);
    try {
      const docLabel = postDocType === "PO_MASUK" ? "PO Masuk" : postDocType === "PI_KELUAR" ? "PI Keluar" : postDocType;
      await salesApi.attachInvoiceDocument(postApprovalOrder.id, {
        invoiceDocType: postDocType,
        invoiceDocNumber: postDocNumber || undefined,
        invoiceDocAttachment: postDocAttachment,
      });
      await alert({
        title: "Dokumen Berhasil Dilampirkan",
        message: `Dokumen ${docLabel} berhasil disimpan. Sales Order ${postApprovalOrder.orderNumber} sekarang memenuhi syarat dan dapat digunakan untuk pengadaan barang di PR.`,
      });
      setIsPostApprovalUploadOpen(false);
      setPostApprovalOrder(null);
      setCustomerReload((prev) => prev + 1);

      if (selectedOrder && selectedOrder.id === postApprovalOrder.id) {
        setSelectedOrder((prev) =>
          prev
            ? {
                ...prev,
                invoiceDocType: postDocType,
                invoiceDocNumber: postDocNumber,
                invoiceDocAttachment: postDocAttachment,
              }
            : null
        );
      }
    } catch (err) {
      await alert({
        title: "Gagal Menyimpan Dokumen",
        message: err instanceof Error ? err.message : "Terjadi kesalahan saat menyimpan dokumen.",
        variant: "destructive",
      });
    } finally {
      setIsSubmittingPostDoc(false);
    }
  };

  const isEligibleForPR = (so: SalesOrder): boolean => {
    const isApproved = so.status === "confirmed" || so.status === "approved";
    const hasDocOrDp = Boolean(so.invoiceDocAttachment || so.customerPoAttachment || so.dpPaid);
    return isApproved && hasDocOrDp;
  };

  const [previewUrl, setPreviewUrl] = React.useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = React.useState(false);
  const [previewError, setPreviewError] = React.useState<string | null>(null);
  const [previewFileType, setPreviewFileType] = React.useState<"image" | "pdf" | "other" | null>(null);

  React.useEffect(() => {
    let objectUrl: string | null = null;
    let cancelled = false;

    if (!selectedOrder?.customerPoAttachment) {
      void Promise.resolve().then(() => {
        if (cancelled) return;
        setPreviewUrl(null);
        setPreviewFileType(null);
        setPreviewError(null);
      });
      return;
    }

    const att = selectedOrder.customerPoAttachment;
    const cleanPath = att.split("?")[0];
    const ext = cleanPath.split(".").pop()?.toLowerCase() || "";
    const isImg = ["jpg", "jpeg", "png", "webp", "gif"].includes(ext);
    const isPdf = ext === "pdf";
    const fileType = isImg ? "image" : isPdf ? "pdf" : "other";
    void Promise.resolve().then(() => {
      if (!cancelled) setPreviewFileType(fileType);
    });

    // If external full URL and not a storage key
    if (att.startsWith("http://") || att.startsWith("https://")) {
      void Promise.resolve().then(() => {
        if (cancelled) return;
        setPreviewUrl(att);
        setPreviewLoading(false);
        setPreviewError(null);
      });
      return;
    }

    void Promise.resolve().then(() => {
      if (cancelled) return;
      setPreviewLoading(true);
      setPreviewError(null);
    });

    salesApi
      .downloadAttachment(selectedOrder.id)
      .then((res) => {
        if (cancelled) return;
        if ("blob" in res) {
          objectUrl = URL.createObjectURL(res.blob);
          setPreviewUrl(objectUrl);
        } else {
          setPreviewError("Gagal memuat dokumen dari storage");
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setPreviewError(err instanceof Error ? err.message : "Gagal memuat dokumen");
      })
      .finally(() => {
        if (!cancelled) setPreviewLoading(false);
      });

    return () => {
      cancelled = true;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [selectedOrder?.id, selectedOrder?.customerPoAttachment]);

  const [actingId, setActingId] = React.useState<string | null>(null);

  const [isEditOpen, setIsEditOpen] = React.useState(false);
  const [editingOrder, setEditingOrder] = React.useState<SalesOrder | null>(null);
  const [editCustomerName, setEditCustomerName] = React.useState("");
  const [editLines, setEditLines] = React.useState<SalesOrderLineInput[]>([]);
  const [editDpPaid, setEditDpPaid] = React.useState(false);
  const [editDpPercent, setEditDpPercent] = React.useState(30);
  const [editShippingAddress, setEditShippingAddress] = React.useState("");
  const [isEditSubmitting, setIsEditSubmitting] = React.useState(false);
  const [editError, setEditError] = React.useState<string | null>(null);
  const [editReason, setEditReason] = React.useState("");
  const [revisions, setRevisions] = React.useState<SalesOrderRevision[]>([]);
  const [isUpdatingReadiness, setIsUpdatingReadiness] = React.useState(false);
  const editTotalAmount = editLines.reduce((sum, l) => sum + l.quantity * l.unitPrice, 0);
  const updateEditLine = (index: number, patch: Partial<SalesOrderLineInput>) =>
    setEditLines((current) => current.map((line, i) => (i === index ? { ...line, ...patch } : line)));

  React.useEffect(() => {
    if (!selectedOrder || !selectedOrder.revision) return;
    let cancelled = false;
    salesApi
      .listOrderRevisions(selectedOrder.id)
      .then((r) => !cancelled && setRevisions(r.data || []))
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, [selectedOrder]);

  const handleOpenEditOrder = (so: SalesOrder) => {
    setEditingOrder(so);
    setEditCustomerName(so.customerName);
    setEditLines(so.items.map((item) => ({ productId: item.productId, quantity: item.qty, unitPrice: item.unitPrice })));
    setEditDpPaid(Boolean(so.dpPaid));
    setEditDpPercent(so.dpPercent ?? (so.dpPaid ? 50 : 30));
    setEditShippingAddress(so.shippingAddress || "");
    setEditError(null);
    setEditReason("");
    setIsEditOpen(true);
  };

  // DP can arrive after the order was created: tick it here (Detail -> "Tandai DP Diterima").
  const patchOrder = async (so: SalesOrder, patch: Partial<Parameters<typeof salesApi.updateOrder>[1]>): Promise<boolean> => {
    setIsUpdatingReadiness(true);
    try {
      const res = await salesApi.updateOrder(so.id, {
        customerName: so.customerName,
        lines: so.items.map((i) => ({ productId: i.productId, quantity: i.qty, unitPrice: i.unitPrice })),
        ...patch,
      });
      const updated = res?.data;
      fetchOrders();
      setSelectedOrder((prev) =>
        prev && prev.id === so.id
          ? {
              ...prev,
              ...(patch as Partial<SalesOrder>),
              ...(updated
                ? {
                    packagingAvailability: updated.packagingAvailability,
                    coaStatus: updated.coaStatus,
                    productionStatus: updated.productionStatus,
                    dpPaid: updated.dpPaid,
                    dpPercent: updated.dpPercent,
                    dpAmount: updated.dpAmount,
                  }
                : {}),
            }
          : prev
      );
      return true;
    } catch (err) {
      await alert({ title: "Gagal Memperbarui SO", message: err instanceof Error ? err.message : "Kesalahan server", variant: "destructive" });
      return false;
    } finally {
      setIsUpdatingReadiness(false);
    }
  };

  const handleMarkDpReceived = async (so: SalesOrder) => {
    const targetPercent = so.dpPercent && so.dpPercent > 0 ? so.dpPercent : 30;
    const dpVal = Math.round((so.totalAmount * targetPercent) / 100);
    const ok = await confirm({
      title: "Konfirmasi Penerimaan DP",
      message: `Konfirmasi bahwa Down Payment (DP) ${targetPercent}% sebesar ${formatCurrency(dpVal, so.currency)} untuk pesanan ${so.orderNumber} telah diterima dari customer?`,
      confirmText: "Ya, DP Diterima",
      cancelText: "Batal",
    });
    if (ok) {
      const saved = await patchOrder(so, {
        dpPaid: true,
        dpPercent: targetPercent,
        dpAmount: dpVal,
      });
      if (saved) {
        await alert({
          title: "DP Berhasil Dikonfirmasi",
          message: `DP untuk Sales Order ${so.orderNumber} berhasil ditandai Lunas. Status pesanan kini memenuhi syarat untuk pembuatan PR Pengadaan barang.`,
        });
      }
    }
  };

  const handleUpdateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !editingOrder ||
      !editCustomerName.trim() ||
      editLines.length === 0 ||
      editLines.some((line) => !products.some((product) => product.id === line.productId) || !Number.isFinite(line.quantity) || line.quantity <= 0 || !Number.isFinite(line.unitPrice) || line.unitPrice < 0)
    ) {
      setEditError("Isi nama customer dan minimal satu item dengan produk, kuantitas, serta harga yang valid.");
      return;
    }

    setIsEditSubmitting(true);
    setEditError(null);
    try {
      await salesApi.updateOrder(editingOrder.id, {
        customerName: editCustomerName.trim(),
        revisionReason: editReason.trim() || undefined,
        dpPaid: editDpPaid,
        dpPercent: editDpPercent,
        dpAmount: Math.round((editTotalAmount * editDpPercent) / 100),
        shippingAddress: editShippingAddress.trim() || undefined,
        lines: editLines,
      });
      fetchOrders();
      setIsEditOpen(false);
      setEditingOrder(null);
      setSelectedOrder(null);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : "Gagal memperbarui sales order");
    } finally {
      setIsEditSubmitting(false);
    }
  };

  const [ordersLoaded, setOrdersLoaded] = React.useState(false);
  const mapOrder = React.useCallback((o: ApiSO): SalesOrder => {
            const ch = o.channel?.toLowerCase() || "";
            const platform: MarketplacePlatform | undefined = ch.includes("tiktok")
              ? "tiktok"
              : ch.includes("shopee")
                ? "shopee"
                : ch.includes("blibli")
                  ? "blibli"
                  : ch.includes("lazada")
                    ? "lazada"
                    : ch.includes("tokopedia")
                      ? "tokopedia"
                      : undefined;
            const isPos = ch === "pos";
            const orderMeta = o as { quotationId?: string; quotationNumber?: string };
            const isQuotation = ch.includes("quotation") || Boolean(o.invoiceDocType === "PI" || orderMeta.quotationId || orderMeta.quotationNumber);
            return {
            id: o.id,
            orderNumber: o.orderNumber,
            createdByEmail: o.createdByEmail,
            source: (platform ? "marketplace" : isPos ? "pos" : isQuotation ? "quotation" : "manual") as OrderSourceType,
            platform,
            externalOrderId: o.marketplaceOrderId,
            customerName: o.customerName,
            orderDate: o.orderDate || "2026-09-02",
            deliveryDate: o.deliveryDate || "2026-09-05",
            shippingCourier: o.shippingCourier,
            shippingAddress: o.shippingAddress,
            customerPoNumber: o.customerPoNumber,
            customerPoAttachment: o.customerPoAttachment,
            dpPaid: o.dpPaid,
            dpPercent: o.dpPercent,
            dpAmount: o.dpAmount,
            invoiceDocType: o.invoiceDocType,
            invoiceDocAttachment: o.invoiceDocAttachment,
            invoiceDocNumber: o.invoiceDocNumber,
            packagingAvailability: o.packagingAvailability,
            coaStatus: o.coaStatus,
            productionStatus: o.productionStatus,
            vatExempt: o.vatExempt,
            vatRate: o.vatRate,
            saleType: o.saleType,
            emklCost: o.emklCost,
            freightCost: o.freightCost,
            transportCost: o.transportCost,
            revision: o.revision,
            rejectionReason: o.rejectionReason,
            rejectedBy: o.rejectedBy,
            totalAmount: o.totalAmount,
            currency: o.currency || "IDR",
            baseAmount: o.baseAmount,
            paymentTerms: o.paymentTerm || o.paymentStatus || "-",
            status: o.status.toLowerCase(),
            // Editable mirrors the backend's own UpdateOrder restriction:
            // neither a marketplace-synced order nor a POS sale may be
            // edited here (see usecase.UpdateOrder for why).
            editable: !platform && !isPos,
            items: (o.lines || []).map((l) => {
              const product = productMap.get(l.productId);
              return {
                productId: l.productId,
                sku: product?.sku || l.productId.slice(0, 8),
                name: product?.name || (l.productId ? `Produk ${l.productId.slice(0, 8)}` : "-"),
                qty: l.quantity,
                unit: product?.unit || "Unit",
                unitPrice: l.unitPrice,
                subtotal: l.subtotal,
              };
            }),
            };
  }, [productMap]);

  const fetchOrders = React.useCallback(() => {
    salesApi
      .listOrders()
      .then((res) => {
        setOrders((res.data || []).map(mapOrder));
        setOrdersLoaded(true);
      })
      .catch((err) => {
        console.error("Failed to load sales orders", err);
        setLoadError("Gagal memuat sales order dari server.");
      });
  }, [mapOrder]);

  const fetchApprovals = React.useCallback(() => {
    approvalApi
      .listRequests({ documentType: "sales_order", status: "pending", perPage: 100 })
      .then((res) => {
        const map: Record<string, ApprovalRequest> = {};
        (res.data || []).forEach((r) => {
          if (r.documentId && (!map[r.documentId] || r.status === "pending")) {
            map[r.documentId] = r;
          }
        });
        setActiveApprovals(map);
      })
      .catch((err) => console.warn("Failed to load approval requests for SOs", err));
  }, []);

  // Deep link dari Approval Center: ?id=<documentId> langsung membuka modal detail.
  // Dicari di daftar yang sudah dimuat; jika tidak ada (mis. di luar halaman list), ambil by id.
  const deepLinkHandledRef = React.useRef(false);
  React.useEffect(() => {
    if (deepLinkHandledRef.current || typeof window === "undefined" || !ordersLoaded) return;
    deepLinkHandledRef.current = true;
    const id = new URLSearchParams(window.location.search).get("id");
    if (!id) return;
    const clearParam = () => {
      const url = new URL(window.location.href);
      url.searchParams.delete("id");
      window.history.replaceState(null, "", url.pathname + url.search);
    };
    const inList = orders.find((x) => x.id === id);
    if (inList) {
      void Promise.resolve().then(() => setSelectedOrder(inList));
      clearParam();
      return;
    }
    salesApi
      .getOrder(id)
      .then((res) => {
        if (res.data) setSelectedOrder(mapOrder(res.data));
      })
      .catch((err) => console.warn("Failed to load document from deep link", err))
      .finally(clearParam);
  }, [orders, ordersLoaded, mapOrder]);

  React.useEffect(() => {
    fetchOrders();
    fetchApprovals();
  }, [fetchOrders, fetchApprovals]);

  const handleSendForApproval = async (so: SalesOrder) => {
    const ok = await confirm({
      title: "Kirim untuk Approval",
      message: `Kirim Sales Order "${so.orderNumber}" untuk diajukan ke atasan sesuai hirarki approval?`,
      confirmText: "Kirim Sekarang",
      cancelText: "Batal",
      variant: "default",
    });
    if (!ok) return;

    setActingId(so.id);
    try {
      const res = await salesApi.submitOrder(so.id);
      fetchOrders();
      fetchApprovals();
      if (selectedOrder && selectedOrder.id === so.id) {
        setSelectedOrder((prev) => (prev ? { ...prev, status: res.data?.status || "Confirmed" } : null));
      }
    } catch (err) {
      await alert({
        title: "Gagal Mengirim SO",
        message: err instanceof Error ? err.message : "Gagal mengirim Sales Order.",
        variant: "destructive",
      });
    } finally {
      setActingId(null);
    }
  };

  const handleDeleteOrder = async (so: SalesOrder) => {
    const ok = await confirm({
      title: "Hapus Sales Order",
      message: `Yakin ingin menghapus Sales Order "${so.orderNumber}"? Data yang dihapus tidak bisa dikembalikan.`,
      confirmText: "Hapus",
      variant: "destructive",
    });
    if (!ok) return;

    setActingId(so.id);
    try {
      await salesApi.deleteOrder(so.id);
      setSelectedOrder(null);
      fetchOrders();
      fetchApprovals();
    } catch (err) {
      await alert({
        title: "Gagal Menghapus Sales Order",
        message: err instanceof Error ? err.message : "Terjadi kesalahan saat menghapus Sales Order.",
        variant: "destructive",
      });
    } finally {
      setActingId(null);
    }
  };

  // Sales Orders routed through an admin-configured approval workflow (see
  // Approval Workflow settings) land in "pending_approval" - approving or
  // rejecting here mirrors Purchase Orders' same flow.
  const handleApproveOrder = async (so: SalesOrder) => {
    const ok = await confirm({
      title: "Setujui Sales Order",
      message: `Setujui Sales Order "${so.orderNumber}"?`,
      confirmText: "Setujui",
      variant: "default",
    });
    if (!ok) return;

    setActingId(so.id);
    try {
      await salesApi.approveOrder(so.id);
      fetchOrders();
      fetchApprovals();
      setSelectedOrder(null);
    } catch (err) {
      await alert({
        title: "Gagal Menyetujui SO",
        message: err instanceof Error ? err.message : "Gagal menyetujui Sales Order.",
        variant: "destructive",
      });
    } finally {
      setActingId(null);
    }
  };

  const handleRejectOrder = async (so: SalesOrder) => {
    const comments = await prompt({
      title: "Tolak Sales Order",
      message: `Masukkan alasan penolakan Sales Order "${so.orderNumber}":`,
      placeholder: "Tuliskan alasan penolakan (opsional)...",
      confirmText: "Tolak SO",
      cancelText: "Batal",
      variant: "destructive",
      inputType: "textarea",
    });
    if (comments === null) return;

    setActingId(so.id);
    try {
      await salesApi.rejectOrder(so.id, comments.trim());
      fetchOrders();
      fetchApprovals();
      setSelectedOrder(null);
    } catch (err) {
      await alert({
        title: "Gagal Menolak SO",
        message: err instanceof Error ? err.message : "Gagal menolak Sales Order.",
        variant: "destructive",
      });
    } finally {
      setActingId(null);
    }
  };

  const [isMarkingReadyToShip, setIsMarkingReadyToShip] = React.useState<string | null>(null);
  const [readyToShipError, setReadyToShipError] = React.useState<string | null>(null);

  const handleMarkReadyToShip = async (so: SalesOrder) => {
    setIsMarkingReadyToShip(so.id);
    setReadyToShipError(null);
    try {
      await marketplaceApi.markOrderReadyToShip(so.id);
      fetchOrders();
      setSelectedOrder(null);
    } catch (err) {
      setReadyToShipError(err instanceof Error ? err.message : "Gagal menandai order siap pickup di marketplace.");
    } finally {
      setIsMarkingReadyToShip(null);
    }
  };

  // Filter orders by channel tab & status filter
  const filteredOrders = React.useMemo(() => {
    let result = orders;
    if (allProducts.length > 0) {
      result = result.filter((so) => {
        if (!so.items || so.items.length === 0) return true;
        return so.items.every((it) => {
          const p = productMap.get(it.productId);
          return p ? isProductActive(p) : false;
        });
      });
    }
    if (selectedChannel === "marketplace") {
      result = result.filter((so) => so.source === "marketplace");
    } else if (selectedChannel !== "all") {
      result = result.filter((so) => so.source === selectedChannel);
    }

    if (selectedStatusFilter === "rejected") {
      result = result.filter((so) => (so.status || "").toLowerCase() === "rejected");
    } else if (selectedStatusFilter === "draft") {
      result = result.filter((so) => (so.status || "").toLowerCase() === "draft");
    } else if (selectedStatusFilter === "revised") {
      result = result.filter((so) => (so.status || "").toLowerCase() === "revised");
    } else if (selectedStatusFilter === "pending_approval") {
      result = result.filter(
        (so) =>
          (so.status || "").toLowerCase() === "pending_approval" ||
          (so.status || "").toLowerCase() === "pending"
      );
    } else if (selectedStatusFilter === "approved") {
      result = result.filter(
        (so) =>
          (so.status || "").toLowerCase() === "confirmed" ||
          (so.status || "").toLowerCase() === "approved"
      );
    }
    if (saleTypeFilter) {
      result = result.filter((so) => (so.saleType || (so.currency && so.currency !== "IDR" ? "export" : "local")) === saleTypeFilter);
    }
    return result;
  }, [selectedChannel, selectedStatusFilter, saleTypeFilter, orders, allProducts.length, productMap]);

  const statusCounts = React.useMemo(() => {
    return {
      all: orders.length,
      draft: orders.filter((so) => (so.status || "").toLowerCase() === "draft").length,
      revised: orders.filter((so) => (so.status || "").toLowerCase() === "revised").length,
      pending_approval: orders.filter(
        (so) =>
          (so.status || "").toLowerCase() === "pending_approval" ||
          (so.status || "").toLowerCase() === "pending"
      ).length,
      approved: orders.filter(
        (so) =>
          (so.status || "").toLowerCase() === "confirmed" ||
          (so.status || "").toLowerCase() === "approved"
      ).length,
      rejected: orders.filter((so) => (so.status || "").toLowerCase() === "rejected").length,
    };
  }, [orders]);

  // Channel metrics
  const metrics = React.useMemo(() => {
    const totalRev = orders.reduce((sum, so) => sum + so.totalAmount, 0);
    const marketplaceOrders = orders.filter((so) => so.source === "marketplace");
    const marketplaceRev = marketplaceOrders.reduce((sum, so) => sum + so.totalAmount, 0);
    const posOrders = orders.filter((so) => so.source === "pos");
    const posRev = posOrders.reduce((sum, so) => sum + so.totalAmount, 0);
    const b2bOrders = orders.filter(
      (so) => so.source === "quotation" || so.source === "manual"
    );
    const b2bRev = b2bOrders.reduce((sum, so) => sum + so.totalAmount, 0);

    return {
      totalRev,
      totalCount: orders.length,
      marketplaceRev,
      marketplaceCount: marketplaceOrders.length,
      posRev,
      posCount: posOrders.length,
      b2bRev,
      b2bCount: b2bOrders.length,
    };
  }, [orders]);

  const handleExportOrders = () => {
    downloadCsv(
      "sales-orders.csv",
      ["SO Number", "Source", "Customer", "Order Date", "Total Amount", "Payment Terms", "Status"],
      filteredOrders.map((so) => [
        so.orderNumber,
        so.source,
        so.customerName,
        so.orderDate,
        so.totalAmount,
        so.paymentTerms,
        so.status,
      ])
    );
  };

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    const customer = customers.find((item) => item.id === newCustomerId);
    if (!newWarehouseId) {
      await alert({
        title: "Pilih Gudang",
        message: "Pilih gudang pemenuhan pesanan terlebih dahulu.",
        variant: "warning",
      });
      return;
    }
    if (customersLoading || customersError || !customer || orderLines.length === 0) {
      if (orderLines.length === 0) {
        await alert({
          title: "Item Kosong",
          message: "Tambahkan minimal 1 item barang ke pesanan.",
          variant: "warning",
        });
      }
      return;
    }

    const hasDoc = Boolean(customerPoAttachment || invoiceDocAttachment);
    const hasDp = Boolean(dpPaid);
    if (!hasDoc && !hasDp) {
      const proceed = await confirm({
        title: "Dokumen PO Masuk / PI Keluar & DP Belum Lengkap",
        message:
          "Pesanan belum memiliki lampiran Dokumen PO Masuk / PI Keluar atau konfirmasi DP diterima. Dokumen ini wajib diunggah dan/atau DP diterima sebelum Sales Order dapat diproses untuk pengadaan barang (PR). Tetap simpan sebagai draft?",
        confirmText: "Simpan Draft",
        cancelText: "Batal & Lengkapi",
        variant: "default",
      });
      if (!proceed) return;
    }

    const orderDate = new Date().toISOString().slice(0, 16).replace("T", " ");
    const itemsForDisplay: SalesOrderItem[] = orderLines.map((l) => {
      const product = productMap.get(l.productId);
      return {
        productId: l.productId,
        sku: product?.sku || "-",
        name: product?.name || l.productId,
        qty: l.quantity,
        unit: product?.unit || "Unit",
        unitPrice: l.unitPrice,
        subtotal: l.quantity * l.unitPrice,
      };
    });

    const calculatedDp = Math.round((newTotalAmount * dpPercent) / 100);
    const finalDocAttachment = invoiceDocAttachment || customerPoAttachment || undefined;
    const finalDocNumber = invoiceDocNumber || customerPoNumber || undefined;

    try {
      const res = await salesApi.createOrder({
        customerId: customer.id,
        customerName: customer.name,
        channel: "Direct B2B",
        paymentTermId: selectedPaymentTermId || undefined,
        paymentTerm: selectedPaymentTerm || undefined,
        taxRateId: selectedTaxRateId || undefined,
        vatRate: applyPpn ? selectedVatRate : 0,
        vatAmount: ppnAmount,
        totalAmount: newTotalAmount,
        currency: orderCurrency || "IDR",
        warehouseId: newWarehouseId || undefined,
        customerPoNumber: finalDocNumber,
        customerPoAttachment: finalDocAttachment,
        dpPaid,
        dpPercent,
        dpAmount: calculatedDp,
        invoiceDocType: invoiceDocType || "PO_MASUK",
        invoiceDocAttachment: finalDocAttachment,
        invoiceDocNumber: finalDocNumber,
        shippingAddress: shippingAddress || undefined,
        shippingCourier: shippingCourier || undefined,
        deliveryDate: newDeliveryDate || undefined,
        packagingAvailability,
        coaStatus,
        productionStatus,
        vatExempt: !applyPpn,
        saleType,
        emklCost: Number(emklCost) > 0 ? Number(emklCost) : undefined,
        freightCost: Number(freightCost) > 0 ? Number(freightCost) : undefined,
        transportCost: Number(transportCost) > 0 ? Number(transportCost) : undefined,
        status: "draft",
        lines: orderLines,
      });
      const o = res.data;
      setOrders([
        {
          id: o.id,
          orderNumber: o.orderNumber,
          createdByEmail: o.createdByEmail,
          source: "manual",
          customerName: o.customerName,
          orderDate: o.orderDate || orderDate,
          deliveryDate: o.deliveryDate || newDeliveryDate || orderDate.slice(0, 10),
          shippingCourier: o.shippingCourier || shippingCourier,
          shippingAddress: o.shippingAddress || shippingAddress,
          totalAmount: o.totalAmount,
          currency: o.currency || "IDR",
          baseAmount: o.baseAmount,
          paymentTerms: o.paymentTerm || o.paymentStatus || "-",
          status: (o.status || "Confirmed").toLowerCase(),
          customerPoNumber: o.customerPoNumber || customerPoNumber,
          customerPoAttachment: o.customerPoAttachment || customerPoAttachment,
          dpPaid: o.dpPaid ?? dpPaid,
          dpPercent: o.dpPercent ?? dpPercent,
          dpAmount: o.dpAmount ?? calculatedDp,
          invoiceDocType: o.invoiceDocType || (dpPaid ? invoiceDocType : undefined),
          invoiceDocAttachment: o.invoiceDocAttachment || (dpPaid ? invoiceDocAttachment : undefined),
          invoiceDocNumber: o.invoiceDocNumber || (dpPaid ? invoiceDocNumber : undefined),
          vatExempt: o.vatExempt ?? !applyPpn,
          vatRate: o.vatRate ?? (applyPpn ? selectedVatRate : 0),
          saleType: o.saleType ?? saleType,
          emklCost: o.emklCost,
          freightCost: o.freightCost,
          transportCost: o.transportCost,
          editable: true,
          items: itemsForDisplay,
        },
        ...orders,
      ]);
      fetchApprovals();
      loadCatalog();
    } catch (err) {
      console.warn("Failed to create sales order via API", err);
      await alert({
        title: "Gagal Membuat Pesanan",
        message: err instanceof Error ? err.message : "Gagal membuat pesanan. Coba lagi.",
        variant: "destructive",
      });
      return;
    }

    setIsCreateOpen(false);
    setSelectedSourceKey("");
    setNewCustomerId("");
    setOrderCurrency(baseCurrencyCode);
    setCustomerPoNumber("");
    setCustomerPoAttachment("");
    setUploadedPoFileName(null);
    setUploadedPoFileSize(null);
    if (poFileInputRef.current) poFileInputRef.current.value = "";
    setInvoiceDocType("CI");
    setInvoiceDocNumber("");
    setInvoiceDocAttachment("");
    if (invoiceDocFileInputRef.current) invoiceDocFileInputRef.current.value = "";
    setDpPaid(false);
    setDpPercent(30);
    setDpAmount("0");
    setShippingAddress("");
    setShippingCourier("");
    setNewDeliveryDate("");
    setOrderLines([]);
    setDiscountPercent("0");
    setDiscountType("percent");
    const defTr = pickDefaultTaxRate(taxRates);
    setSelectedTaxRateId(defTr?.id || "");
    setSelectedVatRate(defTr?.rate ?? 12);
    setApplyPpn(true);
    setSaleType("local");
    setEmklCost("");
    setFreightCost("");
    setTransportCost("");
    setPackagingAvailability("pending");
    setCoaStatus("pending");
    setProductionStatus("not_started");
    setSelectedShipAddrId("");
    setLinePrice("");
  };

  const handleSyncMarketplace = async () => {
    setIsSyncing(true);
    setSyncSuccessMessage(null);
    try {
      const conns = (await marketplaceApi.listConnections()).data || [];
      const connected = conns.filter((c) => c.status === "connected");
      if (connected.length === 0) {
        setSyncSuccessMessage("No marketplace connected. Connect one from Settings > Integrations.");
      } else {
        const parts: string[] = [];
        for (const c of connected) {
          try {
            const r = (await marketplaceApi.sync(c.platform)).data;
            parts.push(`${c.platform} (${r?.ordersCreated ?? 0} new orders${r?.productsFetched ? `, ${r.productsFetched} products` : ""})`);
          } catch (err) {
            parts.push(`${c.platform} (failed: ${err instanceof Error ? err.message : "error"})`);
          }
        }
        setSyncSuccessMessage(`Marketplace sync: ${parts.join(", ")}`);
        fetchOrders();
      }
    } finally {
      setIsSyncing(false);
      setTimeout(() => setSyncSuccessMessage(null), 8000);
    }
  };

  const columns: Column<SalesOrder>[] = [
    {
      key: "orderNumber",
      header: "SO Number",
      sortable: true,
      render: (so) => (
        <button
          type="button"
          onClick={() => setSelectedOrder(so)}
          className="text-left font-mono text-xs font-bold text-brand-primary hover:underline flex items-center gap-1 group cursor-pointer"
        >
          <span className="flex flex-col">
            <span>{so.orderNumber}</span>
            {so.externalOrderId && (
              <span className="text-[10px] font-normal text-muted-foreground">Order ID: {so.externalOrderId}</span>
            )}
          </span>
          <ChevronRight className="h-3 w-3 opacity-0 group-hover:opacity-100 transition-opacity" />
        </button>
      ),
    },
    {
      key: "source",
      header: "Order Channel / Source",
      sortable: true,
      hiddenBelow: "md",
      render: (so) => (
        <div className="flex flex-col gap-1">
          <ChannelBadge
            source={so.source}
            platform={so.platform}
            storeName={so.storeName || so.posBranch}
            externalId={so.externalOrderId || so.quotationRef}
          />
        </div>
      ),
    },
    {
      key: "customerName",
      header: "Customer / Buyer",
      sortable: true,
      render: (so) => (
        <div>
          <span className="text-xs font-semibold text-foreground block">{so.customerName}</span>
          {so.customerPoNumber && (
            <div className="flex items-center gap-1 mt-0.5">
              <span className="inline-block px-1.5 py-0.2 rounded bg-blue-50 text-brand-primary text-[10px] font-mono border border-blue-200">
                PO Pembeli: {so.customerPoNumber}
              </span>
              {so.customerPoAttachment && (
                canSeePrices ? (
                  <button
                    type="button"
                    title="Unduh Lampiran Dokumen"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDownloadAttachment(so);
                    }}
                    className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-[10px] font-medium border border-emerald-200 transition-colors"
                  >
                    <Paperclip className="h-3 w-3" />
                    <span>File</span>
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 text-[10px] font-medium border border-slate-200" title="Akses unduh dibatasi untuk authorized role">
                    <Paperclip className="h-3 w-3" />
                    <span>Terlampir</span>
                  </span>
                )
              )}
            </div>
          )}
          {!so.customerPoNumber && so.customerPoAttachment && (
            <div className="mt-0.5">
              {canSeePrices ? (
                <button
                  type="button"
                  title="Unduh Lampiran Dokumen"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDownloadAttachment(so);
                  }}
                  className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-[10px] font-medium border border-emerald-200 transition-colors"
                >
                  <Paperclip className="h-3 w-3" />
                  <span>Lampiran PO</span>
                </button>
              ) : (
                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 text-[10px] font-medium border border-slate-200" title="Akses unduh dibatasi untuk authorized role">
                  <Paperclip className="h-3 w-3" />
                  <span>Lampiran PO</span>
                </span>
              )}
            </div>
          )}
          {so.shippingCourier && (
            <span className="text-[11px] text-muted-foreground flex items-center gap-1 mt-0.5">
              <Truck className="h-3 w-3" /> {so.shippingCourier}
            </span>
          )}
        </div>
      ),
    },
    {
      key: "orderDate",
      header: "Order Date",
      sortable: true,
      hiddenBelow: "md",
      render: (so) => <span className="text-xs text-muted-foreground">{so.orderDate}</span>,
    },
    {
      key: "totalAmount",
      header: "Total Amount",
      align: "right",
      sortable: true,
      render: (so) => {
        if (!canViewPrices("sales")) {
          return <span className="text-xs text-muted-foreground">—</span>;
        }
        return <MoneyDisplay amount={so.totalAmount} currency={so.currency || "IDR"} highlight className="text-xs font-bold" />;
      },
    },
    {
      key: "paymentTerms",
      header: "Termin (TOP)",
      hiddenBelow: "lg",
      render: (so) => (
        <span className="text-xs text-foreground font-medium">{so.paymentTerms || "-"}</span>
      ),
    },
    withApprovalBy("sales_order", {
      key: "status",
      header: "Status & DP",
      render: (so) => {
        const pct = so.dpPercent !== undefined ? so.dpPercent : (so.dpPaid ? 50 : 0);
        return (
          <div className="flex flex-col gap-1 items-start">
            <StatusBadge status={so.status} />
            {pct === 0 ? (
              <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[9px] font-medium border border-slate-300">
                Tanpa DP (0%)
              </span>
            ) : so.dpPaid ? (
              <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[9px] font-bold border border-emerald-300">
                DP {pct}% Lunas {so.dpAmount ? `(${formatCurrency(Math.round(so.dpAmount), so.currency)})` : ""}
              </span>
            ) : (
              <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[9px] font-bold border border-amber-300">
                Menunggu DP {pct}% {so.dpAmount ? `(${formatCurrency(Math.round(so.dpAmount), so.currency)})` : ""}
              </span>
            )}
            {so.invoiceDocAttachment ? (
              <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-800 text-[9px] font-bold border border-blue-200 flex items-center gap-1">
                <FileCheck className="h-2.5 w-2.5 text-blue-600" />
                {so.invoiceDocType === "PO_MASUK" ? "PO Masuk" : so.invoiceDocType === "PI_KELUAR" ? "PI Keluar" : (so.invoiceDocType || "PO Masuk / PI Keluar")} Terlampir
              </span>
            ) : so.customerPoAttachment ? (
              <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-800 text-[9px] font-bold border border-blue-200 flex items-center gap-1">
                <FileCheck className="h-2.5 w-2.5 text-blue-600" />
                PO Pembeli Terlampir
              </span>
            ) : (so.status === "confirmed" || so.status === "approved") && !so.dpPaid ? (
              <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 text-[9px] font-bold border border-amber-300 flex items-center gap-1">
                <AlertTriangle className="h-2.5 w-2.5 text-amber-600" />
                Upload PO Masuk / PI Keluar
              </span>
            ) : null}
          </div>
        );
      },
    }),
    createdByColumn<SalesOrder>(),
    {
      key: "id",
      header: "Aksi",
      align: "right",
      render: (so) => {
        const normStatus = (so.status || "").toLowerCase();
        const isDraft = normStatus === "draft";
        const isRevised = normStatus === "revised";
        const isRejected = normStatus === "rejected";
        const isApproved = normStatus === "approved" || normStatus === "confirmed";
        const isPending = normStatus === "pending_approval";
        const canAct =
          isPending &&
          !isOwn(so.createdByEmail) &&
          canUserApprove(
            currentUser?.role,
            currentUser?.email,
            so.createdByEmail,
            activeApprovals[so.id],
            so.status,
            { roleName, roleNames, roleId: currentUser?.roleId, roleIds, mayApproveModule: mayApprove }
          );

        return (
          <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
            <Button
              size="icon"
              variant="ghost"
              className="h-7 w-7 text-muted-foreground hover:text-brand-primary"
              title="Lihat Detail & Timeline"
              onClick={() => setSelectedOrder(so)}
            >
              <Eye className="h-4 w-4" />
            </Button>

            {(so.status === "confirmed" || so.status === "approved") && !so.invoiceDocAttachment && !so.customerPoAttachment && (
              <Button
                size="sm"
                variant="outline"
                className="h-7 gap-1 text-[11px] font-semibold text-amber-700 bg-amber-50/70 border-amber-300 hover:bg-amber-100"
                title="Upload dokumen PO Masuk atau PI Keluar untuk syarat pengadaan"
                onClick={() => openPostApprovalUpload(so)}
              >
                <Upload className="h-3 w-3" /> Upload Dokumen
              </Button>
            )}

            {!so.dpPaid && !["rejected", "cancelled"].includes(so.status) && (
              <Button
                size="sm"
                variant="outline"
                className="h-7 gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50/70 border-emerald-300 hover:bg-emerald-100"
                title="Tandai pembayaran uang muka (DP) customer telah diterima"
                onClick={() => handleMarkDpReceived(so)}
              >
                <CheckCircle2 className="h-3 w-3" /> Terima DP
              </Button>
            )}

            {(isDraft || isRevised || isRejected) && so.editable && (
              <Button
                size="icon"
                variant="ghost"
                className="h-7 w-7 text-muted-foreground hover:text-foreground"
                title={isRejected ? "Revisi SO Ditolak" : isRevised ? "Edit Revisi SO" : "Edit Draft SO"}
                onClick={() => handleOpenEditOrder(so)}
              >
                <Edit className="h-4 w-4" />
              </Button>
            )}
            {(isDraft || isRevised) && so.editable && (
              <Button
                size="sm"
                variant="outline"
                className="h-7 gap-1 text-[11px] font-semibold text-brand-primary border-brand-primary/30 hover:bg-brand-tint"
                title="Kirim untuk Approval Atasan"
                onClick={() => handleSendForApproval(so)}
              >
                <Send className="h-3 w-3" /> Kirim
              </Button>
            )}
            {isApproved && isOwner && so.editable && (
              <Button
                size="icon"
                variant="ghost"
                className="h-7 w-7 text-amber-700 hover:bg-amber-50"
                title="Edit SO (Khusus Owner)"
                onClick={() => handleOpenEditOrder(so)}
              >
                <Edit className="h-4 w-4" />
              </Button>
            )}

            {(normStatus === "draft" || normStatus === "rejected") && (
              <Button
                size="icon"
                variant="ghost"
                title="Hapus Sales Order"
                disabled={actingId === so.id}
                onClick={() => handleDeleteOrder(so)}
                className="h-7 w-7 text-rose-600 hover:bg-rose-50 hover:text-rose-700"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            )}

            {canAct && (
              <>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={actingId === so.id}
                  onClick={() => handleRejectOrder(so)}
                  className="h-7 gap-1 text-[11px] font-bold border-rose-300 text-rose-700 hover:bg-rose-50"
                >
                  <X className="h-3 w-3" /> Tolak
                </Button>
                <Button
                  size="sm"
                  variant="gradient"
                  disabled={actingId === so.id}
                  onClick={() => handleApproveOrder(so)}
                  className="h-7 gap-1 text-[11px] font-bold"
                >
                  <Check className="h-3 w-3" /> Setujui
                </Button>
              </>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pesanan Penjualan"
        description="Pemrosesan pesanan terpadu dari marketplace, POS, penawaran yang disetujui, dan input manual."
      >
        <Button
          variant="outline"
          size="sm"
          onClick={handleSyncMarketplace}
          disabled={isSyncing}
          className="h-9 gap-1.5 text-xs border-brand-primary/30 text-brand-primary hover:bg-brand-tint hover:text-brand-indigo"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? "animate-spin" : ""}`} />
          {isSyncing ? "Syncing Marketplaces..." : "Sync Marketplace APIs"}
        </Button>
        <Button variant="outline" size="sm" className="h-9 gap-1.5 text-xs" onClick={handleExportOrders}>
          <Download className="h-3.5 w-3.5" /> Export Orders
        </Button>
        {canCreateSales && (
          <Button
            variant="gradient"
            size="sm"
            className="h-9 gap-1.5 text-xs font-semibold"
            onClick={() => { resetCustomerOptions(); setSelectedSourceKey(""); setWarehouseStock(null); setIsCreateOpen(true); }}
          >
            <Plus className="h-3.5 w-3.5" /> Create Sales Order
          </Button>
        )}
      </PageHeader>

      {syncSuccessMessage && (
        <div className="p-3 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-semibold flex items-center gap-2 animate-in fade-in slide-in-from-top-1">
          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
          <span>{syncSuccessMessage}</span>
        </div>
      )}

      {/* Omnichannel Channel Metric Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-border shadow-xs hover:border-brand-primary/40 transition-all">
          <CardContent className="p-4 flex items-center justify-between">
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground font-medium">All Omnichannel Revenue</p>
              {canSeePrices ? <MoneyDisplay amount={metrics.totalRev} className="text-lg font-bold text-brand-dark" /> : <span className="text-lg font-bold text-brand-dark">—</span>}
              <p className="text-[11px] text-muted-foreground">{metrics.totalCount} Confirmed Orders</p>
            </div>
            <div className="h-10 w-10 rounded-xl bg-brand-tint text-brand-primary flex items-center justify-center">
              <TrendingUp className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-border shadow-xs hover:border-orange-300 transition-all">
          <CardContent className="p-4 flex items-center justify-between">
            <div className="space-y-1">
              <p className="text-xs text-orange-700 font-medium">Marketplace E-Commerce</p>
              {canSeePrices ? <MoneyDisplay amount={metrics.marketplaceRev} className="text-lg font-bold text-orange-950" /> : <span className="text-lg font-bold text-orange-950">—</span>}
              <p className="text-[11px] text-orange-600 font-medium">
                {metrics.marketplaceCount} Orders (TikTok / Shopee / Blibli / Lazada)
              </p>
            </div>
            <div className="h-10 w-10 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center">
              <ShoppingBag className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-border shadow-xs hover:border-blue-300 transition-all">
          <CardContent className="p-4 flex items-center justify-between">
            <div className="space-y-1">
              <p className="text-xs text-blue-700 font-medium">POS Retail Outlets</p>
              {canSeePrices ? <MoneyDisplay amount={metrics.posRev} className="text-lg font-bold text-blue-950" /> : <span className="text-lg font-bold text-blue-950">—</span>}
              <p className="text-[11px] text-blue-600 font-medium">
                {metrics.posCount} Direct POS Transactions
              </p>
            </div>
            <div className="h-10 w-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <Store className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-border shadow-xs hover:border-emerald-300 transition-all">
          <CardContent className="p-4 flex items-center justify-between">
            <div className="space-y-1">
              <p className="text-xs text-emerald-700 font-medium">B2B Quotations & Direct</p>
              {canSeePrices ? <MoneyDisplay amount={metrics.b2bRev} className="text-lg font-bold text-emerald-950" /> : <span className="text-lg font-bold text-emerald-950">—</span>}
              <p className="text-[11px] text-emerald-600 font-medium">
                {metrics.b2bCount} Commercial Contract Orders
              </p>
            </div>
            <div className="h-10 w-10 rounded-xl bg-emerald-50 text-brand-indigo flex items-center justify-center">
              <FileText className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Channel Switcher Tabs */}
      <div className="flex items-center gap-1.5 border-b border-border pb-1 overflow-x-auto">
        {[
          { id: "all", label: "All Channels", icon: TrendingUp },
          { id: "marketplace", label: "Marketplace (TikTok / Shopee / Blibli / Lazada)", icon: ShoppingBag },
          { id: "pos", label: "POS Retail Stores", icon: Store },
          { id: "quotation", label: "Quotation Conversions", icon: FileText },
          { id: "manual", label: "Manual Direct Entry", icon: PenTool },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = selectedChannel === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSelectedChannel(tab.id)}
              className={`flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                isActive
                  ? "bg-brand-primary text-white shadow-xs"
                  : "text-muted-foreground hover:text-foreground hover:bg-slate-100"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Status Quick Filter Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto py-0.5">
        <span className="text-xs font-semibold text-muted-foreground mr-1">Filter Status:</span>
        {[
          { id: "all", label: "Semua Status", count: statusCounts.all },
          { id: "draft", label: "Draft", count: statusCounts.draft },
          { id: "revised", label: "Revised", count: statusCounts.revised },
          { id: "pending_approval", label: "Menunggu Approval", count: statusCounts.pending_approval },
          { id: "approved", label: "Disetujui (Approved)", count: statusCounts.approved },
          { id: "rejected", label: "Ditolak (Rejected)", count: statusCounts.rejected, alert: true },
        ].map((pill) => {
          const isActive = selectedStatusFilter === pill.id;
          return (
            <button
              key={pill.id}
              type="button"
              onClick={() => setSelectedStatusFilter(pill.id)}
              className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-full border transition-all cursor-pointer whitespace-nowrap ${
                isActive
                  ? pill.alert
                    ? "bg-rose-600 text-white border-rose-600 shadow-xs font-semibold"
                    : "bg-slate-900 text-white border-slate-900 shadow-xs font-semibold"
                  : pill.alert && pill.count > 0
                  ? "bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100 font-medium"
                  : "bg-background text-muted-foreground border-border hover:bg-slate-50 hover:text-foreground"
              }`}
            >
              <span>{pill.label}</span>
              <span
                className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                  isActive
                    ? "bg-white/20 text-white"
                    : pill.alert && pill.count > 0
                    ? "bg-rose-200 text-rose-800"
                    : "bg-slate-100 text-slate-600"
                }`}
              >
                {pill.count}
              </span>
            </button>
          );
        })}
        <select
          aria-label="Filter jenis penjualan"
          value={saleTypeFilter}
          onChange={(e) => setSaleTypeFilter(e.target.value as "" | "local" | "export")}
          className="ml-auto h-8 rounded-full border border-border bg-white px-3 text-xs text-foreground shadow-xs"
        >
          <option value="">Semua (Lokal &amp; Ekspor)</option>
          <option value="local">Lokal</option>
          <option value="export">Ekspor</option>
        </select>
      </div>

      {/* Main Data Table */}
      {loadError && (
          <div role="alert" className="m-3 px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
            {loadError}
          </div>
        )}
        <DataTable
        columns={columns}
        data={filteredOrders}
        searchKey="orderNumber"
        searchPlaceholder="Search order no, customer, or marketplace ID..."
        onRowClick={(item) => setSelectedOrder(item)}
      />

      {/* Order Source Detail Dialog */}
      <GlobalModal
        open={!!selectedOrder}
        onOpenChange={(open) => !open && setSelectedOrder(null)}
        size="3xl"
        contentClassName="grid-cols-[minmax(0,1fr)]"
        header={
          selectedOrder ? (
            <GlobalModalHeader>
              <div className="flex items-center justify-between pr-6">
                <div>
                  <GlobalModalTitle className="text-lg font-bold flex items-center gap-2">
                    <span>{selectedOrder.orderNumber}</span>
                    <StatusBadge status={selectedOrder.status} />
                  </GlobalModalTitle>
                  <GlobalModalDescription className="text-xs pt-0.5">
                    Created on {selectedOrder.orderDate}
                  </GlobalModalDescription>
                </div>
                <ChannelBadge
                  source={selectedOrder.source}
                  platform={selectedOrder.platform}
                  storeName={selectedOrder.storeName || selectedOrder.posBranch}
                />
              </div>
            </GlobalModalHeader>
          ) : (
            <GlobalModalTitle className="sr-only">Detail Sales Order</GlobalModalTitle>
          )
        }
      >
        {selectedOrder && (
          <>

            <div className="space-y-4 pt-2">
              {/* Channel Specific Origin Meta Box */}
              <div className="rounded-xl border border-border bg-slate-50/70 p-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-foreground border-b border-border/60 pb-2">
                  <span className="flex items-center gap-1.5">
                    <Building2 className="h-4 w-4 text-brand-primary" />
                    Channel Origin Information
                  </span>
                  <span className="uppercase text-[10px] font-mono tracking-wider px-2 py-0.5 bg-white border border-border rounded">
                    Source: {selectedOrder.source}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs pt-1">
                  {selectedOrder.source === "marketplace" && (
                    <>
                      <div>
                        <span className="text-muted-foreground text-[11px] block">Marketplace</span>
                        <span className="font-semibold capitalize text-foreground">
                          {selectedOrder.platform}
                        </span>
                      </div>
                      <div>
                        <span className="text-muted-foreground text-[11px] block">External Order ID</span>
                        <span className="font-mono font-semibold text-brand-primary">
                          {selectedOrder.externalOrderId}
                        </span>
                      </div>
                      <div>
                        <span className="text-muted-foreground text-[11px] block">Store Account</span>
                        <span className="font-semibold text-foreground">{selectedOrder.storeName}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground text-[11px] block">Logistics Courier</span>
                        <span className="font-semibold text-foreground">{selectedOrder.shippingCourier}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground text-[11px] block">Airwaybill / Resi</span>
                        <span className="font-mono font-semibold text-foreground">
                          {selectedOrder.trackingNumber || "Pending Booking"}
                        </span>
                      </div>
                      <div>
                        <span className="text-muted-foreground text-[11px] block">Settlement Method</span>
                        <span className="font-semibold text-emerald-700">{selectedOrder.paymentTerms}</span>
                      </div>
                    </>
                  )}

                  {selectedOrder.source === "quotation" && (
                    <>
                      <div>
                        <span className="text-muted-foreground text-[11px] block">Quotation Reference</span>
                        <span className="font-mono font-semibold text-brand-indigo">
                          {selectedOrder.quotationRef}
                        </span>
                      </div>
                      <div>
                        <span className="text-muted-foreground text-[11px] block">Customer Entity</span>
                        <span className="font-semibold text-foreground">{selectedOrder.customerName}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground text-[11px] block">Payment Terms</span>
                        <span className="font-semibold text-foreground">{selectedOrder.paymentTerms}</span>
                      </div>
                    </>
                  )}

                  {selectedOrder.source === "pos" && (
                    <>
                      <div>
                        <span className="text-muted-foreground text-[11px] block">Retail Branch</span>
                        <span className="font-semibold text-foreground">{selectedOrder.posBranch}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground text-[11px] block">Cashier / Register</span>
                        <span className="font-semibold text-foreground">{selectedOrder.posCashier}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground text-[11px] block">Payment Gateway</span>
                        <span className="font-semibold text-foreground">{selectedOrder.paymentTerms}</span>
                      </div>
                    </>
                  )}

                  {selectedOrder.source === "manual" && (
                    <>
                      <div>
                        <span className="text-muted-foreground text-[11px] block">Input Method</span>
                        <span className="font-semibold text-foreground">Direct Backoffice Admin</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground text-[11px] block">Customer Account</span>
                        <span className="font-semibold text-foreground">{selectedOrder.customerName}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground text-[11px] block">Payment Terms</span>
                        <span className="font-semibold text-foreground">{selectedOrder.paymentTerms}</span>
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Additional Document & DP Meta */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs p-3 rounded-xl border border-border bg-slate-50/70">
                <div>
                  <span className="text-muted-foreground text-[11px] block">Customer PO</span>
                  <span className="font-mono font-semibold text-foreground">
                    {selectedOrder.customerPoNumber || "-"}
                  </span>
                  {selectedOrder.customerPoAttachment && (
                    canSeePrices ? (
                      <button
                        type="button"
                        disabled={isDownloadingPoDoc}
                        onClick={() => handleDownloadAttachment(selectedOrder)}
                        className="inline-flex items-center gap-1 mt-1 text-[11px] font-medium text-brand-primary hover:underline hover:text-brand-primary/80 disabled:opacity-50"
                      >
                        {isDownloadingPoDoc ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Download className="h-3 w-3" />
                        )}
                        <span>Unduh Dokumen PO</span>
                      </button>
                    ) : (
                      <span className="text-[10px] text-slate-500 font-medium block mt-1">
                        Lampiran PO Terdaftar
                      </span>
                    )
                  )}
                </div>
                <div>
                  <span className="text-muted-foreground text-[11px] block">Pengiriman</span>
                  <span className="font-semibold text-foreground">
                    {selectedOrder.shippingCourier || "Standar"}
                  </span>
                  <span className="text-[10px] text-muted-foreground block whitespace-pre-line break-words">
                    {selectedOrder.shippingAddress || `Kirim: ${selectedOrder.deliveryDate}`}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground text-[11px] block">Ketentuan DP</span>
                  <span className="font-semibold text-foreground font-mono">
                    {selectedOrder.dpPercent != null ? `${selectedOrder.dpPercent}%` : selectedOrder.dpPaid ? "50%" : "0%"}
                  </span>
                  <span className="text-[10px] text-muted-foreground block">
                    {canSeePrices ? formatCurrency(selectedOrder.dpAmount || 0, selectedOrder.currency) : ""}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground text-[11px] block">Status Uang Muka</span>
                  {selectedOrder.dpPaid ? (
                    <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold inline-block mt-0.5">
                      DP Lunas
                    </span>
                  ) : (
                    <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold inline-block mt-0.5">
                      Belum Bayar DP
                    </span>
                  )}
                </div>
              </div>

              {/* CI / PI Invoice Document Box */}
              <div className="rounded-xl border border-border bg-slate-50/70 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between border-b border-border/60 pb-2">
                  <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                    <FileCheck className="h-4 w-4 text-brand-primary" />
                    Dokumen Pendukung: PO Masuk / PI Keluar
                  </span>
                  {selectedOrder.invoiceDocAttachment ? (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800">
                      {selectedOrder.invoiceDocType === "PO_MASUK" ? "PO Masuk" : selectedOrder.invoiceDocType === "PI_KELUAR" ? "PI Keluar" : (selectedOrder.invoiceDocType || "Dokumen")} Terlampir
                    </span>
                  ) : selectedOrder.customerPoAttachment || selectedOrder.dpPaid ? (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                      {selectedOrder.customerPoAttachment ? "PO Pembeli Terlampir" : "DP Sudah Diterima"}
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                      Belum Ada Dokumen / DP
                    </span>
                  )}
                </div>

                {selectedOrder.invoiceDocAttachment ? (
                  <div className="flex items-center justify-between p-2.5 rounded-lg border border-border bg-white text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText className="h-4 w-4 text-brand-primary shrink-0" />
                      <div className="min-w-0">
                        <span className="font-semibold text-foreground block truncate text-xs">
                          {selectedOrder.invoiceDocType === "PO_MASUK" ? "PO Masuk" : selectedOrder.invoiceDocType === "PI_KELUAR" ? "PI Keluar" : (selectedOrder.invoiceDocType || "Dokumen")}: {selectedOrder.invoiceDocNumber ? `Nomor ${selectedOrder.invoiceDocNumber}` : selectedOrder.invoiceDocAttachment.split("/").pop()}
                        </span>
                        <span className="text-[10px] text-muted-foreground block">
                          Tersimpan di Cloudflare R2
                        </span>
                      </div>
                    </div>
                    {canSeePrices ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7 text-[11px] gap-1 px-2.5 text-brand-primary border-brand-primary/40 hover:bg-brand-tint"
                        onClick={() => handleDownloadInvoiceAttachment(selectedOrder)}
                      >
                        <Download className="h-3 w-3" /> Unduh Dokumen
                      </Button>
                    ) : (
                      <span className="text-[11px] text-slate-500 font-medium">Akses Dokumen Dibatasi</span>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-2.5 rounded-lg border border-amber-200 bg-amber-50/70 text-xs gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
                      <span className="text-[11px] text-amber-900">
                        Dokumen PO Masuk / PI Keluar wajib diunggah dan/atau DP diterima sebelum Sales Order dapat digunakan untuk pengadaan barang di PR.
                      </span>
                    </div>
                    {(selectedOrder.status === "confirmed" || selectedOrder.status === "approved") && (
                      <Button
                        type="button"
                        size="sm"
                        variant="gradient"
                        className="h-7 text-[11px] gap-1 px-2.5 shrink-0"
                        onClick={() => openPostApprovalUpload(selectedOrder)}
                      >
                        <Upload className="h-3 w-3" /> Upload PO Masuk / PI Keluar
                      </Button>
                    )}
                  </div>
                )}
              </div>

              {/* Document Preview Box (When customerPoAttachment exists) */}
              {selectedOrder.customerPoAttachment && (
                canSeePrices ? (
                <div className="rounded-xl border border-border bg-slate-50/70 p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-2">
                    <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                      <FileText className="h-4 w-4 text-brand-primary" />
                      Preview Dokumen Lampiran PO (Cloudflare R2)
                    </span>
                    <div className="flex items-center gap-1.5">
                      {previewUrl && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-7 text-[11px] gap-1 px-2 text-foreground bg-white"
                          onClick={() => window.open(previewUrl, "_blank")}
                        >
                          <ExternalLink className="h-3 w-3" />
                          Buka di Tab Baru
                        </Button>
                      )}
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isDownloadingPoDoc}
                        className="h-7 text-[11px] gap-1 px-2 text-brand-primary border-brand-primary/30 hover:bg-brand-tint bg-white"
                        onClick={() => handleDownloadAttachment(selectedOrder)}
                      >
                        {isDownloadingPoDoc ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Download className="h-3 w-3" />
                        )}
                        Unduh File
                      </Button>
                    </div>
                  </div>

                  {previewLoading && (
                    <div className="flex flex-col items-center justify-center p-8 text-muted-foreground gap-2">
                      <Loader2 className="h-6 w-6 animate-spin text-brand-primary" />
                      <span className="text-xs font-medium">Memuat preview dokumen dari Cloudflare R2...</span>
                    </div>
                  )}

                  {previewError && (
                    <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between">
                      <span>{previewError}</span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-6 text-[11px] text-rose-800 hover:bg-rose-100"
                        onClick={() => handleDownloadAttachment(selectedOrder)}
                      >
                        Coba Unduh Langsung
                      </Button>
                    </div>
                  )}

                  {!previewLoading && !previewError && previewUrl && (
                    <div className="space-y-2">
                      {previewFileType === "image" && (
                        <div className="flex items-center justify-center bg-slate-900/5 rounded-lg border border-border p-3 overflow-hidden">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={previewUrl}
                            alt="Lampiran PO Customer"
                            className="max-h-96 w-auto object-contain rounded-md shadow-sm"
                          />
                        </div>
                      )}

                      {previewFileType === "pdf" && (
                        <div className="w-full rounded-lg border border-border overflow-hidden bg-white shadow-sm">
                          <iframe
                            src={previewUrl}
                            title="Preview Dokumen PO"
                            className="w-full h-[480px] border-0"
                          />
                        </div>
                      )}

                      {previewFileType === "other" && (
                        <div className="flex items-center justify-between p-3.5 rounded-lg border border-border bg-white text-xs">
                          <div className="flex items-center gap-2.5">
                            <FileSpreadsheet className="h-6 w-6 text-emerald-600 shrink-0" />
                            <div>
                              <span className="font-semibold text-foreground block">
                                {selectedOrder.customerPoAttachment.split("/").pop()}
                              </span>
                              <span className="text-[11px] text-muted-foreground">
                                Format dokumen ini (Excel/Word/Data) dapat dibuka setelah diunduh ke perangkat Anda.
                              </span>
                            </div>
                          </div>
                          <Button
                            type="button"
                            size="sm"
                            variant="gradient"
                            onClick={() => handleDownloadAttachment(selectedOrder)}
                            className="h-7 text-xs shrink-0"
                          >
                            <Download className="h-3.5 w-3.5 mr-1" /> Unduh Dokumen
                          </Button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
                ) : (
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 flex items-center justify-between text-xs">
                    <span className="text-muted-foreground flex items-center gap-1.5 font-medium">
                      <FileText className="h-4 w-4 text-slate-400" />
                      Lampiran Dokumen PO Pembeli tersimpan secara aman di Cloudflare R2
                    </span>
                    <span className="text-[11px] text-slate-500 font-semibold bg-slate-200/60 px-2 py-0.5 rounded">
                      Konfidensial
                    </span>
                  </div>
                )
              )}

              {/* Kesiapan, DP, PPN, penolakan, revisi */}
              {selectedOrder.source !== "marketplace" && selectedOrder.source !== "pos" && (
                <div className="space-y-2 rounded-xl border border-border p-3 bg-slate-50/60 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <label className="space-y-1">
                      <span className="text-muted-foreground text-[11px] block">Ketersediaan Kemasan</span>
                      <select disabled={isUpdatingReadiness} value={selectedOrder.packagingAvailability || "pending"} onChange={(e) => patchOrder(selectedOrder, { packagingAvailability: e.target.value as PackagingAvailability })} className="h-8 w-full rounded-lg border border-border bg-white px-2 text-xs">
                        <option value="pending">Belum dicek</option><option value="available">Tersedia</option><option value="partial">Sebagian</option><option value="unavailable">Tidak tersedia</option>
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-muted-foreground text-[11px] block">COA</span>
                      <select disabled={isUpdatingReadiness} value={selectedOrder.coaStatus || "pending"} onChange={(e) => patchOrder(selectedOrder, { coaStatus: e.target.value as CoaStatus })} className="h-8 w-full rounded-lg border border-border bg-white px-2 text-xs">
                        <option value="pending">Menunggu</option><option value="ready">Siap</option><option value="not_required">Tidak diperlukan</option>
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-muted-foreground text-[11px] block">Status Produksi</span>
                      <select disabled={isUpdatingReadiness} value={selectedOrder.productionStatus || "not_started"} onChange={(e) => patchOrder(selectedOrder, { productionStatus: e.target.value as ProductionStatus })} className="h-8 w-full rounded-lg border border-border bg-white px-2 text-xs">
                        <option value="not_started">Belum mulai</option><option value="in_production">Sedang produksi</option><option value="completed">Selesai</option>
                      </select>
                    </label>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <span className={selectedOrder.vatExempt ? "px-1.5 py-0.5 rounded bg-sky-100 text-sky-800 text-[10px] font-bold" : "px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-bold"}>
                      {selectedOrder.vatExempt ? "PPN nonaktif (ekspor)" : `PPN ${selectedOrder.vatRate ?? 12}%`}
                    </span>
                    {!selectedOrder.dpPaid && !["rejected", "cancelled"].includes(selectedOrder.status) && (
                      <Button type="button" size="sm" variant="outline" className="h-7 text-[11px]" disabled={isUpdatingReadiness} onClick={() => handleMarkDpReceived(selectedOrder)}>
                        Tandai DP Diterima
                      </Button>
                    )}
                  </div>
                  {selectedOrder.status === "rejected" && (
                    <div className="rounded-lg border border-rose-200 bg-rose-50 p-2 text-rose-800">
                      <strong>Ditolak</strong>{selectedOrder.rejectedBy ? ` oleh ${selectedOrder.rejectedBy}` : ""}: {selectedOrder.rejectionReason || "tanpa alasan tercatat"}
                      <span className="block text-[10px] text-rose-700/80">Data penolakan tetap tersimpan untuk dianalisis. Perbaiki lewat Edit, atau buat SO baru.</span>
                    </div>
                  )}
                  {revisions.filter((r) => r.salesOrderId === selectedOrder.id).length > 0 && (
                    <div>
                      <div className="font-semibold text-foreground mb-1">Riwayat Revisi ({revisions.filter((r) => r.salesOrderId === selectedOrder.id).length})</div>
                      <ul className="space-y-1">
                        {revisions.filter((r) => r.salesOrderId === selectedOrder.id).map((r) => (
                          <li key={r.id} className="rounded border border-border bg-white p-2">
                            <span className="font-mono font-semibold">Rev {r.revision}</span> · {r.changedBy || "-"} · total sebelumnya {formatCurrency(r.totalAmount, selectedOrder.currency)}
                            {r.reason && <span className="block text-muted-foreground">Alasan: {r.reason}</span>}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {/* Items Line Table */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-foreground">Ordered Line Items</h4>
                  {(() => {
                    const totalOrderWeight = selectedOrder.items.reduce((sum, item) => {
                      const p = allProducts.find((pr) => pr.id === item.productId || pr.sku === item.sku);
                      const w = p ? getProductWeightKg(p) : extractUnitWeightKg(item.name);
                      return sum + (w ? item.qty * w : 0);
                    }, 0);
                    if (totalOrderWeight <= 0) return null;
                    return (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-semibold">
                        <Scale className="h-3 w-3" />
                        Total Berat: {totalOrderWeight.toLocaleString("id-ID", { maximumFractionDigits: 3 })} kg
                      </span>
                    );
                  })()}
                </div>
                <div className="rounded-xl border border-border overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-50 text-muted-foreground border-b border-border">
                      <tr>
                        <th className="py-2 px-3 text-left font-semibold">SKU & Item Name</th>
                        <th className="py-2 px-3 text-center font-semibold w-24">Qty</th>
                        <th className="py-2 px-3 text-center font-semibold w-20">Satuan</th>
                        <th className="py-2 px-3 text-center font-semibold">Berat Kemasan</th>
                        {canSeePrices && <th className="py-2 px-3 text-right font-semibold">Unit Price</th>}
                        {canSeePrices && <th className="py-2 px-3 text-right font-semibold">Subtotal</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {selectedOrder.items.map((item, idx) => {
                        const matchedProduct = allProducts.find((p) => p.id === item.productId || p.sku === item.sku);
                        const unitKg = matchedProduct ? getProductWeightKg(matchedProduct) : extractUnitWeightKg(item.name);
                        const totalItemWeight = unitKg ? item.qty * unitKg : null;

                        return (
                          <tr key={idx}>
                            <td className="py-2 px-3">
                              <span className="font-mono font-bold text-brand-primary block">
                                {item.sku}
                              </span>
                              <span className="text-foreground">{item.name}</span>
                            </td>
                            <td className="py-2 px-3 text-center font-semibold font-mono">
                              {item.qty.toLocaleString("id-ID")}
                            </td>
                            <td className="py-2 px-3 text-center text-muted-foreground">
                              {item.unit || matchedProduct?.unit || "Unit"}
                            </td>
                            <td className="py-2 px-3 text-center">
                              {unitKg && totalItemWeight ? (
                                <div className="inline-flex flex-col items-center">
                                  <span className="font-semibold text-foreground">
                                    {totalItemWeight.toLocaleString("id-ID", { maximumFractionDigits: 3 })} kg
                                  </span>
                                  <span className="text-[10px] text-muted-foreground">
                                    ({unitKg} kg/unit)
                                  </span>
                                </div>
                              ) : (
                                <span className="text-muted-foreground text-[11px]">—</span>
                              )}
                            </td>
                            {canSeePrices && (
                              <td className="py-2 px-3 text-right text-muted-foreground">
                                <MoneyDisplay amount={item.unitPrice} currency={selectedOrder.currency || "IDR"} />
                              </td>
                            )}
                            {canSeePrices && (
                              <td className="py-2 px-3 text-right font-bold text-foreground">
                                <MoneyDisplay amount={item.subtotal} currency={selectedOrder.currency || "IDR"} />
                              </td>
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Total Summary Footer */}
              <div className="flex items-center justify-between pt-2 border-t border-border">
                <span className="text-xs text-muted-foreground">
                  Fulfilled via:{" "}
                  <strong className="text-foreground">
                    {selectedOrder.shippingCourier || "Internal Fleet"}
                  </strong>
                </span>
                {canSeePrices && (
                  <div className="text-right">
                    <span className="text-xs text-muted-foreground block">Order Grand Total:</span>
                    <MoneyDisplay
                      amount={selectedOrder.totalAmount}
                      currency={selectedOrder.currency || "IDR"}
                      highlight
                      className="text-base font-bold"
                    />
                  </div>
                )}
              </div>
              {/* Interactive Timeline & Hierarchy Status */}
              <ApprovalTimeline
                documentType="sales_order"
                documentId={selectedOrder.id}
                creatorName={selectedOrder.createdByEmail}
                createdAt={selectedOrder.orderDate}
                currentStatus={selectedOrder.status}
                onRequestLoaded={(req) => {
                  if (req) {
                    setActiveApprovals((prev) => ({ ...prev, [selectedOrder.id]: req }));
                  }
                }}
              />

              {readyToShipError && <div role="alert" className="text-xs text-rose-700">{readyToShipError}</div>}
              
              <GlobalModalFooter className="flex flex-wrap items-center justify-between gap-2 sm:justify-between">
                <Button type="button" variant="outline" size="sm" onClick={() => setSelectedOrder(null)}>
                  Tutup
                </Button>

                <div className="flex flex-wrap items-center gap-2">
                  {!selectedOrder.dpPaid && !["rejected", "cancelled"].includes(selectedOrder.status) && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="text-emerald-700 bg-emerald-50 border-emerald-300 hover:bg-emerald-100"
                      disabled={isUpdatingReadiness}
                      onClick={() => handleMarkDpReceived(selectedOrder)}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 mr-1" /> Tandai DP Diterima
                    </Button>
                  )}

                  {/* Draft, Revised, or Rejected Actions */}
                  {["draft", "revised", "rejected"].includes((selectedOrder.status || "").toLowerCase()) && selectedOrder.editable && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleOpenEditOrder(selectedOrder)}
                    >
                      <Edit className="h-3.5 w-3.5 mr-1" />
                      {(selectedOrder.status || "").toLowerCase() === "rejected"
                        ? "Revisi Sales Order"
                        : (selectedOrder.status || "").toLowerCase() === "revised"
                        ? "Edit Revisi"
                        : "Edit Sales Order"}
                    </Button>
                  )}
                  {["draft", "revised"].includes((selectedOrder.status || "").toLowerCase()) && selectedOrder.editable && (
                    <Button
                      type="button"
                      variant="gradient"
                      size="sm"
                      onClick={() => handleSendForApproval(selectedOrder)}
                    >
                      <Send className="h-3.5 w-3.5 mr-1" /> Kirim untuk Approval
                    </Button>
                  )}
                  {["approved", "confirmed"].includes((selectedOrder.status || "").toLowerCase()) && isOwner && selectedOrder.editable && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="border-amber-300 text-amber-800 hover:bg-amber-50"
                      onClick={() => handleOpenEditOrder(selectedOrder)}
                    >
                      <Edit className="h-3.5 w-3.5 mr-1" /> Edit SO (Owner)
                    </Button>
                  )}

                  {/* Approval Actions in Detail */}
                  {selectedOrder.status === "pending_approval" &&
                    !isOwn(selectedOrder.createdByEmail) &&
                    canUserApprove(
                      currentUser?.role,
                      currentUser?.email,
                      selectedOrder.createdByEmail,
                      activeApprovals[selectedOrder.id],
                      selectedOrder.status,
                      { roleName, roleNames, roleId: currentUser?.roleId, roleIds, mayApproveModule: mayApprove }
                    ) && (
                      <>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={actingId === selectedOrder.id}
                          className="border-rose-300 text-rose-700 hover:bg-rose-50 font-bold"
                          onClick={() => handleRejectOrder(selectedOrder)}
                        >
                          <X className="h-3.5 w-3.5 mr-1" /> Tolak
                        </Button>
                        <Button
                          type="button"
                          variant="gradient"
                          size="sm"
                          disabled={actingId === selectedOrder.id}
                          className="font-bold"
                          onClick={() => handleApproveOrder(selectedOrder)}
                        >
                          <Check className="h-3.5 w-3.5 mr-1" /> Setujui
                        </Button>
                      </>
                    )}

                  {["draft", "rejected"].includes((selectedOrder.status || "").toLowerCase()) && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={actingId === selectedOrder.id}
                      className="border-rose-200 text-rose-700 hover:bg-rose-50 gap-1"
                      onClick={() => handleDeleteOrder(selectedOrder)}
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Hapus
                    </Button>
                  )}
                  {["approved", "confirmed"].includes((selectedOrder.status || "").toLowerCase()) && selectedOrder.editable && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => { router.push("/sales/deliveries"); }}
                    >
                      Create Delivery
                    </Button>
                  )}
                  {(selectedOrder.status === "confirmed" || selectedOrder.status === "approved") && !selectedOrder.invoiceDocAttachment && !selectedOrder.customerPoAttachment && (
                    <Button
                      type="button"
                      variant="gradient"
                      size="sm"
                      className="gap-1 font-semibold"
                      onClick={() => openPostApprovalUpload(selectedOrder)}
                    >
                      <Upload className="h-3.5 w-3.5" />
                      Upload PO Masuk / PI Keluar
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={!isEligibleForPR(selectedOrder)}
                    title={
                      selectedOrder.status === "pending_approval"
                        ? "Menunggu Approval Manajemen terlebih dahulu"
                        : !selectedOrder.invoiceDocAttachment && !selectedOrder.customerPoAttachment && !selectedOrder.dpPaid
                        ? "Wajib upload dokumen PO Masuk / PI Keluar atau konfirmasi DP terlebih dahulu"
                        : "Buat PR Pengadaan untuk Sales Order ini"
                    }
                    className={`gap-1 font-semibold ${
                      isEligibleForPR(selectedOrder)
                        ? "border-brand-primary/30 text-brand-primary hover:bg-brand-tint"
                        : "opacity-50 cursor-not-allowed bg-slate-100 text-slate-400 border-slate-200"
                    }`}
                    onClick={() => {
                      if (!isEligibleForPR(selectedOrder)) return;
                      router.push(`/procurement/purchase-requests?fromSoId=${selectedOrder.id}&fromSoNo=${selectedOrder.orderNumber}`);
                    }}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Buat PR Pengadaan
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={!isEligibleForPR(selectedOrder)}
                    title={
                      selectedOrder.status === "pending_approval"
                        ? "Menunggu Approval Manajemen terlebih dahulu"
                        : !selectedOrder.invoiceDocAttachment && !selectedOrder.customerPoAttachment && !selectedOrder.dpPaid
                        ? "Wajib upload dokumen PO Masuk / PI Keluar atau konfirmasi DP terlebih dahulu"
                        : "Buat PO Langsung ke Supplier untuk Sales Order ini (Need PR = False)"
                    }
                    className={`gap-1 font-semibold ${
                      isEligibleForPR(selectedOrder)
                        ? "border-emerald-600/30 text-emerald-700 hover:bg-emerald-50"
                        : "opacity-50 cursor-not-allowed bg-slate-100 text-slate-400 border-slate-200"
                    }`}
                    onClick={() => {
                      if (!isEligibleForPR(selectedOrder)) return;
                      router.push(`/procurement/purchase-orders?fromSoId=${selectedOrder.id}&fromSoNo=${selectedOrder.orderNumber}`);
                    }}
                  >
                    <ShoppingBag className="h-3.5 w-3.5" />
                    Buat PO Langsung
                  </Button>
                  {selectedOrder.source === "marketplace" && (
                    <Button
                      type="button"
                      variant="gradient"
                      size="sm"
                      disabled={isMarkingReadyToShip === selectedOrder.id}
                      onClick={() => handleMarkReadyToShip(selectedOrder)}
                    >
                      {isMarkingReadyToShip === selectedOrder.id ? "Memproses..." : "Mark Ready to Ship (Pickup)"}
                    </Button>
                  )}
                </div>
              </GlobalModalFooter>
            </div>
          </>
        )}
      </GlobalModal>

      {/* Create Sales Order Dialog */}
      <GlobalModal
        open={isCreateOpen}
        onOpenChange={(open) => {
          setIsCreateOpen(open);
          if (!open) setSelectedSourceKey("");
        }}
        size="lg"
        contentClassName="grid-cols-[minmax(0,1fr)]"
        title="Create Sales Order"
      >
          <form onSubmit={handleCreateOrder} className="min-w-0 space-y-4">
            <div className="rounded-lg border border-sky-200 bg-sky-50/70 p-3 space-y-1.5">
              <label htmlFor="sales-order-source" className="text-xs font-semibold text-sky-900">
                Ambil Data dari PO Masuk / PI Keluar (Opsional)
              </label>
              <SearchSelect
                id="sales-order-source"
                value={selectedSourceKey}
                onChange={(e) => applySoSource(e.target.value)}
                className="flex h-9 w-full min-w-0 rounded-lg border border-sky-300 bg-white px-3 text-xs text-foreground shadow-xs"
              >
                <option value="">— Isi manual atau pilih PO Masuk / PI / SC —</option>
                {sourceCustomerPOs.map((po) => (
                  <option key={`po:${po.id}`} value={`po:${po.id}`}>
                    [PO Masuk] {po.poNumber || "(tanpa nomor)"} — {po.customerName} ({po.currency || "IDR"})
                  </option>
                ))}
                {sourceTradeDocs.map((doc) => (
                  <option key={`ti:${doc.id}`} value={`ti:${doc.id}`}>
                    [{doc.kind}] {doc.number} — {doc.customerName} ({doc.currency || "IDR"})
                  </option>
                ))}
              </SearchSelect>
              <p className="text-[10px] text-sky-800">
                Otomatis mengisi pelanggan, mata uang, TOP, alamat kirim, item, nomor dokumen, dan lampiran R2 bila ada.
              </p>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="sales-order-customer" className="text-xs font-medium text-foreground">Customer</label>
              <SearchableCustomerSelect
                customers={customers}
                loading={customersLoading}
                disabled={customersLoading || customersError || customers.length === 0}
                value={newCustomerId}
                placeholder={customersLoading ? "Memuat customer..." : "Pilih / cari customer dari master data..."}
                onChange={(c) => {
                  setNewCustomerId(c?.id || "");
                  const curr = c?.currencyCode || baseCurrencyCode;
                  setOrderCurrency(curr);
                  if (c) {
                    const nextSaleType: "local" | "export" =
                      c.saleType === "export" || (curr && curr.toUpperCase() !== "IDR")
                        ? "export"
                        : "local";
                    setSaleType(nextSaleType);
                    setApplyPpn(nextSaleType === "local");
                  }
                  if (c?.paymentTermId) {
                    setSelectedPaymentTermId(c.paymentTermId);
                    setSelectedPaymentTerm(c.paymentTermName || "");
                  } else if (c?.paymentTermName) {
                    setSelectedPaymentTerm(c.paymentTermName);
                    const matched = paymentTerms.find((p) => p.name === c.paymentTermName);
                    if (matched) setSelectedPaymentTermId(matched.id);
                  }
                  const def = c?.shippingAddresses?.find((a) => a.isDefault) || c?.shippingAddresses?.[0];
                  const text = def ? formatShipTo(def) : c ? formatOfficeAddress(c) : "";
                  setShippingAddress(text);
                  setSelectedShipAddrId("");
                }}
              />
              {customersError ? (
                <p role="alert" className="text-xs text-rose-600">
                  Gagal memuat master customer. <button type="button" className="underline" onClick={() => { resetCustomerOptions(); setCustomerReload((value) => value + 1); }}>Coba lagi</button>
                </p>
              ) : !customersLoading && customers.length === 0 ? (
                <p className="text-xs text-muted-foreground">Belum ada customer. Tambahkan di <a href="/master-data/customers" className="underline">Master Data Customer</a> terlebih dahulu.</p>
              ) : null}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-foreground">Term of Payment (TOP)</label>
                <SearchSelect
                  value={selectedPaymentTermId}
                  onChange={(e) => {
                    const pt = paymentTerms.find((p) => p.id === e.target.value);
                    setSelectedPaymentTermId(e.target.value);
                    setSelectedPaymentTerm(pt ? pt.name : "");
                  }}
                  className="flex h-10 w-full min-w-0 rounded-lg border border-border bg-white px-3 py-2 text-sm text-foreground shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/30"
                >
                  <option value="">-- Pilih TOP --</option>
                  {paymentTerms.map((pt) => (
                    <option key={pt.id} value={pt.id}>
                      {pt.name} ({pt.days} hari)
                    </option>
                  ))}
                </SearchSelect>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-foreground">Tarif Pajak (PPN)</label>
                <SearchSelect
                  value={selectedTaxRateId}
                  onChange={(e) => {
                    const tr = taxRates.find((t) => t.id === e.target.value);
                    setSelectedTaxRateId(e.target.value);
                    if (tr) setSelectedVatRate(tr.rate);
                  }}
                  className="flex h-10 w-full min-w-0 rounded-lg border border-border bg-white px-3 py-2 text-sm text-foreground shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/30"
                  disabled={!applyPpn}
                >
                  <option value="">-- Pilih Tarif Pajak --</option>
                  {taxRates.map((tr) => (
                    <option key={tr.id} value={tr.id}>
                      {tr.name} ({tr.rate}%)
                    </option>
                  ))}
                </SearchSelect>
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="sales-order-warehouse" className="text-xs font-medium text-foreground">Warehouse (stok akan dipotong dari sini)</label>
              <SearchSelect
                id="sales-order-warehouse"
                value={newWarehouseId}
                onChange={(e) => {
                  setNewWarehouseId(e.target.value);
                  setWarehouseStock(null);
                  setLineProductId("");
                  setLineQty("1");
                  setOrderLines([]);
                }}
                className="flex h-10 w-full min-w-0 rounded-lg border border-border bg-white px-3 py-2 text-sm text-foreground shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/30 focus-visible:border-brand-primary"
              >
                {warehouses.length === 0 && <option value="">Tidak ada gudang tersedia</option>}
                {warehouses.map((w) => (
                  <option key={w.id} value={w.id}>{w.name}</option>
                ))}
              </SearchSelect>
              <p className="text-xs text-muted-foreground">Mengganti gudang akan mengosongkan item pesanan.</p>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="sales-order-currency" className="text-xs font-medium text-foreground">Mata Uang (Currency)</label>
              <select
                id="sales-order-currency"
                value={orderCurrency}
                onChange={(e) => setOrderCurrency(e.target.value)}
                className="flex h-10 w-full min-w-0 rounded-lg border border-border bg-white px-3 py-2 text-sm text-foreground shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/30 focus-visible:border-brand-primary"
              >
                <CurrencyOptions value={orderCurrency} />
              </select>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-foreground">Item Pesanan</label>
                {(() => {
                  const totalKg = orderLines.reduce((sum, l) => {
                    const p = productMap.get(l.productId);
                    const w = getProductWeightKg(p);
                    return sum + (w ? l.quantity * w : 0);
                  }, 0);
                  if (totalKg <= 0) return null;
                  return (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                      <Scale className="h-3 w-3" /> Total Berat: {totalKg.toLocaleString("id-ID", { maximumFractionDigits: 3 })} kg
                    </span>
                  );
                })()}
              </div>

              <div className="rounded-lg border border-border overflow-x-auto">
                {orderLines.length === 0 ? (
                  <p className="text-xs text-muted-foreground text-center py-4 px-3">
                    Belum ada item. Pilih produk di bawah lalu klik &quot;Tambah&quot; — Anda bisa menambah lebih dari satu item.
                  </p>
                ) : (
                  <>
                    <table className="w-full text-xs">
                      <thead className="bg-slate-50 text-muted-foreground border-b border-border">
                        <tr>
                          <th className="py-2 px-3 text-left font-semibold">Produk & Spesifikasi</th>
                          <th className="py-2 px-3 text-center font-semibold w-28">Kuantitas</th>
                          <th className="py-2 px-3 text-center font-semibold w-24">Berat Total</th>
                          {canEditPrices && <th className="py-2 px-3 text-right font-semibold w-32">Harga Satuan</th>}
                          <th className="py-2 px-3 text-right font-semibold">Subtotal</th>
                          <th className="py-2 px-3 text-center font-semibold w-24">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {orderLines.map((l) => {
                          const product = productMap.get(l.productId);
                          const stockInfo = warehouseProducts.find((p) => p.id === l.productId);
                          const isLowStock = (stockInfo?.stock ?? 0) < l.quantity;
                          const unitKg = getProductWeightKg(product);
                          const lineWeight = unitKg ? l.quantity * unitKg : null;

                          return (
                            <tr key={l.productId}>
                              <td className="py-2 px-3">
                                <div>
                                  <span className="font-medium text-foreground block">{product?.name || l.productId}</span>
                                  <div className="flex items-center gap-1.5 mt-0.5">
                                    <span className="text-[10px] text-muted-foreground font-mono">SKU: {product?.sku || "-"}</span>
                                    {isLowStock && (
                                      <span className="px-1.5 py-0.2 rounded bg-amber-50 text-amber-700 text-[9px] font-medium border border-amber-200">
                                        Perlu PR/PO (Stok: {stockInfo?.stock ?? 0})
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </td>
                              <td className="py-2 px-3 text-center">
                                <div className="inline-flex items-center gap-1">
                                  <Input
                                    type="number"
                                    min={1}
                                    aria-label="Kuantitas"
                                    value={l.quantity}
                                    onChange={(e) => {
                                      const val = Math.max(1, Number(e.target.value) || 1);
                                      setOrderLines((prev) => prev.map((x) => (x.productId === l.productId ? { ...x, quantity: val } : x)));
                                    }}
                                    className="h-8 w-16 text-center text-xs font-semibold"
                                  />
                                  <span className="text-[11px] text-muted-foreground whitespace-nowrap font-medium">
                                    {product?.unit || "Unit"}
                                  </span>
                                </div>
                              </td>
                              <td className="py-2 px-3 text-center">
                                {lineWeight ? (
                                  <div className="inline-flex flex-col items-center">
                                    <span className="font-semibold text-foreground">
                                      {lineWeight.toLocaleString("id-ID", { maximumFractionDigits: 3 })} kg
                                    </span>
                                    <span className="text-[9px] text-muted-foreground">
                                      ({unitKg} kg/{product?.unit || "unit"})
                                    </span>
                                  </div>
                                ) : (
                                  <span className="text-muted-foreground text-[11px]">—</span>
                                )}
                              </td>
                              {canEditPrices && (
                                <td className="py-2 px-3 text-right">
                                  <Input
                                    type="number"
                                    min={0}
                                    aria-label="Harga satuan"
                                    value={l.unitPrice}
                                    onChange={(e) =>
                                      setOrderLines((prev) =>
                                        prev.map((x) =>
                                          x.productId === l.productId
                                            ? { ...x, unitPrice: Math.max(0, Number(e.target.value) || 0) }
                                            : x
                                        )
                                      )
                                    }
                                    className="h-8 w-28 text-right text-xs"
                                  />
                                </td>
                              )}
                              <td className="py-2 px-3 text-right font-semibold whitespace-nowrap">
                                {formatCurrency(l.quantity * l.unitPrice, orderCurrency)}
                              </td>
                              <td className="py-2 px-3 text-center whitespace-nowrap">
                                <div className="flex items-center justify-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setLineProductId(l.productId);
                                      setLineQty(String(l.quantity));
                                      setLinePrice(String(l.unitPrice));
                                    }}
                                    title="Edit item di formulir input di bawah"
                                    className="text-brand-primary hover:underline text-[11px] font-semibold"
                                  >
                                    Edit
                                  </button>
                                  <span className="text-border">|</span>
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveLine(l.productId)}
                                    className="text-rose-600 hover:underline text-[11px] font-medium"
                                  >
                                    Hapus
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                    <div className="px-3 py-2 bg-slate-50 border-t border-border text-xs space-y-1">
                      <div className="flex justify-between text-muted-foreground">
                        <span>Subtotal ({orderLines.length} item)</span>
                        <span>{formatCurrency(subtotalAmount, orderCurrency)}</span>
                      </div>
                      {discountAmount > 0 && (
                        <div className="flex justify-between text-rose-600">
                          <span>Diskon{discountType === "percent" ? ` (${discountPercent}%)` : ""}</span>
                          <span>- {formatCurrency(discountAmount, orderCurrency)}</span>
                        </div>
                      )}
                      {applyPpn && (
                        <div className="flex justify-between text-muted-foreground">
                          <span>PPN {selectedVatRate}%</span>
                          <span>+ {formatCurrency(ppnAmount, orderCurrency)}</span>
                        </div>
                      )}
                      <div className="flex justify-between font-bold text-foreground pt-1 border-t border-border/70">
                        <span>Total</span>
                        <span>{formatCurrency(newTotalAmount, orderCurrency)}</span>
                      </div>
                    </div>
                  </>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
                <label className="flex items-center gap-1.5 font-medium text-foreground">
                  Jenis:
                  <select
                    aria-label="Jenis penjualan"
                    value={saleType}
                    onChange={(e) => {
                      const next = e.target.value as "local" | "export";
                      setSaleType(next);
                      setApplyPpn(next === "local");
                    }}
                    className="h-8 rounded-md border border-input bg-background px-2 text-xs"
                  >
                    <option value="local">Lokal</option>
                    <option value="export">Ekspor</option>
                  </select>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={applyPpn}
                    onChange={(e) => setApplyPpn(e.target.checked)}
                    className="h-3.5 w-3.5 accent-brand-primary"
                  />
                  <span className="text-foreground font-medium">Kena PPN {selectedVatRate}% <span className="text-muted-foreground font-normal">(nonaktifkan untuk ekspor)</span></span>
                </label>
                <div className="flex items-center gap-1.5">
                  <span className="text-foreground font-medium">Diskon</span>
                  <select
                    aria-label="Jenis diskon"
                    value={discountType}
                    onChange={(e) => setDiscountType(e.target.value as "percent" | "amount")}
                    className="h-8 w-16 shrink-0 rounded-md border border-input bg-background px-1.5 text-xs"
                  >
                    <option value="percent">%</option>
                    <option value="amount">{orderCurrency === "IDR" ? "Rp" : orderCurrency}</option>
                  </select>
                  <Input
                    type="number"
                    min={0}
                    max={discountType === "percent" ? 100 : undefined}
                    value={discountPercent}
                    onChange={(e) => setDiscountPercent(e.target.value)}
                    className="w-28 h-8 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 rounded-lg border border-border/80 bg-slate-50/50 p-2.5 text-xs">
                <div className="space-y-1">
                  <label className="font-medium text-foreground">Biaya EMKL ({orderCurrency})</label>
                  <Input
                    type="number"
                    min={0}
                    step="any"
                    value={emklCost}
                    onChange={(e) => setEmklCost(e.target.value)}
                    placeholder="0"
                    className="h-8 text-xs bg-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-medium text-foreground">Biaya Freight ({orderCurrency})</label>
                  <Input
                    type="number"
                    min={0}
                    step="any"
                    value={freightCost}
                    onChange={(e) => setFreightCost(e.target.value)}
                    placeholder="0"
                    className="h-8 text-xs bg-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-medium text-foreground">Biaya Transport ({orderCurrency})</label>
                  <Input
                    type="number"
                    min={0}
                    step="any"
                    value={transportCost}
                    onChange={(e) => setTransportCost(e.target.value)}
                    placeholder="0"
                    className="h-8 text-xs bg-white"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="space-y-2">
                  <SearchSelect
                    aria-label="Produk gudang"
                    disabled={!newWarehouseId || stockLoading}
                    value={lineProductId}
                    onChange={(e) => {
                      const pid = e.target.value;
                      setLineProductId(pid);
                      const prod = products.find((p) => p.id === pid);
                      if (prod && !linePrice) {
                        const custName = customers.find((c) => c.id === newCustomerId)?.name;
                        if (custName) {
                          salesApi.lastSalePrice(custName, prod.id).then((r) => {
                            if (r.data?.unitPrice) setLinePrice(String(r.data.unitPrice));
                          }).catch(() => undefined);
                        }
                      }
                    }}
                    className="flex h-10 w-full min-w-0 rounded-lg border border-border bg-white px-3 py-2 text-sm text-foreground shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/30 focus-visible:border-brand-primary"
                  >
                    <option value="">{stockLoading ? "Memuat produk gudang..." : !newWarehouseId ? "Pilih gudang terlebih dahulu" : "Pilih produk..."}</option>
                    {warehouseProducts.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} (Stok: {p.stock}{p.stock === 0 ? " — Pengadaan PR/PO" : ""})
                      </option>
                    ))}
                  </SearchSelect>
                  <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Input
                        type="number"
                        min={1}
                        aria-label="Kuantitas"
                        placeholder="Qty"
                        value={lineQty}
                        onChange={(e) => setLineQty(e.target.value)}
                        className="w-24 shrink-0"
                      />
                      {(() => {
                        const selProd = products.find((p) => p.id === lineProductId);
                        if (!selProd) return null;
                        return (
                          <span className="text-xs font-semibold text-muted-foreground whitespace-nowrap px-1">
                            {selProd.unit || "Unit"}
                          </span>
                        );
                      })()}
                    </div>
                    {canEditPrices && (
                      <Input
                        type="number"
                        min={0}
                        aria-label="Harga satuan"
                        placeholder="Harga satuan (Rp)"
                        value={linePrice}
                        onChange={(e) => setLinePrice(e.target.value)}
                        className="flex-1 min-w-[130px]"
                      />
                    )}
                    <Button type="button" variant="outline" size="sm" disabled={!lineProductId || stockLoading} onClick={handleAddLine} className="h-10 text-xs shrink-0 font-semibold ml-auto sm:ml-0">
                      Tambah
                    </Button>
                  </div>
                </div>
                {(() => {
                  const selProd = products.find((p) => p.id === lineProductId);
                  if (!selProd) return null;
                  const w = getProductWeightKg(selProd);
                  const q = Number(lineQty) || 1;
                  return (
                    <div className="flex items-center gap-2 text-[11px] text-muted-foreground bg-slate-50 px-2.5 py-1 rounded-md border border-border/60">
                      <span>Satuan: <strong className="text-foreground">{selProd.unit || "Unit"}</strong></span>
                      {w && (
                        <>
                          <span>&bull;</span>
                          <span>Berat/kemasan: <strong className="text-foreground">{w} kg</strong></span>
                          <span>&bull;</span>
                          <span>Total berat baris: <strong className="text-emerald-700 font-bold">{(w * q).toLocaleString("id-ID", { maximumFractionDigits: 3 })} kg</strong></span>
                        </>
                      )}
                    </div>
                  );
                })()}
              </div>
              {!canEditPrices && (
                <p className="text-xs text-muted-foreground">Harga diisi oleh superadmin / admin pada Sales Order ini.</p>
              )}
              {stockError ? (
                <p role="alert" className="text-xs text-amber-600">Info stok gudang tidak dapat dimuat, Anda tetap dapat menambahkan produk untuk kebutuhan pengadaan.</p>
              ) : !stockLoading && newWarehouseId && warehouseProducts.length === 0 ? (
                <p className="text-xs text-muted-foreground">Belum ada produk di master data.</p>
              ) : null}
            </div>

            {/* Kesiapan pemenuhan: kemasan, COA, produksi */}
            <div className="p-3 rounded-xl border border-border bg-slate-50/70 space-y-2.5">
              <h4 className="text-xs font-bold text-foreground">Kesiapan Pesanan</h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-muted-foreground">Ketersediaan Kemasan</label>
                  <select value={packagingAvailability} onChange={(e) => setPackagingAvailability(e.target.value as PackagingAvailability)} className="flex h-8 w-full rounded-lg border border-border bg-white px-2 text-xs">
                    <option value="pending">Belum dicek</option>
                    <option value="available">Tersedia</option>
                    <option value="partial">Sebagian</option>
                    <option value="unavailable">Tidak tersedia</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-muted-foreground">COA</label>
                  <select value={coaStatus} onChange={(e) => setCoaStatus(e.target.value as CoaStatus)} className="flex h-8 w-full rounded-lg border border-border bg-white px-2 text-xs">
                    <option value="pending">Menunggu</option>
                    <option value="ready">Siap</option>
                    <option value="not_required">Tidak diperlukan</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-muted-foreground">Status Produksi</label>
                  <select value={productionStatus} onChange={(e) => setProductionStatus(e.target.value as ProductionStatus)} className="flex h-8 w-full rounded-lg border border-border bg-white px-2 text-xs">
                    <option value="not_started">Belum mulai</option>
                    <option value="in_production">Sedang produksi</option>
                    <option value="completed">Selesai</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Customer Document: PO Masuk / PI Keluar Info */}
            <div className="p-3 rounded-xl border border-border bg-slate-50/70 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-foreground flex items-center gap-1.5">
                  <FileText className="h-3.5 w-3.5 text-brand-primary" />
                  Dokumen Pendukung: PO Masuk / PI Keluar
                </h4>
                <span className="text-[10px] text-muted-foreground font-medium">
                  PO Pembeli atau PI Internal
                </span>
              </div>

              <div>
                <label className="text-[11px] font-semibold text-muted-foreground block mb-1">
                  Pilih Jenis Dokumen
                </label>
                <div className="flex items-center gap-4 text-xs">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      name="invoiceDocType"
                      value="PO_MASUK"
                      checked={invoiceDocType === "PO_MASUK"}
                      onChange={() => setInvoiceDocType("PO_MASUK")}
                      className="accent-brand-primary"
                    />
                    <span className="font-medium">PO Masuk (PO Pembeli)</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      name="invoiceDocType"
                      value="PI_KELUAR"
                      checked={invoiceDocType === "PI_KELUAR"}
                      onChange={() => setInvoiceDocType("PI_KELUAR")}
                      className="accent-brand-primary"
                    />
                    <span className="font-medium">PI Keluar (PI Internal Manna)</span>
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-muted-foreground">
                    Nomor Dokumen {invoiceDocType === "PO_MASUK" ? "PO Masuk" : "PI Keluar"}
                  </label>
                  <Input
                    placeholder={invoiceDocType === "PO_MASUK" ? "Contoh: PO-CUST-2026/09/01" : "Contoh: PI-MANNA-2026/001"}
                    value={customerPoNumber}
                    onChange={(e) => {
                      setCustomerPoNumber(e.target.value);
                      setInvoiceDocNumber(e.target.value);
                    }}
                    className="h-8 text-xs bg-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-muted-foreground">
                    Tautan Dokumen Eksternal (Opsional)
                  </label>
                  <Input
                    placeholder="https://... atau catatan berkas fisik"
                    value={customerPoAttachment && (customerPoAttachment.startsWith("http") || customerPoAttachment.startsWith("drive")) ? customerPoAttachment : ""}
                    onChange={(e) => {
                      setCustomerPoAttachment(e.target.value);
                      setInvoiceDocAttachment(e.target.value);
                    }}
                    className="h-8 text-xs bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-semibold text-muted-foreground block mb-1">
                  Upload Berkas Dokumen (Cloudflare R2)
                </label>
                <input
                  ref={poFileInputRef}
                  type="file"
                  className="hidden"
                  accept=".pdf,.png,.jpg,.jpeg,.doc,.docx,.xls,.xlsx"
                  onChange={async (e) => {
                    await handlePoFileUpload(e);
                  }}
                  disabled={isUploadingPoDoc}
                />

                {customerPoAttachment && !customerPoAttachment.startsWith("http") ? (
                  <div className="flex items-center justify-between p-2 rounded-lg border border-emerald-200 bg-emerald-50/70 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                      <div className="min-w-0 truncate">
                        <span className="font-semibold text-emerald-950 block truncate text-[11px]">
                          {uploadedPoFileName || customerPoAttachment.split("/").pop()}
                        </span>
                        {uploadedPoFileSize != null && (
                          <span className="text-[10px] text-emerald-700 block">
                            {(uploadedPoFileSize / 1024).toFixed(1)} KB &bull; Tersimpan di Cloudflare R2
                          </span>
                        )}
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        handleRemovePoFile();
                        setInvoiceDocAttachment("");
                      }}
                      className="h-6 px-1.5 text-rose-600 hover:text-rose-800 hover:bg-rose-100/50 text-[11px] shrink-0"
                    >
                      <X className="h-3.5 w-3.5 mr-0.5" /> Hapus
                    </Button>
                  </div>
                ) : (
                  <div
                    onClick={() => !isUploadingPoDoc && poFileInputRef.current?.click()}
                    className={`flex items-center justify-center gap-2 p-2.5 rounded-lg border border-dashed cursor-pointer transition-colors text-xs ${
                      isUploadingPoDoc
                        ? "border-brand-primary bg-brand-tint/20 text-brand-primary cursor-wait"
                        : "border-brand-primary/50 hover:border-brand-primary hover:bg-brand-tint/10 bg-white text-brand-primary font-medium"
                    }`}
                  >
                    {isUploadingPoDoc ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin text-brand-primary" />
                        <span className="text-xs font-semibold">Mengunggah berkas ke Cloudflare R2...</span>
                      </>
                    ) : (
                      <>
                        <Upload className="h-4 w-4 text-brand-primary" />
                        <span className="text-xs font-semibold">Pilih Berkas untuk Upload Dokumen {invoiceDocType === "PO_MASUK" ? "PO Masuk" : "PI Keluar"}</span>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Shipping Info */}
            <div className="p-3 rounded-xl border border-border bg-slate-50/70 space-y-2.5">
              <h4 className="text-xs font-bold text-foreground flex items-center gap-1.5">
                <Truck className="h-3.5 w-3.5 text-brand-primary" />
                Informasi Pengiriman (Shipping)
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-muted-foreground">Tanggal Pengiriman</label>
                  <Input
                    type="date"
                    value={newDeliveryDate}
                    onChange={(e) => setNewDeliveryDate(e.target.value)}
                    className="h-8 text-xs bg-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-muted-foreground">Kurir / Ekspedisi / Armada</label>
                  <Input
                    placeholder="Contoh: Truk Pabrik / JNE / Ambil Sendiri"
                    value={shippingCourier}
                    onChange={(e) => setShippingCourier(e.target.value)}
                    className="h-8 text-xs bg-white"
                  />
                </div>
              </div>
              {(() => {
                const cust = customers.find((c) => c.id === newCustomerId);
                const options = cust
                  ? [
                      ...(cust.address ? [{ id: "office", label: `Alamat kantor — ${[cust.address, cust.city].filter(Boolean).join(", ")}`, text: formatOfficeAddress(cust) }] : []),
                      ...(cust.shippingAddresses || []).map((a, i) => ({ id: `ship-${i}`, label: `${a.label || "Alamat kirim"}${a.isDefault ? " (utama)" : ""} — ${[a.shipToParty, a.address, a.countryName].filter(Boolean).join(", ")}`, text: formatShipTo(a) })),
                    ]
                  : [];
                if (options.length === 0) return null;
                return (
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-muted-foreground">Pilih dari alamat pelanggan</label>
                    <SearchSelect
                      value={selectedShipAddrId}
                      onChange={(e) => {
                        setSelectedShipAddrId(e.target.value);
                        const picked = options.find((o) => o.id === e.target.value);
                        if (picked) setShippingAddress(picked.text);
                      }}
                      className="flex h-8 w-full rounded-lg border border-border bg-white px-2 text-xs"
                    >
                      <option value="">— Ketik manual / pilih alamat —</option>
                      {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
                    </SearchSelect>
                  </div>
                );
              })()}
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-muted-foreground">Alamat Pengiriman</label>
                <Textarea
                  placeholder="Alamat lengkap penerima atau instruksi pengiriman"
                  value={shippingAddress}
                  onChange={(e) => setShippingAddress(e.target.value)}
                  rows={4}
                  className="text-xs sm:text-xs"
                />
              </div>
            </div>

            {/* Down Payment (DP) Slider 0-100% */}
            <div className="p-3 rounded-xl border border-border bg-slate-50/70 space-y-2.5">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-foreground flex items-center gap-1.5">
                  <CreditCard className="h-3.5 w-3.5 text-brand-primary" />
                  Skema Down Payment (DP)
                </h4>
                <span className="text-xs font-bold font-mono text-brand-primary bg-white px-2 py-0.5 rounded border border-border">
                  {dpPercent}% ({formatCurrency(Math.round((newTotalAmount * dpPercent) / 100), orderCurrency)})
                </span>
              </div>
              
              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between text-[11px] text-muted-foreground font-medium">
                  <span>0% (Net / COD)</span>
                  <span>Slider DP: {dpPercent}%</span>
                  <span>100% (Lunas Penuh)</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={dpPercent}
                  onChange={(e) => setDpPercent(Number(e.target.value))}
                  className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-brand-primary"
                />
                <div className="flex items-center gap-1.5 pt-1 flex-wrap">
                  {[0, 20, 30, 50, 70, 100].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setDpPercent(preset)}
                      className={`px-2 py-0.5 rounded text-[10px] font-medium transition-colors ${
                        dpPercent === preset
                          ? "bg-brand-primary text-white font-bold"
                          : "bg-white border border-border text-foreground hover:bg-slate-100"
                      }`}
                    >
                      {preset === 0 ? "0% (COD)" : preset === 100 ? "100% (Lunas)" : `${preset}%`}
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex items-center gap-2 pt-1 text-xs cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={dpPaid}
                  onChange={(e) => setDpPaid(e.target.checked)}
                  className="h-3.5 w-3.5 accent-brand-primary rounded"
                />
                <span className="text-foreground font-medium">
                  Tandai uang muka (DP {dpPercent}%) sudah dibayarkan oleh customer
                </span>
              </label>

              <div className="mt-2 p-2 rounded-lg border border-border/80 bg-white text-[11px] text-muted-foreground flex items-center gap-2">
                <FileCheck className="h-4 w-4 text-brand-primary shrink-0" />
                <span>
                  Sales Order dapat diproses untuk pengadaan barang (PR) setelah Dokumen PO Masuk / PI Keluar diunggah dan/atau DP diterima.
                </span>
              </div>
            </div>
            <GlobalModalFooter className="gap-2 sm:gap-0">
              <Button type="button" variant="outline" size="sm" onClick={() => setIsCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="gradient" size="sm" disabled={customersLoading || customersError || !customers.some((customer) => customer.id === newCustomerId)}>
                Create Order
              </Button>
            </GlobalModalFooter>
          </form>
      </GlobalModal>

      {/* Edit Sales Order Dialog */}
      <GlobalModal
        open={isEditOpen}
        onOpenChange={(open) => !isEditSubmitting && setIsEditOpen(open)}
        dismissible={!isEditSubmitting}
        size="lg"
        contentClassName="grid-cols-[minmax(0,1fr)]"
        title={`Edit Sales Order ${editingOrder?.orderNumber}`}
      >
          <form onSubmit={handleUpdateOrder} className="min-w-0 space-y-3">
            {editError && (
              <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
                {editError}
              </div>
            )}
            <div className="space-y-1">
              <label className="text-xs font-semibold text-foreground">Customer Name</label>
              <Input
                value={editCustomerName}
                onChange={(e) => setEditCustomerName(e.target.value)}
                required
                disabled={isEditSubmitting}
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-foreground">Alamat Pengiriman</label>
              <Textarea
                rows={4}
                value={editShippingAddress}
                onChange={(e) => setEditShippingAddress(e.target.value)}
                placeholder="Alamat tujuan pengiriman pesanan"
                disabled={isEditSubmitting}
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-foreground">Item Pesanan</label>
                {(() => {
                  const totalEditKg = editLines.reduce((sum, l) => {
                    const p = productMap.get(l.productId);
                    const w = getProductWeightKg(p);
                    return sum + (w ? l.quantity * w : 0);
                  }, 0);
                  if (totalEditKg <= 0) return null;
                  return (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                      <Scale className="h-3 w-3" /> Total Berat: {totalEditKg.toLocaleString("id-ID", { maximumFractionDigits: 3 })} kg
                    </span>
                  );
                })()}
              </div>
              <div className="rounded-lg border border-border bg-slate-50/60 p-3 space-y-3">
                {editLines.map((line, index) => {
                  const product = productMap.get(line.productId);
                  const unitKg = getProductWeightKg(product);
                  const lineKg = unitKg ? line.quantity * unitKg : null;

                  return (
                    <div key={index} className="grid grid-cols-2 gap-2 rounded-lg border bg-white p-3">
                      <label className="col-span-2 text-xs font-medium">Produk
                        <SearchSelect
                          aria-label={`Edit order item ${index + 1}`}
                          value={line.productId}
                          required
                          disabled={isEditSubmitting}
                          className="h-10 w-full rounded-lg border border-border bg-white px-3 text-sm mt-1"
                          onChange={(e) => {
                            const p = products.find((pr) => pr.id === e.target.value);
                            updateEditLine(index, { productId: p?.id || "" });
                          }}
                        >
                          <option value="">Pilih produk</option>
                          {products.map((p) => (
                            <option key={p.id} value={p.id}>{p.sku} — {p.name}</option>
                          ))}
                        </SearchSelect>
                      </label>
                      <label className="text-xs font-medium">
                        Kuantitas ({product?.unit || "Unit"})
                        <Input
                          aria-label={`Edit order quantity ${index + 1}`}
                          type="number"
                          min="0.01"
                          step="0.01"
                          value={line.quantity}
                          onChange={(e) => updateEditLine(index, { quantity: e.target.valueAsNumber })}
                          required
                          disabled={isEditSubmitting}
                          className="mt-1"
                        />
                      </label>
                      <label className="text-xs font-medium">Unit Price
                        <Input
                          aria-label={`Edit order unit price ${index + 1}`}
                          type="number"
                          min="0"
                          step="0.01"
                          value={line.unitPrice}
                          onChange={(e) => updateEditLine(index, { unitPrice: e.target.valueAsNumber })}
                          required
                          disabled={isEditSubmitting || !canEditPrices}
                          title={canEditPrices ? undefined : "Harga hanya dapat diubah superadmin / admin"}
                          className="mt-1"
                        />
                      </label>
                      <div className="col-span-2 flex items-center justify-between text-xs pt-1 border-t border-border/50">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-foreground">
                            Subtotal: <MoneyDisplay amount={line.quantity * line.unitPrice || 0} />
                          </span>
                          {lineKg ? (
                            <span className="text-[11px] text-muted-foreground">
                              &bull; Berat: <strong className="text-foreground">{lineKg.toLocaleString("id-ID", { maximumFractionDigits: 3 })} kg</strong> ({unitKg} kg/{product?.unit || "unit"})
                            </span>
                          ) : null}
                        </div>
                        <button
                          type="button"
                          disabled={editLines.length === 1 || isEditSubmitting}
                          onClick={() => setEditLines((current) => current.filter((_, i) => i !== index))}
                          className="text-rose-600 hover:underline text-[11px] font-medium disabled:opacity-40"
                        >
                          Hapus
                        </button>
                      </div>
                    </div>
                  );
                })}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isEditSubmitting}
                  onClick={() => setEditLines((current) => [...current, { productId: "", quantity: 1, unitPrice: 0 }])}
                >
                  <Plus className="h-4 w-4 mr-1" />Add Item
                </Button>
                <div className="text-right text-sm font-semibold">Total: <MoneyDisplay amount={Number.isFinite(editTotalAmount) ? editTotalAmount : 0} currency={editingOrder?.currency || "IDR"} /></div>
              </div>
            </div>

            {/* Skema DP pada Edit */}
            <div className="p-3 rounded-lg border border-border bg-slate-50/70 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                  <CreditCard className="h-3.5 w-3.5 text-brand-primary" />
                  Skema & Status Down Payment (DP)
                </span>
                <span className="text-xs font-bold font-mono text-brand-primary">
                  {editDpPercent}% ({formatCurrency(Math.round((editTotalAmount * editDpPercent) / 100), editingOrder?.currency || "IDR")})
                </span>
              </div>
              <div className="flex items-center gap-1.5 pt-1 flex-wrap">
                {[0, 20, 30, 50, 70, 100].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setEditDpPercent(preset)}
                    className={`px-2 py-0.5 rounded text-[10px] font-medium transition-colors ${
                      editDpPercent === preset
                        ? "bg-brand-primary text-white font-bold"
                        : "bg-white border border-border text-foreground hover:bg-slate-100"
                    }`}
                  >
                    {preset === 0 ? "0% (COD)" : preset === 100 ? "100% (Lunas)" : `${preset}%`}
                  </button>
                ))}
              </div>
              <label className="flex items-center gap-2 pt-1 text-xs cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={editDpPaid}
                  onChange={(e) => setEditDpPaid(e.target.checked)}
                  className="h-3.5 w-3.5 accent-brand-primary rounded"
                />
                <span className="text-foreground font-medium">
                  Tandai uang muka (DP {editDpPercent}%) sudah dibayarkan oleh customer
                </span>
              </label>
            </div>

            {editingOrder && editingOrder.status !== "draft" && (
              <div className="space-y-1">
                <label className="text-xs font-semibold text-foreground">Alasan Revisi *</label>
                <Input
                  value={editReason}
                  onChange={(e) => setEditReason(e.target.value)}
                  placeholder="Wajib bila barang / jumlah / harga diubah. Versi sebelumnya tersimpan di riwayat revisi."
                  disabled={isEditSubmitting}
                />
              </div>
            )}

            <GlobalModalFooter className="gap-2 sm:gap-0">
              <Button type="button" variant="outline" size="sm" onClick={() => setIsEditOpen(false)} disabled={isEditSubmitting}>
                Cancel
              </Button>
              <Button type="submit" variant="gradient" size="sm" disabled={isEditSubmitting}>
                {isEditSubmitting ? "Menyimpan..." : "Save Changes"}
              </Button>
            </GlobalModalFooter>
          </form>
      </GlobalModal>

      {/* Upload Dokumen PO Masuk / PI Keluar Pasca-Approval Dialog */}
      <GlobalModal
        open={isPostApprovalUploadOpen}
        onOpenChange={(open) => !isSubmittingPostDoc && setIsPostApprovalUploadOpen(open)}
        dismissible={!isSubmittingPostDoc}
        size="md"
        title={
          <span className="flex items-center gap-2">
            <FileCheck className="h-5 w-5 text-brand-primary" />
            Upload Dokumen: PO Masuk / PI Keluar
          </span>
        }
      >
          {postApprovalOrder && (
            <form onSubmit={handleSavePostApprovalDoc} className="space-y-4">
              <div className="p-3 rounded-lg border border-border bg-slate-50/70 text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Nomor Order:</span>
                  <span className="font-mono font-semibold">{postApprovalOrder.orderNumber}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Pelanggan:</span>
                  <span className="font-semibold">{postApprovalOrder.customerName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Total Nilai:</span>
                  <MoneyDisplay amount={postApprovalOrder.totalAmount} className="font-semibold" />
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="text-xs font-semibold text-foreground block mb-1.5">
                    Pilih Jenis Dokumen <span className="text-rose-500">*</span>
                  </label>
                  <div className="flex items-center gap-4 text-xs">
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="radio"
                        name="postDocType"
                        value="PO_MASUK"
                        checked={postDocType === "PO_MASUK"}
                        onChange={() => setPostDocType("PO_MASUK")}
                        className="accent-brand-primary"
                      />
                      <span className="font-medium">PO Masuk (PO Pembeli)</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="radio"
                        name="postDocType"
                        value="PI_KELUAR"
                        checked={postDocType === "PI_KELUAR"}
                        onChange={() => setPostDocType("PI_KELUAR")}
                        className="accent-brand-primary"
                      />
                      <span className="font-medium">PI Keluar (PI Internal Manna)</span>
                    </label>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-foreground block mb-1">
                    Nomor Dokumen {postDocType === "PO_MASUK" ? "PO Masuk" : "PI Keluar"} (Opsional)
                  </label>
                  <Input
                    placeholder={postDocType === "PO_MASUK" ? "Contoh: PO-CUST-2026/001" : "Contoh: PI-MANNA-2026/001"}
                    value={postDocNumber}
                    onChange={(e) => setPostDocNumber(e.target.value)}
                    className="h-8 text-xs bg-white"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-foreground flex items-center justify-between mb-1">
                    <span>File Dokumen {postDocType === "PO_MASUK" ? "PO Masuk" : "PI Keluar"} <span className="text-rose-500">*</span></span>
                    <span className="text-[10px] text-muted-foreground">Maks 10 MB</span>
                  </label>
                  <input
                    ref={postDocFileInputRef}
                    type="file"
                    className="hidden"
                    accept=".pdf,.png,.jpg,.jpeg,.doc,.docx,.xls,.xlsx"
                    onChange={handlePostDocUpload}
                    disabled={isUploadingPostDoc}
                  />

                  {postDocAttachment ? (
                    <div className="flex items-center justify-between p-2 rounded-lg border border-emerald-200 bg-emerald-50/70 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                        <div className="min-w-0 truncate">
                          <span className="font-semibold text-emerald-950 block truncate text-[11px]">
                            {postDocFileName || postDocAttachment.split("/").pop()}
                          </span>
                          {postDocFileSize != null && (
                            <span className="text-[10px] text-emerald-700 block">
                              {(postDocFileSize / 1024).toFixed(1)} KB &bull; Tersimpan di Cloudflare R2
                            </span>
                          )}
                        </div>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={handleRemovePostDoc}
                        className="h-6 px-1.5 text-rose-600 hover:text-rose-800 hover:bg-rose-100/50 text-[11px] shrink-0"
                      >
                        <X className="h-3.5 w-3.5 mr-0.5" /> Hapus
                      </Button>
                    </div>
                  ) : (
                    <div
                      onClick={() => !isUploadingPostDoc && postDocFileInputRef.current?.click()}
                      className={`flex items-center justify-center gap-2 p-3 rounded-lg border border-dashed cursor-pointer transition-colors text-xs ${
                        isUploadingPostDoc
                          ? "border-brand-primary bg-brand-tint/20 text-brand-primary cursor-wait"
                          : "border-brand-primary/50 hover:border-brand-primary hover:bg-brand-tint/10 bg-white text-brand-primary font-medium"
                      }`}
                    >
                      {isUploadingPostDoc ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin text-brand-primary" />
                          <span className="text-xs font-semibold">Mengunggah ke Cloudflare R2...</span>
                        </>
                      ) : (
                        <>
                          <Upload className="h-4 w-4 text-brand-primary" />
                          <span className="text-xs font-semibold">Pencet Tombol untuk Upload Berkas {postDocType === "PO_MASUK" ? "PO Masuk" : "PI Keluar"}</span>
                        </>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className="p-2.5 rounded-lg border border-blue-200 bg-blue-50/70 text-blue-900 text-[11px] flex items-start gap-2">
                <FileCheck className="h-4 w-4 text-brand-primary shrink-0 mt-0.5" />
                <div>
                  Setelah dokumen {postDocType === "PO_MASUK" ? "PO Masuk" : "PI Keluar"} ini disimpan, Sales Order akan memiliki kelengkapan berkas yang sah dan tombol pembuatan Purchase Requisition (PR) akan terbuka.
                </div>
              </div>

              <GlobalModalFooter className="gap-2 sm:gap-0">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsPostApprovalUploadOpen(false)}
                  disabled={isSubmittingPostDoc}
                >
                  Batal
                </Button>
                <Button
                  type="submit"
                  variant="gradient"
                  size="sm"
                  disabled={!postDocAttachment || isSubmittingPostDoc || isUploadingPostDoc}
                >
                  {isSubmittingPostDoc ? "Menyimpan..." : "Simpan & Buka Akses PR"}
                </Button>
              </GlobalModalFooter>
            </form>
          )}
      </GlobalModal>
    </div>
  );
}
