import { Globe, Lock } from "lucide-react";
import type { Todo } from "@/lib/api/todos";
import { cn } from "@/lib/utils";

export const STATUS_LABEL = { todo: "Belum", in_progress: "Dikerjakan", done: "Selesai" } as const;
export const PRIORITY_LABEL = { low: "Rendah", medium: "Sedang", high: "Tinggi" } as const;

export const selectClass = "h-9 rounded-md border border-input bg-background px-2 text-xs text-foreground";

export const formatDate = (value: string) =>
  new Date(value).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });

export const formatDateTime = (value: string) =>
  new Date(value).toLocaleString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export const errorMessage = (err: unknown) => (err instanceof Error ? err.message : "Terjadi kesalahan.");

export function Chip({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full border border-border px-2 py-0.5 text-[10px] font-semibold", className)}>
      {children}
    </span>
  );
}

export function TodoFlags({ todo }: { todo: Todo }) {
  return (
    <>
      <Chip className="text-muted-foreground">
        {todo.visibility === "public" ? <Globe className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
        {todo.visibility === "public" ? "Publik" : "Private"}
      </Chip>
      {todo.assignedByName && <Chip className="bg-blue-50 text-blue-700 border-blue-200">Ditugaskan oleh {todo.assignedByName}</Chip>}
      {todo.editedByOwnerAt && <Chip className="bg-amber-50 text-amber-700 border-amber-200">Diedit Owner</Chip>}
      {todo.deletedByOwnerAt && <Chip className="bg-rose-50 text-rose-700 border-rose-200">Dihapus oleh Owner</Chip>}
    </>
  );
}
