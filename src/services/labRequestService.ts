// src/services/labRequestService.ts
import apiClient from "./api";
import type { MainTestStripped } from "../types/labTests"; // For available tests
import type { LabRequest, LabRequestRefund, DoctorVisit, RequestedOrganism } from "../types/visits"; // Or where LabRequest type is defined

const VISIT_BASE_URL = "/visits"; // Assuming lab requests are nested under visits
const LABREQUEST_BASE_URL = "/labrequests"; // For direct operations on lab requests

export const getAvailableLabTestsForVisit = async (
  visitId: number
): Promise<MainTestStripped[]> => {
  // Backend LabRequestController@availableTestsForVisit returns MainTestStrippedResource::collection
  const response = await apiClient.get<{ data: MainTestStripped[] }>(
    `${VISIT_BASE_URL}/${visitId}/available-lab-tests`
  );
  return response.data.data;
};

export const getTopRequestedLabTestsForVisit = async (
  visitId: number
): Promise<MainTestStripped[]> => {
  // Backend LabRequestController@topRequestedTestsForVisit returns MainTestStrippedResource::collection
  const response = await apiClient.get<{ data: MainTestStripped[] }>(
    `${VISIT_BASE_URL}/${visitId}/top-requested-lab-tests`
  );
  return response.data.data;
};

export const addLabTestsToVisit = async (params: {
  visitId: number;
  main_test_ids: number[];
  comment?: string;
  override_prices?: Record<number, number>; // key: main_test_id, value: price to use
}): Promise<LabRequest[]> => {
  // Backend LabRequestController@storeBatchForVisit returns LabRequestResource::collection
  const response = await apiClient.post<{ data: LabRequest[] }>(
    `${VISIT_BASE_URL}/${params.visitId}/lab-requests-batch`,
    {
      main_test_ids: params.main_test_ids,
      comment: params.comment,
      override_prices: params.override_prices,
    }
  );
  return response.data.data;
};

/** Doctor-triggered "Send to Lab" — fires a realtime notification to the lab reception queue. */
export const notifyLabReceptionOfVisit = async (visitId: number): Promise<{ message: string }> => {
  const response = await apiClient.post<{ message: string }>(
    `${VISIT_BASE_URL}/${visitId}/lab-requests/notify-lab`
  );
  return response.data;
};
// src/services/labRequestService.ts
// ... (existing functions like clearPendingLabRequestsForVisit) ...

interface BatchPayPayload {
  total_payment_amount: number;
  payment_method_id: number;
  shift_id: number;
  payment_notes?: string;
}

export const batchPayLabRequestsForVisit = async (visitId: number, payload: BatchPayPayload): Promise<DoctorVisit> => {
  // Backend returns the updated DoctorVisit resource with updated lab requests
  const response = await apiClient.post<{ data: DoctorVisit }>(`${VISIT_BASE_URL}/${visitId}/lab-requests/batch-pay`, payload);
  return response.data.data;
};
// src/services/labRequestService.ts
// ... (existing functions)
interface UpdateLabRequestPayload {
  discount_per?: number;
  payment_method_id?: number; // If this is saved before payment
  endurance?: number;
  count?: number; // If count is editable
  comment?: string; // Add comment field
  // Add other editable fields
}
export const updateLabRequestDetails = async (labRequestId: number, data: UpdateLabRequestPayload): Promise<LabRequest> => {
  const response = await apiClient.put<{ data: LabRequest }>(`${LABREQUEST_BASE_URL}/${labRequestId}`, data);
  return response.data.data;
};
// src/services/labRequestService.ts
// ...
export const getFullLabRequestDetails = async (labRequestId: number): Promise<LabRequest> => {
  const response = await apiClient.get<{ data: LabRequest }>(`${LABREQUEST_BASE_URL}/${labRequestId}`); // Hits LabRequestController@show
  return response.data.data;
};

// recordLabRequestPayment payload might simplify if amount is always full balance
interface RecordDirectLabPaymentPayload {
  payment_method_id: number;
}
export const recordDirectLabRequestPayment = async (labRequestId: number, payload: RecordDirectLabPaymentPayload): Promise<LabRequest> => {
  const response = await apiClient.post<{ data: LabRequest }>(`${LABREQUEST_BASE_URL}/${labRequestId}/pay`, payload);
  return response.data.data;
};

export const clearPendingLabRequestsForVisit = async (visitId: number): Promise<{ message: string; deleted_count: number }> => {
  const response = await apiClient.delete<{ message: string; deleted_count: number }>(`${VISIT_BASE_URL}/${visitId}/lab-requests/clear-pending`);
  return response.data;
};

export const getLabRequestsForVisit = async (
  visitId: number
): Promise<LabRequest[]> => {
  // Backend LabRequestController@indexForVisit returns LabRequestResource::collection
  const response = await apiClient.get<{ data: LabRequest[] }>(
    `${VISIT_BASE_URL}/${visitId}/lab-requests`
  );
  return response.data.data;
};

export const cancelLabRequest = async (labRequestId: number): Promise<void> => {
  await apiClient.delete(`${LABREQUEST_BASE_URL}/${labRequestId}`);
};

export const unpayLabRequest = async (labRequestId: number): Promise<void> => {
  await apiClient.post(`${LABREQUEST_BASE_URL}/${labRequestId}/unpay`);
};

