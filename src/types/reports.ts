// src/types/reports.ts (or shifts.ts if DoctorShift type is there)
//  import type  { DoctorStripped } from './doctors';
// import type { UserStripped } from './users'; // Assuming UserStripped type
// import type { Shift } from './shifts'; // General clinic shift type

export interface DoctorShiftReportItem {
  id: number;
  doctor_id: number;
  total_income: number;
  clinic_enurance: number;
  doctor_name: string;
  doctor_specialist_name?: string;
  user_id_opened: number;
  user_name_opened?: string;
  patients_count?: number | null;
  shift_id: number;
  general_shift_name?: string;
  firebase_id?: string | null;
  specialist_firestore_id?: string | null;
  status: boolean;
  status_text: string;
  start_time?: string | null;
  end_time?: string | null;
  formatted_start_time: string;
  formatted_end_time?: string;
  duration?: string | null;
  total_doctor_entitlement: number;
  cash_entitlement: number;
  insurance_entitlement: number;
  static_wage_applied: number;
  snap_patients_count?: number | null;
  snap_total_paid?: number | null;
  snap_total_cash_revenue?: number | null;
  snap_total_insurance_revenue?: number | null;
  snap_total_bank?: number | null;
  snap_doctor_cash_percentage?: number | null;
  snap_doctor_insurance_percentage?: number | null;
  snap_doctor_cash_entitlement?: number | null;
  snap_doctor_insurance_entitlement?: number | null;
  snap_doctor_fixed_entitlement?: number | null;
  snap_total_doctor_entitlement?: number | null;
  has_journal: boolean;
  created_at: string;
  updated_at: string;
}
// src/types/reports.ts
// ... existing types ...

export interface LabTestStatisticItem {
  main_test_id: number;
  main_test_name?: string;      // From MainTest model
  container_name?: string;    // From related Container
  package_name?: string | null; // From related Package (if applicable)
  request_count: number;         // Aggregated from LabRequests
  total_price_generated?: number; // Sum of LabRequest.price * LabRequest.count
  total_amount_paid?: number;     // Sum of LabRequest.amount_paid
}

// For paginated response from the API
export interface PaginatedDoctorShiftReportResponse {
  data: DoctorShiftReportItem[];
  meta: {
    current_page: number;
    from: number;
    last_page: number;
    links: Array<{
      url: string | null;
      label: string;
      active: boolean;
    }>;
    path: string;
    per_page: number;
    to: number;
    total: number;
  };
}
export interface ServiceStatisticItem {
  id: number; // Service ID
  name: string;
  price: number;
  activate: boolean;
  service_group_id: number;
  service_group_name?: string | null;
  request_count: number;
  // total_revenue?: number;
}

export interface PatientVisitFinancialBreakdown {
  patient_id: number;
  patient_name: string;
  visit_id: number;
  total_paid_for_visit: number;
  doctor_share_from_visit: number;
  is_insurance_patient: boolean;
}

export interface DoctorShiftFinancialSummary {
  doctor_shift_id: number;
  doctor_name: string;
  doctor_phone?: string | null;
  start_time: string | null;
  end_time: string | null;
  status: string; // 'Open' or 'Closed'
  total_patients: number;
  doctor_fixed_share_for_shift: number | string; // Can be "0.00" string or number
  doctor_cash_share_total: number;
  total_doctor_share: number;
  doctor_insurance_share_total: number;
  total_cash: number;
  total_bank: number;
  total_insurance_services: number;
  has_unpaid_services: boolean;
  patients_breakdown: PatientVisitFinancialBreakdown[];
}
export interface DailyServiceIncomeData {
  date: string; // YYYY-MM-DD
  total_income: number;          // Sum of deposits for the day
  total_cash_income: number;
  total_bank_income: number;
  total_cost: number;            // Sum of costs for the day
  net_cash: number;              // cash_income - cash_costs
  net_bank: number;              // bank_income - bank_costs
  net_income_for_day: number;    // total_income - total_cost
}

export interface MonthlyServiceIncomeSummary {
  total_deposits: number;
  total_cash_deposits: number;
  total_bank_deposits: number;
  total_costs_for_days_with_deposits: number;
  net_total_income: number;
  net_cash_flow: number;
  net_bank_flow: number;
}

export interface MonthlyServiceIncomeReportResponse {
  daily_data: DailyServiceIncomeData[];
  summary: MonthlyServiceIncomeSummary;
  report_period: {
    month_name: string;
    from: string;
    to: string;
  };
}

// src/types/reports.ts
// ... (existing types) ...

export interface DoctorStatisticItem {
  doctor_id: number;
  doctor_name: string;
  specialist_name: string;
  patient_count: number;
  total_income_generated: number; // Total revenue from this doctor's visits
  cash_entitlement: number;
  insurance_entitlement: number;
  total_entitlement: number; // Sum of cash + insurance entitlements (+ static if applicable)
}

