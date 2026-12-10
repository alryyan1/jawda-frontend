// src/components/clinic/ActivePatientCard.tsx
import React, { useState } from "react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { UserCircle, Smartphone } from "lucide-react";
import { cn } from "@/lib/utils";

import type { ActivePatientVisit, Patient } from "@/types/patients";
import Badge from "@mui/material/Badge";

interface ActivePatientCardProps {
  visit: ActivePatientVisit;
  isSelected: boolean;
  onSelect: (patient: Patient, visitId: number) => void;
  onProfileClick: (visit: any) => void;
  selectedPatientVisitIdInWorkspace: number | null; // kept for API parity
}

const ActivePatientCard: React.FC<ActivePatientCardProps> = ({
  visit,
  isSelected,
  onSelect,
  onProfileClick,
  selectedPatientVisitIdInWorkspace,
}) => {
  const [isClickAnimating, setIsClickAnimating] = useState(false);
  const handleCardClick = () => {
    // Trigger scale animation briefly on click
    setIsClickAnimating(true);
    setTimeout(() => setIsClickAnimating(false), 400);
    onSelect(visit.patient, visit.id);
  };

  const handleProfileButtonClick = (event: React.MouseEvent) => {
    event.stopPropagation();
    onProfileClick(visit);
  };

  const queueNumberOrVisitId = visit.number || visit.id;
  const hasBalanceDue = visit.requested_services_count > 0 && visit.balance_due > 0;
  const isSettled = visit.requested_services_count > 0 && visit.balance_due <= 0;

  return (
    <Card
      className={cn(
        "relative flex h-11 w-[300px] flex-row items-center gap-2.5 overflow-hidden rounded-lg border px-3 py-2 cursor-pointer transition-all duration-150",
        isSelected
          ? "border-blue-500 bg-blue-50 shadow-md"
          : "border-slate-200 bg-white hover:border-slate-300 hover:shadow-sm",
        isClickAnimating && "scale-[1.02]"
      )}
      data-selected-in-workspace={(selectedPatientVisitIdInWorkspace === visit.id).toString()}
      onClick={handleCardClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") handleCardClick();
      }}
      aria-selected={isSelected}
      aria-label={`اختيار ${visit.patient.name}, رقم ${queueNumberOrVisitId}`}
    >
      {isSelected && (
        <span className="absolute inset-y-0 start-0 w-1 bg-blue-500" aria-hidden="true" />
      )}

      {/* Queue number / status badge */}
      <div
        className={cn(
          "flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-md text-xs font-bold",
          visit.company
            ? "border border-pink-200 bg-pink-50 text-pink-600"
            : hasBalanceDue
              ? "bg-red-500 text-white"
              : isSettled
                ? "bg-green-500 text-white"
                : "border border-slate-200 bg-slate-100 text-slate-600"
        )}
        title={visit.company ? `مريض شركة - رقم: ${queueNumberOrVisitId}` : `رقم: ${queueNumberOrVisitId}`}
      >
        {queueNumberOrVisitId}
      </div>

      {/* Patient info */}
      <div className="min-w-0 flex-grow">
        <div className="flex items-center gap-1">
          <p className="truncate text-sm font-semibold leading-tight text-slate-800">
            {visit.patient.name}
          </p>
          {visit.is_online && (
            <span title="حجز إلكتروني">
              <Smartphone className="h-3 w-3 flex-shrink-0 text-blue-500" />
            </span>
          )}
        </div>
      </div>

      {/* Profile button with services-count badge */}
      <Badge
        badgeContent={
          visit.requested_services_count > 0
            ? visit.requested_services_count
            : null
        }
        color="secondary"
        anchorOrigin={{ vertical: "top", horizontal: "left" }}
        sx={{
          "& .MuiBadge-badge": {
            fontSize: "0.5rem",
            height: "12px",
            minWidth: "12px",
            padding: "0 3px",
            ...(visit.requested_services_count > 0
              ? {
                  backgroundColor:
                    visit.status === "payment_pending" ? "#ef4444" : "#16a34a",
                  color: "#fff",
                }
              : {}),
          },
        }}
      >
        <Button
          variant="ghost"
          size="icon"
          className="h-6 w-6 rounded-full flex-shrink-0 p-0 text-slate-400 hover:text-blue-600 hover:bg-blue-50"
          onClick={handleProfileButtonClick}
          title="عرض الملف الشخصي"
          aria-label={`عرض الملف الشخصي لـ ${visit.patient.name}`}
        >
          <UserCircle className="h-4 w-4" />
        </Button>
      </Badge>
    </Card>
  );
};

export default ActivePatientCard;
