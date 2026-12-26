import { apiClient, type AuditableFields } from "./client";

export type RequestStatus = "submitted" | "accepted" | "repaired" | "verified";

export interface Verification {
  toolsAccounted: boolean;
  damageFixed: boolean;
  areaClean: boolean;
  machineClean: boolean;
  noOilSpill: boolean;
}

export interface MaintenanceRequestInput {
  requestDate: string;
  requestTime: string;
  machineName: string;
  location: string;
  machineNo: string;
  department: string;
  repairType: "preventive" | "breakdown";
  problem: string;
  requester: string;
}

export interface AcceptInput {
  serviceType: "internal" | "external";
  target: string;
  receiver: string;
  receivedDate: string;
  receivedTime: string;
}

export interface CompleteInput {
  repairDetail: string;
  repairDate: string;
  repairTime: string;
  repairPlace: string;
  engineer: string;
}

export interface VerifyInput {
  verification: Verification;
  verificationNote: string;
  verifiedDate: string;
}

export type MaintenanceRequest = AuditableFields &
  MaintenanceRequestInput &
  Omit<AcceptInput, "serviceType"> &
  CompleteInput &
  VerifyInput & {
    id: string;
    documentNo: string;
    status: RequestStatus;
    serviceType: "" | "internal" | "external";
    verifier: string;
  };

export interface ChecklistPoint {
  key: string;
  group: string;
  name: string;
  condition: string;
}

export interface ChecklistTemplate {
  code: string;
  room: string;
  revision: string;
  points: ChecklistPoint[];
}

export interface ChecklistCell {
  ok: boolean;
  note?: string;
}

export interface ChecklistWeek {
  date: string;
  performer: string;
  cells: Record<string, ChecklistCell>;
}

export interface ChecklistInput {
  templateCode: string;
  period: string;
  pic: string;
  weeks: ChecklistWeek[];
  notes: string;
}

export type MaintenanceChecklist = AuditableFields &
  ChecklistInput & {
    id: string;
    documentNo: string;
    room: string;
    revision: string;
    points: ChecklistPoint[];
    status: "open" | "checked";
    supervisor: string;
    checkedDate: string;
  };

const send = <T,>(path: string, method: "POST" | "PUT" | "DELETE", body?: unknown) =>
  apiClient<T>(`/maintenance${path}`, { method, body: body ? JSON.stringify(body) : undefined });

export const maintenanceApi = {
  listRequests: (params: { month?: string; status?: string }) =>
    apiClient<MaintenanceRequest[]>("/maintenance/requests", { params }),
  createRequest: (input: MaintenanceRequestInput) => send<MaintenanceRequest>("/requests", "POST", input),
  updateRequest: (id: string, input: MaintenanceRequestInput) => send<MaintenanceRequest>(`/requests/${id}`, "PUT", input),
  deleteRequest: (id: string) => send(`/requests/${id}`, "DELETE"),
  acceptRequest: (id: string, input: AcceptInput) => send<MaintenanceRequest>(`/requests/${id}/accept`, "POST", input),
  completeRequest: (id: string, input: CompleteInput) => send<MaintenanceRequest>(`/requests/${id}/complete`, "POST", input),
  verifyRequest: (id: string, input: VerifyInput) => send<MaintenanceRequest>(`/requests/${id}/verify`, "POST", input),

  listTemplates: () => apiClient<ChecklistTemplate[]>("/maintenance/templates"),
  listChecklists: (params: { period?: string; templateCode?: string }) =>
    apiClient<MaintenanceChecklist[]>("/maintenance/checklists", { params }),
  createChecklist: (input: ChecklistInput) => send<MaintenanceChecklist>("/checklists", "POST", input),
  updateChecklist: (id: string, input: ChecklistInput) => send<MaintenanceChecklist>(`/checklists/${id}`, "PUT", input),
  deleteChecklist: (id: string) => send(`/checklists/${id}`, "DELETE"),
  checkChecklist: (id: string, checkedDate: string) =>
    send<MaintenanceChecklist>(`/checklists/${id}/check`, "POST", { checkedDate }),
};

/** Today and now in the user's own time zone, as the form inputs expect them. */
export const today = () => new Date().toLocaleDateString("en-CA");
export const nowTime = () => new Date().toTimeString().slice(0, 5);
