"use client";

import { CreatedBy, createdByColumn, withApprovalBy } from "@/components/shared/people";
import { SearchSelect } from "@/components/ui/search-select";
import { CurrencyOptions } from "@/components/shared/currency-options";
import { useNavigationAccess } from "@/providers/navigation-access";
import * as React from "react";
import { Plus, Download, Check, X, Eye, Edit, Send, Printer, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  GlobalModal,
  GlobalModalHeader,
  GlobalModalTitle,
  GlobalModalFooter,
} from "@/components/shared/global-modal";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable, Column } from "@/components/data-table/data-table";
import { StatusBadge, formatStatusLabel } from "@/components/shared/status-badge";
import { MoneyDisplay } from "@/components/shared/money-display";
import { downloadCsv } from "@/lib/utils/csv";
import { formatCurrency } from "@/lib/utils";
import { purchaseOrderVat, purchaseOrderVatInTotal } from "@/lib/utils/invoice-amounts";
import { procurementApi, PurchaseOrderItem, PurchaseOrderLineInput, PurchaseRequestItem } from "@/lib/api/procurement";
import { SearchableSupplierSelect } from "@/components/procurement/searchable-supplier-select";
import { SupplierCertWarning } from "@/components/procurement/supplier-cert-warning";
import { LineUnitControl } from "@/components/procurement/line-unit-control";
import { defaultLineUnit, formatQtyWithBase, lineFactor } from "@/lib/unit-conversion";
import { suppliersApi, SupplierItem } from "@/lib/api/suppliers";
import { productsApi, ProductItem, isProductActive } from "@/lib/api/products";
import { fetchAllPages } from "@/lib/api/pagination";
import { currencyApi, CurrencyItem } from "@/lib/api/currency";
import { pricingApi, pickPurchaseTaxRate, PaymentTermItem, TaxRateItem } from "@/lib/api/pricing";
import { approvalApi, ApprovalRequest } from "@/lib/api/approval";
import { useIsOwnDocument } from "@/lib/hooks/use-own-document";
import { PoPrintDialog } from "@/components/procurement/po-print-dialog";
import { PaymentScheduleEditor } from "@/components/procurement/payment-schedule-editor";
import type { PaymentTermStep } from "@/lib/api/procurement";
import { useAppStore } from "@/stores/app-store";
import { useConfirm, useAlert, usePrompt } from "@/components/shared/confirm-modal";
import { ApprovalTimeline, canUserApprove } from "@/components/shared/approval-timeline";
import { ProcurementDocumentSet } from "@/components/procurement/procurement-document-set";
import { usePermission } from "@/lib/hooks/use-permission";

/** Mata uang default PO: Rupiah (IDR), lalu mata uang dasar, lalu yang pertama. */
function defaultCurrencyCode(list: CurrencyItem[]): string {
  return list.find((c) => c.code === "IDR")?.code || list.find((c) => c.isBase)?.code || list[0]?.code || "IDR";
}

