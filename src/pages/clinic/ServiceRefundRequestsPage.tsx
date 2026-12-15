// src/pages/clinic/ServiceRefundRequestsPage.tsx
import React, { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Link } from "react-router-dom";

// MUI
import {
  Card,
  CardContent,
  Typography,
  Box,
  Button,
  TextField,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  CircularProgress,
} from "@mui/material";
import { Undo2, ShieldAlert, Search, Landmark } from "lucide-react";

import {
  getRequestedServiceRefunds,
  applyRequestedServiceRefund,
} from "@/services/requestedServiceRefundService";
import { getAllShifts } from "@/services/shiftService";
import { usePaymentMethods } from "@/hooks/usePaymentMethods";
import { useAuthorization } from "@/hooks/useAuthorization";
import ServiceRefundJournalEntryDialog from "@/components/finance/ServiceRefundJournalEntryDialog";
import type { RequestedServiceRefund } from "@/types/services";

const formatAmount = (amount: number): string =>
  amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const formatDateTime = (value?: string | null): string => (value ? new Date(value).toLocaleString("en-GB") : "-");

const ServiceRefundRequestsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { can } = useAuthorization();
  const { paymentMethods, defaultPaymentMethodId } = usePaymentMethods();

  const [selectedRefund, setSelectedRefund] = useState<RequestedServiceRefund | null>(null);
  const [applyDialogOpen, setApplyDialogOpen] = useState(false);
  const [selectedPaymentMethodId, setSelectedPaymentMethodId] = useState<number | "">("");

  const [shiftIdFilter, setShiftIdFilter] = useState<number | "">("");
  const [patientNameInput, setPatientNameInput] = useState("");
  const [patientNameFilter, setPatientNameFilter] = useState<string | undefined>(undefined);

  const [journalDialogOpen, setJournalDialogOpen] = useState(false);
  const [selectedRefundForJournal, setSelectedRefundForJournal] = useState<RequestedServiceRefund | null>(null);

  const canApply = can("تطبيق استرجاع خدمه");

  const bankPaymentMethodId = paymentMethods.find((method) => method.code === "bank")?.id;

  const { data: shifts = [] } = useQuery({
    queryKey: ["allShiftsForServiceRefundFilter"],
    queryFn: () => getAllShifts(),
    enabled: canApply,
  });

  // Default the shift filter to the last (most recent) shift once shifts load,
  // but only the first time — afterwards the user's own choice (including "الكل") sticks.
  const hasDefaultedShiftFilter = useRef(false);
  useEffect(() => {
    if (!hasDefaultedShiftFilter.current && shifts.length > 0) {
      setShiftIdFilter(shifts[0].id);
      hasDefaultedShiftFilter.current = true;
    }
  }, [shifts]);

  const appliedFilters = {
    shift_id: shiftIdFilter || undefined,
    patient_name: patientNameFilter,
  };

  const { data: refunds = [], isLoading } = useQuery<RequestedServiceRefund[], Error>({
    queryKey: ["requestedServiceRefunds", "all", appliedFilters],
    queryFn: () => getRequestedServiceRefunds({ status: "all", ...appliedFilters }),
    enabled: canApply,
  });

  const handleSearch = () => {
    setPatientNameFilter(patientNameInput.trim() || undefined);
  };

  const handleClearFilters = () => {
    setShiftIdFilter("");
    setPatientNameInput("");
    setPatientNameFilter(undefined);
  };

  const applyMutation = useMutation({
    mutationFn: ({ refundId, paymentMethodId }: { refundId: number; paymentMethodId: number }) =>
      applyRequestedServiceRefund(refundId, { payment_method_id: paymentMethodId }),
    onSuccess: (data, variables) => {
      toast.success("تم تطبيق الاسترجاع بنجاح");
      queryClient.setQueriesData<RequestedServiceRefund[]>({ queryKey: ["requestedServiceRefunds"] }, (old) =>
        old?.map((refund) => (refund.id === variables.refundId ? data : refund))
      );
      queryClient.invalidateQueries({ queryKey: ["requestedServiceRefunds"] });
      queryClient.invalidateQueries({ queryKey: ["doctorVisit"] });
      queryClient.invalidateQueries({ queryKey: ["requestedServicesForVisit"] });
      setApplyDialogOpen(false);
      setSelectedRefund(null);
    },
    onError: (error: Error) => {
      const apiError = error as { response?: { data?: { message?: string } } };
      toast.error(apiError.response?.data?.message || "فشل تطبيق الاسترجاع");
    },
  });

  const handleOpenApplyDialog = (refund: RequestedServiceRefund) => {
    setSelectedRefund(refund);
    setSelectedPaymentMethodId(bankPaymentMethodId ?? defaultPaymentMethodId ?? "");
    setApplyDialogOpen(true);
  };

  const handleApply = () => {
    if (!selectedRefund || !selectedPaymentMethodId) return;
    applyMutation.mutate({ refundId: selectedRefund.id, paymentMethodId: Number(selectedPaymentMethodId) });
  };

  const handleOpenJournalDialog = (refund: RequestedServiceRefund) => {
    setSelectedRefundForJournal(refund);
    setJournalDialogOpen(true);
  };

  if (!canApply) {
    return (
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100%", p: 4 }}>
        <Box sx={{ textAlign: "center", color: "text.secondary" }}>
          <ShieldAlert style={{ width: 48, height: 48, opacity: 0.4, margin: "0 auto 12px" }} />
          <Typography>لا تملك صلاحية تطبيق طلبات الاسترجاع.</Typography>
        </Box>
      </Box>
    );
  }

  return (
    <Box sx={{ p: 2 }}>
      <Card>
        <CardContent>
          <Typography variant="h6" sx={{ display: "flex", alignItems: "center", gap: 1, mb: 2 }}>
            <Undo2 style={{ width: 20, height: 20 }} /> طلبات استرجاع الخدمات
          </Typography>

          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1.5, alignItems: "center", mb: 2 }}>
            <FormControl size="small" sx={{ width: 180 }}>
              <InputLabel id="service-refund-shift-filter-label">رقم الورديه</InputLabel>
              <Select
                labelId="service-refund-shift-filter-label"
                label="رقم الورديه"
                value={shiftIdFilter}
                onChange={(e) => setShiftIdFilter(e.target.value as number | "")}
              >
                <MenuItem value="">الكل</MenuItem>
                {shifts.map((shift) => (
                  <MenuItem key={shift.id} value={shift.id}>
                    #{shift.id} — {new Date(shift.created_at).toLocaleDateString("en-GB")}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <TextField
              size="small"
              label="بحث باسم المريض"
              value={patientNameInput}
              onChange={(e) => setPatientNameInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSearch()}
              sx={{ width: 220 }}
            />
            <Button variant="contained" size="small" startIcon={<Search style={{ width: 16, height: 16 }} />} onClick={handleSearch}>
              بحث
            </Button>
            {(appliedFilters.shift_id || appliedFilters.patient_name) && (
              <Button variant="text" size="small" onClick={handleClearFilters}>
                إلغاء الفلترة
              </Button>
            )}
          </Box>

          {isLoading ? (
            <Box sx={{ display: "flex", justifyContent: "center", py: 4 }}>
              <CircularProgress size={28} />
            </Box>
          ) : refunds.length === 0 ? (
            <Typography sx={{ textAlign: "center", color: "text.secondary", py: 4 }}>
              {appliedFilters.shift_id || appliedFilters.patient_name
                ? "لا توجد نتائج مطابقة للفلترة"
                : "لا توجد طلبات استرجاع"}
            </Typography>
          ) : (
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>المريض</TableCell>
                  {/* <TableCell>الورديه</TableCell> */}
                  <TableCell>الخدمة</TableCell>
                  <TableCell>المبلغ</TableCell>
                  <TableCell>السبب</TableCell>
                  <TableCell>طلب بواسطة</TableCell>
                  <TableCell>تاريخ الطلب</TableCell>
                  <TableCell>الحالة</TableCell>
                  <TableCell>إجراء</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {refunds.map((refund) => {
                  const isApplied = Boolean(refund.applied_at);
                  return (
                    <TableRow key={refund.id}>
                      <TableCell>
                        {refund.doctor_visit_id ? (
                          <Link to={`/clinic?visitId=${refund.doctor_visit_id}`} style={{ textDecoration: "none" }}>
                            <Typography color="primary">{refund.patient_name || `زيارة #${refund.doctor_visit_id}`}</Typography>
                          </Link>
                        ) : (
                          refund.patient_name || "-"
                        )}
                      </TableCell>
                      {/* <TableCell>{refund.visit_shift_id ?? "-"}</TableCell> */}
                      <TableCell>{refund.service_name || "-"}</TableCell>
                      <TableCell sx={{ fontWeight: 500 }}>${formatAmount(refund.amount)}</TableCell>
                      <TableCell sx={{ maxWidth: 220 }} title={refund.reason || undefined}>
                        <Typography noWrap variant="body2">
                          {refund.reason || "-"}
                        </Typography>
                      </TableCell>
                      <TableCell>{refund.requested_by_user?.name || "-"}</TableCell>
                      <TableCell>
                        <Typography variant="caption" color="text.secondary">
                          {formatDateTime(refund.created_at)}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        {isApplied ? (
                          <Chip
                            size="small"
                            color="success"
                            label="معتمد"
                            title={
                              `${refund.payment_method?.name || ""} — ${refund.applied_by_user?.name || ""} — ` +
                              formatDateTime(refund.applied_at)
                            }
                          />
                        ) : (
                          <Chip size="small" color="warning" label="معلق" />
                        )}
                      </TableCell>
                      <TableCell>
                        {isApplied ? (
                          <Button
                            size="small"
                            variant="outlined"
                            color="success"
                            // startIcon={<Landmark style={{ width: 16, height: 16 }} />}
                            onClick={() => handleOpenJournalDialog(refund)}
                          >
                            تصدير القيد 
                          </Button>
                        ) : (
                          <Button size="small" variant="contained" onClick={() => handleOpenApplyDialog(refund)}>
                            اعتماد الاسترجاع
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
                <TableRow>
                  <TableCell colSpan={3} sx={{ fontWeight: 500, textAlign: "right" }}>
                    المجموع:
                  </TableCell>
                  <TableCell sx={{ fontWeight: 500 }}>${formatAmount(refunds.reduce((sum, refund) => sum + refund.amount, 0))}</TableCell>
                  <TableCell colSpan={5}></TableCell>
                </TableRow>
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={applyDialogOpen} onClose={() => setApplyDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>اعتماد استرجاع بمبلغ ${selectedRefund ? formatAmount(selectedRefund.amount) : ""}</DialogTitle>
        <DialogContent>
          <FormControl fullWidth sx={{ mt: 1 }}>
            <InputLabel id="service-refund-payment-method-label">طريقة رد المبلغ</InputLabel>
            <Select
              labelId="service-refund-payment-method-label"
              label="طريقة رد المبلغ"
              value={selectedPaymentMethodId}
              onChange={(e) => setSelectedPaymentMethodId(e.target.value as number)}
            >
              {paymentMethods.map((method) => (
                <MenuItem key={method.id} value={method.id}>
                  {method.name}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button variant="outlined" onClick={() => setApplyDialogOpen(false)} disabled={applyMutation.isPending}>
            إلغاء
          </Button>
          <Button
            variant="contained"
            onClick={handleApply}
            disabled={applyMutation.isPending || !selectedPaymentMethodId}
            startIcon={applyMutation.isPending ? <CircularProgress size={16} /> : null}
          >
            تأكيد
          </Button>
        </DialogActions>
      </Dialog>

      {selectedRefundForJournal && (
        <ServiceRefundJournalEntryDialog
          open={journalDialogOpen}
          onClose={() => setJournalDialogOpen(false)}
          refund={selectedRefundForJournal}
        />
      )}
    </Box>
  );
};

export default ServiceRefundRequestsPage;
