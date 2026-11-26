import apiClient from '@/services/api';
import type { SendWhatsAppResult } from '@/types/doses';

export type VisitDocumentType =
  | 'prescriptions'
  | 'lab'
  | 'vitals'
  | 'medical_history'
  | 'summary'
  | 'admission_report'
  | 'medical_report';

export const sendVisitDocumentWhatsApp = async (
  visitId: number,
  documentType: VisitDocumentType,
  phone?: string
): Promise<SendWhatsAppResult> => {
  const response = await apiClient.post<SendWhatsAppResult>(
    `/doctor-visits/${visitId}/send-document-whatsapp`,
    { document_type: documentType, ...(phone ? { phone } : {}) },
    { suppressToast: true } as any
  );
  return response.data;
};
