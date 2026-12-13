// src/services/reportService.ts
import type { PaginatedResponse } from '@/types/common';
import apiClient from './api';
import type { DoctorShiftFinancialSummary, DoctorShiftReportItem, MonthlyServiceIncomeReportResponse, ServiceStatisticItem, YearlyPatientFrequencyReportResponse, MonthlyLabIncomeReportResponse, LabTestStatisticItem, LabGeneralReportItem, LabGeneralReportFilters, LabGeneralReportWithUserRevenue, PatientServiceCostReportResponse, LabRequestDiscountReportResponse, PatientPhoneReportResponse } from '@/types/reports';
import type { SendWhatsAppResult } from '@/types/doses';

export interface DoctorShiftReportFilters {
  page?: number;
  per_page?: number;
  date_from?: string; // YYYY-MM-DD
  date_to?: string;   // YYYY-MM-DD
  doctor_id?: number | string | null;
  status?: string | null; // "0" or "1" or "" for all
  shift_id?: number | string | null; // General clinic shift ID
  user_id_opened?: number | string | null; // User who opened the DoctorShift
  doctor_name_search?: string; // Search by doctor name
  include_financials?: boolean; // Include financial data (true/false)
}
export const downloadDoctorShiftsReportPdf = async (filters: Omit<DoctorShiftReportFilters, 'page' | 'per_page'>): Promise<Blob> => {
  const response = await apiClient.get<Blob>('/reports/doctor-shifts/pdf', {
    params: filters,
    responseType: 'blob', // Important: tell Axios to expect a binary response
  });
  return response.data;
};

export const downloadDoctorShiftsReportExcel = async (filters: Omit<DoctorShiftReportFilters, 'page' | 'per_page'>): Promise<Blob> => {
  const response = await apiClient.get<Blob>('/reports/doctor-shifts/excel', {
    params: filters,
    responseType: 'blob', // Important: tell Axios to expect a binary response
  });
  return response.data;
};
export const computeDoctorShiftSnapshotBatch = async (
  ids: number[]
): Promise<{ processed: number; errors: { id: number; error: string }[] }> => {
  const response = await apiClient.post('/doctor-shifts/compute-snapshot-batch', { ids });
  return response.data;
};

export const downloadDoctorShiftFinancialSummaryPdf = async (doctorShiftId: number): Promise<Blob> => {
  const response = await apiClient.get(`/reports/doctor-shifts/${doctorShiftId}/financial-summary/pdf`, {
    responseType: 'blob',
  });
  return response.data;
};
export interface ClinicReportPdfFilters {
  shift: number; // Shift ID is required
  user?: number | string | null; // User ID is optional
}

export const downloadClinicShiftSummaryPdf = async (filters: ClinicReportPdfFilters): Promise<Blob> => {
  // The route for allclinicsReportNew was not explicitly defined previously, let's assume it's:
  // GET /api/reports/clinic-shift-summary/pdf (or the one you set for `allclinicsReportNew`)
  // The backend method expects 'shift' and 'user' as query parameters.
  const response = await apiClient.get('/reports/clinic-shift-summary/pdf', { // ADJUST URL TO MATCH YOUR ROUTE
    params: filters,
    responseType: 'blob',
  });
  return response.data;
};
const shiftPdfBlob = async (endpoint: string, shiftId: number): Promise<Blob> => {
  const response = await apiClient.get(endpoint, { params: { shift: shiftId }, responseType: 'blob' });
  return response.data;
};

export const downloadShiftProfitLossPdf       = (shiftId: number) => shiftPdfBlob('/reports/clinic-shift/profit-loss/pdf', shiftId);
export const downloadShiftRevenuePdf          = (shiftId: number) => shiftPdfBlob('/reports/clinic-shift/revenue/pdf', shiftId);
export const downloadShiftExpensesPdf         = (shiftId: number) => shiftPdfBlob('/reports/clinic-shift/expenses/pdf', shiftId);
export const downloadShiftInsuranceStatsPdf   = (shiftId: number) => shiftPdfBlob('/reports/clinic-shift/insurance-stats/pdf', shiftId);
export const downloadShiftLabStatsPdf         = (shiftId: number) => shiftPdfBlob('/reports/clinic-shift/lab-stats/pdf', shiftId);
export const downloadShiftDiscountsPdf        = (shiftId: number) => shiftPdfBlob('/reports/clinic-shift/discounts/pdf', shiftId);
export const downloadShiftDoctorLabPdf        = (shiftId: number) => shiftPdfBlob('/reports/clinic-shift/doctor-lab/pdf', shiftId);

