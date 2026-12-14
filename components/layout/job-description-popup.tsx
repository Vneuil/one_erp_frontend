"use client";

import * as React from "react";
import { Briefcase, CheckCircle2 } from "lucide-react";
import { GlobalModal, GlobalModalDescription, GlobalModalFooter, GlobalModalHeader, GlobalModalTitle } from "@/components/shared/global-modal";
import { Button } from "@/components/ui/button";
import { useAppStore } from "@/stores/app-store";
import { useTranslation } from "@/lib/i18n/translations";

export function JobDescriptionPopup() {
  const { pendingJobDescription, clearPendingJobDescription, currentUser } = useAppStore();
  const { isIndonesian } = useTranslation();

  const open = Boolean(
    pendingJobDescription && pendingJobDescription.jobDescription?.trim()
  );

  if (!open || !pendingJobDescription) {
    return null;
  }

  return (
    <GlobalModal
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          clearPendingJobDescription();
        }
      }}
      size="lg"
      bodyClassName="space-y-4"
      header={<GlobalModalHeader className="space-y-2">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-lg bg-brand-tint flex items-center justify-center text-brand-primary shrink-0">
              <Briefcase className="h-5 w-5" />
            </div>
            <div>
              <GlobalModalTitle className="text-base font-bold">
                {isIndonesian ? "Job Description Role Anda" : "Your Role Job Description"}
              </GlobalModalTitle>
              <GlobalModalDescription className="text-xs pt-0.5">
                {isIndonesian
                  ? `Selamat datang, ${currentUser.name}. Berikut adalah ringkasan tugas dan tanggung jawab untuk role Anda:`
                  : `Welcome, ${currentUser.name}. Below are the responsibilities and duties for your assigned role:`}
              </GlobalModalDescription>
            </div>
          </div>
        </GlobalModalHeader>}
    >

        <div className="space-y-3 py-1">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              {isIndonesian ? "Role:" : "Role:"}
            </span>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-brand-tint text-brand-primary">
              {pendingJobDescription.roleName}
            </span>
          </div>

          <div className="rounded-xl border border-border bg-slate-50/80 p-4 max-h-[50vh] overflow-y-auto">
            <p className="text-sm text-foreground whitespace-pre-wrap leading-relaxed">
              {pendingJobDescription.jobDescription}
            </p>
          </div>
        </div>

        <GlobalModalFooter>
          <Button
            type="button"
            variant="gradient"
            size="sm"
            className="gap-1.5 font-semibold"
            onClick={clearPendingJobDescription}
          >
            <CheckCircle2 className="h-4 w-4" />
            {isIndonesian ? "Saya Mengerti & Lanjutkan" : "I Understand & Continue"}
          </Button>
        </GlobalModalFooter>
      </GlobalModal>
  );
}
