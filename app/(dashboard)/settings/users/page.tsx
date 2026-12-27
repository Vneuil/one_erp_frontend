"use client";

import * as React from "react";
import Link from "next/link";
import { Plus, Users, Power, PenTool, Upload, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable, Column } from "@/components/data-table/data-table";
import { StatusBadge } from "@/components/shared/status-badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { usersApi, UserItem } from "@/lib/api/users";
import { authApi } from "@/lib/api/auth";
import { rbacApi, RoleItem } from "@/lib/api/rbac";
import { useAlert, GlobalModal, GlobalModalFooter, useConfirmDelete } from "@/components/shared/global-modal";
import { MultiRoleSelect } from "@/components/shared/multi-role-select";
import { useNavigationAccess } from "@/providers/navigation-access";

export default function UsersSettingsPage() {
  const confirmDelete = useConfirmDelete();
  const alert = useAlert();
  const { refreshMenuAccess } = useNavigationAccess();
  const [users, setUsers] = React.useState<UserItem[]>([]);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [roles, setRoles] = React.useState<RoleItem[]>([]);
  const [isInviteOpen, setIsInviteOpen] = React.useState(false);
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [role, setRole] = React.useState<UserItem["role"]>("staff");
  const [roleIds, setRoleIds] = React.useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [sigUser, setSigUser] = React.useState<UserItem | null>(null);
  const [sigPreview, setSigPreview] = React.useState<string | null>(null);
  const [sigLoading, setSigLoading] = React.useState(false);
  const [sigBusy, setSigBusy] = React.useState(false);
  const [sigError, setSigError] = React.useState<string | null>(null);

  const fetchUsers = React.useCallback(() => {
    usersApi
      .list({ perPage: 100 })
      .then((res) => setUsers(res.data || []))
      .catch((err) => {
        console.error("Failed to load users", err);
        setLoadError("Gagal memuat daftar pengguna dari server.");
      });
  }, []);

  React.useEffect(() => {
    let mounted = true;
    const created: string[] = [];
    setSigError(null);
    if (!sigUser || !sigUser.signatureKey) {
      setSigPreview((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
      setSigLoading(false);
      return;
    }
    setSigLoading(true);
    authApi
      .fetchUserSignatureBlobUrl(sigUser.id)
      .then((url) => {
        if (!mounted) {
          if (url) URL.revokeObjectURL(url);
          return;
        }
        if (url) created.push(url);
        setSigPreview((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return url;
        });
      })
      .finally(() => {
        if (mounted) setSigLoading(false);
      });
    return () => {
      mounted = false;
      created.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [sigUser]);

  const handleUploadUserSignature = async (file: File | undefined) => {
    if (!file || !sigUser) return;
    setSigError(null);
    setSigBusy(true);
    try {
      const res = await usersApi.uploadSignature(sigUser.id, file);
      const updated = res.data;
      setSigUser(updated);
      fetchUsers();
    } catch (err) {
      setSigError(err instanceof Error ? err.message : "Gagal mengunggah tanda tangan.");
    } finally {
      setSigBusy(false);
    }
  };

  const handleDeleteUserSignature = async () => {
    if (!(await confirmDelete("tanda tangan user"))) return;
    if (!sigUser) return;
    setSigError(null);
    setSigBusy(true);
    try {
      const res = await usersApi.deleteSignature(sigUser.id);
      setSigUser(res.data);
      fetchUsers();
    } catch (err) {
      setSigError(err instanceof Error ? err.message : "Gagal menghapus tanda tangan.");
    } finally {
      setSigBusy(false);
    }
  };

  React.useEffect(() => {
    fetchUsers();
    rbacApi.listRoles().then((res) => setRoles(res.data || [])).catch((err) => console.error("Failed to load roles", err));
  }, [fetchUsers]);

  const handleAssignRoles = async (userId: string, nextRoleIds: string[]) => {
    try {
      await usersApi.assignRoles(userId, nextRoleIds);
      refreshMenuAccess();
      fetchUsers();
    } catch (err) {
      await alert(err instanceof Error ? err.message : "Gagal mengubah role.");
    }
  };

  const handleToggleActive = async (u: UserItem) => {
    try {
      await usersApi.update(u.id, { isActive: !u.isActive });
      refreshMenuAccess();
      fetchUsers();
    } catch (err) {
      await alert(err instanceof Error ? err.message : "Gagal memperbarui status akun.");
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !email || !password) return;

    setIsSubmitting(true);
    setFormError(null);
    try {
      await usersApi.create({
        name,
        email,
        password,
        role,
        ...(roleIds.length > 0 ? { roleIds, roleId: roleIds[0] } : {}),
      });
      refreshMenuAccess();
      fetchUsers();
      setIsInviteOpen(false);
      setName("");
      setEmail("");
      setPassword("");
      setRole("staff");
      setRoleIds([]);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Gagal membuat user");
    } finally {
      setIsSubmitting(false);
    }
  };

  const columns: Column<UserItem>[] = [
    {
      key: "name",
      header: "User Profile",
      sortable: true,
      render: (u) => (
        <div className="flex items-center gap-2.5">
          <Avatar className="h-8 w-8">
            <AvatarFallback>{u.name.slice(0, 2).toUpperCase()}</AvatarFallback>
          </Avatar>
          <div>
            <p className="font-semibold text-xs text-foreground">{u.name}</p>
            <span className="text-[11px] text-muted-foreground">{u.email}</span>
          </div>
        </div>
      ),
    },
    {
      key: "role",
      header: "Role Level",
      sortable: true,
      render: (u) => (
        <span className="font-bold text-xs uppercase text-brand-primary bg-brand-tint px-2 py-0.5 rounded">
          {u.role}
        </span>
      ),
    },
    {
      key: "roleId",
      header: "Custom Role (RBAC)",
      hiddenBelow: "md",
      render: (u) => {
        const currentIds =
          u.roleIds && u.roleIds.length > 0 ? u.roleIds : u.roleId ? [u.roleId] : [];
        return (
          <MultiRoleSelect
            roles={roles}
            value={currentIds}
            onChange={(nextIds) => handleAssignRoles(u.id, nextIds)}
            placeholder="Tidak diatur (default)"
            compact
            className="min-w-[180px]"
          />
        );
      },
    },
    {
      key: "employeeNip",
      header: "Data Karyawan (Sync 1:1)",
      hiddenBelow: "md",
      render: (u) =>
        u.employeeId || u.employeeNip ? (
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-mono text-[11px] font-semibold text-foreground">{u.employeeNip || "TERTAUT"}</span>
              {u.employeeStatus && (
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                  {u.employeeStatus}
                </span>
              )}
            </div>
            <div className="text-[11px] text-muted-foreground">
              {u.department || "-"} · {u.position || "-"}
            </div>
          </div>
        ) : (
          <span className="text-[11px] text-muted-foreground italic">Akun Non-Karyawan / Belum Tertaut</span>
        ),
    },
    {
      key: "isActive",
      header: "Account State",
      render: (u) => <StatusBadge status={u.isActive ? "active" : "inactive"} />,
    },
    {
      key: "hasLoggedIn",
      header: "Status Login",
      hiddenBelow: "sm",
      render: (u) => (
        <span
          className={
            u.hasLoggedIn
              ? "inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200"
              : "inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200"
          }
        >
          {u.hasLoggedIn ? "Sudah Login" : "Belum Login"}
        </span>
      ),
    },
    {
      key: "signatureKey",
      header: "Tanda Tangan",
      hiddenBelow: "sm",
      render: (u) => (
        <Button
          size="sm"
          variant="outline"
          className="h-7 text-[11px] gap-1"
          onClick={() => setSigUser(u)}
        >
          <PenTool className="h-3 w-3" />
          <span
            className={
              u.signatureKey
                ? "text-emerald-700 font-semibold"
                : "text-muted-foreground"
            }
          >
            {u.signatureKey ? "Ada" : "Belum"}
          </span>
        </Button>
      ),
    },
    {
      key: "actions",
      header: "Aksi",
      render: (u) => (
        <Button
          size="sm"
          variant="outline"
          className="h-7 text-[11px] gap-1"
          onClick={() => handleToggleActive(u)}
        >
          <Power className="h-3 w-3" />
          {u.isActive ? "Nonaktifkan" : "Aktifkan"}
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Akses Akun & Role RBAC"
        description="Manajemen kredensial login & hak akses RBAC yang tersinkronisasi 1:1 dengan Data Karyawan."
      >
        <div className="flex items-center gap-2">
          <Link href="/hrm/employees">
            <Button variant="outline" size="sm" className="h-9 gap-1.5 text-xs font-semibold">
              <Users className="h-3.5 w-3.5" /> Kelola Data Karyawan
            </Button>
          </Link>
          <Button
            variant="gradient"
            size="sm"
            className="h-9 gap-1.5 text-xs font-semibold"
            onClick={() => setIsInviteOpen(true)}
          >
            <Plus className="h-3.5 w-3.5" /> Add User
          </Button>
        </div>
      </PageHeader>

      <div className="rounded-lg border border-blue-200 bg-blue-50/70 px-3.5 py-2.5 text-xs text-blue-900">
        <strong>Sinkronisasi 1:1 Karyawan & Pengguna:</strong> Registrasi karyawan baru disarankan melalui menu{" "}
        <Link href="/hrm/employees" className="underline font-semibold">
          HRIS → Data Karyawan
        </Link>{" "}
        (otomatis membuat akun login). Penambahan akun baru, perubahan role RBAC, atau status aktif di halaman ini juga akan otomatis disinkronkan ke data karyawan.
      </div>

      {loadError && (
        <div role="alert" className="px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
          {loadError}
        </div>
      )}
      <DataTable
        columns={columns}
        data={users}
        searchKey="name"
        searchPlaceholder="Search user by name or email..."
      />

      <GlobalModal open={isInviteOpen} onOpenChange={setIsInviteOpen} size="lg" title="Add User">
          <form onSubmit={handleCreateUser} className="space-y-4">
            {formError && (
              <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
                {formError}
              </div>
            )}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Full Name</label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="John Doe" required />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Email</label>
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="john.doe@company.com" required />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Password</label>
              <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Minimal 6 karakter" required minLength={6} />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Role Level</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as UserItem["role"])}
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm"
              >
                <option value="admin">Admin</option>
                <option value="manager">Manager</option>
                <option value="staff">Staff</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Custom Role (RBAC — Bisa Multi-Role)</label>
              <MultiRoleSelect
                roles={roles}
                value={roleIds}
                onChange={setRoleIds}
                placeholder="Tidak diatur (gunakan role level default)"
              />
              <p className="text-[11px] text-muted-foreground">
                Satu akun dapat memiliki lebih dari 1 role (misal: Accounting + Finance + HRIS_PAYROLL). Hak akses akan digabungkan otomatis.
              </p>
            </div>
            <GlobalModalFooter>
              <Button type="button" variant="outline" size="sm" onClick={() => setIsInviteOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="gradient" size="sm" disabled={isSubmitting}>
                {isSubmitting ? "Menyimpan..." : "Create User"}
              </Button>
            </GlobalModalFooter>
          </form>
        </GlobalModal>

      <GlobalModal
        open={!!sigUser}
        onOpenChange={(open) => {
          if (!open) setSigUser(null);
        }}
        size="md"
        title={sigUser ? `Tanda Tangan — ${sigUser.name}` : "Tanda Tangan Pengguna"}
        description="Unggah gambar PNG atau JPG (maks. 5 MB). Tanda tangan ini akan tampil saat akun ini menyetujui atau menerbitkan dokumen."
      >
        <div className="space-y-4">
          {sigError && (
            <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
              {sigError}
            </div>
          )}
          <div className="h-28 rounded-md border border-dashed border-border bg-slate-50 flex items-center justify-center overflow-hidden p-3">
            {sigLoading ? (
              <span className="text-xs text-muted-foreground">Memuat tanda tangan...</span>
            ) : sigPreview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={sigPreview}
                alt={`Tanda tangan ${sigUser?.name || ""}`}
                className="max-h-24 max-w-full object-contain"
              />
            ) : (
              <span className="text-xs text-muted-foreground">Belum ada tanda tangan diunggah</span>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-semibold text-brand-primary hover:underline">
              <Upload className="h-3.5 w-3.5" />
              {sigBusy ? "Memproses..." : "Pilih File Tanda Tangan (PNG/JPG)"}
              <input
                type="file"
                accept="image/png,image/jpeg"
                className="hidden"
                disabled={sigBusy}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  void handleUploadUserSignature(f);
                }}
              />
            </label>
            {sigUser?.signatureKey && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-8 text-xs text-red-600 hover:text-red-700"
                disabled={sigBusy}
                onClick={() => void handleDeleteUserSignature()}
              >
                <Trash2 className="h-3.5 w-3.5 mr-1" /> Hapus Tanda Tangan
              </Button>
            )}
          </div>
          <GlobalModalFooter>
            <Button type="button" variant="outline" size="sm" onClick={() => setSigUser(null)}>
              Tutup
            </Button>
          </GlobalModalFooter>
        </div>
      </GlobalModal>
    </div>
  );
}
