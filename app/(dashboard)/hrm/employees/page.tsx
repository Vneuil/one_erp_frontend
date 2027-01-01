"use client";

import { TableReportDialog } from "@/components/reports/table-report-dialog";
import * as React from "react";
import { ExcelImportMenu } from "@/components/shared/excel-import-menu";
import { employeeImport } from "@/lib/import/master-imports";
import { BirthdayCard } from "@/components/hr/birthday-card";
import {
  Users,
  Plus,
  Search,
  Award,
  CheckCircle2,
  Clock,
  FileText,
  Eye,
  Trash2,
  Upload,
  KeyRound,
  Copy,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { DataTable, Column } from "@/components/data-table/data-table";
import { MoneyDisplay } from "@/components/shared/money-display";
import { useConfirm } from "@/components/shared/confirm-modal";
import { GlobalModal, GlobalModalFooter, GlobalModalHeader, GlobalModalTitle, useConfirmDelete } from "@/components/shared/global-modal";
import { hrmApi, type EmployeeItem, type ProvisionedAccount } from "@/lib/api/hrm";
import { hrisApi, type EmployeeCertificate, type JobdescAcknowledgmentAudit } from "@/lib/api/hris";
import { rbacApi, type RoleItem } from "@/lib/api/rbac";
import { apiClientDownload } from "@/lib/api/client";
import { MultiRoleSelect } from "@/components/shared/multi-role-select";
import { usePermission } from "@/lib/hooks/use-permission";
import { validateNpwpInput, validateNikInput, formatNpwp, formatNik } from "@/lib/utils/tax-id";

const PTKP_OPTIONS = ["TK/0", "TK/1", "TK/2", "TK/3", "K/0", "K/1", "K/2", "K/3"];
import { useNavigationAccess } from "@/providers/navigation-access";
import { useAppStore } from "@/stores/app-store";
import { MAX_UPLOAD_BYTES } from "@/lib/utils/download";
import { DepartmentSelect, PositionSelect } from "@/components/qc/master-pickers";

const CONTRACT_STATUS_LABELS: Record<string, string> = {
  PROBATION_3M: "Probation 3 Bulan",
  CONTRACT_1Y: "Kontrak 1 Tahun",
  PERMANENT: "Karyawan Tetap",
  FREELANCE: "Freelance",
};

const FACILITY_PRESETS = [
  "BPJS Kesehatan",
  "BPJS Ketenagakerjaan",
  "Seragam Kerja",
  "Laptop / PC",
  "Mess / Tempat Tinggal",
  "Kendaraan Operasional",
  "HP / Kuota Kerja",
];

function statusColor(cs?: string) {
  switch (cs) {
    case "PERMANENT":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    case "CONTRACT_1Y":
      return "bg-blue-50 text-blue-700 border-blue-200";
    case "PROBATION_3M":
      return "bg-amber-50 text-amber-700 border-amber-200";
    case "FREELANCE":
      return "bg-purple-50 text-purple-700 border-purple-200";
    default:
      return "bg-slate-50 text-slate-700 border-slate-200";
  }
}

const emptyEmployeeForm = () => ({
  nip: "",
  name: "",
  email: "",
  phone: "",
  nik: "",
  birthPlace: "",
  birthDate: "",
  gender: "Laki-laki",
  maritalStatus: "Belum Menikah",
  originCity: "",
  address: "",
  emergencyContactName: "",
  emergencyContactPhone: "",
  department: "Operasional",
  role: "",
  rbacRoleIds: [] as string[],
  contractStatus: "PROBATION_3M",
  payCycle: "MONTHLY",
  contractStartDate: "",
  contractEndDate: "",
  joinDate: new Date().toISOString().slice(0, 10),
  status: "Active",
  ptkpStatus: "TK/0",
  hasNpwp: true,
  npwp: "",
  baseSalary: 0,
  weeklyDailyRate: 0,
  lastEducation: "S1",
  educationMajor: "",
  educationInstitution: "",
  facilities: [] as string[],
  skillsText: "",
  jobDescription: "",
  isAttendanceDeductionExempt: false,
});

export default function EmployeesPage() {
  const confirmDelete = useConfirmDelete();
  const confirm = useConfirm();
  const { currentUser } = useAppStore();
  const { canView: canViewPayroll } = usePermission("payroll");
  const { canEdit: canManageRBAC } = usePermission("rbac");
  const canViewSalary = canViewPayroll;
  const { canCreate: canImportEmployee } = usePermission("hrm");
  const isAdminOrOwner = canManageRBAC || (currentUser?.role || "").toLowerCase() === "admin";

  const [employees, setEmployees] = React.useState<EmployeeItem[]>([]);
  const [roles, setRoles] = React.useState<RoleItem[]>([]);
  const [searchTerm, setSearchTerm] = React.useState("");
  const [contractFilter, setContractFilter] = React.useState("");
  const [reportOpen, setReportOpen] = React.useState(false);
  const [reportStatus, setReportStatus] = React.useState<"all" | "active" | "inactive">("all");
  const [loading, setLoading] = React.useState(true);
  const [notice, setNotice] = React.useState<{ kind: "ok" | "err"; text: string } | null>(null);

  // Create Modal State
  const [isNewOpen, setIsNewOpen] = React.useState(false);
  const [creating, setCreating] = React.useState(false);
  const [formTab, setFormTab] = React.useState<"biodata" | "edu" | "jobdesc">("biodata");
  const [form, setForm] = React.useState(emptyEmployeeForm);

  // Provisioned Credentials Modal
  const [credModal, setCredModal] = React.useState<ProvisionedAccount | null>(null);

  // Detail / Edit Modal
  const [selected, setSelected] = React.useState<EmployeeItem | null>(null);
  const [detailTab, setDetailTab] = React.useState<"profile" | "edu" | "certs" | "audit">("profile");
  const [saving, setSaving] = React.useState(false);
  const [edit, setEdit] = React.useState<Partial<EmployeeItem> & { skillsText?: string; requireJobdescReAck?: boolean }>({});

  // Certificates & Audit Logs for Selected Employee
  const [certs, setCerts] = React.useState<EmployeeCertificate[]>([]);
  const [auditLogs, setAuditLogs] = React.useState<JobdescAcknowledgmentAudit[]>([]);
  const [certForm, setCertForm] = React.useState({ competencyName: "", certificateTitle: "", issuer: "", issueDate: "", expiryDate: "" });
  const [certFile, setCertFile] = React.useState<File | null>(null);
  const [uploadingCert, setUploadingCert] = React.useState(false);
  const [previewCert, setPreviewCert] = React.useState<{ title: string; url: string; contentType: string } | null>(null);

  const loadEmployees = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await hrmApi.listEmployees({ page: 1, perPage: 200 });
      if (res.success && Array.isArray(res.data)) {
        setEmployees(res.data);
      }
    } catch (e: unknown) {
      setNotice({ kind: "err", text: e instanceof Error ? e.message : "Gagal memuat data karyawan." });
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadEmployees();
    rbacApi
      .listRoles()
      .then((res) => {
        if (res.success && Array.isArray(res.data)) {
          setRoles(res.data);
          const empRole = res.data.find((r) => r.name.toUpperCase() === "EMPLOYEE");
          if (empRole) {
            setForm((prev) =>
              prev.rbacRoleIds.length > 0
                ? prev
                : {
                    ...prev,
                    rbacRoleIds: [empRole.id],
                    jobDescription: prev.jobDescription || empRole.jobDescription || "",
                  }
            );
          }
        }
      })
      .catch(() => {
        // Ignore if caller lacks role-listing access
      });
  }, [loadEmployees]);

  /** A blank form with the next free employee code, never the previous entry. */
  const openNew = () => {
    const last = Math.max(0, ...employees.map((e) => Number(/^EMP-(\d+)$/i.exec(e.nip)?.[1] ?? 0)));
    const empRole = roles.find((r) => r.name.toUpperCase() === "EMPLOYEE");
    setForm({
      ...emptyEmployeeForm(),
      nip: `EMP-${String(last + 1).padStart(3, "0")}`,
      rbacRoleIds: empRole ? [empRole.id] : [],
      jobDescription: empRole?.jobDescription || "",
    });
    setFormTab("biodata");
    setNotice(null);
    setIsNewOpen(true);
  };

  const isRoleRestricted = React.useCallback(
    (r: RoleItem) => {
      if (isAdminOrOwner) return false;
      const lower = r.name.toLowerCase();
      if (["admin", "superadmin", "super_admin", "owner"].includes(lower)) return true;
      return false;
    },
    [isAdminOrOwner]
  );

  const loadEmployeeExtras = async (empId: string) => {
    try {
      const [cRes, aRes] = await Promise.all([
        hrisApi.listCertificates(empId),
        hrisApi.getJobdescAudit(empId),
      ]);
      setCerts(cRes.success ? cRes.data || [] : []);
      setAuditLogs(aRes.success ? aRes.data || [] : []);
    } catch {
      setCerts([]);
      setAuditLogs([]);
    }
  };

  const openDetail = (emp: EmployeeItem) => {
    setNotice(null);
    setSelected(emp);
    setDetailTab("profile");
    setEdit({
      ...emp,
      rbacRoleIds:
        emp.rbacRoleIds && emp.rbacRoleIds.length > 0
          ? emp.rbacRoleIds
          : emp.rbacRoleId
          ? [emp.rbacRoleId]
          : [],
      ptkpStatus: emp.ptkpStatus || "TK/0",
      hasNpwp: emp.hasNpwp ?? true,
      npwp: emp.npwp ?? "",
      skillsText: (emp.skills || []).join(", "),
      facilities: emp.facilities || [],
      accountActive: emp.accountActive ?? emp.status === "Active",
      requireJobdescReAck: false,
    });
    loadEmployeeExtras(emp.id);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.nip.trim() || !form.name.trim()) {
      setNotice({ kind: "err", text: "NIP dan Nama Lengkap wajib diisi." });
      return;
    }
    const nikErr = validateNikInput(form.nik);
    if (nikErr) {
      setNotice({ kind: "err", text: nikErr });
      return;
    }
    const npwpErr = validateNpwpInput(form.npwp);
    if (npwpErr) {
      setNotice({ kind: "err", text: npwpErr });
      return;
    }
    setCreating(true);
    setNotice(null);
    try {
      const skills = form.skillsText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await hrmApi.createEmployee({
        nip: form.nip.trim(),
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        nik: form.nik.trim(),
        birthPlace: form.birthPlace.trim(),
        birthDate: form.birthDate,
        gender: form.gender,
        maritalStatus: form.maritalStatus,
        originCity: form.originCity.trim(),
        address: form.address.trim(),
        emergencyContactName: form.emergencyContactName.trim(),
        emergencyContactPhone: form.emergencyContactPhone.trim(),
        department: form.department.trim(),
        role: form.role.trim() || "Staff",
        ...(form.rbacRoleIds.length > 0
          ? { rbacRoleIds: form.rbacRoleIds, rbacRoleId: form.rbacRoleIds[0] }
          : {}),
        contractStatus: form.contractStatus,
        payCycle: form.contractStatus === "FREELANCE" ? "WEEKLY" : form.payCycle,
        contractStartDate: form.contractStartDate,
        contractEndDate: form.contractEndDate,
        joinDate: form.joinDate,
        status: form.status,
        ptkpStatus: form.ptkpStatus,
        hasNpwp: form.npwp.trim() ? true : form.hasNpwp,
        ...(form.npwp.trim() ? { npwp: form.npwp.trim() } : {}),
        ...(canViewSalary ? { baseSalary: form.baseSalary, weeklyDailyRate: form.weeklyDailyRate, isAttendanceDeductionExempt: form.isAttendanceDeductionExempt } : {}),
        lastEducation: form.lastEducation,
        educationMajor: form.educationMajor.trim(),
        educationInstitution: form.educationInstitution.trim(),
        facilities: form.facilities,
        skills,
        jobDescription: form.jobDescription.trim(),
      });
      if (res.success && res.data) {
        setIsNewOpen(false);
        setNotice({ kind: "ok", text: `Karyawan ${res.data.name} berhasil ditambahkan.` });
        if (res.data.provisionedAccount?.temporaryPassword) {
          setCredModal(res.data.provisionedAccount);
        }
        await loadEmployees();
      }
    } catch (err: unknown) {
      setNotice({ kind: "err", text: err instanceof Error ? err.message : "Gagal menyimpan karyawan baru." });
    } finally {
      setCreating(false);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    const nikErr = validateNikInput(edit.nik ?? "");
    if (nikErr) {
      setNotice({ kind: "err", text: nikErr });
      return;
    }
    const npwpErr = validateNpwpInput(edit.npwp ?? "");
    if (npwpErr) {
      setNotice({ kind: "err", text: npwpErr });
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      const skills = (edit.skillsText ?? "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const payload: Parameters<typeof hrmApi.updateEmployee>[1] = {
        name: edit.name,
        email: edit.email,
        phone: edit.phone,
        nik: edit.nik,
        birthPlace: edit.birthPlace,
        birthDate: edit.birthDate,
        gender: edit.gender,
        maritalStatus: edit.maritalStatus,
        originCity: edit.originCity,
        address: edit.address,
        emergencyContactName: edit.emergencyContactName,
        emergencyContactPhone: edit.emergencyContactPhone,
        department: edit.department,
        role: edit.role,
        ...(edit.rbacRoleIds
          ? {
              rbacRoleIds: edit.rbacRoleIds,
              rbacRoleId: edit.rbacRoleIds[0] || null,
            }
          : edit.rbacRoleId
          ? { rbacRoleId: edit.rbacRoleId }
          : {}),
        ...(typeof edit.accountActive === "boolean" ? { accountActive: edit.accountActive } : {}),
        contractStatus: edit.contractStatus,
        payCycle: edit.contractStatus === "FREELANCE" ? "WEEKLY" : edit.payCycle,
        contractStartDate: edit.contractStartDate,
        contractEndDate: edit.contractEndDate,
        status: edit.status,
        ptkpStatus: edit.ptkpStatus,
        hasNpwp: (edit.npwp ?? "").trim() ? true : edit.hasNpwp,
        npwp: (edit.npwp ?? "").trim(),
        lastEducation: edit.lastEducation,
        educationMajor: edit.educationMajor,
        educationInstitution: edit.educationInstitution,
        facilities: edit.facilities || [],
        hasFacilities: true,
        skills,
        hasSkills: true,
        jobDescription: edit.jobDescription,
        requireJobdescReAck: Boolean(edit.requireJobdescReAck),
      };
      if (canViewSalary) {
        payload.baseSalary = edit.baseSalary;
        payload.weeklyDailyRate = edit.weeklyDailyRate;
        payload.isAttendanceDeductionExempt = edit.isAttendanceDeductionExempt;
      }
      const res = await hrmApi.updateEmployee(selected.id, payload);
      if (res.success && res.data) {
        setSelected(null);
        setNotice({ kind: "ok", text: `Profil ${res.data.name} berhasil diperbarui.` });
        await loadEmployees();
      }
    } catch (err: unknown) {
      setNotice({ kind: "err", text: err instanceof Error ? err.message : "Gagal memperbarui data karyawan." });
    } finally {
      setSaving(false);
    }
  };

  const handleUploadCertificate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !certFile) return;
    if (certFile.size > MAX_UPLOAD_BYTES) {
      setNotice({ kind: "err", text: "Ukuran sertifikat maksimal 10 MB." });
      return;
    }
    const ext = certFile.name.split(".").pop()?.toLowerCase() || "";
    if (!["pdf", "jpg", "jpeg", "png"].includes(ext)) {
      setNotice({ kind: "err", text: "Format sertifikat harus PDF, JPG, atau PNG." });
      return;
    }
    setUploadingCert(true);
    try {
      const res = await hrisApi.uploadCertificate(selected.id, certForm, certFile);
      if (res.success) {
        setCertForm({ competencyName: "", certificateTitle: "", issuer: "", issueDate: "", expiryDate: "" });
        setCertFile(null);
        await loadEmployeeExtras(selected.id);
        setNotice({ kind: "ok", text: "Sertifikat kompetensi berhasil diunggah." });
      }
    } catch (err: unknown) {
      setNotice({ kind: "err", text: err instanceof Error ? err.message : "Gagal mengunggah sertifikat." });
    } finally {
      setUploadingCert(false);
    }
  };

  const handlePreviewCert = async (cert: EmployeeCertificate) => {
    try {
      const res = await apiClientDownload(`/hrm/certificates/${cert.id}/file`);
      if ("blob" in res) {
        const url = URL.createObjectURL(res.blob);
        setPreviewCert({ title: cert.certificateTitle, url, contentType: cert.contentType || res.blob.type });
      }
    } catch (err: unknown) {
      setNotice({ kind: "err", text: err instanceof Error ? err.message : "Gagal membuka pratinjau sertifikat." });
    }
  };

  const handleResetAccount = async (emp: EmployeeItem) => {
    try {
      const res = await hrmApi.resetEmployeeAccount(emp.id);
      if (res.success && res.data) {
        setCredModal(res.data);
      }
    } catch (err: unknown) {
      setNotice({ kind: "err", text: err instanceof Error ? err.message : "Gagal mereset kredensial akun." });
    }
  };

  const handleDelete = async (emp: EmployeeItem) => {
    const ok = await confirm({
      title: `Hapus ${emp.name}?`,
      description: `Data karyawan ${emp.nip} akan dinonaktifkan dari daftar aktif.`,
      confirmText: "Hapus",
      variant: "destructive",
    });
    if (!ok) return;
    try {
      await hrmApi.deleteEmployee(emp.id);
      setSelected(null);
      await loadEmployees();
      setNotice({ kind: "ok", text: `Data karyawan ${emp.name} berhasil dihapus.` });
    } catch (err: unknown) {
      setNotice({ kind: "err", text: err instanceof Error ? err.message : "Gagal menghapus karyawan." });
    }
  };

  const filtered = employees.filter((e) => {
    const q = searchTerm.toLowerCase();
    const matchText =
      !q ||
      e.name.toLowerCase().includes(q) ||
      e.nip.toLowerCase().includes(q) ||
      e.department.toLowerCase().includes(q) ||
      e.role.toLowerCase().includes(q);
    const matchContract = !contractFilter || e.contractStatus === contractFilter;
    return matchText && matchContract;
  });

  const columns: Column<EmployeeItem>[] = [
    {
      key: "name",
      header: "Karyawan",
      render: (r) => (
        <div>
          <div className="font-semibold text-foreground">{r.name}</div>
          <div className="text-[11px] text-muted-foreground">
            {r.nip} · {r.email || "Tanpa email"}
          </div>
        </div>
      ),
    },
    {
      key: "department",
      header: "Divisi & Jabatan",
      render: (r) => (
        <div>
          <div className="font-medium text-foreground">{r.role}</div>
          <div className="text-[11px] text-muted-foreground">{r.department}</div>
        </div>
      ),
    },
    {
      key: "contractStatus",
      header: "Status Kontrak",
      render: (r) => (
        <div className="space-y-1">
          <span className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold border ${statusColor(r.contractStatus)}`}>
            {CONTRACT_STATUS_LABELS[r.contractStatus || "PERMANENT"] || r.contractType}
          </span>
          <div className="text-[10px] text-muted-foreground">
            Siklus: {r.payCycle === "WEEKLY" ? "Mingguan" : "Bulanan"}
          </div>
        </div>
      ),
    },
    {
      key: "isJobdescAcknowledged",
      header: "Audit Jobdesc",
      render: (r) =>
        r.isJobdescAcknowledged ? (
          <div className="inline-flex items-center gap-1 text-emerald-700 text-xs font-medium">
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>Disetujui</span>
          </div>
        ) : (
          <div className="inline-flex items-center gap-1 text-amber-700 text-xs font-medium">
            <Clock className="h-3.5 w-3.5" />
            <span>Belum Disetujui</span>
          </div>
        ),
    },
    {
      key: "rbacRoleName",
      header: "Akun & Role RBAC",
      render: (r) => {
        const names =
          r.rbacRoleNames && r.rbacRoleNames.length > 0
            ? r.rbacRoleNames
            : r.rbacRoleName
            ? [r.rbacRoleName]
            : [];
        return (
          <div className="space-y-1">
            <div className="flex flex-wrap gap-1">
              {names.length > 0 ? (
                names.map((n) => (
                  <Badge key={n} variant="outline" className="text-[10px] font-semibold">
                    {n}
                  </Badge>
                ))
              ) : (
                <Badge variant="outline" className="text-[10px] font-semibold">
                  {r.userId ? "Staff / Default" : "Belum Ada Akun"}
                </Badge>
              )}
            </div>
            {r.userId && (
              <div className={`text-[10px] font-medium ${r.accountActive === false ? "text-rose-600" : r.hasLoggedIn ? "text-emerald-700" : "text-amber-700"}`}>
                {r.accountActive === false ? "Akun Nonaktif" : r.hasLoggedIn ? "Akun Aktif" : "Belum Login"}
              </div>
            )}
          </div>
        );
      },
    },
    ...(canViewSalary
      ? [
          {
            key: "baseSalary",
            header: "Gaji Pokok",
            render: (r: EmployeeItem) => (
              <div className="font-semibold text-foreground">
                {r.payCycle === "WEEKLY" ? (
                  <span>
                    <MoneyDisplay amount={r.weeklyDailyRate ?? 0} /> <span className="text-[10px] text-muted-foreground">/hari</span>
                  </span>
                ) : (
                  <MoneyDisplay amount={r.baseSalary ?? 0} />
                )}
              </div>
            ),
          },
        ]
      : []),
    {
      key: "actions",
      header: "Aksi",
      render: (r) => (
        <div className="flex items-center gap-1.5">
          <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => openDetail(r)}>
            Detail & Sertifikat
          </Button>
        </div>
      ),
    },
  ];

  const acknowledgedCount = employees.filter((e) => e.isJobdescAcknowledged).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-foreground flex items-center gap-2">
            <Users className="h-6 w-6 text-brand-primary" />
            <span>Master Data Karyawan & Onboarding</span>
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Biodata lengkap, status kontrak, fasilitas non-nominal, sertifikat kompetensi (PDF/JPG/PNG), auto-provisioning akun, & jejak audit Jobdesc.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canImportEmployee && <ExcelImportMenu specs={[employeeImport({ canViewSalary })]} onImported={loadEmployees} />}
          <Button variant="outline" size="sm" className="gap-1.5 font-bold" onClick={() => setReportOpen(true)}>
            <FileText className="h-4 w-4" />
            Laporan Data Karyawan
          </Button>
          <Button variant="gradient" size="sm" className="gap-1.5 font-bold" onClick={openNew}>
            <Plus className="h-4 w-4" />
            Tambah Karyawan Baru
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="border-border shadow-2xs">
          <CardContent className="p-4">
            <div className="text-xs text-muted-foreground font-semibold">Total Karyawan Terdaftar</div>
            <div className="text-2xl font-black text-foreground mt-1">{employees.length} Orang</div>
          </CardContent>
        </Card>
        <Card className="border-border shadow-2xs">
          <CardContent className="p-4">
            <div className="text-xs text-muted-foreground font-semibold">Audit Jobdesc Disetujui</div>
            <div className="text-2xl font-black text-emerald-600 mt-1">
              {acknowledgedCount} / {employees.length}
            </div>
          </CardContent>
        </Card>
        <Card className="border-border shadow-2xs">
          <CardContent className="p-4">
            <div className="text-xs text-muted-foreground font-semibold">Mode Akses Data Gaji</div>
            <div className="text-sm font-bold text-foreground mt-1.5 flex items-center gap-1.5">
              <ShieldCheck className={`h-4 w-4 ${canViewSalary ? "text-emerald-600" : "text-amber-600"}`} />
              {canViewSalary ? "Akses Gaji Aktif (Nominal Terbuka)" : "Akses Gaji Dibatasi (Nominal Tersembunyi)"}
            </div>
          </CardContent>
        </Card>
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

      <BirthdayCard employees={employees} showEmpty />

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-2.5" />
          <Input
            placeholder="Cari nama, NIP, divisi, jabatan..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9 h-9 text-xs"
          />
        </div>
        <select
          value={contractFilter}
          onChange={(e) => setContractFilter(e.target.value)}
          className="h-9 rounded-md border border-input bg-background px-3 text-xs font-medium"
        >
          <option value="">Semua Status Kontrak</option>
          {Object.entries(CONTRACT_STATUS_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </div>

      <Card className="border-border shadow-2xs">
        <CardContent className="p-0">
          {loading ? (
            <div className="p-8 text-center text-xs text-muted-foreground">Memuat data karyawan...</div>
          ) : (
            <DataTable data={filtered} columns={columns} />
          )}
        </CardContent>
      </Card>

      <TableReportDialog<EmployeeItem>
        open={reportOpen}
        onOpenChange={setReportOpen}
        title="Laporan Data Karyawan"
        subtitle={`Status: ${reportStatus === "all" ? "Semua" : reportStatus === "active" ? "Aktif" : "Non-aktif"} · per ${new Intl.DateTimeFormat("id-ID", { dateStyle: "long", timeZone: "Asia/Jakarta" }).format(new Date())}`}
        rows={employees
          .filter((e) => reportStatus === "all" || (e.status?.toLowerCase() === "active") === (reportStatus === "active"))
          .sort((a, b) => a.nip.localeCompare(b.nip))}
        filters={
          <label className="flex flex-col gap-1 text-xs font-semibold">
            Status karyawan
            <select value={reportStatus} onChange={(e) => setReportStatus(e.target.value as "all" | "active" | "inactive")} className="h-9 rounded-md border border-input bg-background px-3 text-xs">
              <option value="all">Semua</option>
              <option value="active">Aktif</option>
              <option value="inactive">Non-aktif</option>
            </select>
          </label>
        }
        columns={[
          { header: "No", value: (_, i) => i + 1 },
          { header: "NIP", value: (e) => e.nip },
          { header: "Nama", value: (e) => e.name },
          { header: "Divisi", value: (e) => e.department || "-" },
          { header: "Jabatan", value: (e) => e.role || "-" },
          { header: "Status Kontrak", value: (e) => CONTRACT_STATUS_LABELS[e.contractStatus || ""] ?? e.contractStatus ?? "-" },
          { header: "Tanggal Masuk", value: (e) => e.joinDate?.slice(0, 10) || "-" },
          { header: "No. Telepon", value: (e) => e.phone || "-" },
          { header: "Status", value: (e) => (e.status?.toLowerCase() === "active" ? "Aktif" : "Non-aktif") },
        ]}
      />

      {/* Modal Tambah Karyawan Baru */}
      <GlobalModal
        open={isNewOpen}
        onOpenChange={setIsNewOpen}
        size="3xl"
        bodyClassName="space-y-4"
        title={<span className="font-bold">Tambah Karyawan Baru & Auto-Create Akun Login</span>}
      >

          <div className="flex gap-2 border-b border-border pb-2">
            {(
              [
                ["biodata", "1. Biodata & Kontrak"],
                ["edu", "2. Pendidikan, Fasilitas & Skill"],
                ["jobdesc", "3. Job Description (Gate Login)"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setFormTab(id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                  formTab === id ? "bg-brand-tint text-brand-primary" : "text-muted-foreground hover:bg-slate-100"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <form onSubmit={handleCreate} className="space-y-4">
            {formTab === "biodata" && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <label className="space-y-1 font-semibold">
                  NIP *
                  <Input value={form.nip} onChange={(e) => setForm({ ...form, nip: e.target.value })} placeholder="EMP-021" required />
                </label>
                <label className="space-y-1 font-semibold">
                  Nama Lengkap *
                  <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
                </label>
                <label className="space-y-1 font-semibold">
                  Email Login (Auto-Create Akun) *
                  <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="nama@perusahaan.com" required />
                </label>
                <label className="space-y-1 font-semibold">
                  No. HP / WhatsApp
                  <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
                </label>
                <label className="space-y-1 font-semibold">
                  NIK (KTP)
                  <Input
                    inputMode="numeric"
                    maxLength={25}
                    placeholder="16 digit NIK"
                    value={form.nik}
                    onChange={(e) => setForm({ ...form, nik: e.target.value })}
                  />
                  {form.nik.trim() && (
                    <span className="text-[10px] font-mono text-muted-foreground block">
                      {formatNik(form.nik)}
                    </span>
                  )}
                </label>
                <label className="space-y-1 font-semibold">
                  NPWP Karyawan (15/16 digit)
                  <Input
                    inputMode="numeric"
                    maxLength={25}
                    placeholder="16 digit (NIK/Coretax) atau 15 digit"
                    value={form.npwp}
                    onChange={(e) => {
                      const val = e.target.value;
                      setForm({ ...form, npwp: val, hasNpwp: val.trim() ? true : form.hasNpwp });
                    }}
                  />
                  {form.npwp.trim() && (
                    <span className="text-[10px] font-mono text-muted-foreground block">
                      {formatNpwp(form.npwp)}
                    </span>
                  )}
                </label>
                <label className="space-y-1 font-semibold">
                  Status PTKP (PPh 21)
                  <select
                    value={form.ptkpStatus}
                    onChange={(e) => setForm({ ...form, ptkpStatus: e.target.value })}
                    className="w-full h-9 rounded-md border border-input bg-background px-2 text-xs"
                  >
                    {PTKP_OPTIONS.map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </label>
                <label className="flex items-center gap-2 pt-5 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.hasNpwp}
                    onChange={(e) => setForm({ ...form, hasNpwp: e.target.checked })}
                  />
                  Memiliki NPWP (jika tidak, PPh 21 120%)
                </label>
                <label className="space-y-1 font-semibold">
                  Tempat Lahir
                  <Input value={form.birthPlace} onChange={(e) => setForm({ ...form, birthPlace: e.target.value })} />
                </label>
                <label className="space-y-1 font-semibold">
                  Tanggal Lahir
                  <Input type="date" value={form.birthDate} onChange={(e) => setForm({ ...form, birthDate: e.target.value })} />
                </label>
                <label className="space-y-1 font-semibold">
                  Kota Asal (mis. Sukoharjo/Temanggung)
                  <Input value={form.originCity} onChange={(e) => setForm({ ...form, originCity: e.target.value })} />
                </label>
                <label className="space-y-1 font-semibold">
                  Divisi / Departemen
                  <DepartmentSelect value={form.department || ""} onChange={(v) => setForm({ ...form, department: v })} />
                </label>
                <label className="space-y-1 font-semibold">
                  Jabatan / Posisi Organisasi
                  <PositionSelect value={form.role || ""} onChange={(v) => setForm({ ...form, role: v })} />
                </label>
                <div className="space-y-1 font-semibold">
                  <span>Role Akses Sistem (RBAC — Bisa Multi-Role)</span>
                  <MultiRoleSelect
                    roles={roles}
                    value={form.rbacRoleIds}
                    onChange={(nextIds) => {
                      const chosen = nextIds.length > 0 ? roles.find((r) => r.id === nextIds[0]) : undefined;
                      setForm((prev) => ({
                        ...prev,
                        rbacRoleIds: nextIds,
                        jobDescription:
                          prev.jobDescription.trim() === "" && chosen?.jobDescription
                            ? chosen.jobDescription
                            : prev.jobDescription,
                      }));
                    }}
                    placeholder="Default (EMPLOYEE)"
                    isOptionDisabled={isRoleRestricted}
                    disabledLabel="Khusus RBAC Admin"
                  />
                </div>
                <label className="space-y-1 font-semibold">
                  Status Kontrak
                  <select
                    value={form.contractStatus}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        contractStatus: e.target.value,
                        payCycle: e.target.value === "FREELANCE" ? "WEEKLY" : "MONTHLY",
                      })
                    }
                    className="w-full h-9 rounded-md border border-input bg-background px-2 text-xs"
                  >
                    {Object.entries(CONTRACT_STATUS_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1 font-semibold">
                  Tanggal Mulai Kontrak
                  <Input type="date" value={form.contractStartDate} onChange={(e) => setForm({ ...form, contractStartDate: e.target.value })} />
                </label>
                <label className="space-y-1 font-semibold">
                  Tanggal Berakhir Kontrak
                  <Input type="date" value={form.contractEndDate} onChange={(e) => setForm({ ...form, contractEndDate: e.target.value })} />
                </label>
                <label className="space-y-1 font-semibold">
                  Tanggal Bergabung
                  <Input type="date" value={form.joinDate} onChange={(e) => setForm({ ...form, joinDate: e.target.value })} />
                </label>
                <label className="space-y-1 font-semibold sm:col-span-3">
                  Alamat Domisili
                  <Input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
                </label>
                {canViewSalary && (
                  <>
                    <label className="space-y-1 font-semibold">
                      Gaji Pokok Bulanan (Rp)
                      <Input type="number" min={0} value={form.baseSalary} onChange={(e) => setForm({ ...form, baseSalary: Number(e.target.value) })} />
                    </label>
                    <label className="space-y-1 font-semibold">
                      Tarif Harian Freelance (Rp)
                      <Input type="number" min={0} value={form.weeklyDailyRate} onChange={(e) => setForm({ ...form, weeklyDailyRate: Number(e.target.value) })} />
                    </label>
                    <label className="flex items-center gap-2 pt-5 font-semibold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={form.isAttendanceDeductionExempt}
                        onChange={(e) => setForm({ ...form, isAttendanceDeductionExempt: e.target.checked })}
                      />
                      Bebas Potongan Kehadiran
                    </label>
                  </>
                )}
              </div>
            )}

            {formTab === "edu" && (
              <div className="space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <label className="space-y-1 font-semibold">
                    Pendidikan Terakhir
                    <select
                      value={form.lastEducation}
                      onChange={(e) => setForm({ ...form, lastEducation: e.target.value })}
                      className="w-full h-9 rounded-md border border-input bg-background px-2 text-xs"
                    >
                      {["SD", "SMP", "SMA/SMK", "D3", "S1", "S2", "S3"].map((ed) => (
                        <option key={ed} value={ed}>
                          {ed}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1 font-semibold">
                    Jurusan
                    <Input value={form.educationMajor} onChange={(e) => setForm({ ...form, educationMajor: e.target.value })} />
                  </label>
                  <label className="space-y-1 font-semibold">
                    Institusi / Sekolah
                    <Input value={form.educationInstitution} onChange={(e) => setForm({ ...form, educationInstitution: e.target.value })} />
                  </label>
                </div>

                <div className="space-y-2">
                  <div className="font-semibold">Fasilitas Non-Nominal yang Diterima</div>
                  <div className="flex flex-wrap gap-2">
                    {FACILITY_PRESETS.map((fac) => {
                      const active = form.facilities.includes(fac);
                      return (
                        <button
                          key={fac}
                          type="button"
                          onClick={() =>
                            setForm({
                              ...form,
                              facilities: active ? form.facilities.filter((f) => f !== fac) : [...form.facilities, fac],
                            })
                          }
                          className={`px-2.5 py-1 rounded-full border text-xs font-medium ${
                            active ? "bg-brand-tint border-brand-primary text-brand-primary" : "bg-background border-border text-muted-foreground"
                          }`}
                        >
                          {fac}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <label className="block space-y-1 font-semibold">
                  Daftar Skill / Kompetensi (pisahkan dengan koma)
                  <Input
                    value={form.skillsText}
                    onChange={(e) => setForm({ ...form, skillsText: e.target.value })}
                    placeholder="Contoh: Quality Control, Forklift, Negosiasi Ekspor"
                  />
                </label>
              </div>
            )}

            {formTab === "jobdesc" && (
              <div className="space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-muted-foreground">
                    Uraian tugas di bawah akan otomatis ditampilkan sebagai <strong>First-Login Jobdesc Gate</strong> ketika karyawan baru login pertama kali, dan wajib disetujui sebelum membuka menu lain.
                  </p>
                  {(() => {
                    const selRoles = form.rbacRoleIds
                      .map((id) => roles.find((r) => r.id === id))
                      .filter((r): r is RoleItem => Boolean(r && r.jobDescription?.trim()));
                    if (selRoles.length === 0) return null;
                    const combined = selRoles.map((r) => (selRoles.length > 1 ? `[${r.name}]\n${r.jobDescription}` : r.jobDescription)).join("\n\n");
                    const label = selRoles.length === 1 ? selRoles[0].name : `${selRoles.length} Role`;
                    return (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-7 text-[11px]"
                        onClick={() => setForm({ ...form, jobDescription: combined })}
                      >
                        Salin Jobdesc dari Role {label}
                      </Button>
                    );
                  })()}
                </div>
                <textarea
                  rows={8}
                  value={form.jobDescription}
                  onChange={(e) => setForm({ ...form, jobDescription: e.target.value })}
                  placeholder="Tuliskan tugas pokok, tanggung jawab, target kerja, dan SOP yang harus dipahami karyawan..."
                  className="w-full rounded-md border border-input bg-background p-3 text-xs leading-relaxed"
                />
              </div>
            )}

            {notice?.kind === "err" && (
              <div role="alert" className="px-3 py-2 rounded-lg border text-xs font-medium bg-rose-50 border-rose-200 text-rose-700">
                {notice.text}
              </div>
            )}

            <GlobalModalFooter>
              <Button type="button" variant="outline" size="sm" onClick={() => setIsNewOpen(false)}>
                Batal
              </Button>
              <Button type="submit" variant="gradient" size="sm" disabled={creating}>
                {creating ? "Menyimpan & Membuat Akun..." : "Simpan Karyawan & Buat Akun"}
              </Button>
            </GlobalModalFooter>
          </form>
        </GlobalModal>

      {/* Modal Kredensial Akun Baru */}
      <GlobalModal
        open={Boolean(credModal)}
        onOpenChange={(open) => !open && setCredModal(null)}
        size="md"
        bodyClassName="space-y-4"
        title={<span className="flex items-center gap-2 font-bold"><KeyRound className="h-5 w-5 text-brand-primary" />
              Kredensial Login Karyawan</span>}
      >
          {credModal && (
            <div className="space-y-3 text-xs">
              <p className="text-muted-foreground">
                Akun portal karyawan telah disiapkan secara otomatis dengan role <strong>{credModal.rbacRoleName || "EMPLOYEE"}</strong>. Simpan dan serahkan kredensial berikut kepada karyawan:
              </p>
              <div className="rounded-xl border border-border bg-slate-50 p-3.5 space-y-2 font-mono">
                <div>
                  <span className="text-muted-foreground">Email: </span>
                  <strong className="text-foreground">{credModal.email}</strong>
                </div>
                {credModal.temporaryPassword && (
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="text-muted-foreground">Password Sementara: </span>
                      <strong className="text-emerald-700">{credModal.temporaryPassword}</strong>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 px-2"
                      onClick={() => navigator.clipboard?.writeText(`Email: ${credModal.email}\nPassword: ${credModal.temporaryPassword}`)}
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                )}
              </div>
            </div>
          )}
          <GlobalModalFooter>
            <Button variant="gradient" size="sm" onClick={() => setCredModal(null)}>
              Tutup
            </Button>
          </GlobalModalFooter>
        </GlobalModal>

      {/* Modal Detail, Edit, Sertifikat & Audit Trail */}
      <GlobalModal open={Boolean(selected)} onOpenChange={(open) => !open && setSelected(null)} size="4xl">
          {selected && (
            <>
              <GlobalModalHeader>
                <GlobalModalTitle className="flex flex-wrap items-center justify-between gap-2">
                  <span>
                    {selected.name} ({selected.nip})
                  </span>
                  <div className="flex items-center gap-2">
                    <Button type="button" size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={() => handleResetAccount(selected)}>
                      <KeyRound className="h-3.5 w-3.5" />
                      Reset / Buat Akun Login
                    </Button>
                    <Button type="button" size="sm" variant="outline" className="h-7 text-xs text-rose-600" onClick={() => handleDelete(selected)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </GlobalModalTitle>
              </GlobalModalHeader>

              <div className="flex flex-wrap gap-2 border-b border-border pb-2">
                {(
                  [
                    ["profile", "Biodata & Kontrak"],
                    ["edu", "Pendidikan, Fasilitas & Jobdesc"],
                    ["certs", `Sertifikat Kompetensi (${certs.length})`],
                    ["audit", `Audit Trail Jobdesc (${auditLogs.length})`],
                  ] as const
                ).map(([tab, label]) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setDetailTab(tab)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                      detailTab === tab ? "bg-brand-tint text-brand-primary" : "text-muted-foreground hover:bg-slate-100"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {(detailTab === "profile" || detailTab === "edu") && (
                <form onSubmit={handleSaveEdit} className="space-y-4 text-xs">
                  {detailTab === "profile" && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <label className="space-y-1 font-semibold">
                        Nama Lengkap
                        <Input value={edit.name ?? ""} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />
                      </label>
                      <label className="space-y-1 font-semibold">
                        Email
                        <Input value={edit.email ?? ""} onChange={(e) => setEdit({ ...edit, email: e.target.value })} />
                      </label>
                      <label className="space-y-1 font-semibold">
                        No. HP
                        <Input value={edit.phone ?? ""} onChange={(e) => setEdit({ ...edit, phone: e.target.value })} />
                      </label>
                      <label className="space-y-1 font-semibold">
                        Divisi
                        <DepartmentSelect value={edit.department ?? ""} onChange={(v) => setEdit({ ...edit, department: v })} />
                      </label>
                      <label className="space-y-1 font-semibold">
                        Jabatan / Posisi Organisasi
                        <PositionSelect value={edit.role ?? ""} onChange={(v) => setEdit({ ...edit, role: v })} />
                      </label>
                      <div className="space-y-1 font-semibold">
                        <span>Role Akses Sistem (RBAC — Bisa Multi-Role)</span>
                        <MultiRoleSelect
                          roles={roles}
                          value={edit.rbacRoleIds ?? []}
                          onChange={(nextIds) =>
                            setEdit({
                              ...edit,
                              rbacRoleIds: nextIds,
                              rbacRoleId: nextIds[0] || undefined,
                            })
                          }
                          placeholder="Default / Tidak Diubah"
                          isOptionDisabled={isRoleRestricted}
                          disabledLabel="Khusus RBAC Admin"
                        />
                      </div>
                      <label className="space-y-1 font-semibold">
                        Status Kontrak
                        <select
                          value={edit.contractStatus ?? "PERMANENT"}
                          onChange={(e) =>
                            setEdit({
                              ...edit,
                              contractStatus: e.target.value,
                              payCycle: e.target.value === "FREELANCE" ? "WEEKLY" : "MONTHLY",
                            })
                          }
                          className="w-full h-9 rounded-md border border-input bg-background px-2 text-xs"
                        >
                          {Object.entries(CONTRACT_STATUS_LABELS).map(([k, v]) => (
                            <option key={k} value={k}>
                              {v}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="space-y-1 font-semibold">
                        NIK (KTP)
                        <Input
                          inputMode="numeric"
                          maxLength={25}
                          placeholder="16 digit NIK"
                          value={edit.nik ?? ""}
                          onChange={(e) => setEdit({ ...edit, nik: e.target.value })}
                        />
                        {(edit.nik ?? "").trim() && (
                          <span className="text-[10px] font-mono text-muted-foreground block">
                            {formatNik(edit.nik ?? "")}
                          </span>
                        )}
                      </label>
                      <label className="space-y-1 font-semibold">
                        NPWP Karyawan (15/16 digit)
                        <Input
                          inputMode="numeric"
                          maxLength={25}
                          placeholder="16 digit (NIK/Coretax) atau 15 digit"
                          value={edit.npwp ?? ""}
                          onChange={(e) => {
                            const val = e.target.value;
                            setEdit({ ...edit, npwp: val, hasNpwp: val.trim() ? true : edit.hasNpwp });
                          }}
                        />
                        {(edit.npwp ?? "").trim() && (
                          <span className="text-[10px] font-mono text-muted-foreground block">
                            {formatNpwp(edit.npwp ?? "")}
                          </span>
                        )}
                      </label>
                      <label className="space-y-1 font-semibold">
                        Status PTKP (PPh 21)
                        <select
                          value={edit.ptkpStatus ?? "TK/0"}
                          onChange={(e) => setEdit({ ...edit, ptkpStatus: e.target.value })}
                          className="w-full h-9 rounded-md border border-input bg-background px-2 text-xs"
                        >
                          {PTKP_OPTIONS.map((p) => (
                            <option key={p} value={p}>{p}</option>
                          ))}
                        </select>
                      </label>
                      <label className="flex items-center gap-2 pt-5 font-semibold cursor-pointer">
                        <input
                          type="checkbox"
                          checked={edit.hasNpwp !== false}
                          onChange={(e) => setEdit({ ...edit, hasNpwp: e.target.checked })}
                        />
                        Memiliki NPWP (jika tidak, PPh 21 120%)
                      </label>
                      <label className="space-y-1 font-semibold">
                        Tempat Lahir
                        <Input value={edit.birthPlace ?? ""} onChange={(e) => setEdit({ ...edit, birthPlace: e.target.value })} />
                      </label>
                      <label className="space-y-1 font-semibold">
                        Tanggal Lahir
                        <Input type="date" value={edit.birthDate ?? ""} onChange={(e) => setEdit({ ...edit, birthDate: e.target.value })} />
                      </label>
                      <label className="space-y-1 font-semibold">
                        Kota Asal
                        <Input value={edit.originCity ?? ""} onChange={(e) => setEdit({ ...edit, originCity: e.target.value })} />
                      </label>
                      <label className="space-y-1 font-semibold">
                        Status Kerja
                        <select
                          value={edit.status ?? "Active"}
                          onChange={(e) => {
                            const nextStatus = e.target.value;
                            setEdit({
                              ...edit,
                              status: nextStatus,
                              accountActive: nextStatus === "Active",
                            });
                          }}
                          className="w-full h-9 rounded-md border border-input bg-background px-2 text-xs"
                        >
                          <option value="Active">Active</option>
                          <option value="Inactive">Inactive</option>
                          <option value="Terminated">Terminated</option>
                        </select>
                      </label>
                      <label className="flex items-center gap-2 pt-5 font-semibold cursor-pointer">
                        <input
                          type="checkbox"
                          checked={edit.accountActive !== false}
                          onChange={(e) => setEdit({ ...edit, accountActive: e.target.checked })}
                        />
                        Akun Login Aktif (Sync 1:1)
                      </label>
                      <label className="space-y-1 font-semibold sm:col-span-3">
                        Alamat
                        <Input value={edit.address ?? ""} onChange={(e) => setEdit({ ...edit, address: e.target.value })} />
                      </label>
                      {canViewSalary && (
                        <>
                          <label className="space-y-1 font-semibold">
                            Gaji Pokok Bulanan (Rp)
                            <Input type="number" min={0} value={edit.baseSalary ?? 0} onChange={(e) => setEdit({ ...edit, baseSalary: Number(e.target.value) })} />
                          </label>
                          <label className="space-y-1 font-semibold">
                            Tarif Harian Freelance (Rp)
                            <Input type="number" min={0} value={edit.weeklyDailyRate ?? 0} onChange={(e) => setEdit({ ...edit, weeklyDailyRate: Number(e.target.value) })} />
                          </label>
                          <label className="flex items-center gap-2 pt-5 font-semibold">
                            <input
                              type="checkbox"
                              checked={Boolean(edit.isAttendanceDeductionExempt)}
                              onChange={(e) => setEdit({ ...edit, isAttendanceDeductionExempt: e.target.checked })}
                            />
                            Exempt Potongan Kehadiran
                          </label>
                        </>
                      )}
                    </div>
                  )}

                  {detailTab === "edu" && (
                    <div className="space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <label className="space-y-1 font-semibold">
                          Pendidikan Terakhir
                          <Input value={edit.lastEducation ?? ""} onChange={(e) => setEdit({ ...edit, lastEducation: e.target.value })} />
                        </label>
                        <label className="space-y-1 font-semibold">
                          Jurusan
                          <Input value={edit.educationMajor ?? ""} onChange={(e) => setEdit({ ...edit, educationMajor: e.target.value })} />
                        </label>
                        <label className="space-y-1 font-semibold">
                          Institusi
                          <Input value={edit.educationInstitution ?? ""} onChange={(e) => setEdit({ ...edit, educationInstitution: e.target.value })} />
                        </label>
                      </div>
                      <div className="space-y-2">
                        <div className="font-semibold">Fasilitas Non-Nominal</div>
                        <div className="flex flex-wrap gap-2">
                          {FACILITY_PRESETS.map((fac) => {
                            const cur = edit.facilities || [];
                            const active = cur.includes(fac);
                            return (
                              <button
                                key={fac}
                                type="button"
                                onClick={() =>
                                  setEdit({
                                    ...edit,
                                    facilities: active ? cur.filter((f) => f !== fac) : [...cur, fac],
                                  })
                                }
                                className={`px-2.5 py-1 rounded-full border text-xs font-medium ${
                                  active ? "bg-brand-tint border-brand-primary text-brand-primary" : "bg-background border-border text-muted-foreground"
                                }`}
                              >
                                {fac}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                      <label className="block space-y-1 font-semibold">
                        Kompetensi / Skill (pisahkan dengan koma)
                        <Input value={edit.skillsText ?? ""} onChange={(e) => setEdit({ ...edit, skillsText: e.target.value })} />
                      </label>
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold">Job Description</span>
                          {(() => {
                            const selRoles = (edit.rbacRoleIds ?? [])
                              .map((id) => roles.find((r) => r.id === id))
                              .filter((r): r is RoleItem => Boolean(r && r.jobDescription?.trim()));
                            if (selRoles.length === 0) return null;
                            const combined = selRoles.map((r) => (selRoles.length > 1 ? `[${r.name}]\n${r.jobDescription}` : r.jobDescription)).join("\n\n");
                            const label = selRoles.length === 1 ? selRoles[0].name : `${selRoles.length} Role`;
                            return (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                className="h-7 text-[11px]"
                                onClick={() => setEdit({ ...edit, jobDescription: combined })}
                              >
                                Salin Jobdesc dari Role {label}
                              </Button>
                            );
                          })()}
                        </div>
                        <textarea
                          rows={5}
                          value={edit.jobDescription ?? ""}
                          onChange={(e) => setEdit({ ...edit, jobDescription: e.target.value })}
                          className="w-full rounded-md border border-input bg-background p-2.5 text-xs"
                        />
                      </div>
                      <label className="flex items-center gap-2 font-medium text-muted-foreground">
                        <input
                          type="checkbox"
                          checked={Boolean(edit.requireJobdescReAck)}
                          onChange={(e) => setEdit({ ...edit, requireJobdescReAck: e.target.checked })}
                        />
                        Minta persetujuan ulang Jobdesc saat login berikutnya jika Jobdesc berubah
                      </label>
                    </div>
                  )}

                  {notice?.kind === "err" && (
                    <div role="alert" className="px-3 py-2 rounded-lg border text-xs font-medium bg-rose-50 border-rose-200 text-rose-700">
                      {notice.text}
                    </div>
                  )}

                  <GlobalModalFooter>
                    <Button type="submit" variant="gradient" size="sm" disabled={saving}>
                      {saving ? "Menyimpan..." : "Simpan Perubahan"}
                    </Button>
                  </GlobalModalFooter>
                </form>
              )}

              {detailTab === "certs" && (
                <div className="space-y-4 text-xs">
                  <form onSubmit={handleUploadCertificate} className="rounded-xl border border-border bg-slate-50/70 p-4 space-y-3">
                    <div className="font-bold text-foreground flex items-center gap-1.5">
                      <Upload className="h-4 w-4 text-brand-primary" />
                      Unggah Sertifikat Kompetensi Baru (PDF / JPG / PNG, maks 10 MB)
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <Input
                        placeholder="Nama Kompetensi *"
                        value={certForm.competencyName}
                        onChange={(e) => setCertForm({ ...certForm, competencyName: e.target.value })}
                        required
                      />
                      <Input
                        placeholder="Judul Sertifikat *"
                        value={certForm.certificateTitle}
                        onChange={(e) => setCertForm({ ...certForm, certificateTitle: e.target.value })}
                        required
                      />
                      <Input
                        placeholder="Lembaga Penerbit"
                        value={certForm.issuer}
                        onChange={(e) => setCertForm({ ...certForm, issuer: e.target.value })}
                      />
                      <Input
                        type="date"
                        title="Tanggal Terbit"
                        value={certForm.issueDate}
                        onChange={(e) => setCertForm({ ...certForm, issueDate: e.target.value })}
                      />
                      <Input
                        type="date"
                        title="Tanggal Berlaku s/d"
                        value={certForm.expiryDate}
                        onChange={(e) => setCertForm({ ...certForm, expiryDate: e.target.value })}
                      />
                      <Input
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png"
                        onChange={(e) => setCertFile(e.target.files?.[0] || null)}
                        required
                      />
                    </div>
                    <Button type="submit" size="sm" variant="gradient" disabled={uploadingCert || !certFile}>
                      {uploadingCert ? "Mengunggah..." : "Unggah Sertifikat"}
                    </Button>
                  </form>

                  <div className="space-y-2">
                    {certs.length === 0 ? (
                      <div className="p-6 text-center text-muted-foreground border border-dashed rounded-xl">
                        Belum ada sertifikat kompetensi yang diunggah.
                      </div>
                    ) : (
                      certs.map((c) => (
                        <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-3">
                          <div className="flex items-start gap-2.5">
                            <Award className="h-4 w-4 text-brand-primary mt-0.5 shrink-0" />
                            <div>
                              <div className="font-bold text-foreground">{c.certificateTitle}</div>
                              <div className="text-[11px] text-muted-foreground">
                                Kompetensi: {c.competencyName} · Penerbit: {c.issuer || "-"} · Berkas: {c.fileName}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={() => handlePreviewCert(c)}>
                              <Eye className="h-3.5 w-3.5" />
                              Pratinjau
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 text-xs text-rose-600"
                              onClick={async () => {
                                if (!(await confirmDelete("sertifikat"))) return;
                                await hrisApi.deleteCertificate(c.id);
                                await loadEmployeeExtras(selected.id);
                              }}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {detailTab === "audit" && (
                <div className="space-y-3 text-xs">
                  <div className="rounded-xl border border-border bg-slate-50 p-3 flex items-center justify-between">
                    <div>
                      <div className="font-bold text-foreground">Status Saat Ini</div>
                      <div className="text-muted-foreground">
                        {selected.isJobdescAcknowledged
                          ? `Disetujui pada ${selected.jobdescAcknowledgedAt ? new Date(selected.jobdescAcknowledgedAt).toLocaleString("id-ID") : "-"}`
                          : "Belum disetujui oleh karyawan saat login pertama"}
                      </div>
                    </div>
                    <Badge variant={selected.isJobdescAcknowledged ? "default" : "secondary"}>
                      {selected.isJobdescAcknowledged ? "TERVERIFIKASI" : "PENDING"}
                    </Badge>
                  </div>

                  {auditLogs.length === 0 ? (
                    <div className="p-6 text-center text-muted-foreground border border-dashed rounded-xl">
                      Belum ada riwayat persetujuan Job Description tercatat.
                    </div>
                  ) : (
                    auditLogs.map((log) => (
                      <div key={log.id} className="rounded-xl border border-border p-3 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-emerald-700 flex items-center gap-1">
                            <FileText className="h-3.5 w-3.5" />
                            Versi v{log.jobdescVersion} Disetujui
                          </span>
                          <span className="text-[11px] text-muted-foreground">
                            {new Date(log.acknowledgedAt).toLocaleString("id-ID")} · IP: {log.ipAddress || "-"}
                          </span>
                        </div>
                        <p className="text-muted-foreground whitespace-pre-wrap bg-slate-50 p-2.5 rounded-lg border border-border">
                          {log.jobdescSnapshot}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              )}
            </>
          )}
        </GlobalModal>

      {/* Modal Pratinjau Sertifikat */}
      <GlobalModal
        open={Boolean(previewCert)}
        onOpenChange={(open) => {
          if (!open && previewCert) {
            URL.revokeObjectURL(previewCert.url);
            setPreviewCert(null);
          }
        }}
        size="3xl"
        title={previewCert?.title}
      >
          {previewCert && (
            <div className="rounded-xl border border-border overflow-hidden bg-slate-100">
              {previewCert.contentType.includes("pdf") ? (
                <iframe src={previewCert.url} title={previewCert.title} className="w-full h-[520px]" />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={previewCert.url} alt={previewCert.title} className="max-h-[520px] mx-auto object-contain" />
              )}
            </div>
          )}
        </GlobalModal>
    </div>
  );
}
