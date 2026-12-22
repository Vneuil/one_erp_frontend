import { apiClient, ApiResponse } from "./client";

export type ParameterType = "numeric" | "boolean" | "text";
export type InspectionStatus = "pending" | "passed" | "failed" | "hold" | "voided";
export type TargetType = "goods_receipt" | "production_order" | "production_step";

export interface QCParameterItem {
  /** Lini produk pemilik parameter (mis. Gula Semut); kosong = umum. */
  productLine?: string;
  id: string;
  productId?: string;
  processCode: string;
  name: string;
  paramType: ParameterType;
  unitOfMeasure?: string;
  minValue?: number;
  maxValue?: number;
  targetValue?: number;
  tolerance?: number;
  isGate: boolean;
  isMandatory: boolean;
  description?: string;
  createdAt: string;
  createdBy?: string;
  updatedAt: string;
  updatedBy?: string;
}

export interface CreateQCParameterInput {
  /** Lini produk pemilik parameter (mis. Gula Semut); kosong = umum. */
  productLine?: string;
  productId?: string;
  processCode: string;
  name: string;
  paramType: ParameterType;
  unitOfMeasure?: string;
  minValue?: number;
  maxValue?: number;
  targetValue?: number;
  tolerance?: number;
  isGate?: boolean;
  isMandatory?: boolean;
  description?: string;
}

export interface UpdateQCParameterInput {
  /** Lini produk pemilik parameter (mis. Gula Semut); kosong = umum. */
  productLine?: string;
  processCode?: string;
  name?: string;
  paramType?: ParameterType;
  unitOfMeasure?: string;
  minValue?: number;
  maxValue?: number;
  targetValue?: number;
  tolerance?: number;
  isGate?: boolean;
  isMandatory?: boolean;
  description?: string;
}

export interface QCInspectionItemResult {
  id: string;
  parameterId: string;
  parameterName: string;
  paramType: ParameterType;
  numericValue?: number;
  booleanValue?: boolean;
  isPassed: boolean;
  notes?: string;
}

export interface QCInspectionItem {
  id: string;
  inspectionNo: string;
  targetType: TargetType;
  targetId: string;
  productionOrderId?: string;
  productionStepId?: string;
  batchNo: string;
  productId: string;
  inspectorId: string;
  inspectorName: string;
  inspectedAt: string;
  testingTool?: string;
  iteration: number;
  overallStatus: InspectionStatus;
  notes?: string;
  sugarCondition?: string;
  packageCondition?: string;
  isVoided: boolean;
  voidReason?: string;
  voidedBy?: string;
  voidedAt?: string;
  items: QCInspectionItemResult[];
  createdAt: string;
  createdBy?: string;
  updatedAt: string;
  updatedBy?: string;
}

export interface CreateQCInspectionItemInput {
  parameterId: string;
  numericValue?: number;
  booleanValue?: boolean;
  notes?: string;
}

export interface CreateQCInspectionInput {
  targetType: TargetType;
  targetId: string;
  productionOrderId?: string;
  productionStepId?: string;
  batchNo: string;
  productId: string;
  testingTool?: string;
  notes?: string;
  sugarCondition?: string;
  packageCondition?: string;
  items: CreateQCInspectionItemInput[];
}

export interface VoidQCInspectionInput {
  reason: string;
}

export interface QCStats {
  totalInspections: number;
  passedInspections: number;
  failedInspections: number;
  voidedInspections: number;
  passRate: number;
}

export interface PersonalHygieneCheckItem {
  id: string;
  documentNo?: string;
  documentCode?: string;
  revisionCode?: string;
  checkDate: string;
  shift: string;
  line: string;
  employeeName: string;
  workWearClean: boolean;
  hairNet: boolean;
  maskClean?: boolean;
  glovesClean?: boolean;
  nailsClean: boolean;
  noJewelry: boolean;
  workShoesClean: boolean;
  handWashing: boolean;
  healthFit: boolean;
  isPassed: boolean;
  actionTaken?: string;
  inspectorName: string;
  picResponsible?: string;
  monitorName?: string;
  qaVerifiedBy?: string;
  qaVerifiedDate?: string;
  notes?: string;
  createdAt: string;
  createdBy?: string;
  updatedAt?: string;
  updatedBy?: string;
  documentStatus?: "draft" | "posted" | string;
  postedAt?: string;
  postedBy?: string;
}

export interface CreateHygieneCheckInput {
  documentCode?: string;
  revisionCode?: string;
  checkDate: string;
  shift: string;
  line: string;
  employeeName: string;
  workWearClean: boolean;
  hairNet: boolean;
  maskClean?: boolean;
  glovesClean?: boolean;
  nailsClean: boolean;
  noJewelry: boolean;
  workShoesClean: boolean;
  handWashing: boolean;
  healthFit: boolean;
  isPassed?: boolean;
  actionTaken?: string;
  inspectorName?: string;
  picResponsible?: string;
  monitorName?: string;
  qaVerifiedBy?: string;
  qaVerifiedDate?: string;
  notes?: string;
}

export interface UpdateHygieneCheckInput extends Partial<CreateHygieneCheckInput> {}

export interface PreOpSanitationCheckItem {
  id: string;
  documentNo?: string;
  documentCode?: string;
  revisionCode?: string;
  fairtradeStatus?: string;
  checkDate: string;
  checkTime: string;
  shift: string;
  room: string;
  floorClean: boolean;
  wallCeilingClean: boolean;
  equipmentSanitized: boolean;
  trashBinClosed: boolean;
  lightingProtected: boolean;
  pestControlIntact: boolean;
  checklistItems?: string;
  gaussReading?: number;
  metalTrapClean?: boolean;
  status: "approved" | "hold" | "action_required";
  notes?: string;
  inspectorName: string;
  supervisorName?: string;
  qaVerifiedBy?: string;
  qaVerifiedDate?: string;
  createdAt: string;
  createdBy?: string;
  updatedAt?: string;
  updatedBy?: string;
  documentStatus?: "draft" | "posted" | string;
  postedAt?: string;
  postedBy?: string;
}

export interface CreatePreOpCheckInput {
  documentCode?: string;
  revisionCode?: string;
  fairtradeStatus?: string;
  checkDate: string;
  checkTime: string;
  shift: string;
  room: string;
  floorClean: boolean;
  wallCeilingClean: boolean;
  equipmentSanitized: boolean;
  trashBinClosed: boolean;
  lightingProtected: boolean;
  pestControlIntact: boolean;
  checklistItems?: string;
  gaussReading?: number;
  metalTrapClean?: boolean;
  status?: string;
  notes?: string;
  inspectorName?: string;
  supervisorName?: string;
  qaVerifiedBy?: string;
  qaVerifiedDate?: string;
}

export interface UpdatePreOpCheckInput extends Partial<CreatePreOpCheckInput> {}

