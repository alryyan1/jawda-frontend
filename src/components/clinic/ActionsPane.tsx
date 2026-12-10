// src/components/clinic/ActionsPane.tsx
import React, { useCallback, useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  Tooltip,
  Divider,
  Box,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  Badge,
} from "@mui/material";
import { MedicalServices as BriefcaseMedical } from "@mui/icons-material";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faSitemap,
  faGlobe,
  faUserDoctor,
  faCalculator,
  faBook,
  faMoneyBill
} from "@fortawesome/free-solid-svg-icons";
import ManageDoctorShiftsDialog from "./ManageDoctorShiftsDialog";
import DoctorCredits from "./DoctorCredits";
// Removed shadcn dialog in favor of MUI Dialog
import { useAuth } from "@/contexts/AuthContext";
import ShiftSummaryDialog from "./ShiftSummaryDialog";
import OnlineAppointmentsDialog from "./OnlineAppointmentsDialog";
import type { DoctorShift, OnlineAppointment } from "@/types/doctors";
import type { ActivePatientVisit } from "@/types/patients";
import { webUrl } from "@/pages/constants";
import { fetchDoctorAppointments } from "@/services/firestoreDoctorService";

interface ActionsPaneProps {
  showRegistrationForm: boolean;
  onToggleRegistrationForm: () => void;
  onDoctorShiftSelectedFromFinder: (shift: DoctorShift) => void;
  onDoctorShiftClosed?: (doctorShiftId: number) => void;
  activeDoctorShift: DoctorShift | null;
  onOpenFinancialSummary: () => void;
}

const actionButtonSx = {
  width: 44,
  height: 44,
  borderRadius: 2,
  transition: "background-color 0.15s ease, transform 0.15s ease",
  "&:hover": {
    backgroundColor: "action.hover",
    transform: "translateY(-1px)",
  },
} as const;