export default function PurchaseOrdersPage() {
  const { canApprove, canViewPrices, roleName, roleNames, roleIds } = useNavigationAccess();
  const { canCreate: canCreatePO, canApprove: canApprovePO, canDelete: canDeletePO } = usePermission("procurement");
  const mayApprove = canApprovePO || canApprove("procurement");
  const isOwn = useIsOwnDocument();
  const currentUser = useAppStore((s) => s.currentUser);
  const confirm = useConfirm();
  const alert = useAlert();
  const prompt = usePrompt();
  const [pos, setPos] = React.useState<PurchaseOrderItem[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [actingId, setActingId] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);

  // Active approvals map by PO id
  const [activeApprovals, setActiveApprovals] = React.useState<Record<string, ApprovalRequest>>({});

  // Create Modal state
  const [isNewOpen, setIsNewOpen] = React.useState(false);
  const [suppliers, setSuppliers] = React.useState<SupplierItem[]>([]);
  const selectableSuppliers = React.useMemo(
    () => suppliers.filter((s) => s.status?.toLowerCase() !== "inactive"),
    [suppliers]
  );
  const [allProducts, setAllProducts] = React.useState<ProductItem[]>([]);
  const productMap = React.useMemo(() => new Map(allProducts.map((p) => [p.id, p])), [allProducts]);
  const products = React.useMemo(() => allProducts.filter(isProductActive), [allProducts]);
  const [approvedPRs, setApprovedPRs] = React.useState<PurchaseRequestItem[]>([]);
  // Nomor PR untuk cetakan PO, termasuk PR yang sudah dikonversi.
  const [prNumbers, setPrNumbers] = React.useState<Record<string, string>>({});
  const [supplierId, setSupplierId] = React.useState("");
  // Ukuran standar satuan beli vendor terpilih (per produk), mis. Jerigen vendor A = 20 L.
  const [vendorSizes, setVendorSizes] = React.useState<Record<string, { unit: string; unitFactor: number }>>({});
  const [prId, setPrId] = React.useState("");
  const [expectedDate, setExpectedDate] = React.useState("");
  const [currencies, setCurrencies] = React.useState<CurrencyItem[]>([]);
  const [currency, setCurrency] = React.useState("");
  const [paymentTerms, setPaymentTerms] = React.useState<PaymentTermItem[]>([]);
  const [taxRates, setTaxRates] = React.useState<TaxRateItem[]>([]);
  const [paymentTermId, setPaymentTermId] = React.useState("");
  const [paymentTerm, setPaymentTerm] = React.useState("");
  const [taxRateId, setTaxRateId] = React.useState("");
  const [poLines, setPoLines] = React.useState<PurchaseOrderLineInput[]>([]);
  const [lineProductId, setLineProductId] = React.useState("");
  const [lineQty, setLineQty] = React.useState("1");
  const [formError, setFormError] = React.useState<string | null>(null);
  const [freightScheme, setFreightScheme] = React.useState("franco");
  const [freightCost, setFreightCost] = React.useState("0");
  const [additionalCost, setAdditionalCost] = React.useState("0");
  const [qualityNotes, setQualityNotes] = React.useState("");
  const [supplierSoNumber, setSupplierSoNumber] = React.useState("");
  const [supplierInvoiceNumber, setSupplierInvoiceNumber] = React.useState("");
  const [supplierRefNo, setSupplierRefNo] = React.useState("");
  const [directSoId, setDirectSoId] = React.useState<string | null>(null);
  const [directSoNo, setDirectSoNo] = React.useState<string | null>(null);

  // Detail Modal state (All statuses with Timeline)
  const [selectedPo, setSelectedPo] = React.useState<PurchaseOrderItem | null>(null);
  const [detailSupplierRef, setDetailSupplierRef] = React.useState("");
  const [savingSupplierRef, setSavingSupplierRef] = React.useState(false);
  const [supplierRefSaved, setSupplierRefSaved] = React.useState(false);

  React.useEffect(() => {
    setDetailSupplierRef(selectedPo?.supplierRefNo || "");
    setSupplierRefSaved(false);
  }, [selectedPo?.id, selectedPo?.supplierRefNo]);

  // Print Modal state (Approved PO only)
  const [printPo, setPrintPo] = React.useState<PurchaseOrderItem | null>(null);
  const [isPrintOpen, setIsPrintOpen] = React.useState(false);

  const handleOpenPrint = (po: PurchaseOrderItem) => {
    setPrintPo(po);
    setIsPrintOpen(true);
  };

  // Edit Modal state (Draft only)
  const [editingPo, setEditingPo] = React.useState<PurchaseOrderItem | null>(null);
  const [editSupplierId, setEditSupplierId] = React.useState("");
  const [editExpectedDate, setEditExpectedDate] = React.useState("");
  const [editFreightScheme, setEditFreightScheme] = React.useState("franco");
  const [editFreightCost, setEditFreightCost] = React.useState("0");
  const [editAdditionalCost, setEditAdditionalCost] = React.useState("0");
  const [editQualityNotes, setEditQualityNotes] = React.useState("");
  const [editSupplierSoNumber, setEditSupplierSoNumber] = React.useState("");
  const [editSupplierInvoiceNumber, setEditSupplierInvoiceNumber] = React.useState("");
  const [editSupplierRefNo, setEditSupplierRefNo] = React.useState("");
  const [editLines, setEditLines] = React.useState<PurchaseOrderLineInput[]>([]);
  const [paymentSchedule, setPaymentSchedule] = React.useState<PaymentTermStep[]>([]);
  const [editPaymentSchedule, setEditPaymentSchedule] = React.useState<PaymentTermStep[]>([]);
  const [editLineProductId, setEditLineProductId] = React.useState("");
  const [editLineQty, setEditLineQty] = React.useState("1");
  const [editError, setEditError] = React.useState<string | null>(null);
  const [isEditSubmitting, setIsEditSubmitting] = React.useState(false);

  const fetchPOs = React.useCallback(() => {
    procurementApi
      .listPurchaseOrders()
      .then((res) => setPos(res.data || []))
      .catch((err) => {
        console.error("Failed to load purchase orders", err);
        setLoadError("Gagal memuat data pesanan pembelian dari server.");
      })
      .finally(() => setIsLoading(false));
  }, []);

  const fetchApprovals = React.useCallback(() => {
    approvalApi
      .listRequests({ documentType: "purchase_order", status: "pending", perPage: 100 })
      .then((res) => {
        const map: Record<string, ApprovalRequest> = {};
        (res.data || []).forEach((r) => {
          if (r.documentId && (!map[r.documentId] || r.status === "pending")) {
            map[r.documentId] = r;
          }
        });
        setActiveApprovals(map);
      })
      .catch((err) => console.warn("Failed to load approval requests for POs", err));
  }, []);

  React.useEffect(() => {
    if (!supplierId) return;
    procurementApi
      .listSupplierUnitSizes(supplierId)
      .then((res) => {
        const m: Record<string, { unit: string; unitFactor: number }> = {};
        (res.data || []).forEach((x) => {
          m[x.productId] = { unit: x.unit, unitFactor: x.unitFactor };
        });
        setVendorSizes(m);
      })
      .catch(() => setVendorSizes({}));
  }, [supplierId]);

  // Deep link dari Approval Center: ?id=<documentId> langsung membuka modal detail.
  // Dicari di daftar yang sudah dimuat; jika tidak ada (mis. di luar halaman list), ambil by id.
  const deepLinkHandledRef = React.useRef(false);
  React.useEffect(() => {
    if (deepLinkHandledRef.current || typeof window === "undefined" || !!isLoading) return;
    deepLinkHandledRef.current = true;
    const id = new URLSearchParams(window.location.search).get("id");
    if (!id) return;
    const clearParam = () => {
      const url = new URL(window.location.href);
      url.searchParams.delete("id");
      window.history.replaceState(null, "", url.pathname + url.search);
    };
    const inList = pos.find((x) => x.id === id);
    if (inList) {
      void Promise.resolve().then(() => setSelectedPo(inList));
      clearParam();
      return;
    }
    procurementApi.getPurchaseOrder(id)
      .then((res) => {
        if (res.data) setSelectedPo(res.data);
      })
      .catch((err) => console.warn("Failed to load document from deep link", err))
      .finally(clearParam);
  }, [pos, isLoading]);

  React.useEffect(() => {
    fetchPOs();
    fetchApprovals();
    suppliersApi
      .list({ perPage: 200 })
      .then((res) => setSuppliers(res.data || []))
      .catch((err) => console.warn("Failed to load suppliers", err));
    productsApi
      .list({ perPage: 500 })
      .then((res) => setAllProducts(res.data || []))
      .catch((err) => console.warn("Failed to load products", err));
    pricingApi
      .listPaymentTerms()
      .then((res) => setPaymentTerms(res.data || []))
      .catch(() => undefined);
    pricingApi
      .listTaxRates()
      .then((res) => {
        const list = res.data || [];
        setTaxRates(list);
        const def = pickPurchaseTaxRate(list);
        if (def) {
          setTaxRateId((prev) => prev || def.id);
        }
      })
      .catch(() => undefined);
    fetchAllPages((p) => procurementApi.listPurchaseRequests(p))
      .then((all) => {
        const approved = all.filter((pr) => pr.status === "approved");
        setApprovedPRs(approved);
        setPrNumbers(Object.fromEntries(all.map((pr) => [pr.id, pr.requestNo])));
        if (typeof window !== "undefined") {
          const params = new URLSearchParams(window.location.search);
          const fromPrId = params.get("fromPrId");
          const fromSoId = params.get("fromSoId");
          const fromSoNo = params.get("fromSoNo");
          if (fromPrId && approved.some((p) => p.id === fromPrId)) {
            setPrId(fromPrId);
            setIsNewOpen(true);
            const pr = approved.find((p) => p.id === fromPrId);
            if (pr?.supplierId) setSupplierId(pr.supplierId);
            if (pr) {
              setPoLines(
                pr.lines.map((l) => ({
                  productId: l.productId,
                  quantity: l.quantity,
                  unitPrice: 0,
                }))
              );
            }
          } else if (fromSoId) {
            setDirectSoId(fromSoId);
            setDirectSoNo(fromSoNo || "");
            setIsNewOpen(true);
            setQualityNotes(`Pemenuhan langsung Sales Order #${fromSoNo || ""}. Standar spesifikasi pabrik Manna.`);
          }
        }
      })
      .catch((err) => console.warn("Failed to load purchase requests", err));
    currencyApi
      .list()
      .then((res) => {
        const list = res.data || [];
        setCurrencies(list);
        const defCode = defaultCurrencyCode(list);
        setCurrency((prev) => prev || defCode);
      })
      .catch((err) => console.warn("Failed to load currencies", err));
  }, [fetchPOs, fetchApprovals]);

  const selectedSupplier = suppliers.find((s) => s.id === supplierId);

  const applySupplier = (id: string) => {
    setSupplierId(id);
    const sup = suppliers.find((s) => s.id === id);
    if (sup?.paymentTerm) {
      setPaymentTerm(sup.paymentTerm);
      const matched = paymentTerms.find((p) => p.name === sup.paymentTerm);
      if (matched) setPaymentTermId(matched.id);
    }
  };

  /** PR yang tampil mengikuti vendor terpilih: PR milik vendor itu atau PR tanpa vendor. */
  const visiblePRs = React.useMemo(
    () => approvedPRs.filter((pr) => !supplierId || !pr.supplierId || pr.supplierId === supplierId || pr.id === prId),
    [approvedPRs, supplierId, prId]
  );

  const handleSelectPR = (id: string) => {
    setPrId(id);
    if (!id) return;
    const pr = approvedPRs.find((p) => p.id === id);
    if (!pr) return;
    if (pr.supplierId && !supplierId) applySupplier(pr.supplierId);
    const lines: PurchaseOrderLineInput[] = pr.lines.map((l) => {
      const product = productMap.get(l.productId);
      return {
        productId: l.productId,
        quantity: l.quantity,
        unitPrice: l.unitPrice || (product?.costPrice || 0) * lineFactor(l),
        unit: l.unit,
        unitFactor: l.unitFactor,
      };
    });
    setPoLines(lines);
  };

  const handleAddLine = async () => {
    if (!lineProductId) return;
    const qty = Number(lineQty) || 1;
    const product = productMap.get(lineProductId);
    const unitDefaults = (supplierId ? vendorSizes[lineProductId] : undefined) ?? defaultLineUnit(product);
    let price = (product?.costPrice || 0) * unitDefaults.unitFactor;
    if (supplierId && unitDefaults.unitFactor === 1) {
      try {
        const last = await procurementApi.getLastPOPrice(supplierId, lineProductId);
        if (last.data && last.data.lastPrice > 0) {
          price = last.data.lastPrice;
        }
      } catch {
        // use fallback
      }
    }
    setPoLines((prev) => {
      const existing = prev.find((l) => l.productId === lineProductId);
      if (existing) {
        return prev.map((l) => (l.productId === lineProductId ? { ...l, quantity: l.quantity + qty } : l));
      }
      return [...prev, { productId: lineProductId, quantity: qty, unitPrice: price, ...unitDefaults }];
    });
    setLineProductId("");
    setLineQty("1");
  };

  const handleRemoveLine = (productId: string) => {
    setPoLines((prev) => prev.filter((l) => l.productId !== productId));
  };

  /** Ganti satuan baris; harga ikut diskalakan supaya harga per satuan dasar tetap sama. */
  const handleLineUnitChange = (
    setter: React.Dispatch<React.SetStateAction<PurchaseOrderLineInput[]>>,
    productId: string,
    u: { unit: string; unitFactor: number }
  ) => {
    setter((prev) =>
      prev.map((l) => {
        if (l.productId !== productId) return l;
        const oldF = lineFactor(l);
        const newF = u.unitFactor > 0 ? u.unitFactor : 1;
        const unitPrice = oldF > 0 && l.unitPrice > 0 ? Math.round((l.unitPrice / oldF) * newF * 100) / 100 : l.unitPrice;
        return { ...l, ...u, unitPrice };
      })
    );
  };

  const handleLinePriceChange = (productId: string, unitPrice: number) => {
    setPoLines((prev) => prev.map((l) => (l.productId === productId ? { ...l, unitPrice } : l)));
  };

  const itemsSubtotal = poLines.reduce((sum, l) => sum + l.quantity * l.unitPrice, 0);
  const effectiveFreightCost = freightScheme === "loco" ? Math.max(0, Number(freightCost) || 0) : 0;
  const parsedAdditionalCost = Math.max(0, Number(additionalCost) || 0);
  const vatRate = taxRates.find((t) => t.id === taxRateId)?.rate;
  const vatAmount = purchaseOrderVat(itemsSubtotal + effectiveFreightCost + parsedAdditionalCost, vatRate);
  const totalAmount = itemsSubtotal + effectiveFreightCost + parsedAdditionalCost + vatAmount;

  const editItemsSubtotal = editLines.reduce((sum, l) => sum + l.quantity * l.unitPrice, 0);
  const editEffectiveFreightCost = editFreightScheme === "loco" ? Math.max(0, Number(editFreightCost) || 0) : 0;
  const editParsedAdditionalCost = Math.max(0, Number(editAdditionalCost) || 0);
  const editVatAmount = purchaseOrderVat(editItemsSubtotal + editEffectiveFreightCost + editParsedAdditionalCost, editingPo?.vatRate);
  const editTotalAmount = editItemsSubtotal + editEffectiveFreightCost + editParsedAdditionalCost + editVatAmount;

  const handleExport = () => {
    const pricesAllowed = canViewPrices("procurement");
    downloadCsv(
      "purchase-orders.csv",
      ["PO Number", "Vendor", "Order Date", "Expected Delivery", "Freight Scheme", "Freight Cost", "Total Cost", "Status"],
      pos.map((po) => [
        po.orderNo,
        po.supplierName,
        po.orderDate,
        po.expectedDate,
        po.freightScheme || "franco",
        pricesAllowed ? (po.freightCost ?? 0) : "***",
        pricesAllowed ? po.totalAmount : "***",
        po.status,
      ])
    );
  };

  // Create PO - Starts as DRAFT
  const handleCreatePO = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supplierId) {
      setFormError("Pilih vendor terlebih dahulu.");
      return;
    }
    if (!expectedDate) return;
    if (poLines.length === 0) {
      setFormError("Tambahkan minimal 1 item barang, atau pilih Permintaan Pembelian untuk mengisi otomatis.");
      return;
    }
    if (poLines.some((l) => l.unitPrice <= 0)) {
      setFormError("Setiap item harus punya harga satuan lebih dari 0.");
      return;
    }
    setFormError(null);
    const linkedPr = approvedPRs.find((p) => p.id === prId);
    try {
      const res = await procurementApi.createPurchaseOrder({
        supplierId,
        supplierName: selectedSupplier?.name,
        paymentTermId: paymentTermId || undefined,
        paymentTerm: paymentTerm || undefined,
        paymentSchedule,
        taxRateId: taxRateId || undefined,
        vatRate,
        purchaseRequestId: prId || null,
        salesOrderId: linkedPr?.salesOrderId || directSoId || undefined,
        salesOrderNo: linkedPr?.salesOrderNo || directSoNo || undefined,
        expectedDate,
        requestedBy: currentUser?.name || currentUser?.email,
        currency: currency || undefined,
        freightScheme,
        freightCost: effectiveFreightCost,
        additionalCost: parsedAdditionalCost,
        qualityNotes,
        supplierSoNumber: supplierSoNumber.trim() || undefined,
        supplierInvoiceNumber: supplierInvoiceNumber.trim() || undefined,
        supplierRefNo: supplierRefNo.trim() || undefined,
        lines: poLines,
      });
      // Ingat ukuran satuan beli (mis. 1 Jerigen = 21 L) sebagai standar vendor ini.
      poLines
        .filter((l) => l.unit && lineFactor(l) !== 1)
        .forEach((l) => {
          procurementApi
            .saveSupplierUnitSize({ supplierId, productId: l.productId, unit: l.unit as string, unitFactor: lineFactor(l) })
            .catch(() => undefined);
        });
      fetchPOs();
      fetchApprovals();
      setIsNewOpen(false);
      setSupplierId("");
      setPrId("");
      setDirectSoId(null);
      setDirectSoNo(null);
      setExpectedDate("");
      setCurrency(defaultCurrencyCode(currencies));
      setTaxRateId(pickPurchaseTaxRate(taxRates)?.id || "");
      setFreightScheme("franco");
      setFreightCost("0");
      setAdditionalCost("0");
      setPoLines([]);
      setSupplierSoNumber("");
      setSupplierInvoiceNumber("");
      setSupplierRefNo("");
      setPaymentSchedule([]);
      if (res.data?.status === "approved") {
        setNotice("Pesanan Pembelian berhasil dibuat dan langsung disetujui (tidak membutuhkan approval).");
      } else if (res.data?.status === "pending_approval") {
        setNotice("Pesanan Pembelian berhasil dibuat dan menunggu persetujuan (approval).");
      } else {
        setNotice("Draft Pesanan Pembelian berhasil dibuat.");
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Gagal membuat purchase order.");
    }
  };

  // Send for approval (Draft -> Pending Approval or Approved)
  const handleSendForApproval = async (po: PurchaseOrderItem) => {
    const ok = await confirm({
      title: "Kirim untuk Approval",
      message: `Kirim Pesanan Pembelian "${po.orderNo}" untuk diproses persetujuan?`,
      confirmText: "Kirim Sekarang",
      cancelText: "Batal",
      variant: "default",
    });
    if (!ok) return;

    try {
      const res = await procurementApi.submitPurchaseOrder(po.id);
      fetchPOs();
      fetchApprovals();
      const updatedStatus = res.data?.status || "approved";
      if (selectedPo && selectedPo.id === po.id) {
        setSelectedPo((prev) => (prev ? { ...prev, status: updatedStatus } : null));
      }
      if (updatedStatus === "approved") {
        setNotice(`Pesanan Pembelian "${po.orderNo}" tidak memerlukan approval dan langsung disetujui.`);
      } else {
        setNotice(`Pesanan Pembelian "${po.orderNo}" berhasil diajukan untuk approval atasan.`);
      }
    } catch (err) {
      await alert({
        title: "Gagal Mengirim PO",
        message: err instanceof Error ? err.message : "Gagal mengirim Pesanan Pembelian.",
        variant: "destructive",
      });
    }
  };

  const handleDelete = async (po: PurchaseOrderItem) => {
    const ok = await confirm({
      title: "Hapus Pesanan Pembelian",
      message: `Hapus Pesanan Pembelian "${po.orderNo}"? Data yang dihapus tidak bisa dikembalikan.`,
      confirmText: "Hapus",
      variant: "destructive",
    });
    if (!ok) return;
    setActingId(po.id);
    try {
      await procurementApi.deletePurchaseOrder(po.id);
      setSelectedPo(null);
      fetchPOs();
      fetchApprovals();
      setNotice(`Pesanan Pembelian "${po.orderNo}" telah dihapus.`);
    } catch (err) {
      await alert({
        title: "Gagal Menghapus PO",
        message: err instanceof Error ? err.message : "Gagal menghapus PO.",
        variant: "destructive",
      });
    } finally {
      setActingId(null);
    }
  };

  // Open Edit Dialog (Draft only)
  const handleOpenEdit = (po: PurchaseOrderItem) => {
    setEditingPo(po);
    setEditSupplierId(po.supplierId || "");
    setEditExpectedDate(po.expectedDate || "");
    setEditFreightScheme(po.freightScheme || "franco");
    setEditFreightCost(String(po.freightCost || 0));
    setEditAdditionalCost(String(po.additionalCost || 0));
    setEditQualityNotes(po.qualityNotes || "");
    setEditSupplierSoNumber(po.supplierSoNumber || "");
    setEditSupplierInvoiceNumber(po.supplierInvoiceNumber || "");
    setEditSupplierRefNo(po.supplierRefNo || "");
    setEditPaymentSchedule(po.paymentSchedule || []);
    setEditLines(
      (po.lines || []).map((l) => ({
        productId: l.productId,
        quantity: l.quantity,
        unitPrice: l.unitPrice,
        unit: l.unit,
        unitFactor: l.unitFactor,
      }))
    );
    setEditLineProductId("");
    setEditLineQty("1");
    setEditError(null);
  };

  const handleEditAddLine = async () => {
    if (!editLineProductId) return;
    const qty = Number(editLineQty) || 1;
    const product = productMap.get(editLineProductId);
    const unitDefaults = defaultLineUnit(product);
    const price = (product?.costPrice || 0) * unitDefaults.unitFactor;
    setEditLines((prev) => {
      const existing = prev.find((l) => l.productId === editLineProductId);
      if (existing) {
        return prev.map((l) => (l.productId === editLineProductId ? { ...l, quantity: l.quantity + qty } : l));
      }
      return [...prev, { productId: editLineProductId, quantity: qty, unitPrice: price, ...unitDefaults }];
    });
    setEditLineProductId("");
    setEditLineQty("1");
  };

  const handleEditRemoveLine = (productId: string) => {
    setEditLines((prev) => prev.filter((l) => l.productId !== productId));
  };

  const handleEditLinePriceChange = (productId: string, unitPrice: number) => {
    setEditLines((prev) => prev.map((l) => (l.productId === productId ? { ...l, unitPrice } : l)));
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPo) return;
    if (!editSupplierId) {
      setEditError("Pilih vendor terlebih dahulu.");
      return;
    }
    if (editLines.length === 0) {
      setEditError("Tambahkan minimal 1 item barang.");
      return;
    }
    if (editLines.some((l) => l.unitPrice <= 0)) {
      setEditError("Setiap item harus punya harga satuan lebih dari 0.");
      return;
    }
    setIsEditSubmitting(true);
    setEditError(null);
    try {
      const supp = suppliers.find((s) => s.id === editSupplierId);
      await procurementApi.updatePurchaseOrder(editingPo.id, {
        supplierId: editSupplierId,
        supplierName: supp?.name || editingPo.supplierName,
        expectedDate: editExpectedDate,
        freightScheme: editFreightScheme,
        freightCost: editEffectiveFreightCost,
        additionalCost: editParsedAdditionalCost,
        vatRate: editingPo.vatRate,
        qualityNotes: editQualityNotes,
        supplierSoNumber: editSupplierSoNumber.trim() || undefined,
        supplierInvoiceNumber: editSupplierInvoiceNumber.trim() || undefined,
        supplierRefNo: editSupplierRefNo.trim(),
        paymentSchedule: editPaymentSchedule,
        lines: editLines,
      });
      fetchPOs();
      setEditingPo(null);
      setNotice(`Pesanan Pembelian "${editingPo.orderNo}" berhasil diperbarui.`);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : "Gagal menyimpan perubahan PO.");
    } finally {
      setIsEditSubmitting(false);
    }
  };

  const saveSupplierRef = async (po: PurchaseOrderItem) => {
    const value = detailSupplierRef.trim();
    if (value === (po.supplierRefNo || "")) return;
    setSavingSupplierRef(true);
    setSupplierRefSaved(false);
    try {
      await procurementApi.setPurchaseOrderSupplierRef(po.id, value);
      setSelectedPo((prev) => (prev && prev.id === po.id ? { ...prev, supplierRefNo: value } : prev));
      setNotice(`Referensi supplier untuk "${po.orderNo}" disimpan.`);
      setSupplierRefSaved(true);
      fetchPOs();
    } catch (err) {
      setDetailSupplierRef(po.supplierRefNo || "");
      setNotice(err instanceof Error ? `Gagal menyimpan referensi supplier: ${err.message}` : "Gagal menyimpan referensi supplier.");
    } finally {
      setSavingSupplierRef(false);
    }
  };

  const handleApprove = async (po: PurchaseOrderItem) => {
    const ok = await confirm({
      title: "Setujui Pesanan Pembelian",
      message: `Setujui Pesanan Pembelian "${po.orderNo}"?`,
      confirmText: "Setujui",
      variant: "default",
    });
    if (!ok) return;

    setActingId(po.id);
    try {
      const res = await procurementApi.approvePurchaseOrder(po.id);
      const updatedStatus = (res.data?.status || "approved").toLowerCase();
      fetchPOs();
      fetchApprovals();
      if (selectedPo && selectedPo.id === po.id) {
        setSelectedPo((prev) => (prev ? { ...prev, status: updatedStatus } : null));
      }
      setNotice(
        updatedStatus === "approved"
          ? `Pesanan Pembelian "${po.orderNo}" berhasil disetujui.`
          : `Tahap approval Pesanan Pembelian "${po.orderNo}" disetujui dan diteruskan ke level berikutnya.`
      );
    } catch (err) {
      await alert({
        title: "Gagal Menyetujui PO",
        message: err instanceof Error ? err.message : "Gagal menyetujui PO.",
        variant: "destructive",
      });
    } finally {
      setActingId(null);
    }
  };

  const handleReject = async (po: PurchaseOrderItem) => {
    const comments = await prompt({
      title: "Tolak Pesanan Pembelian",
      message: `Masukkan alasan penolakan Pesanan Pembelian "${po.orderNo}":`,
      placeholder: "Tuliskan alasan penolakan (opsional)...",
      confirmText: "Tolak PO",
      cancelText: "Batal",
      variant: "destructive",
      inputType: "textarea",
    });
    if (comments === null) return;

    setActingId(po.id);
    try {
      await procurementApi.rejectPurchaseOrder(po.id, comments.trim());
      fetchPOs();
      fetchApprovals();
      if (selectedPo && selectedPo.id === po.id) {
        setSelectedPo((prev) => (prev ? { ...prev, status: "rejected" } : null));
      }
      setNotice(`Pesanan Pembelian "${po.orderNo}" telah ditolak.`);
    } catch (err) {
      await alert({
        title: "Gagal Menolak PO",
        message: err instanceof Error ? err.message : "Gagal menolak PO.",
        variant: "destructive",
      });
    } finally {
      setActingId(null);
    }
  };

  const columns: Column<PurchaseOrderItem>[] = [
    {
      key: "orderNo",
      header: "PO Number",
      sortable: true,
      render: (po) => (
        <div className="flex flex-col items-start gap-0.5">
          <button
            type="button"
            onClick={() => setSelectedPo(po)}
            className="font-mono text-xs font-bold text-brand-primary hover:underline cursor-pointer text-left"
          >
            {po.orderNo}
          </button>
          <div className="flex items-center gap-1 flex-wrap">
            {po.purchaseRequestId ? (
              <span className="px-1.5 py-0.2 rounded bg-purple-50 text-purple-700 text-[9px] font-medium border border-purple-200">
                Dari PR
              </span>
            ) : (
              <span className="text-[9px] text-muted-foreground">PO Mandiri</span>
            )}
            {po.salesOrderNo && (
              <span className="px-1.5 py-0.2 rounded bg-blue-50 text-blue-700 text-[9px] font-mono border border-blue-200">
                SO: {po.salesOrderNo}
              </span>
            )}
          </div>
        </div>
      ),
    },
    {
      key: "supplierName",
      header: "Vendor",
      sortable: true,
      render: (po) => <span className="text-xs font-semibold text-foreground">{po.supplierName}</span>,
    },
    {
      key: "supplierRefNo",
      header: "Ref. Supplier",
      sortable: true,
      render: (po) => <span className="font-mono text-xs text-foreground">{po.supplierRefNo || "-"}</span>,
    },
    {
      key: "paymentTerm",
      header: "Termin (TOP)",
      hiddenBelow: "lg",
      render: (po) => <span className="text-xs text-foreground font-medium">{po.paymentTerm || "-"}</span>,
    },
    {
      key: "orderDate",
      header: "Order Date",
      hiddenBelow: "md",
      render: (po) => <span className="text-xs text-muted-foreground">{po.orderDate}</span>,
    },
    {
      key: "expectedDate",
      header: "Expected Delivery",
      hiddenBelow: "md",
      render: (po) => <span className="text-xs font-medium text-foreground">{po.expectedDate}</span>,
    },
    {
      key: "totalAmount",
      header: "Total Biaya",
      align: "right",
      sortable: true,
      render: (po) => {
        if (!canViewPrices("procurement")) {
          return <span className="text-xs text-muted-foreground">—</span>;
        }
        const baseCurrency = currencies.find((c) => c.isBase)?.code || "IDR";
        const hasForeignCurrency = po.currency && po.currency !== baseCurrency;
        return (
          <div className="flex flex-col items-end">
            <MoneyDisplay
              amount={po.totalAmount}
              currency={po.currency || baseCurrency}
              className="text-xs font-bold text-foreground"
            />
            {hasForeignCurrency && po.baseAmount != null && (
              <span className="text-[11px] text-muted-foreground">
                ≈ {formatCurrency(po.baseAmount, baseCurrency)}
              </span>
            )}
          </div>
        );
      },
    },
    withApprovalBy("purchase_order", {
      key: "status",
      header: "Status",
      render: (po) => <StatusBadge status={po.status} />,
    }),
    createdByColumn<PurchaseOrderItem>(),
    {
      key: "id",
      header: "Aksi",
      align: "right",
      render: (po) => {
        const poStatus = (po.status || "").toLowerCase();
        const isDraft = poStatus === "draft";
        const isRevised = poStatus === "revised";
        const isRejected = poStatus === "rejected";
        const isPending = poStatus === "pending_approval";
        const canAct =
          isPending &&
          !isOwn(po.createdByEmail) &&
          canUserApprove(
            currentUser?.role,
            currentUser?.email,
            po.createdByEmail,
            activeApprovals[po.id],
            po.status,
            { roleName, roleNames, roleId: currentUser?.roleId, roleIds, mayApproveModule: mayApprove }
          );

        return (
          <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
            {/* Detail Button - Always Available */}
            <Button
              size="icon"
              variant="ghost"
              className="h-7 w-7 text-muted-foreground hover:text-brand-primary"
              title="Lihat Detail & Timeline"
              onClick={() => setSelectedPo(po)}
            >
              <Eye className="h-4 w-4" />
            </Button>

            {/* Print Button - Available when Approved */}
            {(po.status || "").toLowerCase() === "approved" && (
              <Button
                size="icon"
                variant="ghost"
                className="h-7 w-7 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50"
                title="Cetak Dokumen PO Resmi"
                onClick={() => handleOpenPrint(po)}
              >
                <Printer className="h-4 w-4" />
              </Button>
            )}

            {/* Draft / Revised / Rejected Actions sesuai siklus 5-status */}
            {(isDraft || isRevised || isRejected) && (
              <Button
                size="icon"
                variant="ghost"
                className="h-7 w-7 text-muted-foreground hover:text-foreground"
                title={isRejected ? "Revisi PO" : isRevised ? "Edit Revisi PO" : "Ubah Draft PO"}
                onClick={() => handleOpenEdit(po)}
              >
                <Edit className="h-4 w-4" />
              </Button>
            )}
            {(isDraft || isRejected) && canDeletePO && (
              <Button
                size="icon"
                variant="ghost"
                className="h-7 w-7 text-rose-600 hover:text-rose-700"
                title="Hapus PO"
                disabled={actingId === po.id}
                onClick={() => handleDelete(po)}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            )}
            {(isDraft || isRevised) && (
              <Button
                size="sm"
                variant="outline"
                className="h-7 gap-1 text-[11px] font-semibold text-brand-primary border-brand-primary/30 hover:bg-brand-tint"
                title="Kirim untuk Approval Atasan"
                onClick={() => handleSendForApproval(po)}
              >
                <Send className="h-3 w-3" /> Kirim
              </Button>
            )}

            {/* Approval Actions: Only when Pending and user is authorized */}
            {canAct && (
              <>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={actingId === po.id}
                  onClick={() => handleReject(po)}
                  className="h-7 gap-1 text-[11px] font-bold border-rose-300 text-rose-700 hover:bg-rose-50"
                >
                  <X className="h-3 w-3" /> Tolak
                </Button>
                <Button
                  size="sm"
                  variant="gradient"
                  disabled={actingId === po.id}
                  onClick={() => handleApprove(po)}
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

  const displayedPOs = React.useMemo(() => {
    if (allProducts.length === 0) return pos;
    return pos.filter((po) => {
      if (!po.lines || po.lines.length === 0) return true;
      return po.lines.every((l) => {
        const p = productMap.get(l.productId);
        return p ? isProductActive(p) : false;
      });
    });
  }, [pos, allProducts, productMap]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pesanan Pembelian"
        description="Terbitkan pesanan resmi ke vendor, pantau pemenuhan, dan tinjau komitmen pembayaran."
      >
        <Button variant="outline" size="sm" className="h-9 gap-1.5 text-xs" onClick={handleExport}>
          <Download className="h-3.5 w-3.5" /> Export
        </Button>
        {canCreatePO && (
          <Button
            variant="gradient"
            size="sm"
            className="h-9 gap-1.5 text-xs font-semibold"
            onClick={() => setIsNewOpen(true)}
          >
            <Plus className="h-3.5 w-3.5" /> Create Pesanan Pembelian
          </Button>
        )}
      </PageHeader>

      {loadError && (
        <div className="px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
          {loadError}
        </div>
      )}
      {notice && (
        <div className="px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-semibold flex items-center justify-between">
          <span>{notice}</span>
          <button onClick={() => setNotice(null)} className="text-emerald-700 hover:text-emerald-950">×</button>
        </div>
      )}

      {isLoading ? (
        <div className="py-10 text-center text-xs text-muted-foreground">Memuat data...</div>
      ) : (
        <DataTable
          columns={columns}
          data={displayedPOs}
          searchKey="orderNo"
          searchPlaceholder="Search PO number or vendor..."
          onRowClick={(item) => setSelectedPo(item)}
        />
      )}

      {/* Create PO Dialog */}
      <GlobalModal
        open={isNewOpen}
        onOpenChange={setIsNewOpen}
        size="lg"
        contentClassName="grid-cols-[minmax(0,1fr)]"
        title="Buat Pesanan Pembelian (Draft)"
      >
          <form onSubmit={handleCreatePO} className="min-w-0 space-y-3">
            {directSoNo && (
              <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                <div className="flex items-center gap-1.5 font-medium">
                  <span className="font-semibold">Direct PO (Need PR = False):</span>
                  <span>Terkait Sales Order #{directSoNo}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setDirectSoId(null);
                    setDirectSoNo(null);
                  }}
                  className="text-emerald-700 hover:text-emerald-900"
                  title="Hapus kaitan Sales Order"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
            <div className="space-y-1">
              <label className="text-xs font-semibold text-foreground">Vendor</label>
              <SearchableSupplierSelect
                suppliers={selectableSuppliers}
                value={supplierId}
                placeholder="Pilih / ketik nama atau kode vendor..."
                onChange={(sup) => applySupplier(sup?.id || "")}
              />
              <SupplierCertWarning supplierId={supplierId} />
              {selectedSupplier && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[11px] text-muted-foreground">
                  <span className="font-medium">Kode Vendor:</span>
                  {(selectedSupplier.codes && selectedSupplier.codes.length > 0
                    ? selectedSupplier.codes
                    : selectedSupplier.code
                    ? [{ id: selectedSupplier.id, code: selectedSupplier.code, batchCode: selectedSupplier.batchCode }]
                    : []
                  ).map((c) => (
                    <span
                      key={c.id || c.code}
                      className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-brand-primary bg-brand-primary/10 px-1.5 py-0.5 rounded border border-brand-primary/20"
                    >
                      {c.code}
                      {c.batchCode && <span className="text-emerald-800 font-semibold">({c.batchCode})</span>}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-foreground">Sumber Permintaan Pembelian (Opsional)</label>
              <SearchSelect
                value={prId}
                onChange={(e) => handleSelectPR(e.target.value)}
                className="flex h-10 w-full rounded-lg border border-border bg-white px-3 py-2 text-sm text-foreground shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/30 focus-visible:border-brand-primary"
              >
                <option value="">-- Tanpa PR (Pembelian Langsung ke Vendor) --</option>
                {visiblePRs.map((pr) => {
                  const prodNames = (pr.lines || [])
                    .map((l) => productMap.get(l.productId)?.name)
                    .filter((n): n is string => Boolean(n));
                  const prodSummary =
                    prodNames.length > 0
                      ? prodNames.slice(0, 2).join(", ") + (prodNames.length > 2 ? ` +${prodNames.length - 2}` : "")
                      : `${pr.lines?.length || 0} item`;
                  return (
                    <option key={pr.id} value={pr.id}>
                      {pr.requestNo} — {prodSummary} — {pr.department}{pr.supplierName ? ` (${pr.supplierName})` : ""} {pr.salesOrderNo ? `[SO: ${pr.salesOrderNo}]` : ""}
                    </option>
                  );
                })}
              </SearchSelect>
              {prId && approvedPRs.find((p) => p.id === prId)?.salesOrderNo && (
                <p className="text-[11px] text-blue-700 font-medium">
                  PR ini terhubung ke Sales Order: <span className="font-mono font-bold">{approvedPRs.find((p) => p.id === prId)?.salesOrderNo}</span>
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-foreground">Expected Delivery</label>
                <Input type="date" value={expectedDate} onChange={(e) => setExpectedDate(e.target.value)} required />
              </div>
              <div className="space-y-1 min-w-0">
                <label className="text-xs font-semibold text-foreground">Mata Uang</label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="flex h-10 w-full rounded-lg border border-border bg-white px-3 py-2 text-sm text-foreground shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/30 focus-visible:border-brand-primary"
                >
                  <CurrencyOptions value={currency} />
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-foreground">Term of Payment (TOP)</label>
                <SearchSelect
                  value={paymentTermId}
                  onChange={(e) => {
                    const pt = paymentTerms.find((p) => p.id === e.target.value);
                    setPaymentTermId(e.target.value);
                    setPaymentTerm(pt ? pt.name : "");
                  }}
                  className="flex h-10 w-full rounded-lg border border-border bg-white px-3 py-2 text-sm text-foreground shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/30"
                >
                  <option value="">-- Pilih TOP --</option>
                  {paymentTerms.map((pt) => (
                    <option key={pt.id} value={pt.id}>
                      {pt.name} ({pt.days} hari)
                    </option>
                  ))}
                </SearchSelect>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-foreground">Tarif Pajak (PPN Masukan)</label>
                <SearchSelect
                  value={taxRateId}
                  onChange={(e) => setTaxRateId(e.target.value)}
                  className="flex h-10 w-full rounded-lg border border-border bg-white px-3 py-2 text-sm text-foreground shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/30"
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

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-foreground">Skema Ongkir</label>
                <select
                  value={freightScheme}
                  onChange={(e) => {
                    const next = e.target.value;
                    setFreightScheme(next);
                    if (next === "franco") setFreightCost("0");
                  }}
                  className="flex h-10 w-full rounded-lg border border-border bg-white px-3 py-2 text-sm text-foreground shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/30 focus-visible:border-brand-primary"
                >
                  <option value="franco">Franco (Ditanggung Vendor)</option>
                  <option value="loco">Loco (Ditanggung Pembeli)</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-foreground">Biaya Ongkir (Loco)</label>
                <Input
                  type="number"
                  min={0}
                  value={freightCost}
                  disabled={freightScheme === "franco"}
                  onChange={(e) => setFreightCost(e.target.value)}
                  placeholder="0"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-foreground">Biaya Tambahan</label>
                <Input
                  type="number"
                  min={0}
                  value={additionalCost}
                  onChange={(e) => setAdditionalCost(e.target.value)}
                  placeholder="0"
                />
              </div>
            </div>

            <PaymentScheduleEditor value={paymentSchedule} onChange={setPaymentSchedule} />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-foreground">No. SO Supplier (opsional)</label>
                <Input value={supplierSoNumber} onChange={(e) => setSupplierSoNumber(e.target.value)} placeholder="Untuk cross-check..." />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-foreground">No. Invoice Supplier (opsional)</label>
                <Input value={supplierInvoiceNumber} onChange={(e) => setSupplierInvoiceNumber(e.target.value)} placeholder="Jika sudah ada..." />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-foreground">Referensi Invoice / Sales Order Supplier</label>
              <Input value={supplierRefNo} onChange={(e) => setSupplierRefNo(e.target.value)} maxLength={100} />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-foreground">Syarat Mutu / Standar Kualitas</label>
              <Input value={qualityNotes} onChange={(e) => setQualityNotes(e.target.value)} placeholder="Standar mutu..." />
            </div>

            {/* Line items */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground">Item Pesanan</label>
              <div className="rounded-lg border border-border bg-slate-50/60 p-3 space-y-3">
                {poLines.length === 0 ? (
                  <p className="text-xs text-muted-foreground text-center py-2">
                    Belum ada item. Pilih produk di bawah atau pilih PR di atas.
                  </p>
                ) : (
                  <div className="erp-table-wrap">
                    <table className="erp-table text-xs">
                      <thead className="bg-slate-50 text-muted-foreground border-b border-border">
                        <tr>
                          <th className="py-1.5 px-3 text-left font-medium">Produk</th>
                          <th className="py-1.5 px-3 text-center font-medium">Qty</th>
                          <th className="py-1.5 px-3 text-right font-medium">Harga Satuan</th>
                          <th className="py-1.5 px-3 text-right font-medium">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {poLines.map((l) => {
                          const product = productMap.get(l.productId);
                          return (
                            <tr key={l.productId}>
                              <td className="py-2 px-3">
                                <div className="font-medium text-foreground">{product?.name || l.productId}</div>
                                {product?.sku && <div className="text-[10px] text-muted-foreground font-mono">{product.sku}</div>}
                              </td>
                              <td className="py-2 px-3 text-center font-semibold">
                                {l.quantity}x
                                <LineUnitControl
                                  product={product}
                                  value={l}
                                  onChange={(u) => handleLineUnitChange(setPoLines, l.productId, u)}
                                />
                              </td>
                              <td className="py-2 px-3 text-right">
                                <Input
                                  type="number"
                                  min={1}
                                  value={l.unitPrice}
                                  onChange={(e) => handleLinePriceChange(l.productId, Number(e.target.value))}
                                  className="h-7 w-24 text-xs text-right"
                                />
                              </td>
                              <td className="py-2 px-3 text-right">
                                <button
                                  type="button"
                                  onClick={() => handleRemoveLine(l.productId)}
                                  className="text-rose-600 hover:underline text-[11px] font-medium"
                                >
                                  Hapus
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                    <div className="px-3 py-2 bg-slate-50 border-t border-border text-xs space-y-1">
                      <div className="flex justify-between text-muted-foreground">
                        <span>Subtotal Barang</span>
                        <span>{formatCurrency(itemsSubtotal, currency || "IDR")}</span>
                      </div>
                      {effectiveFreightCost > 0 && (
                        <div className="flex justify-between text-muted-foreground">
                          <span>Biaya Ongkir (Loco)</span>
                          <span>{formatCurrency(effectiveFreightCost, currency || "IDR")}</span>
                        </div>
                      )}
                      {parsedAdditionalCost > 0 && (
                        <div className="flex justify-between text-muted-foreground">
                          <span>Biaya Tambahan</span>
                          <span>{formatCurrency(parsedAdditionalCost, currency || "IDR")}</span>
                        </div>
                      )}
                      {vatAmount > 0 && (
                        <div className="flex justify-between text-muted-foreground">
                          <span>PPN</span>
                          <span>{formatCurrency(vatAmount, currency || "IDR")}</span>
                        </div>
                      )}
                      <div className="flex justify-between items-center pt-1 border-t border-border/70 font-bold text-foreground">
                        <span>Total</span>
                        <span>{formatCurrency(totalAmount, currency || "IDR")}</span>
                      </div>
                    </div>
                  </div>
                )}

                <div className="flex gap-1.5">
                  <SearchSelect
                    value={lineProductId}
                    onChange={(e) => setLineProductId(e.target.value)}
                    className="flex h-10 flex-1 min-w-0 rounded-lg border border-border bg-white px-3 py-2 text-sm text-foreground shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/30 focus-visible:border-brand-primary"
                  >
                    <option value="">Pilih produk...</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>
                    ))}
                  </SearchSelect>
                  <Input
                    type="number"
                    min={1}
                    value={lineQty}
                    onChange={(e) => setLineQty(e.target.value)}
                    className="w-16 shrink-0 bg-white"
                  />
                  <Button type="button" variant="outline" size="sm" onClick={handleAddLine} className="h-10 text-xs shrink-0 bg-white">
                    Tambah
                  </Button>
                </div>
              </div>
            </div>

            {formError && <p className="text-xs text-rose-600 font-semibold">{formError}</p>}
            <GlobalModalFooter>
              <Button type="submit" variant="gradient" className="text-xs font-semibold">
                Simpan Sebagai Draft
              </Button>
            </GlobalModalFooter>
          </form>
      </GlobalModal>

      {/* Edit PO Dialog (Draft only) */}
      <GlobalModal
        open={!!editingPo}
        onOpenChange={(open) => !open && !isEditSubmitting && setEditingPo(null)}
        dismissible={!isEditSubmitting}
        size="lg"
        contentClassName="grid-cols-[minmax(0,1fr)]"
        title={`Edit Pesanan Pembelian (${editingPo?.orderNo})`}
      >
          <form onSubmit={handleSaveEdit} className="min-w-0 space-y-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-foreground">Vendor</label>
              <SearchableSupplierSelect
                suppliers={suppliers.filter((s) => s.id === editSupplierId || selectableSuppliers.some((x) => x.id === s.id))}
                value={editSupplierId}
                placeholder="Pilih / ketik nama atau kode vendor..."
                onChange={(sup) => setEditSupplierId(sup?.id || "")}
              />
              <SupplierCertWarning supplierId={editSupplierId} />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-foreground">Expected Delivery</label>
                <Input type="date" value={editExpectedDate} onChange={(e) => setEditExpectedDate(e.target.value)} required />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-foreground">Skema Ongkir</label>
                <select
                  value={editFreightScheme}
                  onChange={(e) => {
                    const next = e.target.value;
                    setEditFreightScheme(next);
                    if (next === "franco") setEditFreightCost("0");
                  }}
                  className="flex h-10 w-full rounded-lg border border-border bg-white px-3 py-2 text-sm text-foreground shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/30 focus-visible:border-brand-primary"
                >
                  <option value="franco">Franco (Ditanggung Vendor)</option>
                  <option value="loco">Loco (Ditanggung Pembeli)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-foreground">Biaya Ongkir (Loco)</label>
                <Input
                  type="number"
                  min={0}
                  value={editFreightCost}
                  disabled={editFreightScheme === "franco"}
                  onChange={(e) => setEditFreightCost(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-foreground">Biaya Tambahan</label>
                <Input
                  type="number"
                  min={0}
                  value={editAdditionalCost}
                  onChange={(e) => setEditAdditionalCost(e.target.value)}
                  placeholder="0"
                />
              </div>
            </div>

            <PaymentScheduleEditor value={editPaymentSchedule} onChange={setEditPaymentSchedule} />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-foreground">No. SO Supplier (opsional)</label>
                <Input value={editSupplierSoNumber} onChange={(e) => setEditSupplierSoNumber(e.target.value)} placeholder="Untuk cross-check..." />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-foreground">No. Invoice Supplier (opsional)</label>
                <Input value={editSupplierInvoiceNumber} onChange={(e) => setEditSupplierInvoiceNumber(e.target.value)} placeholder="Jika sudah ada..." />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-foreground">Referensi Invoice / Sales Order Supplier</label>
              <Input value={editSupplierRefNo} onChange={(e) => setEditSupplierRefNo(e.target.value)} maxLength={100} />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-foreground">Syarat Mutu</label>
              <Input value={editQualityNotes} onChange={(e) => setEditQualityNotes(e.target.value)} />
            </div>

            {/* Line items in Edit */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground">Item Pesanan</label>
              <div className="rounded-lg border border-border bg-slate-50/60 p-3 space-y-3">
                {editLines.length === 0 ? (
                  <p className="text-xs text-muted-foreground text-center py-2">Belum ada item.</p>
                ) : (
                  <div className="erp-table-wrap">
                    <table className="erp-table text-xs">
                      <thead className="bg-slate-50 text-muted-foreground border-b border-border">
                        <tr>
                          <th className="py-1.5 px-3 text-left font-medium">Produk</th>
                          <th className="py-1.5 px-3 text-center font-medium">Qty</th>
                          <th className="py-1.5 px-3 text-right font-medium">Harga Satuan</th>
                          <th className="py-1.5 px-3 text-right font-medium">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {editLines.map((l) => {
                          const product = productMap.get(l.productId);
                          return (
                            <tr key={l.productId}>
                              <td className="py-2 px-3">
                                <div className="font-medium text-foreground">{product?.name || l.productId}</div>
                                {product?.sku && <div className="text-[10px] text-muted-foreground font-mono">{product.sku}</div>}
                              </td>
                              <td className="py-2 px-3 text-center font-semibold">
                                {l.quantity}x
                                <LineUnitControl
                                  product={product}
                                  value={l}
                                  onChange={(u) => handleLineUnitChange(setEditLines, l.productId, u)}
                                />
                              </td>
                              <td className="py-2 px-3 text-right">
                                <Input
                                  type="number"
                                  min={1}
                                  value={l.unitPrice}
                                  onChange={(e) => handleEditLinePriceChange(l.productId, Number(e.target.value))}
                                  className="h-7 w-24 text-xs text-right"
                                />
                              </td>
                              <td className="py-2 px-3 text-right">
                                <button
                                  type="button"
                                  onClick={() => handleEditRemoveLine(l.productId)}
                                  className="text-rose-600 hover:underline text-[11px] font-medium"
                                >
                                  Hapus
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                    <div className="px-3 py-2 bg-slate-50 border-t border-border text-xs space-y-1">
                      <div className="flex justify-between text-muted-foreground">
                        <span>Subtotal Barang</span>
                        <span>{formatCurrency(editItemsSubtotal, editingPo?.currency || "IDR")}</span>
                      </div>
                      {editEffectiveFreightCost > 0 && (
                        <div className="flex justify-between text-muted-foreground">
                          <span>Biaya Ongkir (Loco)</span>
                          <span>{formatCurrency(editEffectiveFreightCost, editingPo?.currency || "IDR")}</span>
                        </div>
                      )}
                      {editParsedAdditionalCost > 0 && (
                        <div className="flex justify-between text-muted-foreground">
                          <span>Biaya Tambahan</span>
                          <span>{formatCurrency(editParsedAdditionalCost, editingPo?.currency || "IDR")}</span>
                        </div>
                      )}
                      {editVatAmount > 0 && (
                        <div className="flex justify-between text-muted-foreground">
                          <span>PPN</span>
                          <span>{formatCurrency(editVatAmount, editingPo?.currency || "IDR")}</span>
                        </div>
                      )}
                      <div className="flex justify-between items-center pt-1 border-t border-border/70 font-bold text-foreground">
                        <span>Total</span>
                        <span>{formatCurrency(editTotalAmount, editingPo?.currency || "IDR")}</span>
                      </div>
                    </div>
                  </div>
                )}

                <div className="flex gap-1.5">
                  <SearchSelect
                    value={editLineProductId}
                    onChange={(e) => setEditLineProductId(e.target.value)}
                    className="flex h-10 flex-1 min-w-0 rounded-lg border border-border bg-white px-3 py-2 text-sm text-foreground shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/30 focus-visible:border-brand-primary"
                  >
                    <option value="">Pilih produk...</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>
                    ))}
                  </SearchSelect>
                  <Input
                    type="number"
                    min={1}
                    value={editLineQty}
                    onChange={(e) => setEditLineQty(e.target.value)}
                    className="w-16 shrink-0 bg-white"
                  />
                  <Button type="button" variant="outline" size="sm" onClick={handleEditAddLine} className="h-10 text-xs shrink-0 bg-white">
                    Tambah
                  </Button>
                </div>
              </div>
            </div>

            {editError && <p className="text-xs text-rose-600 font-semibold">{editError}</p>}
            <GlobalModalFooter>
              <Button type="button" variant="outline" onClick={() => setEditingPo(null)} disabled={isEditSubmitting}>
                Batal
              </Button>
              <Button type="submit" variant="gradient" disabled={isEditSubmitting} className="text-xs font-semibold">
                {isEditSubmitting ? "Menyimpan..." : "Simpan Perubahan"}
              </Button>
            </GlobalModalFooter>
          </form>
      </GlobalModal>

      {/* Detail Dialog with Full Information & Approval Timeline */}
      <GlobalModal
        open={!!selectedPo}
        onOpenChange={(open) => !open && setSelectedPo(null)}
        size="2xl"
        bodyClassName="space-y-4"
        header={
          selectedPo ? (
            <GlobalModalHeader>
              <div className="flex items-center justify-between pr-6">
                <div>
                  <GlobalModalTitle className="text-lg font-bold flex items-center gap-2">
                    <span>{selectedPo.orderNo}</span>
                    <StatusBadge status={selectedPo.status} />
                  </GlobalModalTitle>
                  <p className="text-xs text-muted-foreground pt-0.5">
                    Tanggal Order: {selectedPo.orderDate} • Dibuat oleh: <CreatedBy value={selectedPo.createdByEmail} />
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-muted-foreground block">Total Komitmen</span>
                  <MoneyDisplay amount={selectedPo.totalAmount} currency={selectedPo.currency} highlight className="text-base font-bold" />
                </div>
              </div>
            </GlobalModalHeader>
          ) : (
            <GlobalModalTitle className="sr-only">Detail Pesanan Pembelian</GlobalModalTitle>
          )
        }
      >
        {selectedPo && (
          <>

            {/* General Info Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs bg-slate-50/70 p-3.5 rounded-xl border border-border">
              <div>
                <span className="text-muted-foreground text-[11px] block">Vendor</span>
                <span className="font-semibold text-foreground">{selectedPo.supplierName}</span>
                <SupplierCertWarning supplierId={selectedPo.supplierId} />
              </div>
              <div>
                <span className="text-muted-foreground text-[11px] block">Estimasi Pengiriman</span>
                <span className="font-semibold text-foreground">{selectedPo.expectedDate}</span>
              </div>
              <div>
                <span className="text-muted-foreground text-[11px] block">Sumber Pengadaan</span>
                {selectedPo.purchaseRequestId ? (
                  <span className="font-medium text-purple-700">Dari PR yang Disetujui</span>
                ) : (
                  <span className="text-muted-foreground">PO Mandiri</span>
                )}
                {selectedPo.salesOrderNo && (
                  <span className="font-mono text-blue-700 block text-[10px]">SO: {selectedPo.salesOrderNo}</span>
                )}
              </div>
              <div className="col-span-2">
                <span className="text-muted-foreground text-[11px] block">Ref. Invoice / SO Supplier</span>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <Input
                    value={detailSupplierRef}
                    onChange={(e) => {
                      setDetailSupplierRef(e.target.value);
                      setSupplierRefSaved(false);
                    }}
                    maxLength={100}
                    aria-label="Referensi invoice atau sales order supplier"
                    placeholder="Isi referensi"
                    className="h-8 text-xs flex-1"
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        void saveSupplierRef(selectedPo);
                      }
                    }}
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={savingSupplierRef || detailSupplierRef.trim() === (selectedPo.supplierRefNo || "")}
                    onClick={() => void saveSupplierRef(selectedPo)}
                    className="h-8 px-2.5 text-xs shrink-0"
                  >
                    {savingSupplierRef ? "..." : "Update"}
                  </Button>
                </div>
                {supplierRefSaved && (
                  <span className="text-[10px] font-semibold text-emerald-700">Tersimpan</span>
                )}
              </div>
              <div>
                <span className="text-muted-foreground text-[11px] block">Skema Ongkir</span>
                <span className="font-semibold capitalize text-foreground">{selectedPo.freightScheme || "Franco"}</span>
                {(selectedPo.freightScheme || "").toLowerCase() === "loco" && (selectedPo.freightCost || 0) > 0 && (
                  <MoneyDisplay amount={selectedPo.freightCost || 0} currency={selectedPo.currency} className="block text-[11px] font-semibold text-emerald-700" />
                )}
              </div>
              <div>
                <span className="text-muted-foreground text-[11px] block">Status Dokumen</span>
                <span className="font-semibold text-foreground">{formatStatusLabel(selectedPo.status)}</span>
              </div>
            </div>

            {/* Line Items Table */}
            <div className="space-y-1.5">
              <h4 className="text-xs font-bold text-foreground">Rincian Item Pesanan Pembelian</h4>
              <div className="erp-table-wrap">
                <table className="erp-table text-xs">
                  <thead className="bg-slate-50 text-muted-foreground border-b border-border">
                    <tr>
                      <th className="py-2 px-3 text-left font-semibold">Nama Produk</th>
                      <th className="py-2 px-3 text-center font-semibold">Qty</th>
                      <th className="py-2 px-3 text-right font-semibold">Harga Satuan</th>
                      <th className="py-2 px-3 text-right font-semibold">Subtotal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {selectedPo.lines && selectedPo.lines.length > 0 ? (
                      selectedPo.lines.map((l, idx) => {
                        const product = productMap.get(l.productId);
                        return (
                          <tr key={idx}>
                            <td className="py-2 px-3">
                              <span className="font-medium text-foreground">{product?.name || l.productId}</span>
                              {product?.sku && (
                                <span className="block text-[10px] text-muted-foreground font-mono">{product.sku}</span>
                              )}
                            </td>
                            <td className="py-2 px-3 text-center font-semibold">{formatQtyWithBase(l.quantity, l, product)}</td>
                            <td className="py-2 px-3 text-right text-muted-foreground">
                              <MoneyDisplay amount={l.unitPrice} currency={selectedPo.currency} />
                            </td>
                            <td className="py-2 px-3 text-right font-bold text-foreground">
                              <MoneyDisplay amount={l.subtotal || l.quantity * l.unitPrice} currency={selectedPo.currency} />
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan={4} className="py-3 text-center text-muted-foreground">
                          Rincian item tidak tersedia.
                        </td>
                      </tr>
                    )}
                  </tbody>
                  <tfoot>
                    {(() => {
                      const detailSubtotal = (selectedPo.lines || []).reduce(
                        (sum, l) => sum + (l.subtotal || l.quantity * l.unitPrice),
                        0
                      );
                      const detailFreight =
                        (selectedPo.freightScheme || "").toLowerCase() === "loco"
                          ? selectedPo.freightCost || 0
                          : 0;
                      const detailAdditional = selectedPo.additionalCost || 0;
                      const detailVat = purchaseOrderVatInTotal(selectedPo);
                      return (
                        <>
                          <tr>
                            <td colSpan={3} className="py-1.5 px-3 text-right text-muted-foreground font-medium">
                              Subtotal Barang
                            </td>
                            <td className="py-1.5 px-3 text-right font-semibold text-foreground">
                              <MoneyDisplay amount={detailSubtotal} currency={selectedPo.currency} />
                            </td>
                          </tr>
                          {detailFreight > 0 && (
                            <tr>
                              <td colSpan={3} className="py-1.5 px-3 text-right text-muted-foreground font-medium">
                                Biaya Ongkir (Loco)
                              </td>
                              <td className="py-1.5 px-3 text-right font-semibold text-foreground">
                                <MoneyDisplay amount={detailFreight} currency={selectedPo.currency} />
                              </td>
                            </tr>
                          )}
                          {detailAdditional > 0 && (
                            <tr>
                              <td colSpan={3} className="py-1.5 px-3 text-right text-muted-foreground font-medium">
                                Biaya Tambahan
                              </td>
                              <td className="py-1.5 px-3 text-right font-semibold text-foreground">
                                <MoneyDisplay amount={detailAdditional} currency={selectedPo.currency} />
                              </td>
                            </tr>
                          )}
                          {detailVat > 0 && (
                            <tr>
                              <td colSpan={3} className="py-1.5 px-3 text-right text-muted-foreground font-medium">
                                PPN
                              </td>
                              <td className="py-1.5 px-3 text-right font-semibold text-foreground">
                                <MoneyDisplay amount={detailVat} currency={selectedPo.currency} />
                              </td>
                            </tr>
                          )}
                          <tr>
                            <td colSpan={3} className="py-2 px-3 text-right font-bold text-foreground">
                              Total Komitmen
                            </td>
                            <td className="py-2 px-3 text-right font-bold text-foreground">
                              <MoneyDisplay amount={selectedPo.totalAmount} currency={selectedPo.currency} highlight />
                            </td>
                          </tr>
                        </>
                      );
                    })()}
                  </tfoot>
                </table>
              </div>
            </div>

            {/* Interactive Timeline & Hierarchy Status */}
            <ApprovalTimeline
              documentType="purchase_order"
              documentId={selectedPo.id}
              creatorName={selectedPo.createdByEmail}
              createdAt={selectedPo.orderDate}
              currentStatus={selectedPo.status}
              onRequestLoaded={(req) => {
                if (req) {
                  setActiveApprovals((prev) => ({ ...prev, [selectedPo.id]: req }));
                }
              }}
            />

            <ProcurementDocumentSet entityType="purchase_order" entityId={selectedPo.id} compact />

            {/* Dialog Footer Actions */}
            <div className="flex items-center justify-between pt-3 border-t border-border">
              <Button variant="outline" size="sm" onClick={() => setSelectedPo(null)}>
                Tutup
              </Button>

              <div className="flex items-center gap-2">
                {/* Draft / Revised / Rejected Actions */}
                {["draft", "revised", "rejected"].includes((selectedPo.status || "").toLowerCase()) && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1.5 text-xs font-semibold"
                    onClick={() => {
                      const toEdit = selectedPo;
                      setSelectedPo(null);
                      handleOpenEdit(toEdit);
                    }}
                  >
                    <Edit className="h-3.5 w-3.5" />{" "}
                    {(selectedPo.status || "").toLowerCase() === "rejected"
                      ? "Revisi PO"
                      : (selectedPo.status || "").toLowerCase() === "revised"
                      ? "Edit Revisi"
                      : "Edit Draft"}
                  </Button>
                )}
                {["draft", "rejected"].includes((selectedPo.status || "").toLowerCase()) && canDeletePO && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1.5 text-xs font-semibold border-rose-200 text-rose-700"
                    disabled={actingId === selectedPo.id}
                    onClick={() => handleDelete(selectedPo)}
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Hapus
                  </Button>
                )}
                {["draft", "revised"].includes((selectedPo.status || "").toLowerCase()) && (
                  <Button
                    variant="gradient"
                    size="sm"
                    className="gap-1.5 text-xs font-semibold"
                    onClick={() => handleSendForApproval(selectedPo)}
                  >
                    <Send className="h-3.5 w-3.5" /> Kirim untuk Approval
                  </Button>
                )}

                {/* Approval Actions in Detail */}
                {(selectedPo.status || "").toLowerCase() === "pending_approval" &&
                  !isOwn(selectedPo.createdByEmail) &&
                  canUserApprove(
                    currentUser?.role,
                    currentUser?.email,
                    selectedPo.createdByEmail,
                    activeApprovals[selectedPo.id],
                    selectedPo.status,
                    { roleName, roleNames, roleId: currentUser?.roleId, roleIds, mayApproveModule: mayApprove }
                  ) && (
                    <>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={actingId === selectedPo.id}
                        className="border-rose-300 text-rose-700 hover:bg-rose-50 text-xs font-bold"
                        onClick={() => handleReject(selectedPo)}
                      >
                        <X className="h-3.5 w-3.5 mr-1" /> Tolak
                      </Button>
                      <Button
                        variant="gradient"
                        size="sm"
                        disabled={actingId === selectedPo.id}
                        className="text-xs font-bold"
                        onClick={() => handleApprove(selectedPo)}
                      >
                        <Check className="h-3.5 w-3.5 mr-1" /> Setujui
                      </Button>
                    </>
                  )}
                {/* Print Action in Detail for Approved PO */}
                {(selectedPo.status || "").toLowerCase() === "approved" && (
                  <Button
                    variant="gradient"
                    size="sm"
                    className="gap-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 shadow-sm"
                    onClick={() => {
                      const toPrint = selectedPo;
                      handleOpenPrint(toPrint);
                    }}
                  >
                    <Printer className="h-3.5 w-3.5" /> Cetak Dokumen PO
                  </Button>
                )}
              </div>
            </div>
          </>
        )}
      </GlobalModal>

      {/* PO Print Preview Dialog (Exact A4 PDF Layout) */}
      <PoPrintDialog
        open={isPrintOpen}
        onOpenChange={setIsPrintOpen}
        po={printPo}
        prNo={printPo?.purchaseRequestId ? prNumbers[printPo.purchaseRequestId] : undefined}
        products={products}
        suppliers={suppliers}
      />
    </div>
  );
}
