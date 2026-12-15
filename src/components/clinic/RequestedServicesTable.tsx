// src/components/clinic/RequestedServicesTable.tsx
import * as React from "react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";

import type { RequestedService } from "@/types/services";
import type { DoctorVisit } from "@/types/visits";
import type { PaymentMethod } from "@/types/paymentMethods";
import {
  Autocomplete,
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Divider,
  List,
  ListItem,
  ListItemText,
  MenuItem,
  Select,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
  IconButton,
  Tooltip,
} from "@mui/material";
import {
  Loader2,
  Trash2,
  DollarSign,
  Save,
  PackageOpen,
  PrinterIcon,
  Zap,
  Coins,
  Undo2,
} from "lucide-react";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import ServicePaymentDialog from "./ServicePaymentDialog";
import { formatNumber } from "@/lib/utils";
import {
  updateRequestedServiceDetails,
  removeRequestedServiceFromVisit,
  unpayRequestedService,
  recordServicePayment,
  markRequestedServiceDone,
} from "@/services/visitService";
import { getSettings } from "@/services/settingService";
import ManageServiceDepositsDialog from "./ManageServiceDepositsDialog";
import RequestRefundDialog from "@/components/lab/reception/RequestRefundDialog";
import { requestServiceRefund } from "@/services/requestedServiceRefundService";
import type { AxiosError } from "axios";
import {
  getDepositsForRequestedService,
  updateRequestedServiceDeposit,
} from "@/services/requestedServiceDepositService";
import { useAuthorization } from "@/hooks/useAuthorization";
import apiClient from "@/services/api";
import { getPartiesList } from "@/services/partyService";
import {
  createRequestedServiceCost,
  deleteRequestedServiceCost,
  getRequestedServiceCosts,
  updateRequestedServiceCost,
} from "@/services/requestedServiceCostService";
import type { RequestedServiceCost } from "@/types/services";
import type { Party } from "@/types/parties";
import PdfPreviewDialog from "../common/PdfPreviewDialog";
import { usePdfPreviewVisibility } from "@/contexts/PdfPreviewVisibilityContext";
import realtimeService from "@/services/realtimeService";
import { useAuth } from "@/contexts/AuthContext";
import { usePaymentMethods } from "@/hooks/usePaymentMethods";
import type { User } from "@/types/auth";

interface RequestedServicesTableProps {
  visitId: number;
  visit?: DoctorVisit;
  requestedServices: RequestedService[];
  isLoading: boolean;
  currentClinicShiftId: number | null;
  onAddMoreServices: () => void;
  handlePrintReceipt: () => void;
  showExtraColumns?: boolean;
}

interface RowEditData {
  count: number;
  discount_per: number;
  discount?: number;
  endurance?: number;
  visit?: DoctorVisit;
  price?: number;
}

// Component to set the payment method for all deposits of a requested service at once
interface ToggleDepositsButtonProps {
  requestedServiceId: number;
  updatingServiceId: number | null;
  onSelectPaymentMethod: (serviceId: number, paymentMethodId: number) => void;
  requestedService: RequestedService;
  user: User | null;
  paymentMethods: PaymentMethod[];
}

const ToggleDepositsButton: React.FC<ToggleDepositsButtonProps> = ({
  requestedServiceId,
  updatingServiceId,
  user,
  onSelectPaymentMethod,
  requestedService,
  paymentMethods,
}) => {
  const { data: deposits = [] } = useQuery({
    queryKey: ["depositsForRequestedService", requestedServiceId],
    queryFn: () => getDepositsForRequestedService(requestedServiceId),
    enabled: !!requestedServiceId,
  });

  const isUpdating = updatingServiceId === requestedServiceId;
  const canEdit = requestedService.user_deposited == user?.id;

  // Only show a definite selection when every deposit shares the same method
  const firstMethodId = deposits[0]?.payment_method_id ?? null;
  const currentPaymentMethodId =
    deposits.length > 0 && deposits.every((d) => d.payment_method_id === firstMethodId)
      ? firstMethodId
      : null;

  if (isUpdating) {
    return <Loader2 className="h-4 w-4 animate-spin" />;
  }

  if (!canEdit) {
    return null;
  }

  return (
    <Tooltip title={deposits.length === 0 ? "لا توجد دفعات" : "طريقة دفع جميع الدفعات"}>
      <span>
        <Select
          size="small"
          value={currentPaymentMethodId ?? ""}
          displayEmpty
          disabled={deposits.length === 0}
          onChange={(e) => {
            onSelectPaymentMethod(requestedServiceId, Number(e.target.value));
          }}
          onClick={(e) => e.stopPropagation()}
          sx={{ minWidth: 90, fontSize: "0.8rem" }}
        >
          <MenuItem value="" disabled>
            مختلطة
          </MenuItem>
          {paymentMethods.map((method) => (
            <MenuItem key={method.id} value={method.id}>
              {method.name}
            </MenuItem>
          ))}
        </Select>
      </span>
    </Tooltip>
  );
};

