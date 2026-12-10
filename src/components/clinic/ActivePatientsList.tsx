// src/components/clinic/ActivePatientsList.tsx
import React, { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import type { Patient } from "../../types/patients";
import type { ActivePatientVisit } from "@/types/patients";
import { AlertCircle, Loader2, Users, ChevronLeft, ChevronRight, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { getActiveClinicPatients } from "@/services/clinicService";
import ActivePatientCard from "./ActivePatientCard";
import PatientInfoDialog from "./PatientInfoDialog";
import type { DoctorVisit } from "@/types/visits";
import { useAuth } from "@/contexts/AuthContext";
import apiClient from "@/services/api";
import { webUrl } from "@/pages/constants";

interface ActivePatientsListProps {
  onPatientSelect: (patient: Patient, visitId: number) => void;
  selectedPatientVisitId: number | null;
  doctorShiftId: number | null; // ID of the selected DoctorShift
  // Or, if DoctorTabs directly gives doctor_id:
  // doctorId: number | null;
}

const ActivePatientsList: React.FC<ActivePatientsListProps> = ({
  onPatientSelect,
  selectedPatientVisitId,
  doctorShiftId,
}) => {

  const { user } = useAuth();
  // Initialise from the prop so the first render already has the correct shift ID.
  // The effect keeps it in sync when the prop changes (e.g. doctor tab switch).
  const [currentDisplayedShiftId, setCurrentDisplayedShiftId] = useState<number | null>(doctorShiftId);
  useEffect(() => {
    setCurrentDisplayedShiftId(doctorShiftId);
  }, [doctorShiftId]);

  // Fetch adjacent shift IDs from the backend — two indexed queries instead of full pagination
  const { data: adjacentShifts } = useQuery<{ previous_id: number | null; next_id: number | null }, Error>({
    queryKey: ['doctorShiftAdjacent', currentDisplayedShiftId],
    queryFn: async () => {
      const response = await apiClient.get<{ previous_id: number | null; next_id: number | null }>(
        `/doctor-shifts/${currentDisplayedShiftId}/adjacent`
      );
      return response.data;
    },
    enabled: !!currentDisplayedShiftId,
  });

  const previousShiftId = adjacentShifts?.previous_id ?? null;
  const nextShiftId = adjacentShifts?.next_id ?? null;

  const targetDoctorShiftId = currentDisplayedShiftId ?? doctorShiftId;
  const isViewingCurrentShift = currentDisplayedShiftId === doctorShiftId;

  const {
    data: visits,
    isLoading,
    isError,
    error,
    isFetching,
  } = useQuery<ActivePatientVisit[], Error>({
    queryKey: [
      "activePatients",
      targetDoctorShiftId,
    ],
    queryFn: async (): Promise<ActivePatientVisit[]> => {
      if (!targetDoctorShiftId) return [];
      const response = await getActiveClinicPatients({
        doctor_shift_id: targetDoctorShiftId,
      });
      // Handle both paginated and non-paginated responses
      if (response && typeof response === 'object' && 'data' in response) {
        return (response as { data: ActivePatientVisit[] }).data;
      }
      return (response as ActivePatientVisit[]) || [];
    },
    // placeholderData: keepPreviousData,
    enabled: !!targetDoctorShiftId,
  });
  const [showPatientInfoDialog, setShowPatientInfoDialog] = useState(false);
  const [patientInfoVisit, setPatientInfoVisit] = useState<DoctorVisit | null>(null);

  const handleProfileClickForList = (visit: DoctorVisit) => {
    setPatientInfoVisit(visit);
    setShowPatientInfoDialog(true);
  };

  if (isLoading && !isFetching) {
    // Show main loader only on initial load of new filter/page
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 text-slate-400">
        <Loader2 className="h-8 w-8 animate-spin" />
        <p className="text-sm">جاري تحميل المرضى...</p>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center">
        <AlertCircle className="h-8 w-8 text-red-500" />
        <p className="text-sm font-semibold text-red-600">فشل في جلب قائمة المرضى النشطين</p>
        <p className="text-xs text-slate-500">{error.message}</p>
      </div>
    );
  }

  const visitsList = Array.isArray(visits) ? visits : [];
  const visiblePatients = visitsList.filter((visit) => {
    if (visit.patient.company_id == null && user?.user_type === 'تامين') {
      return false;
    }
    if (visit.company && user?.user_type === 'خزنه موحده') {
      return false;
    }
    return true;
  });

  const handlePreviousShift = () => {
    if (previousShiftId) {
      setCurrentDisplayedShiftId(previousShiftId);
    }
  };

  const handleNextShift = () => {
    if (nextShiftId) {
      setCurrentDisplayedShiftId(nextShiftId);
    }
  };

  const canNavigatePrevious = previousShiftId !== null;
  // Disable next button only when on current shift (no next shift available)
  const canNavigateNext = nextShiftId !== null;

  const handleViewReport = (doctorShiftId: number) => {
    // Open doctor's clinic report in a new tab
    const reportUrl = `${webUrl}reports/clinic-report-old/pdf?doctor_shift_id=${doctorShiftId}`;
    window.open(reportUrl, '_blank');
  };

  return (
    <div className="flex h-full flex-col" dir="rtl">
      {/* Shift navigation toolbar */}
      {doctorShiftId && (
        <div className="mb-2 flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2 py-1.5">
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="icon"
              onClick={handlePreviousShift}
              disabled={!canNavigatePrevious}
              className="h-7 w-7 rounded-md border-slate-200 text-slate-500 hover:bg-slate-100"
              title="الوردية السابقة"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              onClick={handleNextShift}
              disabled={!canNavigateNext}
              className="h-7 w-7 rounded-md border-slate-200 text-slate-500 hover:bg-slate-100"
              title="الوردية التالية"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </Button>
          </div>

          <span
            className={cn(
              "rounded-full px-2.5 py-1 text-xs font-semibold",
              isViewingCurrentShift
                ? "bg-blue-50 text-blue-600"
                : "bg-amber-50 text-amber-600"
            )}
          >
            {isViewingCurrentShift ? 'الوردية الحالية' : `وردية سابقة #${currentDisplayedShiftId}`}
          </span>

          <Button
            variant="outline"
            size="sm"
            onClick={() => handleViewReport(targetDoctorShiftId!)}
            disabled={!targetDoctorShiftId}
            className="h-7 gap-1 rounded-md border-slate-200 text-slate-600 hover:bg-slate-100"
            title="عرض التقرير"
          >
            <FileText className="h-3.5 w-3.5" />
            التقرير
          </Button>
        </div>
      )}

      {isFetching && (
        <div className="mb-2 flex items-center justify-center gap-1.5 text-xs text-slate-400">
          <Loader2 className="h-3 w-3 animate-spin" />
          جاري تحديث القائمة...
        </div>
      )}

      {visiblePatients.length === 0 && !isLoading && !isFetching ? (
        <div className="flex flex-grow flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-slate-200 bg-slate-50/60 p-6 text-center">
          <Users className="mb-2 h-10 w-10 text-slate-300" />
          <p className="text-sm font-medium text-slate-500">لا يوجد مرضى نشطين</p>
          <p className="text-xs text-slate-400">جرب اختيار طبيب مختلف</p>
        </div>
      ) : (
        <div className="relative flex-grow">
          <div className="absolute inset-0 overflow-y-auto">
            <div className="grid grid-cols-[repeat(auto-fit,300px)] justify-start gap-2.5 p-1">
              {visiblePatients.map((visit: ActivePatientVisit) => (
                <ActivePatientCard
                  key={visit.id}
                  visit={visit}
                  isSelected={selectedPatientVisitId === visit.id}
                  onSelect={onPatientSelect} // Passed down from ClinicPage
                  onProfileClick={handleProfileClickForList}
                  selectedPatientVisitIdInWorkspace={selectedPatientVisitId} // Pass this down
                />
              ))}
            </div>
          </div>
        </div>
      )}

      <PatientInfoDialog
        isOpen={showPatientInfoDialog}
        onOpenChange={setShowPatientInfoDialog}
        visit={patientInfoVisit}
      />
    </div>
  );
};

export default ActivePatientsList;
