"use client";

import * as React from "react";
import { ExcelImportMenu } from "@/components/shared/excel-import-menu";
import { customerTypeImport, deliveryTermImport, paymentTermImport, taxRateImport } from "@/lib/import/master-imports";
import { Plus, Trash2, Pencil, Wallet, Users, Percent, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { GlobalModal, GlobalModalFooter } from "@/components/shared/global-modal";
import { PageHeader } from "@/components/shared/page-header";
import { useConfirm, useAlert } from "@/components/shared/confirm-modal";
import { usePermission } from "@/lib/hooks/use-permission";
import {
  pricingApi,
  PaymentTermItem,
  CustomerTypeItem,
  TaxRateItem,
  DeliveryTermItem,
} from "@/lib/api/pricing";

export default function PricingTermsPage() {
  const confirm = useConfirm();
  const alert = useAlert();
  const ptPerm = usePermission("payment-terms");
  const dtPerm = usePermission("delivery-terms");
  const ctPerm = usePermission("customer-types");
  const trPerm = usePermission("tax-rates");
  const hasAnyView = ptPerm.canView || dtPerm.canView || ctPerm.canView || trPerm.canView;
  const [paymentTerms, setPaymentTerms] = React.useState<PaymentTermItem[]>([]);
  const [customerTypes, setCustomerTypes] = React.useState<CustomerTypeItem[]>([]);
  const [taxRates, setTaxRates] = React.useState<TaxRateItem[]>([]);
  const [deliveryTerms, setDeliveryTerms] = React.useState<DeliveryTermItem[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);

  const [ptName, setPtName] = React.useState("");
  const [ptDays, setPtDays] = React.useState(30);
  const [ctName, setCtName] = React.useState("");
  const [trName, setTrName] = React.useState("");
  const [trRate, setTrRate] = React.useState(11);
  const [trIsDefault, setTrIsDefault] = React.useState(false);
  const [dtName, setDtName] = React.useState("");
  const [dtDescription, setDtDescription] = React.useState("");

  const [editingPaymentTerm, setEditingPaymentTerm] = React.useState<PaymentTermItem | null>(null);
  const [editPtName, setEditPtName] = React.useState("");
  const [editPtDays, setEditPtDays] = React.useState(30);
  const [editPtError, setEditPtError] = React.useState<string | null>(null);
  const [isEditPtSubmitting, setIsEditPtSubmitting] = React.useState(false);

  const [editingCustomerType, setEditingCustomerType] = React.useState<CustomerTypeItem | null>(null);
  const [editCtName, setEditCtName] = React.useState("");
  const [editCtError, setEditCtError] = React.useState<string | null>(null);
  const [isEditCtSubmitting, setIsEditCtSubmitting] = React.useState(false);

  const [editingTaxRate, setEditingTaxRate] = React.useState<TaxRateItem | null>(null);
  const [editTrName, setEditTrName] = React.useState("");
  const [editTrRate, setEditTrRate] = React.useState(11);
  const [editTrIsDefault, setEditTrIsDefault] = React.useState(false);
  const [editTrError, setEditTrError] = React.useState<string | null>(null);
  const [isEditTrSubmitting, setIsEditTrSubmitting] = React.useState(false);

  const [editingDeliveryTerm, setEditingDeliveryTerm] = React.useState<DeliveryTermItem | null>(null);
  const [editDtName, setEditDtName] = React.useState("");
  const [editDtDescription, setEditDtDescription] = React.useState("");
  const [editDtError, setEditDtError] = React.useState<string | null>(null);
  const [isEditDtSubmitting, setIsEditDtSubmitting] = React.useState(false);

  const loadData = React.useCallback((options?: { showLoading?: boolean }) => {
    const showLoading = options?.showLoading ?? true;
    if (showLoading) {
      setLoadError(null);
      if (!ptPerm.canView && !ctPerm.canView && !trPerm.canView && !dtPerm.canView) {
        setPaymentTerms([]);
        setCustomerTypes([]);
        setTaxRates([]);
        setDeliveryTerms([]);
        setIsLoading(false);
        return;
      }
      setIsLoading(true);
    }
    const failedLabels: string[] = [];
    const tasks: Promise<void>[] = [];

    if (ptPerm.canView) {
      tasks.push(
        pricingApi
          .listPaymentTerms()
          .then((res) => setPaymentTerms(res.data || []))
          .catch((err) => {
            console.error("Failed to load payment terms", err);
            failedLabels.push("termin pembayaran");
          })
      );
    } else if (showLoading) {
      setPaymentTerms([]);
    }

    if (ctPerm.canView) {
      tasks.push(
        pricingApi
          .listCustomerTypes()
          .then((res) => setCustomerTypes(res.data || []))
          .catch((err) => {
            console.error("Failed to load customer types", err);
            failedLabels.push("jenis pelanggan");
          })
      );
    } else if (showLoading) {
      setCustomerTypes([]);
    }

    if (trPerm.canView) {
      tasks.push(
        pricingApi
          .listTaxRates()
          .then((res) => setTaxRates(res.data || []))
          .catch((err) => {
            console.error("Failed to load tax rates", err);
            failedLabels.push("tarif pajak");
          })
      );
    } else if (showLoading) {
      setTaxRates([]);
    }

    if (dtPerm.canView) {
      tasks.push(
        pricingApi
          .listDeliveryTerms()
          .then((res) => setDeliveryTerms(res.data || []))
          .catch((err) => {
            console.error("Failed to load delivery terms", err);
            failedLabels.push("delivery term");
          })
      );
    } else if (showLoading) {
      setDeliveryTerms([]);
    }

    Promise.allSettled(tasks).finally(() => {
      if (failedLabels.length > 0) {
        setLoadError(`Gagal memuat data: ${failedLabels.join(", ")}.`);
      } else {
        setLoadError(null);
      }
      setIsLoading(false);
    });
  }, [ptPerm.canView, ctPerm.canView, trPerm.canView, dtPerm.canView]);

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      loadData({ showLoading: true });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadData]);

  const handleAddPaymentTerm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ptName.trim()) return;
    try {
      await pricingApi.createPaymentTerm(ptName.trim(), ptDays);
      setPtName("");
      setPtDays(30);
      loadData();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Gagal menambah termin pembayaran.");
    }
  };

  const handleAddExportTerms = async () => {
    const wanted = [
      { name: "CAD (Cash Against Documents)", days: 0 },
      { name: "LC at Sight", days: 0 },
      { name: "TT in Advance", days: 0 },
    ].filter((w) => !paymentTerms.some((p) => p.name.toLowerCase() === w.name.toLowerCase()));
    try {
      for (const w of wanted) await pricingApi.createPaymentTerm(w.name, w.days);
      loadData();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Gagal menambah termin ekspor.");
    }
  };

  const handleDeletePaymentTerm = async (id: string) => {
    const ok = await confirm({
      title: "Hapus Termin Pembayaran",
      message: "Yakin ingin menghapus termin pembayaran ini?",
      variant: "destructive",
      confirmText: "Hapus",
    });
    if (!ok) return;
    try {
      await pricingApi.deletePaymentTerm(id);
      setPaymentTerms((prev) => prev.filter((p) => p.id !== id));
    } catch (err) {
      alert(err instanceof Error ? err.message : "Gagal menghapus termin pembayaran.");
    }
  };

  const openEditPaymentTerm = (p: PaymentTermItem) => {
    if (!ptPerm.canEdit) return;
    setEditingPaymentTerm(p);
    setEditPtName(p.name);
    setEditPtDays(p.days);
    setEditPtError(null);
  };

  const handleUpdatePaymentTerm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ptPerm.canEdit || !editingPaymentTerm || !editPtName.trim()) return;
    setIsEditPtSubmitting(true);
    setEditPtError(null);
    try {
      await pricingApi.updatePaymentTerm(editingPaymentTerm.id, editPtName.trim(), editPtDays);
      setPaymentTerms((prev) =>
        prev.map((p) => (p.id === editingPaymentTerm.id ? { ...p, name: editPtName.trim(), days: editPtDays } : p))
      );
      setEditingPaymentTerm(null);
    } catch (err) {
      setEditPtError(err instanceof Error ? err.message : "Gagal memperbarui termin pembayaran.");
    } finally {
      setIsEditPtSubmitting(false);
    }
  };

  const handleAddCustomerType = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ctName.trim()) return;
    try {
      await pricingApi.createCustomerType(ctName.trim());
      setCtName("");
      loadData();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Gagal menambah jenis pelanggan.");
    }
  };

  const handleDeleteCustomerType = async (id: string) => {
    const ok = await confirm({
      title: "Hapus Jenis Pelanggan",
      message: "Yakin ingin menghapus jenis pelanggan ini?",
      variant: "destructive",
      confirmText: "Hapus",
    });
    if (!ok) return;
    try {
      await pricingApi.deleteCustomerType(id);
      setCustomerTypes((prev) => prev.filter((c) => c.id !== id));
    } catch (err) {
      alert(err instanceof Error ? err.message : "Gagal menghapus jenis pelanggan.");
    }
  };

  const openEditCustomerType = (c: CustomerTypeItem) => {
    if (!ctPerm.canEdit) return;
    setEditingCustomerType(c);
    setEditCtName(c.name);
    setEditCtError(null);
  };

  const handleUpdateCustomerType = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ctPerm.canEdit || !editingCustomerType || !editCtName.trim()) return;
    setIsEditCtSubmitting(true);
    setEditCtError(null);
    try {
      await pricingApi.updateCustomerType(editingCustomerType.id, editCtName.trim());
      setCustomerTypes((prev) =>
        prev.map((c) => (c.id === editingCustomerType.id ? { ...c, name: editCtName.trim() } : c))
      );
      setEditingCustomerType(null);
    } catch (err) {
      setEditCtError(err instanceof Error ? err.message : "Gagal memperbarui jenis pelanggan.");
    } finally {
      setIsEditCtSubmitting(false);
    }
  };

  const handleAddTaxRate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trName.trim()) return;
    try {
      await pricingApi.createTaxRate(trName.trim(), trRate, taxRates.length === 0 || trIsDefault);
      setTrName("");
      setTrRate(11);
      setTrIsDefault(false);
      loadData();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Gagal menambah pajak.");
    }
  };

  const handleDeleteTaxRate = async (id: string) => {
    const ok = await confirm({
      title: "Hapus Tarif Pajak",
      message: "Yakin ingin menghapus tarif pajak ini?",
      variant: "destructive",
      confirmText: "Hapus",
    });
    if (!ok) return;
    try {
      await pricingApi.deleteTaxRate(id);
      setTaxRates((prev) => prev.filter((t) => t.id !== id));
    } catch (err) {
      alert(err instanceof Error ? err.message : "Gagal menghapus pajak.");
    }
  };

  const openEditTaxRate = (t: TaxRateItem) => {
    if (!trPerm.canEdit) return;
    setEditingTaxRate(t);
    setEditTrName(t.name);
    setEditTrRate(t.rate);
    setEditTrIsDefault(t.isDefault);
    setEditTrError(null);
  };

  const handleUpdateTaxRate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trPerm.canEdit || !editingTaxRate || !editTrName.trim()) return;
    setIsEditTrSubmitting(true);
    setEditTrError(null);
    try {
      await pricingApi.updateTaxRate(editingTaxRate.id, editTrName.trim(), editTrRate, editTrIsDefault);
      setTaxRates((prev) =>
        prev.map((t) =>
          t.id === editingTaxRate.id
            ? { ...t, name: editTrName.trim(), rate: editTrRate, isDefault: editTrIsDefault }
            : editTrIsDefault
            ? { ...t, isDefault: false }
            : t
        )
      );
      setEditingTaxRate(null);
      loadData();
    } catch (err) {
      setEditTrError(err instanceof Error ? err.message : "Gagal memperbarui pajak.");
    } finally {
      setIsEditTrSubmitting(false);
    }
  };

  const handleAddDeliveryTerm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dtName.trim()) return;
    try {
      await pricingApi.createDeliveryTerm(dtName.trim(), dtDescription.trim());
      setDtName("");
      setDtDescription("");
      loadData();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Gagal menambah delivery term.");
    }
  };

  const handleDeleteDeliveryTerm = async (id: string) => {
    const ok = await confirm({
      title: "Hapus Delivery Term",
      message: "Yakin ingin menghapus delivery term ini?",
      variant: "destructive",
      confirmText: "Hapus",
    });
    if (!ok) return;
    try {
      await pricingApi.deleteDeliveryTerm(id);
      setDeliveryTerms((prev) => prev.filter((d) => d.id !== id));
    } catch (err) {
      alert(err instanceof Error ? err.message : "Gagal menghapus delivery term.");
    }
  };

  const openEditDeliveryTerm = (d: DeliveryTermItem) => {
    if (!dtPerm.canEdit) return;
    setEditingDeliveryTerm(d);
    setEditDtName(d.name);
    setEditDtDescription(d.description || "");
    setEditDtError(null);
  };

  const handleUpdateDeliveryTerm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dtPerm.canEdit || !editingDeliveryTerm || !editDtName.trim()) return;
    setIsEditDtSubmitting(true);
    setEditDtError(null);
    try {
      await pricingApi.updateDeliveryTerm(editingDeliveryTerm.id, editDtName.trim(), editDtDescription.trim());
      setDeliveryTerms((prev) =>
        prev
          .map((d) =>
            d.id === editingDeliveryTerm.id
              ? { ...d, name: editDtName.trim(), description: editDtDescription.trim() }
              : d
          )
          .sort((a, b) => a.name.localeCompare(b.name))
      );
      setEditingDeliveryTerm(null);
    } catch (err) {
      setEditDtError(err instanceof Error ? err.message : "Gagal memperbarui delivery term.");
    } finally {
      setIsEditDtSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Master Harga & Ketentuan"
        description="Termin pembayaran, delivery term (incoterm), jenis pelanggan, dan tarif pajak yang dipakai di seluruh transaksi Penjualan & Pembelian."
      >
        <ExcelImportMenu specs={[...(ptPerm.canCreate ? [paymentTermImport] : []), ...(dtPerm.canCreate ? [deliveryTermImport] : []), ...(ctPerm.canCreate ? [customerTypeImport] : []), ...(trPerm.canCreate ? [taxRateImport] : [])]} onImported={() => loadData({ showLoading: false })} />
      </PageHeader>

      {loadError && (
        <div className="px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
          {loadError}
        </div>
      )}

      {isLoading ? (
        <div className="py-10 text-center text-xs text-muted-foreground">Memuat data...</div>
      ) : !hasAnyView ? (
        <Card className="border-border shadow-2xs">
          <CardContent className="p-6 text-center text-xs text-muted-foreground">
            Anda tidak memiliki izin melihat data di halaman ini.
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {ptPerm.canView && (
          <Card className="border-border shadow-2xs">
            <CardContent className="p-4 space-y-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
                <Wallet className="h-3.5 w-3.5 text-brand-primary" />
                <span>Termin Pembayaran</span>
              </div>
              {ptPerm.canCreate && (
                <>
                  <form onSubmit={handleAddPaymentTerm} className="space-y-2">
                    <Input value={ptName} onChange={(e) => setPtName(e.target.value)} placeholder="Nama (mis. Net 30)" className="h-8 text-xs" />
                    <div className="flex items-center gap-2">
                      <Input type="number" value={ptDays} onChange={(e) => setPtDays(Number(e.target.value))} placeholder="Hari" className="h-8 text-xs" />
                      <Button type="submit" size="sm" variant="gradient" className="h-8 gap-1 text-xs font-bold shrink-0">
                        <Plus className="h-3.5 w-3.5" /> Tambah
                      </Button>
                    </div>
                  </form>
                  <Button type="button" size="sm" variant="outline" className="h-auto min-h-8 w-full whitespace-normal py-1.5 text-left text-xs leading-snug" onClick={handleAddExportTerms}>
                    + Tambah termin standar ekspor (CAD, LC at Sight, TT in Advance)
                  </Button>
                </>
              )}
              <div className="space-y-1.5 max-h-72 overflow-y-auto">
                {paymentTerms.length === 0 && <p className="text-xs text-muted-foreground py-4 text-center">Belum ada termin.</p>}
                {paymentTerms.map((p) => (
                  <div key={p.id} className="flex items-center justify-between px-3 py-2 rounded-lg border border-border/70 bg-slate-50/40 text-xs">
                    <span className="font-semibold text-foreground">{p.name}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-muted-foreground">{p.days} hari</span>
                      {ptPerm.canEdit && (
                        <button onClick={() => openEditPaymentTerm(p)} className="text-muted-foreground hover:text-brand-primary cursor-pointer" title="Edit">
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                      )}
                      {ptPerm.canDelete && (
                        <button onClick={() => handleDeletePaymentTerm(p.id)} className="text-muted-foreground hover:text-rose-600 cursor-pointer" title="Hapus">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
          )}

          {dtPerm.canView && (
          <Card className="border-border shadow-2xs">
            <CardContent className="p-4 space-y-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
                <Truck className="h-3.5 w-3.5 text-brand-primary" />
                <span>Delivery Term (Incoterm)</span>
              </div>
              {dtPerm.canCreate && (
                <form onSubmit={handleAddDeliveryTerm} className="space-y-2">
                  <Input
                    value={dtName}
                    maxLength={100}
                    onChange={(e) => setDtName(e.target.value)}
                    placeholder="Nama (mis. FOB, CIF, Franco Semarang)"
                    className="h-8 text-xs"
                  />
                  <div className="flex items-center gap-2">
                    <Input
                      value={dtDescription}
                      maxLength={255}
                      onChange={(e) => setDtDescription(e.target.value)}
                      placeholder="Keterangan singkat (opsional)"
                      className="h-8 text-xs"
                    />
                    <Button type="submit" size="sm" variant="gradient" className="h-8 gap-1 text-xs font-bold shrink-0">
                      <Plus className="h-3.5 w-3.5" /> Tambah
                    </Button>
                  </div>
                </form>
              )}
              <div className="space-y-1.5 max-h-72 overflow-y-auto">
                {deliveryTerms.length === 0 && (
                  <p className="text-xs text-muted-foreground py-4 text-center">Belum ada delivery term.</p>
                )}
                {deliveryTerms.map((d) => (
                  <div
                    key={d.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-border/70 bg-slate-50/40 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-semibold text-foreground block truncate">{d.name}</span>
                      {d.description && (
                        <span className="text-[11px] text-muted-foreground block truncate">{d.description}</span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {dtPerm.canEdit && (
                        <button
                          onClick={() => openEditDeliveryTerm(d)}
                          className="text-muted-foreground hover:text-brand-primary cursor-pointer"
                          title="Edit"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                      )}
                      {dtPerm.canDelete && (
                        <button
                          onClick={() => handleDeleteDeliveryTerm(d.id)}
                          className="text-muted-foreground hover:text-rose-600 cursor-pointer"
                          title="Hapus"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
          )}

          {ctPerm.canView && (
          <Card className="border-border shadow-2xs">
            <CardContent className="p-4 space-y-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
                <Users className="h-3.5 w-3.5 text-brand-primary" />
                <span>Jenis Pelanggan</span>
              </div>
              {ctPerm.canCreate && (
                <form onSubmit={handleAddCustomerType} className="flex items-center gap-2">
                  <Input value={ctName} onChange={(e) => setCtName(e.target.value)} placeholder="Mis. Enterprise B2B" className="h-8 text-xs" />
                  <Button type="submit" size="sm" variant="gradient" className="h-8 gap-1 text-xs font-bold shrink-0">
                    <Plus className="h-3.5 w-3.5" /> Tambah
                  </Button>
                </form>
              )}
              <div className="space-y-1.5 max-h-72 overflow-y-auto">
                {customerTypes.length === 0 && <p className="text-xs text-muted-foreground py-4 text-center">Belum ada jenis pelanggan.</p>}
                {customerTypes.map((c) => (
                  <div key={c.id} className="flex items-center justify-between px-3 py-2 rounded-lg border border-border/70 bg-slate-50/40 text-xs">
                    <span className="font-semibold text-foreground">{c.name}</span>
                    <div className="flex items-center gap-2">
                      {ctPerm.canEdit && (
                        <button onClick={() => openEditCustomerType(c)} className="text-muted-foreground hover:text-brand-primary cursor-pointer" title="Edit">
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                      )}
                      {ctPerm.canDelete && (
                        <button onClick={() => handleDeleteCustomerType(c.id)} className="text-muted-foreground hover:text-rose-600 cursor-pointer" title="Hapus">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
          )}

          {trPerm.canView && (
          <Card className="border-border shadow-2xs">
            <CardContent className="p-4 space-y-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
                <Percent className="h-3.5 w-3.5 text-brand-primary" />
                <span>Tarif Pajak</span>
              </div>
              {trPerm.canCreate && (
                <form onSubmit={handleAddTaxRate} className="space-y-2">
                  <Input value={trName} onChange={(e) => setTrName(e.target.value)} placeholder="Nama (mis. PPN 12%)" className="h-8 text-xs" />
                  <div className="flex items-center gap-2">
                    <Input type="number" step="0.1" value={trRate} onChange={(e) => setTrRate(Number(e.target.value))} placeholder="Persen" className="h-8 text-xs" />
                    <Button type="submit" size="sm" variant="gradient" className="h-8 gap-1 text-xs font-bold shrink-0">
                      <Plus className="h-3.5 w-3.5" /> Tambah
                    </Button>
                  </div>
                  <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
                    <input
                      type="checkbox"
                      checked={trIsDefault}
                      onChange={(e) => setTrIsDefault(e.target.checked)}
                      className="h-3.5 w-3.5"
                    />
                    <span>Jadikan default</span>
                  </label>
                </form>
              )}
              <div className="space-y-1.5 max-h-72 overflow-y-auto">
                {taxRates.length === 0 && <p className="text-xs text-muted-foreground py-4 text-center">Belum ada tarif pajak.</p>}
                {taxRates.map((t) => (
                  <div key={t.id} className="flex items-center justify-between px-3 py-2 rounded-lg border border-border/70 bg-slate-50/40 text-xs">
                    <span className="font-semibold text-foreground flex items-center gap-1.5">
                      {t.name}
                      {t.isDefault && <span className="px-1.5 py-0.5 rounded text-[10px] bg-brand-tint text-brand-primary font-bold">Default</span>}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-muted-foreground">{t.rate}%</span>
                      {trPerm.canEdit && (
                        <button onClick={() => openEditTaxRate(t)} className="text-muted-foreground hover:text-brand-primary cursor-pointer" title="Edit">
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                      )}
                      {trPerm.canDelete && (
                        <button onClick={() => handleDeleteTaxRate(t.id)} className="text-muted-foreground hover:text-rose-600 cursor-pointer" title="Hapus">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
          )}
        </div>
      )}

      <GlobalModal
        open={Boolean(editingPaymentTerm)}
        onOpenChange={(open) => !open && setEditingPaymentTerm(null)}
        size="sm"
        title="Edit Termin Pembayaran"
      >
          <form onSubmit={handleUpdatePaymentTerm} className="space-y-4 text-xs">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Nama *</label>
              <Input value={editPtName} onChange={(e) => setEditPtName(e.target.value)} required />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Hari</label>
              <Input type="number" value={editPtDays} onChange={(e) => setEditPtDays(Number(e.target.value))} />
            </div>
            {editPtError && <p className="text-rose-600 font-semibold">{editPtError}</p>}
            <GlobalModalFooter>
              <Button type="button" variant="outline" size="sm" onClick={() => setEditingPaymentTerm(null)}>
                Batal
              </Button>
              <Button type="submit" variant="gradient" size="sm" disabled={isEditPtSubmitting}>
                {isEditPtSubmitting ? "Menyimpan..." : "Simpan"}
              </Button>
            </GlobalModalFooter>
          </form>
        </GlobalModal>

      <GlobalModal
        open={Boolean(editingCustomerType)}
        onOpenChange={(open) => !open && setEditingCustomerType(null)}
        size="sm"
        title="Edit Jenis Pelanggan"
      >
          <form onSubmit={handleUpdateCustomerType} className="space-y-4 text-xs">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Nama *</label>
              <Input value={editCtName} onChange={(e) => setEditCtName(e.target.value)} required />
            </div>
            {editCtError && <p className="text-rose-600 font-semibold">{editCtError}</p>}
            <GlobalModalFooter>
              <Button type="button" variant="outline" size="sm" onClick={() => setEditingCustomerType(null)}>
                Batal
              </Button>
              <Button type="submit" variant="gradient" size="sm" disabled={isEditCtSubmitting}>
                {isEditCtSubmitting ? "Menyimpan..." : "Simpan"}
              </Button>
            </GlobalModalFooter>
          </form>
        </GlobalModal>

      <GlobalModal
        open={Boolean(editingTaxRate)}
        onOpenChange={(open) => !open && setEditingTaxRate(null)}
        size="sm"
        title="Edit Tarif Pajak"
      >
          <form onSubmit={handleUpdateTaxRate} className="space-y-4 text-xs">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Nama *</label>
              <Input value={editTrName} onChange={(e) => setEditTrName(e.target.value)} required />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Persen</label>
              <Input type="number" step="0.1" value={editTrRate} onChange={(e) => setEditTrRate(Number(e.target.value))} />
            </div>
            <div className="flex items-center gap-2">
              <input
                id="edit-taxrate-default"
                type="checkbox"
                checked={editTrIsDefault}
                onChange={(e) => setEditTrIsDefault(e.target.checked)}
                className="h-3.5 w-3.5"
              />
              <label htmlFor="edit-taxrate-default" className="text-xs font-medium text-foreground">
                Default
              </label>
            </div>
            {editTrError && <p className="text-rose-600 font-semibold">{editTrError}</p>}
            <GlobalModalFooter>
              <Button type="button" variant="outline" size="sm" onClick={() => setEditingTaxRate(null)}>
                Batal
              </Button>
              <Button type="submit" variant="gradient" size="sm" disabled={isEditTrSubmitting}>
                {isEditTrSubmitting ? "Menyimpan..." : "Simpan"}
              </Button>
            </GlobalModalFooter>
          </form>
        </GlobalModal>

      <GlobalModal
        open={Boolean(editingDeliveryTerm)}
        onOpenChange={(open) => !open && setEditingDeliveryTerm(null)}
        size="sm"
        title="Edit Delivery Term"
      >
        <form onSubmit={handleUpdateDeliveryTerm} className="space-y-4 text-xs">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-foreground">Nama *</label>
            <Input
              value={editDtName}
              maxLength={100}
              onChange={(e) => setEditDtName(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-foreground">Keterangan</label>
            <Input
              value={editDtDescription}
              maxLength={255}
              onChange={(e) => setEditDtDescription(e.target.value)}
              placeholder="Opsional"
            />
          </div>
          {editDtError && <p className="text-rose-600 font-semibold">{editDtError}</p>}
          <GlobalModalFooter>
            <Button type="button" variant="outline" size="sm" onClick={() => setEditingDeliveryTerm(null)}>
              Batal
            </Button>
            <Button type="submit" variant="gradient" size="sm" disabled={isEditDtSubmitting}>
              {isEditDtSubmitting ? "Menyimpan..." : "Simpan"}
            </Button>
          </GlobalModalFooter>
        </form>
      </GlobalModal>
    </div>
  );
}