const EditableCostAmount: React.FC<{
  cost: RequestedServiceCost;
  onSaved: () => void;
}> = ({ cost, onSaved }) => {
  const [value, setValue] = useState(
    cost.amount !== null ? String(cost.amount) : "",
  );

  const updateMutation = useMutation({
    mutationFn: (amount: number | null) =>
      updateRequestedServiceCost(cost.id, { amount }),
    onSuccess: () => {
      onSaved();
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(error.response?.data?.message || "فشل تحديث المبلغ");
    },
  });

  const commit = () => {
    const trimmed = value.trim();
    const newAmount = trimmed === "" ? null : Number(trimmed);
    if (newAmount !== null && Number.isNaN(newAmount)) {
      toast.error("قيمة غير صالحة");
      return;
    }
    if (newAmount === cost.amount) return;
    updateMutation.mutate(newAmount);
  };

  return (
    <TextField
      size="small"
      type="number"
      label="المبلغ"
      value={value}
      onChange={(e) => setValue(e.target.value)}
      onClick={(e) => e.stopPropagation()}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          (e.target as HTMLInputElement).blur();
        }
      }}
      disabled={updateMutation.isPending}
      sx={{ width: 120 }}
      InputProps={{
        endAdornment: updateMutation.isPending ? (
          <CircularProgress size={14} />
        ) : undefined,
      }}
    />
  );
};

