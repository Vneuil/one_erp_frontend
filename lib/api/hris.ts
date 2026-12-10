import { apiClient, ApiResponse } from "./client";
import type { EmployeeItem } from "./hrm";

export interface OnboardingStatus {
  hasEmployeeProfile: boolean;
  employeeId?: string;
  employeeName: string;
  nip?: string;
  department?: string;
  position?: string;
  jobDescription: string;
  jobdescVersion: number;
  isJobdescAcknowledged: boolean;
  jobdescAcknowledgedAt?: string | null;
  requiresJobdescAck: boolean;
}

export interface JobdescAcknowledgmentAudit {
  id: string;
  employeeId: string;
  userId?: string;
  jobdescSnapshot: string;
  jobdescVersion: number;
  acknowledgedAt: string;
  ipAddress?: string;
  userAgent?: string;
}

export interface EmployeeCertificate {
  id: string;
  employeeId: string;
  competencyName: string;
  certificateTitle: string;
  issuer?: string;
  issueDate?: string;
  expiryDate?: string;
  notes?: string;
  fileName: string;
  contentType: string;
  fileSize: number;
  uploadedBy?: string;
  createdAt?: string;
}

export interface KPIParameter {
  id: string;
  code: string;
  name: string;
  description?: string;
  weight: number;
  minScore: number;
  maxScore: number;
  rubricJson: string;
  sortOrder: number;
  isActive: boolean;
}

export interface KPIEvaluationItem {
  id?: string;
  parameterId: string;
  parameterName: string;
  weightSnapshot: number;
  maxScoreSnapshot: number;
  score: number;
  weightedScore: number;
  notes?: string;
}

export interface KPIEvaluation {
  id: string;
  employeeId: string;
  employeeName: string;
  department: string;
  evaluationYear: number;
  evaluationDate: string;
  evaluatorName: string;
  totalWeightedScore: number;
  finalGrade: string;
  strengthsNote?: string;
  improvementNote?: string;
  recommendation?: string;
  status: "DRAFT" | "FINALIZED" | string;
  finalizedAt?: string | null;
  items?: KPIEvaluationItem[];
}

export interface TrainingParticipant {
  id: string;
  trainingScheduleId: string;
  employeeId: string;
  employeeName: string;
  department: string;
  attendanceStatus: string;
  evaluationSubmitted: boolean;
  evaluationSubmittedAt?: string | null;
}

export interface TrainingSchedule {
  id: string;
  year: number;
  title: string;
  category: string;
  trainerName: string;
  organizer: string;
  startDate: string;
  endDate: string;
  location: string;
  targetDepartment: string;
  description?: string;
  questionnaireTemplateJson: string;
  status: "PLANNED" | "ONGOING" | "COMPLETED" | "CANCELLED" | string;
  participants?: TrainingParticipant[];
}

export interface TrainingEvaluation {
  id: string;
  trainingScheduleId: string;
  employeeId: string;
  employeeName: string;
  submittedAt: string;
  contentScore: number;
  trainerScore: number;
  facilityScore: number;
  applicabilityScore: number;
  averageScore: number;
  answersJson: string;
  keyTakeaways?: string;
  suggestions?: string;
}

export interface TrainingScheduleReport {
  scheduleId: string;
  year: number;
  title: string;
  category: string;
  trainerName: string;
  startDate: string;
  endDate: string;
  status: string;
  participantCount: number;
  submittedCount: number;
  completionRatePct: number;
  avgContentScore: number;
  avgTrainerScore: number;
  avgFacilityScore: number;
  avgApplicabilityScore: number;
  avgOverallScore: number;
  evaluations?: TrainingEvaluation[];
}

export interface TrainingReportSummary {
  totalSchedules: number;
  totalParticipants: number;
  totalSubmitted: number;
  overallCompletionPct: number;
  overallAvgScore: number;
  schedules: TrainingScheduleReport[];
}

export interface EmployeeRequisition {
  id: string;
  requisitionNumber: string;
  requesterName: string;
  department: string;
  positionTitle: string;
  headcountNeeded: number;
  contractStatusRequested: string;
  reasonType: string;
  reasonDetail?: string;
  minEducation?: string;
  requiredSkills?: string;
  proposedJobdesc?: string;
  targetJoinDate?: string;
  priority: "URGENT" | "HIGH" | "NORMAL" | string;
  status: "DRAFT" | "SUBMITTED" | "APPROVED" | "REJECTED" | "FULFILLED" | string;
  reviewedBy?: string;
  reviewedAt?: string | null;
  reviewNotes?: string;
  createdAt?: string;
}

