"use client";

import * as React from "react";
import { Paperclip, Pencil, Send, Trash2, X } from "lucide-react";
import { GlobalModal, useConfirm } from "@/components/shared/global-modal";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { todoApi, type Todo, type TodoComment, type TodoRevision, type TodoStatus } from "@/lib/api/todos";
import { UPLOAD_ACCEPT } from "@/lib/utils/download";
import { errorMessage, formatDate, formatDateTime, PRIORITY_LABEL, selectClass, STATUS_LABEL, TodoFlags } from "./shared";

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const MAX_FILES = 5;

const FIELD_LABEL: Record<string, string> = {
  title: "judul", description: "deskripsi", status: "status", priority: "prioritas",
  dueDate: "deadline", visibility: "visibilitas", comment: "komentar",
};

function valueLabel(field: string, value: string) {
  if (!value) return "(kosong)";
  if (field === "status") return STATUS_LABEL[value as TodoStatus] ?? value;
  if (field === "priority") return PRIORITY_LABEL[value as keyof typeof PRIORITY_LABEL] ?? value;
  if (field === "visibility") return value === "public" ? "Publik" : "Private";
  return value;
}

function fileProblem(files: File[]) {
  if (files.length > MAX_FILES) return `Maksimal ${MAX_FILES} file per komentar.`;
  for (const f of files) {
    if (/\.(png|jpe?g)$/i.test(f.name) && f.size > MAX_IMAGE_BYTES) return `Gambar ${f.name} lebih dari 2 MB.`;
    if (f.size > MAX_FILE_BYTES) return `File ${f.name} lebih dari 10 MB.`;
  }
  return "";
}

function History({ revisions }: { revisions: TodoRevision[] }) {
  return (
    <ul className="space-y-2">
      {revisions.map((r) => (
        <li key={r.id} className="rounded-md border border-amber-200 bg-amber-50/50 p-2 text-xs">
          <p className="font-semibold text-foreground">
            {r.actorName} {r.action === "delete" ? "menghapus" : "mengubah"} {r.field ? FIELD_LABEL[r.field] ?? r.field : "todo"} · {formatDateTime(r.createdAt)}
          </p>
          {r.oldValue && <p className="whitespace-pre-wrap break-words text-muted-foreground">Sebelumnya: {valueLabel(r.field, r.oldValue)}</p>}
          {r.action === "edit" && <p className="whitespace-pre-wrap break-words text-foreground">Menjadi: {valueLabel(r.field, r.newValue)}</p>}
        </li>
      ))}
    </ul>
  );
}

interface Props {
  todo: Todo;
  onClose: () => void;
  onEdit: () => void;
  onChanged: (todo: Todo) => void;
  onRemoved: () => void;
}

