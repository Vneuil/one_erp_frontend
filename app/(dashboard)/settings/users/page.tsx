"use client";

import * as React from "react";
import Link from "next/link";
import { Plus, Users, Power } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable, Column } from "@/components/data-table/data-table";
import { StatusBadge } from "@/components/shared/status-badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { usersApi, UserItem } from "@/lib/api/users";
import { rbacApi, RoleItem } from "@/lib/api/rbac";

export default function UsersSettingsPage() {
  const [users, setUsers] = React.useState<UserItem[]>([]);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [roles, setRoles] = React.useState<RoleItem[]>([]);
  const [isInviteOpen, setIsInviteOpen] = React.useState(false);
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [role, setRole] = React.useState<UserItem["role"]>("staff");
  const [roleId, setRoleId] = React.useState<string>("");
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);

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
    fetchUsers();
    rbacApi.listRoles().then((res) => setRoles(res.data || [])).catch((err) => console.error("Failed to load roles", err));
  }, [fetchUsers]);

  const handleAssignRole = async (userId: string, roleId: string) => {
    try {
      await usersApi.assignRole(userId, roleId || null);
      fetchUsers();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Gagal mengubah role.");
    }
  };

  const handleToggleActive = async (u: UserItem) => {
    try {
      await usersApi.update(u.id, { isActive: !u.isActive });
      fetchUsers();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Gagal memperbarui status akun.");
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
        ...(roleId ? { roleId } : {}),
      });
      fetchUsers();
      setIsInviteOpen(false);
      setName("");
      setEmail("");
      setPassword("");
      setRole("staff");
      setRoleId("");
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
      render: (u) => (
        <select
          value={u.roleId || ""}
          onChange={(e) => handleAssignRole(u.id, e.target.value)}
          className="h-7 rounded-md border border-input bg-white px-2 text-[11px]"
        >
          <option value="">Tidak diatur (default)</option>
          {roles.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
      ),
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

      <Dialog open={isInviteOpen} onOpenChange={setIsInviteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add User</DialogTitle>
          </DialogHeader>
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
              <label className="text-xs font-medium text-foreground">Custom Role (RBAC)</label>
              <select
                value={roleId}
                onChange={(e) => setRoleId(e.target.value)}
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm"
              >
                <option value="">Tidak diatur (gunakan role level default)</option>
                {roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" size="sm" onClick={() => setIsInviteOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="gradient" size="sm" disabled={isSubmitting}>
                {isSubmitting ? "Menyimpan..." : "Create User"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