export const qcApi = {
  // Parameters
  listParameters: async (params?: { productId?: string; processCode?: string }): Promise<ApiResponse<QCParameterItem[]>> => {
    return apiClient<QCParameterItem[]>("/qc/parameters", { params });
  },

  getParameter: async (id: string): Promise<ApiResponse<QCParameterItem>> => {
    return apiClient<QCParameterItem>(`/qc/parameters/${id}`);
  },

  createParameter: async (input: CreateQCParameterInput): Promise<ApiResponse<QCParameterItem>> => {
    return apiClient<QCParameterItem>("/qc/parameters", { method: "POST", body: JSON.stringify(input) });
  },

  updateParameter: async (id: string, input: UpdateQCParameterInput): Promise<ApiResponse<QCParameterItem>> => {
    return apiClient<QCParameterItem>(`/qc/parameters/${id}`, { method: "PUT", body: JSON.stringify(input) });
  },

  deleteParameter: async (id: string): Promise<ApiResponse<{ id: string }>> => {
    return apiClient<{ id: string }>(`/qc/parameters/${id}`, { method: "DELETE" });
  },

  // Inspections
  listInspections: async (params?: {
    batchNo?: string;
    targetType?: TargetType;
    targetId?: string;
    productionOrderId?: string;
    productId?: string;
    status?: InspectionStatus;
    startDate?: string;
    endDate?: string;
    page?: number;
    perPage?: number;
  }): Promise<ApiResponse<QCInspectionItem[]>> => {
    return apiClient<QCInspectionItem[]>("/qc/inspections", { params });
  },

  getInspection: async (id: string): Promise<ApiResponse<QCInspectionItem>> => {
    return apiClient<QCInspectionItem>(`/qc/inspections/${id}`);
  },

  createInspection: async (input: CreateQCInspectionInput): Promise<ApiResponse<QCInspectionItem>> => {
    return apiClient<QCInspectionItem>("/qc/inspections", { method: "POST", body: JSON.stringify(input) });
  },

  voidInspection: async (id: string, input: VoidQCInspectionInput): Promise<ApiResponse<QCInspectionItem>> => {
    return apiClient<QCInspectionItem>(`/qc/inspections/${id}/void`, { method: "POST", body: JSON.stringify(input) });
  },

  getStats: async (): Promise<ApiResponse<QCStats>> => {
    return apiClient<QCStats>("/qc/stats");
  },

  // Personal Hygiene (CPH)
  listHygieneChecks: async (params?: { date?: string; line?: string }): Promise<ApiResponse<PersonalHygieneCheckItem[]>> => {
    return apiClient<PersonalHygieneCheckItem[]>("/qc/hygiene", { params });
  },
  getHygieneCheck: async (id: string): Promise<ApiResponse<PersonalHygieneCheckItem>> => {
    return apiClient<PersonalHygieneCheckItem>(`/qc/hygiene/${id}`);
  },
  createHygieneCheck: async (input: CreateHygieneCheckInput): Promise<ApiResponse<PersonalHygieneCheckItem>> => {
    return apiClient<PersonalHygieneCheckItem>("/qc/hygiene", { method: "POST", body: JSON.stringify(input) });
  },
  updateHygieneCheck: async (id: string, input: UpdateHygieneCheckInput): Promise<ApiResponse<PersonalHygieneCheckItem>> => {
    return apiClient<PersonalHygieneCheckItem>(`/qc/hygiene/${id}`, { method: "PUT", body: JSON.stringify(input) });
  },
  postHygieneCheck: async (id: string): Promise<ApiResponse<PersonalHygieneCheckItem>> => {
    return apiClient<PersonalHygieneCheckItem>(`/qc/hygiene/${id}/post`, { method: "POST" });
  },
  deleteHygieneCheck: async (id: string): Promise<ApiResponse<{ id: string }>> => {
    return apiClient<{ id: string }>(`/qc/hygiene/${id}`, { method: "DELETE" });
  },

  // Pre-Op Sanitation (SSO)
  listPreOpChecks: async (params?: { date?: string; room?: string }): Promise<ApiResponse<PreOpSanitationCheckItem[]>> => {
    return apiClient<PreOpSanitationCheckItem[]>("/qc/preop", { params });
  },
  getPreOpCheck: async (id: string): Promise<ApiResponse<PreOpSanitationCheckItem>> => {
    return apiClient<PreOpSanitationCheckItem>(`/qc/preop/${id}`);
  },
  createPreOpCheck: async (input: CreatePreOpCheckInput): Promise<ApiResponse<PreOpSanitationCheckItem>> => {
    return apiClient<PreOpSanitationCheckItem>("/qc/preop", { method: "POST", body: JSON.stringify(input) });
  },
  updatePreOpCheck: async (id: string, input: UpdatePreOpCheckInput): Promise<ApiResponse<PreOpSanitationCheckItem>> => {
    return apiClient<PreOpSanitationCheckItem>(`/qc/preop/${id}`, { method: "PUT", body: JSON.stringify(input) });
  },
  postPreOpCheck: async (id: string): Promise<ApiResponse<PreOpSanitationCheckItem>> => {
    return apiClient<PreOpSanitationCheckItem>(`/qc/preop/${id}/post`, { method: "POST" });
  },
  deletePreOpCheck: async (id: string): Promise<ApiResponse<{ id: string }>> => {
    return apiClient<{ id: string }>(`/qc/preop/${id}`, { method: "DELETE" });
  },

  // Packaging Quality Check (PBK - QC-003)
  listPackagingChecks: async (params?: { month?: string; lbmNo?: string }): Promise<ApiResponse<PackagingCheckItem[]>> => {
    return apiClient<PackagingCheckItem[]>("/qc/packaging", { params });
  },
  getPackagingCheck: async (id: string): Promise<ApiResponse<PackagingCheckItem>> => {
    return apiClient<PackagingCheckItem>(`/qc/packaging/${id}`);
  },
  createPackagingCheck: async (input: CreatePackagingCheckInput): Promise<ApiResponse<PackagingCheckItem>> => {
    return apiClient<PackagingCheckItem>("/qc/packaging", { method: "POST", body: JSON.stringify(input) });
  },
  updatePackagingCheck: async (id: string, input: UpdatePackagingCheckInput): Promise<ApiResponse<PackagingCheckItem>> => {
    return apiClient<PackagingCheckItem>(`/qc/packaging/${id}`, { method: "PUT", body: JSON.stringify(input) });
  },
  postPackagingCheck: async (id: string): Promise<ApiResponse<PackagingCheckItem>> => {
    return apiClient<PackagingCheckItem>(`/qc/packaging/${id}/post`, { method: "POST" });
  },
  deletePackagingCheck: async (id: string): Promise<ApiResponse<{ id: string }>> => {
    return apiClient<{ id: string }>(`/qc/packaging/${id}`, { method: "DELETE" });
  },

  // Supplier Armada Check (CAS - QC-007)
  listArmadaChecks: async (params?: { date?: string; lbmNo?: string }): Promise<ApiResponse<ArmadaCheckItem[]>> => {
    return apiClient<ArmadaCheckItem[]>("/qc/armada", { params });
  },
  getArmadaCheck: async (id: string): Promise<ApiResponse<ArmadaCheckItem>> => {
    return apiClient<ArmadaCheckItem>(`/qc/armada/${id}`);
  },
  createArmadaCheck: async (input: CreateArmadaCheckInput): Promise<ApiResponse<ArmadaCheckItem>> => {
    return apiClient<ArmadaCheckItem>("/qc/armada", { method: "POST", body: JSON.stringify(input) });
  },
  updateArmadaCheck: async (id: string, input: UpdateArmadaCheckInput): Promise<ApiResponse<ArmadaCheckItem>> => {
    return apiClient<ArmadaCheckItem>(`/qc/armada/${id}`, { method: "PUT", body: JSON.stringify(input) });
  },
  postArmadaCheck: async (id: string): Promise<ApiResponse<ArmadaCheckItem>> => {
    return apiClient<ArmadaCheckItem>(`/qc/armada/${id}/post`, { method: "POST" });
  },
  deleteArmadaCheck: async (id: string): Promise<ApiResponse<{ id: string }>> => {
    return apiClient<{ id: string }>(`/qc/armada/${id}`, { method: "DELETE" });
  },

  // Raw Material / Goods Incoming Check (PBD - QC-002-PBD Rev. 05)
  listIncomingChecks: async (params?: { month?: string; date?: string; lbmNo?: string }): Promise<ApiResponse<IncomingCheckItem[]>> => {
    return apiClient<IncomingCheckItem[]>("/qc/incoming", { params });
  },
  getIncomingCheck: async (id: string): Promise<ApiResponse<IncomingCheckItem>> => {
    return apiClient<IncomingCheckItem>(`/qc/incoming/${id}`);
  },
  createIncomingCheck: async (input: CreateIncomingCheckInput): Promise<ApiResponse<IncomingCheckItem>> => {
    return apiClient<IncomingCheckItem>("/qc/incoming", { method: "POST", body: JSON.stringify(input) });
  },
  updateIncomingCheck: async (id: string, input: UpdateIncomingCheckInput): Promise<ApiResponse<IncomingCheckItem>> => {
    return apiClient<IncomingCheckItem>(`/qc/incoming/${id}`, { method: "PUT", body: JSON.stringify(input) });
  },
  postIncomingCheck: async (id: string): Promise<ApiResponse<IncomingCheckItem>> => {
    return apiClient<IncomingCheckItem>(`/qc/incoming/${id}/post`, { method: "POST" });
  },
  deleteIncomingCheck: async (id: string): Promise<ApiResponse<{ id: string }>> => {
    return apiClient<{ id: string }>(`/qc/incoming/${id}`, { method: "DELETE" });
  },

  // ─── Sieving Monitoring (MNA — Form QC-009-MNA.01) ─────────────────────────
  listSievingLogs: async (params?: { month?: string; machineNo?: string; category?: string }): Promise<ApiResponse<SievingMonitoringItem[]>> => {
    return apiClient<SievingMonitoringItem[]>("/qc/sieving/mna", { params });
  },
  getSievingLog: async (id: string): Promise<ApiResponse<SievingMonitoringItem>> => {
    return apiClient<SievingMonitoringItem>(`/qc/sieving/mna/${id}`);
  },
  createSievingLog: async (input: CreateSievingInput): Promise<ApiResponse<SievingMonitoringItem>> => {
    return apiClient<SievingMonitoringItem>("/qc/sieving/mna", { method: "POST", body: JSON.stringify(input) });
  },
  updateSievingLog: async (id: string, input: UpdateSievingInput): Promise<ApiResponse<SievingMonitoringItem>> => {
    return apiClient<SievingMonitoringItem>(`/qc/sieving/mna/${id}`, { method: "PUT", body: JSON.stringify(input) });
  },
  postSievingLog: async (id: string): Promise<ApiResponse<SievingMonitoringItem>> => {
    return apiClient<SievingMonitoringItem>(`/qc/sieving/mna/${id}/post`, { method: "POST" });
  },
  submitSievingLog: async (id: string): Promise<ApiResponse<SievingMonitoringItem>> => {
    return apiClient<SievingMonitoringItem>(`/qc/sieving/mna/${id}/submit`, { method: "POST" });
  },
  approveSievingLog: async (id: string, comments?: string): Promise<ApiResponse<SievingMonitoringItem>> => {
    return apiClient<SievingMonitoringItem>(`/qc/sieving/mna/${id}/approve`, {
      method: "POST",
      body: JSON.stringify({ comments: comments || "" }),
    });
  },
  rejectSievingLog: async (id: string, comments: string): Promise<ApiResponse<SievingMonitoringItem>> => {
    return apiClient<SievingMonitoringItem>(`/qc/sieving/mna/${id}/reject`, {
      method: "POST",
      body: JSON.stringify({ comments }),
    });
  },
  deleteSievingLog: async (id: string): Promise<ApiResponse<{ id: string }>> => {
    return apiClient<{ id: string }>(`/qc/sieving/mna/${id}`, { method: "DELETE" });
  },

  // ─── Magnet Trap (CMT — Form QC-038-CMT) ───────────────────────────────────
  listMagnetTrapLogs: async (params?: { month?: string; room?: string; machineNo?: string }): Promise<ApiResponse<MagnetTrapItem[]>> => {
    return apiClient<MagnetTrapItem[]>("/qc/sieving/cmt", { params });
  },
  getMagnetTrapLog: async (id: string): Promise<ApiResponse<MagnetTrapItem>> => {
    return apiClient<MagnetTrapItem>(`/qc/sieving/cmt/${id}`);
  },
  createMagnetTrapLog: async (input: CreateMagnetTrapInput): Promise<ApiResponse<MagnetTrapItem>> => {
    return apiClient<MagnetTrapItem>("/qc/sieving/cmt", { method: "POST", body: JSON.stringify(input) });
  },
  updateMagnetTrapLog: async (id: string, input: UpdateMagnetTrapInput): Promise<ApiResponse<MagnetTrapItem>> => {
    return apiClient<MagnetTrapItem>(`/qc/sieving/cmt/${id}`, { method: "PUT", body: JSON.stringify(input) });
  },
  postMagnetTrapLog: async (id: string): Promise<ApiResponse<MagnetTrapItem>> => {
    return apiClient<MagnetTrapItem>(`/qc/sieving/cmt/${id}/post`, { method: "POST" });
  },
  submitMagnetTrapLog: async (id: string): Promise<ApiResponse<MagnetTrapActionResponse>> => {
    return apiClient<MagnetTrapActionResponse>(`/qc/sieving/cmt/${id}/submit`, { method: "POST" });
  },
  approveMagnetTrapLog: async (
    id: string,
    input?: ApproveMagnetTrapInput
  ): Promise<ApiResponse<MagnetTrapActionResponse>> => {
    return apiClient<MagnetTrapActionResponse>(`/qc/sieving/cmt/${id}/approve`, {
      method: "POST",
      body: JSON.stringify(input || {}),
    });
  },
  rejectMagnetTrapLog: async (
    id: string,
    comments: string
  ): Promise<ApiResponse<MagnetTrapActionResponse>> => {
    return apiClient<MagnetTrapActionResponse>(`/qc/sieving/cmt/${id}/reject`, {
      method: "POST",
      body: JSON.stringify({ comments }),
    });
  },
  deleteMagnetTrapLog: async (id: string): Promise<ApiResponse<{ id: string }>> => {
    return apiClient<{ id: string }>(`/qc/sieving/cmt/${id}`, { method: "DELETE" });
  },

  // ─── Magnet Trap Monthly Verification (CMT-VER) ────────────────────────────
  previewMagnetTrapMonthly: async (params: {
    month: string;
    room?: string;
    machineNo?: string;
  }): Promise<ApiResponse<MagnetTrapMonthlyPreview>> => {
    return apiClient<MagnetTrapMonthlyPreview>("/qc/sieving/cmt/monthly/preview", { params });
  },
  listMagnetTrapMonthly: async (params?: {
    month?: string;
    room?: string;
    status?: string;
  }): Promise<ApiResponse<MagnetTrapMonthlyVerification[]>> => {
    return apiClient<MagnetTrapMonthlyVerification[]>("/qc/sieving/cmt/monthly", { params });
  },
  getMagnetTrapMonthly: async (id: string): Promise<ApiResponse<MagnetTrapMonthlyDetail>> => {
    return apiClient<MagnetTrapMonthlyDetail>(`/qc/sieving/cmt/monthly/${id}`);
  },
  createMagnetTrapMonthly: async (
    input: CreateMagnetTrapMonthlyInput
  ): Promise<ApiResponse<MagnetTrapMonthlyDetail>> => {
    return apiClient<MagnetTrapMonthlyDetail>("/qc/sieving/cmt/monthly", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },
  updateMagnetTrapMonthly: async (
    id: string,
    input: { notes?: string }
  ): Promise<ApiResponse<MagnetTrapMonthlyDetail>> => {
    return apiClient<MagnetTrapMonthlyDetail>(`/qc/sieving/cmt/monthly/${id}`, {
      method: "PUT",
      body: JSON.stringify(input),
    });
  },
  deleteMagnetTrapMonthly: async (id: string): Promise<ApiResponse<{ id: string }>> => {
    return apiClient<{ id: string }>(`/qc/sieving/cmt/monthly/${id}`, { method: "DELETE" });
  },
  submitMagnetTrapMonthly: async (
    id: string,
    input: { allowIncompleteLogs: boolean; notes?: string }
  ): Promise<ApiResponse<SubmitMagnetTrapMonthlyResult>> => {
    return apiClient<SubmitMagnetTrapMonthlyResult>(`/qc/sieving/cmt/monthly/${id}/submit`, {
      method: "POST",
      body: JSON.stringify(input),
    });
  },
  approveMagnetTrapMonthly: async (
    id: string,
    comments?: string
  ): Promise<ApiResponse<MagnetTrapMonthlyDetail>> => {
    return apiClient<MagnetTrapMonthlyDetail>(`/qc/sieving/cmt/monthly/${id}/approve`, {
      method: "POST",
      body: JSON.stringify({ comments: comments || "" }),
    });
  },
  rejectMagnetTrapMonthly: async (
    id: string,
    comments: string
  ): Promise<ApiResponse<MagnetTrapMonthlyDetail>> => {
    return apiClient<MagnetTrapMonthlyDetail>(`/qc/sieving/cmt/monthly/${id}/reject`, {
      method: "POST",
      body: JSON.stringify({ comments }),
    });
  },

  // ─── Mesh Bolt Monitoring (MNM / MNB / MBB — Form QC-011) ─────────────────
  listMeshBoltLogs: async (params?: { month?: string; room?: string; machineNo?: string; formType?: string; stageCategory?: string }): Promise<ApiResponse<MeshBoltMonitoringItem[]>> => {
    return apiClient<MeshBoltMonitoringItem[]>("/qc/sieving/mnm", { params });
  },
  getMeshBoltLog: async (id: string): Promise<ApiResponse<MeshBoltMonitoringItem>> => {
    return apiClient<MeshBoltMonitoringItem>(`/qc/sieving/mnm/${id}`);
  },
  createMeshBoltLog: async (input: CreateMeshBoltInput): Promise<ApiResponse<MeshBoltMonitoringItem>> => {
    return apiClient<MeshBoltMonitoringItem>("/qc/sieving/mnm", { method: "POST", body: JSON.stringify(input) });
  },
  updateMeshBoltLog: async (id: string, input: UpdateMeshBoltInput): Promise<ApiResponse<MeshBoltMonitoringItem>> => {
    return apiClient<MeshBoltMonitoringItem>(`/qc/sieving/mnm/${id}`, { method: "PUT", body: JSON.stringify(input) });
  },
  postMeshBoltLog: async (id: string): Promise<ApiResponse<MeshBoltMonitoringItem>> => {
    return apiClient<MeshBoltMonitoringItem>(`/qc/sieving/mnm/${id}/post`, { method: "POST" });
  },
  submitMeshBoltLog: async (id: string): Promise<ApiResponse<MeshBoltMonitoringItem>> => {
    return apiClient<MeshBoltMonitoringItem>(`/qc/sieving/mnm/${id}/submit`, { method: "POST" });
  },
  approveMeshBoltLog: async (id: string, comments?: string): Promise<ApiResponse<MeshBoltMonitoringItem>> => {
    return apiClient<MeshBoltMonitoringItem>(`/qc/sieving/mnm/${id}/approve`, {
      method: "POST",
      body: JSON.stringify({ comments: comments || "" }),
    });
  },
  rejectMeshBoltLog: async (id: string, comments: string): Promise<ApiResponse<MeshBoltMonitoringItem>> => {
    return apiClient<MeshBoltMonitoringItem>(`/qc/sieving/mnm/${id}/reject`, {
      method: "POST",
      body: JSON.stringify({ comments }),
    });
  },
  deleteMeshBoltLog: async (id: string): Promise<ApiResponse<{ id: string }>> => {
    return apiClient<{ id: string }>(`/qc/sieving/mnm/${id}`, { method: "DELETE" });
  },

  // ─── Filter Mesh Monitoring (MNP - Gula Cair & MMV - VCO — Form QC-045-MNP / QC-045-MMV) ─
  listFilterMeshLogs: async (params?: { month?: string; category?: string; location?: string; formType?: string }): Promise<ApiResponse<FilterMeshMonitoringItem[]>> => {
    return apiClient<FilterMeshMonitoringItem[]>("/qc/filter-mesh", { params });
  },
  getFilterMeshLog: async (id: string): Promise<ApiResponse<FilterMeshMonitoringItem>> => {
    return apiClient<FilterMeshMonitoringItem>(`/qc/filter-mesh/${id}`);
  },
  createFilterMeshLog: async (input: CreateFilterMeshInput): Promise<ApiResponse<FilterMeshMonitoringItem>> => {
    return apiClient<FilterMeshMonitoringItem>("/qc/filter-mesh", { method: "POST", body: JSON.stringify(input) });
  },
  updateFilterMeshLog: async (id: string, input: UpdateFilterMeshInput): Promise<ApiResponse<FilterMeshMonitoringItem>> => {
    return apiClient<FilterMeshMonitoringItem>(`/qc/filter-mesh/${id}`, { method: "PUT", body: JSON.stringify(input) });
  },
  postFilterMeshLog: async (id: string): Promise<ApiResponse<FilterMeshMonitoringItem>> => {
    return apiClient<FilterMeshMonitoringItem>(`/qc/filter-mesh/${id}/post`, { method: "POST" });
  },
  deleteFilterMeshLog: async (id: string): Promise<ApiResponse<{ id: string }>> => {
    return apiClient<{ id: string }>(`/qc/filter-mesh/${id}`, { method: "DELETE" });
  },

  // ─── Brontol Blade Monitoring (MPB — Form QC-055-MPB) ─────────────────────────
  listBrontolBladeLogs: async (params?: { month?: string; productCode?: string }): Promise<ApiResponse<BrontolBladeMonitoringItem[]>> => {
    return apiClient<BrontolBladeMonitoringItem[]>("/qc/brontol/mpb", { params });
  },
  getBrontolBladeLog: async (id: string): Promise<ApiResponse<BrontolBladeMonitoringItem>> => {
    return apiClient<BrontolBladeMonitoringItem>(`/qc/brontol/mpb/${id}`);
  },
  createBrontolBladeLog: async (input: CreateBrontolBladeInput): Promise<ApiResponse<BrontolBladeMonitoringItem>> => {
    return apiClient<BrontolBladeMonitoringItem>("/qc/brontol/mpb", { method: "POST", body: JSON.stringify(input) });
  },
  updateBrontolBladeLog: async (id: string, input: UpdateBrontolBladeInput): Promise<ApiResponse<BrontolBladeMonitoringItem>> => {
    return apiClient<BrontolBladeMonitoringItem>(`/qc/brontol/mpb/${id}`, { method: "PUT", body: JSON.stringify(input) });
  },
  postBrontolBladeLog: async (id: string): Promise<ApiResponse<BrontolBladeMonitoringItem>> => {
    return apiClient<BrontolBladeMonitoringItem>(`/qc/brontol/mpb/${id}/post`, { method: "POST" });
  },
  deleteBrontolBladeLog: async (id: string): Promise<ApiResponse<{ id: string }>> => {
    return apiClient<{ id: string }>(`/qc/brontol/mpb/${id}`, { method: "DELETE" });
  },

  // ─── Oven Monitoring (MNO — Form QC-012-MNO.05) ────────────────────────────
  listOvenMonitoringLogs: async (params?: { month?: string; ovenNo?: string; batchNo?: string }): Promise<ApiResponse<OvenMonitoringItem[]>> => {
    return apiClient<OvenMonitoringItem[]>("/qc/oven/mno", { params });
  },
  getOvenMonitoringLog: async (id: string): Promise<ApiResponse<OvenMonitoringItem>> => {
    return apiClient<OvenMonitoringItem>(`/qc/oven/mno/${id}`);
  },
  createOvenMonitoringLog: async (input: CreateOvenMonitoringInput): Promise<ApiResponse<OvenMonitoringItem>> => {
    return apiClient<OvenMonitoringItem>("/qc/oven/mno", { method: "POST", body: JSON.stringify(input) });
  },
  updateOvenMonitoringLog: async (id: string, input: UpdateOvenMonitoringInput): Promise<ApiResponse<OvenMonitoringItem>> => {
    return apiClient<OvenMonitoringItem>(`/qc/oven/mno/${id}`, { method: "PUT", body: JSON.stringify(input) });
  },
  postOvenMonitoringLog: async (id: string): Promise<ApiResponse<OvenMonitoringItem>> => {
    return apiClient<OvenMonitoringItem>(`/qc/oven/mno/${id}/post`, { method: "POST" });
  },
  deleteOvenMonitoringLog: async (id: string): Promise<ApiResponse<{ id: string }>> => {
    return apiClient<{ id: string }>(`/qc/oven/mno/${id}`, { method: "DELETE" });
  },

  // ─── Needle Monitoring (MNJ — Form QC-011-MNJ.01) ──────────────────────────
  listNeedleLogs: async (params?: { month?: string; machineNo?: string }): Promise<ApiResponse<NeedleMonitoringItem[]>> => {
    return apiClient<NeedleMonitoringItem[]>("/qc/packing/mnj", { params });
  },
  getNeedleLog: async (id: string): Promise<ApiResponse<NeedleMonitoringItem>> => {
    return apiClient<NeedleMonitoringItem>(`/qc/packing/mnj/${id}`);
  },
  createNeedleLog: async (input: CreateNeedleInput): Promise<ApiResponse<NeedleMonitoringItem>> => {
    return apiClient<NeedleMonitoringItem>("/qc/packing/mnj", { method: "POST", body: JSON.stringify(input) });
  },
  updateNeedleLog: async (id: string, input: UpdateNeedleInput): Promise<ApiResponse<NeedleMonitoringItem>> => {
    return apiClient<NeedleMonitoringItem>(`/qc/packing/mnj/${id}`, { method: "PUT", body: JSON.stringify(input) });
  },
  postNeedleLog: async (id: string): Promise<ApiResponse<NeedleMonitoringItem>> => {
    return apiClient<NeedleMonitoringItem>(`/qc/packing/mnj/${id}/post`, { method: "POST" });
  },
  deleteNeedleLog: async (id: string): Promise<ApiResponse<{ id: string }>> => {
    return apiClient<{ id: string }>(`/qc/packing/mnj/${id}`, { method: "DELETE" });
  },

  // ─── Scissor Monitoring (MNG — Form QC-039-MNG) ─────────────────────────────
  listScissorLogs: async (params?: { month?: string; location?: string }): Promise<ApiResponse<ScissorMonitoringItem[]>> => {
    return apiClient<ScissorMonitoringItem[]>("/qc/packing/mng", { params });
  },
  getScissorLog: async (id: string): Promise<ApiResponse<ScissorMonitoringItem>> => {
    return apiClient<ScissorMonitoringItem>(`/qc/packing/mng/${id}`);
  },
  createScissorLog: async (input: CreateScissorInput): Promise<ApiResponse<ScissorMonitoringItem>> => {
    return apiClient<ScissorMonitoringItem>("/qc/packing/mng", { method: "POST", body: JSON.stringify(input) });
  },
  updateScissorLog: async (id: string, input: UpdateScissorInput): Promise<ApiResponse<ScissorMonitoringItem>> => {
    return apiClient<ScissorMonitoringItem>(`/qc/packing/mng/${id}`, { method: "PUT", body: JSON.stringify(input) });
  },
  postScissorLog: async (id: string): Promise<ApiResponse<ScissorMonitoringItem>> => {
    return apiClient<ScissorMonitoringItem>(`/qc/packing/mng/${id}/post`, { method: "POST" });
  },
  deleteScissorLog: async (id: string): Promise<ApiResponse<{ id: string }>> => {
    return apiClient<{ id: string }>(`/qc/packing/mng/${id}`, { method: "DELETE" });
  },

  // ─── Pemakaian & Pembersihan Alat (CPP — Form PRO-007-CPP Rev. 01) ─────────
  listMetalCleaningLogs: async (params?: { month?: string; machineNo?: string; location?: string }): Promise<ApiResponse<MetalCleaningItem[]>> => {
    return apiClient<MetalCleaningItem[]>("/qc/metal-detector/cpp", { params });
  },
  getMetalCleaningLog: async (id: string): Promise<ApiResponse<MetalCleaningItem>> => {
    return apiClient<MetalCleaningItem>(`/qc/metal-detector/cpp/${id}`);
  },
  createMetalCleaningLog: async (input: CreateMetalCleaningInput): Promise<ApiResponse<MetalCleaningItem>> => {
    return apiClient<MetalCleaningItem>("/qc/metal-detector/cpp", { method: "POST", body: JSON.stringify(input) });
  },
  updateMetalCleaningLog: async (id: string, input: UpdateMetalCleaningInput): Promise<ApiResponse<MetalCleaningItem>> => {
    return apiClient<MetalCleaningItem>(`/qc/metal-detector/cpp/${id}`, { method: "PUT", body: JSON.stringify(input) });
  },
  postMetalCleaningLog: async (id: string): Promise<ApiResponse<MetalCleaningItem>> => {
    return apiClient<MetalCleaningItem>(`/qc/metal-detector/cpp/${id}/post`, { method: "POST" });
  },
  deleteMetalCleaningLog: async (id: string): Promise<ApiResponse<{ id: string }>> => {
    return apiClient<{ id: string }>(`/qc/metal-detector/cpp/${id}`, { method: "DELETE" });
  },

  // ─── Metal Detector Verification (VMD — Form QC-017-VMD) ────────────────────
  listMetalVerificationLogs: async (params?: { month?: string; productType?: string; location?: string }): Promise<ApiResponse<MetalVerificationItem[]>> => {
    return apiClient<MetalVerificationItem[]>("/qc/metal-detector/vmd", { params });
  },
  getMetalVerificationLog: async (id: string): Promise<ApiResponse<MetalVerificationItem>> => {
    return apiClient<MetalVerificationItem>(`/qc/metal-detector/vmd/${id}`);
  },
  createMetalVerificationLog: async (input: CreateMetalVerificationInput): Promise<ApiResponse<MetalVerificationItem>> => {
    return apiClient<MetalVerificationItem>("/qc/metal-detector/vmd", { method: "POST", body: JSON.stringify(input) });
  },
  updateMetalVerificationLog: async (id: string, input: UpdateMetalVerificationInput): Promise<ApiResponse<MetalVerificationItem>> => {
    return apiClient<MetalVerificationItem>(`/qc/metal-detector/vmd/${id}`, { method: "PUT", body: JSON.stringify(input) });
  },
  postMetalVerificationLog: async (id: string): Promise<ApiResponse<MetalVerificationItem>> => {
    return apiClient<MetalVerificationItem>(`/qc/metal-detector/vmd/${id}/post`, { method: "POST" });
  },
  deleteMetalVerificationLog: async (id: string): Promise<ApiResponse<{ id: string }>> => {
    return apiClient<{ id: string }>(`/qc/metal-detector/vmd/${id}`, { method: "DELETE" });
  },

  // ─── Finished Goods Inspection (PJD — Form QC-004-PJD.05) ───────────────────
  listFinishedGoodsLogs: async (params?: { month?: string; productName?: string; batchNo?: string; decision?: string }): Promise<ApiResponse<FinishedGoodsInspectionItem[]>> => {
    return apiClient<FinishedGoodsInspectionItem[]>("/qc/finished-goods/pjd", { params });
  },
  getFinishedGoodsLog: async (id: string): Promise<ApiResponse<FinishedGoodsInspectionItem>> => {
    return apiClient<FinishedGoodsInspectionItem>(`/qc/finished-goods/pjd/${id}`);
  },
  createFinishedGoodsLog: async (input: CreateFinishedGoodsInput): Promise<ApiResponse<FinishedGoodsInspectionItem>> => {
    return apiClient<FinishedGoodsInspectionItem>("/qc/finished-goods/pjd", { method: "POST", body: JSON.stringify(input) });
  },
  updateFinishedGoodsLog: async (id: string, input: UpdateFinishedGoodsInput): Promise<ApiResponse<FinishedGoodsInspectionItem>> => {
    return apiClient<FinishedGoodsInspectionItem>(`/qc/finished-goods/pjd/${id}`, { method: "PUT", body: JSON.stringify(input) });
  },
  postFinishedGoodsLog: async (id: string): Promise<ApiResponse<FinishedGoodsInspectionItem>> => {
    return apiClient<FinishedGoodsInspectionItem>(`/qc/finished-goods/pjd/${id}/post`, { method: "POST" });
  },
  deleteFinishedGoodsLog: async (id: string): Promise<ApiResponse<{ id: string }>> => {
    return apiClient<{ id: string }>(`/qc/finished-goods/pjd/${id}`, { method: "DELETE" });
  },

  // ─── Packaging Label Check (PLK — Form QC-016-PLK. 01 Rev. 01) ─────────────
  listPackagingLabelChecks: async (params?: { month?: string; batchNo?: string; decision?: string }): Promise<ApiResponse<PackagingLabelCheckItem[]>> => {
    return apiClient<PackagingLabelCheckItem[]>("/qc/label-inspection/plk", { params });
  },
  getPackagingLabelCheck: async (id: string): Promise<ApiResponse<PackagingLabelCheckItem>> => {
    return apiClient<PackagingLabelCheckItem>(`/qc/label-inspection/plk/${id}`);
  },
  createPackagingLabelCheck: async (input: CreatePackagingLabelCheckInput): Promise<ApiResponse<PackagingLabelCheckItem>> => {
    return apiClient<PackagingLabelCheckItem>("/qc/label-inspection/plk", { method: "POST", body: JSON.stringify(input) });
  },
  updatePackagingLabelCheck: async (id: string, input: UpdatePackagingLabelCheckInput): Promise<ApiResponse<PackagingLabelCheckItem>> => {
    return apiClient<PackagingLabelCheckItem>(`/qc/label-inspection/plk/${id}`, { method: "PUT", body: JSON.stringify(input) });
  },
  postPackagingLabelCheck: async (id: string): Promise<ApiResponse<PackagingLabelCheckItem>> => {
    return apiClient<PackagingLabelCheckItem>(`/qc/label-inspection/plk/${id}/post`, { method: "POST" });
  },
  deletePackagingLabelCheck: async (id: string): Promise<ApiResponse<{ id: string }>> => {
    return apiClient<{ id: string }>(`/qc/label-inspection/plk/${id}`, { method: "DELETE" });
  },

  // ─── Container Checklist (CCO — Form QC-008-CCO.02) ──────────────────────────
  listContainerChecklists: async (params?: { month?: string; containerNo?: string; destination?: string; decision?: string }): Promise<ApiResponse<ContainerChecklistItem[]>> => {
    return apiClient<ContainerChecklistItem[]>("/qc/container/cco", { params });
  },
  getContainerChecklist: async (id: string): Promise<ApiResponse<ContainerChecklistItem>> => {
    return apiClient<ContainerChecklistItem>(`/qc/container/cco/${id}`);
  },
  createContainerChecklist: async (input: CreateContainerChecklistInput): Promise<ApiResponse<ContainerChecklistItem>> => {
    return apiClient<ContainerChecklistItem>("/qc/container/cco", { method: "POST", body: JSON.stringify(input) });
  },
  updateContainerChecklist: async (id: string, input: UpdateContainerChecklistInput): Promise<ApiResponse<ContainerChecklistItem>> => {
    return apiClient<ContainerChecklistItem>(`/qc/container/cco/${id}`, { method: "PUT", body: JSON.stringify(input) });
  },
  postContainerChecklist: async (id: string): Promise<ApiResponse<ContainerChecklistItem>> => {
    return apiClient<ContainerChecklistItem>(`/qc/container/cco/${id}/post`, { method: "POST" });
  },
  deleteContainerChecklist: async (id: string): Promise<ApiResponse<{ id: string }>> => {
    return apiClient<{ id: string }>(`/qc/container/cco/${id}`, { method: "DELETE" });
  },

  // ─── Brontol & Reject Return Reports (Form REP-013-KSB) ──────────────────────
  listBrontolReports: async (params?: {
    month?: string;
    stage?: string;
    action?: string;
    status?: string;
    search?: string;
  }): Promise<ApiResponse<BrontolReportItem[]>> => {
    return apiClient<BrontolReportItem[]>("/qc/brontol", { params });
  },
  getBrontolReport: async (id: string): Promise<ApiResponse<BrontolReportItem>> => {
    return apiClient<BrontolReportItem>(`/qc/brontol/${id}`);
  },
  createBrontolReport: async (input: CreateBrontolReportInput): Promise<ApiResponse<BrontolReportItem>> => {
    return apiClient<BrontolReportItem>("/qc/brontol", { method: "POST", body: JSON.stringify(input) });
  },
  updateBrontolReport: async (id: string, input: UpdateBrontolReportInput): Promise<ApiResponse<BrontolReportItem>> => {
    return apiClient<BrontolReportItem>(`/qc/brontol/${id}`, { method: "PUT", body: JSON.stringify(input) });
  },
  postBrontolReport: async (id: string): Promise<ApiResponse<BrontolReportItem>> => {
    return apiClient<BrontolReportItem>(`/qc/brontol/${id}/post`, { method: "POST" });
  },
  deleteBrontolReport: async (id: string): Promise<ApiResponse<{ id: string }>> => {
    return apiClient<{ id: string }>(`/qc/brontol/${id}`, { method: "DELETE" });
  },
  getBrontolStats: async (): Promise<ApiResponse<BrontolStats>> => {
    return apiClient<BrontolStats>("/qc/brontol/stats");
  },
  getBrontolStockCard: async (params?: { month?: string; productCode?: string }): Promise<ApiResponse<BrontolStockCardItem[]>> => {
    return apiClient<BrontolStockCardItem[]>("/qc/brontol/stock-card", { params });
  },
  createRejectReturn: async (id: string, input: CreateRejectReturnInput): Promise<ApiResponse<RejectReturnItem>> => {
    return apiClient<RejectReturnItem>(`/qc/brontol/${id}/return`, { method: "POST", body: JSON.stringify(input) });
  },
  listRejectReturns: async (params?: { month?: string; status?: string; search?: string }): Promise<ApiResponse<RejectReturnItem[]>> => {
    return apiClient<RejectReturnItem[]>("/qc/brontol/returns", { params });
  },
  getRejectReturn: async (id: string): Promise<ApiResponse<RejectReturnItem>> => {
    return apiClient<RejectReturnItem>(`/qc/brontol/returns/${id}`);
  },
  updateRejectReturn: async (id: string, input: UpdateRejectReturnInput): Promise<ApiResponse<RejectReturnItem>> => {
    return apiClient<RejectReturnItem>(`/qc/brontol/returns/${id}`, { method: "PUT", body: JSON.stringify(input) });
  },
  postRejectReturn: async (id: string): Promise<ApiResponse<RejectReturnItem>> => {
    return apiClient<RejectReturnItem>(`/qc/brontol/returns/${id}/post`, { method: "POST" });
  },
  deleteRejectReturn: async (id: string): Promise<ApiResponse<{ id: string }>> => {
    return apiClient<{ id: string }>(`/qc/brontol/returns/${id}`, { method: "DELETE" });
  },

  // ─── Flow Gula Cair dari Gula Semut (MSS, PVK, MNC, PJC, VHC) ────────────────
  getLiquidSugarFlowStatus: async (params?: { month?: string; batchNo?: string }): Promise<ApiResponse<LiquidSugarFlowStatusItem>> => {
    return apiClient<LiquidSugarFlowStatusItem>("/qc/liquid-sugar/flow-status", { params });
  },

  listSterilizationTempLogs: async (params?: { month?: string; stage?: string; batchNo?: string }): Promise<ApiResponse<SterilizationTempItem[]>> => {
    return apiClient<SterilizationTempItem[]>("/qc/liquid-sugar/mss", { params });
  },
  getSterilizationTempLog: async (id: string): Promise<ApiResponse<SterilizationTempItem>> => {
    return apiClient<SterilizationTempItem>(`/qc/liquid-sugar/mss/${id}`);
  },
  createSterilizationTempLog: async (input: CreateSterilizationTempInput): Promise<ApiResponse<SterilizationTempItem>> => {
    return apiClient<SterilizationTempItem>("/qc/liquid-sugar/mss", { method: "POST", body: JSON.stringify(input) });
  },
  updateSterilizationTempLog: async (id: string, input: UpdateSterilizationTempInput): Promise<ApiResponse<SterilizationTempItem>> => {
    return apiClient<SterilizationTempItem>(`/qc/liquid-sugar/mss/${id}`, { method: "PUT", body: JSON.stringify(input) });
  },
  postSterilizationTempLog: async (id: string): Promise<ApiResponse<SterilizationTempItem>> => {
    return apiClient<SterilizationTempItem>(`/qc/liquid-sugar/mss/${id}/post`, { method: "POST" });
  },
  deleteSterilizationTempLog: async (id: string): Promise<ApiResponse<{ id: string }>> => {
    return apiClient<{ id: string }>(`/qc/liquid-sugar/mss/${id}`, { method: "DELETE" });
  },

  listLiquidPackagingVisualChecks: async (params?: { month?: string; batchNo?: string }): Promise<ApiResponse<LiquidPackagingVisualItem[]>> => {
    return apiClient<LiquidPackagingVisualItem[]>("/qc/liquid-sugar/pvk", { params });
  },
  getLiquidPackagingVisualCheck: async (id: string): Promise<ApiResponse<LiquidPackagingVisualItem>> => {
    return apiClient<LiquidPackagingVisualItem>(`/qc/liquid-sugar/pvk/${id}`);
  },
  createLiquidPackagingVisualCheck: async (input: CreateLiquidPackagingVisualInput): Promise<ApiResponse<LiquidPackagingVisualItem>> => {
    return apiClient<LiquidPackagingVisualItem>("/qc/liquid-sugar/pvk", { method: "POST", body: JSON.stringify(input) });
  },
  updateLiquidPackagingVisualCheck: async (id: string, input: UpdateLiquidPackagingVisualInput): Promise<ApiResponse<LiquidPackagingVisualItem>> => {
    return apiClient<LiquidPackagingVisualItem>(`/qc/liquid-sugar/pvk/${id}`, { method: "PUT", body: JSON.stringify(input) });
  },
  postLiquidPackagingVisualCheck: async (id: string): Promise<ApiResponse<LiquidPackagingVisualItem>> => {
    return apiClient<LiquidPackagingVisualItem>(`/qc/liquid-sugar/pvk/${id}/post`, { method: "POST" });
  },
  deleteLiquidPackagingVisualCheck: async (id: string): Promise<ApiResponse<{ id: string }>> => {
    return apiClient<{ id: string }>(`/qc/liquid-sugar/pvk/${id}`, { method: "DELETE" });
  },

  listLiquidSugarProcessingLogs: async (params?: { month?: string; batchNo?: string; productCode?: string }): Promise<ApiResponse<LiquidSugarProcessingItem[]>> => {
    return apiClient<LiquidSugarProcessingItem[]>("/qc/liquid-sugar/mnc", { params });
  },
  getLiquidSugarProcessingLog: async (id: string): Promise<ApiResponse<LiquidSugarProcessingItem>> => {
    return apiClient<LiquidSugarProcessingItem>(`/qc/liquid-sugar/mnc/${id}`);
  },
  createLiquidSugarProcessingLog: async (input: CreateLiquidSugarProcessingInput): Promise<ApiResponse<LiquidSugarProcessingItem>> => {
    return apiClient<LiquidSugarProcessingItem>("/qc/liquid-sugar/mnc", { method: "POST", body: JSON.stringify(input) });
  },
  updateLiquidSugarProcessingLog: async (id: string, input: UpdateLiquidSugarProcessingInput): Promise<ApiResponse<LiquidSugarProcessingItem>> => {
    return apiClient<LiquidSugarProcessingItem>(`/qc/liquid-sugar/mnc/${id}`, { method: "PUT", body: JSON.stringify(input) });
  },
  postLiquidSugarProcessingLog: async (id: string): Promise<ApiResponse<LiquidSugarProcessingItem>> => {
    return apiClient<LiquidSugarProcessingItem>(`/qc/liquid-sugar/mnc/${id}/post`, { method: "POST" });
  },
  deleteLiquidSugarProcessingLog: async (id: string): Promise<ApiResponse<{ id: string }>> => {
    return apiClient<{ id: string }>(`/qc/liquid-sugar/mnc/${id}`, { method: "DELETE" });
  },

  listLiquidSugarFinishedGoodsLogs: async (params?: { month?: string; batchNo?: string; decision?: string }): Promise<ApiResponse<LiquidSugarFinishedGoodsItem[]>> => {
    return apiClient<LiquidSugarFinishedGoodsItem[]>("/qc/liquid-sugar/pjc", { params });
  },
  getLiquidSugarFinishedGoodsLog: async (id: string): Promise<ApiResponse<LiquidSugarFinishedGoodsItem>> => {
    return apiClient<LiquidSugarFinishedGoodsItem>(`/qc/liquid-sugar/pjc/${id}`);
  },
  createLiquidSugarFinishedGoodsLog: async (input: CreateLiquidSugarFinishedGoodsInput): Promise<ApiResponse<LiquidSugarFinishedGoodsItem>> => {
    return apiClient<LiquidSugarFinishedGoodsItem>("/qc/liquid-sugar/pjc", { method: "POST", body: JSON.stringify(input) });
  },
  updateLiquidSugarFinishedGoodsLog: async (id: string, input: UpdateLiquidSugarFinishedGoodsInput): Promise<ApiResponse<LiquidSugarFinishedGoodsItem>> => {
    return apiClient<LiquidSugarFinishedGoodsItem>(`/qc/liquid-sugar/pjc/${id}`, { method: "PUT", body: JSON.stringify(input) });
  },
  postLiquidSugarFinishedGoodsLog: async (id: string): Promise<ApiResponse<LiquidSugarFinishedGoodsItem>> => {
    return apiClient<LiquidSugarFinishedGoodsItem>(`/qc/liquid-sugar/pjc/${id}/post`, { method: "POST" });
  },
  deleteLiquidSugarFinishedGoodsLog: async (id: string): Promise<ApiResponse<{ id: string }>> => {
    return apiClient<{ id: string }>(`/qc/liquid-sugar/pjc/${id}`, { method: "DELETE" });
  },

  listLiquidSugarWashVerifications: async (params?: { month?: string; batchNo?: string }): Promise<ApiResponse<LiquidSugarWashVerificationItem[]>> => {
    return apiClient<LiquidSugarWashVerificationItem[]>("/qc/liquid-sugar/vhc", { params });
  },
  getLiquidSugarWashVerification: async (id: string): Promise<ApiResponse<LiquidSugarWashVerificationItem>> => {
    return apiClient<LiquidSugarWashVerificationItem>(`/qc/liquid-sugar/vhc/${id}`);
  },
  createLiquidSugarWashVerification: async (input: CreateLiquidSugarWashVerificationInput): Promise<ApiResponse<LiquidSugarWashVerificationItem>> => {
    return apiClient<LiquidSugarWashVerificationItem>("/qc/liquid-sugar/vhc", { method: "POST", body: JSON.stringify(input) });
  },
  updateLiquidSugarWashVerification: async (id: string, input: UpdateLiquidSugarWashVerificationInput): Promise<ApiResponse<LiquidSugarWashVerificationItem>> => {
    return apiClient<LiquidSugarWashVerificationItem>(`/qc/liquid-sugar/vhc/${id}`, { method: "PUT", body: JSON.stringify(input) });
  },
  postLiquidSugarWashVerification: async (id: string): Promise<ApiResponse<LiquidSugarWashVerificationItem>> => {
    return apiClient<LiquidSugarWashVerificationItem>(`/qc/liquid-sugar/vhc/${id}/post`, { method: "POST" });
  },
  deleteLiquidSugarWashVerification: async (id: string): Promise<ApiResponse<{ id: string }>> => {
    return apiClient<{ id: string }>(`/qc/liquid-sugar/vhc/${id}`, { method: "DELETE" });
  },

  // MPN: Liquid Sugar Cooling (QC-051-MPN)
  listCoolingLogs: async (params?: { month?: string; batchNo?: string }): Promise<ApiResponse<LiquidSugarCoolingItem[]>> => {
    return apiClient<LiquidSugarCoolingItem[]>("/qc/liquid-sugar/mpn", { params });
  },
  createCoolingLog: async (input: CreateCoolingInput): Promise<ApiResponse<LiquidSugarCoolingItem>> => {
    return apiClient<LiquidSugarCoolingItem>("/qc/liquid-sugar/mpn", { method: "POST", body: JSON.stringify(input) });
  },
  updateCoolingLog: async (id: string, input: UpdateCoolingInput): Promise<ApiResponse<LiquidSugarCoolingItem>> => {
    return apiClient<LiquidSugarCoolingItem>(`/qc/liquid-sugar/mpn/${id}`, { method: "PUT", body: JSON.stringify(input) });
  },
  postCoolingLog: async (id: string): Promise<ApiResponse<LiquidSugarCoolingItem>> => {
    return apiClient<LiquidSugarCoolingItem>(`/qc/liquid-sugar/mpn/${id}/post`, { method: "POST" });
  },
  deleteCoolingLog: async (id: string): Promise<ApiResponse<{ id: string }>> => {
    return apiClient<{ id: string }>(`/qc/liquid-sugar/mpn/${id}`, { method: "DELETE" });
  },

  // Drum Closure Monitoring (QC-052-MPD)
  listDrumClosureLogs: async (params?: { month?: string; batchNo?: string }): Promise<ApiResponse<DrumClosureMonitoringItem[]>> => {
    return apiClient<DrumClosureMonitoringItem[]>("/qc/liquid-sugar/drum-closure", { params });
  },
  createDrumClosureLog: async (input: CreateDrumClosureInput): Promise<ApiResponse<DrumClosureMonitoringItem>> => {
    return apiClient<DrumClosureMonitoringItem>("/qc/liquid-sugar/drum-closure", { method: "POST", body: JSON.stringify(input) });
  },
  updateDrumClosureLog: async (id: string, input: UpdateDrumClosureInput): Promise<ApiResponse<DrumClosureMonitoringItem>> => {
    return apiClient<DrumClosureMonitoringItem>(`/qc/liquid-sugar/drum-closure/${id}`, { method: "PUT", body: JSON.stringify(input) });
  },
  postDrumClosureLog: async (id: string): Promise<ApiResponse<DrumClosureMonitoringItem>> => {
    return apiClient<DrumClosureMonitoringItem>(`/qc/liquid-sugar/drum-closure/${id}/post`, { method: "POST" });
  },
  deleteDrumClosureLog: async (id: string): Promise<ApiResponse<{ id: string }>> => {
    return apiClient<{ id: string }>(`/qc/liquid-sugar/drum-closure/${id}`, { method: "DELETE" });
  },

  // CPA: Equipment Cleaning (PRO-008-CPA)
  listEquipmentCleaningLogs: async (params?: { month?: string; room?: string; equipmentName?: string }): Promise<ApiResponse<EquipmentCleaningItem[]>> => {
    return apiClient<EquipmentCleaningItem[]>("/qc/equipment-cleaning", { params });
  },
  createEquipmentCleaningLog: async (input: CreateEquipmentCleaningInput): Promise<ApiResponse<EquipmentCleaningItem>> => {
    return apiClient<EquipmentCleaningItem>("/qc/equipment-cleaning", { method: "POST", body: JSON.stringify(input) });
  },
  updateEquipmentCleaningLog: async (id: string, input: UpdateEquipmentCleaningInput): Promise<ApiResponse<EquipmentCleaningItem>> => {
    return apiClient<EquipmentCleaningItem>(`/qc/equipment-cleaning/${id}`, { method: "PUT", body: JSON.stringify(input) });
  },
  postEquipmentCleaningLog: async (id: string): Promise<ApiResponse<EquipmentCleaningItem>> => {
    return apiClient<EquipmentCleaningItem>(`/qc/equipment-cleaning/${id}/post`, { method: "POST" });
  },
  deleteEquipmentCleaningLog: async (id: string): Promise<ApiResponse<{ id: string }>> => {
    return apiClient<{ id: string }>(`/qc/equipment-cleaning/${id}`, { method: "DELETE" });
  },

  getReportSummary: async (params?: { fromDate?: string; toDate?: string }): Promise<ApiResponse<QCReportSummary>> => {
    return apiClient<QCReportSummary>("/qc/reports/summary", { params });
  },

  verifyQADocument: async (
    docType: "cas" | "pbk" | "mna" | "cmt" | "mno" | "mnm" | "mnb" | "mbb" | "mnp" | "mmv" | "mpb" | "mnj" | "mng" | "cpp" | "vmd" | "pjd" | "plk" | "mss" | "pvk" | string,
    id: string,
    qaVerifiedBy?: string
  ): Promise<ApiResponse<Record<string, unknown>>> => {
    return apiClient<Record<string, unknown>>(`/qc/${docType}/${id}/verify-qa`, {
      method: "POST",
      body: JSON.stringify(qaVerifiedBy ? { qaVerifiedBy } : {}),
    });
  },
};

export const qcFormsApi = qcApi;

// ─── PBK (QC-003) Types ─────────────────────────────────────────────────────

export interface PackagingCheckItem {
  id: string;
  documentNo?: string;
  documentCode?: string;
  revisionCode?: string;
  fairtradeStatus?: string;
  checkMonth: string; // YYYY-MM
  goodsReceiptId?: string;
  lbmNo?: string;
  checkDate: string; // YYYY-MM-DD
  supplierId?: string;
  supplierName: string;
  itemName: string;
  itemCode?: string;
  materialType: string;
  baseColor?: string;
  dimension?: string;
  totalQty: number;
  sampleQty: number;
  passedQty: number;
  passedCondition?: string;
  passedSpec?: string;
  failedQty: number;
  failedCondition?: string;
  overallStatus: "passed" | "failed" | "partial";
  qcName?: string;
  qcDate?: string;
  qaName?: string;
  qaDate?: string;
  notes?: string;
  createdAt: string;
  createdBy?: string;
  updatedAt?: string;
  updatedBy?: string;
  documentStatus?: "draft" | "posted" | string;
  postedAt?: string;
  postedBy?: string;
}

export interface CreatePackagingCheckInput {
  fairtradeStatus?: string;
  checkMonth: string;
  goodsReceiptId?: string;
  lbmNo?: string;
  checkDate: string;
  supplierId?: string;
  supplierName: string;
  itemName: string;
  itemCode?: string;
  materialType: string;
  baseColor?: string;
  dimension?: string;
  totalQty: number;
  sampleQty: number;
  passedQty: number;
  passedCondition?: string;
  passedSpec?: string;
  failedQty: number;
  failedCondition?: string;
  qcName?: string;
  qaName?: string;
  notes?: string;
}

export interface UpdatePackagingCheckInput {
  fairtradeStatus?: string;
  checkMonth?: string;
  goodsReceiptId?: string;
  lbmNo?: string;
  checkDate?: string;
  supplierId?: string;
  supplierName?: string;
  itemName?: string;
  itemCode?: string;
  materialType?: string;
  baseColor?: string;
  dimension?: string;
  totalQty?: number;
  sampleQty?: number;
  passedQty?: number;
  passedCondition?: string;
  passedSpec?: string;
  failedQty?: number;
  failedCondition?: string;
  qcName?: string;
  qaName?: string;
  notes?: string;
}

// ─── CAS (QC-007) Types ─────────────────────────────────────────────────────

export interface ArmadaCheckItem {
  id: string;
  documentNo?: string;
  documentCode?: string;
  revisionCode?: string;
  goodsReceiptId?: string;
  lbmNo?: string;
  checkDate: string; // YYYY-MM-DD
  idType?: "KTP" | "SIM" | string;
  idNumber?: string;
  driverName: string;
  birthPlace?: string;
  birthDate?: string;
  gender?: string;
  address?: string;
  religion?: string;
  maritalStatus?: string;
  idExpiry?: string;
  companyOrigin?: string;
  cargoDesc?: string;
  licensePlate?: string;
  vehicleType?: string;
  cabinSafe: boolean;
  undercarriageSafe: boolean;
  cargoAreaSafe: boolean;
  floorClean: boolean;
  wallRightClean: boolean;
  wallLeftClean: boolean;
  ceilingClean: boolean;
  tarpCondition?: "clean" | "dirty" | "na";
  doorClean: boolean;
  rowRemarks?: string;
  overallStatus: "cleared" | "flagged" | "rejected";
  qcName?: string;
  qcDate?: string;
  qaName?: string;
  qaDate?: string;
  notes?: string;
  createdAt: string;
  createdBy?: string;
  updatedAt?: string;
  updatedBy?: string;
  documentStatus?: "draft" | "posted" | string;
  postedAt?: string;
  postedBy?: string;
}

export interface CreateArmadaCheckInput {
  goodsReceiptId?: string;
  lbmNo?: string;
  checkDate: string;
  idType?: "KTP" | "SIM" | string;
  idNumber?: string;
  driverName: string;
  birthPlace?: string;
  birthDate?: string;
  gender?: string;
  address?: string;
  religion?: string;
  maritalStatus?: string;
  idExpiry?: string;
  companyOrigin?: string;
  cargoDesc?: string;
  licensePlate?: string;
  vehicleType?: string;
  cabinSafe: boolean;
  undercarriageSafe: boolean;
  cargoAreaSafe: boolean;
  floorClean: boolean;
  wallRightClean: boolean;
  wallLeftClean: boolean;
  ceilingClean: boolean;
  tarpCondition?: "clean" | "dirty" | "na";
  doorClean: boolean;
  rowRemarks?: string;
  qcName?: string;
  qaName?: string;
  notes?: string;
}

export interface UpdateArmadaCheckInput {
  goodsReceiptId?: string;
  lbmNo?: string;
  checkDate?: string;
  idType?: "KTP" | "SIM" | string;
  idNumber?: string;
  driverName?: string;
  birthPlace?: string;
  birthDate?: string;
  gender?: string;
  address?: string;
  religion?: string;
  maritalStatus?: string;
  idExpiry?: string;
  companyOrigin?: string;
  cargoDesc?: string;
  licensePlate?: string;
  vehicleType?: string;
  cabinSafe?: boolean;
  undercarriageSafe?: boolean;
  cargoAreaSafe?: boolean;
  floorClean?: boolean;
  wallRightClean?: boolean;
  wallLeftClean?: boolean;
  ceilingClean?: boolean;
  tarpCondition?: "clean" | "dirty" | "na";
  doorClean?: boolean;
  rowRemarks?: string;
  qcName?: string;
  qaName?: string;
  notes?: string;
}

// ─── PBD (QC-002-PBD Rev. 05) Types ──────────────────────────────────────────

export interface IncomingCheckItem {
  id: string;
  documentNo: string;
  documentCode: string;
  revisionCode: string;
  fairtradeStatus: "FAIRTRADE" | "NON FAIRTRADE" | string;
  certifications: string;
  goodsReceiptId?: string;
  lbmNo?: string;
  checkDate: string; // YYYY-MM-DD
  checkMonth: string; // YYYY-MM
  supplierId?: string;
  supplierName: string;
  deliveryNoteNo?: string;
  poNo?: string;
  productName: string;
  itemCode?: string;
  itemType?: "Barang Mentah" | "Barang Oven" | "Barang Jadi" | string;
  batchNo?: string;
  totalBags: number;
  sampleBags: number;
  grossWeight: number;
  netWeight: number;
  acceptedWeight: number;
  rejectedWeight: number;
  checkPackaging: boolean;
  checkShape: boolean;
  checkTaste: boolean;
  checkAroma: boolean;
  colorScore: number; // 1: light brown, 2: normal, 3: dark brown
  moistureContent?: number;
  brixValue?: number;
  checkSolubility: boolean;
  phValue?: number;
  checkPackageLabel: boolean;
  passRatePercent: number;
  inspectionDecision: "LOLOS" | "DITOLAK" | string;
  sugarCondition: string;
  colorAppearance?: string;
  aromaFlavor?: string;
  foreignMatterClean?: boolean;
  packagingCondition?: string;
  meshSize?: string;
  recommendedAction?: string;
  overallStatus: "passed" | "conditional" | "rejected";
  qcName?: string;
  qcDate?: string;
  qaName?: string;
  qaDate?: string;
  notes?: string;
  createdAt: string;
  createdBy?: string;
  updatedAt?: string;
  updatedBy?: string;
  documentStatus?: "draft" | "posted" | string;
  postedAt?: string;
  postedBy?: string;
}

export interface CreateIncomingCheckInput {
  fairtradeStatus?: string;
  certifications?: string;
  goodsReceiptId?: string;
  lbmNo?: string;
  checkDate: string;
  checkMonth?: string;
  supplierId?: string;
  supplierName: string;
  deliveryNoteNo?: string;
  poNo?: string;
  productName: string;
  itemCode?: string;
  itemType?: "Barang Mentah" | "Barang Oven" | "Barang Jadi" | string;
  batchNo?: string;
  totalBags?: number;
  sampleBags?: number;
  grossWeight?: number;
  netWeight?: number;
  acceptedWeight?: number;
  rejectedWeight?: number;
  checkPackaging?: boolean;
  checkShape?: boolean;
  checkTaste?: boolean;
  checkAroma?: boolean;
  colorScore?: number;
  moistureContent?: number;
  brixValue?: number;
  checkSolubility?: boolean;
  phValue?: number;
  checkPackageLabel?: boolean;
  passRatePercent?: number;
  inspectionDecision?: string;
  sugarCondition?: string;
  colorAppearance?: string;
  aromaFlavor?: string;
  packagingCondition?: string;
  meshSize?: string;
  recommendedAction?: string;
  qcName?: string;
  qaName?: string;
  notes?: string;
}

export interface UpdateIncomingCheckInput extends Partial<CreateIncomingCheckInput> {}

// ─── MNA (Sieving Monitoring Log) Interfaces ────────────────────────────────

export interface SievingMonitoringItem {
  id: string;
  documentNo: string;
  revisionCode: string;
  fairtradeStatus?: string;
  certifications?: string;
  machineNo: string;
  checkMonth: string;
  checkDate: string;
  category: "Mentah" | "Matang" | string;
  productionOrderId?: string;
  productionStepId?: string;
  requisitionId?: string;
  productId?: string;
  productName: string;
  batchNo: string;
  ovenDate?: string;
  meshSize: string;
  initialCondition: string;
  initialFindings?: string;
  initialAction?: string;
  initialPicName: string;
  initialQcName?: string;
  initialQcPassed: boolean;
  finalCondition: string;
  finalFindings?: string;
  finalAction?: string;
  finalPicName: string;
  finalQcName?: string;
  finalQcPassed: boolean;
  overallStatus: "passed" | "failed" | "action_required" | string;
  approvalStatus?: string;
  submittedBy?: string;
  submittedAt?: string;
  qcMonitoredBy?: string;
  qcMonitoredAt?: string;
  qcMonitoringNotes?: string;
  qaVerifiedBy?: string;
  qaVerifiedAt?: string;
  rejectionReason?: string;
  notes?: string;
  createdAt: string;
  createdBy?: string;
  updatedAt?: string;
  updatedBy?: string;
  documentStatus?: "draft" | "posted" | string;
  postedAt?: string;
  postedBy?: string;
}

export interface CreateSievingInput {
  revisionCode?: string;
  fairtradeStatus?: string;
  certifications?: string;
  machineNo: string;
  checkMonth?: string;
  checkDate: string;
  category?: string;
  productionOrderId?: string;
  productionStepId?: string;
  requisitionId?: string;
  productId?: string;
  productName: string;
  batchNo: string;
  ovenDate?: string;
  meshSize?: string;
  initialCondition?: string;
  initialFindings?: string;
  initialAction?: string;
  initialPicName: string;
  initialQcName?: string;
  initialQcPassed?: boolean;
  finalCondition?: string;
  finalFindings?: string;
  finalAction?: string;
  finalPicName: string;
  finalQcName?: string;
  finalQcPassed?: boolean;
  notes?: string;
}

export interface UpdateSievingInput {
  revisionCode?: string;
  fairtradeStatus?: string;
  certifications?: string;
  machineNo?: string;
  checkMonth?: string;
  checkDate?: string;
  category?: string;
  productionOrderId?: string;
  productionStepId?: string;
  requisitionId?: string;
  productId?: string;
  productName?: string;
  batchNo?: string;
  ovenDate?: string;
  meshSize?: string;
  initialCondition?: string;
  initialFindings?: string;
  initialAction?: string;
  initialPicName?: string;
  initialQcName?: string;
  initialQcPassed?: boolean;
  finalCondition?: string;
  finalFindings?: string;
  finalAction?: string;
  finalPicName?: string;
  finalQcName?: string;
  finalQcPassed?: boolean;
  overallStatus?: string;
  notes?: string;
}

// ─── CMT (Magnet Trap Log) Interfaces ───────────────────────────────────────

export interface MagnetTrapItem {
  id: string;
  documentNo: string;
  documentCode?: string;
  revisionCode?: string;
  checkMonth: string;
  checkDate: string;
  materialType?: string;
  room: string;
  machineNo: string;
  picResponsible: string;
  productionOrderId?: string;
  productionStepId?: string;
  batchNo?: string;
  isClean: boolean;
  gaussPoint1: number;
  gaussPoint2: number;
  gaussPoint3: number;
  gaussPoints?: number[];
  gaussAverage: number;
  minGaussThreshold?: number;
  unitOfMeasure?: string;
  isPowerSufficient: boolean;
  foreignMatterFound?: string;
  issues?: string;
  actionTaken?: string;
  picName: string;
  qcName?: string;
  qcPassed: boolean;
  qaVerifiedBy?: string;
  qaVerifiedAt?: string;
  approvalStatus?: "draft" | "pending_approval" | "approved" | "rejected" | string;
  submittedBy?: string;
  submittedByEmail?: string;
  submittedAt?: string;
  qcMonitoredAt?: string;
  qcMonitoringNotes?: string;
  rejectionReason?: string;
  monthlyVerificationId?: string;
  overallStatus?: string;
  notes?: string;
  documentStatus?: string;
  postedAt?: string;
  postedBy?: string;
  createdAt?: string;
  createdBy?: string;
  updatedAt?: string;
  updatedBy?: string;
}

export interface ApproveMagnetTrapInput {
  qcPassed?: boolean;
  actionTaken?: string;
  issues?: string;
  comments?: string;
}

export interface MagnetTrapActionResponse {
  log: MagnetTrapItem;
  approvalStatus: string;
  approvalRequest?: unknown;
}

export interface UnmonitoredLogSummary {
  id: string;
  documentNo: string;
  checkDate: string;
  room: string;
  machineNo: string;
  approvalStatus: string;
  picName: string;
}

export interface MagnetTrapMonthlyVerification {
  id: string;
  documentNo: string;
  checkMonth: string;
  room?: string;
  machineNo?: string;
  totalLogs: number;
  monitoredLogs: number;
  pendingLogs: number;
  rejectedLogs: number;
  warningLogs: number;
  minGauss: number;
  avgGauss: number;
  maxGauss: number;
  submittedWithWarning: boolean;
  unmonitoredCount: number;
  unmonitoredDocNos?: string[];
  approvalStatus: "draft" | "pending_approval" | "approved" | "rejected" | string;
  preparedBy?: string;
  preparedByEmail?: string;
  submittedAt?: string;
  verifiedBy?: string;
  verifiedAt?: string;
  rejectionReason?: string;
  notes?: string;
  documentStatus?: string;
  postedAt?: string;
  postedBy?: string;
  createdAt?: string;
  createdBy?: string;
  updatedAt?: string;
  updatedBy?: string;
}

export interface CreateMagnetTrapMonthlyInput {
  checkMonth: string;
  room?: string;
  machineNo?: string;
  notes?: string;
}

export interface MagnetTrapMonthlyPreview {
  checkMonth: string;
  room?: string;
  machineNo?: string;
  totalLogs: number;
  monitoredLogs: number;
  pendingLogs: number;
  rejectedLogs: number;
  warningLogs: number;
  minGauss: number;
  avgGauss: number;
  maxGauss: number;
  unmonitoredLogs: UnmonitoredLogSummary[];
  logs: MagnetTrapItem[];
}

export interface MagnetTrapMonthlyDetail {
  verification: MagnetTrapMonthlyVerification;
  logs: MagnetTrapItem[];
  unmonitoredLogs: UnmonitoredLogSummary[];
}

export interface SubmitMagnetTrapMonthlyResult {
  requiresConfirmation: boolean;
  warningMessage?: string;
  monitoredCount: number;
  unmonitoredCount: number;
  unmonitoredLogs?: UnmonitoredLogSummary[];
  verification?: MagnetTrapMonthlyVerification;
  approvalRequest?: unknown;
}

export interface CreateMagnetTrapInput {
  checkMonth?: string;
  checkDate: string;
  room?: string;
  machineNo: string;
  picResponsible: string;
  productionOrderId?: string;
  productionStepId?: string;
  batchNo?: string;
  isClean?: boolean;
  gaussPoint1?: number;
  gaussPoint2?: number;
  gaussPoint3?: number;
  gaussPoints?: number[];
  foreignMatterFound?: string;
  issues?: string;
  actionTaken?: string;
  picName: string;
  qcName?: string;
  qcPassed?: boolean;
  qaVerifiedBy?: string;
  notes?: string;
}

export interface UpdateMagnetTrapInput {
  checkMonth?: string;
  checkDate?: string;
  room?: string;
  machineNo?: string;
  picResponsible?: string;
  productionOrderId?: string;
  productionStepId?: string;
  batchNo?: string;
  isClean?: boolean;
  gaussPoint1?: number;
  gaussPoint2?: number;
  gaussPoint3?: number;
  gaussPoints?: number[];
  foreignMatterFound?: string;
  issues?: string;
  actionTaken?: string;
  picName?: string;
  qcName?: string;
  qcPassed?: boolean;
  qaVerifiedBy?: string;
  overallStatus?: string;
  notes?: string;
}

// ─── MNM / MNB / MBB (Mesh & Equipment Bolt Monitoring Log) Interfaces ─────

export interface MeshBoltMonitoringItem {
  id: string;
  documentNo: string;
  documentCode?: string;
  revisionCode?: string;
  fairtradeStatus?: string;
  formType?: string; // MNM, MNB, MBB
  stageCategory?: string; // mentah, matang, gula_cair, brontol
  checkMonth: string;
  checkDate: string;
  room: string;
  machineNo: string;
  meshSize?: string;
  boltLocationNotes?: string;
  picResponsible: string;
  productionOrderId?: string;
  productionStepId?: string;
  batchNo?: string;
  initialBoltCount: number;
  initialIsComplete: boolean;
  initialIsTight: boolean;
  initialCondition: string;
  initialFindings?: string;
  initialAction?: string;
  initialPicName: string;
  initialQcName?: string;
  finalBoltCount: number;
  finalIsComplete: boolean;
  finalIsTight: boolean;
  isCountMatched: boolean;
  finalFindings?: string;
  finalAction?: string;
  finalPicName: string;
  finalQcName?: string;
  qaVerifiedBy?: string;
  qaVerifiedAt?: string;
  overallStatus: "passed" | "hazard_alert" | string;
  approvalStatus?: string;
  submittedBy?: string;
  submittedAt?: string;
  qcMonitoredBy?: string;
  qcMonitoredAt?: string;
  qcMonitoringNotes?: string;
  rejectionReason?: string;
  notes?: string;
  createdAt: string;
  createdBy?: string;
  updatedAt?: string;
  updatedBy?: string;
  documentStatus?: "draft" | "posted" | string;
  postedAt?: string;
  postedBy?: string;
}

export interface CreateMeshBoltInput {
  documentCode?: string;
  revisionCode?: string;
  fairtradeStatus?: string;
  formType?: string;
  stageCategory?: string;
  checkMonth?: string;
  checkDate: string;
  room?: string;
  machineNo?: string;
  meshSize?: string;
  boltLocationNotes?: string;
  picResponsible: string;
  productionOrderId?: string;
  productionStepId?: string;
  batchNo?: string;
  initialBoltCount?: number;
  initialIsComplete?: boolean;
  initialIsTight?: boolean;
  initialCondition?: string;
  initialFindings?: string;
  initialAction?: string;
  initialPicName: string;
  initialQcName?: string;
  finalBoltCount?: number;
  finalIsComplete?: boolean;
  finalIsTight?: boolean;
  finalCondition?: string;
  finalFindings?: string;
  finalAction?: string;
  finalPicName: string;
  finalQcName?: string;
  qaVerifiedBy?: string;
  notes?: string;
}

export interface UpdateMeshBoltInput {
  documentCode?: string;
  revisionCode?: string;
  fairtradeStatus?: string;
  formType?: string;
  stageCategory?: string;
  checkMonth?: string;
  checkDate?: string;
  room?: string;
  machineNo?: string;
  meshSize?: string;
  boltLocationNotes?: string;
  picResponsible?: string;
  productionOrderId?: string;
  productionStepId?: string;
  batchNo?: string;
  initialBoltCount?: number;
  initialIsComplete?: boolean;
  initialIsTight?: boolean;
  initialCondition?: string;
  initialFindings?: string;
  initialAction?: string;
  initialPicName?: string;
  initialQcName?: string;
  finalBoltCount?: number;
  finalIsComplete?: boolean;
  finalIsTight?: boolean;
  finalCondition?: string;
  finalFindings?: string;
  finalAction?: string;
  finalPicName?: string;
  finalQcName?: string;
  qaVerifiedBy?: string;
  overallStatus?: string;
  notes?: string;
}

// ─── MNP / MMV (Filter Mesh Monitoring Log) Interfaces ──────────────────────

export interface FilterMeshMonitoringItem {
  id: string;
  documentNo: string;
  documentCode: string; // QC-045-MNP, QC-045-MMV
  revisionCode?: string;
  fairtradeStatus?: string;
  formType?: string;
  category: string; // gula_cair, vco
  location: string; // Ruang Gula Cair, Ruang VCO
  machineNo?: string;
  checkMonth: string;
  checkDate: string;
  dayOfWeek?: string;
  productName: string;
  productCode?: string;
  batchNo?: string;
  meshSize: string;
  picResponsible: string;
  initialCondition: string;
  initialFindings?: string;
  initialAction?: string;
  initialPicName: string;
  initialQcName?: string;
  initialQcPassed?: boolean;
  finalCondition: string;
  finalFindings?: string;
  finalAction?: string;
  finalPicName: string;
  finalQcName?: string;
  finalQcPassed?: boolean;
  qaVerifiedBy?: string;
  overallStatus: "passed" | "action_required" | string;
  notes?: string;
  createdAt: string;
  createdBy?: string;
  updatedAt?: string;
  updatedBy?: string;
  documentStatus?: "draft" | "posted" | string;
  postedAt?: string;
  postedBy?: string;
}

export interface CreateFilterMeshInput {
  documentCode?: string;
  revisionCode?: string;
  fairtradeStatus?: string;
  formType?: string;
  category?: string;
  location?: string;
  machineNo?: string;
  checkMonth?: string;
  checkDate: string;
  dayOfWeek?: string;
  productName?: string;
  productCode?: string;
  batchNo?: string;
  meshSize: string;
  picResponsible: string;
  initialCondition?: string;
  initialFindings?: string;
  initialAction?: string;
  initialPicName: string;
  initialQcName?: string;
  initialQcPassed?: boolean;
  finalCondition?: string;
  finalFindings?: string;
  finalAction?: string;
  finalPicName: string;
  finalQcName?: string;
  finalQcPassed?: boolean;
  qaVerifiedBy?: string;
  overallStatus?: string;
  notes?: string;
}

export interface UpdateFilterMeshInput {
  documentCode?: string;
  formType?: string;
  category?: string;
  location?: string;
  machineNo?: string;
  checkMonth?: string;
  checkDate?: string;
  dayOfWeek?: string;
  productName?: string;
  productCode?: string;
  batchNo?: string;
  meshSize?: string;
  picResponsible?: string;
  initialCondition?: string;
  initialFindings?: string;
  initialAction?: string;
  initialPicName?: string;
  initialQcName?: string;
  initialQcPassed?: boolean;
  finalCondition?: string;
  finalFindings?: string;
  finalAction?: string;
  finalPicName?: string;
  finalQcName?: string;
  finalQcPassed?: boolean;
  qaVerifiedBy?: string;
  overallStatus?: string;
  notes?: string;
}

// ─── MPB (Brontol Blade Monitoring Log) Interfaces ──────────────────────────

export interface BrontolBladeMonitoringItem {
  id: string;
  documentNo: string;
  documentCode: string; // QC-055-MPB
  revisionCode?: string;
  fairtradeStatus?: string;
  checkMonth: string;
  checkDate: string;
  dayOfWeek?: string;
  location: string;
  machineNo?: string;
  picResponsible: string;
  productName: string;
  productCode?: string;
  initialCondition: string; // Baik, Gompal, Tumpul, Retak
  initialBladeCondition?: string;
  initialHasCrack?: boolean;
  initialFindings?: string;
  initialAction?: string;
  initialPicName: string;
  initialQcName?: string;
  finalCondition: string;
  finalBladeCondition?: string;
  finalHasCrack?: boolean;
  finalFindings?: string;
  finalAction?: string;
  finalPicName: string;
  finalQcName?: string;
  qaVerifiedBy?: string;
  overallStatus: "passed" | "hazard_alert" | string;
  approvalStatus?: string;
  submittedBy?: string;
  submittedAt?: string;
  qcMonitoredBy?: string;
  qcMonitoredAt?: string;
  qcMonitoringNotes?: string;
  rejectionReason?: string;
  notes?: string;
  createdAt: string;
  createdBy?: string;
  updatedAt?: string;
  updatedBy?: string;
  documentStatus?: "draft" | "posted" | string;
  postedAt?: string;
  postedBy?: string;
}

export interface CreateBrontolBladeInput {
  documentCode?: string;
  checkMonth?: string;
  checkDate: string;
  dayOfWeek?: string;
  location?: string;
  machineNo?: string;
  picResponsible: string;
  productName?: string;
  productCode?: string;
  initialCondition?: string;
  initialBladeCondition?: string;
  initialHasCrack?: boolean;
  initialFindings?: string;
  initialAction?: string;
  initialPicName: string;
  initialQcName?: string;
  finalCondition?: string;
  finalBladeCondition?: string;
  finalHasCrack?: boolean;
  finalFindings?: string;
  finalAction?: string;
  finalPicName: string;
  finalQcName?: string;
  qaVerifiedBy?: string;
  overallStatus?: string;
  notes?: string;
}

export interface UpdateBrontolBladeInput {
  documentCode?: string;
  checkMonth?: string;
  checkDate?: string;
  dayOfWeek?: string;
  location?: string;
  machineNo?: string;
  picResponsible?: string;
  productName?: string;
  productCode?: string;
  initialCondition?: string;
  initialBladeCondition?: string;
  initialHasCrack?: boolean;
  initialFindings?: string;
  initialAction?: string;
  initialPicName?: string;
  initialQcName?: string;
  finalCondition?: string;
  finalBladeCondition?: string;
  finalHasCrack?: boolean;
  finalFindings?: string;
  finalAction?: string;
  finalPicName?: string;
  finalQcName?: string;
  qaVerifiedBy?: string;
  overallStatus?: string;
  notes?: string;
}

// ─── MNO (Oven Monitoring Log) Interfaces ───────────────────────────────────

export interface OvenMonitoringItem {
  id: string;
  documentNo: string;
  revisionCode: string;
  fairtradeStatus?: string;
  certifications?: string;
  checkMonth: string;
  checkDate: string;
  ovenNo: string;
  productionOrderId?: string;
  productionStepId?: string;
  batchNo: string;
  productName: string;
  initialTemperature: number;
  initialTime: string;
  initialMoisture: number;
  stabilizedTime: string;
  processTemperature: number;
  processMoisture1?: number;
  processMoisture2?: number;
  processMoisture3?: number;
  processMoisture4?: number;
  finalTemperature: number;
  finalTime: string;
  finalMoisture: number;
  isTargetMoistureReached: boolean;
  issues?: string;
  actionTaken?: string;
  picName: string;
  qcVerifierName?: string;
  qcPassed: boolean;
  overallStatus: "passed" | "failed" | "re_oven" | string;
  notes?: string;
  createdAt: string;
  createdBy?: string;
  updatedAt?: string;
  updatedBy?: string;
  documentStatus?: "draft" | "posted" | string;
  postedAt?: string;
  postedBy?: string;
}

export interface CreateOvenMonitoringInput {
  revisionCode?: string;
  fairtradeStatus?: string;
  certifications?: string;
  checkMonth?: string;
  checkDate: string;
  ovenNo: string;
  productionOrderId?: string;
  productionStepId?: string;
  batchNo: string;
  productName: string;
  initialTemperature: number;
  initialTime: string;
  initialMoisture: number;
  stabilizedTime: string;
  processTemperature: number;
  processMoisture1?: number;
  processMoisture2?: number;
  processMoisture3?: number;
  processMoisture4?: number;
  finalTemperature: number;
  finalTime: string;
  finalMoisture: number;
  issues?: string;
  actionTaken?: string;
  picName: string;
  qcVerifierName?: string;
  qcPassed?: boolean;
  notes?: string;
}

export interface UpdateOvenMonitoringInput {
  revisionCode?: string;
  fairtradeStatus?: string;
  certifications?: string;
  checkMonth?: string;
  checkDate?: string;
  ovenNo?: string;
  productionOrderId?: string;
  productionStepId?: string;
  batchNo?: string;
  productName?: string;
  initialTemperature?: number;
  initialTime?: string;
  initialMoisture?: number;
  stabilizedTime?: string;
  processTemperature?: number;
  processMoisture1?: number;
  processMoisture2?: number;
  processMoisture3?: number;
  processMoisture4?: number;
  finalTemperature?: number;
  finalTime?: string;
  finalMoisture?: number;
  issues?: string;
  actionTaken?: string;
  picName?: string;
  qcVerifierName?: string;
  qcPassed?: boolean;
  overallStatus?: string;
  notes?: string;
}

// ─── MNJ (Needle Monitoring Log) Interfaces ─────────────────────────────────

export interface NeedleMonitoringItem {
  id: string;
  documentNo: string;
  documentCode?: string;
  revisionCode: string;
  fairtradeStatus?: string;
  checkMonth: string;
  checkDate: string;
  sewingMachineNo: string;
  picResponsible: string;
  initialIsPresent: boolean;
  initialCondition: string;
  initialAnalysis?: string;
  initialAction?: string;
  finalIsPresent: boolean;
  finalCondition: string;
  finalAnalysis?: string;
  finalAction?: string;
  needleStockInRoom: number;
  picName: string;
  qcVerifierName?: string;
  overallStatus: "passed" | "hazard_alert" | string;
  approvalStatus?: string;
  submittedBy?: string;
  submittedAt?: string;
  qcMonitoredBy?: string;
  qcMonitoredAt?: string;
  qcMonitoringNotes?: string;
  rejectionReason?: string;
  notes?: string;
  createdAt: string;
  createdBy?: string;
  updatedAt?: string;
  updatedBy?: string;
  documentStatus?: "draft" | "posted" | string;
  postedAt?: string;
  postedBy?: string;
}

export interface CreateNeedleInput {
  documentCode?: string;
  revisionCode?: string;
  fairtradeStatus?: string;
  checkMonth?: string;
  checkDate: string;
  sewingMachineNo: string;
  picResponsible: string;
  initialIsPresent?: boolean;
  initialCondition?: string;
  initialAnalysis?: string;
  initialAction?: string;
  finalIsPresent?: boolean;
  finalCondition?: string;
  finalAnalysis?: string;
  finalAction?: string;
  needleStockInRoom: number;
  picName: string;
  qcVerifierName?: string;
  notes?: string;
}

export interface UpdateNeedleInput {
  checkMonth?: string;
  checkDate?: string;
  sewingMachineNo?: string;
  picResponsible?: string;
  initialIsPresent?: boolean;
  initialCondition?: string;
  initialAnalysis?: string;
  initialAction?: string;
  finalIsPresent?: boolean;
  finalCondition?: string;
  finalAnalysis?: string;
  finalAction?: string;
  needleStockInRoom?: number;
  picName?: string;
  qcVerifierName?: string;
  overallStatus?: string;
  notes?: string;
}

// ─── MNG (Scissor Monitoring Log) Interfaces ────────────────────────────────

export interface ScissorMonitoringItem {
  id: string;
  documentNo: string;
  documentCode?: string;
  revisionCode: string;
  fairtradeStatus?: string;
  checkMonth: string;
  checkDate: string;
  location: string;
  picResponsible: string;
  initialCount: number;
  initialCondition: string;
  initialAnalysis?: string;
  initialAction?: string;
  finalCount: number;
  finalCondition: string;
  finalAnalysis?: string;
  finalAction?: string;
  isCountMatched: boolean;
  picName: string;
  qcVerifierName?: string;
  overallStatus: "passed" | "hazard_alert" | string;
  approvalStatus?: string;
  submittedBy?: string;
  submittedAt?: string;
  qcMonitoredBy?: string;
  qcMonitoredAt?: string;
  qcMonitoringNotes?: string;
  rejectionReason?: string;
  notes?: string;
  createdAt: string;
  createdBy?: string;
  updatedAt?: string;
  updatedBy?: string;
  documentStatus?: "draft" | "posted" | string;
  postedAt?: string;
  postedBy?: string;
}

export interface CreateScissorInput {
  documentCode?: string;
  revisionCode?: string;
  fairtradeStatus?: string;
  checkMonth?: string;
  checkDate: string;
  location?: string;
  picResponsible: string;
  initialCount: number;
  initialCondition?: string;
  initialAnalysis?: string;
  initialAction?: string;
  finalCount: number;
  finalCondition?: string;
  finalAnalysis?: string;
  finalAction?: string;
  picName: string;
  qcVerifierName?: string;
  notes?: string;
}

export interface UpdateScissorInput {
  checkMonth?: string;
  checkDate?: string;
  location?: string;
  picResponsible?: string;
  initialCount?: number;
  initialCondition?: string;
  initialAnalysis?: string;
  initialAction?: string;
  finalCount?: number;
  finalCondition?: string;
  finalAnalysis?: string;
  finalAction?: string;
  picName?: string;
  qcVerifierName?: string;
  overallStatus?: string;
  notes?: string;
}

// ─── CPP (Metal Detector Cleaning Log) Interfaces ───────────────────────────

export interface MetalCleaningItem {
  id: string;
  documentNo: string;
  checkMonth: string;
  checkDate: string;
  machineNo: string;
  location: string;
  cleaningType: string;
  sensorCleanliness: string;
  beltCleanliness: string;
  rejectBinCleanliness: string;
  physicalCondition: string;
  startTime: string;
  endTime: string;
  totalHours: number;
  operatorName: string;
  qcInspectorName?: string;
  overallStatus: "passed" | "needs_cleaning" | "maintenance" | "finding" | string;
  notes?: string;
  createdAt: string;
  createdBy?: string;
  updatedAt?: string;
  updatedBy?: string;
  documentStatus?: "draft" | "posted" | string;
  postedAt?: string;
  postedBy?: string;
  // Form PRO-007-CPP Revisi 01 (Catatan Pemakaian dan Pembersihan Alat)
  documentCode?: string;
  revisionCode?: string;
  equipmentName?: string; // Metal Detector | X-Ray
  productName?: string;
  batchNo?: string;
  customerName?: string;
  quantity?: string;
  finding?: string;
  analysisResult?: string;
  correctiveAction?: string;
  cleaningStartTime?: string;
  cleaningEndTime?: string;
  fairtradeStatus?: string;
  qaVerifiedBy?: string;
  qaVerifiedDate?: string;
}

/** Field tambahan Form PRO-007-CPP Revisi 01 */
export interface CPPFormFields {
  equipmentName?: string;
  fairtradeStatus?: string;
  productName?: string;
  batchNo?: string;
  customerName?: string;
  quantity?: string;
  finding?: string;
  analysisResult?: string;
  correctiveAction?: string;
  cleaningStartTime?: string;
  cleaningEndTime?: string;
  qaVerifiedBy?: string;
  qaVerifiedDate?: string;
}

export interface CreateMetalCleaningInput extends CPPFormFields {
  checkMonth?: string;
  checkDate: string;
  machineNo?: string;
  location?: string;
  cleaningType?: string;
  sensorCleanliness?: string;
  beltCleanliness?: string;
  rejectBinCleanliness?: string;
  physicalCondition?: string;
  startTime: string;
  endTime: string;
  totalHours?: number;
  operatorName: string;
  qcInspectorName?: string;
  notes?: string;
}

export interface UpdateMetalCleaningInput extends CPPFormFields {
  checkMonth?: string;
  checkDate?: string;
  machineNo?: string;
  location?: string;
  cleaningType?: string;
  sensorCleanliness?: string;
  beltCleanliness?: string;
  rejectBinCleanliness?: string;
  physicalCondition?: string;
  startTime?: string;
  endTime?: string;
  totalHours?: number;
  operatorName?: string;
  qcInspectorName?: string;
  overallStatus?: string;
  notes?: string;
}

// ─── VMD (Metal Detector Verification Log) Interfaces ───────────────────────

export interface MetalVerificationItem {
  id: string;
  documentNo: string;
  documentCode?: string;
  revisionCode: string;
  fairtradeStatus?: string;
  checkMonth: string;
  checkDate: string;
  productType: "gula_semut" | "gula_cair" | string;
  location: string;
  batchNo?: string;
  packageCategory: string;
  monitoringRound: number;
  checkTime: string;

  feTestPieceSize: string;
  feAlarmTriggered: boolean;
  feConveyorStopped: boolean;
  fePassed: boolean;

  nonFeTestPieceSize: string;
  nonFeAlarmTriggered: boolean;
  nonFeConveyorStopped: boolean;
  nonFePassed: boolean;

  ssTestPieceSize: string;
  ssAlarmTriggered: boolean;
  ssConveyorStopped: boolean;
  ssPassed: boolean;

  isAllPiecesPassed: boolean;
  correctiveAction?: string;
  picName: string;
  qcVerifierName?: string;
  qaVerifiedBy?: string;
  qaVerifiedDate?: string;
  overallStatus: "passed" | "failed" | string;
  notes?: string;
  createdAt: string;
  createdBy?: string;
  updatedAt?: string;
  updatedBy?: string;
  documentStatus?: "draft" | "posted" | string;
  postedAt?: string;
  postedBy?: string;
}

export interface CreateMetalVerificationInput {
  fairtradeStatus?: string;
  checkMonth?: string;
  checkDate: string;
  productType?: string;
  location?: string;
  batchNo?: string;
  packageCategory?: string;
  monitoringRound?: number;
  checkTime: string;

  feTestPieceSize?: string;
  feAlarmTriggered?: boolean;
  feConveyorStopped?: boolean;

  nonFeTestPieceSize?: string;
  nonFeAlarmTriggered?: boolean;
  nonFeConveyorStopped?: boolean;

  ssTestPieceSize?: string;
  ssAlarmTriggered?: boolean;
  ssConveyorStopped?: boolean;

  correctiveAction?: string;
  picName: string;
  qcVerifierName?: string;
  notes?: string;
}

export interface UpdateMetalVerificationInput {
  checkMonth?: string;
  checkDate?: string;
  productType?: string;
  location?: string;
  batchNo?: string;
  packageCategory?: string;
  monitoringRound?: number;
  checkTime?: string;

  feTestPieceSize?: string;
  feAlarmTriggered?: boolean;
  feConveyorStopped?: boolean;

  nonFeTestPieceSize?: string;
  nonFeAlarmTriggered?: boolean;
  nonFeConveyorStopped?: boolean;

  ssTestPieceSize?: string;
  ssAlarmTriggered?: boolean;
  ssConveyorStopped?: boolean;

  correctiveAction?: string;
  picName?: string;
  qcVerifierName?: string;
  overallStatus?: string;
  notes?: string;
}

// ─── PJD (Finished Goods Inspection Log) Interfaces ─────────────────────────

export interface FinishedGoodsInspectionItem {
  id: string;
  documentNo: string;
  documentCode?: string;
  revisionCode: string;
  fairtradeStatus?: string;
  certifications?: string;
  checkMonth: string;
  checkDate: string;
  productName: string;
  batchNo: string;
  rawMaterialCode?: string;
  productionOrderId?: string;

  primaryPackaging: string;
  secondaryPackaging: string;
  netWeight: number;
  grossWeight: number;

  appearanceShape: string;
  aroma: string;
  colorScore: number;
  colorDescription?: string;
  taste: string;

  isFreeForeignMatter: boolean;
  foreignMatterNotes?: string;
  moistureContent: number;
  isMoistureStandard: boolean;

  inspectionDecision: "lolos" | "ditolak" | string;
  notes?: string;
  qcPersonnelName: string;
  qaVerifiedBy?: string;
  qaVerifiedDate?: string;
  createdAt: string;
  createdBy?: string;
  updatedAt?: string;
  updatedBy?: string;
  documentStatus?: "draft" | "posted" | string;
  postedAt?: string;
  postedBy?: string;
}

export interface CreateFinishedGoodsInput {
  revisionCode?: string;
  fairtradeStatus?: string;
  certifications?: string;
  checkMonth?: string;
  checkDate: string;
  productName: string;
  batchNo: string;
  rawMaterialCode?: string;
  productionOrderId?: string;

  primaryPackaging?: string;
  secondaryPackaging?: string;
  netWeight: number;
  grossWeight: number;

  appearanceShape?: string;
  aroma?: string;
  colorScore: number;
  colorDescription?: string;
  taste?: string;

  isFreeForeignMatter?: boolean;
  foreignMatterNotes?: string;
  moistureContent: number;

  inspectionDecision?: string;
  notes?: string;
  qcPersonnelName: string;
  qaVerifiedBy?: string;
}

export interface UpdateFinishedGoodsInput {
  revisionCode?: string;
  fairtradeStatus?: string;
  certifications?: string;
  checkMonth?: string;
  checkDate?: string;
  productName?: string;
  batchNo?: string;
  rawMaterialCode?: string;
  productionOrderId?: string;

  primaryPackaging?: string;
  secondaryPackaging?: string;
  netWeight?: number;
  grossWeight?: number;

  appearanceShape?: string;
  aroma?: string;
  colorScore?: number;
  colorDescription?: string;
  taste?: string;

  isFreeForeignMatter?: boolean;
  foreignMatterNotes?: string;
  moistureContent?: number;

  inspectionDecision?: string;
  notes?: string;
  qcPersonnelName?: string;
  qaVerifiedBy?: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// PLK: Packaging Label Check Types (Form QC-016-PLK. 01 Revisi 01)
// ─────────────────────────────────────────────────────────────────────────────

export interface PackagingLabelCheckLineItem {
  id?: string;
  logId?: string;
  itemNo: number;
  itemCheckDate?: string;
  itemName: string;
  itemCode?: string;
  batchNo: string;
  buyerName?: string;
  productionDate?: string;
  expiredDate?: string;
  originCountry?: string;
  weightLabel?: string;
  packagingType?: string;
  stickerNo?: string;
  allergenInfo?: string;
  isProductNameMatch?: boolean;
  isBatchMatch: boolean;
  isProductionDateMatch?: boolean;
  isExpiryMatch: boolean;
  isOriginCountryMatch?: boolean;
  isWeightMatch?: boolean;
  isPackagingMatch?: boolean;
  isStickerNoMatch?: boolean;
  isAllergenInfoMatch?: boolean;
  isLineCheckPassed?: boolean;
  isCertLogoMatch?: boolean;
  isPrintQualityGood?: boolean;
  isPositionAligned?: boolean;
  inspectedQty?: number;
  passedQty?: number;
  rejectedQty?: number;
  itemDecision: "lolos" | "ditolak" | string;
  correctiveAction?: string;
  qcPicName?: string;
  notes?: string;
}

export interface PackagingLabelCheckItem {
  id: string;
  documentNo: string;
  documentCode?: string;
  revisionCode?: string;
  checkDate: string;
  checkMonth: string;
  handoverReportId?: string;
  handoverReportNo?: string;
  batchNo?: string;
  fairtradeStatus: string;
  certification: string;
  qcInspectorName: string;
  qcInspectorSignDate?: string;
  qcSupervisorName?: string;
  qcSupervisorSignDate?: string;
  overallDecision: "lolos" | "ditolak" | string;
  notes?: string;
  items?: PackagingLabelCheckLineItem[];
  createdAt: string;
  createdBy?: string;
  updatedAt: string;
  updatedBy?: string;
  documentStatus?: "draft" | "posted" | string;
  postedAt?: string;
  postedBy?: string;
}

export interface CreatePackagingLabelCheckInput {
  checkDate: string;
  checkMonth?: string;
  handoverReportId?: string;
  handoverReportNo?: string;
  batchNo?: string;
  fairtradeStatus?: string;
  certification?: string;
  qcInspectorName: string;
  qcInspectorSignDate?: string;
  qcSupervisorName?: string;
  qcSupervisorSignDate?: string;
  overallDecision?: string;
  notes?: string;
  items: PackagingLabelCheckLineItem[];
}

export interface UpdatePackagingLabelCheckInput extends Partial<CreatePackagingLabelCheckInput> {}

// ─────────────────────────────────────────────────────────────────────────────
// CCO: Container Checklist Types (Form QC-008-CCO.02)
// ─────────────────────────────────────────────────────────────────────────────

export interface ContainerChecklistItem {
  id: string;
  documentNo: string;
  checkDate: string;
  checkMonth: string;

  idCardType: "KTP" | "SIM" | string;
  idCardNumber: string;
  driverName: string;
  birthDetails?: string;
  gender?: string;
  address?: string;
  religion?: string;
  maritalStatus?: string;
  cardValidity?: string;
  transporterCompany: string;
  vehicleLicensePlate: string;

  containerName: string;
  containerNumber: string;
  containerSize: "20ft" | "40ft" | "40ft HC" | string;
  sealNumber: string;
  shippingInstructionNo?: string;
  eirNumber?: string;
  erNumber?: string;

  cabinAreaStatus: "aman" | "mencurigakan" | string;
  underVehicleStatus: "aman" | "mencurigakan" | string;
  insideContainerStatus: "aman" | "mencurigakan" | string;
  suspiciousNotes?: string;

  floorCleanliness: "bersih" | "kotor" | string;
  rightWallCleanliness: "bersih" | "kotor" | string;
  leftWallCleanliness: "bersih" | "kotor" | string;
  roofCleanliness: "bersih" | "kotor" | string;
  doorCleanliness: "bersih" | "kotor" | string;
  tarpCleanliness?: "bersih" | "kotor" | "na" | string;
  cleanlinessNotes?: string;

  floorHoleStatus: "rapat" | "bocor" | string;
  rightWallHoleStatus: "rapat" | "bocor" | string;
  leftWallHoleStatus: "rapat" | "bocor" | string;
  roofHoleStatus: "rapat" | "bocor" | string;
  doorHoleStatus: "rapat" | "bocor" | string;
  holeNotes?: string;

  sealTime?: string;
  capTime?: string;
  departureTime?: string;
  palletDetails?: string;
  shipmentDestination: string;

  inspectorQc: string;
  qcSignDate?: string;
  verifierQa: string;
  qaSignDate?: string;
  overallDecision: "lolos" | "ditolak" | string;
  notes?: string;
  createdAt: string;
  createdBy?: string;
  updatedAt: string;
  updatedBy?: string;
  documentStatus?: "draft" | "posted" | string;
  postedAt?: string;
  postedBy?: string;
}

export interface CreateContainerChecklistInput {
  checkDate: string;
  checkMonth?: string;

  idCardType: string;
  idCardNumber: string;
  driverName: string;
  birthDetails?: string;
  gender?: string;
  address?: string;
  religion?: string;
  maritalStatus?: string;
  cardValidity?: string;
  transporterCompany: string;
  vehicleLicensePlate: string;

  containerName: string;
  containerNumber: string;
  containerSize: string;
  sealNumber: string;
  shippingInstructionNo?: string;
  eirNumber?: string;
  erNumber?: string;

  cabinAreaStatus: string;
  underVehicleStatus: string;
  insideContainerStatus: string;
  suspiciousNotes?: string;

  floorCleanliness: string;
  rightWallCleanliness: string;
  leftWallCleanliness: string;
  roofCleanliness: string;
  doorCleanliness: string;
  tarpCleanliness?: string;
  cleanlinessNotes?: string;

  floorHoleStatus: string;
  rightWallHoleStatus: string;
  leftWallHoleStatus: string;
  roofHoleStatus: string;
  doorHoleStatus: string;
  holeNotes?: string;

  sealTime?: string;
  capTime?: string;
  departureTime?: string;
  palletDetails?: string;
  shipmentDestination: string;

  inspectorQc: string;
  qcSignDate?: string;
  verifierQa: string;
  qaSignDate?: string;
  overallDecision?: string;
  notes?: string;
}

export interface UpdateContainerChecklistInput {
  checkDate?: string;
  checkMonth?: string;

  idCardType?: string;
  idCardNumber?: string;
  driverName?: string;
  birthDetails?: string;
  gender?: string;
  address?: string;
  religion?: string;
  maritalStatus?: string;
  cardValidity?: string;
  transporterCompany?: string;
  vehicleLicensePlate?: string;

  containerName?: string;
  containerNumber?: string;
  containerSize?: string;
  sealNumber?: string;
  shippingInstructionNo?: string;
  eirNumber?: string;
  erNumber?: string;

  cabinAreaStatus?: string;
  underVehicleStatus?: string;
  insideContainerStatus?: string;
  suspiciousNotes?: string;

  floorCleanliness?: string;
  rightWallCleanliness?: string;
  leftWallCleanliness?: string;
  roofCleanliness?: string;
  doorCleanliness?: string;
  tarpCleanliness?: string;
  cleanlinessNotes?: string;

  floorHoleStatus?: string;
  rightWallHoleStatus?: string;
  leftWallHoleStatus?: string;
  roofHoleStatus?: string;
  doorHoleStatus?: string;
  holeNotes?: string;

  sealTime?: string;
  capTime?: string;
  departureTime?: string;
  palletDetails?: string;
  shipmentDestination?: string;

  inspectorQc?: string;
  qcSignDate?: string;
  verifierQa?: string;
  qaSignDate?: string;
  overallDecision?: string;
  notes?: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// Brontol & Reject Return Types (Form REP-013-KSB)
// ─────────────────────────────────────────────────────────────────────────────

export interface RejectReturnItem {
  id: string;
  brontolReportId: string;
  returnNo: string;
  documentCode: string;
  returnDate: string;
  supplierId?: string;
  supplierName: string;
  poNo?: string;
  goodsReceiptNo?: string;
  deliveryNoteNo?: string;
  productName: string;
  productCode?: string;
  batchNo: string;
  returnQuantity: number;
  unit: string;
  unitPrice?: number;
  estimatedValue?: number;
  returnReason: string;
  courierName?: string;
  vehicleNumber?: string;
  driverName?: string;
  preparedBy: string;
  approvedBy?: string;
  receivedBySupplier?: string;
  shippedDate?: string;
  completedDate?: string;
  status: "pending_pickup" | "shipped" | "completed" | "cancelled";
  notes?: string;
  createdAt: string;
  createdBy?: string;
  updatedAt: string;
  updatedBy?: string;
  documentStatus?: "draft" | "posted" | string;
  postedAt?: string;
  postedBy?: string;
}

export interface BrontolReportItem {
  id: string;
  reportNo: string;
  documentCode: string;
  reportDate: string;
  reportMonth: string;
  sourceStage:
    | "incoming_raw_material"
    | "incoming_packaging"
    | "sieving"
    | "magnet_trap"
    | "mesh_bolt"
    | "oven"
    | "metal_detector"
    | "finished_goods"
    | "label_packaging"
    | "production_step"
    | "manual";
  sourceInspectionId?: string;
  sourceInspectionNo?: string;
  productionOrderId?: string;
  orderNumber?: string;
  productId?: string;
  productName: string;
  productCode?: string;
  batchNo: string;
  materialType: "BM" | "BO" | "BK" | "FG" | "WIP" | string;
  supplierId?: string;
  supplierName?: string;
  machineNo?: string;
  meshSize?: string;
  quantity: number;
  unit: string;
  defectReason: string;
  actionDisposition: "return_to_supplier" | "rework" | "re_oven" | "disposal" | "hold" | string;
  operatorName?: string;
  qcInspectorName?: string;
  status: "recorded" | "returned" | "reprocessed" | "disposed" | "closed" | string;
  notes?: string;
  isReturn: boolean;
  returnReport?: RejectReturnItem;
  createdAt: string;
  createdBy?: string;
  updatedAt: string;
  updatedBy?: string;
  documentStatus?: "draft" | "posted" | string;
  postedAt?: string;
  postedBy?: string;
}

export interface CreateBrontolReportInput {
  reportDate: string;
  sourceStage: string;
  sourceInspectionId?: string;
  sourceInspectionNo?: string;
  productionOrderId?: string;
  orderNumber?: string;
  productId?: string;
  productName: string;
  productCode?: string;
  batchNo: string;
  materialType?: string;
  supplierId?: string;
  supplierName?: string;
  machineNo?: string;
  meshSize?: string;
  quantity: number;
  unit?: string;
  defectReason: string;
  actionDisposition: string;
  operatorName?: string;
  qcInspectorName?: string;
  notes?: string;
  createReturn?: CreateRejectReturnInput;
}

export interface UpdateBrontolReportInput {
  reportDate?: string;
  productName?: string;
  productCode?: string;
  batchNo?: string;
  materialType?: string;
  supplierId?: string;
  supplierName?: string;
  machineNo?: string;
  meshSize?: string;
  quantity?: number;
  unit?: string;
  defectReason?: string;
  actionDisposition?: string;
  operatorName?: string;
  qcInspectorName?: string;
  status?: string;
  notes?: string;
}

export interface CreateRejectReturnInput {
  returnDate: string;
  supplierId?: string;
  supplierName: string;
  poNo?: string;
  goodsReceiptNo?: string;
  deliveryNoteNo?: string;
  returnQuantity: number;
  unit?: string;
  unitPrice?: number;
  estimatedValue?: number;
  returnReason: string;
  courierName?: string;
  vehicleNumber?: string;
  driverName?: string;
  preparedBy: string;
  approvedBy?: string;
  notes?: string;
}

export interface UpdateRejectReturnInput {
  returnDate?: string;
  supplierName?: string;
  poNo?: string;
  goodsReceiptNo?: string;
  deliveryNoteNo?: string;
  returnQuantity?: number;
  unitPrice?: number;
  estimatedValue?: number;
  returnReason?: string;
  courierName?: string;
  vehicleNumber?: string;
  driverName?: string;
  approvedBy?: string;
  receivedBySupplier?: string;
  shippedDate?: string;
  completedDate?: string;
  status?: string;
  notes?: string;
}

export interface BrontolStats {
  totalCount: number;
  totalQuantityKg: number;
  returnCount: number;
  returnQtyKg: number;
  reworkCount: number;
}

export interface BrontolStockCardItem {
  id: string;
  rowNo: number;
  reportNo: string;
  batchNo: string;
  productCode?: string;
  productName: string;
  isBM: boolean;
  isBO: boolean;
  inDate: string;
  inQty: number;
  outDate?: string;
  outQty: number;
  balanceQty: number;
  machineNo?: string;
  meshSize?: string;
  operatorName?: string;
  actionDisposition: string;
  status: string;
  hasReturnReport: boolean;
  returnNo?: string;
  supplierName?: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// Flow Gula Cair dari Gula Semut Types (MSS, PVK, MNC, PJC, VHC)
// ─────────────────────────────────────────────────────────────────────────────

export interface LiquidSugarFlowStatusItem {
  month: string;
  batchNo?: string;
  mssStage1Count: number;
  pvkCount: number;
  vmdCount: number;
  cppCount: number;
  mssStage2Count: number;
  mnpCount: number;
  mnbCount: number;
  mncCount: number;
  pjcCount: number;
  vhcCount: number;
  stage1Done: boolean;
  mnpDone: boolean;
  mnbDone: boolean;
  qc011Done: boolean;
  stage2Done: boolean;
  stage3Done: boolean;
  stage4Done: boolean;
  stage5Done: boolean;
  completedStagesCount: number;
  currentStage: number;
  batchNumbers: string[];
}

export interface SterilizationTempItem {
  id: string;
  documentNo: string;
  documentCode: string;
  revisionCode?: string;
  fairtradeStatus?: string;
  stage: "tahap_1" | "tahap_2" | string;
  checkMonth: string;
  checkDate: string;
  batchNo?: string;
  packagingType: string;
  initialTime: string;
  initialTemp: number;
  heatingTime: string;
  heatingTemp: number;
  finalTime: string;
  finalTemp: number;
  durationMinutes: number;
  minTempThreshold?: number;
  minDurationThreshold?: number;
  isStandardMet: boolean;
  issues?: string;
  actionTaken?: string;
  qcName?: string;
  qaVerifiedBy?: string;
  overallStatus: "passed" | "action_required" | string;
  notes?: string;
  createdAt: string;
  createdBy?: string;
  updatedAt?: string;
  updatedBy?: string;
  documentStatus?: "draft" | "posted" | string;
  postedAt?: string;
  postedBy?: string;
}

export interface CreateSterilizationTempInput {
  documentCode?: string;
  revisionCode?: string;
  fairtradeStatus?: string;
  stage?: "tahap_1" | "tahap_2" | string;
  checkMonth?: string;
  checkDate: string;
  batchNo?: string;
  packagingType: string;
  initialTime: string;
  initialTemp: number;
  heatingTime: string;
  heatingTemp: number;
  finalTime: string;
  finalTemp: number;
  minTempThreshold?: number;
  minDurationThreshold?: number;
  issues?: string;
  actionTaken?: string;
  qcName?: string;
  qaVerifiedBy?: string;
  notes?: string;
}

export type UpdateSterilizationTempInput = Partial<CreateSterilizationTempInput> & { overallStatus?: string };

export interface LiquidPackagingVisualItem {
  id: string;
  documentNo: string;
  documentCode: string;
  revisionCode: string;
  fairtradeStatus?: string;
  checkMonth: string;
  checkDate: string;
  batchNo?: string;
  picResponsible: string;
  packagingType: string;
  quantity: number;
  buyerName?: string;
  sterilizationInfo?: string;
  packagingCondition: "B" | "K" | string;
  findings?: string;
  actionTaken?: string;
  picName: string;
  qcName?: string;
  qcKnownBy?: string;
  qcKnownDate?: string;
  qaVerifiedBy?: string;
  qaVerifiedDate?: string;
  overallStatus: "passed" | "action_required" | string;
  notes?: string;
  createdAt: string;
  createdBy?: string;
  updatedAt?: string;
  updatedBy?: string;
  documentStatus?: "draft" | "posted" | string;
  postedAt?: string;
  postedBy?: string;
}

export interface CreateLiquidPackagingVisualInput {
  checkMonth?: string;
  checkDate: string;
  batchNo?: string;
  picResponsible?: string;
  packagingType: string;
  quantity: number;
  buyerName?: string;
  sterilizationInfo?: string;
  packagingCondition?: "B" | "K" | string;
  findings?: string;
  actionTaken?: string;
  picName: string;
  qcName?: string;
  qcKnownBy?: string;
  qcKnownDate?: string;
  qaVerifiedBy?: string;
  qaVerifiedDate?: string;
  notes?: string;
}

export type UpdateLiquidPackagingVisualInput = Partial<CreateLiquidPackagingVisualInput> & { overallStatus?: string };

export interface LiquidSugarProcessingItem {
  id: string;
  documentNo: string;
  documentCode: string;
  revisionCode: string;
  fairtradeStatus?: string;
  checkMonth: string;
  checkDate: string;
  batchNo?: string;
  productCode: string;
  productName?: string;
  initialTime: string;
  initialTemp: number;
  initialMoisture: number;
  initialBrix: number;
  initialPh: number;
  heatingTime: string;
  heatingTemp: number;
  heatingDurationMin: number;
  isCcpPassed: boolean;
  finalTime: string;
  finalProductTemp: number;
  finalMoisture: number;
  finalBrix: number;
  finalPh: number;
  issues?: string;
  actionTaken?: string;
  picName: string;
  qcName?: string;
  qaVerifiedBy?: string;
  overallStatus: "passed" | "ccp_alert" | "action_required" | string;
  notes?: string;
  createdAt: string;
  createdBy?: string;
  updatedAt?: string;
  updatedBy?: string;
  documentStatus?: "draft" | "posted" | string;
  postedAt?: string;
  postedBy?: string;
}

export interface CreateLiquidSugarProcessingInput {
  checkMonth?: string;
  checkDate: string;
  batchNo?: string;
  productCode: string;
  productName?: string;
  initialTime: string;
  initialTemp: number;
  initialMoisture: number;
  initialBrix: number;
  initialPh: number;
  heatingTime: string;
  heatingTemp: number;
  finalTime: string;
  finalProductTemp: number;
  finalMoisture: number;
  finalBrix: number;
  finalPh: number;
  issues?: string;
  actionTaken?: string;
  picName: string;
  qcName?: string;
  qaVerifiedBy?: string;
  notes?: string;
}

export type UpdateLiquidSugarProcessingInput = Partial<CreateLiquidSugarProcessingInput> & { overallStatus?: string };

export interface LiquidSugarFinishedGoodsItem {
  id: string;
  documentNo: string;
  documentCode: string;
  revisionCode: string;
  fairtradeStatus?: string;
  checkMonth: string;
  checkDate: string;
  productName: string;
  batchNo: string;
  rawMaterialCode?: string;
  checkPackaging: boolean;
  checkWeight: boolean;
  weightValue?: number;
  checkShape: boolean;
  checkAroma: boolean;
  colorScore: number;
  colorDescription?: string;
  checkTaste: boolean;
  checkFreeForeignMatter: boolean;
  checkSolubility: boolean;
  moistureContent: number;
  phValue: number;
  brixValue: number;
  inspectionDecision: "LOLOS" | "DITOLAK" | string;
  notes?: string;
  qcPersonnelName: string;
  qaVerifiedBy?: string;
  qaVerifiedDate?: string;
  createdAt: string;
  createdBy?: string;
  updatedAt?: string;
  updatedBy?: string;
  documentStatus?: "draft" | "posted" | string;
  postedAt?: string;
  postedBy?: string;
}

export interface CreateLiquidSugarFinishedGoodsInput {
  checkMonth?: string;
  checkDate: string;
  productName: string;
  batchNo: string;
  rawMaterialCode?: string;
  checkPackaging?: boolean;
  checkWeight?: boolean;
  weightValue?: number;
  checkShape?: boolean;
  checkAroma?: boolean;
  colorScore: number;
  colorDescription?: string;
  checkTaste?: boolean;
  checkFreeForeignMatter?: boolean;
  checkSolubility?: boolean;
  moistureContent: number;
  phValue: number;
  brixValue: number;
  inspectionDecision?: "LOLOS" | "DITOLAK" | string;
  notes?: string;
  qcPersonnelName: string;
  qaVerifiedBy?: string;
  qaVerifiedDate?: string;
}

export type UpdateLiquidSugarFinishedGoodsInput = Partial<CreateLiquidSugarFinishedGoodsInput>;

export interface LiquidSugarWashVerificationItem {
  id: string;
  documentNo: string;
  documentCode: string;
  revisionCode: string;
  fairtradeStatus?: string;
  checkMonth: string;
  checkDate: string;
  batchNo?: string;
  location: string;
  picResponsible: string;
  waterTempActual: number;
  isTempStandardMet: boolean;
  circulationStartTime: string;
  circulationEndTime: string;
  circulationDurationMin: number;
  isCirculationStandardMet: boolean;
  rinseColor: "Bening" | "Keruh" | string;
  rinseAroma: "Normal" | "Aroma sabun" | "Aroma gula" | string;
  rinseDirt: "Bebas kotoran" | "Kotoran terdeteksi" | string;
  isRinseStandardMet: boolean;
  qcVerifierName: string;
  qaVerifiedBy?: string;
  qaVerifiedDate?: string;
  overallStatus: "passed" | "re_wash" | string;
  notes?: string;
  createdAt: string;
  createdBy?: string;
  updatedAt?: string;
  updatedBy?: string;
  documentStatus?: "draft" | "posted" | string;
  postedAt?: string;
  postedBy?: string;
}

export interface CreateLiquidSugarWashVerificationInput {
  checkMonth?: string;
  checkDate: string;
  batchNo?: string;
  location?: string;
  picResponsible?: string;
  waterTempActual: number;
  circulationStartTime: string;
  circulationEndTime: string;
  rinseColor?: string;
  rinseAroma?: string;
  rinseDirt?: string;
  qcVerifierName: string;
  qaVerifiedBy?: string;
  qaVerifiedDate?: string;
  notes?: string;
}

export type UpdateLiquidSugarWashVerificationInput = Partial<CreateLiquidSugarWashVerificationInput> & { overallStatus?: string };

export interface LiquidSugarCoolingItem {
  id: string;
  documentNo: string;
  documentCode: string;
  revisionCode: string;
  fairtradeStatus?: string;
  checkMonth: string;
  checkDate: string;
  batchNo: string;
  productionOrderId?: string;
  productName: string;
  coolingStartTime: string;
  coolingEndTime: string;
  initialTemp: number;
  finalTemp: number;
  ambientTemp: number;
  targetTempMax: number;
  isTempStandardMet: boolean;
  picName: string;
  qcVerifierName?: string;
  qaVerifiedBy?: string;
  qaVerifiedDate?: string;
  overallStatus: "passed" | "action_required" | string;
  notes?: string;
  createdAt: string;
  createdBy?: string;
  updatedAt?: string;
  updatedBy?: string;
  documentStatus?: "draft" | "posted" | string;
  postedAt?: string;
  postedBy?: string;
}

export interface CreateCoolingInput {
  checkMonth?: string;
  checkDate: string;
  batchNo: string;
  productionOrderId?: string;
  productName?: string;
  coolingStartTime: string;
  coolingEndTime: string;
  initialTemp: number;
  finalTemp: number;
  ambientTemp: number;
  targetTempMax?: number;
  picName: string;
  qcVerifierName?: string;
  qaVerifiedBy?: string;
  notes?: string;
}

export type UpdateCoolingInput = Partial<CreateCoolingInput> & { overallStatus?: string };

export interface DrumClosureMonitoringItem {
  id: string;
  documentNo: string;
  documentCode: string;
  revisionCode: string;
  fairtradeStatus?: string;
  checkMonth: string;
  checkDate: string;
  batchNo: string;
  productionOrderId?: string;
  productName: string;
  drumNo: string;
  packagingType: string;
  closureTime: string;
  sealNo?: string;
  tempAtClosure: number;
  isSealIntact: boolean;
  isCleanDry: boolean;
  isLabelMatched: boolean;
  picName: string;
  qcVerifierName?: string;
  qaVerifiedBy?: string;
  qaVerifiedDate?: string;
  overallStatus: "passed" | "action_required" | string;
  notes?: string;
  createdAt: string;
  createdBy?: string;
  updatedAt?: string;
  updatedBy?: string;
  documentStatus?: "draft" | "posted" | string;
  postedAt?: string;
  postedBy?: string;
}

export interface CreateDrumClosureInput {
  checkMonth?: string;
  checkDate: string;
  batchNo: string;
  productionOrderId?: string;
  productName?: string;
  drumNo: string;
  packagingType?: string;
  closureTime: string;
  sealNo?: string;
  tempAtClosure: number;
  isSealIntact?: boolean;
  isCleanDry?: boolean;
  isLabelMatched?: boolean;
  picName: string;
  qcVerifierName?: string;
  qaVerifiedBy?: string;
  notes?: string;
}

export type UpdateDrumClosureInput = Partial<CreateDrumClosureInput> & { overallStatus?: string };

export interface EquipmentCleaningItem {
  id: string;
  documentNo: string;
  documentCode: string;
  revisionCode: string;
  fairtradeStatus?: string;
  checkMonth: string;
  checkDate: string;
  room: string;
  equipmentName: string;
  machineNo?: string;
  cleaningType: string;
  cleaningMethod?: string;
  sanitizerUsed?: string;
  startTime: string;
  endTime: string;
  preCleanCondition?: string;
  postCleanCondition?: string;
  isCleanVerified: boolean;
  operatorName: string;
  qcVerifierName?: string;
  qaVerifiedBy?: string;
  qaVerifiedDate?: string;
  overallStatus: "passed" | "re_clean" | string;
  notes?: string;
  createdAt: string;
  createdBy?: string;
  updatedAt?: string;
  updatedBy?: string;
  documentStatus?: "draft" | "posted" | string;
  postedAt?: string;
  postedBy?: string;
}

export interface CreateEquipmentCleaningInput {
  checkMonth?: string;
  checkDate: string;
  room: string;
  equipmentName: string;
  machineNo?: string;
  cleaningType?: string;
  cleaningMethod?: string;
  sanitizerUsed?: string;
  startTime: string;
  endTime: string;
  preCleanCondition?: string;
  postCleanCondition?: string;
  isCleanVerified?: boolean;
  operatorName: string;
  qcVerifierName?: string;
  qaVerifiedBy?: string;
  notes?: string;
}

export type UpdateEquipmentCleaningInput = Partial<CreateEquipmentCleaningInput> & { overallStatus?: string };

export interface QCFormSummaryRow {
  formCode: string;
  formName: string;
  category: string;
  totalCount: number;
  passedCount: number;
  failedCount: number;
  postedCount: number;
  passRatePercent: number;
}

export interface QCReportSummary {
  periodFrom: string;
  periodTo: string;
  totalRecords: number;
  totalPassed: number;
  totalFailed: number;
  overallPassRate: number;
  brontolTotal: number;
  brontolOpen: number;
  forms: QCFormSummaryRow[];
}

