import React, { useEffect, useState } from "react";
import { useForm, Controller } from "react-hook-form";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Building2, MessageSquare, Settings, Database, Landmark, Wallet } from "lucide-react";
import FinanceSettingsTab from "./settings/FinanceSettingsTab";
import PaymentMethodsSettingsTab from "./settings/PaymentMethodsSettingsTab";
import {
  Box,
  Paper,
  Typography,
  Stack,
  Avatar,
  IconButton,
  Chip,
  TextField,
  Button,
  Tabs,
  Tab,
  FormControlLabel,
  Checkbox,
  Container,
  CircularProgress,
  MenuItem,
  Select,
  FormControl,
  InputLabel,
  Grid,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  List,
  ListItem,
  ListItemText,
} from "@mui/material";
import { CloudUpload, RestoreFromTrash } from "@mui/icons-material";
import {
  getTrashedDoctorVisits,
  restoreDoctorVisit,
} from "@/services/visitService";

import type { Setting } from "@/types/settings";
import { getSettings, updateSettings, invalidateFirestoreFacilityIdCache } from "@/services/settingService";
import { fetchMedicalFacilities } from "@/services/firestoreSpecialistService";
import apiClient from "@/services/api";
import { webUrl } from "./constants";
import { setFirebaseEnabled, checkFirebaseEnabled, setFirebaseUploadTarget, getFirebaseUploadTarget, setLabToLabFirebaseSource, getLabToLabFirebaseSource } from "@/lib/firebase";

// Settings form data type
type SettingsFormData = {
  // Basic Information
  phone?: string;
  email?: string;
  address?: string;
  hospital_name?: string;
  lab_name?: string;
  vatin?: string;
  cr?: string;
  storage_name?: string;
  firestore_facility_id?: string;

  // Lab Workflow Settings
  send_result_after_auth?: boolean;
  send_result_after_result?: boolean;
  edit_result_after_auth?: boolean;
  firestore_result_collection?: string;
  firebase_upload_target?: string;
  lab_to_lab_firebase_source?: string;
  block_auth_on_empty_results?: boolean;
  disable_doctor_service_check?: boolean;
  barcode?: boolean;
  show_water_mark?: boolean;
  // NEW flags
  send_sms_after_auth?: boolean;
  send_whatsapp_after_auth?: boolean;

  // Notification Settings
  welcome_message?: string;

  // WhatsApp Cloud API Settings

  // Report Settings
  is_header?: boolean;
  is_footer?: boolean;
  is_logo?: boolean;
  header_content?: string;
  footer_content?: string;
  report_header_company_name?: string;
  report_header_address_line1?: string;
  report_header_address_line2?: string;
  report_header_phone?: string;
  report_header_email?: string;
  report_header_vatin?: string;
  report_header_cr?: string;
  default_lab_report_template?: string;
  // Report assets (paths in storage)
  header_base64?: string;
  footer_base64?: string;
  // NEW watermark asset
  watermark_image?: string;
  // Logo display controls
  show_logo?: boolean;
  show_logo_only_whatsapp?: boolean;
  show_title_in_lab_result?: boolean;
  firebase_enabled?: boolean;
  prevent_backdated_entry?: boolean;
  enforce_shift_hours?: boolean;
  enforce_unpaid_services_guard?: boolean;
  enable_doctor_visit_delete?: boolean;
  enable_refund_feature?: boolean;
  require_patient_phone?: boolean;
  show_patient_address_field?: boolean;
  whatsapp_number?: string;
  payment_cancellation_phone?: string;
  shift_summary_phone?: string;
  lab_welcome_sms_message?: string;
  discount_request_phone?: string;
  whatsapp_result_template_name?: string;
  whatsapp_result_language_code?: string;
  pdf_header_type?: "logo" | "full_width" | "none";
  pdf_header_logo_position?: "left" | "right";
  pdf_header_logo_width?: number;
  pdf_header_logo_height?: number;
  pdf_header_logo_x_offset?: number;
  pdf_header_logo_y_offset?: number;
  pdf_header_image_width?: number;
  pdf_header_image_height?: number;
  pdf_header_image_x_offset?: number;
  pdf_header_image_y_offset?: number;
  pdf_header_title?: string;
  pdf_header_subtitle?: string;
  pdf_header_title_font_size?: number;
  pdf_header_subtitle_font_size?: number;
  pdf_header_title_y_offset?: number;
  pdf_header_subtitle_y_offset?: number;
};

const SettingsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("basic");
  const [trashedVisitsDialogOpen, setTrashedVisitsDialogOpen] = useState(false);

  const { data: trashedVisits = [], isLoading: isLoadingTrashedVisits } = useQuery({
    queryKey: ["trashedDoctorVisits"],
    queryFn: getTrashedDoctorVisits,
    enabled: trashedVisitsDialogOpen,
  });

  const restoreVisitMutation = useMutation({
    mutationFn: (visitId: number) => restoreDoctorVisit(visitId),
    onSuccess: () => {
      toast.success("تم استعادة الزيارة بنجاح");
      queryClient.invalidateQueries({ queryKey: ["trashedDoctorVisits"] });
    },
    onError: (error: unknown) => {
      const message =
        (error as { response?: { data?: { message?: string } } })?.response
          ?.data?.message || "فشل استعادة الزيارة";
      toast.error(message);
    },
  });

  const {
    data: settings,
    isLoading: isLoadingSettings,
    isError,
    error,
  } = useQuery<Setting | null, Error>({
    queryKey: ["settings"],
    queryFn: getSettings,
  });

  const form = useForm<SettingsFormData>({
    defaultValues: {
      // Basic Information
      phone: undefined,
      email: undefined,
      address: undefined,
      hospital_name: undefined,
      lab_name: undefined,
      vatin: undefined,
      cr: undefined,
      whatsapp_number: undefined,
      payment_cancellation_phone: undefined,
      shift_summary_phone: undefined,
      lab_welcome_sms_message: undefined,
      discount_request_phone: undefined,
      whatsapp_result_template_name: undefined,
      whatsapp_result_language_code: undefined,

      enforce_shift_hours: undefined,
      enforce_unpaid_services_guard: undefined,
      enable_doctor_visit_delete: undefined,
      enable_refund_feature: undefined,

      // Lab Workflow Settings
      send_result_after_auth: undefined,
      send_result_after_result: undefined,
      edit_result_after_auth: undefined,
      firestore_result_collection: undefined,
      firebase_upload_target: 'sales',
      lab_to_lab_firebase_source: 'sales',
      block_auth_on_empty_results: true,
      disable_doctor_service_check: undefined,
      barcode: undefined,
      show_water_mark: undefined,
      // NEW flags
      send_sms_after_auth: undefined,
      send_whatsapp_after_auth: undefined,

      // Notification Settings
      welcome_message: undefined,

      // WhatsApp Cloud API Settings

      // Report Settings
      is_header: undefined,
      is_footer: undefined,
      is_logo: undefined,
      header_content: undefined,
      footer_content: undefined,
      report_header_company_name: undefined,
      report_header_address_line1: undefined,
      report_header_address_line2: undefined,
      report_header_phone: undefined,
      report_header_email: undefined,
      report_header_vatin: undefined,
      report_header_cr: undefined,
      default_lab_report_template: undefined,
      header_base64: undefined,
      footer_base64: undefined,
      // NEW watermark asset
      watermark_image: undefined,
      // Logo display controls
      show_logo: undefined,
      show_logo_only_whatsapp: undefined,
      show_title_in_lab_result: undefined,
      firebase_enabled: undefined,
      pdf_header_type: "logo",
      pdf_header_logo_position: "left",
      pdf_header_logo_width: 40,
      pdf_header_logo_height: 40,
      pdf_header_logo_x_offset: 5,
      pdf_header_logo_y_offset: 5,
      pdf_header_image_width: 200,
      pdf_header_image_height: 30,
      pdf_header_image_x_offset: 10,
      pdf_header_image_y_offset: 10,
      pdf_header_title: "",
      pdf_header_subtitle: "",
      pdf_header_title_font_size: 25,
      pdf_header_subtitle_font_size: 17,
      pdf_header_title_y_offset: 18,
      pdf_header_subtitle_y_offset: 5,
    },
  });
  const { control, handleSubmit, reset, watch } = form;
  const { setValue } = form;
  const [headerPreview, setHeaderPreview] = useState<string | null>(null);
  const [footerPreview, setFooterPreview] = useState<string | null>(null);
  const [watermarkPreview, setWatermarkPreview] = useState<string | null>(null);
  const [firebaseEnabled, setFirebaseEnabledState] = useState<boolean>(
    checkFirebaseEnabled()
  );

  const { data: medicalFacilities = [] } = useQuery({
    queryKey: ["medicalFacilities"],
    queryFn: fetchMedicalFacilities,
  });

  // Watch form values for immediate updates
  const watchedValues = watch();
  // showJsonDialog(watchedValues);
  console.log(`${webUrl}${watchedValues.header_base64}`);
  useEffect(() => {
    if (settings) {
      reset({
        // Basic Information
        phone: settings.phone?.toString() || undefined,
        email: settings.email || undefined,
        address: settings.address || undefined,
        hospital_name: settings.hospital_name || undefined,
        lab_name: settings.lab_name || undefined,
        vatin: settings.vatin || undefined,
        cr: settings.cr || undefined,
        storage_name: (settings as any).storage_name || undefined,
        firestore_facility_id: (settings as any).firestore_facility_id || undefined,
        prevent_backdated_entry:
          (settings as any).prevent_backdated_entry ?? undefined,
        enforce_shift_hours:
          (settings as any).enforce_shift_hours ?? undefined,
        enforce_unpaid_services_guard:
          (settings as any).enforce_unpaid_services_guard ?? undefined,
        enable_doctor_visit_delete:
          (settings as any).enable_doctor_visit_delete ?? undefined,
        enable_refund_feature:
          (settings as any).enable_refund_feature ?? undefined,
        require_patient_phone:
          (settings as any).require_patient_phone ?? undefined,
        show_patient_address_field:
          (settings as any).show_patient_address_field ?? undefined,
        whatsapp_number: settings.whatsapp_number || undefined,
        payment_cancellation_phone: (settings as any).payment_cancellation_phone || undefined,
        shift_summary_phone: (settings as any).shift_summary_phone || undefined,
        lab_welcome_sms_message: (settings as any).lab_welcome_sms_message || undefined,
        discount_request_phone: (settings as any).discount_request_phone || undefined,
        whatsapp_result_template_name: settings.whatsapp_result_template_name || undefined,
        whatsapp_result_language_code: settings.whatsapp_result_language_code || undefined,

        // Lab Workflow Settings
        send_result_after_auth: settings.send_result_after_auth || undefined,
        send_result_after_result:
          settings.send_result_after_result || undefined,
        edit_result_after_auth: settings.edit_result_after_auth || undefined,
        firestore_result_collection:
          (settings as any).firestore_result_collection || undefined,
        firebase_upload_target:
          (settings as any).firebase_upload_target || 'sales',
        lab_to_lab_firebase_source:
          (settings as any).lab_to_lab_firebase_source || 'sales',
        block_auth_on_empty_results:
          (settings as any).block_auth_on_empty_results ?? true,
        disable_doctor_service_check:
          settings.disable_doctor_service_check || undefined,
        barcode: settings.barcode || undefined,
        show_water_mark: settings.show_water_mark || undefined,
        // NEW flags
        send_sms_after_auth: (settings as any).send_sms_after_auth ?? undefined,
        send_whatsapp_after_auth:
          (settings as any).send_whatsapp_after_auth ?? undefined,

        // Notification Settings
        welcome_message: settings.welcome_message || undefined,

        // WhatsApp Cloud API Settings

        // Report Settings
        is_header: settings.is_header || undefined,
        is_footer: settings.is_footer || undefined,
        is_logo: settings.is_logo || undefined,
        header_content: settings.header_content || undefined,
        footer_content: settings.footer_content || undefined,
        report_header_company_name:
          settings.report_header_company_name || undefined,
        report_header_address_line1:
          settings.report_header_address_line1 || undefined,
        report_header_address_line2:
          settings.report_header_address_line2 || undefined,
        report_header_phone: settings.report_header_phone || undefined,
        report_header_email: settings.report_header_email || undefined,
        report_header_vatin: settings.report_header_vatin || undefined,
        report_header_cr: settings.report_header_cr || undefined,
        default_lab_report_template:
          settings.default_lab_report_template || undefined,
        header_base64:
          (settings as Setting & { header_base64?: string }).header_base64 ||
          undefined,
        footer_base64:
          (settings as Setting & { footer_base64?: string }).footer_base64 ||
          undefined,
        // NEW watermark asset
        watermark_image: (settings as any).watermark_image || undefined,
        // Logo display controls
        show_logo: (settings as any).show_logo ?? undefined,
        show_logo_only_whatsapp:
          (settings as any).show_logo_only_whatsapp ?? undefined,
        show_title_in_lab_result:
          (settings as any).show_title_in_lab_result ?? undefined,
        firebase_enabled:
          (settings as any).firebase_enabled !== undefined
            ? (settings as any).firebase_enabled
            : localStorage.getItem("firebase_enabled") === "true",
        pdf_header_type: settings.pdf_header_type || "logo",
        pdf_header_logo_position: settings.pdf_header_logo_position || "left",
        pdf_header_logo_width: settings.pdf_header_logo_width ?? 40,
        pdf_header_logo_height: settings.pdf_header_logo_height ?? 40,
        pdf_header_logo_x_offset: settings.pdf_header_logo_x_offset ?? 5,
        pdf_header_logo_y_offset: settings.pdf_header_logo_y_offset ?? 5,
        pdf_header_image_width: settings.pdf_header_image_width ?? 200,
        pdf_header_image_height: settings.pdf_header_image_height ?? 30,
        pdf_header_image_x_offset: settings.pdf_header_image_x_offset ?? 10,
        pdf_header_image_y_offset: settings.pdf_header_image_y_offset ?? 10,
        pdf_header_title: settings.pdf_header_title || "",
        pdf_header_subtitle: settings.pdf_header_subtitle || "",
        pdf_header_title_font_size: settings.pdf_header_title_font_size ?? 25,
        pdf_header_subtitle_font_size:
          settings.pdf_header_subtitle_font_size ?? 17,
        pdf_header_title_y_offset: settings.pdf_header_title_y_offset ?? 18,
        pdf_header_subtitle_y_offset:
          settings.pdf_header_subtitle_y_offset ?? 5,
      });
      // Sync Firebase enabled state
      const fbEnabled =
        (settings as any).firebase_enabled !== undefined
          ? (settings as any).firebase_enabled
          : checkFirebaseEnabled();
      setFirebaseEnabledState(fbEnabled);
      setFirebaseEnabled(fbEnabled);
    }
  }, [settings, reset]);

  const mutation = useMutation<Setting, Error, SettingsFormData>({
    mutationFn: async (data) => {
      return updateSettings(data as Setting);
    },
    onSuccess: (updatedSettings) => {
      toast.success("تم حفظ الإعدادات بنجاح");
      queryClient.setQueryData(["settings"], updatedSettings);
      invalidateFirestoreFacilityIdCache();

      // Sync Firebase target to localStorage
      const target = (updatedSettings as any).firebase_upload_target;
      if (target) {
        const currentTarget = getFirebaseUploadTarget();
        if (target !== currentTarget) {
          setFirebaseUploadTarget(target as any);
          toast.info("تم تغيير مشروع Firebase العام. يرجى إعادة تحميل الصفحة لتطبيق التغييرات.");
        }
      }

      // Sync Lab to Lab source to localStorage
      const labSource = (updatedSettings as any).lab_to_lab_firebase_source;
      if (labSource === 'sales' || labSource === 'hospital') {
        const currentLabSource = getLabToLabFirebaseSource();
        if (labSource !== currentLabSource) {
          setLabToLabFirebaseSource(labSource);
          toast.info("تم تحديث مشروع Lab-to-Lab. يرجى إعادة تحميل الصفحة.");
        }
      }
    },
    onError: (error: Error) => {
      const errorMessage =
        (error as { response?: { data?: { message?: string } } })?.response
          ?.data?.message ||
        error?.message ||
        "فشل حفظ الإعدادات";
      toast.error(errorMessage);
    },
  });

  const onSubmit = (data: SettingsFormData) => {
    // All fields are now optional, so we can save without validation
    mutation.mutate(data);
  };

  // Handle Firebase toggle
  const handleFirebaseToggle = async (enabled: boolean) => {
    setFirebaseEnabledState(enabled);
    setFirebaseEnabled(enabled);
    setValue("firebase_enabled", enabled);
    // Save to backend
    await mutation.mutateAsync({
      firebase_enabled: enabled,
    } as unknown as SettingsFormData);
    toast.success(enabled ? "تم تفعيل Firebase" : "تم تعطيل Firebase");
    toast.info("يرجى إعادة تحميل الصفحة لتطبيق التغييرات");
  };

  // Upload helper for report header/footer/watermark assets
  const uploadSettingAsset = async (
    field: "header_base64" | "footer_base64" | "watermark_image",
    file: File
  ) => {
    // Show preview immediately
    const localUrl = URL.createObjectURL(file);
    if (field === "header_base64") setHeaderPreview(localUrl);
    if (field === "footer_base64") setFooterPreview(localUrl);
    if (field === "watermark_image") setWatermarkPreview(localUrl);

    const formData = new FormData();
    formData.append("file", file);
    formData.append("field", field);
    try {
      const res = await apiClient.post("/settings/upload", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      const data = res.data;
      const path: string = data?.path || data?.url || "";
      if (!path) throw new Error("Invalid upload response");
      setValue(field as any, path);
      await mutation.mutateAsync({
        [field]: path,
      } as unknown as SettingsFormData);
      toast.success(
        field === "header_base64"
          ? "تم رفع ترويسة التقرير"
          : field === "footer_base64"
          ? "تم رفع تذييل التقرير"
          : "تم رفع علامة مائية"
      );
    } catch (e: unknown) {
      const error = e as {
        response?: { data?: { message?: string } };
        message?: string;
      };
      const msg =
        error?.response?.data?.message || error?.message || "فشل رفع الملف";
      toast.error(msg);
      // Clear preview on error
      if (field === "header_base64") setHeaderPreview(null);
      if (field === "footer_base64") setFooterPreview(null);
      if (field === "watermark_image") setWatermarkPreview(null);
    }
  };

  if (isLoadingSettings)
    return (
      <Container maxWidth="lg" sx={{ py: 4 }}>
        <Box
          display="flex"
          justifyContent="center"
          alignItems="center"
          minHeight="50vh"
        >
          <Stack direction="row" spacing={2} alignItems="center">
            <CircularProgress />
            <Typography>جاري تحميل الإعدادات...</Typography>
          </Stack>
        </Box>
      </Container>
    );

  if (isError || !settings)
    return (
      <Container maxWidth="lg" sx={{ py: 4 }}>
        <Box textAlign="center" color="error.main">
          <Typography variant="h6" gutterBottom>
            فشل جلب الإعدادات
          </Typography>
          <Typography variant="body2" component="pre">
            {error?.message}
          </Typography>
        </Box>
      </Container>
    );

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Box component="form" onSubmit={handleSubmit(onSubmit)}>
        <Paper elevation={1} sx={{ mb: 3 }}>
          <Tabs
            value={activeTab}
            onChange={(_, newValue) => setActiveTab(newValue)}
            variant="fullWidth"
            sx={{ borderBottom: 1, borderColor: "divider" }}
          >
            <Tab
              value="basic"
              label={
                <Stack direction="row" spacing={1} alignItems="center">
                  <Building2 size={16} />
                  <span>الأساسية</span>
                </Stack>
              }
            />
            <Tab
              value="whatsapp"
              label={
                <Stack direction="row" spacing={1} alignItems="center">
                  <MessageSquare size={16} />
                  <span>واتساب</span>
                </Stack>
              }
            />
            <Tab
              value="workflow"
              label={
                <Stack direction="row" spacing={1} alignItems="center">
                  <Settings size={16} />
                  <span>سير العمل</span>
                </Stack>
              }
            />
            <Tab
              value="firebase"
              label={
                <Stack direction="row" spacing={1} alignItems="center">
                  <Database size={16} />
                  <span>Firebase</span>
                </Stack>
              }
            />
            <Tab
              value="lab_canceled_report"
              label={
                <Stack direction="row" spacing={1} alignItems="center">
                  <Settings size={16} />
                  <span>إعدادات التقارير</span>
                </Stack>
              }
            />
            <Tab
              value="finance"
              label={
                <Stack direction="row" spacing={1} alignItems="center">
                  <Landmark size={16} />
                  <span>المحاسبة</span>
                </Stack>
              }
            />
            <Tab
              value="payment_methods"
              label={
                <Stack direction="row" spacing={1} alignItems="center">
                  <Wallet size={16} />
                  <span>طرق الدفع</span>
                </Stack>
              }
            />
          </Tabs>
        </Paper>

        {/* Basic Information Tab */}
        {activeTab === "basic" && (
          <Stack spacing={3}>
            <Paper elevation={2} sx={{ p: 3 }}>
              <Typography variant="h6" gutterBottom>
                المعلومات الأساسية
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
                المعلومات الأساسية للمستشفى والمختبر
              </Typography>

              <Stack spacing={3}>
                <Stack direction={{ xs: "column", md: "row" }} spacing={3}>
                  <TextField
                    {...control.register("phone")}
                    label="رقم الهاتف"
                    placeholder="0xxxxxxxxx"
                    fullWidth
                    variant="outlined"
                  />
                  <TextField
                    {...control.register("email")}
                    label="البريد الإلكتروني"
                    type="email"
                    placeholder="example@mail.com"
                    fullWidth
                    variant="outlined"
                  />
                </Stack>

                <TextField
                  {...control.register("address")}
                  label="العنوان"
                  placeholder="العنوان الكامل"
                  fullWidth
                  variant="outlined"
                />

                <Stack direction={{ xs: "column", md: "row" }} spacing={3}>
                  <TextField
                    {...control.register("hospital_name")}
                    label="اسم المستشفى"
                    placeholder="اسم المستشفى"
                    fullWidth
                    variant="outlined"
                  />
                  <TextField
                    {...control.register("lab_name")}
                    label="اسم المختبر"
                    placeholder="اسم المختبر"
                    fullWidth
                    variant="outlined"
                  />
                </Stack>

                <TextField
                  {...control.register("storage_name")}
                  label="اسم التخزين (Storage Name)"
                  placeholder="اسم المجلد في Firebase Storage"
                  fullWidth
                  variant="outlined"
                  helperText="اسم المجلد المستخدم لتخزين ملفات النتائج في Firebase Storage"
                />

                <Controller
                  name="firestore_facility_id"
                  control={control}
                  render={({ field }) => (
                    <FormControl fullWidth variant="outlined">
                      <InputLabel id="firestore-facility-id-label">
                        المنشأة الطبية (Firestore)
                      </InputLabel>
                      <Select
                        {...field}
                        value={field.value ?? ""}
                        labelId="firestore-facility-id-label"
                        label="المنشأة الطبية (Firestore)"
                      >
                        {medicalFacilities.map((facility) => (
                          <MenuItem key={facility.id} value={facility.id}>
                            {facility.name}
                          </MenuItem>
                        ))}
                        {field.value &&
                          !medicalFacilities.some((facility) => facility.id === field.value) && (
                            <MenuItem value={field.value}>{field.value}</MenuItem>
                          )}
                      </Select>
                      <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5 }}>
                        المنشأة المستخدمة لجلب الأطباء والتخصصات والمواعيد من Firestore
                      </Typography>
                    </FormControl>
                  )}
                />

                <Stack spacing={3}>
                  <FormControlLabel
                    control={
                      <Checkbox
                        {...control.register("disable_doctor_service_check")}
                        checked={!!watchedValues.disable_doctor_service_check}
                      />
                    }
                    label={
                      <Box>
                        <Typography variant="body1">
                          تعطيل فحص خدمة الطبيب
                        </Typography>
                        <Typography variant="body2" color="text.secondary">
                          تعطيل التحقق من خدمة الطبيب عند إضافة الخدمات
                        </Typography>
                      </Box>
                    }
                  />
                </Stack>
              </Stack>
            </Paper>
          </Stack>
        )}

        {/* Report Settings Tab */}
        {activeTab === "lab_canceled_report" && (
          <Paper elevation={2} sx={{ p: 3 }}>
            <Typography variant="h6" gutterBottom>
              ملفات تقرير المختبر
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
              رفع صور الترويسة والتذييل وعلامة مائية لاستخدامها في تقارير
              النتائج
            </Typography>

            <Stack spacing={3}>
              {/* Logo Display Controls */}
              <FormControlLabel
                control={
                  <Checkbox
                    {...control.register("show_logo")}
                    checked={!!watchedValues.show_logo}
                  />
                }
                label={
                  <Box>
                    <Typography variant="body1">
                      إظهار الشعار في التقارير
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      تفعيل أو تعطيل إظهار الشعار لجميع التقارير
                    </Typography>
                  </Box>
                }
              />
              <FormControlLabel
                control={
                  <Checkbox
                    {...control.register("show_logo_only_whatsapp")}
                    checked={!!watchedValues.show_logo_only_whatsapp}
                  />
                }
                label={
                  <Box>
                    <Typography variant="body1">
                      إظهار الشعار عند الإرسال عبر واتساب فقط
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      عند التفعيل سيظهر الشعار فقط عند إرسال التقرير على واتساب
                    </Typography>
                  </Box>
                }
              />
              {/* Header Image Upload */}
              <Box>
                <Typography variant="subtitle1" gutterBottom>
                  صورة (Header)
                </Typography>
                <Stack direction="row" spacing={2} alignItems="center">
                  <input
                    type="file"
                    accept="image/*"
                    id="header-upload"
                    style={{ display: "none" }}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) uploadSettingAsset("header_base64", file);
                    }}
                  />
                  <label htmlFor="header-upload">
                    <IconButton
                      color="primary"
                      component="span"
                      sx={{
                        border: "2px dashed",
                        borderColor: "primary.main",
                        borderRadius: 2,
                        p: 2,
                      }}
                    >
                      <CloudUpload sx={{ fontSize: 32 }} />
                    </IconButton>
                  </label>
                  {(headerPreview || watchedValues.header_base64) && (
                    <Stack direction="row" spacing={2} alignItems="center">
                      <Avatar
                        src={
                          headerPreview ||
                          `${webUrl}${watchedValues.header_base64}`
                        }
                        variant="rounded"
                        sx={{ width: 80, height: 60 }}
                      />
                      <Box>
                        <Chip
                          label="تم الرفع"
                          color="success"
                          size="small"
                          sx={{ mb: 1 }}
                        />
                        <Typography
                          variant="caption"
                          display="block"
                          color="text.secondary"
                        >
                          {watchedValues.header_base64}
                        </Typography>
                      </Box>
                    </Stack>
                  )}
                </Stack>
              </Box>

              {/* Footer Image Upload */}
              <Box>
                <Typography variant="subtitle1" gutterBottom>
                  صورة الفوتر (Footer)
                </Typography>
                <Stack direction="row" spacing={2} alignItems="center">
                  <input
                    type="file"
                    accept="image/*"
                    id="footer-upload"
                    style={{ display: "none" }}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) uploadSettingAsset("footer_base64", file);
                    }}
                  />
                  <label htmlFor="footer-upload">
                    <IconButton
                      color="primary"
                      component="span"
                      sx={{
                        border: "2px dashed",
                        borderColor: "primary.main",
                        borderRadius: 2,
                        p: 2,
                      }}
                    >
                      <CloudUpload sx={{ fontSize: 32 }} />
                    </IconButton>
                  </label>
                  {(footerPreview || watchedValues.footer_base64) && (
                    <Stack direction="row" spacing={2} alignItems="center">
                      <Avatar
                        src={
                          footerPreview ||
                          `${webUrl}${watchedValues.footer_base64!}`
                        }
                        variant="rounded"
                        sx={{ width: 80, height: 60 }}
                      />
                      <Box>
                        <Chip
                          label="تم الرفع"
                          color="success"
                          size="small"
                          sx={{ mb: 1 }}
                        />
                        <Typography
                          variant="caption"
                          display="block"
                          color="text.secondary"
                        >
                          {watchedValues.footer_base64}
                        </Typography>
                      </Box>
                    </Stack>
                  )}
                </Stack>
              </Box>

              {/* Watermark Image Upload */}
              <Box>
                <Typography variant="subtitle1" gutterBottom>
                  صورة العلامة المائية (Watermark)
                </Typography>
                <Stack direction="row" spacing={2} alignItems="center">
                  <input
                    type="file"
                    accept="image/*"
                    id="watermark-upload"
                    style={{ display: "none" }}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) uploadSettingAsset("watermark_image", file);
                    }}
                  />
                  <label htmlFor="watermark-upload">
                    <IconButton
                      color="primary"
                      component="span"
                      sx={{
                        border: "2px dashed",
                        borderColor: "primary.main",
                        borderRadius: 2,
                        p: 2,
                      }}
                    >
                      <CloudUpload sx={{ fontSize: 32 }} />
                    </IconButton>
                  </label>
                  {(watermarkPreview || watchedValues.watermark_image) && (
                    <Stack direction="row" spacing={2} alignItems="center">
                      <Avatar
                        src={
                          watermarkPreview ||
                          `${webUrl}${watchedValues.watermark_image}`
                        }
                        variant="rounded"
                        sx={{ width: 80, height: 60 }}
                      />
                      <Box>
                        <Chip
                          label="تم الرفع"
                          color="success"
                          size="small"
                          sx={{ mb: 1 }}
                        />
                        <Typography
                          variant="caption"
                          display="block"
                          color="text.secondary"
                        >
                          {watchedValues.watermark_image}
                        </Typography>
                      </Box>
                    </Stack>
                  )}
                </Stack>
              </Box>

              {/* Toggle: Show Logo in Report */}
              <FormControlLabel
                control={
                  <Checkbox
                    {...control.register("is_logo")}
                    checked={!!watchedValues.is_logo}
                  />
                }
                label={
                  <Box>
                    <Typography variant="body1">إظهار الشعار كلوقو </Typography>
                  </Box>
                }
              />

              {/* Toggle: Show Title in Lab Result */}
              <FormControlLabel
                control={
                  <Checkbox
                    {...control.register("show_title_in_lab_result")}
                    checked={!!watchedValues.show_title_in_lab_result}
                  />
                }
                label={
                  <Box>
                    <Typography variant="body1">
                      إظهار العنوان في نتائج المختبر (قديم)
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      عند التفعيل سيظهر عنوان التقرير في نتائج المختبر (يستخدم
                      lab_name في حال عدم تحديد عنوان مخصص أدناه)
                    </Typography>
                  </Box>
                }
              />

              <Typography variant="h6" sx={{ mt: 4, mb: 2 }}>
                إعدادات متقدمة لترويسة التقرير
              </Typography>

              <Grid container spacing={3}>
                <Grid item xs={12} md={6}>
                  <FormControl fullWidth>
                    <InputLabel id="pdf-header-type-label">
                      نوع الترويسة
                    </InputLabel>
                    <Select
                      labelId="pdf-header-type-label"
                      {...control.register("pdf_header_type")}
                      value={watchedValues.pdf_header_type || "logo"}
                      label="نوع الترويسة"
                      onChange={(e) =>
                        setValue("pdf_header_type", e.target.value as any)
                      }
                    >
                      <MenuItem value="logo">شعار (Logo)</MenuItem>
                      <MenuItem value="full_width">
                        صورة كاملة العرض (Full Width)
                      </MenuItem>
                      <MenuItem value="none">بدون صورة</MenuItem>
                    </Select>
                  </FormControl>
                </Grid>

                {watchedValues.pdf_header_type === "logo" && (
                  <Grid item xs={12} md={6}>
                    <FormControl fullWidth>
                      <InputLabel id="pdf-logo-position-label">
                        موقع الشعار
                      </InputLabel>
                      <Select
                        labelId="pdf-logo-position-label"
                        {...control.register("pdf_header_logo_position")}
                        value={watchedValues.pdf_header_logo_position || "left"}
                        label="موقع الشعار"
                        onChange={(e) =>
                          setValue(
                            "pdf_header_logo_position",
                            e.target.value as any
                          )
                        }
                      >
                        <MenuItem value="left">يسار</MenuItem>
                        <MenuItem value="right">يمين</MenuItem>
                      </Select>
                    </FormControl>
                  </Grid>
                )}
              </Grid>

              {watchedValues.pdf_header_type === "logo" && (
                <Grid container spacing={2} sx={{ mt: 1 }}>
                  <Grid item xs={6} md={3}>
                    <TextField
                      {...control.register("pdf_header_logo_width")}
                      label="عرض الشعار"
                      type="number"
                      fullWidth
                    />
                  </Grid>
                  <Grid item xs={6} md={3}>
                    <TextField
                      {...control.register("pdf_header_logo_height")}
                      label="ارتفاع الشعار"
                      type="number"
                      fullWidth
                    />
                  </Grid>
                  <Grid item xs={6} md={3}>
                    <TextField
                      {...control.register("pdf_header_logo_x_offset")}
                      label="إزاحة X"
                      type="number"
                      fullWidth
                    />
                  </Grid>
                  <Grid item xs={6} md={3}>
                    <TextField
                      {...control.register("pdf_header_logo_y_offset")}
                      label="إزاحة Y"
                      type="number"
                      fullWidth
                    />
                  </Grid>
                </Grid>
              )}

              {watchedValues.pdf_header_type === "full_width" && (
                <Grid container spacing={2} sx={{ mt: 1 }}>
                  <Grid item xs={6} md={3}>
                    <TextField
                      {...control.register("pdf_header_image_width")}
                      label="عرض الصورة"
                      type="number"
                      fullWidth
                    />
                  </Grid>
                  <Grid item xs={6} md={3}>
                    <TextField
                      {...control.register("pdf_header_image_height")}
                      label="ارتفاع الصورة"
                      type="number"
                      fullWidth
                    />
                  </Grid>
                  <Grid item xs={6} md={3}>
                    <TextField
                      {...control.register("pdf_header_image_x_offset")}
                      label="إزاحة X"
                      type="number"
                      fullWidth
                    />
                  </Grid>
                  <Grid item xs={6} md={3}>
                    <TextField
                      {...control.register("pdf_header_image_y_offset")}
                      label="إزاحة Y"
                      type="number"
                      fullWidth
                    />
                  </Grid>
                </Grid>
              )}

              <Box sx={{ mt: 4 }}>
                <Typography variant="subtitle1" gutterBottom>
                  نصوص الترويسة
                </Typography>
                <Grid container spacing={2}>
                  <Grid item xs={12} md={6}>
                    <TextField
                      {...control.register("pdf_header_title")}
                      label="العنوان الرئيسي"
                      fullWidth
                    />
                  </Grid>
                  <Grid item xs={12} md={6}>
                    <TextField
                      {...control.register("pdf_header_subtitle")}
                      label="العنوان الفرعي"
                      fullWidth
                    />
                  </Grid>
                  <Grid item xs={6} md={3}>
                    <TextField
                      {...control.register("pdf_header_title_font_size")}
                      label="حجم خط العنوان"
                      type="number"
                      fullWidth
                    />
                  </Grid>
                  <Grid item xs={6} md={3}>
                    <TextField
                      {...control.register("pdf_header_subtitle_font_size")}
                      label="حجم خط الفرعي"
                      type="number"
                      fullWidth
                    />
                  </Grid>
                  <Grid item xs={6} md={3}>
                    <TextField
                      {...control.register("pdf_header_title_y_offset")}
                      label="إزاحة Y للعنوان"
                      type="number"
                      fullWidth
                    />
                  </Grid>
                  <Grid item xs={6} md={3}>
                    <TextField
                      {...control.register("pdf_header_subtitle_y_offset")}
                      label="إزاحة Y للفرعي"
                      type="number"
                      fullWidth
                    />
                  </Grid>
                </Grid>
              </Box>
            </Stack>
          </Paper>
        )}

        {/* WhatsApp Settings Tab */}
        {activeTab === "whatsapp" && (
          <Paper elevation={2} sx={{ p: 3 }}>
            <Typography variant="h6" gutterBottom>
              إعدادات واتساب
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
              إعدادات خدمة واتساب
            </Typography>

            <Stack spacing={3}>
              <TextField
                {...control.register("whatsapp_number")}
                label="رقم الواتساب للمشاركة"
                placeholder="96878622990"
                fullWidth
                variant="outlined"
                helperText="هذا الرقم سيظهر في رابط الواتساب المرسل للمريض في رسالة SMS"
              />
              <TextField
                {...control.register("payment_cancellation_phone")}
                label="رقم إشعارات إلغاء السداد"
                placeholder="249991234567"
                fullWidth
                variant="outlined"
                helperText="الرقم الذي يتلقى إشعار واتساب عند حذف خدمة مسددة"
              />
              <TextField
                {...control.register("shift_summary_phone")}
                label="رقم إشعارات إغلاق الوردية"
                placeholder="249991234567"
                fullWidth
                variant="outlined"
                helperText="الرقم الذي يتلقى ملخص الوردية عبر واتساب عند الإغلاق أو المزامنة"
              />
              <TextField
                {...control.register("lab_welcome_sms_message")}
                label="رسالة الترحيب SMS عند تسجيل المريض"
                placeholder="مرحباً، تم تسجيلك في عيادتنا بنجاح."
                fullWidth
                variant="outlined"
                multiline
                rows={3}
                helperText="تُرسل تلقائياً عبر SMS عند تسجيل مريض جديد في استقبال المختبر أو العيادة. اتركها فارغة لتعطيل الإرسال."
              />
              <TextField
                {...control.register("discount_request_phone")}
                label="رقم إشعارات طلب الخصم"
                placeholder="249991234567"
                fullWidth
                variant="outlined"
                helperText="الرقم الذي يتلقى إشعار واتساب عند سداد فاتورة تحتوي على خصم في المختبر"
              />
              <Stack direction={{ xs: "column", md: "row" }} spacing={3}>
                <TextField
                  {...control.register("whatsapp_result_template_name")}
                  label="اسم قالب إرسال النتيجة"
                  placeholder="test_notification_"
                  fullWidth
                  variant="outlined"
                  helperText="اسم القالب المستخدم عند إرسال نتيجة التحليل عبر واتساب كلاود"
                />
                <TextField
                  {...control.register("whatsapp_result_language_code")}
                  label="رمز لغة القالب"
                  placeholder="ar"
                  fullWidth
                  variant="outlined"
                  helperText="مثال: ar أو en_US"
                />
              </Stack>
            </Stack>
          </Paper>
        )}

        {/* Workflow Settings Tab */}
        {activeTab === "workflow" && (
          <Paper elevation={2} sx={{ p: 3 }}>
            <Typography variant="h6" gutterBottom>
              إعدادات سير العمل
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
              إعدادات تدفق العمل والرسائل
            </Typography>

            <Stack spacing={3}>
              {/* NEW: Send SMS after auth */}
              <FormControlLabel
                control={
                  <Checkbox
                    {...control.register("send_sms_after_auth")}
                    checked={!!watchedValues.send_sms_after_auth}
                  />
                }
                label={
                  <Box>
                    <Typography variant="body1">
                      إرسال رسالة SMS بعد الإعتماد
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      عند الاعتماد يتم إرسال رسالة نصية تحتوي على إشعار وجزء من
                      التفاصيل
                    </Typography>
                  </Box>
                }
              />

              {/* NEW: Send WhatsApp after auth */}
              <FormControlLabel
                control={
                  <Checkbox
                    {...control.register("send_whatsapp_after_auth")}
                    checked={!!watchedValues.send_whatsapp_after_auth}
                  />
                }
                label={
                  <Box>
                    <Typography variant="body1">
                      إرسال رسالة واتساب بعد الإعتماد
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      سيتم إرسال رسالة واتساب للمريض بعد اعتماد النتائج
                    </Typography>
                  </Box>
                }
              />

              <FormControlLabel
                control={
                  <Checkbox
                    {...control.register("block_auth_on_empty_results")}
                    checked={!!(watchedValues as any).block_auth_on_empty_results}
                  />
                }
                label={
                  <Box>
                    <Typography variant="body1">
                      منع الاعتماد عند وجود حقول فارغة
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      عند التفعيل، لا يمكن اعتماد النتائج إذا كانت هناك حقول نتائج فارغة. عند التعطيل، يُسمح بالاعتماد مع تحذير فقط.
                    </Typography>
                  </Box>
                }
              />

              <FormControlLabel
                control={
                  <Checkbox
                    {...control.register("prevent_backdated_entry")}
                    checked={!!watchedValues.prevent_backdated_entry}
                  />
                }
                label={
                  <Box>
                    <Typography variant="body1">
                      منع تسجيل مريض لوردية سابقة
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      عند التفعيل، يمنع النظام تسجيل مرضى جدد إذا لم تكن الوردية
                      بتاريخ اليوم
                    </Typography>
                  </Box>
                }
              />

              <FormControlLabel
                control={
                  <Checkbox
                    {...control.register("require_patient_phone")}
                    checked={!!watchedValues.require_patient_phone}
                  />
                }
                label={
                  <Box>
                    <Typography variant="body1">
                      رقم الهاتف مطلوب عند تسجيل مريض جديد
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      عند التعطيل، يمكن تسجيل مريض جديد بدون إدخال رقم هاتف
                    </Typography>
                  </Box>
                }
              />

              <FormControlLabel
                control={
                  <Checkbox
                    {...control.register("show_patient_address_field")}
                    checked={!!watchedValues.show_patient_address_field}
                  />
                }
                label={
                  <Box>
                    <Typography variant="body1">
                      إظهار حقل العنوان عند تسجيل مريض جديد
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      عند التعطيل، يتم إخفاء حقل عنوان المريض من نموذج التسجيل
                    </Typography>
                  </Box>
                }
              />

              <FormControlLabel
                control={
                  <Checkbox
                    {...control.register("enforce_shift_hours")}
                    checked={!!watchedValues.enforce_shift_hours}
                  />
                }
                label={
                  <Box>
                    <Typography variant="body1">
                      تطبيق الحد الأدنى لساعات الوردية (6 ساعات)
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      عند التفعيل، لا يمكن فتح وردية جديدة إلا بعد مرور 6 ساعات
                      على إغلاق الوردية السابقة، ولا يمكن إغلاق الوردية إلا بعد
                      مرور 6 ساعات من فتحها. المسؤول (admin) مستثنى دائماً.
                    </Typography>
                  </Box>
                }
              />

              <FormControlLabel
                control={
                  <Checkbox
                    {...control.register("enforce_unpaid_services_guard")}
                    checked={!!watchedValues.enforce_unpaid_services_guard}
                  />
                }
                label={
                  <Box>
                    <Typography variant="body1">
                      منع اثبات استحقاق الطبيب عند وجود خدمات غير مسددة
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      عند التفعيل، لا يمكن اثبات الاستحقاق النقدي للطبيب طالما
                      توجد خدمة مطلوبة واحدة على الأقل غير مسددة بالكامل ضمن
                      مناوبته.
                    </Typography>
                  </Box>
                }
              />

              <FormControlLabel
                control={
                  <Checkbox
                    {...control.register("enable_doctor_visit_delete")}
                    checked={!!watchedValues.enable_doctor_visit_delete}
                  />
                }
                label={
                  <Box>
                    <Typography variant="body1">
                      السماح بحذف الزيارات
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      عند التفعيل، يمكن حذف زيارة المريض (حذف مؤقت قابل
                      للاستعادة). عند التعطيل، لا يمكن حذف أي زيارة من النظام.
                    </Typography>
                  </Box>
                }
              />

              <FormControlLabel
                control={
                  <Checkbox
                    {...control.register("enable_refund_feature")}
                    checked={!!watchedValues.enable_refund_feature}
                  />
                }
                label={
                  <Box>
                    <Typography variant="body1">
                      تفعيل خاصية الاسترداد في المختبر والعيادات
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      عند التفعيل، يتم استرداد الخدمات/الفحوصات المدفوعة عبر
                      طلب استرجاع يحتاج اعتماداً لاحقاً. عند التعطيل، يظهر بدلاً
                      من ذلك زر حذف/إلغاء سداد عادي يلغي الدفع مباشرة دون طلب
                      اعتماد.
                    </Typography>
                  </Box>
                }
              />

              <Box>
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<RestoreFromTrash fontSize="small" />}
                  onClick={() => setTrashedVisitsDialogOpen(true)}
                >
                  الزيارات المحذوفة
                </Button>
              </Box>
            </Stack>
          </Paper>
        )}

        {/* Firebase Settings Tab */}
        {activeTab === "firebase" && (
          <Paper elevation={2} sx={{ p: 3 }}>
            <Typography variant="h6" gutterBottom>
              إعدادات Firebase
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
              تفعيل أو تعطيل خدمات Firebase (التخزين، قاعدة البيانات، والمصادقة)
            </Typography>

            <Stack spacing={3}>
              <FormControlLabel
                control={
                  <Checkbox
                    checked={firebaseEnabled}
                    onChange={(e) => handleFirebaseToggle(e.target.checked)}
                  />
                }
                label={
                  <Box>
                    <Typography variant="body1">تفعيل Firebase</Typography>
                    <Typography variant="body2" color="text.secondary">
                      {firebaseEnabled
                        ? "Firebase مفعل حالياً. سيتم تعطيل جميع خدمات Firebase عند إلغاء التفعيل."
                        : "Firebase معطل حالياً. سيتم تفعيل جميع خدمات Firebase عند التفعيل."}
                    </Typography>
                    <Typography
                      variant="caption"
                      color="warning.main"
                      sx={{ mt: 1, display: "block" }}
                    >
                      ملاحظة: يرجى إعادة تحميل الصفحة بعد تغيير هذا الإعداد
                      لتطبيق التغييرات.
                    </Typography>
                  </Box>
                }
              />

              <TextField
                {...control.register("firestore_result_collection")}
                label="اسم مجموعة نتائج Firestore (Firestore Result Collection)"
                placeholder="lab_results"
                fullWidth
                variant="outlined"
                helperText="اسم المجموعة في Firestore التي سيتم حفظ نتائج المختبر فيها"
              />

              <Controller
                name="firebase_upload_target"
                control={control}
                render={({ field }) => (
                  <FormControl fullWidth variant="outlined">
                    <InputLabel id="firebase-upload-target-label">
                      وجهة رفع نتائج المختبر (Firebase)
                    </InputLabel>
                    <Select
                      {...field}
                      labelId="firebase-upload-target-label"
                      label="وجهة رفع نتائج المختبر (Firebase)"
                    >
                      <MenuItem value="sales">Sales Project (sales-9e9b8)</MenuItem>
                      <MenuItem value="hospital">Hospital Project (hospitalapp-681f1)</MenuItem>
                      <MenuItem value="both">كلا المشروعين (Both)</MenuItem>
                    </Select>
                    <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5 }}>
                      اختر مشروع Firebase الذي سيتم رفع ملفات PDF لنتائج المختبر إليه
                    </Typography>
                  </FormControl>
                )}
              />

              <Controller
                name="lab_to_lab_firebase_source"
                control={control}
                render={({ field }) => (
                  <FormControl fullWidth variant="outlined">
                    <InputLabel id="lab-to-lab-firebase-source-label">
                      مصدر بيانات المعامل المتعاقدة (Lab-to-Lab)
                    </InputLabel>
                    <Select
                      {...field}
                      labelId="lab-to-lab-firebase-source-label"
                      label="مصدر بيانات المعامل المتعاقدة (Lab-to-Lab)"
                    >
                      <MenuItem value="sales">Sales Project (sales-9e9b8)</MenuItem>
                      <MenuItem value="hospital">Hospital Project (hospitalapp-681f1)</MenuItem>
                    </Select>
                    <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5 }}>
                      اختر مشروع Firebase الذي يتم جلب وإدارة بيانات المختبرات المتعاقدة (Lab-to-Lab) منه
                    </Typography>
                  </FormControl>
                )}
              />
            </Stack>
          </Paper>
        )}

        {/* Finance Settings Tab — outside the Jawda form, self-contained */}
        {activeTab === "finance" && <FinanceSettingsTab />}

        {/* Payment Methods Settings Tab — outside the Jawda form, self-contained */}
        {activeTab === "payment_methods" && <PaymentMethodsSettingsTab />}

        <Box display="flex" justifyContent="flex-end" pt={3}>
          <Button
            type="submit"
            variant="contained"
            size="large"
            disabled={mutation.isPending}
            startIcon={
              mutation.isPending ? <CircularProgress size={20} /> : null
            }
          >
            حفظ الإعدادات
          </Button>
        </Box>
      </Box>

      <Dialog
        open={trashedVisitsDialogOpen}
        onClose={() => setTrashedVisitsDialogOpen(false)}
        fullWidth
        maxWidth="sm"
        dir="rtl"
      >
        <DialogTitle>الزيارات المحذوفة</DialogTitle>
        <DialogContent dividers>
          {isLoadingTrashedVisits ? (
            <Box display="flex" justifyContent="center" p={3}>
              <CircularProgress size={28} />
            </Box>
          ) : trashedVisits.length === 0 ? (
            <Typography variant="body2" color="text.secondary" sx={{ p: 2 }}>
              لا توجد زيارات محذوفة
            </Typography>
          ) : (
            <List>
              {trashedVisits.map((visit) => (
                <ListItem
                  key={visit.id}
                  secondaryAction={
                    <IconButton
                      edge="end"
                      color="primary"
                      title="استعادة"
                      onClick={() => restoreVisitMutation.mutate(visit.id)}
                      disabled={restoreVisitMutation.isPending}
                    >
                      <RestoreFromTrash fontSize="small" />
                    </IconButton>
                  }
                >
                  <ListItemText
                    primary={`زيارة رقم ${visit.id} - ${visit.patient?.name ?? ""}`}
                    secondary={visit.doctor?.name}
                  />
                </ListItem>
              ))}
            </List>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setTrashedVisitsDialogOpen(false)}>إغلاق</Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default SettingsPage;
