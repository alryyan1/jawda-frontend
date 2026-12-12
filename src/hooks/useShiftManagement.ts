// src/hooks/useShiftManagement.ts
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import {
  getCurrentOpenShift,
  getCurrentShift,
  openNewShift,
  closeShift,
} from "@/services/shiftService";
import type { Shift } from "@/types/shifts";
import { realtimeUrlFromConstants } from "@/pages/constants";

/**
 * Shared general-shift open/close logic, used by both the dashboard
 * (HomePage) and the app bar power button so both trigger the exact
 * same backend calls, cache invalidation, realtime events and
 * post-close report uploads.
 */
export const useShiftManagement = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const openShiftQuery = useQuery<Shift | null, Error>({
    queryKey: ["currentOpenShift"],
    queryFn: getCurrentOpenShift,
    refetchOnWindowFocus: true,
  });

  const currentShiftQuery = useQuery<Shift | null, Error>({
    queryKey: ["currentShift"],
    queryFn: getCurrentShift,
    refetchInterval: 1 * 60 * 1000,
    refetchOnWindowFocus: true,
  });

  const invalidateDashboardQueries = (): void => {
    queryClient.invalidateQueries({ queryKey: ["dashboardSummary"] });
    queryClient.invalidateQueries({ queryKey: ["financialSummary"] });
  };

  const openShiftMutation = useMutation({
    mutationFn: () => openNewShift({ pharmacy_entry: false }),
    onSuccess: () => {
      openShiftQuery.refetch();
      currentShiftQuery.refetch();
      invalidateDashboardQueries();
      toast.success("تم فتح الوردية بنجاح");
      try {
        const realtimeUrl =
          import.meta.env.VITE_REALTIME_URL || realtimeUrlFromConstants;
        fetch(`${realtimeUrl}/emit/open-general-shift`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-internal-token":
              import.meta.env.VITE_SERVER_AUTH_TOKEN || "changeme",
          },
          body: JSON.stringify({
            user_id: user?.id,
            user_name: user?.name,
            opened_at: new Date().toISOString(),
          }),
        }).catch(() => {
          // Silent fail; the shift was opened successfully
        });
      } catch {
        // Ignore realtime emit errors
      }
    },
  });

  const closeShiftMutation = useMutation({
    mutationFn: (shiftId: number) => closeShift(shiftId),
    onSuccess: async (_, shiftId: number) => {
      openShiftQuery.refetch();
      currentShiftQuery.refetch();
      invalidateDashboardQueries();
      toast.success("تم إغلاق الوردية بنجاح");

      // --- Upload base shift reports ---
      toast.promise(
        async () => {
          const { uploadShiftReportsToFirebase } = await import(
            "@/services/shiftFirestoreService"
          );
          const result = await uploadShiftReportsToFirebase(
            shiftId,
            user?.id || 0,
          );
          if (!result.success) throw new Error(result.error);
          return result;
        },
        {
          loading: "جاري رفع تقارير الوردية...",
          success: "تم رفع التقارير بنجاح",
          error: (err) => `فشل رفع التقارير: ${err.message}`,
        },
      );

      // --- Upload clinic PDFs with per-file progress toasts ---
      (async () => {
        const { uploadShiftClinicReportsToFirebase, sendShiftCloseReportsWhatsApp } =
          await import("@/services/shiftFirestoreService");
        const clinicToastId = toast.loading("جاري تجهيز التقارير الإدارية...");
        const result = await uploadShiftClinicReportsToFirebase(
          shiftId,
          (step, label, index, total) => {
            const counter = `(${index + 1}/${total})`;
            if (step === "fetch") {
              toast.loading(`جاري تحميل: ${label} ${counter}`, {
                id: clinicToastId,
              });
            } else if (step === "upload") {
              toast.loading(`جاري رفع: ${label} ${counter}`, {
                id: clinicToastId,
              });
            } else {
              toast.success(`تم رفع: ${label} ${counter}`, {
                id: clinicToastId,
                duration: 2000,
              });
            }
          },
        );
        const uploadedCount = Object.keys(result.urls ?? {}).length;
        if (result.success) {
          toast.success(`تم رفع ${uploadedCount} تقارير إدارية بنجاح`, {
            id: clinicToastId,
          });
          toast.promise(
            sendShiftCloseReportsWhatsApp(shiftId, user?.name ?? ""),
            {
              loading: "جاري إرسال رابط التقارير عبر الواتساب...",
              success: "تم إرسال رابط التقارير عبر الواتساب",
              error: (err) => `فشل إرسال الواتساب: ${err.message}`,
            },
          );
        } else {
          toast.error(`فشل رفع التقارير الإدارية: ${result.error}`, {
            id: clinicToastId,
          });
        }
      })();

      // Emit realtime event: close-general-shift
      try {
        const realtimeUrl =
          import.meta.env.VITE_REALTIME_URL || realtimeUrlFromConstants;
        fetch(`${realtimeUrl}/emit/close-general-shift`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-internal-token":
              import.meta.env.VITE_SERVER_AUTH_TOKEN || "changeme",
          },
          body: JSON.stringify({
            user_id: user?.id,
            user_name: user?.name,
            shift_id: shiftId,
            closed_at: new Date().toISOString(),
          }),
        }).catch(() => {
          // Silent fail; the shift was closed successfully
        });
      } catch {
        // Ignore realtime emit errors
      }
    },
  });

  return {
    currentOpenShift: openShiftQuery.data,
    isLoadingOpenShift: openShiftQuery.isLoading,
    isFetchingOpenShift: openShiftQuery.isFetching,
    openShiftError: openShiftQuery.error,
    refetchOpenShift: openShiftQuery.refetch,
    currentShift: currentShiftQuery.data,
    isLoadingShift: currentShiftQuery.isLoading,
    isFetchingShift: currentShiftQuery.isFetching,
    refetchShift: currentShiftQuery.refetch,
    openShiftMutation,
    closeShiftMutation,
  };
};