const ServiceCostButton: React.FC<{ requestedServiceId: number; visitId: number }> = ({
  requestedServiceId,
  visitId,
}) => {
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  const costsQueryKey = ["requestedServiceCosts", requestedServiceId];

  const { data: costs = [], isLoading: isLoadingCosts } = useQuery({
    queryKey: costsQueryKey,
    queryFn: () => getRequestedServiceCosts(requestedServiceId),
    enabled: isDialogOpen,
  });

  const { data: parties = [], isLoading: isLoadingParties } = useQuery({
    queryKey: ["partiesList"],
    queryFn: getPartiesList,
    enabled: isDialogOpen,
  });

  const addCostMutation = useMutation({
    mutationFn: (partyId: number) =>
      createRequestedServiceCost(requestedServiceId, partyId),
    onSuccess: () => {
      toast.success("تمت إضافة التكلفة بنجاح");
      queryClient.invalidateQueries({ queryKey: costsQueryKey });
      queryClient.invalidateQueries({
        queryKey: ["requestedServicesForVisit", visitId],
      });
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(error.response?.data?.message || "فشل إضافة التكلفة");
    },
  });

  const deleteCostMutation = useMutation({
    mutationFn: (costId: number) => deleteRequestedServiceCost(costId),
    onSuccess: () => {
      toast.success("تم حذف التكلفة بنجاح");
      queryClient.invalidateQueries({ queryKey: costsQueryKey });
      queryClient.invalidateQueries({
        queryKey: ["requestedServicesForVisit", visitId],
      });
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(error.response?.data?.message || "فشل حذف التكلفة");
    },
  });

  return (
    <>
      <Tooltip title="هذه الخدمة لها تكلفة - اضغط لعرض التكاليف">
        <IconButton
          size="small"
          onClick={(e) => {
            e.stopPropagation();
            setIsDialogOpen(true);
          }}
          sx={{ p: 0.25 }}
        >
          <Coins className="h-4 w-4" color="#ed6c02" />
        </IconButton>
      </Tooltip>
      <Dialog
        open={isDialogOpen}
        onClose={() => setIsDialogOpen(false)}
        onClick={(e) => e.stopPropagation()}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle>تكاليف الخدمة</DialogTitle>
        <DialogContent dividers>
          {isLoadingCosts ? (
            <Box display="flex" justifyContent="center" py={2}>
              <CircularProgress size={24} />
            </Box>
          ) : costs.length === 0 ? (
            <Typography variant="body2" color="text.secondary" textAlign="center" py={1}>
              لا توجد تكاليف مسجلة لهذه الخدمة
            </Typography>
          ) : (
            <List dense disablePadding>
              {costs.map((cost) => (
                <ListItem
                  key={cost.id}
                  divider
                  disableGutters
                  sx={{ gap: 1 }}
                  secondaryAction={
                    <Box display="flex" alignItems="center" gap={0.5}>
                      <EditableCostAmount
                        cost={cost}
                        onSaved={() =>
                          queryClient.invalidateQueries({ queryKey: costsQueryKey })
                        }
                      />
                      <Tooltip title="حذف">
                        <span>
                          <IconButton
                            size="small"
                            color="error"
                            disabled={deleteCostMutation.isPending}
                            onClick={() => deleteCostMutation.mutate(cost.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </IconButton>
                        </span>
                      </Tooltip>
                    </Box>
                  }
                >
                  <ListItemText primary={cost.party?.name || `جهة #${cost.party_id}`} />
                </ListItem>
              ))}
            </List>
          )}
          <Divider sx={{ my: 1.5 }} />
          <Autocomplete
            size="small"
            options={parties}
            getOptionLabel={(party) => party.name}
            loading={isLoadingParties}
            disabled={addCostMutation.isPending}
            onChange={(_, value: Party | null) => {
              if (value) {
                addCostMutation.mutate(value.id);
              }
            }}
            renderInput={(params) => (
              <TextField {...params} label="إضافة جهة جديدة" autoFocus />
            )}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setIsDialogOpen(false)}>إغلاق</Button>
        </DialogActions>
      </Dialog>
    </>
  );
};

const DiagnosisButton: React.FC<{ rsId: number; done: boolean }> = ({ rsId, done }) => {
  const navigate = useNavigate();
  return (
    <Tooltip title={!done ? "يجب إكمال الخدمة أولاً" : ""}>
      <span>
        <Button
          size="small"
          variant="outlined"
          color="secondary"
          disabled={!done}
          onClick={() => navigate(`/diagnosis/${rsId}`)}
          sx={{ fontSize: "0.7rem", py: 0.25, px: 1, minWidth: 0, whiteSpace: "nowrap" }}
        >
          تشخيص
        </Button>
      </span>
    </Tooltip>
  );
};

const RequestedServicesTable: React.FC<RequestedServicesTableProps> = ({
  visit,
  visitId,
  requestedServices,
  isLoading,
  currentClinicShiftId,
  onAddMoreServices,
  handlePrintReceipt,
  showExtraColumns = false,
}) => {
  void onAddMoreServices; // silence unused prop for now
  const queryClient = useQueryClient();
  const [serviceToDelete, setServiceToDelete] = useState<number | null>(null);
  const [payingService, setPayingService] = useState<RequestedService | null>(
    null,
  );
  const [quickPayingServiceId, setQuickPayingServiceId] = useState<
    number | null
  >(null);
  const { user } = useAuth();
  const { paymentMethods, defaultPaymentMethodId } = usePaymentMethods();
  // Removed expandable rows; using dialog instead
  // Row options dialog
  const [isRowOptionsDialogOpen, setIsRowOptionsDialogOpen] = useState(false);
  const [rowOptionsService, setRowOptionsService] =
    useState<RequestedService | null>(null);
  const [rowOptionsData, setRowOptionsData] = useState<RowEditData>({
    count: 1,
    discount_per: 0,
    price: 0,
  });
  const { can, hasRole } = useAuthorization();
  const { data: settings } = useQuery({
    queryKey: ["settings"],
    queryFn: getSettings,
    staleTime: 5 * 60 * 1000,
  });
  const isRefundFeatureEnabled = settings?.enable_refund_feature !== false;
  const [isManageDepositsDialogOpen, setIsManageDepositsDialogOpen] =
    useState(false);
  const [selectedServiceForDeposits, setSelectedServiceForDeposits] =
    useState<RequestedService | null>(null);

  // Refund request dialog
  const [refundDialogOpen, setRefundDialogOpen] = useState(false);
  const [serviceForRefund, setServiceForRefund] =
    useState<RequestedService | null>(null);

  const requestRefundMutation = useMutation({
    mutationFn: ({ requestedServiceId, reason }: { requestedServiceId: number; reason: string }) =>
      requestServiceRefund(requestedServiceId, { reason: reason || undefined }),
    onSuccess: () => {
      toast.success("تم إرسال طلب الاسترجاع بنجاح");
      queryClient.invalidateQueries({
        queryKey: ["requestedServicesForVisit", visitId],
      });
      setRefundDialogOpen(false);
      setServiceForRefund(null);
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(error.response?.data?.message || "فشل إرسال طلب الاسترجاع");
    },
  });

  const handleOpenRefundDialog = (requestedService: RequestedService) => {
    setServiceForRefund(requestedService);
    setRefundDialogOpen(true);
  };

  const handleSubmitRefundRequest = (reason: string) => {
    if (!serviceForRefund) return;
    requestRefundMutation.mutate({ requestedServiceId: serviceForRefund.id, reason });
  };

  // PDF Preview state
  const [isPdfPreviewOpen, setIsPdfPreviewOpen] = useState(false);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [pdfPreviewTitle, setPdfPreviewTitle] = useState("");
  const [pdfFileName, setPdfFileName] = useState("document.pdf");
  const { isVisible: isPdfPreviewVisible } = usePdfPreviewVisibility();

  const handleManageDeposits = (requestedService: RequestedService) => {
    setSelectedServiceForDeposits(requestedService);
    setIsManageDepositsDialogOpen(true);
  };

  const handleCloseDeposits = () => {
    setIsManageDepositsDialogOpen(false);
    setSelectedServiceForDeposits(null);
  };

  const handleDepositsUpdated = () => {
    queryClient.invalidateQueries({
      queryKey: ["requestedServicesForVisit", visitId],
    });
  };

  // Calculate payment amount for quick payment (same logic as ServicePaymentDialog)
  const calculateQuickPaymentAmount = (rs: RequestedService): number => {
    const itemPrice = Number(rs.price) || 0;
    const itemCount = Number(rs.count) || 1;
    const subTotal = itemPrice * itemCount;

    const discountFromPercentage =
      (subTotal * (Number(rs.discount_per) || 0)) / 100;
    const fixedDiscount = Number(rs.discount) || 0;
    const totalDiscount = discountFromPercentage + fixedDiscount;
    const amountAfterDiscount = subTotal - totalDiscount;

    const enduranceAmountPerItem = Number(rs.endurance) || 0;
    const totalEnduranceAmount = enduranceAmountPerItem * itemCount;

    const alreadyPaidByPatient = Number(rs.amount_paid) || 0;

    let paymentAmount: number;
    if (isCompanyPatient) {
      paymentAmount = totalEnduranceAmount - alreadyPaidByPatient;
    } else {
      paymentAmount = amountAfterDiscount - alreadyPaidByPatient;
    }

    return paymentAmount < 0 ? 0 : paymentAmount;
  };

  // Quick payment mutation
  const quickPaymentMutation = useMutation({
    mutationFn: async (rs: RequestedService) => {
      if (!currentClinicShiftId) {
        throw new Error("لا توجد وردية فعّالة");
      }

      const paymentAmount = calculateQuickPaymentAmount(rs);
      if (paymentAmount <= 0) {
        throw new Error("لا يوجد مبلغ للدفع");
      }
      if (!defaultPaymentMethodId) {
        throw new Error("لم يتم تحميل طرق الدفع بعد");
      }

      return await recordServicePayment({
        requested_service_id: rs.id,
        amount: paymentAmount,
        payment_method_id: defaultPaymentMethodId, // Default to cash
        shift_id: currentClinicShiftId,
      });
    },
    onSuccess: async () => {
      toast.success("تم الدفع بنجاح");

      // Send print order to printer after successful payment
      if (visitId && visit?.patient_id) {
        try {
          const result = await realtimeService.printServicesReceipt(
            visitId,
            visit.patient_id,
          );
          if (result.success) {
            toast.success("تم إرسال أمر الطباعة بنجاح");
          } else {
            console.error("Failed to print services receipt:", result.error);
          }
        } catch (error) {
          console.error("Error printing services receipt:", error);
        }
      }

      // Invalidate queries
      queryClient.invalidateQueries({
        queryKey: ["requestedServicesForVisit", visitId],
      });
      queryClient.invalidateQueries({
        queryKey: ["doctorVisit", visitId],
      });

      if (user?.id && currentClinicShiftId) {
        const key = [
          "userShiftIncomeSummary",
          user.id,
          currentClinicShiftId,
        ] as const;
        queryClient.invalidateQueries({ queryKey: key });
      }

      setQuickPayingServiceId(null);
    },
    onError: (
      error: Error & { response?: { data?: { message?: string } } },
    ) => {
      toast.error(error.response?.data?.message || "حدث خطأ في الدفع");
      setQuickPayingServiceId(null);
    },
  });

  const handleQuickPayment = (rs: RequestedService) => {
    const paymentAmount = calculateQuickPaymentAmount(rs);
    if (paymentAmount <= 0) {
      toast.info("لا يوجد مبلغ للدفع");
      return;
    }
    setQuickPayingServiceId(rs.id);
    quickPaymentMutation.mutate(rs);
  };

  // Generate PDF for a single requested service
  const handlePrintSingleServiceReceipt = async (
    requestedService: RequestedService,
  ) => {
    if (!visitId || !visit) return;

    setIsGeneratingPdf(true);
    setPdfUrl(null);
    setPdfPreviewTitle(
      `إيصال خدمة: ${requestedService.service?.name || "خدمة غير معروفة"}`,
    );
    setIsPdfPreviewOpen(true);

    try {
      const response = await apiClient.get(
        `/visits/${visitId}/requested-services/${requestedService.id}/thermal-receipt/pdf`,
        { responseType: "blob" },
      );
      const blob = response.data;
      const objectUrl = URL.createObjectURL(blob);
      setPdfUrl(objectUrl);
      setPdfFileName(`ServiceReceipt_Visit.pdf`);
    } catch (error: unknown) {
      console.error("Error generating service receipt PDF:", error);
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error occurred";
      toast.error("فشل توليد ملف PDF", { description: errorMessage });
      setIsPdfPreviewOpen(false);
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const isCompanyPatient = !!visit?.patient?.company_id;

  const updateMutation = useMutation({
    mutationFn: (data: {
      rsId: number;
      payload: Partial<
        Pick<RequestedService, "count" | "discount_per" | "discount" | "endurance" | "price">
      >;
    }) => updateRequestedServiceDetails(data.rsId, data.payload),
    onSuccess: () => {
      toast.success("تم التحديث بنجاح");
      queryClient.invalidateQueries({
        queryKey: ["requestedServicesForVisit", visitId],
      });
    },
    onError: (error: AxiosError) =>
      toast.error(
        (error.response?.data as { message?: string })?.message ||
          "فشل في التحديث",
      ),
  });

  const removeMutation = useMutation({
    mutationFn: (requestedServiceId: number) =>
      removeRequestedServiceFromVisit(visitId, requestedServiceId),
    onSuccess: () => {
      toast.success("تم الحذف بنجاح");
      queryClient.invalidateQueries({
        queryKey: ["requestedServicesForVisit", visitId],
        exact: true,
      });
      queryClient.invalidateQueries({
        queryKey: ["availableServicesForVisit", visitId],
        exact: true,
      });
      setServiceToDelete(null);
    },
    onError: (error: AxiosError) => {
      toast.error(
        (error.response?.data as { message?: string })?.message ||
          "فشل في الحذف",
      );
    },
  });

  const unpayMutation = useMutation({
    mutationFn: (requestedServiceId: number) =>
      unpayRequestedService(visitId, requestedServiceId),
    onSuccess: () => {
      toast.success("تم إلغاء السداد بنجاح");
      queryClient.invalidateQueries({
        queryKey: ["requestedServicesForVisit", visitId],
        exact: true,
      });
    },
    onError: (error: AxiosError) => {
      toast.error(
        (error.response?.data as { message?: string })?.message ||
          "فشل إلغاء السداد",
      );
    },
  });

  // Track which service is being updated
  const [updatingServiceId, setUpdatingServiceId] = useState<number | null>(
    null,
  );
  // Mutation to set the payment method of every deposit of a requested service
  const setAllDepositsPaymentMethodMutation = useMutation({
    mutationFn: async ({
      requestedServiceId,
      paymentMethodId,
    }: {
      requestedServiceId: number;
      paymentMethodId: number;
    }) => {
      setUpdatingServiceId(requestedServiceId);
      // Get all deposits for the requested service
      const deposits = await getDepositsForRequestedService(requestedServiceId);

      if (deposits.length === 0) {
        toast.warning("لا توجد دفعات للخدمة");
        return { count: 0 };
      }

      // Update each deposit
      const updatePromises = deposits.map((deposit) =>
        updateRequestedServiceDeposit(deposit.id, {
          amount: String(deposit.amount),
          payment_method_id: paymentMethodId,
        }),
      );

      await Promise.all(updatePromises);
      return { count: deposits.length };
    },
    onSuccess: ({ count }) => {
      if (count > 0) {
        toast.success(`تم تحديث ${count} دفعة`);
      }
      queryClient.invalidateQueries({
        queryKey: ["requestedServicesForVisit", visitId],
      });
      queryClient.invalidateQueries({
        queryKey: ["depositsForRequestedService"],
      });
      setUpdatingServiceId(null);
    },
    onError: (error: AxiosError) => {
      toast.error(
        (error.response?.data as { message?: string })?.message ||
          "فشل في تحديث الدفعات",
      );
      setUpdatingServiceId(null);
    },
  });

  const toggleDoneMutation = useMutation({
    mutationFn: ({ id, done }: { id: number; done: boolean }) =>
      markRequestedServiceDone(id, done),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["requestedServicesForVisit", visitId] });
    },
    onError: () => toast.error("فشل تحديث حالة الخدمة"),
  });

  // Inline edit removed (using dialog instead)

  const handleOpenRowOptions = (rs: RequestedService) => {
    setRowOptionsService(rs);
    setRowOptionsData({
      count: rs.count || 1,
      discount_per: rs.discount_per || 0,
      discount: Number(rs.discount) || 0,
      endurance: Number(rs.endurance) || 0,
      price: Number(rs.price) || 0,
    });
    setIsRowOptionsDialogOpen(true);
  };

  const handleSaveRowOptions = () => {
    if (!rowOptionsService) return;
    updateMutation.mutate({
      rsId: rowOptionsService.id,
      payload: {
        count: rowOptionsData.count,
        discount_per: isCompanyPatient ? 0 : rowOptionsData.discount_per,
        discount: isCompanyPatient ? 0 : (rowOptionsData.discount ?? 0),
        ...(isCompanyPatient
          ? { endurance: Number(rowOptionsData.endurance) || 0 }
          : {}),
        price: rowOptionsData.price,
      },
    });
    setIsRowOptionsDialogOpen(false);
  };

  // Inline edit removed

  const calculateItemBalance = (
    rs: RequestedService,
    editData?: RowEditData,
  ) => {
    const price = Number(rs.price) || 0;
    const count = editData ? editData.count : Number(rs.count) || 1;

    let itemDiscountPer = 0;
    if (!isCompanyPatient) {
      itemDiscountPer = editData
        ? editData.discount_per
        : Number(rs.discount_per) || 0;
    }

    const itemFixedDiscount = Number(rs.discount) || 0;

    const subTotal = price * count;
    const discountAmountFromPercentage = (subTotal * itemDiscountPer) / 100;
    const totalItemDiscount = discountAmountFromPercentage + itemFixedDiscount;

    let itemEndurance = 0;
    if (isCompanyPatient) {
      itemEndurance =
        editData && editData.endurance !== undefined
          ? editData.endurance
          : Number(rs.endurance) || 0;
    }

    console.log(
      subTotal,
      "subTotal",
      totalItemDiscount,
      "totalItemDiscount",
      itemEndurance,
      "itemEndurance",
      rs.endurance,
      "rs.endurance",
    );
    const netPrice = subTotal - totalItemDiscount - itemEndurance;
    const amountPaid = Number(rs.amount_paid) || 0;
    console.log(netPrice, "netPrice", amountPaid, "amountPaid");
    if (visit?.company) {
      return rs.endurance - rs.amount_paid;
    } else {
      return netPrice - amountPaid;
    }
  };

  if (isLoading) {
    return (
      <div className="py-4 text-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <React.Fragment>
      <Box display="flex" flexDirection="column" gap={1}>
        <Box display="flex" justifyContent="flex-end"></Box>
        {requestedServices.length === 0 && (
          <Typography
            variant="body2"
            color="text.secondary"
            textAlign="center"
            py={2}
          >
            لم يتم طلب أي خدمات بعد
          </Typography>
        )}
        {requestedServices.length > 0 && (
          <Card dir="rtl">
            <CardContent sx={{ p: 0 }}>
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell className="" align="center">
                        اسم
                      </TableCell>
                      <TableCell
                        className="    "
                        align="center"
                        sx={{ width: 90 }}
                      >
                        السعر
                      </TableCell>
                      <TableCell
                        className=""
                        align="center"
                        sx={{ width: 90 }}
                      >
                        العدد
                      </TableCell>
                      {isCompanyPatient && (
                        <TableCell
                          className=""
                          align="center"
                          sx={{ width: 110 }}
                        >
                          التحمل
                        </TableCell>
                      )}
                      <TableCell
                        className=""
                        align="center"
                        sx={{ width: 120 }}
                      >
                        المدفوع
                      </TableCell>
                      <TableCell
                        className=""
                        align="center"
                        sx={{ width: 80 }}
                      >
                        دفع
                      </TableCell>
                      {showExtraColumns && (
                        <TableCell className="" align="center" sx={{ width: 90 }}>
                          اكتمال
                        </TableCell>
                      )}
                      {showExtraColumns && (
                        <TableCell className="" align="center" sx={{ width: 160 }}>
                          التشخيص
                        </TableCell>
                      )}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {requestedServices.map((rs) => {
                      const price = Number(rs.price) || 0;
                      const hasPayment = Number(rs.amount_paid) > 0;
                      return (
                        <React.Fragment key={rs.id}>
                          <TableRow
                            hover
                            onClick={() => handleOpenRowOptions(rs)}
                            sx={{
                              cursor: "pointer",
                              backgroundColor: hasPayment
                                ? "rgba(76, 175, 80, 0.1)"
                                : "transparent",
                              "&:hover": {
                                backgroundColor: hasPayment
                                  ? "rgba(76, 175, 80, 0.15)"
                                  : undefined,
                              },
                            }}
                          >
                            <TableCell className=" " align="center">
                              <Box
                                display="flex"
                                alignItems="center"
                                justifyContent="center"
                                gap={0.5}
                              >
                                <span>
                                  {rs.service?.name || "خدمة غير معروفة"}
                                </span>
                                {rs.service?.has_cost && (
                                  <ServiceCostButton
                                    requestedServiceId={rs.id}
                                    visitId={visitId}
                                  />
                                )}
                              </Box>
                            </TableCell>
                            <TableCell className="" align="center">
                              <Box
                                display="flex"
                                flexDirection="column"
                                alignItems="center"
                              >
                                <span>{formatNumber(price)}</span>
                                {Number(rs.count) > 1 && (
                                  <Typography
                                    component="span"
                                    variant="caption"
                                    color="error"
                                  >
                                    x {Number(rs.count)}
                                  </Typography>
                                )}
                                {Number(rs.total_cost) > 0 && (
                                  <Typography
                                    component="span"
                                    variant="caption"
                                    color="error"
                                  >
                                    {formatNumber(Number(rs.total_cost))}
                                  </Typography>
                                )}
                              </Box>
                            </TableCell>
                            <TableCell className="" align="center">
                              {Number(rs.count)}
                            </TableCell>
                            {isCompanyPatient && (
                              <TableCell className="" align="center">
                                {formatNumber(Number(rs.endurance) || 0)}
                              </TableCell>
                            )}
                            <TableCell className="" align="center">
                              {formatNumber(rs.amount_paid)}
                            </TableCell>
                            <TableCell className="" align="center">
                              <Box
                                display="flex"
                                alignItems="center"
                                justifyContent="center"
                                gap={0.5}
                              >
                                {calculateItemBalance(rs) <= 0.01 ? (
                                  <ToggleDepositsButton
                                    user={user}
                                    requestedServiceId={rs.id}
                                    requestedService={rs}
                                    updatingServiceId={updatingServiceId}
                                    paymentMethods={paymentMethods}
                                    onSelectPaymentMethod={(serviceId, paymentMethodId) => {
                                      setAllDepositsPaymentMethodMutation.mutate({
                                        requestedServiceId: serviceId,
                                        paymentMethodId,
                                      });
                                    }}
                                  />
                                ) : (
                                  <Tooltip title="دفع سريع (نقدي)">
                                    <IconButton
                                      size="small"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleQuickPayment(rs);
                                      }}
                                      disabled={
                                        !currentClinicShiftId ||
                                        quickPayingServiceId === rs.id ||
                                        !can("سداد خدمه")
                                      }
                                      color="primary"
                                    >
                                      {quickPayingServiceId === rs.id ? (
                                        <Loader2 className="h-4 w-4 animate-spin" />
                                      ) : (
                                        <Zap className="h-4 w-4" />
                                      )}
                                    </IconButton>
                                  </Tooltip>
                                )}
                                <Tooltip title="طباعة إيصال الخدمة">
                                  <IconButton
                                    size="small"
                                    onClick={async (e) => {
                                      e.stopPropagation();
                                      handlePrintSingleServiceReceipt(rs);
                                      try {
                                        const result =
                                          await realtimeService.printSingleServiceReceipt(
                                            visitId,
                                            rs.id,
                                            visit?.patient?.id,
                                          );
                                        if (result.success) {
                                          toast.success(
                                            "تم إرسال أمر الطباعة بنجاح",
                                          );
                                        } else {
                                          console.error(
                                            "Failed to print single service receipt:",
                                            result.error,
                                          );
                                        }
                                      } catch (error) {
                                        console.error(
                                          "Error printing single service receipt:",
                                          error,
                                        );
                                      }
                                    }}
                                    disabled={isGeneratingPdf}
                                  >
                                    {isGeneratingPdf ? (
                                      <Loader2 className="h-4 w-4 animate-spin" />
                                    ) : (
                                      <PrinterIcon className="h-4 w-4" />
                                    )}
                                  </IconButton>
                                </Tooltip>
                              </Box>
                            </TableCell>
                            {showExtraColumns && (
                              <TableCell align="center" sx={{ py: 0.75 }} onClick={(e) => e.stopPropagation()}>
                                <Checkbox
                                  size="small"
                                  checked={rs.done}
                                  disabled={toggleDoneMutation.isPending}
                                  onChange={(e) =>
                                    toggleDoneMutation.mutate({ id: rs.id, done: e.target.checked })
                                  }
                                />
                              </TableCell>
                            )}
                            {showExtraColumns && (
                              <TableCell align="center" sx={{ py: 0.75 }} onClick={(e) => e.stopPropagation()}>
                                <DiagnosisButton rsId={rs.id} done={rs.done} />
                              </TableCell>
                            )}
                          </TableRow>
                        </React.Fragment>
                      );
                    })}
                  </TableBody>
                </Table>
              </TableContainer>
            </CardContent>
          </Card>
        )}
        {payingService && currentClinicShiftId && visit && (
          <ServicePaymentDialog
            handlePrintReceipt={handlePrintReceipt}
            visit={visit}
            isOpen={!!payingService}
            onOpenChange={(open) => !open && setPayingService(null)}
            requestedService={payingService}
            visitId={visitId}
            currentClinicShiftId={currentClinicShiftId}
            onPaymentSuccess={() => {
              queryClient.invalidateQueries({
                queryKey: ["requestedServicesForVisit", visitId],
              });
              setPayingService(null);
            }}
          />
        )}
        <Dialog
          open={!!serviceToDelete}
          onClose={() => setServiceToDelete(null)}
        >
          <DialogTitle>تأكيد الحذف</DialogTitle>
          <DialogContent>
            <DialogContentText>
              هل أنت متأكد من حذف هذه الخدمة؟
            </DialogContentText>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setServiceToDelete(null)}>إلغاء</Button>
            <Button
              color="error"
              onClick={() =>
                serviceToDelete && removeMutation.mutate(serviceToDelete)
              }
              disabled={removeMutation.isPending}
              startIcon={
                removeMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Trash2 className="h-4 w-4" />
                )
              }
            >
              حذف
            </Button>
          </DialogActions>
        </Dialog>

        {selectedServiceForDeposits && (
          <ManageServiceDepositsDialog
            isOpen={isManageDepositsDialogOpen}
            onOpenChange={handleCloseDeposits}
            requestedService={selectedServiceForDeposits}
            onAllDepositsUpdated={handleDepositsUpdated}
          />
        )}

        <RequestRefundDialog
          isOpen={refundDialogOpen}
          onOpenChange={(open) => {
            setRefundDialogOpen(open);
            if (!open) setServiceForRefund(null);
          }}
          amountPaid={Number(serviceForRefund?.amount_paid) || 0}
          testName={serviceForRefund?.service?.name}
          onSubmit={handleSubmitRefundRequest}
          isSaving={requestRefundMutation.isPending}
        />

        {rowOptionsService && (
          <Dialog
            open={isRowOptionsDialogOpen}
            onClose={() => setIsRowOptionsDialogOpen(false)}
            fullWidth
            maxWidth="xs"
          >
            <DialogTitle className="text-center">
              {rowOptionsService.service?.name || "خدمة غير معروفة"}
            </DialogTitle>
            <DialogContent>
              <Box className="flex flex-col gap-2">
                <Box>
                  <Typography variant="caption" fontWeight={600}>
                    العدد
                  </Typography>
                  <TextField
                    type="number"
                    size="small"
                    onFocus={(e) => e.target.select()}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        handleSaveRowOptions();
                      }
                    }}
                    disabled={
                      rowOptionsService.amount_paid > 0 ||
                      user?.id != rowOptionsService.user_id
                    }
                    inputProps={{ min: 1 }}
                    value={rowOptionsData.count ?? 1}
                    onChange={(e) =>
                      setRowOptionsData({
                        ...rowOptionsData,
                        count: parseInt(e.target.value || "1") || 1,
                      })
                    }
                    fullWidth
                    sx={{ mt: 1 }}
                  />
                </Box>
                <Box>
                  <Typography variant="caption" fontWeight={600}>
                    السعر
                  </Typography>
                  <TextField
                    type="number"
                    size="small"
                    disabled={
                      !rowOptionsService?.service?.variable ||
                      rowOptionsService.amount_paid > 0
                    }
                    value={rowOptionsData.price ?? 0}
                    onChange={(e) =>
                      setRowOptionsData({
                        ...rowOptionsData,
                        price: parseFloat(e.target.value || "0") || 0,
                      })
                    }
                    fullWidth
                    sx={{ mt: 1 }}
                  />
                </Box>
                {isCompanyPatient && (
                  <Box>
                    <Typography variant="caption" fontWeight={600}>
                      التحمل
                    </Typography>
                    <TextField
                      type="number"
                      size="small"
                      inputProps={{ min: 0 }}
                      disabled={
                        user?.id != rowOptionsService.user_id ||
                        rowOptionsService.amount_paid > 0
                      }
                      value={rowOptionsData.endurance ?? 0}
                      onChange={(e) =>
                        setRowOptionsData({
                          ...rowOptionsData,
                          endurance: parseFloat(e.target.value || "0") || 0,
                        })
                      }
                    />
                  </Box>
                )}
                {!isCompanyPatient && (
                  <Box className="flex flex-col gap-2">
                    <Box className="flex flex-col">
                      <Typography variant="caption" fontWeight={600}>
                        نسبة التخفيض
                      </Typography>
                      <Select
                        label="نسبة التخفيض"
                        size="small"
                        disabled={
                          rowOptionsService.amount_paid > 0 ||
                          (!hasRole('admin') && (
                            !can("تخفيض خدمه") ||
                            user?.id != rowOptionsService.user_id
                          ))
                        }
                        value={rowOptionsData.discount_per}
                        onChange={(e) =>
                          setRowOptionsData({
                            ...rowOptionsData,
                            discount_per: Number(e.target.value),
                          })
                        }
                      >
                        {Array.from({ length: 11 }).map((_, i) => {
                          const value = i * 10;
                          return (
                            <MenuItem key={value} value={value}>
                              {value}%
                            </MenuItem>
                          );
                        })}
                      </Select>
                    </Box>
                    <Box className="flex flex-col">
                      <Typography variant="caption" fontWeight={600}>
                        خصم ثابت
                      </Typography>
                      <TextField
                        type="number"
                        size="small"
                        slotProps={{ input: { inputProps: { min: 0, step: 0.5 } } }}
                        disabled={
                          rowOptionsService.amount_paid > 0 ||
                          (!hasRole('admin') && (
                            !can("تخفيض خدمه") ||
                            user?.id != rowOptionsService.user_id
                          ))
                        }
                        value={rowOptionsData.discount ?? 0}
                        onChange={(e) =>
                          setRowOptionsData({
                            ...rowOptionsData,
                            discount: parseFloat(e.target.value || "0") || 0,
                          })
                        }
                      />
                    </Box>
                  </Box>
                )}
              </Box>
              <Box
                display="flex"
                flexDirection="row"
                flexWrap="wrap"
                justifyContent="space-between"
                gap={1.25}
                mt={2}
              >
                <Button
                  variant="outlined"
                  onClick={() => {
                    setIsRowOptionsDialogOpen(false);
                    handleManageDeposits(rowOptionsService);
                  }}
                  startIcon={<PackageOpen className="h-4 w-4" />}
                >
                  المدفوعات
                </Button>

                {rowOptionsService &&
                  calculateItemBalance(rowOptionsService) > 0.01 && (
                    <Button
                      variant="outlined"
                      onClick={() => {
                        setIsRowOptionsDialogOpen(false);
                        setPayingService(rowOptionsService);
                      }}
                      disabled={!currentClinicShiftId || !can("سداد خدمه")}
                      startIcon={<DollarSign className="h-4 w-4" />}
                    >
                      دفع
                    </Button>
                  )}
                {rowOptionsService &&
                  Number(rowOptionsService.amount_paid) > 0 &&
                  !rowOptionsService.refunded_at &&
                  (!isRefundFeatureEnabled ? (
                    <Button
                      variant="outlined"
                      color="warning"
                      onClick={() => {
                        setIsRowOptionsDialogOpen(false);
                        unpayMutation.mutate(rowOptionsService.id);
                      }}
                      disabled={
                        unpayMutation.isPending || !can("الغاء سداد خدمه")
                      }
                      startIcon={<Undo2 className="h-4 w-4" />}
                    >
                      إلغاء السداد
                    </Button>
                  ) : rowOptionsService.pending_refund_request ? (
                    <Button
                      variant="outlined"
                      color="warning"
                      disabled
                      startIcon={<Undo2 className="h-4 w-4" />}
                    >
                      طلب استرجاع معلّق
                    </Button>
                  ) : (
                    <Button
                      variant="outlined"
                      color="warning"
                      onClick={() => {
                        setIsRowOptionsDialogOpen(false);
                        handleOpenRefundDialog(rowOptionsService);
                      }}
                      disabled={!can("طلب استرجاع خدمه")}
                      startIcon={<Undo2 className="h-4 w-4" />}
                    >
                      طلب استرجاع
                    </Button>
                  ))}
                <Button
                  color="error"
                  variant="outlined"
                  onClick={() => {
                    setIsRowOptionsDialogOpen(false);
                    setServiceToDelete(rowOptionsService.id);
                  }}
                  startIcon={<Trash2 className="h-4 w-4" />}
                  disabled={!can("حذف خدمه مضافه")}
                >
                  حذف
                </Button>
              </Box>
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setIsRowOptionsDialogOpen(false)}>
                إغلاق
              </Button>
              <Button
                onClick={handleSaveRowOptions}
                startIcon={
                  updateMutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )
                }
                disabled={updateMutation.isPending}
              >
                حفظ
              </Button>
            </DialogActions>
          </Dialog>
        )}
        {isPdfPreviewVisible && (
          <PdfPreviewDialog
            widthClass="w-[350px]"
            isOpen={isPdfPreviewOpen}
            onOpenChange={(open) => {
              setIsPdfPreviewOpen(open);
              if (!open && pdfUrl) {
                URL.revokeObjectURL(pdfUrl);
                setPdfUrl(null);
              }
            }}
            pdfUrl={pdfUrl}
            isLoading={isGeneratingPdf && !pdfUrl}
            title={pdfPreviewTitle}
            fileName={pdfFileName}
          />
        )}
      </Box>
    </React.Fragment>
  );
};
export default RequestedServicesTable;