export const getDoctorShiftsReport = async (filters: DoctorShiftReportFilters): Promise<PaginatedResponse<DoctorShiftReportItem>> => {
  const response = await apiClient.get<PaginatedResponse<DoctorShiftReportItem>>('/doctor-shifts', { params: filters });
  return response.data;
};

export const markDoctorShiftJournal = async (doctorShiftId: number): Promise<void> => {
  await apiClient.put(`/doctor-shifts/${doctorShiftId}/mark-journal`);
};
// src/services/reportService.ts
// ... (existing functions) ...
export interface MonthlyLabIncomeFilters {
  month: number;
  year: number;
}

export interface MonthlyShiftSummaryRow {
  id: number;
  date: string;
  created_at: string;
  is_closed: boolean;
  user_opened?: { id: number; name: string } | null;
  revenue_cash: number;
  revenue_bank: number;
  cost_cash: number;
  cost_bank: number;
  net_cash: number;
  net_bank: number;
  net_total: number;
}

export interface MonthlyShiftsSummaryResponse {
  data: MonthlyShiftSummaryRow[];
  summary: {
    revenue_cash: number;
    revenue_bank: number;
    cost_cash: number;
    cost_bank: number;
    net_cash: number;
    net_bank: number;
    net_total: number;
  };
  report_period: {
    month: number;
    year: number;
    from: string;
    to: string;
  };
}

export const getMonthlyShiftsSummary = async (
  month: number,
  year: number
): Promise<MonthlyShiftsSummaryResponse> => {
  const response = await apiClient.get<MonthlyShiftsSummaryResponse>('/reports/monthly-shifts-summary', {
    params: { month, year },
  });
  return response.data;
};

export const downloadMonthlyLabIncomePdf = async (filters: MonthlyLabIncomeFilters): Promise<Blob> => {
  const response = await apiClient.get('/reports/monthly-lab-income/pdf', {
    params: filters,
    responseType: 'blob',
  });
  return response.data;
};

export const getDoctorShiftFinancialSummary = async (doctorShiftId: number): Promise<DoctorShiftFinancialSummary> => {
  // Backend returns { data: DoctorShiftFinancialSummary }
  const response = await apiClient.get<{ data: DoctorShiftFinancialSummary }>(`/doctor-shifts/${doctorShiftId}/financial-summary`);
  return response.data.data;
};

/**
 * Sends the doctor a WhatsApp summary of this shift (date, patient count,
 * net entitlement) via the "doctor_shift_summary" template, to their own
 * phone number unless `phone` overrides it.
 */
export const sendDoctorShiftWhatsApp = async (doctorShiftId: number, phone?: string): Promise<SendWhatsAppResult> => {
  const response = await apiClient.post<SendWhatsAppResult>(`/doctor-shifts/${doctorShiftId}/send-whatsapp`, { phone });
  return response.data;
};
export const downloadThermalReceiptPdf = async (visitId: number): Promise<Blob> => {
  const response = await apiClient.get(`/visits/${visitId}/thermal-receipt/pdf`, {
    responseType: 'blob',
  });
  return response.data;
};
export interface ServiceStatisticsFilters {
  page?: number;
  per_page?: number;
  date_from?: string; // YYYY-MM-DD
  date_to?: string;   // YYYY-MM-DD
  service_group_id?: number | string | null;
  search_service_name?: string;
  sort_by?: 'name' | 'request_count';
  sort_direction?: 'asc' | 'desc';
}