export interface DoctorStatisticsReportResponse {
  data: DoctorStatisticItem[];
  report_period: {
    from: string;
    to: string;
  };
  // Optionally add grand_totals here if backend calculates and returns them separately
}

// src/types/reports.ts
// ... (existing types) ...

export interface CompanyPerformanceItem {
  company_id: number;
  company_name: string;
  patient_count: number;
  total_income_generated: number;    // Gross value of services provided to their patients (after discounts)
  total_endurance_by_company: number; // Total amount covered by company
  net_income_from_company_patients: number; // Income - Endurance (what patient paid or clinic received beyond endurance)
}

export interface CompanyPerformanceReportResponse {
  data: CompanyPerformanceItem[];
  report_period: {
    from: string;
    to: string;
  };
  // Add grand_totals if backend sends them separately for easier frontend display
  // grand_totals?: {
  //   total_patient_count: number;
  //   total_income: number;
  //   total_endurance: number;
  //   total_net_income: number;
  // }
}
// src/types/reports.ts
// ... (existing types) ...

export interface DoctorCompanyEntitlementItem {
  company_id: number;
  company_name: string;
  total_entitlement: number;
  total_income: number;
  patient_count: number;
}

export interface DoctorCompanyEntitlementReportResponse {
  data: DoctorCompanyEntitlementItem[];
  doctor_name: string;
  report_period: {
    from: string;
    to: string;
  };
  grand_total_entitlement: number;
  grand_total_income: number;
  grand_total_patient_count: number;
}

// src/types/reports.ts
// ... (existing types) ...

export interface MonthlyIncomeDataPoint {
  month: number; // 1-12 or a string like 'Jan' if backend sends it
  month_name: string; // Localized month name from backend
  total_income: number;
}

export interface YearlyIncomeComparisonResponse {
  data: MonthlyIncomeDataPoint[];
  meta: {
    year: number;
    total_yearly_income: number;
    average_monthly_income: number;
    // month_labels_for_chart?: string[];
  };
}
// src/types/reports.ts
// ... (existing types) ...

export interface MonthlyPatientCountDataPoint {
  month: number;
  month_name: string;
  patient_count: number;
}

export interface YearlyPatientFrequencyReportResponse {
  data: MonthlyPatientCountDataPoint[];
  meta: {
    year: number;
    total_unique_patients_yearly: number;
    average_monthly_patients: number;
  };
}

// src/types/reports.ts

// ... (existing types) ...

export interface DailyLabIncomeData {
  date: string; // YYYY-MM-DD
  total_lab_income_paid: number;
  total_lab_cash_paid: number;
  total_lab_bank_paid: number;
}

export interface MonthlyLabIncomeSummary {
  total_lab_income_paid: number;
  total_lab_cash_paid: number;
  total_lab_bank_paid: number;
}

export interface MonthlyLabIncomeReportResponse {
  daily_data: DailyLabIncomeData[];
  summary: MonthlyLabIncomeSummary;
  report_period: {
    month_name: string;
    from: string;
    to: string;
  };
}

export interface DoctorShiftReportItem {
  id: number; // DoctorShift ID
  doctor_id: number; // Added for consistency
  doctor_name: string;
  doctor_specialist_name?: string; // NEW: from Doctor model
  general_shift_id?: number; // NEW: if you want to show general shift ID
  general_shift_name?: string; // Or just the name
  formatted_start_time: string;
  formatted_end_time?: string;
  duration?: string;
  status: boolean; // true for open, false for closed
  status_text: string; // "Open", "Closed"
  user_id_opened?: number; // NEW: User who opened the DoctorShift
  user_name_opened?: string; // NEW: Name of the user who opened
  created_at?: string; // NEW: Creation date of the doctor shift

  // Financials (ideally from backend, or fetched on demand)
  total_income?: number; // Total income from services
  clinic_enurance?: number; // Clinic endurance amount
  total_doctor_entitlement?: number;
  cash_entitlement?: number;
  insurance_entitlement?: number;
  static_wage_applied?: number; // If static wage was part of total entitlement

}

// Lab General Report Types
export interface LabGeneralReportItem {
  id: number; // Patient ID
  name: string; // Patient name
  doctor_name: string; // Doctor name
  user_name?: string; // User name who processed the lab
  total_lab_amount: number | string; // Total lab amount (can be string from DB)
  total_paid_for_lab: number | string; // Total paid for lab (can be string from DB)
  discount: number | string; // Total discount (can be string from DB)
  total_amount_bank: number | string; // Total amount paid via bank (can be string from DB)
  company_name?: string; // Company name if exists
  doctorvisit_id: number; // Doctor visit ID
  main_tests_names: string; // Main tests names (comma-separated)
  created_at: string; // Patient creation date and time
}

