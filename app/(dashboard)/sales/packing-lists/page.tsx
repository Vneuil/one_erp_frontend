"use client";

import { createdByColumn } from "@/components/shared/people";
import * as React from "react";
import { useSearchParams } from "next/navigation";
import {
  Plus,
  Pencil,
  Trash2,
  Printer,
  Send,
  Ban,
  Package,
  Eye,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable, Column } from "@/components/data-table/data-table";
import { StatusBadge } from "@/components/shared/status-badge";
import {
  GlobalModal,
  GlobalModalFooter,
  GlobalModalHeader,
  GlobalModalTitle,
} from "@/components/shared/global-modal";
import { useConfirm, useAlert, usePrompt } from "@/components/shared/confirm-modal";
import { usePermission } from "@/lib/hooks/use-permission";
import { customersApi, namesShipToParty } from "@/lib/api/customers";
import {
  packingListsApi,
  tradeInvoicesApi,
  PackingList,
  PackingListLine,
  TradeInvoice,
} from "@/lib/api/sales";

const UNIT_PRESETS = ["Bags", "Pcs", "MT", "Pack", "Box", "Carton", "Drum"];

const selectClass =
  "flex h-9 w-full rounded-lg border border-border bg-white px-3 py-1.5 text-xs shadow-xs";

function derivePlNumberFromCi(ciNumber: string): string {
  const s = (ciNumber || "").trim();
  if (!s) return "";
  const upper = s.toUpperCase();
  if (upper.startsWith("CI") && s.length >= 3) {
    const sep = s[2];
    if (sep === " " || sep === "-" || sep === "/" || sep === ".") {
      return `PL${s.slice(2)}`;
    }
  }
  if (upper.startsWith("PL")) return s;
  return `PL-${s}`;
}

/** Mirrors the server: a number held by a cancelled PL gets the next free -R<n>. */
function nextPlNumber(number: string, all: PackingList[]): string {
  const find = (n: string) => all.find((p) => p.number.toLowerCase() === n.toLowerCase());
  if (find(number)?.status !== "cancelled") return number;
  const base = number.replace(/-R\d+$/i, "");
  let rev = 1;
  while (find(`${base}-R${rev}`)) rev++;
  return `${base}-R${rev}`;
}

function activePlForCi(ciId: string, all: PackingList[]): PackingList | undefined {
  return all.find((p) => p.tradeInvoiceId === ciId && p.status !== "cancelled");
}

function hasZeroWeight(lines: PackingListLine[]): boolean {
  // A row with no qty and no N.W is a packaging/note row (e.g. pallet).
  return lines.some(
    (l) =>
      (Number(l.quantity) > 0 || Number(l.netWeightKg) > 0) &&
      (!Number(l.netWeightKg) || !Number(l.grossWeightKg))
  );
}

/** Puts the party's name above its address, as printed on the PL. */
function withPartyName(name?: string, address?: string): string {
  const n = (name || "").trim();
  const a = (address || "").trim();
  if (!n || !a || a.toLowerCase().includes(n.toLowerCase())) return a;
  return `${n}\n${a}`;
}

function fmtNum(v: number): string {
  const rounded = Math.round((Number(v) || 0) * 1000) / 1000;
  if (Number.isInteger(rounded)) {
    return rounded.toLocaleString("en-US", { maximumFractionDigits: 0 });
  }
  return rounded.toLocaleString("en-US", { maximumFractionDigits: 3 });
}

function computeSayTotalPreview(lines: PackingListLine[], totalGW: number): string {
  const groups: { unit: string; qty: number }[] = [];
  const idxMap = new Map<string, number>();
  for (const l of lines) {
    const q = Number(l.quantity) || 0;
    if (q === 0) continue;
    const u = (l.unit || "Units").trim() || "Units";
    const key = u.toLowerCase();
    const existing = idxMap.get(key);
    if (existing !== undefined) {
      groups[existing].qty += q;
    } else {
      idxMap.set(key, groups.length);
      groups.push({ unit: u, qty: q });
    }
  }
  const qtyText =
    groups.length > 0
      ? groups.map((g) => `${fmtNum(g.qty)} ${g.unit}`).join(" + ")
      : "0 Items";
  const gw = (Number(totalGW) || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 3,
  });
  return `Say Total ${qtyText} around G.W ${gw} kg`;
}

const emptyLine = (): PackingListLine => ({
  itemCode: "",
  description: "",
  batchNumber: "",
  quantity: 0,
  unit: "Bags",
  netWeightKg: 0,
  grossWeightKg: 0,
  totalLabel: "",
  isSample: false,
});

function todayISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export default function PackingListsPage() {
  return (
    <React.Suspense
      fallback={
        <div className="p-8 text-center text-sm text-muted-foreground">
          Memuat Packing List...
        </div>
      }
    >
      <PackingListsContent />
    </React.Suspense>
  );
}