export const getServiceStatisticsReport = async (filters: ServiceStatisticsFilters): Promise<PaginatedResponse<ServiceStatisticItem>> => {
  const response = await apiClient.get<PaginatedResponse<ServiceStatisticItem>>('/reports/service-statistics', { params: filters });
  return response.data; // Backend already structures pagination
};

export const downloadLabPriceListPdf = async (filters: { search_service_name?: string } = {}): Promise<Blob> => {
  const response = await apiClient.get('/reports/lab-price-list/pdf', {
    params: filters,
    responseType: 'blob',
  });
  return response.data;
};

// src/services/reportService.ts
// ... (existing imports and functions) ...

export interface CompanyContractPdfFilters {
  search?: string; // Matches the 'search' param name in controller if used
  // Add other filters if your PDF generation supports them
}

export const downloadCompanyServiceContractPdf = async (companyId: number, filters: CompanyContractPdfFilters = {}): Promise<Blob> => {
  const response = await apiClient.get(`/reports/company/${companyId}/service-contracts/pdf`, {
    params: filters,
    responseType: 'blob',
  });
  return response.data;
};

export const downloadCompanyTestContractPdf = async (companyId: number, filters: CompanyContractPdfFilters = {}): Promise<Blob> => {
  const response = await apiClient.get(`/reports/company/${companyId}/test-contracts/pdf`, {
    params: filters, // 'search' will map to 'search_service_name' or 'search_test_name' if backend expects that
    responseType: 'blob',
  });
  return response.data;
};
export interface MonthlyServiceIncomeFilters {
  month: number; // 1-12
  year: number;  // e.g., 2023
  service_group_id?: number | null;
  // user_id?: number; // Optional filter by user
}

export const getMonthlyServiceDepositsIncome = async (
  filters: MonthlyServiceIncomeFilters
): Promise<MonthlyServiceIncomeReportResponse> => {
  const response = await apiClient.get<MonthlyServiceIncomeReportResponse>(
    '/reports/monthly-service-deposits-income', 
    { params: filters }
  );
  return response.data; // Assuming backend directly returns the structure
};

// src/services/reportService.ts
// ... (existing imports and functions) ...

export interface DoctorReclaimsPdfFilters {
  date_from: string;
  date_to: string;
  user_id_opened?: string | null; // User who managed/opened the DoctorShift
  doctor_name_search?: string;
  // status?: 'open' | 'closed' | 'all'; // Add if needed for this specific report
}

export const downloadDoctorReclaimsPdf = async (filters: DoctorReclaimsPdfFilters): Promise<Blob> => {
  const response = await apiClient.get<Blob>('/reports/doctor-reclaims/pdf', {
    params: filters,
    responseType: 'blob',
  });
  return response.data;
};
// src/services/reportService.ts
// ... (existing imports and functions) ...
import type { DoctorStatisticsReportResponse } from '@/types/reports';

export interface DoctorStatisticsFilters {
  date_from: string;
  date_to: string;
  doctor_id?: string | null;
  specialist_id?: string | null;
  sort_by?: 'patient_count' | 'total_income_generated' | 'total_entitlement' | 'doctor_name'; // Match backend
  sort_direction?: 'asc' | 'desc';
}

export const getDoctorStatisticsReport = async (
  filters: DoctorStatisticsFilters
): Promise<DoctorStatisticsReportResponse> => {
  const response = await apiClient.get<DoctorStatisticsReportResponse>(
    '/reports/doctor-statistics', 
    { params: filters }
  );
  return response.data; // Assuming backend directly returns the structure
};

export const downloadDoctorStatisticsPdf = async (filters: DoctorStatisticsFilters): Promise<Blob> => {
  const response = await apiClient.get<Blob>('/reports/doctor-statistics/pdf', {
    params: filters,
    responseType: 'blob',
  });
  return response.data;
};

// src/services/reportService.ts
// ... (existing imports and functions) ...
import type { CompanyPerformanceReportResponse } from '@/types/reports';

export interface CompanyPerformanceFilters {
  date_from: string;
  date_to: string;
  company_id?: string | null;
  sort_by?: 'company_name' | 'patient_count' | 'total_income_generated' | 'total_endurance_by_company' | 'net_income_from_company_patients';
  sort_direction?: 'asc' | 'desc';
}

