"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, Circle, MessageSquare, Plus } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { todoApi, type Todo, type TodoContext, type TodoScope, type TodoSummary } from "@/lib/api/todos";
import { cn } from "@/lib/utils";
import { TodoDetail } from "./_components/todo-detail";
import { TodoForm } from "./_components/todo-form";
import { Chip, errorMessage, formatDate, PRIORITY_LABEL, selectClass, STATUS_LABEL, TodoFlags } from "./_components/shared";

type Tab = TodoScope | "monitoring";
const PER_PAGE = 20;

export default function TodosPage() {
  // useSearchParams needs a Suspense boundary.
  return (
    <React.Suspense fallback={null}>
      <Todos />
    </React.Suspense>
  );
}

function Todos() {
  const router = useRouter();
  const linkedId = useSearchParams().get("id"); // set by notification links

  const [context, setContext] = React.useState<TodoContext | null>(null);
  const [tab, setTab] = React.useState<Tab>("mine");
  const [person, setPerson] = React.useState<{ id: string; name: string } | null>(null);
  const [status, setStatus] = React.useState("");
  const [search, setSearch] = React.useState("");
  const [page, setPage] = React.useState(1);
  const [items, setItems] = React.useState<Todo[]>([]);
  const [totalPages, setTotalPages] = React.useState(1);
  const [summaries, setSummaries] = React.useState<TodoSummary[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [selected, setSelected] = React.useState<Todo | null>(null);
  const [form, setForm] = React.useState<{ todo: Todo | null } | null>(null);
  const latest = React.useRef(0);

  React.useEffect(() => {
    todoApi.context().then((res) => setContext(res.data ?? null)).catch((err) => setError(errorMessage(err)));
  }, []);

  const load = React.useCallback(() => {
    const request = ++latest.current; // ignore answers that arrive out of order
    const work =
      tab === "monitoring"
        ? todoApi.monitoring().then((res) => {
            if (request === latest.current) setSummaries(res.data ?? []);
          })
        : todoApi
            .list({ scope: tab, userId: person?.id, status: status || undefined, search: search || undefined, page, perPage: PER_PAGE })
            .then((res) => {
              if (request !== latest.current) return;
              setItems(res.data?.items ?? []);
              setTotalPages(res.data?.meta.totalPages || 1);
            });
    work
      .then(() => request === latest.current && setError(""))
      .catch((err) => request === latest.current && setError(errorMessage(err)))
      .finally(() => request === latest.current && setLoading(false));
  }, [tab, person, status, search, page]);

  React.useEffect(load, [load]);

  React.useEffect(() => {
    if (!linkedId) return;
    todoApi.get(linkedId).then((res) => setSelected(res.data ?? null)).catch((err) => setError(errorMessage(err)));
  }, [linkedId]);

  // Clears the old list so one tab's items never show under another.
  const switchTab = (next: Tab, only: { id: string; name: string } | null = null) => {
    if (next !== tab || only) {
      setItems([]);
      setLoading(true);
    }
    setTab(next);
    setPerson(only);
    setPage(1);
  };

  const [toggling, setToggling] = React.useState<string | null>(null);

  const toggleDone = (todo: Todo) => {
    setToggling(todo.id);
    todoApi
      .update(todo.id, { status: todo.status === "done" ? "todo" : "done" })
      .then(() => load())
      .catch((err) => setError(errorMessage(err)))
      .finally(() => setToggling(null));
  };

  const closeDetail = () => {
    setSelected(null);
    if (linkedId) router.replace("/todos");
  };

  const tabs: { id: Tab; label: string }[] = [
    { id: "mine", label: "Todo Saya" },
    ...(context && (context.isOwner || context.assignees.length > 0) ? [{ id: "assigned" as const, label: "Ditugaskan" }] : []),
    { id: "team", label: "Tim" },
    ...(context?.isOwner ? [{ id: "monitoring" as const, label: "Pantau Tim" }] : []),
  ];

  return (
    <div>
      <PageHeader title="Todo List" description="Daftar pekerjaan Anda dan tim.">
        <Button onClick={() => setForm({ todo: null })}><Plus className="h-4 w-4" /> Todo Baru</Button>
      </PageHeader>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div role="tablist" className="flex gap-1 rounded-lg bg-muted p-1">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => switchTab(t.id)}
              className={cn("rounded-md px-3 py-1 text-xs font-semibold", tab === t.id ? "bg-background text-foreground shadow-sm" : "text-muted-foreground")}
            >
              {t.label}
            </button>
          ))}
        </div>
        {tab !== "monitoring" && (
          <>
            <Input className="h-9 w-48 text-xs" placeholder="Cari todo..." value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
            <select aria-label="Filter status" className={selectClass} value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
              <option value="">Semua status</option>
              {Object.entries(STATUS_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </>
        )}
        {person && (
          <Button size="sm" variant="outline" onClick={() => { setPerson(null); setPage(1); }}>
            {person.name} ✕
          </Button>
        )}
      </div>

      {error && <p className="mb-3 text-xs text-rose-600">{error}</p>}

      {tab === "monitoring" ? (
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-xs">
            <thead className="bg-muted/50 text-left text-muted-foreground">
              <tr>{["Karyawan", "Belum", "Dikerjakan", "Selesai", "Lewat deadline"].map((h) => <th key={h} className="px-3 py-2 font-semibold">{h}</th>)}</tr>
            </thead>
            <tbody>
              {summaries.map((s) => (
                <tr key={s.userId} className="border-t border-border">
                  <td className="px-3 py-2">
                    <button
                      type="button"
                      className="font-semibold text-brand-primary underline"
                      onClick={() => { setStatus(""); setSearch(""); switchTab("team", { id: s.userId, name: s.userName }); }}
                    >
                      {s.userName}
                    </button>
                  </td>
                  <td className="px-3 py-2">{s.todo}</td>
                  <td className="px-3 py-2">{s.inProgress}</td>
                  <td className="px-3 py-2">{s.done}</td>
                  <td className={cn("px-3 py-2", s.overdue > 0 && "font-bold text-rose-600")}>{s.overdue}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="space-y-2">
          {!loading && items.length === 0 && (
            <p className="rounded-xl border border-dashed border-border p-8 text-center text-xs text-muted-foreground">Belum ada todo.</p>
          )}
          {items.map((todo) => (
            <div key={todo.id} className="flex items-start rounded-xl border border-border bg-card hover:border-brand-primary">
              <button
                type="button"
                role="checkbox"
                aria-checked={todo.status === "done"}
                aria-label={`Tandai selesai: ${todo.title}`}
                title={todo.status === "done" ? "Batalkan selesai" : "Tandai selesai"}
                disabled={!todo.canChangeStatus || toggling === todo.id}
                onClick={() => toggleDone(todo)}
                className="shrink-0 py-3 pl-3 pr-1 text-muted-foreground enabled:hover:text-emerald-600 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {todo.status === "done" ? <CheckCircle2 className="h-5 w-5 text-emerald-600" /> : <Circle className="h-5 w-5" />}
              </button>
              <button type="button" onClick={() => setSelected(todo)} className="block min-w-0 flex-1 p-3 pl-2 text-left">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className={cn("text-sm font-semibold text-foreground", (todo.status === "done" || todo.deletedByOwnerAt) && "line-through opacity-60")}>
                    {todo.title}
                  </span>
                  <Chip className={todo.status === "done" ? "bg-emerald-50 text-emerald-700 border-emerald-200" : todo.status === "in_progress" ? "bg-amber-50 text-amber-700 border-amber-200" : "text-muted-foreground"}>
                    {STATUS_LABEL[todo.status]}
                  </Chip>
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                  {tab !== "mine" && <span className="font-semibold text-foreground">{todo.userName}</span>}
                  <TodoFlags todo={todo} />
                  <span>Prioritas {PRIORITY_LABEL[todo.priority]}</span>
                  {todo.dueDate && <span className={todo.overdue ? "font-bold text-rose-600" : ""}>Deadline {formatDate(todo.dueDate)}</span>}
                  {todo.commentCount > 0 && <span className="inline-flex items-center gap-1"><MessageSquare className="h-3 w-3" /> {todo.commentCount}</span>}
                </div>
              </button>
            </div>
          ))}
          {totalPages > 1 && (
            <div className="flex items-center justify-end gap-2 text-xs text-muted-foreground">
              <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Sebelumnya</Button>
              Halaman {page} dari {totalPages}
              <Button size="sm" variant="outline" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>Berikutnya</Button>
            </div>
          )}
        </div>
      )}

      {selected && !form && (
        <TodoDetail
          key={selected.id}
          todo={selected}
          onClose={closeDetail}
          onEdit={() => setForm({ todo: selected })}
          onChanged={(todo) => { setSelected(todo); load(); }}
          onRemoved={() => { closeDetail(); load(); }}
        />
      )}
      {form && (
        <TodoForm
          todo={form.todo}
          assignees={context?.assignees ?? []}
          onClose={() => setForm(null)}
          onSaved={(todo) => {
            if (form.todo) setSelected(todo);
            setForm(null);
            load();
          }}
        />
      )}
    </div>
  );
}
