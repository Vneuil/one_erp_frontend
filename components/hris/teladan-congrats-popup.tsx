"use client";

import * as React from "react";
import { Trophy, Sparkles, CheckCircle2 } from "lucide-react";
import {
  GlobalModal,
  GlobalModalHeader,
  GlobalModalTitle,
  GlobalModalDescription,
  GlobalModalFooter,
} from "@/components/shared/global-modal";
import { Button } from "@/components/ui/button";
import { hrisApi, type TeladanBanner } from "@/lib/api/hris";
import { MoneyDisplay } from "@/components/shared/money-display";

export function TeladanCongratsPopup() {
  const [banner, setBanner] = React.useState<TeladanBanner | null>(null);
  const [open, setOpen] = React.useState(false);

  React.useEffect(() => {
    let active = true;
    hrisApi
      .getMyTeladanBanner()
      .then((res) => {
        if (active && res.success && res.data) {
          setBanner(res.data);
          setOpen(true);
        }
      })
      .catch(() => {
        // Silent if blocked by jobdesc gate or no banner
      });
    return () => {
      active = false;
    };
  }, []);

  if (!banner) return null;

  const handleDismiss = async () => {
    setOpen(false);
    try {
      await hrisApi.dismissMyTeladanBanner(banner.id);
    } catch {
      // ignore
    }
  };

  return (
    <GlobalModal
      open={open}
      onOpenChange={(next) => !next && handleDismiss()}
      size="md"
      contentClassName="border-amber-200"
      header={
        <GlobalModalHeader className="items-center text-center space-y-3">
          <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white flex items-center justify-center shadow-lg">
            <Trophy className="h-7 w-7" />
          </div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-bold">
            <Sparkles className="h-3.5 w-3.5" />
            Penghargaan Karyawan Teladan
          </div>
          <GlobalModalTitle className="text-xl font-bold text-foreground">
            Selamat! Anda Karyawan Teladan
          </GlobalModalTitle>
          <GlobalModalDescription className="text-sm text-muted-foreground leading-relaxed">
            {banner.message}
          </GlobalModalDescription>
        </GlobalModalHeader>
      }
      footer={
        <GlobalModalFooter className="sm:justify-center w-full">
          <Button variant="gradient" className="gap-1.5 font-semibold" onClick={handleDismiss}>
            <CheckCircle2 className="h-4 w-4" />
            Terima Kasih & Tutup
          </Button>
        </GlobalModalFooter>
      }
    >
      <div className="grid grid-cols-3 gap-2 rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-center">
        <div>
          <div className="text-[11px] text-muted-foreground">Rekor Tepat Waktu</div>
          <div className="text-sm font-bold text-amber-900">{banner.streakMonths} Bulan</div>
        </div>
        <div>
          <div className="text-[11px] text-muted-foreground">Hadir On-Time</div>
          <div className="text-sm font-bold text-amber-900">{banner.onTimeDays} Hari</div>
        </div>
        <div>
          <div className="text-[11px] text-muted-foreground">Bonus Reward</div>
          <div className="text-sm font-bold text-emerald-700">
            <MoneyDisplay amount={banner.bonusAmount} />
          </div>
        </div>
      </div>
    </GlobalModal>
  );
}
