import { useState, forwardRef, useImperativeHandle } from "react";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  getDoctorVisitById,
  recordServicePayment,
  deleteDoctorVisit,
} from "@/services/visitService";
import { getRequestedServicesForVisit } from "@/services/visitService";
import { getSettings } from "@/services/settingService";
import type { RequestedService } from "@/types/services";
import PatientCompanyDetails from "../lab/reception/PatientCompanyDetails";
import PdfPreviewDialog from "../common/PdfPreviewDialog";
import FileVisitsDialog from "../doctor-portal/FileVisitsDialog";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Loader2,
  DollarSign,
  FileText,
  Printer,
  Phone,
  CalendarDays,
  Copy,
  Stethoscope,
  User,
  FolderOpen,
  History,
  AlertCircle,
  Trash2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import realtimeService from "@/services/realtimeService";
import { useAuthorization } from "@/hooks/useAuthorization";
import { usePaymentMethods } from "@/hooks/usePaymentMethods";
import apiClient from "@/services/api";

export interface PatientDetailsColumnClinicProps {
  visitId: number | null;
  onPrintReceipt?: () => void;
  currentClinicShiftId?: number | null;
  activeTab?: 'services' | 'lab';
  /** Switches the workspace to a visit picked from the "same file" history dialog. */
  onSelectVisitId?: (visitId: number) => void;
  /** Called after the visit is successfully deleted, so the parent can clear the selection. */
  onVisitDeleted?: (visitId: number) => void;
}

export interface PatientDetailsColumnClinicRef {
  triggerPayAll: () => void;
}

const InfoField = ({
  icon,
  label,
  value,
  extra,
}: {
  icon: React.ReactNode;
  label: string;
  value?: string | null;
  extra?: React.ReactNode;
}) => (
  <div className="min-w-0 border-b border-border/70 pb-1">
    <div className="flex items-center gap-1 text-[10px] uppercase tracking-wide text-muted-foreground">
      <span className="shrink-0 text-muted-foreground/80">{icon}</span>
      <span>{label}</span>
    </div>
    <div className="mt-0.5 flex items-center gap-1.5">
      <span className="truncate text-xs font-semibold text-foreground">{value ?? "—"}</span>
      {extra}
    </div>
  </div>
);

const SummaryCell = ({
  label,
  value,
  tone = "neutral",
}: {
  label: string;
  value: number;
  tone?: "neutral" | "success" | "danger";
}) => (
  <div className="flex flex-col items-center justify-center gap-0.5 py-2">
    <span className="text-[10px] text-muted-foreground">{label}</span>
    <span
      className={cn(
        "text-sm font-bold tabular-nums",
        tone === "success" && "text-green-700 dark:text-green-400",
        tone === "danger" && "text-red-600 dark:text-red-400",
        tone === "neutral" && "text-foreground"
      )}
    >
      {value.toLocaleString()}
    </span>
  </div>
);