export const getCompanyPerformanceReport = async (
  filters: CompanyPerformanceFilters
): Promise<CompanyPerformanceReportResponse> => {
  const response = await apiClient.get<CompanyPerformanceReportResponse>(
    '/reports/company-performance', 
    { params: filters }
  );
  return response.data;
};

export const downloadCompanyPerformancePdf = async (filters: CompanyPerformanceFilters): Promise<Blob> => {
  const response = await apiClient.get<Blob>('/reports/company-performance/pdf', {
    params: filters,
    responseType: 'blob',
  });
  return response.data;
};
// src/services/reportService.ts
// ... (existing imports and functions) ...
import type { DoctorCompanyEntitlementReportResponse } from '@/types/reports';

export interface DoctorCompanyEntitlementFilters {
  doctor_id: string; // Doctor ID is required for this report
  date_from: string;
  date_to: string;
  sort_by?: 'company_name' | 'total_entitlement' | 'total_income' | 'patient_count'; // Optional for client-side if needed, backend handles primary sort
  sort_direction?: 'asc' | 'desc';
}

export const getDoctorCompanyEntitlementReport = async (
  filters: DoctorCompanyEntitlementFilters
): Promise<DoctorCompanyEntitlementReportResponse> => {
  const response = await apiClient.get<DoctorCompanyEntitlementReportResponse>(
    '/reports/doctor-company-entitlement', 
    { params: filters }
  );
  return response.data; 
};

export const downloadDoctorCompanyEntitlementPdf = async (filters: DoctorCompanyEntitlementFilters): Promise<Blob> => {
  const response = await apiClient.get<Blob>('/reports/doctor-company-entitlement/pdf', {
    params: filters,
    responseType: 'blob',
  });
  return response.data;
};

// src/services/reportService.ts
// ... (existing imports and functions) ...
import type { YearlyIncomeComparisonResponse } from '@/types/reports';

export interface YearlyIncomeComparisonFilters {
  year: number;
}

export const getYearlyIncomeComparisonReport = async (
  filters: YearlyIncomeComparisonFilters
): Promise<YearlyIncomeComparisonResponse> => {
  const response = await apiClient.get<YearlyIncomeComparisonResponse>(
    '/reports/yearly-income-comparison', 
    { params: filters }
  );
  return response.data; 
};
// src/services/reportService.ts
// ... (existing imports and functions) ...

export interface YearlyPatientFrequencyFilters {
  year: number;
}

export const getYearlyPatientFrequencyReport = async (
  filters: YearlyPatientFrequencyFilters
): Promise<YearlyPatientFrequencyReportResponse> => {
  const response = await apiClient.get<YearlyPatientFrequencyReportResponse>(
    '/reports/yearly-patient-frequency', 
    { params: filters }
  );
  return response.data;
};

// src/services/reportService.ts
// ... (existing imports and functions) ...

export interface MonthlyLabIncomeFilters {
  month: number; // 1-12
  year: number;  // e.g., 2023
  // user_id_deposited?: number; // Optional filter
}

export const getMonthlyLabIncome = async (
  filters: MonthlyLabIncomeFilters
): Promise<MonthlyLabIncomeReportResponse> => {
  const response = await apiClient.get<MonthlyLabIncomeReportResponse>(
    '/reports/monthly-lab-income', // Matches new backend route
    { params: filters }
  );
  return response.data; // Assuming backend directly returns the structure
};

export const downloadMonthlyLabIncomeReportPdf = async (filters: MonthlyLabIncomeFilters): Promise<Blob> => {
  const response = await apiClient.get('/reports/monthly-lab-income/pdf', { // Matches new backend PDF route
    params: filters,
    responseType: 'blob',
  });
  return response.data;
};
// src/services/reportService.ts
// ... existing imports ...

// ... existing service functions ...