export interface TeladanBanner {
  id: string;
  rewardType: string;
  periodLabel: string;
  streakMonths: number;
  onTimeDays: number;
  bonusAmount: number;
  message: string;
}

export const hrisApi = {
  // Self-service Onboarding & Jobdesc Gate
  getOnboardingStatus: (): Promise<ApiResponse<OnboardingStatus>> =>
    apiClient<OnboardingStatus>("/hr-self/onboarding-status"),
  acknowledgeJobdesc: (): Promise<ApiResponse<OnboardingStatus>> =>
    apiClient<OnboardingStatus>("/hr-self/jobdesc/acknowledge", { method: "POST" }),
  getJobdescAudit: (employeeId: string): Promise<ApiResponse<JobdescAcknowledgmentAudit[]>> =>
    apiClient<JobdescAcknowledgmentAudit[]>(`/hrm/employees/${employeeId}/jobdesc-audit`),

  // Certificates
  listCertificates: (employeeId: string): Promise<ApiResponse<EmployeeCertificate[]>> =>
    apiClient<EmployeeCertificate[]>(`/hrm/employees/${employeeId}/certificates`),
  uploadCertificate: (
    employeeId: string,
    meta: { competencyName: string; certificateTitle: string; issuer?: string; issueDate?: string; expiryDate?: string; notes?: string },
    file: File
  ): Promise<ApiResponse<EmployeeCertificate>> => {
    const fd = new FormData();
    fd.append("file", file);
    fd.append("competencyName", meta.competencyName);
    fd.append("certificateTitle", meta.certificateTitle);
    if (meta.issuer) fd.append("issuer", meta.issuer);
    if (meta.issueDate) fd.append("issueDate", meta.issueDate);
    if (meta.expiryDate) fd.append("expiryDate", meta.expiryDate);
    if (meta.notes) fd.append("notes", meta.notes);
    return apiClient<EmployeeCertificate>(`/hrm/employees/${employeeId}/certificates`, { method: "POST", body: fd });
  },
  deleteCertificate: (certId: string): Promise<ApiResponse<null>> =>
    apiClient<null>(`/hrm/certificates/${certId}`, { method: "DELETE" }),

  // KPI Parameters & One-Way Competency Evaluations
  listKpiParameters: (activeOnly = false): Promise<ApiResponse<KPIParameter[]>> =>
    apiClient<KPIParameter[]>("/hrm/kpi-parameters", { params: { activeOnly: activeOnly ? "true" : undefined } }),
  createKpiParameter: (data: Omit<KPIParameter, "id">): Promise<ApiResponse<KPIParameter>> =>
    apiClient<KPIParameter>("/hrm/kpi-parameters", { method: "POST", body: JSON.stringify(data) }),
  updateKpiParameter: (id: string, data: Partial<KPIParameter>): Promise<ApiResponse<KPIParameter>> =>
    apiClient<KPIParameter>(`/hrm/kpi-parameters/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  deleteKpiParameter: (id: string): Promise<ApiResponse<null>> =>
    apiClient<null>(`/hrm/kpi-parameters/${id}`, { method: "DELETE" }),

  listKpiEvaluations: (params?: { year?: number; employeeId?: string }): Promise<ApiResponse<KPIEvaluation[]>> =>
    apiClient<KPIEvaluation[]>("/hrm/kpi-evaluations", { params }),
  createKpiEvaluation: (data: {
    employeeId: string;
    evaluationYear: number;
    evaluationDate?: string;
    strengthsNote?: string;
    improvementNote?: string;
    recommendation?: string;
    items: { parameterId: string; score: number; notes?: string }[];
  }): Promise<ApiResponse<KPIEvaluation>> =>
    apiClient<KPIEvaluation>("/hrm/kpi-evaluations", { method: "POST", body: JSON.stringify(data) }),
  updateKpiEvaluation: (
    id: string,
    data: {
      employeeId: string;
      evaluationYear: number;
      evaluationDate?: string;
      strengthsNote?: string;
      improvementNote?: string;
      recommendation?: string;
      items: { parameterId: string; score: number; notes?: string }[];
    }
  ): Promise<ApiResponse<KPIEvaluation>> =>
    apiClient<KPIEvaluation>(`/hrm/kpi-evaluations/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  finalizeKpiEvaluation: (id: string): Promise<ApiResponse<KPIEvaluation>> =>
    apiClient<KPIEvaluation>(`/hrm/kpi-evaluations/${id}/finalize`, { method: "POST" }),

  // Training Schedules, Evaluations & Reports
  listTrainingSchedules: (year?: number): Promise<ApiResponse<TrainingSchedule[]>> =>
    apiClient<TrainingSchedule[]>("/hrm/training-schedules", { params: { year } }),
  createTrainingSchedule: (data: Partial<TrainingSchedule>): Promise<ApiResponse<TrainingSchedule>> =>
    apiClient<TrainingSchedule>("/hrm/training-schedules", { method: "POST", body: JSON.stringify(data) }),
  updateTrainingSchedule: (id: string, data: Partial<TrainingSchedule>): Promise<ApiResponse<TrainingSchedule>> =>
    apiClient<TrainingSchedule>(`/hrm/training-schedules/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  deleteTrainingSchedule: (id: string): Promise<ApiResponse<null>> =>
    apiClient<null>(`/hrm/training-schedules/${id}`, { method: "DELETE" }),
  assignTrainingParticipants: (id: string, employeeIds: string[]): Promise<ApiResponse<TrainingSchedule>> =>
    apiClient<TrainingSchedule>(`/hrm/training-schedules/${id}/participants`, { method: "POST", body: JSON.stringify({ employeeIds }) }),

  listTrainingEvaluations: (scheduleId?: string): Promise<ApiResponse<TrainingEvaluation[]>> =>
    apiClient<TrainingEvaluation[]>("/hrm/training-evaluations", { params: { scheduleId } }),
  submitTrainingEvaluation: (data: {
    trainingScheduleId: string;
    employeeId?: string;
    contentScore: number;
    trainerScore: number;
    facilityScore: number;
    applicabilityScore: number;
    answers?: Record<string, unknown>;
    keyTakeaways?: string;
    suggestions?: string;
  }): Promise<ApiResponse<TrainingEvaluation>> =>
    apiClient<TrainingEvaluation>("/hrm/training-evaluations", { method: "POST", body: JSON.stringify(data) }),
  getTrainingReportSummary: (year?: number): Promise<ApiResponse<TrainingReportSummary>> =>
    apiClient<TrainingReportSummary>("/hrm/training-reports/summary", { params: { year } }),
  getTrainingScheduleReport: (id: string): Promise<ApiResponse<TrainingScheduleReport>> =>
    apiClient<TrainingScheduleReport>(`/hrm/training-reports/schedules/${id}`),

  // Employee Requisitions
  listRequisitions: (status?: string): Promise<ApiResponse<EmployeeRequisition[]>> =>
    apiClient<EmployeeRequisition[]>("/hrm/requisitions", { params: { status } }),
  createRequisition: (data: Partial<EmployeeRequisition>): Promise<ApiResponse<EmployeeRequisition>> =>
    apiClient<EmployeeRequisition>("/hrm/requisitions", { method: "POST", body: JSON.stringify(data) }),
  updateRequisition: (id: string, data: Partial<EmployeeRequisition>): Promise<ApiResponse<EmployeeRequisition>> =>
    apiClient<EmployeeRequisition>(`/hrm/requisitions/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  reviewRequisition: (id: string, decision: "APPROVED" | "REJECTED" | "FULFILLED", reviewNotes?: string): Promise<ApiResponse<EmployeeRequisition>> =>
    apiClient<EmployeeRequisition>(`/hrm/requisitions/${id}/review`, { method: "POST", body: JSON.stringify({ decision, reviewNotes }) }),

  // Employee Portal Self-Service (/hr-self/*)
  getMyProfile: (): Promise<ApiResponse<EmployeeItem>> =>
    apiClient<EmployeeItem>("/hr-self/profile"),
  getMyTrainings: (): Promise<ApiResponse<TrainingSchedule[]>> =>
    apiClient<TrainingSchedule[]>("/hr-self/trainings"),
  submitMyTrainingEvaluation: (
    scheduleId: string,
    data: {
      contentScore: number;
      trainerScore: number;
      facilityScore: number;
      applicabilityScore: number;
      answers?: Record<string, unknown>;
      keyTakeaways?: string;
      suggestions?: string;
    }
  ): Promise<ApiResponse<TrainingEvaluation>> =>
    apiClient<TrainingEvaluation>(`/hr-self/trainings/${scheduleId}/evaluate`, { method: "POST", body: JSON.stringify(data) }),
  getMyTeladanBanner: (): Promise<ApiResponse<TeladanBanner | null>> =>
    apiClient<TeladanBanner | null>("/hr-self/teladan-banner"),
  dismissMyTeladanBanner: (id: string): Promise<ApiResponse<null>> =>
    apiClient<null>(`/hr-self/teladan-banner/${id}/dismiss`, { method: "POST" }),
};