export interface LabGeneralReportFilters {
  shift_id?: number;
  date_from?: string;
  date_to?: string;
  start_time?: string;
  end_time?: string;
  patient_name?: string;
  user_id?: number;
  page?: number;
  per_page?: number;
}

export interface UserRevenueItem {
  user_id: number;
  user_name: string;
  total_paid: number | string;
  total_discount: number | string;
  total_cash: number | string;
  total_bank: number | string;
}

export interface LabGeneralReportWithUserRevenue {
  data: LabGeneralReportItem[];
  user_revenues: UserRevenueItem[];
  meta: {
    current_page: number;
    from: number;
    last_page: number;
    links: Array<{
      url: string | null;
      label: string;
      active: boolean;
    }>;
    path: string;
    per_page: number;
    to: number;
    total: number;
  };
}

// Specialist Shifts Report Types
export interface SpecialistShiftReportItem {
  specialist_id: number;
  specialist_name: string;
  doctors: DoctorShiftReportItem[];
  totals: {
    total_income: number;
    clinic_enurance: number;
    cash_entitlement: number;
    insurance_entitlement: number;
    total_doctor_entitlement: number;
    shifts_count: number;
  };
}

// Patient Requested-Service Costs Report Types
export interface PatientServiceCostItem {
  requested_service_id: number;
  patient_id: number | null;
  patient_name: string | null;
  visit_date: string | null;
  service_id: number;
  service_name: string | null;
  total_cost: number;
}

export interface PatientServiceCostReportResponse {
  data: PatientServiceCostItem[];
  total_cost: number;
  report_period: {
    from: string;
    to: string;
  };
}

// Patient Lab-Request Discounts Report Types
export interface LabRequestDiscountItem {
  lab_request_id: number;
  patient_id: number | null;
  patient_name: string | null;
  visit_date: string | null;
  doctor_name: string | null;
  test_name: string | null;
  price: number;
  count: number;
  discount_per: number;
  discount_amount: number;
  endurance: number;
  comment: string | null;
}

export interface LabRequestDiscountReportResponse {
  data: LabRequestDiscountItem[];
  total_discount: number;
  report_period: {
    from: string;
    to: string;
  };
}

// Patient Phones Report Types
export const PATIENT_PHONE_REPORT_COLUMNS = [
  { key: "id", label: "رقم المريض" },
  { key: "name", label: "اسم المريض" },
  { key: "phone", label: "رقم الهاتف" },
  { key: "gender", label: "النوع" },
  { key: "age", label: "العمر" },
  { key: "address", label: "العنوان" },
  { key: "gov_id", label: "الرقم الوطني" },
  { key: "insurance_no", label: "رقم التأمين" },
  { key: "company_name", label: "الشركة" },
  { key: "doctor_name", label: "الطبيب" },
  { key: "created_at", label: "تاريخ التسجيل" },
  { key: "visit_date", label: "تاريخ الزيارة" },
] as const;

export type PatientPhoneReportColumnKey = (typeof PATIENT_PHONE_REPORT_COLUMNS)[number]["key"];

export interface PatientPhoneReportItem {
  id: number;
  [key: string]: string | number | null;
}

export interface PatientPhoneReportResponse {
  data: PatientPhoneReportItem[];
  columns: { key: string; label: string }[];
  total: number;
  report_period: {
    from: string;
    to: string;
  };
}

// User Patient-Registration Activity Audit Report Types
export interface UserPatientActivityFilters {
  user_id: string | number;
  date_from: string;
  date_to: string;
  company_id?: string | number | null;
  discounted_only?: boolean;
}

export interface UserPatientActivityItem {
  patient_id: number;
  patient_name: string | null;
  phone: string | null;
  company_name: string | null;
  registered_at: string | null;
  registered_time: string | null;
  visit_id: number | null;
  visit_date: string | null;
  doctor_name: string | null;
  items_count: number;
  gross_total: number;
  amount_paid: number;
  discount_total: number;
  net_total: number;
  discount_percent: number;
  has_full_discount: boolean;
  is_high_risk: boolean;
}

export interface UserPatientActivitySummary {
  total_patients: number;
  discounted_patients_count: number;
  discount_rate_percent: number;
  total_gross: number;
  total_discount: number;
  total_net: number;
  full_discount_count: number;
}

export interface UserPatientActivityCompanyBreakdown {
  company_name: string;
  patients_count: number;
  discount_total: number;
}

export interface UserPatientActivityRepeatPatient {
  patient_name: string;
  phone: string | null;
  times: number;
  total_discount: number;
}

export interface UserPatientActivityReportResponse {
  data: UserPatientActivityItem[];
  summary: UserPatientActivitySummary;
  by_company: UserPatientActivityCompanyBreakdown[];
  repeat_patients: UserPatientActivityRepeatPatient[];
  user: { id: number; name: string; username: string };
  report_period: {
    from: string;
    to: string;
  };
  filters: {
    company_name: string | null;
    discounted_only: boolean;
  };
}