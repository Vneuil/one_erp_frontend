"use client";

import { SearchSelect } from "@/components/ui/search-select";
import * as React from "react";
import { Ship, Plus, CheckCircle2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { MoneyDisplay } from "@/components/shared/money-display";
import { PayrollAccessGuard } from "@/components/hris/payroll-access-guard";
import { hrmApi, type EmployeeItem } from "@/lib/api/hrm";
import { payrollApi, type PayrollConfig, type ShipmentBonus } from "@/lib/api/payroll";
import { customersApi, type CustomerItem } from "@/lib/api/customers";
import { packingListsApi, type PackingList } from "@/lib/api/sales";
import { SearchableCustomerSelect } from "@/components/sales/searchable-customer-select";
import { useConfirmDelete } from "@/components/shared/global-modal";

export default function ShipmentBonusesPage() {
  const confirmDelete = useConfirmDelete();
  const [period, setPeriod] = React.useState(new Date().toISOString().slice(0, 7));
  const [employees, setEmployees] = React.useState<EmployeeItem[]>([]);
  const [customers, setCustomers] = React.useState<CustomerItem[]>([]);
  const [packingLists, setPackingLists] = React.useState<PackingList[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = React.useState("");
  const [selectedPlId, setSelectedPlId] = React.useState("");
  const [config, setConfig] = React.useState<PayrollConfig | null>(null);
  const [bonuses, setBonuses] = React.useState<ShipmentBonus[]>([]);
  const [form, setForm] = React.useState({
    employeeId: "",
    shipmentDate: new Date().toISOString().slice(0, 10),
    referenceNo: "",
    buyerName: "",
    isNewBuyer: false,
    loadType: "CONTAINER_40FT",
    shipmentCount: 1,
    notes: "",
  });
  const [notice, setNotice] = React.useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const load = React.useCallback(async () => {
    try {
      const [eRes, cRes, bRes] = await Promise.all([
        hrmApi.listEmployees({ page: 1, perPage: 200 }),
        payrollApi.getConfig(),
        payrollApi.listShipmentBonuses({ period }),
      ]);
      if (eRes.success) {
        const list = eRes.data || [];
        setEmployees(list);
        if (!form.employeeId && list[0]) {
          setForm((prev) => ({ ...prev, employeeId: list[0].id }));
        }
      }
      if (cRes.success) setConfig(cRes.data);
      if (bRes.success) setBonuses(bRes.data || []);
    } catch {
      // ignore
    }
  }, [period, form.employeeId]);

  React.useEffect(() => {
    load();
  }, [load]);

  React.useEffect(() => {
    customersApi
      .list({ perPage: 500 })
      .then((res) =>
        setCustomers(
          (res.data || []).filter((c) => c.status?.toLowerCase() !== "inactive")
        )
      )
      .catch(() => undefined);
    packingListsApi
      .list({ perPage: 100 })
      .then((res) =>
        setPackingLists(
          (res.data || []).filter((pl) => (pl.status || "").toLowerCase() !== "cancelled")
        )
      )
      .catch(() => undefined);
  }, []);

  const isCustomerNew = (cust?: CustomerItem | null, refDate?: string) => {
    if (!cust?.createdAt) return false;
    const year = (refDate || new Date().toISOString()).slice(0, 4);
    return cust.createdAt.slice(0, 4) === year;
  };

  const applyPackingList = (plId: string) => {
    setSelectedPlId(plId);
    if (!plId) return;
    const pl = packingLists.find((x) => x.id === plId);
    if (!pl) return;
    const matchedCust =
      (pl.customerId ? customers.find((c) => c.id === pl.customerId) : undefined) ||
      customers.find((c) => c.name.toLowerCase() === (pl.customerName || "").toLowerCase());
    setSelectedCustomerId(matchedCust?.id || "");
    const shipDate = pl.issueDate?.slice(0, 10) || form.shipmentDate;
    setForm((prev) => ({
      ...prev,
      buyerName: matchedCust?.name || pl.customerName || prev.buyerName,
      shipmentDate: shipDate,
      referenceNo: pl.containerNumber || pl.number || prev.referenceNo,
      isNewBuyer: matchedCust ? isCustomerNew(matchedCust, shipDate) : prev.isNewBuyer,
    }));
  };

  const previewRate = React.useMemo(() => {
    if (!config) return 0;
    let base = config.shipmentRate40Ft;
    let custom = config.newBuyerRate40Ft;
    if (form.loadType === "CONTAINER_20FT") {
      base = config.shipmentRate20Ft;
      custom = config.newBuyerRate20Ft;
    } else if (form.loadType === "LCL_PALLET") {
      base = config.shipmentRateLcl;
      custom = config.newBuyerRateLcl;
    }
    if (!form.isNewBuyer) return base;
    if (config.newBuyerBonusMode === "CUSTOM_RATES" && custom > 0) return custom;
    return Math.round(base * ((config.newBuyerMultiplierPct || 150) / 100));
  }, [config, form.loadType, form.isNewBuyer]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.employeeId || !form.buyerName.trim()) return;
    try {
      await payrollApi.createShipmentBonus({
        ...form,
        period,
      });
      setSelectedCustomerId("");
      setSelectedPlId("");
      setForm({ ...form, referenceNo: "", buyerName: "", isNewBuyer: false, shipmentCount: 1, notes: "" });
      setNotice({ kind: "ok", text: "Pengiriman berhasil dicatat untuk perhitungan bonus sales." });
      await load();
    } catch (err: unknown) {
      setNotice({ kind: "err", text: err instanceof Error ? err.message : "Gagal mencatat bonus pengiriman." });
    }
  };

  return (
    <PayrollAccessGuard>
      <div className="space-y-6">
        <div className="flex flex-wrap items-start sm:items-center justify-between gap-4">
          <div className="min-w-[min(100%,16rem)] flex-1 space-y-1">
            <h1 className="text-2xl font-black tracking-tight text-foreground flex items-center gap-2">
              <Ship className="h-6 w-6 text-brand-primary" />
              <span>Bonus Tim Sales & Pengiriman (Shipment Bonus)</span>
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Kelipatan pengiriman bulanan (40ft / 20ft / LCL Paletan) dengan tarif lebih tinggi otomatis untuk New Buyer / Klien Baru.
            </p>
          </div>
          <Input type="month" value={period} onChange={(e) => setPeriod(e.target.value)} className="w-40 h-9 text-xs" />
        </div>

        {notice && (
          <div
            role={notice.kind === "err" ? "alert" : "status"}
            className={`px-3 py-2 rounded-lg border text-xs font-medium ${
              notice.kind === "err" ? "bg-rose-50 border-rose-200 text-rose-700" : "bg-emerald-50 border-emerald-200 text-emerald-800"
            }`}
          >
            {notice.text}
          </div>
        )}

        <Card className="border-border shadow-2xs">
          <CardContent className="p-4 space-y-3">
            {packingLists.length > 0 && (
              <div className="rounded-lg border border-sky-200 bg-sky-50/70 p-2.5 space-y-1">
                <label className="text-xs font-semibold text-sky-900 block">
                  Tarik dari Packing List (PL) (Opsional)
                </label>
                <SearchSelect
                  value={selectedPlId}
                  onChange={(e) => applyPackingList(e.target.value)}
                  className="flex h-9 w-full rounded-lg border border-sky-300 bg-white px-3 text-xs text-foreground shadow-xs"
                >
                  <option value="">— Isi manual atau pilih Packing List —</option>
                  {packingLists.map((pl) => (
                    <option key={pl.id} value={pl.id}>
                      {pl.number} — {pl.customerName || "Buyer"}{pl.containerNumber ? ` · ${pl.containerNumber}` : ""} ({pl.issueDate?.slice(0, 10) || "-"})
                    </option>
                  ))}
                </SearchSelect>
                <p className="text-[11px] text-sky-800">
                  Otomatis mengisi Buyer, Tanggal Pengiriman, No. Referensi (Container/PL), dan status New Buyer.
                </p>
              </div>
            )}
            <form onSubmit={handleCreate} className="grid grid-cols-1 sm:grid-cols-6 gap-3 text-xs items-end">
              <label className="space-y-1 font-semibold sm:col-span-2">
                Sales / Karyawan *
                <SearchSelect
                  value={form.employeeId}
                  onChange={(e) => setForm({ ...form, employeeId: e.target.value })}
                  className="w-full h-9 rounded-md border border-input bg-background px-2 text-xs"
                  required
                >
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name} ({emp.department})
                    </option>
                  ))}
                </SearchSelect>
              </label>
              <div className="space-y-1 font-semibold sm:col-span-2">
                <label className="block">Nama Buyer / Klien *</label>
                <SearchableCustomerSelect
                  customers={customers}
                  value={selectedCustomerId}
                  placeholder="Pilih / cari buyer dari Master Pelanggan..."
                  onChange={(cust) => {
                    setSelectedCustomerId(cust?.id || "");
                    setForm((prev) => ({
                      ...prev,
                      buyerName: cust?.name || "",
                      isNewBuyer: cust ? isCustomerNew(cust, prev.shipmentDate) : prev.isNewBuyer,
                    }));
                  }}
                />
              </div>
              <label className="space-y-1 font-semibold">
                Ukuran Kontainer / Muatan
                <select
                  value={form.loadType}
                  onChange={(e) => setForm({ ...form, loadType: e.target.value })}
                  className="w-full h-9 rounded-md border border-input bg-background px-2 text-xs"
                >
                  <option value="CONTAINER_40FT">Kontainer 40 feet</option>
                  <option value="CONTAINER_20FT">Kontainer 20 feet</option>
                  <option value="LCL_PALLET">LCL / Paletan</option>
                </select>
              </label>
              <label className="space-y-1 font-semibold">
                Jumlah Pengiriman
                <Input
                  type="number"
                  min={1}
                  value={form.shipmentCount}
                  onChange={(e) => setForm({ ...form, shipmentCount: Number(e.target.value) })}
                />
              </label>
              <label className="space-y-1 font-semibold">
                Tanggal Pengiriman
                <Input type="date" value={form.shipmentDate} onChange={(e) => setForm({ ...form, shipmentDate: e.target.value })} />
              </label>
              <label className="space-y-1 font-semibold">
                No. Referensi (DO / Container)
                <Input value={form.referenceNo} onChange={(e) => setForm({ ...form, referenceNo: e.target.value })} />
              </label>
              <label className="flex items-center gap-2 pb-2 font-semibold sm:col-span-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isNewBuyer}
                  onChange={(e) => setForm({ ...form, isNewBuyer: e.target.checked })}
                />
                <span>New Buyer / Klien Baru (Tarif Bonus Lebih Tinggi)</span>
              </label>
              <div className="pb-2 text-right font-bold text-emerald-700">
                Estimasi: <MoneyDisplay amount={previewRate * form.shipmentCount} />
              </div>
              <Button type="submit" variant="gradient" size="sm" className="h-9 gap-1 font-bold">
                <Plus className="h-4 w-4" />
                Catat Pengiriman
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="border-border shadow-2xs">
          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 border-b border-border">
                <tr className="text-left text-muted-foreground">
                  <th className="p-3 font-semibold">Tanggal & Ref</th>
                  <th className="p-3 font-semibold">Sales</th>
                  <th className="p-3 font-semibold">Buyer / Klien</th>
                  <th className="p-3 font-semibold">Muatan</th>
                  <th className="p-3 font-semibold text-right">Tarif/Unit</th>
                  <th className="p-3 font-semibold text-right">Total Bonus</th>
                  <th className="p-3 font-semibold text-center">Status</th>
                  <th className="p-3 font-semibold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {bonuses.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-muted-foreground">
                      Belum ada pengiriman tercatat untuk periode {period}.
                    </td>
                  </tr>
                ) : (
                  bonuses.map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50/60">
                      <td className="p-3">
                        <div className="font-semibold">{b.shipmentDate}</div>
                        <div className="text-[11px] text-muted-foreground">{b.referenceNo || "-"}</div>
                      </td>
                      <td className="p-3 font-bold text-foreground">{b.employeeName}</td>
                      <td className="p-3">
                        <span className="font-medium">{b.buyerName}</span>{" "}
                        {b.isNewBuyer && <Badge className="ml-1 bg-amber-500 text-[10px]">NEW BUYER</Badge>}
                      </td>
                      <td className="p-3">
                        {b.loadType} × {b.shipmentCount}
                      </td>
                      <td className="p-3 text-right"><MoneyDisplay amount={b.appliedUnitRate} /></td>
                      <td className="p-3 text-right font-black text-emerald-700"><MoneyDisplay amount={b.totalBonusAmount} /></td>
                      <td className="p-3 text-center"><Badge variant="outline">{b.status}</Badge></td>
                      <td className="p-3 text-right">
                        <div className="flex justify-end gap-1">
                          {b.status === "DRAFT" && (
                            <Button
                              size="sm"
                              variant="gradient"
                              className="h-7 text-xs gap-1"
                              onClick={async () => {
                                await payrollApi.approveShipmentBonus(b.id);
                                await load();
                              }}
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Approve
                            </Button>
                          )}
                          {b.status !== "INCLUDED_IN_PAYROLL" && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 text-xs text-rose-600"
                              onClick={async () => {
                                if (!(await confirmDelete("bonus pengiriman"))) return;
                                await payrollApi.deleteShipmentBonus(b.id);
                                await load();
                              }}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </CardContent>
        </Card>
      </div>
    </PayrollAccessGuard>
  );
}
