import React, { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import Paper from '@mui/material/Paper';
import Divider from '@mui/material/Divider';
import Button from '@mui/material/Button';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import IconButton from '@mui/material/IconButton';
import { Male, Female } from '@mui/icons-material';
import { BedDouble, ClipboardList, FileText, FlaskConical, HeartPulse, MessageCircle, Pill, Printer, Send } from 'lucide-react';
import { toast } from 'sonner';
import dayjs from 'dayjs';
import { getDoctorVisitById, getSameFileVisits } from '@/services/visitService';
import { getMedicalHistory } from '@/services/patientMedicalHistoryService';
import { getVisitSummaryPdfUrl, getVisitShortStayAdmissionPdfUrl } from '@/services/visitSummaryService';
import {
  getVisitVitalsPdfUrl,
  getVisitPrescriptionsPdfUrl,
  getPatientMedicalHistoryPdfUrl,
  getVisitLabReportPdfUrl,
  sendVisitDocumentsWhatsAppMenu,
} from '@/services/visitDocumentsService';
import { startVisitMedicalReport, getVisitMedicalReportPdfUrl } from '@/services/visitMedicalReportService';
import type { VisitDocumentType } from '@/services/visitDocumentWhatsAppService';
import type { DoctorVisit } from '@/types/visits';
import type { ActivePatientVisit } from '@/types/patients';
import type { PatientMedicalHistory } from '@/types/medicalHistory';

import SendVisitDocumentWhatsAppDialog from './SendVisitDocumentWhatsAppDialog';
import MedicalActionGrid, { type SectionKey } from './MedicalActionGrid';
import PatientInfoSection from './sections/PatientInfoSection';
import ServicesSection from './sections/ServicesSection';
import LabResultsSection from './sections/LabResultsSection';
import VisitNotesSection from './sections/VisitNotesSection';
import MedicalHistorySection from './sections/MedicalHistorySection';
import VitalsSection from './sections/VitalsSection';
import SystemsReviewSection from './sections/SystemsReviewSection';
import DiagnosisSection from './sections/DiagnosisSection';
import MedicalReportSection from './sections/MedicalReportSection';
import AppointmentSection from './sections/AppointmentSection';
import AttachmentsSection from './sections/AttachmentsSection';
import PrescriptionsSection from './sections/PrescriptionsSection';
import DosesSection from './sections/DosesSection';
import IntakeOutputSection from './sections/IntakeOutputSection';
import TeethSection from './sections/TeethSection';
import FileVisitsSection from './sections/FileVisitsSection';
import LabReportPdfPreviewDialog from '@/components/common/LabReportPdfPreviewDialog';

interface PatientWorkspaceProps {
  visitId: number;
  initialVisit: ActivePatientVisit | null;
  /** Whether the "current visit" vitals form is pinned as a side panel instead of shown inline in the vitals tab. */
  isVitalsPinned?: boolean;
  onToggleVitalsPinned?: () => void;
  /** Switches the workspace to another visit — used by the "same file" list to jump between a patient's registrations. */
  onSelectVisit?: (visitId: number) => void;
}

// A print-menu row: the icon+label area opens/downloads the PDF, the trailing
// WhatsApp icon button sends that same document to the patient's companion —
// two independent actions sharing one row, each closing the menu on click.
const DocumentMenuItem: React.FC<{
  icon: React.ReactNode;
  label: string;
  disabled?: boolean;
  onPrint: () => void;
  onSendWhatsApp: () => void;
}> = ({ icon, label, disabled, onPrint, onSendWhatsApp }) => (
  <MenuItem disableRipple disabled={disabled} sx={{ display: 'flex', alignItems: 'center', gap: 0.5, pr: 1 }}>
    <Box
      sx={{ display: 'flex', alignItems: 'center', gap: 1, flex: 1, cursor: disabled ? 'default' : 'pointer' }}
      onClick={disabled ? undefined : onPrint}
    >
      <ListItemIcon sx={{ minWidth: 32 }}>{icon}</ListItemIcon>
      <ListItemText>{label}</ListItemText>
    </Box>
    <IconButton
      size="small"
      color="success"
      disabled={disabled}
      title={`إرسال ${label} عبر واتساب للمرافق`}
      onClick={onSendWhatsApp}
    >
      <MessageCircle size={14} />
    </IconButton>
  </MenuItem>
);



const PatientWorkspace: React.FC<PatientWorkspaceProps> = ({
  visitId,
  initialVisit,
  isVitalsPinned,
  onToggleVitalsPinned,
  onSelectVisit,
}) => {
  const queryClient = useQueryClient();
  const [activeSection, setActiveSection] = useState<SectionKey>('info');
  const [printMenuAnchor, setPrintMenuAnchor] = useState<null | HTMLElement>(null);
  const [whatsappDoc, setWhatsappDoc] = useState<{ type: VisitDocumentType; label: string } | null>(null);
  const [printDialog, setPrintDialog] = useState<{
    open: boolean;
    loading: boolean;
    url: string | null;
    title: string;
    fileName: string;
  }>({ open: false, loading: false, url: null, title: '', fileName: '' });

  const printDocument = async (title: string, fileName: string, fetchUrl: () => Promise<string>, errorMessage: string) => {
    setPrintDialog({ open: true, loading: true, url: null, title, fileName });
    try {
      const url = await fetchUrl();
      setPrintDialog(prev => ({ ...prev, url, loading: false }));
    } catch {
      toast.error(errorMessage);
      setPrintDialog(prev => ({ ...prev, open: false, loading: false }));
    }
  };

  // Visit data
  const { data: visit, isLoading: isLoadingVisit } = useQuery<DoctorVisit>({
    queryKey: ['doctorVisit', visitId],
    queryFn: () => getDoctorVisitById(visitId),
    enabled: !!visitId,
  });

  // Other visits sharing this visit's File — used only to flag how many days
  // old this visit is relative to the file's most recent one.
  const { data: sameFileVisits = [] } = useQuery<DoctorVisit[]>({
    queryKey: ['sameFileVisits', visitId],
    queryFn: () => getSameFileVisits(visitId),
    enabled: !!visit?.file_id,
  });

  const daysSinceLastVisit = (() => {
    if (!visit?.visit_date || sameFileVisits.length < 2) return null;
    const latestVisitDate = sameFileVisits.reduce(
      (latest, v) => (v.visit_date > latest ? v.visit_date : latest),
      sameFileVisits[0].visit_date
    );
    const diffDays = dayjs(latestVisitDate).diff(dayjs(visit.visit_date), 'day');
    return diffDays > 0 ? diffDays : null;
  })();

  // Resolve patient id from either the fetched visit or the initial snapshot
  const patientId = visit?.patient_id ?? initialVisit?.patient_id;

  // Refresh lab data every time the doctor opens the lab tab, so newly entered results/requests show up immediately.
  useEffect(() => {
    if (activeSection === 'lab' && visitId) {
      queryClient.invalidateQueries({ queryKey: ['doctorVisit', visitId] });
      queryClient.invalidateQueries({ queryKey: ['labRequestForEntry'] });
    }
  }, [activeSection, visitId, queryClient]);

  // Medical history (vitals, history, systems)
  const { data: medHistory, isLoading: isLoadingMedHistory } = useQuery<PatientMedicalHistory>({
    queryKey: ['medicalHistory', patientId],
    queryFn: () => getMedicalHistory(patientId!),
    enabled: !!patientId,
  });

  // Use initialVisit patient while visit data loads, for the identity bar
  const patient = visit?.patient ?? initialVisit?.patient;
  const visitStatus = visit?.status ?? initialVisit?.status;

  // Sends the "visit_documents_menu" WhatsApp template (medical report /
  // diagnosis / prescription / lab result quick-reply buttons) to this visit's patient.
  const sendDocumentsMenuMutation = useMutation({
    mutationFn: () => sendVisitDocumentsWhatsAppMenu(visitId),
    onSuccess: result => {
      if (result.success) {
        toast.success('تم إرسال قائمة المستندات عبر واتساب');
      } else {
        toast.error(result.error || 'فشل إرسال قائمة المستندات');
      }
    },
    onError: (error: { response?: { data?: { error?: string } } }) => {
      toast.error(error.response?.data?.error || 'فشل إرسال قائمة المستندات');
    },
  });

  // Combined loading check for visit
  if (isLoadingVisit && !initialVisit) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%' }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
      {/* Identity bar */}
      <Paper
        elevation={0}
        square
        sx={{
          px: 2,
          py: 1.25,
          borderBottom: '1px solid',
          borderColor: 'divider',
          display: 'flex',
          alignItems: 'center',
          gap: 1,
          flexWrap: 'wrap',
          bgcolor: 'background.paper',
          flexShrink: 0,
        }}
      >
        {/* Gender icon + Name */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
       
          <Typography variant="subtitle1" fontWeight={700} sx={{ fontSize: '1rem' }}>
            {patient?.name ?? '—'}
          </Typography>
        </Box>

        <Divider orientation="vertical" flexItem />

        {/* Age */}
        <Typography variant="body2" color="text.secondary">
          {patient?.full_age ?? (patient?.age_year ? `${patient.age_year} سنة` : '—')}
        </Typography>
        <Divider orientation="vertical" flexItem />

        {/* File number + visit id */}
   
          {/* visit date */}
        {visit?.created_at && (
          <Typography variant="body2" color="text.secondary">
            {new Date(visit.created_at).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' })}
          </Typography>
        )}
        {daysSinceLastVisit != null && (
          <Chip
            label={`منذ ${daysSinceLastVisit} ${daysSinceLastVisit === 1 ? 'يوم' : 'أيام'} من آخر زيارة`}
            size="small"
            color="warning"
            variant="outlined"
            sx={{ fontSize: '0.72rem', height: 22 }}
          />
        )}
        {/* Company */}
        {patient?.company_id && (
          <Chip
            label={(patient.company as any)?.name ?? 'شركة تأمين'}
            size="small"
            sx={{
              fontSize: '0.72rem',
              height: 22,
              bgcolor: 'rgba(236,72,153,0.12)',
              color: 'rgb(219,39,119)',
              border: '1px solid rgba(236,72,153,0.3)',
            }}
          />
        )}

       
        {/* Loading indicator while visit is fetching in background */}
        {isLoadingVisit && (
          <CircularProgress size={14} />
        )}

        <Box sx={{ flex: 1 }} />

        <Button
          size="small"
          variant="outlined"
          startIcon={<Printer size={16} />}
          onClick={(e) => setPrintMenuAnchor(e.currentTarget)}
        >
          المستندات
        </Button>
        {/* <Button
          size="small"
          variant="outlined"
          color="success"
          startIcon={
            sendDocumentsMenuMutation.isPending ? (
              <CircularProgress size={14} color="inherit" />
            ) : (
              <Send size={16} />
            )
          }
          disabled={sendDocumentsMenuMutation.isPending}
          onClick={() => sendDocumentsMenuMutation.mutate()}
        >
          إرسال المستندات عبر واتساب
        </Button> */}
        <Menu
          anchorEl={printMenuAnchor}
          open={Boolean(printMenuAnchor)}
          onClose={() => setPrintMenuAnchor(null)}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
          transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        >
          <DocumentMenuItem
            icon={<Pill size={16} />}
            label="الوصفات"
            onPrint={() => {
              setPrintMenuAnchor(null);
              printDocument(
                'الوصفات الطبية',
                `visit-prescriptions-${visitId}.pdf`,
                () => getVisitPrescriptionsPdfUrl(visitId),
                'فشل إنشاء ملف الوصفات الطبية'
              );
            }}
            onSendWhatsApp={() => {
              setPrintMenuAnchor(null);
              setWhatsappDoc({ type: 'prescriptions', label: 'الوصفات الطبية' });
            }}
          />
          <DocumentMenuItem
            icon={<FlaskConical size={16} />}
            label="المختبر"
            onPrint={() => {
              setPrintMenuAnchor(null);
              printDocument(
                'نتائج المختبر',
                `visit-lab-report-${visitId}.pdf`,
                () => getVisitLabReportPdfUrl(visitId),
                'فشل إنشاء تقرير المختبر'
              );
            }}
            onSendWhatsApp={() => {
              setPrintMenuAnchor(null);
              setWhatsappDoc({ type: 'lab', label: 'نتيجة المختبر' });
            }}
          />
          <DocumentMenuItem
            icon={<HeartPulse size={16} />}
            label="العلامات الحيوية"
            onPrint={() => {
              setPrintMenuAnchor(null);
              printDocument(
                'العلامات الحيوية',
                `visit-vitals-${visitId}.pdf`,
                () => getVisitVitalsPdfUrl(visitId),
                'فشل إنشاء ملف العلامات الحيوية'
              );
            }}
            onSendWhatsApp={() => {
              setPrintMenuAnchor(null);
              setWhatsappDoc({ type: 'vitals', label: 'العلامات الحيوية' });
            }}
          />
          <DocumentMenuItem
            icon={<ClipboardList size={16} />}
            label="التاريخ المرضي"
            disabled={!patientId}
            onPrint={() => {
              setPrintMenuAnchor(null);
              printDocument(
                'التاريخ المرضي',
                `medical-history-${patientId}.pdf`,
                () => getPatientMedicalHistoryPdfUrl(patientId!),
                'فشل إنشاء ملف التاريخ المرضي'
              );
            }}
            onSendWhatsApp={() => {
              setPrintMenuAnchor(null);
              setWhatsappDoc({ type: 'medical_history', label: 'التاريخ المرضي' });
            }}
          />
          <DocumentMenuItem
            icon={<Printer size={16} />}
            label="الملخص"
            onPrint={() => {
              setPrintMenuAnchor(null);
              printDocument(
                'ملخص الزيارة',
                `visit-summary-${visitId}.pdf`,
                () => getVisitSummaryPdfUrl(visitId),
                'فشل إنشاء ملخص الزيارة'
              );
            }}
            onSendWhatsApp={() => {
              setPrintMenuAnchor(null);
              setWhatsappDoc({ type: 'summary', label: 'ملخص الزيارة' });
            }}
          />
          <DocumentMenuItem
            icon={<FileText size={16} />}
            label="التقرير الطبي"
            onPrint={() => {
              setPrintMenuAnchor(null);
              printDocument(
                'التقرير الطبي',
                `visit-medical-report-${visitId}.pdf`,
                async () => {
                  const report = await startVisitMedicalReport(visitId);
                  return getVisitMedicalReportPdfUrl(report.id);
                },
                'فشل إنشاء التقرير الطبي'
              );
            }}
            onSendWhatsApp={() => {
              setPrintMenuAnchor(null);
              setWhatsappDoc({ type: 'medical_report', label: 'التقرير الطبي' });
            }}
          />
          <DocumentMenuItem
            icon={<BedDouble size={16} />}
            label="General Admission Report"
            onPrint={() => {
              setPrintMenuAnchor(null);
              printDocument(
                'General Admission Report',
                `general-admission-report-${visitId}.pdf`,
                () => getVisitShortStayAdmissionPdfUrl(visitId),
                'فشل إنشاء تقرير الإقامة العام'
              );
            }}
            onSendWhatsApp={() => {
              setPrintMenuAnchor(null);
              setWhatsappDoc({ type: 'admission_report', label: 'تقرير الإقامة العام' });
            }}
          />
        </Menu>
      </Paper>

      {/* Medical action grid */}
      <MedicalActionGrid
        activeSection={activeSection}
        onSectionChange={setActiveSection}
        visit={initialVisit}
      />

      {/* Section content */}
      <Box sx={{ flex: 1, overflowY: 'auto' }}>
        {activeSection === 'info' && (
          <Box sx={{ display: 'flex', alignItems: 'flex-start' }}>
            <Box >
              <PatientInfoSection visit={visit} />
            </Box>
            <Box >
              {/* <FileVisitsSection visit={visit} onSelectVisit={onSelectVisit} /> */}
            </Box>
          </Box>
        )}
        {activeSection === 'diagnosis' && (
          <DiagnosisSection visit={visit} />
        )}
        {activeSection === 'report' && (
          <MedicalReportSection visit={visit} onSelectVisit={onSelectVisit} />
        )}
        {activeSection === 'appointments' && (
          <AppointmentSection patientId={patientId} defaultDoctorId={visit?.doctor_id} />
        )}
        {activeSection === 'attachments' && (
          <AttachmentsSection visit={visit} />
        )}
        {activeSection === 'prescriptions' && (
          <PrescriptionsSection visit={visit} />
        )}
        {activeSection === 'doses' && (
          <DosesSection visit={visit} />
        )}
        {activeSection === 'intake_output' && (
          <IntakeOutputSection visit={visit} />
        )}
        {activeSection === 'services' && (
          <ServicesSection visit={visit} />
        )}
        {activeSection === 'lab' && (
          <LabResultsSection visit={visit} />
        )}
        {activeSection === 'notes' && (
          <VisitNotesSection visit={visit} />
        )}
        {activeSection === 'history' && (
          <MedicalHistorySection
            patientId={patientId}
            medHistory={medHistory}
            isLoading={isLoadingMedHistory}
          />
        )}
        {activeSection === 'vitals' && (
          <VitalsSection
            patientId={patientId}
            visitId={visit?.id}
            medHistory={medHistory}
            isLoading={isLoadingMedHistory}
            isVitalsPinned={isVitalsPinned}
            onToggleVitalsPinned={onToggleVitalsPinned}
          />
        )}
        {activeSection === 'systems' && (
          <SystemsReviewSection
            patientId={patientId}
            medHistory={medHistory}
            isLoading={isLoadingMedHistory}
          />
        )}
        {activeSection === 'teeth' && (
          <TeethSection visit={visit} />
        )}
      </Box>

      <LabReportPdfPreviewDialog
        isOpen={printDialog.open}
        onOpenChange={(open) => {
          setPrintDialog(prev => ({ ...prev, open, url: open ? prev.url : null }));
        }}
        pdfUrl={printDialog.url}
        title={printDialog.title}
        fileName={printDialog.fileName}
        isLoading={printDialog.loading}
      />

      <SendVisitDocumentWhatsAppDialog
        open={!!whatsappDoc}
        onClose={() => setWhatsappDoc(null)}
        visitId={visitId}
        documentType={whatsappDoc?.type ?? null}
        label={whatsappDoc?.label ?? ''}
      />
    </Box>
  );
};

export default PatientWorkspace;
