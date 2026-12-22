"use client";

import * as React from "react";
import Link from "next/link";
import { Plus, Shield, Trash2, SlidersHorizontal, Pencil, FileText, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { GlobalModal, GlobalModalFooter } from "@/components/shared/global-modal";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { rbacApi, RoleItem } from "@/lib/api/rbac";
import { useConfirm, useAlert } from "@/components/shared/confirm-modal";
import { usePermission } from "@/lib/hooks/use-permission";
import { useNavigationAccess } from "@/providers/navigation-access";

export default function RolesSettingsPage() {
  const confirm = useConfirm();
  const alert = useAlert();
  const rbacPerm = usePermission("rbac");
  const { refreshMenuAccess } = useNavigationAccess();
  const isSuperAdmin = rbacPerm.canCreate || rbacPerm.canEdit || rbacPerm.canDelete;
  const [roles, setRoles] = React.useState<RoleItem[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);

  const [isCreateOpen, setIsCreateOpen] = React.useState(false);
  const [newRoleName, setNewRoleName] = React.useState("");
  const [newRoleDescription, setNewRoleDescription] = React.useState("");
  const [newRoleJobDescription, setNewRoleJobDescription] = React.useState("");
  const [formError, setFormError] = React.useState<string | null>(null);
  const [isSubmittingCreate, setIsSubmittingCreate] = React.useState(false);

  const [editingRole, setEditingRole] = React.useState<RoleItem | null>(null);
  const [editName, setEditName] = React.useState("");
  const [editDescription, setEditDescription] = React.useState("");
  const [editJobDescription, setEditJobDescription] = React.useState("");
  const [editError, setEditError] = React.useState<string | null>(null);
  const [isSubmittingEdit, setIsSubmittingEdit] = React.useState(false);

  const loadRoles = React.useCallback(() => {
    setIsLoading(true);
    rbacApi
      .listRoles()
      .then((res) => setRoles(res.data || []))
      .catch((err) => {
        console.error("Failed to load roles", err);
        setLoadError("Gagal memuat data role dari server.");
      })
      .finally(() => setIsLoading(false));
  }, []);

  React.useEffect(() => {
    loadRoles();
  }, [loadRoles]);

  const handleCreateRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rbacPerm.canCreate) return;
    if (!newRoleName.trim()) {
      setFormError("Nama role wajib diisi.");
      return;
    }
    if (!newRoleJobDescription.trim()) {
      setFormError("Job description wajib diisi.");
      return;
    }
    setFormError(null);
    setIsSubmittingCreate(true);
    try {
      await rbacApi.createRole(
        newRoleName.trim(),
        newRoleDescription.trim(),
        newRoleJobDescription.trim()
      );
      setIsCreateOpen(false);
      setNewRoleName("");
      setNewRoleDescription("");
      setNewRoleJobDescription("");
      loadRoles();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Gagal membuat role.");
    } finally {
      setIsSubmittingCreate(false);
    }
  };

  const openEditDialog = (role: RoleItem) => {
    if (!rbacPerm.canEdit) return;
    setEditingRole(role);
    setEditName(role.name);
    setEditDescription(role.description || "");
    setEditJobDescription(role.jobDescription || "");
    setEditError(null);
  };

  const handleUpdateRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRole || !rbacPerm.canEdit) return;
    if (!editingRole.isSystem && !editName.trim()) {
      setEditError("Nama role wajib diisi.");
      return;
    }
    if (!editJobDescription.trim()) {
      setEditError("Job description wajib diisi.");
      return;
    }
    setEditError(null);
    setIsSubmittingEdit(true);
    try {
      await rbacApi.updateRole(editingRole.id, {
        ...(editingRole.isSystem ? {} : { name: editName.trim() }),
        description: editDescription.trim(),
        jobDescription: editJobDescription.trim(),
      });
      setEditingRole(null);
      loadRoles();
    } catch (err) {
      setEditError(err instanceof Error ? err.message : "Gagal memperbarui role.");
    } finally {
      setIsSubmittingEdit(false);
    }
  };

  const handleDeleteRole = async (role: RoleItem) => {
    if (role.isSystem || !rbacPerm.canDelete) return;
    const ok = await confirm({
      title: "Hapus Role",
      message: `Hapus role "${role.name}"?`,
      description: "Pengguna dengan role ini akan kehilangan akses terkait.",
      variant: "destructive",
      confirmText: "Hapus",
    });
    if (!ok) return;
    try {
      await rbacApi.deleteRole(role.id);
      refreshMenuAccess();
      loadRoles();
    } catch (err) {
      await alert({
        title: "Gagal Menghapus Role",
        message: err instanceof Error ? err.message : "Gagal menghapus role.",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Role-Based Access Control (RBAC)"
        description="Kelola role/grup otorisasi dan Job Description masing-masing role. Atur hak akses granular per modul di halaman Permissions."
      >
        {isSuperAdmin && (
          <Button
            variant="gradient"
            size="sm"
            className="h-9 gap-1.5 text-xs font-semibold"
            onClick={() => {
              setFormError(null);
              setIsCreateOpen(true);
            }}
          >
            <Plus className="h-3.5 w-3.5" /> Buat Role Baru
          </Button>
        )}
      </PageHeader>

      {!isSuperAdmin && (
        <div className="px-3.5 py-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-center gap-2">
          <Lock className="h-3.5 w-3.5 shrink-0" />
          <span>Hanya Owner (Superadmin) yang dapat membuat role baru atau mengubah Job Description role.</span>
        </div>
      )}

      {loadError && (
        <div className="px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
          {loadError}
        </div>
      )}

      {isLoading ? (
        <div className="py-10 text-center text-xs text-muted-foreground">Memuat data...</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {roles.map((r) => (
            <Card key={r.id} className="hover:border-brand-primary/40 transition-all flex flex-col justify-between">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Shield className="h-4 w-4 text-brand-primary" />
                    <CardTitle className="text-base font-bold">{r.name}</CardTitle>
                  </div>
                  {r.isSystem && (
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-brand-tint text-brand-primary">Bawaan</span>
                  )}
                </div>
                <CardDescription className="pt-1 text-xs">{r.description || "Tidak ada deskripsi."}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="rounded-lg border border-border/80 bg-slate-50/70 p-3 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    <FileText className="h-3.5 w-3.5 text-brand-primary" />
                    <span>Job Description</span>
                  </div>
                  {r.jobDescription?.trim() ? (
                    <p className="text-xs text-foreground whitespace-pre-line leading-relaxed">
                      {r.jobDescription}
                    </p>
                  ) : (
                    <p className="text-xs italic text-muted-foreground">
                      Belum ada job description.
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
                  {isSuperAdmin && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-8 text-xs gap-1.5"
                      onClick={() => openEditDialog(r)}
                    >
                      <Pencil className="h-3.5 w-3.5" /> Edit Job Desc
                    </Button>
                  )}
                  <Button asChild variant="outline" size="sm" className="h-8 text-xs gap-1.5">
                    <Link href={`/settings/permissions?role=${r.id}`}>
                      <SlidersHorizontal className="h-3.5 w-3.5" /> Atur Izin Akses
                    </Link>
                  </Button>
                  {isSuperAdmin && !r.isSystem && (
                    <button
                      onClick={() => handleDeleteRole(r)}
                      className="p-2 rounded-md text-muted-foreground hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                      title="Hapus role"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <GlobalModal open={isCreateOpen} onOpenChange={setIsCreateOpen} size="lg" title="Buat Role Baru">
          <form onSubmit={handleCreateRole} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">
                Nama Role <span className="text-rose-600">*</span>
              </label>
              <Input value={newRoleName} onChange={(e) => setNewRoleName(e.target.value)} placeholder="Procurement Analyst" required />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Deskripsi Singkat</label>
              <Input value={newRoleDescription} onChange={(e) => setNewRoleDescription(e.target.value)} placeholder="Ringkasan singkat peran ini" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">
                Job Description <span className="text-rose-600">*</span>
              </label>
              <Textarea
                rows={5}
                value={newRoleJobDescription}
                onChange={(e) => setNewRoleJobDescription(e.target.value)}
                placeholder="Tuliskan job description, tanggung jawab utama, dan SOP role ini (akan ditampilkan saat user pertama kali login)..."
                required
              />
            </div>
            {formError && <p className="text-xs text-rose-600 font-semibold">{formError}</p>}
            <GlobalModalFooter>
              <Button type="button" variant="outline" size="sm" onClick={() => setIsCreateOpen(false)}>
                Batal
              </Button>
              <Button type="submit" variant="gradient" size="sm" disabled={isSubmittingCreate}>
                {isSubmittingCreate ? "Menyimpan..." : "Buat Role"}
              </Button>
            </GlobalModalFooter>
          </form>
        </GlobalModal>

      <GlobalModal
        open={!!editingRole}
        onOpenChange={(open) => { if (!open) setEditingRole(null); }}
        size="lg"
        title="Edit Role & Job Description"
      >
          <form onSubmit={handleUpdateRole} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Nama Role</label>
              <Input
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                disabled={Boolean(editingRole?.isSystem)}
                required={!editingRole?.isSystem}
              />
              {editingRole?.isSystem && (
                <p className="text-[11px] text-muted-foreground">
                  Nama role bawaan sistem tidak dapat diubah, namun Job Description tetap dapat disesuaikan.
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Deskripsi Singkat</label>
              <Input
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                placeholder="Ringkasan singkat peran ini"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">
                Job Description <span className="text-rose-600">*</span>
              </label>
              <Textarea
                rows={6}
                value={editJobDescription}
                onChange={(e) => setEditJobDescription(e.target.value)}
                placeholder="Tuliskan job description dan tanggung jawab utama role ini..."
                required
              />
            </div>
            {editError && <p className="text-xs text-rose-600 font-semibold">{editError}</p>}
            <GlobalModalFooter>
              <Button type="button" variant="outline" size="sm" onClick={() => setEditingRole(null)}>
                Batal
              </Button>
              <Button type="submit" variant="gradient" size="sm" disabled={isSubmittingEdit}>
                {isSubmittingEdit ? "Menyimpan..." : "Simpan Perubahan"}
              </Button>
            </GlobalModalFooter>
          </form>
        </GlobalModal>
    </div>
  );
}
