"use client";

import { SearchSelect } from "@/components/ui/search-select";
import * as React from "react";
import { GlobalModal, GlobalModalFooter } from "@/components/shared/global-modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { todoApi, type Todo, type TodoInput, type TodoPerson } from "@/lib/api/todos";
import { errorMessage, PRIORITY_LABEL, selectClass, STATUS_LABEL } from "./shared";

const empty: TodoInput = { title: "", description: "", status: "todo", priority: "medium", dueDate: "", visibility: "private", assigneeId: "" };

interface Props {
  todo: Todo | null; // null = new
  assignees: TodoPerson[];
  onClose: () => void;
  onSaved: (todo: Todo) => void;
}

/** Mounted only while open, so its state starts fresh every time. */
export function TodoForm({ todo, assignees, onClose, onSaved }: Props) {
  const [form, setForm] = React.useState<TodoInput>(() =>
    todo
      ? { title: todo.title, description: todo.description, status: todo.status, priority: todo.priority, dueDate: todo.dueDate, visibility: todo.visibility }
      : empty,
  );
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState("");

  const set = <K extends keyof TodoInput>(key: K, value: TodoInput[K]) => setForm((f) => ({ ...f, [key]: value }));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    const request = todo
      ? todoApi.update(todo.id, form)
      : todoApi.create({ ...form, assigneeId: form.assigneeId || undefined });
    request
      .then((res) => onSaved(res.data as Todo))
      .catch((err) => setError(errorMessage(err)))
      .finally(() => setSaving(false));
  };

  const label = "block space-y-1 text-xs font-semibold text-foreground";

  return (
    <GlobalModal open onOpenChange={(open) => !open && onClose()} title={todo ? "Ubah Todo" : "Todo Baru"} size="lg">
      <form onSubmit={submit} className="space-y-3">
        {!todo && assignees.length > 0 && (
          <label className={label}>
            Untuk
            <SearchSelect className={`${selectClass} w-full`} value={form.assigneeId} onChange={(e) => set("assigneeId", e.target.value)}>
              <option value="">Diri sendiri</option>
              {assignees.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </SearchSelect>
          </label>
        )}
        <label className={label}>
          Judul
          <Input value={form.title} onChange={(e) => set("title", e.target.value)} maxLength={255} required autoFocus />
        </label>
        <label className={label}>
          Deskripsi
          <Textarea value={form.description} onChange={(e) => set("description", e.target.value)} rows={4} />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className={label}>
            Status
            <select className={`${selectClass} w-full`} value={form.status} onChange={(e) => set("status", e.target.value as TodoInput["status"])}>
              {Object.entries(STATUS_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </label>
          <label className={label}>
            Prioritas
            <select className={`${selectClass} w-full`} value={form.priority} onChange={(e) => set("priority", e.target.value as TodoInput["priority"])}>
              {Object.entries(PRIORITY_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </label>
          <label className={label}>
            Deadline
            <Input type="date" value={form.dueDate} onChange={(e) => set("dueDate", e.target.value)} />
          </label>
          <label className={label}>
            Siapa yang bisa melihat
            <select className={`${selectClass} w-full`} value={form.visibility} onChange={(e) => set("visibility", e.target.value as TodoInput["visibility"])}>
              <option value="private">Private (yang terlibat & Owner)</option>
              <option value="public">Publik (semua rekan kerja)</option>
            </select>
          </label>
        </div>
        {error && <p className="text-xs text-rose-600">{error}</p>}
        <GlobalModalFooter>
          <Button type="button" variant="outline" onClick={onClose}>Batal</Button>
          <Button type="submit" disabled={saving}>{saving ? "Menyimpan..." : "Simpan"}</Button>
        </GlobalModalFooter>
      </form>
    </GlobalModal>
  );
}
