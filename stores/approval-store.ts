import { create } from "zustand";
import { approvalApi } from "@/lib/api/approval";

interface ApprovalStore {
  pendingCount: number;
  setPendingCount: (count: number) => void;
  refreshPendingCount: () => Promise<void>;
}

export const useApprovalStore = create<ApprovalStore>((set) => ({
  pendingCount: 0,
  setPendingCount: (count: number) =>
    set({ pendingCount: Math.max(0, count) }),
  refreshPendingCount: async () => {
    try {
      const res = await approvalApi.listMyPendingApprovals();
      set({ pendingCount: (res.data || []).length });
    } catch {
      // Silently ignore background poll failures so navigation never interrupts the user.
    }
  },
}));
