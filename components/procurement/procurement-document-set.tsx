"use client";

import * as React from "react";
import { Upload, FileText, Download, Trash2, Lock, CheckCircle2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  procurementApi,
  ProcurementDocEntityType,
  ProcurementDocType,
  ProcurementDocumentItem,
} from "@/lib/api/procurement";
import { compressImageFile, formatBytes } from "@/lib/utils/compress-image";

const DOC_TYPE_OPTIONS: { value: ProcurementDocType; label: string }[] = [
  { value: "invoice", label: "Invoice Supplier" },
  { value: "surat_jalan", label: "Surat Jalan" },
  { value: "faktur_pajak", label: "Faktur Pajak" },
  { value: "other", label: "Lainnya" },
];

const DOC_TYPE_LABEL: Record<string, string> = {
  invoice: "Invoice",
  surat_jalan: "Surat Jalan",
  faktur_pajak: "Faktur Pajak",
  other: "Lainnya",
};

interface Props {
  entityType: ProcurementDocEntityType;
  entityId: string;
  compact?: boolean;
}

export function ProcurementDocumentSet({ entityType, entityId, compact = false }: Props) {
  const [docs, setDocs] = React.useState<ProcurementDocumentItem[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [uploading, setUploading] = React.useState(false);
  const [selectedDocType, setSelectedDocType] = React.useState<ProcurementDocType>("invoice");
  const [message, setMessage] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const loadDocs = React.useCallback(async () => {
    if (!entityId) return;
    setLoading(true);
    try {
      const res = await procurementApi.listDocuments(entityType, entityId);
      setDocs(res.data || []);
    } catch {
      // ignore if user lacks access or storage empty
    } finally {
      setLoading(false);
    }
  }, [entityType, entityId]);

  React.useEffect(() => {
    void loadDocs();
  }, [loadDocs]);

  const handleFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = Array.from(e.target.files || []);
    e.target.value = "";
    if (fileList.length === 0) return;

    setUploading(true);
    setError(null);
    setMessage(null);
    try {
      let savedBytes = 0;
      const prepared: { file: File; docType: ProcurementDocType }[] = [];
      for (const f of fileList) {
        const res = await compressImageFile(f);
        if (res.compressed) {
          savedBytes += res.originalSize - res.compressedSize;
        }
        prepared.push({ file: res.file, docType: selectedDocType });
      }
      await procurementApi.uploadDocuments(entityType, entityId, prepared);
      setMessage(
        `${prepared.length} dokumen berhasil diunggah${savedBytes > 0 ? ` (hemat ${formatBytes(savedBytes)} lewat kompresi otomatis)` : ""}.`
      );
      await loadDocs();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengunggah dokumen");
    } finally {
      setUploading(false);
    }
  };

  const handleDownload = async (doc: ProcurementDocumentItem) => {
    try {
      const url = await procurementApi.downloadDocumentBlobUrl(doc.id);
      window.open(url, "_blank", "noopener,noreferrer");
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengunduh dokumen");
    }
  };

  const handleDelete = async (doc: ProcurementDocumentItem) => {
    if (!confirm(`Hapus dokumen ${doc.fileName}?`)) return;
    setError(null);
    try {
      await procurementApi.deleteDocument(doc.id);
      await loadDocs();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Dokumen terkunci retensi arsip 5 tahun");
    }
  };

  const hasSet = {
    invoice: docs.some((d) => d.docType === "invoice"),
    surat_jalan: docs.some((d) => d.docType === "surat_jalan"),
    faktur_pajak: docs.some((d) => d.docType === "faktur_pajak"),
  };

  return (
    <div className="space-y-3 rounded-lg border border-border bg-white p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-sm font-semibold text-foreground">Scan Dokumen 1 Set (Arsip 5 Tahun)</h4>
          <p className="text-[11px] text-muted-foreground">
            Unggah hasil scan Invoice, Surat Jalan & Faktur Pajak. Gambar otomatis dikompresi.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <Badge variant={hasSet.invoice ? "success" : "secondary"} className="gap-1">
            {hasSet.invoice && <CheckCircle2 className="h-3 w-3" />} Invoice
          </Badge>
          <Badge variant={hasSet.surat_jalan ? "success" : "secondary"} className="gap-1">
            {hasSet.surat_jalan && <CheckCircle2 className="h-3 w-3" />} Surat Jalan
          </Badge>
          <Badge variant={hasSet.faktur_pajak ? "success" : "secondary"} className="gap-1">
            {hasSet.faktur_pajak && <CheckCircle2 className="h-3 w-3" />} Faktur Pajak
          </Badge>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <select
          value={selectedDocType}
          onChange={(e) => setSelectedDocType(e.target.value as ProcurementDocType)}
          className="h-8 rounded-md border border-border bg-white px-2.5 text-xs"
        >
          {DOC_TYPE_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".pdf,.jpg,.jpeg,.png,.webp"
          className="hidden"
          onChange={handleFilesSelected}
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 gap-1.5 text-xs"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
        >
          {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
          {uploading ? "Mengompresi & Mengunggah..." : "Unggah Scan (Multi-file)"}
        </Button>
      </div>

      {message && <p className="text-[11px] text-emerald-700">{message}</p>}
      {error && <p className="text-[11px] text-rose-700">{error}</p>}

      {loading ? (
        <div className="py-3 text-xs text-muted-foreground">Memuat daftar dokumen...</div>
      ) : docs.length === 0 ? (
        <div className="rounded border border-dashed border-border py-4 text-center text-xs text-muted-foreground">
          Belum ada dokumen scan yang diunggah.
        </div>
      ) : (
        <ul className={`divide-y divide-border rounded-md border border-border ${compact ? "max-h-48 overflow-y-auto" : ""}`}>
          {docs.map((doc) => {
            const locked = doc.retainUntil && new Date(doc.retainUntil).getTime() > Date.now();
            return (
              <li key={doc.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs">
                <div className="flex min-w-0 items-center gap-2">
                  <FileText className="h-4 w-4 shrink-0 text-slate-400" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate font-medium text-foreground">{doc.fileName}</span>
                      <Badge variant="outline" className="text-[10px]">{DOC_TYPE_LABEL[doc.docType] || doc.docType}</Badge>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[10px] text-muted-foreground">
                      <span>
                        {formatBytes(doc.storedSize)}
                        {doc.compressed && doc.originalSize > doc.storedSize && (
                          <> (dari {formatBytes(doc.originalSize)})</>
                        )}
                      </span>
                      {doc.retainUntil && (
                        <span className="inline-flex items-center gap-0.5 text-amber-700">
                          <Lock className="h-2.5 w-2.5" /> Retensi s.d. {doc.retainUntil.slice(0, 10)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={() => handleDownload(doc)}>
                    <Download className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-xs text-rose-600 disabled:opacity-40"
                    disabled={!!locked}
                    title={locked ? "Terkunci kebijakan retensi 5 tahun" : "Hapus dokumen"}
                    onClick={() => handleDelete(doc)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