export function TodoDetail({ todo, onClose, onEdit, onChanged, onRemoved }: Props) {
  const confirm = useConfirm();
  const [comments, setComments] = React.useState<TodoComment[]>([]);
  const [revisions, setRevisions] = React.useState<TodoRevision[]>([]);
  const [showHistory, setShowHistory] = React.useState(false);
  const [body, setBody] = React.useState("");
  const [files, setFiles] = React.useState<File[]>([]);
  const [editing, setEditing] = React.useState<{ id: string; body: string } | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");
  const fileInput = React.useRef<HTMLInputElement>(null);

  const fail = (err: unknown) => setError(errorMessage(err));

  const reload = React.useCallback(() => {
    Promise.all([todoApi.comments(todo.id), todoApi.revisions(todo.id)])
      .then(([c, r]) => {
        setComments(c.data ?? []);
        setRevisions(r.data ?? []);
      })
      .catch((err) => setError(errorMessage(err)));
  }, [todo.id]);

  // Re-read history whenever the todo itself was changed.
  React.useEffect(reload, [reload, todo]);

  const refreshTodo = () => todoApi.get(todo.id).then((res) => onChanged(res.data as Todo));

  const run = (work: Promise<unknown>) => {
    setBusy(true);
    setError("");
    return work.catch(fail).finally(() => setBusy(false));
  };

  const addComment = (e: React.FormEvent) => {
    e.preventDefault();
    const problem = fileProblem(files);
    if (problem) return setError(problem);
    run(
      todoApi.addComment(todo.id, body, files).then(() => {
        setBody("");
        setFiles([]);
        if (fileInput.current) fileInput.current.value = "";
        return refreshTodo();
      }),
    );
  };

  const saveComment = () => {
    if (!editing) return;
    run(todoApi.updateComment(todo.id, editing.id, editing.body).then(() => {
      setEditing(null);
      reload();
    }));
  };

  const removeComment = async (id: string) => {
    if (await confirm({ title: "Hapus komentar?", variant: "destructive" })) {
      run(todoApi.removeComment(todo.id, id).then(refreshTodo));
    }
  };

  const removeTodo = async () => {
    if (await confirm({ title: "Hapus todo?", message: todo.title, variant: "destructive" })) {
      run(todoApi.remove(todo.id).then(onRemoved));
    }
  };

  const todoHistory = revisions.filter((r) => !r.commentId);

  return (
    <GlobalModal open onOpenChange={(open) => !open && onClose()} title={todo.title} size="2xl">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-1.5"><TodoFlags todo={todo} /></div>
        <p className="text-xs text-muted-foreground">
          {todo.userName} · Prioritas {PRIORITY_LABEL[todo.priority]} ·{" "}
          <span className={todo.overdue ? "font-bold text-rose-600" : ""}>
            {todo.dueDate ? `Deadline ${formatDate(todo.dueDate)}${todo.overdue ? " (lewat)" : ""}` : "Tanpa deadline"}
          </span>
        </p>
        {todo.description && <p className="whitespace-pre-wrap break-words text-sm text-foreground">{todo.description}</p>}

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Status"
            className={selectClass}
            value={todo.status}
            disabled={!todo.canChangeStatus || busy}
            onChange={(e) => run(todoApi.update(todo.id, { status: e.target.value as TodoStatus }).then((res) => onChanged(res.data as Todo)))}
          >
            {Object.entries(STATUS_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
          {todo.canEdit && (
            <>
              <Button size="sm" variant="outline" onClick={onEdit}><Pencil className="h-3.5 w-3.5" /> Ubah</Button>
              <Button size="sm" variant="outline" onClick={removeTodo} disabled={busy}><Trash2 className="h-3.5 w-3.5" /> Hapus</Button>
            </>
          )}
          {todo.canViewHistory && todoHistory.length > 0 && (
            <Button size="sm" variant="ghost" onClick={() => setShowHistory((v) => !v)}>
              {showHistory ? "Sembunyikan riwayat" : "Lihat teks sebelumnya"}
            </Button>
          )}
        </div>
        {showHistory && <History revisions={todoHistory} />}

        <div className="space-y-3 border-t border-border pt-3">
          <h3 className="text-xs font-bold text-foreground">Komentar</h3>
          {comments.length === 0 && <p className="text-xs text-muted-foreground">Belum ada komentar.</p>}
          {comments.map((c) => {
            const history = revisions.filter((r) => r.commentId === c.id);
            return (
              <div key={c.id} className="space-y-1.5 rounded-lg border border-border p-2.5">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-[11px] text-muted-foreground">
                    <span className="font-bold text-foreground">{c.userName}</span> · {formatDateTime(c.createdAt)}
                    {c.editedByOwnerAt ? " · Diedit Owner" : c.editedAt ? " · diedit" : ""}
                    {c.deletedByOwnerAt ? " · Dihapus oleh Owner" : ""}
                  </p>
                  {c.canEdit && (
                    <div className="flex gap-1">
                      <button type="button" aria-label="Ubah komentar" className="text-muted-foreground hover:text-foreground" onClick={() => setEditing({ id: c.id, body: c.body })}>
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button type="button" aria-label="Hapus komentar" className="text-muted-foreground hover:text-rose-600" onClick={() => removeComment(c.id)}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
                {c.hidden ? (
                  <p className="text-xs italic text-muted-foreground">Komentar dihapus oleh Owner.</p>
                ) : editing?.id === c.id ? (
                  <div className="space-y-2">
                    <Textarea value={editing.body} onChange={(e) => setEditing({ id: c.id, body: e.target.value })} rows={2} />
                    <div className="flex gap-2">
                      <Button size="sm" onClick={saveComment} disabled={busy}>Simpan</Button>
                      <Button size="sm" variant="outline" onClick={() => setEditing(null)}>Batal</Button>
                    </div>
                  </div>
                ) : (
                  <p className={`whitespace-pre-wrap break-words text-xs text-foreground ${c.deletedByOwnerAt ? "line-through opacity-60" : ""}`}>{c.body}</p>
                )}
                {c.attachments.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    className="mr-2 inline-flex items-center gap-1 text-xs text-brand-primary underline"
                    onClick={() => todoApi.download(a.id, a.fileName).catch(fail)}
                  >
                    <Paperclip className="h-3 w-3" /> {a.fileName}
                  </button>
                ))}
                {history.length > 0 && (
                  <details className="text-xs">
                    <summary className="cursor-pointer text-muted-foreground">Lihat teks sebelumnya</summary>
                    <History revisions={history} />
                  </details>
                )}
              </div>
            );
          })}

          {todo.canComment && (
            <form onSubmit={addComment} className="space-y-2">
              <Textarea value={body} onChange={(e) => setBody(e.target.value)} placeholder="Tulis komentar..." rows={2} />
              <input
                ref={fileInput}
                type="file"
                multiple
                accept={UPLOAD_ACCEPT}
                className="block w-full text-xs text-muted-foreground"
                onChange={(e) => {
                  const picked = Array.from(e.target.files ?? []);
                  setFiles(picked);
                  setError(fileProblem(picked));
                }}
              />
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] text-muted-foreground">Gambar maks 2 MB, file lain maks 10 MB, sampai {MAX_FILES} file.</p>
                <Button size="sm" type="submit" disabled={busy || (!body.trim() && files.length === 0)}>
                  <Send className="h-3.5 w-3.5" /> Kirim
                </Button>
              </div>
            </form>
          )}
        </div>
        {error && (
          <p className="flex items-center gap-1 text-xs text-rose-600">
            <X className="h-3.5 w-3.5" /> {error}
          </p>
        )}
      </div>
    </GlobalModal>
  );
}
