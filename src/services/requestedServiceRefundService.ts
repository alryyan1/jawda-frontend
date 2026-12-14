// src/services/requestedServiceRefundService.ts
import apiClient from './api';
import type { RequestedServiceRefund } from '@/types/services';

const REQ_SERVICE_URL = '/requested-services';

/** Requests a refund for a paid requested service. Does not move money — see applyRequestedServiceRefund. */
export const requestServiceRefund = async (
  requestedServiceId: number,
  payload: { reason?: string },
): Promise<RequestedServiceRefund> => {
  const response = await apiClient.post<{ data: RequestedServiceRefund }>(
    `${REQ_SERVICE_URL}/${requestedServiceId}/refund-requests`,
    payload,
  );
  return response.data.data;
};

export interface RequestedServiceRefundFilters {
  status?: 'pending' | 'applied' | 'all';
  shift_id?: number;
  patient_name?: string;
}

/** Lists refund requests; defaults to pending ones awaiting approval. */
export const getRequestedServiceRefunds = async (
  filters: RequestedServiceRefundFilters = {},
): Promise<RequestedServiceRefund[]> => {
  const response = await apiClient.get<{ data: RequestedServiceRefund[] }>('/requested-service-refunds', {
    params: { status: 'pending', ...filters },
  });
  return response.data.data;
};

/** Applies a pending refund request: reverses the requested service's payment. */
export const applyRequestedServiceRefund = async (
  refundId: number,
  payload: { payment_method_id: number },
): Promise<RequestedServiceRefund> => {
  const response = await apiClient.post<{ data: RequestedServiceRefund }>(
    `/requested-service-refunds/${refundId}/apply`,
    payload,
  );
  return response.data.data;
};