const ActionsPane: React.FC<ActionsPaneProps> = ({
  showRegistrationForm,
  onToggleRegistrationForm,
  onDoctorShiftClosed,
  activeDoctorShift,
  onOpenFinancialSummary,
}) => {
  const { currentClinicShift, user: authUser } = useAuth();
  const queryClient = useQueryClient();
  const [onlineAppointments, setOnlineAppointments] = useState<OnlineAppointment[]>([]);

  const handleVisitAdded = useCallback((newVisit: ActivePatientVisit) => {
    if (!activeDoctorShift) return;
    queryClient.setQueryData<ActivePatientVisit[]>(
      ['activePatients', activeDoctorShift.id],
      (old) => [newVisit, ...(old ?? [])]
    );
  }, [activeDoctorShift, queryClient]);
  // Placeholder permissions
  const canManageDoctorShifts = authUser?.user_type !== 'تامين';
  const canManageDcotorCredits = authUser?.user_type !== 'تامين';
  const canViewInsuranceReport = authUser?.user_type === 'تامين';
  const canViewGeneralReport = authUser?.user_type !== 'تامين';
  const [showShiftSummaryDialog, setShowShiftSummaryDialog] = useState(false);
  const [isDoctorCreditsOpen, setIsDoctorCreditsOpen] = useState(false);
  const [isOnlineAppointmentsOpen, setIsOnlineAppointmentsOpen] = useState(false);

  useEffect(() => {
    if (activeDoctorShift && activeDoctorShift.firebase_id) {
      fetchDoctorAppointments(activeDoctorShift.firebase_id, new Date().toISOString().split('T')[0])
        .then(appointments => {
          setOnlineAppointments(appointments);
        })
        .catch(error => {
          console.error('Error fetching appointments for active doctor shift:', error);
        });
    }
  }, [activeDoctorShift]);

  return (
    <>
      <Box
        sx={{
          height: "100%",
          width: 60,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 0.5,
          py: 1.5,
          backgroundColor: "#ffffff",
          borderRight: "1px solid #e2e8f0",
          boxShadow: "0 1px 2px rgba(15, 23, 42, 0.04)",
          overflowY: "auto",
          direction: "rtl", // Arabic RTL direction
        }}
      >
        {canViewGeneralReport && (
          <Tooltip title="التقرير العام" placement="left">
            <IconButton
              onClick={() => {
                const url = `${webUrl}reports/doctor-shifts/pdf?shift_id=${currentClinicShift?.id}&user_opened=${authUser?.id}`;
                window.open(url, '_blank', 'noopener,noreferrer');
              }}
              sx={{ ...actionButtonSx, color: "success.main" }}
            >
              <FontAwesomeIcon icon={faSitemap} />
            </IconButton>
          </Tooltip>
        )}

        {(canManageDoctorShifts || canManageDcotorCredits) && (
          <Divider flexItem sx={{ width: "60%", my: 0.5 }} />
        )}

        {canManageDoctorShifts && (
          <Tooltip title="أطبائي" placement="left">
            <ManageDoctorShiftsDialog
              currentClinicShiftId={currentClinicShift?.id ?? null}
              currentUserId={1} // TODO: Get from auth context when available
              onDoctorShiftClosed={onDoctorShiftClosed}
              triggerButton={
                <IconButton title="أطبائي" sx={actionButtonSx}>
                  <FontAwesomeIcon icon={faUserDoctor} />
                </IconButton>
              }
            />
          </Tooltip>
        )}

        {canManageDcotorCredits && (
          <Tooltip title="استحقاقات الأطباء" placement="left">
            <IconButton
              onClick={() => setIsDoctorCreditsOpen(true)}
              sx={{ ...actionButtonSx, color: "info.main" }}
              aria-label="استحقاقات الأطباء"
            >
              <BriefcaseMedical />
            </IconButton>
          </Tooltip>
        )}

        <Divider flexItem sx={{ width: "60%", my: 0.5 }} />

        <Tooltip title="الملخص المالي" placement="left">
          <IconButton
            onClick={onOpenFinancialSummary}
            sx={{ ...actionButtonSx, color: "warning.main" }}
            aria-label="الملخص المالي"
          >
            <FontAwesomeIcon icon={faCalculator} />
          </IconButton>
        </Tooltip>

        <Tooltip title="الفئات" placement="left">
          <IconButton
            onClick={() => {
              window.open(`./cash-reconciliation`, '_blank', 'noopener,noreferrer');
            }}
            sx={{ ...actionButtonSx, color: "success.main" }}
            aria-label="الفئات"
          >
            <FontAwesomeIcon icon={faMoneyBill} />
          </IconButton>
        </Tooltip>

        {canViewInsuranceReport && (
          <Tooltip title="تقرير التأمين" placement="left">
            <IconButton
              onClick={() => {
                const url = `${webUrl}reports/insurance/pdf`;
                window.open(url, '_blank', 'noopener,noreferrer');
              }}
              sx={{ ...actionButtonSx, color: "primary.main" }}
              aria-label="تقرير التأمين"
            >
              <FontAwesomeIcon icon={faBook} />
            </IconButton>
          </Tooltip>
        )}

        {authUser?.user_type !== 'خزنه موحده' && (
          <>
            <Divider flexItem sx={{ width: "60%", my: 0.5 }} />
            <Tooltip title="الحجوزات الإلكترونية" placement="left">
              <IconButton
                onClick={() => setIsOnlineAppointmentsOpen(true)}
                disabled={!activeDoctorShift}
                sx={{ ...actionButtonSx, color: "secondary.main" }}
              >
                <Badge
                  sx={{ p: 0, m: 0 }}
                  anchorOrigin={{ horizontal: 'left', vertical: 'top' }}
                  badgeContent={onlineAppointments.length}
                  color="error"
                  invisible={onlineAppointments.length === 0}
                >
                  <FontAwesomeIcon icon={faGlobe} />
                </Badge>
              </IconButton>
            </Tooltip>
          </>
        )}
      </Box>

      {currentClinicShift && (
        <ShiftSummaryDialog
          isOpen={showShiftSummaryDialog}
          onOpenChange={setShowShiftSummaryDialog}
          shift={currentClinicShift}
        />
      )}

      {/* Doctor Credits Dialog (MUI) */}
      <Dialog open={isDoctorCreditsOpen} onClose={() => setIsDoctorCreditsOpen(false)} fullWidth maxWidth="700">
        <DialogTitle>استحقاقات الأطباء</DialogTitle>
        <DialogContent dividers>
          <DoctorCredits
            setAllMoneyUpdatedLab={() => { }}
            user={{ id: authUser?.id ?? 0, isAdmin: !!authUser?.roles?.some(r => r.name === 'admin') }}
          />
        </DialogContent>
      </Dialog>

      {/* Online Appointments Dialog */}
      <OnlineAppointmentsDialog
        isOpen={isOnlineAppointmentsOpen}
        onClose={() => setIsOnlineAppointmentsOpen(false)}
        activeDoctorShift={activeDoctorShift}
        onVisitAdded={handleVisitAdded}
      />
    </>
  );
};

export default ActionsPane;