export interface LabTestStatisticsFilters {
  page?: number;
  per_page?: number;
  date_from?: string;
  date_to?: string;
  search_test_name?: string;
  container_id?: number | string | null;
  package_id?: number | string | null;
  sort_by?: 'main_test_name' | 'request_count' | 'total_price_generated' | 'total_amount_paid';
  sort_direction?: 'asc' | 'desc';
}

export const getLabTestStatisticsReport = async (
  filters: LabTestStatisticsFilters
): Promise<PaginatedResponse<LabTestStatisticItem>> => {
  const response = await apiClient.get<PaginatedResponse<LabTestStatisticItem>>('/reports/lab-test-statistics', { params: filters });
  return response.data; // Backend structures pagination
};

export interface TestResultStatisticsFilters {
  main_test_id: number;
  date_from?: string;
  date_to?: string;
}

export interface TestResultStatistic {
  result: string;
  count: number;
  percentage: number;
}

export interface TestResultStatisticsResponse {
  main_test: {
    id: number;
    name: string;
  };
  total_requests: number;
  total_results: number;
  statistics: TestResultStatistic[];
}

export const getTestResultStatistics = async (
  filters: TestResultStatisticsFilters
): Promise<TestResultStatisticsResponse> => {
  const response = await apiClient.get<TestResultStatisticsResponse>('/reports/test-result-statistics', { params: filters });
  return response.data;
};
// export const downloadYearlyPatientFrequencyPdf = async (filters: YearlyPatientFrequencyFilters): Promise<Blob> => { ... }; // For future PDF



export interface ServicesExportFilters {
  search?: string;
  service_group_id?: number | string | null;
}

export const downloadServicesListExcel = async (filters: ServicesExportFilters): Promise<Blob> => {
  const response = await apiClient.get('/reports/services-list/excel', {
    params: filters,
    responseType: 'blob', // Important: expect binary data
  });
  return response.data;
};

export const downloadServicesListPdf = async (filters: ServicesExportFilters): Promise<Blob> => {
  const response = await apiClient.get('/reports/services-list/pdf', {
    params: filters,
    responseType: 'blob', // Important: expect binary data
  });
  return response.data;
};

// Lab General Report Service
export const getLabGeneralReport = async (filters: LabGeneralReportFilters): Promise<LabGeneralReportWithUserRevenue> => {
  const response = await apiClient.get<LabGeneralReportWithUserRevenue>('/reports/lab-general', { 
    params: filters 
  });
  return response.data;
};

export const downloadLabGeneralReportPdf = async (filters: Omit<LabGeneralReportFilters, 'page' | 'per_page'>): Promise<Blob> => {
  const response = await apiClient.get<Blob>('/reports/lab-general/pdf', {
    params: filters,
    responseType: 'blob',
  });
  return response.data;
};

// Specialist Shifts Report (grouped by specialist)
export interface SpecialistShiftReportFilters extends Omit<DoctorShiftReportFilters, 'doctor_id'> {
  specialist_id?: number | string | null;
  include_breakdown?: boolean;
}

export const downloadSpecialistShiftsReportPdf = async (filters: Omit<SpecialistShiftReportFilters, 'page' | 'per_page'>): Promise<Blob> => {
  // Use the doctor-shifts endpoint since specialist report is just a grouped view
  // Note: specialist_id filtering is not supported by the backend endpoint
  // The PDF will include all doctor shifts matching other filters
  const doctorShiftsFilters: Omit<DoctorShiftReportFilters, 'page' | 'per_page'> = {
    date_from: filters.date_from,
    date_to: filters.date_to,
    status: filters.status,
    shift_id: filters.shift_id,
    user_id_opened: filters.user_id_opened,
    doctor_name_search: filters.doctor_name_search,
  };
  
  const response = await apiClient.get<Blob>('/reports/doctor-shifts/pdf', {
    params: doctorShiftsFilters,
    responseType: 'blob',
  });
  return response.data;
};