const PatientDetailsColumnClinic = forwardRef<PatientDetailsColumnClinicRef, PatientDetailsColumnClinicProps>(({
  visitId,
  onPrintReceipt,
  currentClinicShiftId,
  activeTab = 'services',
  onSelectVisitId,
  onVisitDeleted,
}, ref) => {
  const queryClient = useQueryClient();
  const { user, currentClinicShift } = useAuth();
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [isPdfDialogOpen, setIsPdfDialogOpen] = useState(false);
  const [isFileVisitsOpen, setIsFileVisitsOpen] = useState(false);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const { can } = useAuthorization();
  const { defaultPaymentMethodId } = usePaymentMethods();

  const { data: settings } = useQuery({
    queryKey: ["settings"],
    queryFn: getSettings,
    staleTime: 5 * 60 * 1000,
  });

  const deleteVisitMutation = useMutation({
    mutationFn: () => deleteDoctorVisit(visitId!),
    onSuccess: () => {
      toast.success("تم حذف الزيارة بنجاح");
      setIsDeleteConfirmOpen(false);
      onVisitDeleted?.(visitId!);
    },
    onError: (error: unknown) => {
      const message =
        (error as { response?: { data?: { message?: string } } })?.response
          ?.data?.message || "فشل حذف الزيارة";
      toast.error(message);
    },
  });

  const { data: visit, isLoading: isLoadingVisit } = useQuery({
    queryKey: ["doctorVisit", visitId],
    queryFn: () => getDoctorVisitById(visitId!),
    enabled: !!visitId,
  });

  const { data: requestedServices = [], isLoading: isLoadingServices } = useQuery({
    queryKey: ["requestedServicesForVisit", visitId],
    queryFn: () => getRequestedServicesForVisit(visitId!),
    enabled: !!visitId,
  });

  const { isLoading: isLoadingLab } = useQuery({
    queryKey: ["labRequestsForVisit", visitId],
    queryFn: async () => {
      const { getLabRequestsForVisit } = await import("@/services/labRequestService");
      return getLabRequestsForVisit(visitId!);
    },
    enabled: !!visitId,
  });

  const payAllMutation = useMutation({
    mutationFn: async () => {
      if (!visitId || !currentClinicShiftId) {
        throw new Error("Missing visit ID or clinic shift ID");
      }

      if (activeTab === 'lab') {
        const { default: apiClient } = await import("@/services/api");
        const response = await apiClient.post(`/doctor-visits/${visitId}/pay-all-lab-requests`);
        return response.data;
      } else {
        const unpaidServices = requestedServices.filter(service => calculateItemBalance(service) > 0.009);
        if (unpaidServices.length === 0) throw new Error("لا توجد خدمات غير مدفوعة");
        if (!defaultPaymentMethodId) throw new Error("لم يتم تحميل طرق الدفع بعد");
        await Promise.all(
          unpaidServices.map(service =>
            recordServicePayment({
              requested_service_id: service.id,
              amount: calculateItemBalance(service),
              payment_method_id: defaultPaymentMethodId,
              shift_id: currentClinicShiftId,
            })
          )
        );
        return unpaidServices;
      }
    },
    onSuccess: async () => {
      toast.success("تم معالجة جميع المدفوعات بنجاح");

      if (activeTab === 'services' && visitId) {
        realtimeService.printServicesReceipt(visitId, visit?.patient_id)
          .then(result => {
            if (result.success) toast.success('تم طباعة إيصال الخدمات بنجاح');
            else toast.error(result.error || 'فشل في طباعة إيصال الخدمات');
          })
          .catch(() => toast.error('حدث خطأ أثناء طباعة إيصال الخدمات'));
      }

      if (activeTab === 'lab' && onPrintReceipt) onPrintReceipt();

      queryClient.invalidateQueries({
        queryKey: activeTab === 'lab' ? ["labRequestsForVisit", visitId] : ["requestedServicesForVisit", visitId],
      });
      queryClient.invalidateQueries({ queryKey: ["doctorVisit", visitId] });

      if (user?.id && currentClinicShift?.id) {
        const key = ["userShiftIncomeSummary", user.id, currentClinicShift.id] as const;
        queryClient.invalidateQueries({ queryKey: key });
        queryClient.refetchQueries({ queryKey: key, type: 'active' });
      }
    },
    onError: (error: Error) => {
      toast.error(error.message || "فشل في المعالجة");
    },
  });

  useImperativeHandle(ref, () => ({
    triggerPayAll: () => { if (!payAllMutation.isPending) payAllMutation.mutate(); }
  }), [payAllMutation]);

  const generatePdfMutation = useMutation({
    mutationFn: async () => {
      if (!visitId) throw new Error("No visit ID provided");
      const response = await apiClient.get(`/visits/${visitId}/clinic-invoice/pdf`, {
        responseType: "blob",
        headers: { "X-Suppress-Error-Toast": "1" },
      } as { responseType: "blob"; headers?: Record<string, string> });
      return URL.createObjectURL(response.data as Blob);
    },
    onSuccess: (url) => { setPdfUrl(url); setIsPdfDialogOpen(true); },
    onError: (error: unknown) => {
      const data = (error as { response?: { data?: Blob | { message?: string } } })?.response?.data;
      if (data instanceof Blob) {
        data.text().then(text => {
          try { toast.error((JSON.parse(text) as { message?: string }).message || "فشل في إنشاء ملف PDF"); }
          catch { toast.error("فشل في إنشاء ملف PDF"); }
        }).catch(() => toast.error("فشل في إنشاء ملف PDF"));
      } else {
        toast.error((data as { message?: string })?.message || "فشل في إنشاء ملف PDF");
      }
    },
  });

  const calculateItemBalance = (rs: RequestedService) => {
    const price = Number(rs.price) || 0;
    const count = Number(rs.count) || 1;
    const itemDiscountPer = Number(rs.discount_per) || 0;
    const itemFixedDiscount = Number(rs.discount) || 0;
    const itemEndurance = Number(rs.endurance) || 0;
    const subTotal = price * count;
    const totalItemDiscount = (subTotal * itemDiscountPer) / 100 + itemFixedDiscount;
    const isCompanyPatient = Boolean(visit?.patient?.company_id || visit?.patient?.company);
    const amountPaid = Number(rs.amount_paid) || 0;
    if (isCompanyPatient) {
      const remaining = itemEndurance - amountPaid;
      return remaining > 0 ? remaining : 0;
    }
    return subTotal - totalItemDiscount - itemEndurance - amountPaid;
  };

  if (!visitId) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-4 text-center">
        <FileText className="h-10 w-10 text-slate-300" />
        <p className="text-sm font-medium text-slate-500">اختر مريضاً لعرض التفاصيل</p>
      </div>
    );
  }

  if (isLoadingVisit || isLoadingServices || isLoadingLab) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-4">
        <Loader2 className="h-7 w-7 animate-spin text-blue-500" />
        <p className="text-sm text-slate-400">جاري التحميل...</p>
      </div>
    );
  }

  if (!visit) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-4 text-center">
        <AlertCircle className="h-10 w-10 text-red-300" />
        <p className="text-sm font-medium text-slate-500">الزيارة غير موجودة</p>
      </div>
    );
  }

  let total = 0, totalPaid = 0, totalBalance = 0;
  if (activeTab === 'lab') {
    total = visit.total_lab_amount!;
    totalPaid = visit.total_lab_paid!;
    totalBalance = visit.total_lab_balance!;
  } else {
    const isCompanyPatient = Boolean(visit.patient?.company_id || visit.patient?.company);
    total = requestedServices.reduce((s, r) => s + (Number(r.price) || 0) * (Number(r.count) || 1), 0);
    totalPaid = requestedServices.reduce((s, r) => s + (Number(r.amount_paid) || 0), 0);
    totalBalance = isCompanyPatient
      ? requestedServices.reduce((s, r) => {
          const rem = (Number(r.endurance) || 0) - (Number(r.amount_paid) || 0);
          return s + (rem > 0 ? rem : 0);
        }, 0)
      : requestedServices.reduce((s, r) => s + calculateItemBalance(r), 0);
  }

  const patientName = visit.patient?.name;
  const serial = visit.id?.toString();
  const hasBalance = totalBalance > 0.009;

  const handleCopySerial = async () => {
    if (!serial) return;
    await navigator.clipboard.writeText(serial).catch(() => null);
    toast.success("تم نسخ المتسلسل");
  };

  const isPaying = payAllMutation.isPending;

  return (
    <>
      <div className="flex h-full w-full flex-col gap-1 overflow-y-auto bg-background p-1">

        {/* Patient Header */}
        <div className="border-b border-border pb-2">
          <p className="truncate text-base font-semibold leading-tight text-foreground">{patientName}</p>
          <div className="mt-1 flex items-center gap-1 text-[11px] text-muted-foreground">
            <span>رقم الزيارة: {serial}</span>
            <button
              onClick={handleCopySerial}
              className="text-muted-foreground transition-colors hover:text-foreground"
              title="نسخ رقم الزيارة"
            >
              <Copy size={11} />
            </button>
          </div>
        </div>

        {/* Visit Information */}
        <div>
          <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
            بيانات الزيارة
          </p>
          <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
            <InfoField icon={<Stethoscope size={11} />} label="الطبيب" value={visit.doctor?.name} />
            <InfoField
              icon={<FolderOpen size={11} />}
              label="رقم الملف"
              value={visit.file_id?.toString()}
              extra={
                !!visit.file_visits_count && visit.file_visits_count > 1 && (
                  <button
                    onClick={() => setIsFileVisitsOpen(true)}
                    className="inline-flex items-center gap-0.5 rounded border border-border px-1 text-[10px] text-muted-foreground hover:bg-muted"
                  >
                    <History size={9} />
                    {visit.file_visits_count}
                  </button>
                )
              }
            />
            <InfoField icon={<Phone size={11} />} label="الهاتف" value={visit.patient?.phone} />
            <InfoField icon={<CalendarDays size={11} />} label="التاريخ" value={visit.created_at?.slice(0, 10)} />
            <InfoField icon={<User size={11} />} label="بواسطة" value={visit.created_by_user?.name} />
            <InfoField
              icon={<CalendarDays size={11} />}
              label="العمر"
              value={
                [
                  visit.patient?.age_year ? `${visit.patient.age_year}س` : null,
                  visit.patient?.age_month ? `${visit.patient.age_month}ش` : null,
                  visit.patient?.age_day ? `${visit.patient.age_day}ي` : null,
                ]
                  .filter(Boolean)
                  .join(' ') || null
              }
            />
          </div>
        </div>

        {/* Company Details */}
        {visit.patient && <PatientCompanyDetails patient={visit.patient} />}

        {/* Financial Summary */}
        <div>
          <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
            الملخص المالي
          </p>
          <div className="grid grid-cols-3 divide-x divide-border rounded-md border border-border">
            <SummaryCell label="المجموع" value={total} tone="neutral" />
            <SummaryCell label="المدفوع" value={totalPaid} tone="success" />
            <SummaryCell label="المتبقي" value={totalBalance} tone={hasBalance ? "danger" : "success"} />
          </div>
        </div>

        {/* Action Buttons */}
        <div className="mt-auto flex flex-col gap-1.5 pt-1">
          {activeTab === 'services' && hasBalance && currentClinicShiftId && (
            <Button
              size="sm"
              variant="success"
              className="w-full gap-1.5 text-xs"
              onClick={() => payAllMutation.mutate()}
              disabled={isPaying || !can('سداد خدمه')}
            >
              {isPaying ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <DollarSign className="h-3.5 w-3.5" />}
              دفع الكل
            </Button>
          )}

          {activeTab === 'lab' && hasBalance && currentClinicShiftId && (
            <Button
              size="sm"
              className="w-full gap-1.5 bg-blue-600 text-xs text-white hover:bg-blue-700"
              onClick={() => payAllMutation.mutate()}
              disabled={isPaying || !can('سداد فحص')}
            >
              {isPaying ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <DollarSign className="h-3.5 w-3.5" />}
              دفع الكل
            </Button>
          )}

          {activeTab === 'services' && requestedServices.length > 0 && (
            <Button
              size="sm"
              variant="outline"
              className="w-full gap-1.5 text-xs"
              onClick={() => generatePdfMutation.mutate()}
              disabled={generatePdfMutation.isPending}
            >
              {generatePdfMutation.isPending
                ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                : <Printer className="h-3.5 w-3.5" />}
              عرض الفاتورة
            </Button>
          )}

          {settings?.enable_doctor_visit_delete && (
            <Button
              size="sm"
              variant="outline"
              className="w-full gap-1.5 text-xs text-destructive hover:bg-destructive/10"
              onClick={() => setIsDeleteConfirmOpen(true)}
              disabled={deleteVisitMutation.isPending}
            >
              {deleteVisitMutation.isPending
                ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                : <Trash2 className="h-3.5 w-3.5" />}
              حذف الزيارة
            </Button>
          )}
        </div>
      </div>

      <AlertDialog open={isDeleteConfirmOpen} onOpenChange={setIsDeleteConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>تأكيد حذف الزيارة</AlertDialogTitle>
            <AlertDialogDescription>
              هل أنت متأكد من حذف هذه الزيارة؟ يمكن استعادتها لاحقاً من الإعدادات.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>إلغاء</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteVisitMutation.mutate()}
              className="bg-destructive hover:bg-destructive/90"
            >
              تأكيد الحذف
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <PdfPreviewDialog
        isOpen={isPdfDialogOpen}
        onOpenChange={setIsPdfDialogOpen}
        pdfUrl={pdfUrl}
        title="معاينة الفاتورة"
        fileName={`clinic-invoice-${visitId}.pdf`}
        isLoading={generatePdfMutation.isPending}
      />

      {!!visit.file_visits_count && visit.file_visits_count > 1 && (
        <FileVisitsDialog
          isOpen={isFileVisitsOpen}
          onOpenChange={setIsFileVisitsOpen}
          visitId={visit.id}
          currentVisitId={visit.id}
          onSelectVisit={id => onSelectVisitId?.(id)}
        />
      )}
    </>
  );
});

PatientDetailsColumnClinic.displayName = 'PatientDetailsColumnClinic';

export default PatientDetailsColumnClinic;
