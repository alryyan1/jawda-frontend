// src/components/clinic/DoctorsTabs.tsx
import React, { useEffect, useRef } from 'react';
import { Box, CircularProgress, Tooltip, Typography } from '@mui/material';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, Lock, Users } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import type { DoctorShift } from '@/types/doctors';
import type { Patient } from '@/types/patients';
import { getActiveDoctorShifts } from '@/services/clinicService';
import { useAuthorization } from '@/hooks/useAuthorization';
import realtimeService from '@/services/realtimeService';
import { useShiftSelection } from '@/contexts/ShiftSelectionContext';
import './DoctorsTabs.css';

interface DoctorsTabsProps {
  onShiftSelect: (shift: DoctorShift | null) => void;
  activeShiftId: number | null;
  setSelectedPatientVisit: (visit: { patient: Patient; visitId: number } | null) => void;
}

const DoctorsTabs: React.FC<DoctorsTabsProps> = ({ onShiftSelect, activeShiftId }) => {
  const { currentClinicShift, user } = useAuth();
  const { selectedShift } = useShiftSelection();
  // Header shift picker lets the user browse doctor shifts of a shift other
  // than the currently open clinic shift; fall back to the open one otherwise.
  const shiftForDoctorTabs = selectedShift ?? currentClinicShift;
  const tabRefs = useRef<{ [key: number]: HTMLDivElement | null }>({});
  const { hasRole } = useAuthorization();
  const queryClient = useQueryClient();

  const activeShiftsQueryKey = ['activeDoctorShifts', shiftForDoctorTabs?.id] as const;

  // Automatically refetches when shifts are opened/closed from ManageDoctorShiftsDialog.
  const {
    data: doctorShifts = [],
    isLoading,
    error,
  } = useQuery<DoctorShift[], Error>({
    queryKey: activeShiftsQueryKey,
    queryFn: () => getActiveDoctorShifts(shiftForDoctorTabs?.id),
    enabled: !!shiftForDoctorTabs?.id,
    refetchInterval: 30000, // Refetch every 30 seconds
    staleTime: 10000, // Consider data stale after 10 seconds
  });

  // Scroll the active tab into view whenever the active doctor shift changes,
  // e.g. when a patient is selected from the global search.
  useEffect(() => {
    if (!activeShiftId) return;

    const timeoutId = setTimeout(() => {
      tabRefs.current[activeShiftId]?.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
        inline: 'center',
      });
    }, 100);

    return () => clearTimeout(timeoutId);
  }, [activeShiftId]);

  // Keep the list in sync with doctor shifts closed elsewhere in real time.
  useEffect(() => {
    const handleDoctorShiftClosed = (data: { doctor_shift: DoctorShift }) => {
      queryClient.setQueryData<DoctorShift[]>(activeShiftsQueryKey, (oldData) =>
        oldData?.filter((shift) => shift.id !== data.doctor_shift.id),
      );

      if (data.doctor_shift.id === activeShiftId) {
        onShiftSelect(null);
      }
    };

    realtimeService.onDoctorShiftClosed(handleDoctorShiftClosed);

    return () => {
      realtimeService.offDoctorShiftClosed(handleDoctorShiftClosed);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryClient, shiftForDoctorTabs?.id, activeShiftId, onShiftSelect]);

  const visibleShifts = doctorShifts.filter(
    (shift) =>
      shift.user_id_opened === user?.id ||
      hasRole('admin') ||
      user?.user_type === 'خزنه موحده' ||
      user?.user_type === 'تامين',
  );

  if (isLoading) {
    return (
      <Box className="doctors-tabs-state">
        <CircularProgress size={18} />
        <Typography variant="body2" className="doctors-tabs-state__text">
          جاري تحميل الأطباء...
        </Typography>
      </Box>
    );
  }

  if (error) {
    return (
      <Box className="doctors-tabs-state doctors-tabs-state--error">
        <AlertCircle size={18} />
        <Box>
          <Typography variant="body2" className="doctors-tabs-state__title">
            فشل في تحميل الأطباء النشطين
          </Typography>
          <Typography variant="caption" className="doctors-tabs-state__text">
            {error.message || 'حدث خطأ غير متوقع'}
          </Typography>
        </Box>
      </Box>
    );
  }

  if (visibleShifts.length === 0) {
    return (
      <Box className="doctors-tabs-state">
        <Users size={18} className="doctors-tabs-state__icon" />
        <Typography variant="body2" className="doctors-tabs-state__text">
          لا توجد ورديات أطباء نشطة
        </Typography>
      </Box>
    );
  }

  return (
    <Box className="doctors-tabs-scroll">
      {visibleShifts.map((shift) => {
        const isActive = activeShiftId === shift.id;
        const isClosed = !shift.status;
        const cashPct = shift.doctor_cash_percentage;
        const companyPct = shift.doctor_company_percentage;
        const staticWage = shift.doctor_static_wage;
        const hasStaticWage = staticWage != null && staticWage > 0;

        const tooltipTitle = [
          shift.doctor_specialist_name,
          hasStaticWage ? `أجر ثابت: ${staticWage}` : null,
          isClosed ? 'وردية مغلقة' : null,
        ]
          .filter(Boolean)
          .join(' • ');

        return (
          <Tooltip key={shift.id} title={tooltipTitle || ''} placement="bottom" arrow>
            <Box
              ref={(el) => {
                tabRefs.current[shift.id] = el as HTMLDivElement | null;
              }}
              onClick={() => onShiftSelect(shift)}
              className={`doctor-tab ${isActive ? 'doctor-tab--active' : ''} ${
                isClosed ? 'doctor-tab--closed' : ''
              }`}
            >
              {isClosed && <Lock size={13} className="doctor-tab__lock-icon" />}

              <Box className="doctor-tab__info">
                <Typography className="doctor-tab__name" noWrap>
                  {shift.doctor_name}
                </Typography>

                {(cashPct != null || companyPct != null || hasStaticWage) && (
                  <Box className="doctor-tab__meta">
                    {cashPct != null && <span>{cashPct}%</span>}
                    {cashPct != null && companyPct != null && (
                      <span className="doctor-tab__meta-divider">•</span>
                    )}
                    {companyPct != null && <span>{companyPct}%</span>}
                    {hasStaticWage && <span className="doctor-tab__static-badge">ثابت</span>}
                  </Box>
                )}
              </Box>

              {shift.patients_count > 0 && (
                <span className="doctor-tab__count">
                  {shift.patients_count > 99 ? '99+' : shift.patients_count}
                </span>
              )}
            </Box>
          </Tooltip>
        );
      })}
    </Box>
  );
};

export default DoctorsTabs;