/** Requests a refund for a paid lab request. Does not move money — see applyLabRequestRefund. */
export const requestLabRequestRefund = async (
  labRequestId: number,
  payload: { reason?: string }
): Promise<LabRequestRefund> => {
  const response = await apiClient.post<{ data: LabRequestRefund }>(
    `${LABREQUEST_BASE_URL}/${labRequestId}/refund-requests`,
    payload
  );
  return response.data.data;
};

export interface LabRequestRefundFilters {
  status?: "pending" | "applied" | "all";
  shift_id?: number;
  patient_name?: string;
}

/** Lists refund requests; defaults to pending ones awaiting approval. */
export const getLabRequestRefunds = async (filters: LabRequestRefundFilters = {}): Promise<LabRequestRefund[]> => {
  const response = await apiClient.get<{ data: LabRequestRefund[] }>("/lab-request-refunds", {
    params: { status: "pending", ...filters },
  });
  return response.data.data;
};

/** Applies a pending refund request: reverses the lab request's payment. */
export const applyLabRequestRefund = async (
  refundId: number,
  payload: { payment_method_id: number }
): Promise<LabRequestRefund> => {
  const response = await apiClient.post<{ data: LabRequestRefund }>(
    `/lab-request-refunds/${refundId}/apply`,
    payload
  );
  return response.data.data;
};

export const updateAllLabRequestsBankak = async (visitId: number, paymentMethodId: number): Promise<DoctorVisit> => {
  const response = await apiClient.patch<{ data: DoctorVisit }>(
    `/doctor-visits/${visitId}/update-all-lab-requests-bankak`,
    { payment_method_id: paymentMethodId }
  );
  return response.data.data;
};

interface RecordLabPaymentPayload {
  amount_to_pay: number;
  payment_method_id: number;
  shift_id: number;
}
export const recordLabRequestPayment = async (
  labRequestId: number,
  payload: RecordLabPaymentPayload
): Promise<LabRequest> => {
  // Backend LabRequestController@recordPayment returns LabRequestResource
  const response = await apiClient.post<{ data: LabRequest }>(
    `${LABREQUEST_BASE_URL}/${labRequestId}/pay`,
    payload
  );
  return response.data.data;
};
export const updateLabRequestFlags = async (
  labRequestId: number,
  flags: { hidden?: boolean; no_sample?: boolean; valid?: boolean }
): Promise<LabRequest> => {
  // Backend LabRequestController@update returns LabRequestResource
  const response = await apiClient.put<{ data: LabRequest }>(
    `${LABREQUEST_BASE_URL}/${labRequestId}`,
    flags
  );
  return response.data.data;
};

// Optional: Update other details of a lab request
// export const updateLabRequestDetails = async (labRequestId: number, data: Partial<LabRequest>): Promise<LabRequest> => { ... }
// src/services/labWorkflowService.ts
// ... existing imports ...

// ... existing functions ...

interface PopulateCbcPayload {
  doctor_visit_id_for_sysmex: number; // The DoctorVisit ID that has the Sysmex data
  // main_test_id is implicit from the labrequest route parameter
  main_test_id: number;
}

interface PopulateCbcResponse { // Define based on your backend response
    status: boolean;
    message: string;
    data?: LabRequest; // The updated LabRequest
    cbcObj?: Record<string, unknown>; // Your debug object
}

export const populateCbcResults = async (
  labRequestId: number,
  payload: PopulateCbcPayload
): Promise<PopulateCbcResponse> => {
  const response = await apiClient.post<PopulateCbcResponse>(
    `/labrequests/${labRequestId}/populate-cbc-from-sysmex`,
    payload
  );
  return response.data;
};

interface AddOrganismPayload {
  organism: string;
  sensitive?: string;
  resistant?: string;
}

interface AddOrganismResponse {
  success: boolean;
  message: string;
  data: {
    organism: RequestedOrganism;
    lab_request: LabRequest;
  };
}

export const addOrganism = async (
  labRequestId: number,
  payload: AddOrganismPayload
): Promise<AddOrganismResponse['data']> => {
  const response = await apiClient.post<AddOrganismResponse>(
    `/labrequests/${labRequestId}/add-organism`,
    payload
  );
  return response.data.data;
};

// Get organisms for a lab request
export const getOrganismsForLabRequest = async (
  labRequestId: number
): Promise<RequestedOrganism[]> => {
  const response = await apiClient.get<{ data: RequestedOrganism[] }>(
    `/labrequests/${labRequestId}/organisms`
  );
  return response.data.data;
};

// Update organism
export const updateOrganism = async (
  organismId: number,
  payload: Partial<AddOrganismPayload>
): Promise<RequestedOrganism> => {
  const response = await apiClient.patch<{ data: RequestedOrganism }>(
    `/requested-organisms/${organismId}`,
    payload
  );
  return response.data.data;
};

// Delete organism
export const deleteOrganism = async (organismId: number): Promise<void> => {
  await apiClient.delete(`/requested-organisms/${organismId}`);
};

export const uploadLabRequestImage = async (
  labRequestId: number,
  file: File
): Promise<{ image_url: string }> => {
  const form = new FormData();
  form.append('image', file);
  const response = await apiClient.post<{ image_url: string }>(
    `${LABREQUEST_BASE_URL}/${labRequestId}/upload-image`,
    form,
    { headers: { 'Content-Type': 'multipart/form-data' } }
  );
  return response.data;
};

export const removeLabRequestImage = async (labRequestId: number): Promise<void> => {
  await apiClient.delete(`${LABREQUEST_BASE_URL}/${labRequestId}/remove-image`);
};