function PackingListsContent() {
  const searchParams = useSearchParams();
  const fromCiId = searchParams.get("fromCiId");

  const { canView, canCreate, canEdit, canDelete } = usePermission("packing-lists");
  const confirm = useConfirm();
  const alert = useAlert();
  const prompt = usePrompt();

  const [items, setItems] = React.useState<PackingList[]>([]);
  const [allPackingLists, setAllPackingLists] = React.useState<PackingList[]>([]);
  const [commercialInvoices, setCommercialInvoices] = React.useState<TradeInvoice[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [statusFilter, setStatusFilter] = React.useState<string>("");
  const [search, setSearch] = React.useState("");

  const [viewItem, setViewItem] = React.useState<PackingList | null>(null);
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [didAutoOpenCi, setDidAutoOpenCi] = React.useState(false);

  // Form state
  const [number, setNumber] = React.useState("");
  const [tradeInvoiceId, setTradeInvoiceId] = React.useState("");
  const [tradeInvoiceNumber, setTradeInvoiceNumber] = React.useState("");
  const [customerId, setCustomerId] = React.useState("");
  const [customerName, setCustomerName] = React.useState("");
  const [issueDate, setIssueDate] = React.useState(todayISO());
  const [refNumber, setRefNumber] = React.useState("");
  const [refLabel, setRefLabel] = React.useState("Ref #");
  const [purchaseContract, setPurchaseContract] = React.useState("");
  const [invoiceTo, setInvoiceTo] = React.useState("");
  const [deliverTo, setDeliverTo] = React.useState("");
  const [consigneeTaxId, setConsigneeTaxId] = React.useState("");
  const [consigneePhone, setConsigneePhone] = React.useState("");
  const [notifyParty, setNotifyParty] = React.useState("");
  const [unloadingPort, setUnloadingPort] = React.useState("");
  const [destination, setDestination] = React.useState("");
  const [containerNumber, setContainerNumber] = React.useState("");
  const [sealNumber, setSealNumber] = React.useState("");
  const [psSummary, setPsSummary] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [sayTotalOverride, setSayTotalOverride] = React.useState("");
  const [lines, setLines] = React.useState<PackingListLine[]>([emptyLine()]);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const [plRes, ciRes, allRes] = await Promise.all([
        packingListsApi.list({
          perPage: 100,
          status: statusFilter || undefined,
          search: search.trim() || undefined,
        }),
        tradeInvoicesApi
          .list({ kind: "CI", perPage: 100 })
          .catch(() => ({ data: [] as TradeInvoice[] })),
        // Unfiltered: tells which CIs and numbers are already taken.
        packingListsApi.list({ perPage: 100 }),
      ]);
      setAllPackingLists(allRes.data || []);
      setItems(plRes.data || []);
      setCommercialInvoices(ciRes.data || []);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat Packing List");
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search]);

  React.useEffect(() => {
    if (canView) {
      void load();
    } else {
      setLoading(false);
    }
  }, [canView, load]);

  const resetForm = () => {
    setEditingId(null);
    setNumber("");
    setTradeInvoiceId("");
    setTradeInvoiceNumber("");
    setCustomerId("");
    setCustomerName("");
    setIssueDate(todayISO());
    setRefNumber("");
    setRefLabel("Ref #");
    setPurchaseContract("");
    setInvoiceTo("");
    setDeliverTo("");
    setConsigneeTaxId("");
    setConsigneePhone("");
    setNotifyParty("");
    setUnloadingPort("");
    setDestination("");
    setContainerNumber("");
    setSealNumber("");
    setPsSummary("");
    setNotes("");
    setSayTotalOverride("");
    setLines([emptyLine()]);
  };

  /** Clears everything a CI fills in, so nothing carries over from a previous pick. */
  const clearCommercialInvoice = () => {
    setTradeInvoiceId("");
    setTradeInvoiceNumber("");
    setNumber("");
    setCustomerId("");
    setCustomerName("");
    setRefNumber("");
    setInvoiceTo("");
    setDeliverTo("");
    setConsigneePhone("");
    setDestination("");
    setLines([emptyLine()]);
  };

  const applyCommercialInvoice = React.useCallback((ci: TradeInvoice, all: PackingList[]) => {
    setTradeInvoiceId(ci.id);
    setTradeInvoiceNumber(ci.number);
    setNumber(nextPlNumber(derivePlNumberFromCi(ci.number), all));
    setCustomerId(ci.customerId || "");
    setCustomerName(ci.customerName || "");
    setRefNumber(ci.customerPoNumber || "");
    setInvoiceTo(withPartyName(ci.customerName, ci.billingAddress));
    setDeliverTo(withPartyName(ci.customerName, ci.shippingAddress));
    // A ship-to party replaces the customer's name as consignee.
    if (ci.customerId) {
      customersApi
        .getById(ci.customerId)
        .then((res) => {
          if (namesShipToParty(res.data, ci.shippingAddress)) setDeliverTo((ci.shippingAddress || "").trim());
        })
        .catch(() => {});
    }
    setConsigneePhone(ci.contactPhone || "");
    setDestination(ci.destination || "");
    if (ci.lines && ci.lines.length > 0) {
      setLines(
        ci.lines.map((l) => ({
          productId: l.productId,
          itemCode: l.itemCode || "",
          description: l.description || "",
          batchNumber: "",
          quantity: Number(l.quantity) || 0,
          unit: l.unit || "Bags",
          netWeightKg: Number(l.netWeightKg) || 0,
          grossWeightKg: 0,
          totalLabel: "",
          isSample: false,
        }))
      );
    } else {
      setLines([emptyLine()]);
    }
  }, []);

  React.useEffect(() => {
    if (!fromCiId || didAutoOpenCi || !canCreate) return;
    setDidAutoOpenCi(true);
    Promise.all([tradeInvoicesApi.get(fromCiId), packingListsApi.list({ perPage: 100 })])
      .then(async ([res, allRes]) => {
        const ci = res.data;
        if (!ci) return;
        const all = allRes.data || [];
        const active = activePlForCi(ci.id, all);
        if (ci.status === "cancelled" || active) {
          await alert({
            title: "Packing List tidak bisa dibuat",
            message: active
              ? `${ci.number} sudah punya Packing List ${active.number}. Batalkan dulu Packing List tersebut.`
              : `${ci.number} sudah dibatalkan.`,
            variant: "warning",
          });
          return;
        }
        resetForm();
        applyCommercialInvoice(ci, all);
        setModalOpen(true);
      })
      .catch(() => undefined);
  }, [fromCiId, didAutoOpenCi, canCreate, applyCommercialInvoice, alert]);

  const openCreate = () => {
    resetForm();
    setModalOpen(true);
  };

  const openEdit = (pl: PackingList) => {
    setEditingId(pl.id);
    setNumber(pl.number || "");
    setTradeInvoiceId(pl.tradeInvoiceId || "");
    setTradeInvoiceNumber(pl.tradeInvoiceNumber || "");
    setCustomerId(pl.customerId || "");
    setCustomerName(pl.customerName || "");
    setIssueDate(pl.issueDate || todayISO());
    setRefNumber(pl.refNumber || "");
    setRefLabel(pl.refLabel || "Ref #");
    setPurchaseContract(pl.purchaseContract || "");
    setInvoiceTo(pl.invoiceTo || "");
    setDeliverTo(pl.deliverTo || "");
    setConsigneeTaxId(pl.consigneeTaxId || "");
    setConsigneePhone(pl.consigneePhone || "");
    setNotifyParty(pl.notifyParty || "");
    setUnloadingPort(pl.unloadingPort || "");
    setDestination(pl.destination || "");
    setContainerNumber(pl.containerNumber || "");
    setSealNumber(pl.sealNumber || "");
    setPsSummary(pl.psSummary || "");
    setNotes(pl.notes || "");
    // Keep a hand-written Say Total; an automatic one stays automatic.
    const auto = computeSayTotalPreview(pl.lines || [], Number(pl.totalGrossWeightKg) || 0);
    // Sentences generated before the "around G.W" wording are automatic too.
    const isAuto =
      pl.sayTotalText === auto ||
      /^Say Total .*, G\.W [\d,.]+ kg$/.test(pl.sayTotalText || "");
    setSayTotalOverride(pl.sayTotalText && !isAuto ? pl.sayTotalText : "");
    setLines(
      pl.lines && pl.lines.length > 0
        ? pl.lines.map((l) => ({ ...l }))
        : [emptyLine()]
    );
    setModalOpen(true);
  };

  const updateLine = (idx: number, patch: Partial<PackingListLine>) => {
    setLines((prev) => prev.map((l, i) => (i === idx ? { ...l, ...patch } : l)));
  };

  const addLine = (isSample = false) => {
    setLines((prev) => [
      ...prev,
      {
        ...emptyLine(),
        unit: isSample ? "Pcs" : "Bags",
        isSample,
      },
    ]);
  };

  const removeLine = (idx: number) => {
    setLines((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev));
  };

  const totalNW = React.useMemo(
    () => lines.reduce((sum, l) => sum + (Number(l.netWeightKg) || 0), 0),
    [lines]
  );
  const totalGW = React.useMemo(
    () => lines.reduce((sum, l) => sum + (Number(l.grossWeightKg) || 0), 0),
    [lines]
  );
  const sayTotalPreview = React.useMemo(
    () => computeSayTotalPreview(lines, totalGW),
    [lines, totalGW]
  );

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedLines = lines
      .filter((l) => l.description.trim() !== "")
      .map((l, idx) => ({
        sortOrder: idx + 1,
        productId: l.productId || undefined,
        itemCode: (l.itemCode || "").trim(),
        description: l.description.trim(),
        batchNumber: (l.batchNumber || "").trim(),
        quantity: Number(l.quantity) || 0,
        unit: (l.unit || "Bags").trim() || "Bags",
        netWeightKg: Number(l.netWeightKg) || 0,
        grossWeightKg: Number(l.grossWeightKg) || 0,
        totalLabel: (l.totalLabel || "").trim(),
        isSample: Boolean(l.isSample),
      }));

    if (cleanedLines.length === 0) {
      await alert({
        title: "Baris Barang Kosong",
        message: "Isi minimal 1 baris deskripsi barang pada Packing List.",
        variant: "warning",
      });
      return;
    }

    const payload = {
      number: number.trim() || undefined,
      tradeInvoiceId: tradeInvoiceId || undefined,
      tradeInvoiceNumber: tradeInvoiceNumber.trim(),
      customerId: customerId || undefined,
      customerName: customerName.trim(),
      issueDate: issueDate || todayISO(),
      refNumber: refNumber.trim(),
      refLabel,
      purchaseContract: purchaseContract.trim(),
      invoiceTo: invoiceTo.trim(),
      deliverTo: deliverTo.trim(),
      consigneeTaxId: consigneeTaxId.trim(),
      consigneePhone: consigneePhone.trim(),
      notifyParty: notifyParty.trim(),
      unloadingPort: unloadingPort.trim(),
      destination: destination.trim(),
      containerNumber: containerNumber.trim(),
      sealNumber: sealNumber.trim(),
      psSummary: psSummary.trim(),
      notes: notes.trim(),
      sayTotalText: sayTotalOverride.trim() || undefined,
      lines: cleanedLines,
    };

    setSaving(true);
    try {
      if (editingId) {
        await packingListsApi.update(editingId, payload);
      } else {
        await packingListsApi.create(payload);
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      await alert({
        title: "Gagal Menyimpan Packing List",
        message: err instanceof Error ? err.message : "Terjadi kesalahan server",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleIssue = async (pl: PackingList) => {
    const warning = hasZeroWeight(pl.lines || [])
      ? " PERHATIAN: masih ada baris dengan N.W atau G.W 0 kg."
      : "";
    const ok = await confirm({
      title: "Terbitkan Packing List",
      message: `Terbitkan ${pl.number}? Setelah diterbitkan, dokumen tidak dapat diubah atau dihapus.${warning}`,
      confirmText: "Terbitkan",
    });
    if (!ok) return;
    try {
      const res = await packingListsApi.issue(pl.id);
      setViewItem(res.data);
      await load();
    } catch (err) {
      await alert({
        title: "Gagal Menerbitkan",
        message: err instanceof Error ? err.message : "Kesalahan server",
        variant: "destructive",
      });
    }
  };

  const handleCancel = async (pl: PackingList) => {
    const reason = await prompt({
      title: "Batalkan Packing List",
      message: `Alasan membatalkan ${pl.number}:`,
      confirmText: "Batalkan Dokumen",
      variant: "destructive",
    });
    if (reason === null) return;
    if (!reason.trim()) {
      await alert({
        title: "Alasan wajib diisi",
        message: "Packing List belum dibatalkan.",
        variant: "warning",
      });
      return;
    }
    try {
      const res = await packingListsApi.cancel(pl.id, reason.trim());
      setViewItem(res.data);
      await load();
    } catch (err) {
      await alert({
        title: "Gagal Membatalkan",
        message: err instanceof Error ? err.message : "Kesalahan server",
        variant: "destructive",
      });
    }
  };

  const handleDelete = async (pl: PackingList) => {
    const ok = await confirm({
      title: "Hapus Draft Packing List",
      message: `Hapus draft ${pl.number} secara permanen?`,
      confirmText: "Hapus",
      variant: "destructive",
    });
    if (!ok) return;
    try {
      await packingListsApi.delete(pl.id);
      if (viewItem?.id === pl.id) setViewItem(null);
      await load();
    } catch (err) {
      await alert({
        title: "Gagal Menghapus",
        message: err instanceof Error ? err.message : "Kesalahan server",
        variant: "destructive",
      });
    }
  };

  if (!canView) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Packing List (PL)"
          description="Menu khusus ekspor & pengiriman skala kontainer."
        />
        <div
          role="alert"
          className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"
        >
          Anda tidak memiliki akses ke menu Packing List (PL). Hubungi administrator
          untuk mengatur izin modul <code>packing-lists</code>.
        </div>
      </div>
    );
  }

  const columns: Column<PackingList>[] = [
    {
      key: "number",
      header: "No. Packing List",
      sortable: true,
      render: (pl) => (
        <div className="font-mono whitespace-nowrap">
          <p className="text-xs font-bold text-brand-primary">{pl.number}</p>
          {pl.tradeInvoiceNumber && (
            <p className="text-[11px] text-muted-foreground">{pl.tradeInvoiceNumber}</p>
          )}
        </div>
      ),
    },
    {
      key: "customerName",
      header: "Customer / Tanggal",
      sortable: true,
      render: (pl) => (
        <div>
          <p className="text-xs font-medium">{pl.customerName || "—"}</p>
          <p className="text-[11px] text-muted-foreground whitespace-nowrap">{pl.issueDate}</p>
        </div>
      ),
    },
    {
      key: "totalGrossWeightKg",
      header: "N.W / G.W (Kg)",
      align: "right",
      render: (pl) => (
        <span className="text-xs tabular-nums whitespace-nowrap">
          {fmtNum(pl.totalNetWeightKg)} / <strong>{fmtNum(pl.totalGrossWeightKg)}</strong>
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (pl) => (
        <StatusBadge
          status={
            pl.status === "issued"
              ? "approved"
              : pl.status === "cancelled"
              ? "cancelled"
              : "draft"
          }
          label={
            pl.status === "issued"
              ? "Terbit"
              : pl.status === "cancelled"
              ? "Batal"
              : "Draft"
          }
        />
      ),
    },
    createdByColumn<PackingList>(),
    {
      key: "id",
      header: "Aksi",
      render: (pl) => (
        <div className="flex items-center gap-1">
          <Button
            size="sm"
            variant="outline"
            className="h-7 px-2 text-[11px]"
            onClick={() => setViewItem(pl)}
            title="Lihat"
            aria-label="Lihat"
          >
            <Eye className="h-3 w-3" />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="h-7 px-2 text-[11px]"
            onClick={() => {
              window.location.href = `/sales/packing-lists/${pl.id}/print`;
            }}
            title="Cetak Packing List"
            aria-label="Cetak Packing List"
          >
            <Printer className="h-3 w-3" />
          </Button>
          {pl.status === "draft" && canEdit && (
            <Button
              size="sm"
              variant="ghost"
              className="h-7 px-2 text-[11px]"
              onClick={() => openEdit(pl)}
              title="Edit Draft"
            >
              <Pencil className="h-3 w-3" />
            </Button>
          )}
          {pl.status === "draft" && canDelete && (
            <Button
              size="sm"
              variant="ghost"
              className="h-7 px-2 text-[11px] text-rose-600"
              onClick={() => void handleDelete(pl)}
              title="Hapus Draft"
            >
              <Trash2 className="h-3 w-3" />
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Packing List (PL)"
        description="Dokumen Packing List ekspor & pengiriman kontainer. Nomor dapat mengikuti Commercial Invoice (CI → PL) atau auto-number standalone."
      >
        {canCreate && (
          <Button
            onClick={openCreate}
            variant="gradient"
            size="sm"
            className="h-9 gap-1.5 text-xs font-semibold"
          >
            <Plus className="h-3.5 w-3.5" /> Buat Packing List
          </Button>
        )}
      </PageHeader>

      <div className="flex flex-wrap items-center gap-2">
        <Input
          placeholder="Cari nomor PL, CI, customer, ref, kontainer..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="h-9 max-w-xs text-xs"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-9 rounded-lg border border-border bg-white px-3 text-xs"
        >
          <option value="">Semua Status</option>
          <option value="draft">Draft</option>
          <option value="issued">Terbit</option>
          <option value="cancelled">Batal</option>
        </select>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
          {error}
        </div>
      )}

      <DataTable
        columns={columns}
        data={items}
        isLoading={loading}
      />

      {/* Create / Edit Modal */}
      <GlobalModal open={modalOpen} onOpenChange={setModalOpen} size="xl">
        <form onSubmit={handleSave} className="flex flex-col max-h-[85vh]">
          <GlobalModalHeader>
            <GlobalModalTitle className="flex items-center gap-2">
              <Package className="h-4 w-4" />
              {editingId ? "Edit Draft Packing List" : "Buat Packing List Baru"}
            </GlobalModalTitle>
          </GlobalModalHeader>

          <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4 text-xs">
            {/* Optional CI link */}
            {!editingId && (
              <div className="rounded-lg border border-sky-200 bg-sky-50/70 p-3 space-y-1.5">
                <label className="font-semibold text-sky-900">
                  Tarik dari Commercial Invoice (Opsional)
                </label>
                <select
                  className={selectClass}
                  value={tradeInvoiceId}
                  onChange={(e) => {
                    const id = e.target.value;
                    const found = commercialInvoices.find((c) => c.id === id);
                    if (!found) {
                      if (tradeInvoiceId) clearCommercialInvoice();
                      return;
                    }
                    clearCommercialInvoice();
                    applyCommercialInvoice(found, allPackingLists);
                  }}
                >
                  <option value="">— Standalone (tanpa CI) —</option>
                  {commercialInvoices
                    .filter((ci) => ci.status !== "cancelled")
                    .map((ci) => {
                      const active = activePlForCi(ci.id, allPackingLists);
                      return (
                        <option key={ci.id} value={ci.id} disabled={Boolean(active)}>
                          {ci.number} — {ci.customerName}
                          {ci.status === "draft" ? " (Draft)" : ""}
                          {active ? ` — sudah ada ${active.number}` : ""}
                        </option>
                      );
                    })}
                </select>
                <p className="text-[11px] text-sky-800">
                  Saat memilih CI, nomor otomatis diturunkan dengan mengganti awalan{" "}
                  <strong>CI → PL</strong> (mis. <code>CI 110.12.26</code> →{" "}
                  <code>PL 110.12.26</code>). Bila nomor itu milik PL yang sudah batal, dipakai
                  akhiran <code>-R1</code>. Semua kolom tetap bisa disesuaikan.
                </p>
              </div>
            )}

            {/* Header fields (all optional except Date) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="space-y-1">
                <label className="font-semibold">Packing List # (opsional)</label>
                <Input
                  value={number}
                  onChange={(e) => setNumber(e.target.value)}
                  placeholder="Otomatis dari CI / auto-number"
                  className="h-9 text-xs font-mono"
                />
              </div>
              <div className="space-y-1">
                <label className="font-semibold">Date *</label>
                <Input
                  type="date"
                  value={issueDate}
                  onChange={(e) => setIssueDate(e.target.value)}
                  required
                  className="h-9 text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="flex items-center gap-1 font-semibold">
                  <select
                    value={refLabel}
                    onChange={(e) => setRefLabel(e.target.value)}
                    aria-label="Label referensi di cetakan"
                    className="rounded border border-border bg-white px-1 text-xs"
                  >
                    <option value="Ref #">Ref #</option>
                    <option value="PO. #">PO. #</option>
                  </select>
                  (PI / PO)
                </label>
                <Input
                  value={refNumber}
                  onChange={(e) => setRefNumber(e.target.value)}
                  placeholder="Opsional"
                  className="h-9 text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="font-semibold">Purchase Contract</label>
                <Input
                  value={purchaseContract}
                  onChange={(e) => setPurchaseContract(e.target.value)}
                  placeholder="Opsional"
                  className="h-9 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="font-semibold">Customer / Buyer Name</label>
                <Input
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Opsional"
                  className="h-9 text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="font-semibold">Consignee Tax ID / NPWP</label>
                <Input
                  value={consigneeTaxId}
                  onChange={(e) => setConsigneeTaxId(e.target.value)}
                  placeholder="Opsional"
                  className="h-9 text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="font-semibold">Consignee Phone</label>
                <Input
                  value={consigneePhone}
                  onChange={(e) => setConsigneePhone(e.target.value)}
                  placeholder="Opsional"
                  className="h-9 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="font-semibold">Invoice to (bila beda consignee)</label>
                <textarea
                  value={invoiceTo}
                  onChange={(e) => setInvoiceTo(e.target.value)}
                  rows={2}
                  placeholder="Nama & alamat penagihan (opsional)"
                  className="flex w-full rounded-lg border border-border bg-white px-3 py-1.5 text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="font-semibold">Deliver to / Consignee</label>
                <textarea
                  value={deliverTo}
                  onChange={(e) => setDeliverTo(e.target.value)}
                  rows={2}
                  placeholder="Nama & alamat tujuan kirim (opsional)"
                  className="flex w-full rounded-lg border border-border bg-white px-3 py-1.5 text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="font-semibold">NOTIFY Party</label>
                <textarea
                  value={notifyParty}
                  onChange={(e) => setNotifyParty(e.target.value)}
                  rows={2}
                  placeholder="Pihak yang diberitahu (opsional)"
                  className="flex w-full rounded-lg border border-border bg-white px-3 py-1.5 text-xs"
                />
              </div>
            </div>

            {/* Lines table */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="font-semibold text-sm">Daftar Barang &amp; Batch</label>
                <div className="flex gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 text-[11px] gap-1"
                    onClick={() => addLine(false)}
                  >
                    <Plus className="h-3 w-3" /> Tambah Baris
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 text-[11px] gap-1 border-amber-300 text-amber-800"
                    onClick={() => addLine(true)}
                  >
                    <Plus className="h-3 w-3" /> Tambah Sample
                  </Button>
                </div>
              </div>

              <p className="text-[11px] text-muted-foreground">
                Deskripsi boleh lebih dari satu baris (shipping mark, rincian batch). Baris
                berurutan dengan deskripsi sama digabung satu nomor di cetakan. Baris tanpa Qty
                dan N.W (mis. pallet) dicetak sebagai keterangan.
              </p>

              <div className="overflow-x-auto rounded-lg border border-border">
                <table className="w-full min-w-[1040px] text-xs">
                  <thead className="bg-slate-50 border-b border-border">
                    <tr>
                      <th className="w-8 p-2 text-center">No</th>
                      <th className="w-28 p-2 text-left">Item Code</th>
                      <th className="p-2 text-left">Description of Contents *</th>
                      <th className="w-28 p-2 text-left">Batch Number</th>
                      <th className="w-20 p-2 text-right">Qty</th>
                      <th className="w-24 p-2 text-left">Unit</th>
                      <th className="w-24 p-2 text-right">N.W (Kg)</th>
                      <th className="w-24 p-2 text-right">G.W (Kg)</th>
                      <th className="w-14 p-2 text-center">Sample</th>
                      <th className="w-9 p-2" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {lines.map((line, idx) => (
                      <tr key={idx}>
                        <td className="p-1.5 text-center text-muted-foreground">
                          {idx + 1}
                        </td>
                        <td className="p-1.5">
                          <Input
                            value={line.itemCode || ""}
                            onChange={(e) =>
                              updateLine(idx, { itemCode: e.target.value })
                            }
                            placeholder="104464OC"
                            className="h-8 text-xs font-mono"
                          />
                        </td>
                        <td className="p-1.5">
                          <textarea
                            value={line.description}
                            onChange={(e) =>
                              updateLine(idx, { description: e.target.value })
                            }
                            placeholder="Nama / deskripsi barang"
                            rows={Math.max(1, line.description.split("\n").length)}
                            className="block w-full min-w-[240px] rounded-lg border border-border bg-white px-3 py-1.5 text-xs"
                          />
                        </td>
                        <td className="p-1.5">
                          <Input
                            value={line.batchNumber || ""}
                            onChange={(e) =>
                              updateLine(idx, { batchNumber: e.target.value })
                            }
                            placeholder="Batch / Lot"
                            className="h-8 text-xs font-mono"
                          />
                        </td>
                        <td className="p-1.5">
                          <Input
                            type="number"
                            min={0}
                            step="0.001"
                            value={line.quantity}
                            onChange={(e) =>
                              updateLine(idx, { quantity: Number(e.target.value) })
                            }
                            className="h-8 text-xs text-right"
                          />
                        </td>
                        <td className="p-1.5">
                          <Input
                            list="pl-unit-presets"
                            value={line.unit}
                            onChange={(e) => updateLine(idx, { unit: e.target.value })}
                            placeholder="Bags"
                            className="h-8 text-xs"
                          />
                        </td>
                        <td className="p-1.5">
                          <Input
                            type="number"
                            min={0}
                            step="0.001"
                            value={line.netWeightKg}
                            onChange={(e) =>
                              updateLine(idx, {
                                netWeightKg: Number(e.target.value),
                              })
                            }
                            className="h-8 text-xs text-right"
                          />
                        </td>
                        <td className="p-1.5">
                          <Input
                            type="number"
                            min={0}
                            step="0.001"
                            value={line.grossWeightKg}
                            onChange={(e) =>
                              updateLine(idx, {
                                grossWeightKg: Number(e.target.value),
                              })
                            }
                            className="h-8 text-xs text-right"
                          />
                        </td>
                        <td className="p-1.5 text-center">
                          <input
                            type="checkbox"
                            checked={Boolean(line.isSample)}
                            onChange={(e) =>
                              updateLine(idx, { isSample: e.target.checked })
                            }
                          />
                        </td>
                        <td className="p-1.5 text-center">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-7 w-7 p-0 text-rose-600"
                            onClick={() => removeLine(idx)}
                            disabled={lines.length === 1}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <datalist id="pl-unit-presets">
                {UNIT_PRESETS.map((u) => (
                  <option key={u} value={u} />
                ))}
              </datalist>

              {/* Live summary bar */}
              <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-emerald-950">
                  <span>
                    Total N.W: <strong>{fmtNum(totalNW)} kg</strong> | Total G.W:{" "}
                    <strong>{fmtNum(totalGW)} kg</strong>
                  </span>
                  <span className="font-bold">{sayTotalPreview}</span>
                </div>
                {hasZeroWeight(lines.filter((l) => l.description.trim() !== "")) && (
                  <p className="text-[11px] font-medium text-amber-700">
                    Ada baris dengan N.W atau G.W 0 kg. Lengkapi beratnya sebelum diterbitkan.
                  </p>
                )}
                <Input
                  value={sayTotalOverride}
                  onChange={(e) => setSayTotalOverride(e.target.value)}
                  placeholder={`Override kalimat Say Total (opsional) — default: ${sayTotalPreview}`}
                  className="h-8 bg-white text-xs"
                />
              </div>
            </div>

            {/* Optional PS footer */}
            <div className="rounded-lg border border-border p-3 space-y-3">
              <p className="font-semibold">Footer PS (Opsional)</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] text-muted-foreground">
                    Unloading Port
                  </label>
                  <Input
                    value={unloadingPort}
                    onChange={(e) => setUnloadingPort(e.target.value)}
                    placeholder="Opsional"
                    className="h-8 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] text-muted-foreground">
                    Destination
                  </label>
                  <Input
                    value={destination}
                    onChange={(e) => setDestination(e.target.value)}
                    placeholder="Opsional"
                    className="h-8 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] text-muted-foreground">
                    Container Number
                  </label>
                  <Input
                    value={containerNumber}
                    onChange={(e) => setContainerNumber(e.target.value)}
                    placeholder="Opsional"
                    className="h-8 text-xs font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] text-muted-foreground">
                    Seal Number
                  </label>
                  <Input
                    value={sealNumber}
                    onChange={(e) => setSealNumber(e.target.value)}
                    placeholder="Opsional"
                    className="h-8 text-xs font-mono"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] text-muted-foreground">
                    Catatan PS Tambahan
                  </label>
                  <textarea
                    value={psSummary}
                    onChange={(e) => setPsSummary(e.target.value)}
                    rows={2}
                    placeholder="Opsional — ditampilkan di blok PS :"
                    className="flex w-full rounded-lg border border-border bg-white px-3 py-1.5 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] text-muted-foreground">
                    Catatan Internal / Notes
                  </label>
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    rows={2}
                    placeholder="Opsional"
                    className="flex w-full rounded-lg border border-border bg-white px-3 py-1.5 text-xs"
                  />
                </div>
              </div>
            </div>
          </div>

          <GlobalModalFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setModalOpen(false)}
            >
              Batal
            </Button>
            <Button type="submit" variant="gradient" size="sm" disabled={saving}>
              {saving ? "Menyimpan..." : editingId ? "Simpan Perubahan" : "Simpan Draft"}
            </Button>
          </GlobalModalFooter>
        </form>
      </GlobalModal>

      {/* Detail View Modal */}
      <GlobalModal
        open={!!viewItem}
        onOpenChange={(o) => !o && setViewItem(null)}
        size="lg"
      >
        {viewItem && (
          <>
            <GlobalModalHeader>
              <GlobalModalTitle className="font-mono">{viewItem.number}</GlobalModalTitle>
            </GlobalModalHeader>
            <div className="px-6 py-4 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <span className="text-muted-foreground">Tanggal:</span>{" "}
                  <strong>{viewItem.issueDate}</strong>
                </div>
                <div>
                  <span className="text-muted-foreground">Status:</span>{" "}
                  <strong className="uppercase">
                    {viewItem.status === "issued"
                      ? "Terbit"
                      : viewItem.status === "cancelled"
                      ? "Batal"
                      : "Draft"}
                  </strong>
                </div>
                {viewItem.tradeInvoiceNumber && (
                  <div>
                    <span className="text-muted-foreground">No. CI:</span>{" "}
                    <strong className="font-mono">{viewItem.tradeInvoiceNumber}</strong>
                  </div>
                )}
                {viewItem.refNumber && (
                  <div>
                    <span className="text-muted-foreground">{viewItem.refLabel || "Ref #"}:</span>{" "}
                    <strong>{viewItem.refNumber}</strong>
                  </div>
                )}
                {viewItem.customerName && (
                  <div className="col-span-2">
                    <span className="text-muted-foreground">Customer:</span>{" "}
                    <strong>{viewItem.customerName}</strong>
                  </div>
                )}
              </div>

              {viewItem.status === "cancelled" && viewItem.cancelReason && (
                <div className="rounded border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700">
                  <span className="font-semibold">Alasan batal:</span> {viewItem.cancelReason}
                </div>
              )}

              <div className="overflow-x-auto rounded border border-border">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 border-b border-border">
                    <tr>
                      <th className="p-2 text-left">Description</th>
                      <th className="p-2 text-center">Batch</th>
                      <th className="p-2 text-right">Qty</th>
                      <th className="p-2 text-right">N.W (Kg)</th>
                      <th className="p-2 text-right">G.W (Kg)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {(viewItem.lines || []).map((l, i) => (
                      <tr key={l.id || i}>
                        <td className="p-2">
                          {l.itemCode && (
                            <span className="font-mono font-semibold mr-1">
                              {l.itemCode}
                            </span>
                          )}
                          <span className="whitespace-pre-line">{l.description}</span>
                          {l.isSample && (
                            <span className="ml-1.5 rounded bg-amber-100 px-1 text-[10px] font-semibold text-amber-800">
                              SAMPLE
                            </span>
                          )}
                        </td>
                        <td className="p-2 text-center font-mono">
                          {l.batchNumber || "-"}
                        </td>
                        <td className="p-2 text-right tabular-nums">
                          {fmtNum(l.quantity)} {l.unit}
                        </td>
                        <td className="p-2 text-right tabular-nums">
                          {fmtNum(l.netWeightKg)}
                        </td>
                        <td className="p-2 text-right tabular-nums">
                          {fmtNum(l.grossWeightKg)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {viewItem.sayTotalText && (
                <p className="font-bold text-slate-900">{viewItem.sayTotalText}</p>
              )}
              {(viewItem.containerNumber || viewItem.unloadingPort || viewItem.destination || viewItem.psSummary) && (
                <div className="rounded bg-blue-50/70 p-2 text-[11px] text-blue-900 space-y-0.5">
                  <p className="font-semibold underline">PS :</p>
                  {(viewItem.unloadingPort || viewItem.destination) && (
                    <p>
                      {[
                        viewItem.unloadingPort ? `Unloading Port: ${viewItem.unloadingPort}` : "",
                        viewItem.destination ? `Destination: ${viewItem.destination}` : "",
                      ]
                        .filter(Boolean)
                        .join(" | ")}
                    </p>
                  )}
                  {(viewItem.containerNumber || viewItem.sealNumber) && (
                    <p>
                      {[
                        viewItem.containerNumber ? `Container #: ${viewItem.containerNumber}` : "",
                        viewItem.sealNumber ? `Seal #: ${viewItem.sealNumber}` : "",
                      ]
                        .filter(Boolean)
                        .join(" | ")}
                    </p>
                  )}
                  {viewItem.psSummary && <p className="whitespace-pre-line">{viewItem.psSummary}</p>}
                </div>
              )}
            </div>
            <GlobalModalFooter className="gap-2 flex-wrap">
              <Button
                size="sm"
                variant="outline"
                className="gap-1"
                onClick={() => {
                  window.location.href = `/sales/packing-lists/${viewItem.id}/print`;
                }}
              >
                <Printer className="h-3 w-3" /> Cetak / PDF
              </Button>
              {viewItem.status === "draft" && canEdit && (
                <Button
                  size="sm"
                  variant="outline"
                  className="gap-1"
                  onClick={() => {
                    const target = viewItem;
                    setViewItem(null);
                    openEdit(target);
                  }}
                >
                  <Pencil className="h-3 w-3" /> Edit Draft
                </Button>
              )}
              {viewItem.status === "draft" && canCreate && (
                <Button
                  size="sm"
                  variant="gradient"
                  className="gap-1"
                  onClick={() => void handleIssue(viewItem)}
                >
                  <Send className="h-3 w-3" /> Terbitkan
                </Button>
              )}
              {viewItem.status !== "cancelled" && canCreate && (
                <Button
                  size="sm"
                  variant="outline"
                  className="gap-1 border-rose-200 text-rose-700"
                  onClick={() => void handleCancel(viewItem)}
                >
                  <Ban className="h-3 w-3" /> Batalkan
                </Button>
              )}
              {viewItem.status === "draft" && canDelete && (
                <Button
                  size="sm"
                  variant="outline"
                  className="gap-1 border-rose-200 text-rose-700"
                  onClick={() => void handleDelete(viewItem)}
                >
                  <Trash2 className="h-3 w-3" /> Hapus
                </Button>
              )}
            </GlobalModalFooter>
          </>
        )}
      </GlobalModal>
    </div>
  );
}