export const downloadSpecialistShiftsReportExcel = async (filters: Omit<SpecialistShiftReportFilters, 'page' | 'per_page'>): Promise<Blob> => {
  // Use the specialist-shifts endpoint that groups by specialist
  const specialistShiftsFilters: any = {
    date_from: filters.date_from,
    date_to: filters.date_to,
    status: filters.status,
    shift_id: filters.shift_id,
    user_id_opened: filters.user_id_opened,
    doctor_name_search: filters.doctor_name_search,
    specialist_id: filters.specialist_id,
  };
  
  // Add include_breakdown parameter if provided
  if (filters.include_breakdown !== undefined) {
    specialistShiftsFilters.include_breakdown = filters.include_breakdown ? 'true' : 'false';
  }
  
  const response = await apiClient.get<Blob>('/reports/specialist-shifts/excel', {
    params: specialistShiftsFilters,
    responseType: 'blob',
  });
  return response.data;
};

export interface PatientServiceCostFilters {
  date_from: string;
  date_to: string;
  party_id?: string | null;
}

export const getPatientServiceCostsReport = async (
  filters: PatientServiceCostFilters
): Promise<PatientServiceCostReportResponse> => {
  const response = await apiClient.get<PatientServiceCostReportResponse>(
    '/reports/patient-service-costs',
    { params: filters }
  );
  return response.data;
};

export const downloadPatientServiceCostsPdf = async (filters: PatientServiceCostFilters): Promise<Blob> => {
  const response = await apiClient.get<Blob>('/reports/patient-service-costs/pdf', {
    params: filters,
    responseType: 'blob',
  });
  return response.data;
};

export interface LabRequestDiscountFilters {
  date_from: string;
  date_to: string;
  doctor_id?: string | null;
  min_discount_per?: string | null;
  comment?: string | null;
  patient_name?: string | null;
}

export const getLabRequestDiscountsReport = async (
  filters: LabRequestDiscountFilters
): Promise<LabRequestDiscountReportResponse> => {
  const response = await apiClient.get<LabRequestDiscountReportResponse>(
    '/reports/lab-request-discounts',
    { params: filters }
  );
  return response.data;
};

export const downloadLabRequestDiscountsPdf = async (filters: LabRequestDiscountFilters): Promise<Blob> => {
  const response = await apiClient.get<Blob>('/reports/lab-request-discounts/pdf', {
    params: filters,
    responseType: 'blob',
  });
  return response.data;
};

export const downloadLabRequestDiscountsExcel = async (filters: LabRequestDiscountFilters): Promise<Blob> => {
  const response = await apiClient.get<Blob>('/reports/lab-request-discounts/excel', {
    params: filters,
    responseType: 'blob',
  });
  return response.data;
};

export interface PatientPhoneReportFilters {
  date_from: string;
  date_to: string;
  gender?: string | null;
  name?: string | null;
  phone?: string | null;
  company_id?: string | null;
  columns: string[];
}

const serializePatientPhoneFilters = (filters: PatientPhoneReportFilters) => ({
  ...filters,
  columns: filters.columns.join(','),
});

export const getPatientPhonesReport = async (
  filters: PatientPhoneReportFilters
): Promise<PatientPhoneReportResponse> => {
  const response = await apiClient.get<PatientPhoneReportResponse>('/reports/patient-phones', {
    params: serializePatientPhoneFilters(filters),
  });
  return response.data;
};

export const downloadPatientPhonesExcel = async (filters: PatientPhoneReportFilters): Promise<Blob> => {
  const response = await apiClient.get<Blob>('/reports/patient-phones/excel', {
    params: serializePatientPhoneFilters(filters),
    responseType: 'blob',
  });
  return response.data;
};

import type { UserPatientActivityFilters, UserPatientActivityReportResponse } from '@/types/reports';

export const getUserPatientActivityReport = async (
  filters: UserPatientActivityFilters
): Promise<UserPatientActivityReportResponse> => {
  const response = await apiClient.get<UserPatientActivityReportResponse>(
    '/reports/user-patient-activity',
    { params: filters }
  );
  return response.data;
};

export const downloadUserPatientActivityPdf = async (filters: UserPatientActivityFilters): Promise<Blob> => {
  const response = await apiClient.get<Blob>('/reports/user-patient-activity/pdf', {
    params: filters,
    responseType: 'blob',
  });
  return response.data;
};