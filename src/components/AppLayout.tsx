import React, { useMemo, useState, useEffect, useRef } from "react";
import {
  Outlet,
  Link,
  NavLink,
  useNavigate,
  useLocation,
} from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useThemeMode } from "../contexts/ThemeModeContext";
import { Button } from "@/components/ui/button";
import { Sheet, SheetTrigger } from "@/components/ui/sheet";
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
} from "@/components/ui/dropdown-menu";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Menu,
  Home,
  Users,
  Settings,
  LogOut,
  Sun,
  Moon,
  FileBarChart2,
  ChevronsLeft,
  ChevronsRight,
  FlaskConical,
  Syringe,
  Microscope,
  Wifi,
  WifiOff,
  Pencil,
  Building,
  Handshake,
  ListOrdered,
  CreditCard,
  Layers,
  Link2,
  Stethoscope,
  User,
  ShieldCheck,
  Tag,
  BarChartBig,
  FileSpreadsheet,
  HandCoins,
  Coins,
  LineChart,
  UsersRound,
  Eye,
  EyeOff,
  RefreshCw,
  Star,
  MessageSquare,
  Percent,
  Phone,
  ShieldAlert,
  Power,
  Loader2,
  Undo2,
} from "lucide-react";
import { Toaster } from "sonner";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import {
  getSidebarCollapsedState,
  setSidebarCollapsedState,
} from "../lib/sidebar-store";
import { getWhatsAppCloudPhoneNumbers } from "@/services/whatsappCloudApiService";
import { getSettings } from "@/services/settingService";
import {
  PdfPreviewVisibilityProvider,
  usePdfPreviewVisibility,
} from "../contexts/PdfPreviewVisibilityContext";
import { getShiftsList } from "@/services/shiftService";
import { useShiftManagement } from "@/hooks/useShiftManagement";
import dayjs from "dayjs";
import {
  ShiftSelectionProvider,
  useShiftSelection,
} from "@/contexts/ShiftSelectionContext";
import realtimeService from "@/services/realtimeService";
import {
  ClinicSelectionProvider,
  useClinicSelection,
} from "@/contexts/ClinicSelectionContext";
import Autocomplete from "@mui/material/Autocomplete";
import TextField from "@mui/material/TextField";
import CircularProgress from "@mui/material/CircularProgress";
import {
  searchRecentDoctorVisits,
  getPatientById,
} from "@/services/patientService";
import { getActiveDoctorShifts } from "@/services/clinicService";
import type { DoctorShift } from "@/types/doctors";
import { toast } from "sonner";
import { useAuthorization } from "@/hooks/useAuthorization";
import type { PermissionName } from "@/hooks/useAuthorization";
import { clearAllCaches } from "@/hooks/useCachedData";
import { firebaseProjectId, getLabToLabFirebaseSource } from "@/lib/firebase";
import FavoriteServiceGroupsDialog from "@/components/clinic/FavoriteServiceGroupsDialog";

// Define navigation items structure
export interface NavItem {
  to: string;
  label: string; // Direct Arabic text
  icon: React.ElementType;
  children?: NavItem[];
}

// Reusable report dropdown item. Hidden unless the user holds `permission`.
const ReportMenuItem: React.FC<{
  to: string;
  icon: React.ElementType;
  label: string;
  permission: PermissionName;
}> = ({ to, icon: Icon, label, permission }) => {
  const { can } = useAuthorization();
  if (!can(permission)) {
    return null;
  }
  return (
    <DropdownMenuItem asChild>
      <Link to={to} className="w-full flex items-center">
        <Icon className="mr-2 h-4 w-4" />
        {label}
      </Link>
    </DropdownMenuItem>
  );
};

interface ReportDef {
  to: string;
  icon: React.ElementType;
  label: string;
  permission: PermissionName;
}

// Grouped reports submenu. Hidden unless at least one of its items is permitted.
const ReportCategory: React.FC<{
  label: string;
  icon: React.ElementType;
  items: ReportDef[];
}> = ({ label, icon: Icon, items }) => {
  const { can } = useAuthorization();
  const visibleItems = items.filter((item) => can(item.permission));
  if (visibleItems.length === 0) {
    return null;
  }
  return (
    <DropdownMenuSub>
      <DropdownMenuSubTrigger className="flex items-center">
        <Icon className="mr-2 h-4 w-4" />
        {label}
      </DropdownMenuSubTrigger>
      <DropdownMenuSubContent>
        {visibleItems.map((item) => (
          <ReportMenuItem key={item.to} {...item} />
        ))}
      </DropdownMenuSubContent>
    </DropdownMenuSub>
  );
};

// Reusable settings dropdown item. Hidden unless the user holds `permission`.
const SettingsMenuItem: React.FC<{
  to: string;
  icon: React.ElementType;
  label: string;
  permission: PermissionName;
}> = ({ to, icon: Icon, label, permission }) => {
  const { can } = useAuthorization();
  if (!can(permission)) {
    return null;
  }
  return (
    <DropdownMenuItem asChild>
      <Link to={to} className="w-full flex items-center">
        <Icon className="mr-2 h-4 w-4" />
        {label}
      </Link>
    </DropdownMenuItem>
  );
};

// Main Navigation Items - All available items
export const allMainNavItems: NavItem[] = [
  { to: "/dashboard", label: "لوحة التحكم", icon: Home },
  { to: "/clinic", label: "العيادة", icon: Pencil },
  { to: "/doctor-portal", label: "بوابة الطبيب", icon: Stethoscope },
  { to: "/lab-reception", label: "استقبال المختبر", icon: Microscope },
  { to: "/lab-sample-collection", label: "جمع العينات", icon: Syringe },
  { to: "/lab-workstation", label: "نتائج المختبر", icon: FlaskConical },
  { to: "/lab-refund-requests", label: "طلبات استرجاع المختبر", icon: Undo2 },
  { to: "/service-refund-requests", label: "طلبات استرجاع الخدمات", icon: Undo2 },
  // { to: '/laboratory/offers', label: 'عروض التحاليل', icon: Package },
  { to: "/patients", label: "المرضى", icon: Users },
  { to: "/cash-reconciliation", label: "الفئات الماليه", icon: CreditCard },
 
];

// Default nav items per user_type (for fallback when nav_items is null)
export const DEFAULT_NAV_ITEMS_BY_TYPE: Record<string, string[]> = {
  "استقبال معمل": [
    "/dashboard",
    "/lab-reception",
    "/lab-sample-collection",
    "/cash-reconciliation",
    "/patients",
  ],
  "ادخال نتائج": [
    "/dashboard",
    "/lab-workstation",
    "/lab-sample-collection",
    "/patients",
  ],
  "استقبال عياده": [
    "/dashboard",
    "/clinic",
    "/cash-reconciliation",
    "/patients",
  ],
  "خزنه موحده": ["/dashboard", "/clinic", "/cash-reconciliation", "/patients"],
  تامين: [
    "/dashboard",
    "/clinic",
    "/cash-reconciliation",
    "/lab-reception",
    "/lab-sample-collection",
    "/patients",
  ],
};

// 'استقبال معمل','ادخال نتائج','استقبال عياده','خزنه موحده','تامين'
const UserType = {
  lab_reception: "استقبال معمل",
  lab_results: "ادخال نتائج",
  clinic_reception: "استقبال عياده",
  cash_reconciliation: "خزنه موحده",
  insurance: "تامين",
} as const;

type UserType = (typeof UserType)[keyof typeof UserType];
// Visual style mapping for each user type (border/text/background colors)
const userTypeStyles: Record<
  UserType,
  { border: string; text: string; bg: string }
> = {
  [UserType.lab_reception]: {
    border: "border-blue-500",
    text: "text-blue-700",
    bg: "bg-blue-50",
  },
  [UserType.lab_results]: {
    border: "border-emerald-500",
    text: "text-emerald-700",
    bg: "bg-emerald-50",
  },
  [UserType.clinic_reception]: {
    border: "border-amber-500",
    text: "text-amber-800",
    bg: "bg-amber-50",
  },
  [UserType.cash_reconciliation]: {
    border: "border-purple-500",
    text: "text-purple-700",
    bg: "bg-purple-50",
  },
  [UserType.insurance]: {
    border: "border-rose-500",
    text: "text-rose-700",
    bg: "bg-rose-50",
  },
};
// Function to get navigation items based on user's nav_items or user_type defaults
const getMainNavItems = (
  user?:
    | { nav_items?: string[] | string | null; user_type?: string | null }
    | null,
): NavItem[] => {
  if (!user) {
    return [];
  }

  // Normalize nav_items which may come from backend as JSON string or string[]
  const normalizeNavItems = (
    raw: string[] | string | null | undefined,
  ): string[] => {
    if (Array.isArray(raw)) {
      return raw;
    }
    if (typeof raw === "string") {
      try {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return [];
      }
    }
    return [];
  };

  const navItems = normalizeNavItems(user.nav_items ?? null);

  // If user has custom nav_items, use those
  if (navItems.length > 0) {
    return allMainNavItems.filter((item) => navItems.includes(item.to));
  }

  // If no custom nav_items but user has a user_type, use defaults for that type
  if (user?.user_type && DEFAULT_NAV_ITEMS_BY_TYPE[user.user_type]) {
    const defaultRoutes = DEFAULT_NAV_ITEMS_BY_TYPE[user.user_type];
    return allMainNavItems.filter((item) => defaultRoutes.includes(item.to));
  }

  // Admin users (no user_type and no nav_items) - return empty array (must configure manually)
  return [];
};

// Function to get utility navigation items based on user type
const getUtilityNavItems = (userType?: UserType): NavItem[] => {
  // If user has a specific type (not admin), hide all utility items
  if (userType && Object.values(UserType).includes(userType)) {
    return [];
  }

  // For admin users (no specific type or other types), show all utility items
  return utilityNavItems;
};

// Utility/Admin Navigation Items (typically at the bottom or in a separate group)
const utilityNavItems: NavItem[] = [
  // Moved to dropdown menu in app bar
];

const AppHeaderSearch: React.FC = () => {
  const location = useLocation();
  const isClinicRoute = useMemo(
    () => location.pathname.startsWith("/clinic"),
    [location.pathname],
  );
  const { currentRequest } = useClinicSelection();
  const inputRef = useRef<HTMLInputElement>(null);

  const [inputValue, setInputValue] = useState("");
  const [options, setOptions] = useState<
    Array<{
      label: string;
      visit_id: number;
      patient_id: number;
      doctor_shift_id?: number | null;
    }>
  >([]);
  const [open, setOpen] = useState(false);
  const [activeDoctorShifts, setActiveDoctorShifts] = useState<DoctorShift[]>(
    [],
  );
  const loading = open && inputValue.trim().length >= 2 && options.length === 0;

  // Fetch active doctor shifts when component mounts
  useEffect(() => {
    if (!isClinicRoute) return;

    const fetchActiveDoctorShifts = async () => {
      try {
        const shifts = await getActiveDoctorShifts();
        setActiveDoctorShifts(shifts);
      } catch (error) {
        console.error("Failed to fetch active doctor shifts:", error);
      }
    };

    fetchActiveDoctorShifts();
  }, [isClinicRoute]);

  // Auto-focus the input when component mounts or route changes to clinic
  useEffect(() => {
    if (isClinicRoute && inputRef.current) {
      // Small delay to ensure the component is fully rendered
      const timer = setTimeout(() => {
        inputRef.current?.focus();
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [isClinicRoute]);

  useEffect(() => {
    let active = true;
    const term = inputValue.trim();

    // For numeric input (visit ID), search immediately
    // For text input, require minimum 2 characters
    const isNumeric = /^\d+$/.test(term);
    const shouldSearch = isNumeric ? term.length >= 1 : term.length >= 2;

    if (!open || !shouldSearch) {
      setOptions([]);
      return;
    }

    const timer = setTimeout(
      async () => {
        try {
          const results = await searchRecentDoctorVisits(term, 15);
          if (!active) return;
          setOptions(
            results.map((r) => ({
              label: r.autocomplete_label || r.patient_name,
              visit_id: r.visit_id,
              patient_id: r.patient_id,
              doctor_shift_id: r.doctor_shift_id,
            })),
          );
        } catch {
          if (!active) return;
          setOptions([]);
        }
      },
      isNumeric ? 100 : 250,
    ); // Faster response for numeric search
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [inputValue, open]);

  const handleSelect = async (
    _: unknown,
    value: {
      label: string;
      visit_id: number;
      patient_id: number;
      doctor_shift_id?: number | null;
    } | null,
  ) => {
    if (!value || !currentRequest) return;
    const patient = await getPatientById(value.patient_id);

    // Check if the patient's doctor shift is currently active
    const matchingDoctorShift = value.doctor_shift_id
      ? activeDoctorShifts.find((shift) => shift.id === value.doctor_shift_id)
      : null;

    // Pass the doctor shift information along with the patient selection
    currentRequest.onSelect(
      patient,
      value.visit_id,
      matchingDoctorShift || undefined,
    );
    setInputValue("");
    setOptions([]);
    // Blur the input field
    inputRef.current?.blur();
  };

  const handleKeyDown = async (event: React.KeyboardEvent) => {
    if (event.key === "Enter" && inputValue.trim()) {
      event.preventDefault();

      // If there are options available, select the first one
      if (options.length > 0) {
        await handleSelect(null, options[0]);
        // handleSelect already clears the input, but we ensure it's cleared here too
        setInputValue("");
        setOptions([]);
        // Blur the input field
        inputRef.current?.blur();
        return;
      }

      // If no options but input is numeric (visit ID), try to search directly
      const term = inputValue.trim();
      const isNumeric = /^\d+$/.test(term);

      if (isNumeric && currentRequest) {
        try {
          const results = await searchRecentDoctorVisits(term, 1);
          if (results.length > 0) {
            const result = results[0];
            const patient = await getPatientById(result.patient_id);

            // Check if the patient's doctor shift is currently active
            const matchingDoctorShift = result.doctor_shift_id
              ? activeDoctorShifts.find(
                  (shift) => shift.id === result.doctor_shift_id,
                )
              : null;

            currentRequest.onSelect(
              patient,
              result.visit_id,
              matchingDoctorShift || undefined,
            );
          }
        } catch (error) {
          console.error("Error searching by ID:", error);
        }
      }

      // Always clear the input after pressing Enter
      setInputValue("");
      setOptions([]);
      // Blur the input field
      inputRef.current?.blur();
    }
  };

  if (!isClinicRoute) return null;
  return (
    <div className="hidden md:flex items-center w-[360px] max-w-[45vw]">
      <Autocomplete
        open={open}
        onOpen={() => setOpen(true)}
        onClose={() => setOpen(false)}
        options={options}
        loading={loading}
        value={null}
        inputValue={inputValue}
        onInputChange={(_, newInputValue) => setInputValue(newInputValue)}
        onChange={handleSelect}
        autoFocus={true}
        filterOptions={(x) => x}
        getOptionLabel={(o) => o.label}
        noOptionsText="لا توجد نتائج"
        renderInput={(params) => (
          <TextField
            {...params}
            inputRef={inputRef}
            placeholder="بحث عن مريض بالاسم أو الكود "
            size="small"
            onKeyDown={handleKeyDown}
            InputProps={{
              ...params.InputProps,
              endAdornment: (
                <>
                  {loading ? (
                    <CircularProgress color="inherit" size={16} />
                  ) : null}
                  {params.InputProps.endAdornment}
                </>
              ),
            }}
          />
        )}
        sx={{ width: "100%" }}
      />
    </div>
  );
};

const AppLayout: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { theme, toggleTheme } = useThemeMode();

  const [isDesktopSidebarCollapsed, setIsDesktopSidebarCollapsed] =
    useState<boolean>(getSidebarCollapsedState());
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [isRealtimeConnected, setIsRealtimeConnected] = useState(false);
  const [isRealtimeEnabled, setIsRealtimeEnabled] = useState(
    realtimeService.isEnabled(),
  );
  // Monitor realtime connection status
  useEffect(() => {
    const checkConnection = () => {
      setIsRealtimeConnected(realtimeService.getConnectionStatus());
    };

    // Check initial status
    checkConnection();

    // Check periodically
    const interval = setInterval(checkConnection, 2000);

    return () => clearInterval(interval);
  }, []);

  const toggleRealtime = () => {
    const next = !realtimeService.isEnabled();
    realtimeService.setEnabled(next);
    setIsRealtimeEnabled(next);
    setIsRealtimeConnected(realtimeService.getConnectionStatus());
  };

  const toggleDesktopSidebar = () => {
    setIsDesktopSidebarCollapsed((prev: boolean) => {
      const newState = !prev;
      setSidebarCollapsedState(newState);
      return newState;
    });
  };

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  interface NavLinkItemProps {
    item: NavItem;
    isCollapsed: boolean;
    onClick?: () => void;
  }

  const NavLinkItem: React.FC<NavLinkItemProps> = ({
    item,
    isCollapsed,
    onClick,
  }) => {
    const renderLinkContent = (isActive: boolean) => (
      <>
        <item.icon
          className={cn(
            "h-[18px] w-[18px] flex-shrink-0",
            !isCollapsed && "ml-3",
            isActive
              ? "text-blue-600 dark:text-blue-400"
              : "text-slate-400 dark:text-slate-500",
          )}
        />
        {!isCollapsed && (
          <span className={cn("truncate", isActive ? "font-semibold" : "font-medium")}>
            {item.label}
          </span>
        )}
      </>
    );

    return (
      <NavLink
        to={item.to}
        onClick={onClick}
        className={({ isActive }) =>
          cn(
            "group flex h-10 items-center rounded-lg text-sm transition-colors duration-150",
            isCollapsed ? "justify-center px-2" : "px-3",
            isActive
              ? "bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-400"
              : "text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-slate-100",
          )
        }
        end={item.to === "/"} // `end` prop for exact match, esp. for home '/'
      >
        {({ isActive }) =>
          isCollapsed ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <div className="flex items-center justify-center w-full h-full">
                  {renderLinkContent(isActive)}
                </div>
              </TooltipTrigger>
              <TooltipContent side="left" sideOffset={5}>
                <p>{item.label}</p>
              </TooltipContent>
            </Tooltip>
          ) : (
            renderLinkContent(isActive)
          )
        }
      </NavLink>
    );
  };

  const SidebarContent: React.FC<{ isMobile?: boolean }> = ({
    isMobile = false,
  }) => {
    // Get filtered navigation items based on user's nav_items or user_type defaults
    const filteredMainNavItems = getMainNavItems(user);
    return (
      <div className="flex flex-col h-full">
        <ScrollArea className="flex-1 min-h-0">
          {" "}
          {/* Changed from flex-grow to flex-1 min-h-0 for proper flex behavior */}
          <nav style={{ direction: "rtl" }} className="space-y-0.5 px-2.5 py-3">
            {filteredMainNavItems.map((item) => (
              <NavLinkItem
                key={item.to}
                item={item}
                isCollapsed={!isMobile && isDesktopSidebarCollapsed}
                onClick={() => isMobile && setMobileNavOpen(false)}
              />
            ))}
          </nav>
        </ScrollArea>
      </div>
    );
  };

  const CollapseIcon = ChevronsRight;
  const ExpandIcon = ChevronsLeft;
  const { can } = useAuthorization();

  // Inner component that uses the PDF preview visibility hook
  const AppLayoutContent: React.FC = () => {
    const {
      isVisible: isPdfPreviewVisible,
      toggle: togglePdfPreviewVisibility,
    } = usePdfPreviewVisibility();
    const queryClient = useQueryClient();
    const [
      isFavoriteServiceGroupsDialogOpen,
      setIsFavoriteServiceGroupsDialogOpen,
    ] = useState(false);

    // Power button: open/close the general shift — same action as the
    // dashboard's shift card (see useShiftManagement for the shared logic).
    const {
      currentOpenShift,
      openShiftMutation,
      closeShiftMutation,
    } = useShiftManagement();
    const [isCloseShiftConfirmOpen, setIsCloseShiftConfirmOpen] = useState(false);
    const isShiftOpen = currentOpenShift?.is_closed === false;
    const handlePowerButtonClick = () => {
      if (isShiftOpen) {
        setIsCloseShiftConfirmOpen(true);
      } else {
        openShiftMutation.mutate();
      }
    };
    const handleConfirmCloseShift = () => {
      if (currentOpenShift) {
        closeShiftMutation.mutate(currentOpenShift.id);
      }
      setIsCloseShiftConfirmOpen(false);
    };

    // Header shift picker — lets the lab reception queue show a shift other
    // than the currently open one (see ShiftSelectionContext).
    const { selectedShift, setSelectedShift } = useShiftSelection();
    const { data: recentShifts } = useQuery({
      queryKey: ["recentShiftsForHeaderSelect"],
      queryFn: () =>
        getShiftsList({
          per_page: 0,
          date_from: dayjs().subtract(30, "day").format("YYYY-MM-DD"),
        }),
      staleTime: 5 * 60 * 1000,
    });
    const handleHeaderShiftChange = (value: string) => {
      const shift = (recentShifts || []).find((s) => String(s.id) === value) ?? null;
      setSelectedShift(shift);
    };

    const { data: waPhoneData } = useQuery({
      queryKey: ["whatsappCloudPhoneNumbers"],
      queryFn: () => getWhatsAppCloudPhoneNumbers(undefined, true).catch(() => null),
      staleTime: 30 * 60 * 1000,
      retry: false,
      throwOnError: false,
    });
    const waPhoneNumber = waPhoneData?.data?.data?.[0]?.display_phone_number;

    const { data: appSettings } = useQuery({
      queryKey: ["appSettings"],
      queryFn: getSettings,
      staleTime: 10 * 60 * 1000,
      retry: false,
    });
    const isSmsWelcomeEnabled = !!((appSettings as any)?.lab_welcome_sms_message);

    // Clear all caches handler
    const handleClearAllCaches = () => {
      clearAllCaches();
      // Invalidate all cached queries to force refetch
      queryClient.invalidateQueries({ queryKey: ["cachedDoctorsList"] });
      queryClient.invalidateQueries({ queryKey: ["cachedCompaniesList"] });
      queryClient.invalidateQueries({
        queryKey: ["cachedCompanyRelationsList"],
      });
      queryClient.invalidateQueries({ queryKey: ["cachedMainTestsList"] });
      toast.success("تم مسح جميع البيانات المخزنة مؤقتاً بنجاح");
    };

     const lab2labsource = getLabToLabFirebaseSource()
    return (
      <TooltipProvider delayDuration={100}>
        <div
          style={{ direction: "rtl" }}
          className="flex h-screen overflow-hidden bg-muted/30 dark:bg-background text-foreground"
        >
          {/* Desktop Sidebar */}
          <aside
            style={{ direction: "rtl" }}
            className={cn(
              "hidden md:flex flex-col flex-shrink-0 border-l border-border bg-card transition-all duration-300 ease-in-out overflow-y-auto",
              isDesktopSidebarCollapsed ? "w-16" : "w-[220px]",
            )}
          >
            <div
              className={cn(
                "flex h-14 flex-shrink-0 items-center border-b border-border",
                isDesktopSidebarCollapsed ? "justify-center px-0" : "gap-2.5 px-4",
              )}
            >
              <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg  overflow-hidden">
                <img src="/logo.png" alt="جودة الطبي" className="h-full w-full object-cover" />
              </div>
              {!isDesktopSidebarCollapsed && (
                <span className="truncate text-[15px] font-bold text-foreground">
                  نظام جودة الطبي
                </span>
              )}
            </div>
            <SidebarContent />
            <div className="p-2 border-t border-border mt-auto">
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={toggleDesktopSidebar}
                    className="w-full h-10"
                  >
                    {isDesktopSidebarCollapsed ? (
                      <ExpandIcon className="h-5 w-5" />
                    ) : (
                      <CollapseIcon className="h-5 w-5" />
                    )}
                    <span className="sr-only">
                      {isDesktopSidebarCollapsed
                        ? "توسيع الشريط الجانبي"
                        : "طي الشريط الجانبي"}
                    </span>
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="left" sideOffset={5}>
                  <p>
                    {isDesktopSidebarCollapsed
                      ? "توسيع الشريط الجانبي"
                      : "طي الشريط الجانبي"}
                  </p>
                </TooltipContent>
              </Tooltip>
            </div>
          </aside>

  
          {/* Main Content Area */}
          <div className="flex flex-col flex-1 min-w-0 overflow-hidden transition-all duration-300 ease-in-out">
            {/* Header */}
            <header
              className={cn(
                "sticky top-0 z-30 flex h-11 flex-shrink-0 items-center justify-between border-b border-border bg-card",
                "px-1 sm:px-6 lg:px-2",
              )}
            >
              <div className="flex items-center">
                <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
                  <SheetTrigger asChild className="md:hidden ml-2">
                    <Button variant="ghost" size="icon">
                      <Menu className="h-6 w-6" />
                    </Button>
                  </SheetTrigger>
                </Sheet>
                <div className="flex-1 text-lg font-semibold hidden md:block truncate px-4" />
                {/* Desktop sidebar toggle button in navbar */}
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={toggleDesktopSidebar}
                      className="hidden md:inline-flex mr-2"
                      aria-label={
                        isDesktopSidebarCollapsed
                          ? "توسيع الشريط الجانبي"
                          : "طي الشريط الجانبي"
                      }
                    >
                      {isDesktopSidebarCollapsed ? (
                        <ExpandIcon className="h-5 w-5" />
                      ) : (
                        <CollapseIcon className="h-5 w-5" />
                      )}
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom" sideOffset={6}>
                    <p>
                      {isDesktopSidebarCollapsed
                        ? "توسيع الشريط الجانبي"
                        : "طي الشريط الجانبي"}
                    </p>
                  </TooltipContent>
                </Tooltip>
                <AppHeaderSearch />
              </div>

              <div className="flex items-center gap-2 sm:gap-3">
                {/* Shift Power Button — opens/closes the general shift, same
                    action as the dashboard's shift card. Green when a shift
                    is open, red when closed. */}
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={handlePowerButtonClick}
                      disabled={openShiftMutation.isPending || closeShiftMutation.isPending}
                      className={cn(
                        "h-8 w-8 rounded-full",
                        isShiftOpen
                          ? "text-green-600 hover:bg-green-100 hover:text-green-700 dark:text-green-400 dark:hover:bg-green-900/30"
                          : "text-red-600 hover:bg-red-100 hover:text-red-700 dark:text-red-400 dark:hover:bg-red-900/30",
                      )}
                      aria-label="shift-power-toggle"
                    >
                      {openShiftMutation.isPending || closeShiftMutation.isPending ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Power className="h-4 w-4" />
                      )}
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>
                    <p>
                      {isShiftOpen
                        ? "الوردية مفتوحة — اضغط للإغلاق"
                        : "لا توجد وردية مفتوحة — اضغط للفتح"}
                    </p>
                  </TooltipContent>
                </Tooltip>
                <AlertDialog
                  open={isCloseShiftConfirmOpen}
                  onOpenChange={setIsCloseShiftConfirmOpen}
                >
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>تأكيد إغلاق الوردية</AlertDialogTitle>
                      <AlertDialogDescription>
                        هل أنت متأكد من إغلاق الوردية الحالية؟
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>إلغاء</AlertDialogCancel>
                      <AlertDialogAction
                        onClick={handleConfirmCloseShift}
                        className="bg-destructive hover:bg-destructive/90"
                      >
                        تأكيد وإغلاق
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>

                {/* Recent Shifts Picker — overrides which shift's queue the lab
                    reception page displays (see ShiftSelectionContext). */}
                <Select
                  value={selectedShift ? String(selectedShift.id) : ""}
                  onValueChange={handleHeaderShiftChange}
                >
                  <SelectTrigger size="sm" className="h-8 w-[150px] text-xs" aria-label="اختر وردية">
                    <SelectValue placeholder="الورديات الأخيرة" />
                  </SelectTrigger>
                  <SelectContent>
                    {(recentShifts || []).map((shift) => (
                      <SelectItem key={shift.id} value={String(shift.id)}>
                        {`#${shift.id} — ${dayjs(shift.created_at).format("YYYY-MM-DD")}`}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                {/* Realtime Connection Toggle (Node.js) */}
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={toggleRealtime}
                      className="h-8 w-8"
                      aria-label="realtime-toggle"
                    >
                      {!isRealtimeEnabled ? (
                        <WifiOff className="h-4 w-4 text-muted-foreground" />
                      ) : isRealtimeConnected ? (
                        <Wifi className="h-4 w-4 text-green-500" />
                      ) : (
                        <Wifi className="h-4 w-4 text-red-500" />
                      )}
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>
                    <p>
                      {!isRealtimeEnabled
                        ? "التزامن (Node.js) موقوف — اضغط للتفعيل"
                        : isRealtimeConnected
                          ? "التزامن (Node.js) متصل — اضغط للإيقاف"
                          : "التزامن (Node.js) غير متصل — اضغط للإيقاف"}
                    </p>
                  </TooltipContent>
                </Tooltip>

            
                    {/* <p>lab2lab source: <span className="font-mono font-bold">{lab2labsource}</span></p> */}
                 

                {/* WhatsApp Cloud Phone Number Badge */}
                {waPhoneNumber && (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-green-100 dark:bg-green-900/30 border border-green-300 dark:border-green-700 cursor-default">
                        <span className="h-1.5 w-1.5 rounded-full bg-green-500 shrink-0" />
                        <span style={{direction:'ltr'}}  className="text-[10px]  font-mono font-semibold text-green-700 dark:text-green-400 leading-none max-w-[100px] truncate">
                          {waPhoneNumber}
                        </span>
                      </div>
                    </TooltipTrigger>
                    <TooltipContent>
                      <p>WhatsApp Cloud: <span className="font-mono font-bold">{waPhoneNumber}</span></p>
                    </TooltipContent>
                  </Tooltip>
                )}

                {/* SMS Welcome Message Badge */}
                {isSmsWelcomeEnabled && (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-900/30 border border-blue-300 dark:border-blue-700 cursor-default">
                        <MessageSquare className="h-3 w-3 text-blue-600 dark:text-blue-400 shrink-0" />
                        <span className="text-[10px] font-semibold text-blue-700 dark:text-blue-400 leading-none">
                          SMS
                        </span>
                      </div>
                    </TooltipTrigger>
                    <TooltipContent>
                      <p>رسالة SMS الترحيبية مفعّلة عند تسجيل المريض</p>
                    </TooltipContent>
                  </Tooltip>
                )}

                {/* Clear Cache Button */}
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={handleClearAllCaches}
                      className="h-8 w-8"
                      aria-label="clear-cache"
                    >
                      <RefreshCw className="h-4 w-4" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>
                    <p>مسح البيانات المخزنة مؤقتاً</p>
                  </TooltipContent>
                </Tooltip>
                

                {/* PDF Preview Visibility Toggle */}
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={togglePdfPreviewVisibility}
                      aria-label="تبديل عرض معاينة PDF"
                    >
                      {isPdfPreviewVisible ? (
                        <Eye className="h-5 w-5" />
                      ) : (
                        <EyeOff className="h-5 w-5" />
                      )}
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>
                    <p>
                      {isPdfPreviewVisible
                        ? "إخفاء معاينة PDF"
                        : "إظهار معاينة PDF"}
                    </p>
                  </TooltipContent>
                </Tooltip>

                {/* Theme Toggle */}
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={toggleTheme}
                      aria-label="تبديل المظهر"
                    >
                      {theme === "light" ? (
                        <Moon className="h-5 w-5" />
                      ) : (
                        <Sun className="h-5 w-5" />
                      )}
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>
                    <p>
                      {theme === "light"
                        ? "التبديل إلى الوضع المظلم"
                        : "التبديل إلى الوضع المضيء"}
                    </p>
                  </TooltipContent>
                </Tooltip>

                {/* User Menu */}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    {(() => {
                      const type = user?.user_type as UserType | undefined;
                      const style = type ? userTypeStyles[type] : undefined;
                      return (
                        <Button
                          variant="ghost"
                          className={cn(
                            "h-9 px-3 rounded-md max-w-[220px] truncate border",
                            style?.border ?? "border-border",
                            style?.text ?? "text-foreground",
                          )}
                        >
                          {user?.username || user?.name || "User"}
                        </Button>
                      );
                    })()}
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56">
                    <DropdownMenuLabel className="p-0">
                      {(() => {
                        const type = user?.user_type as UserType | undefined;
                        const style = type ? userTypeStyles[type] : undefined;
                        return (
                          <div
                            className={cn(
                              "flex flex-col space-y-1 p-2 rounded-md border",
                              style?.border ?? "border-gray-300",
                              style?.bg ?? "bg-accent/30",
                            )}
                          >
                            <p className="text-sm font-medium leading-none">
                              {user?.name}
                            </p>
                            <p className="text-xs leading-none text-muted-foreground">
                              {user?.username}
                            </p>
                            {"user_type" in (user || {}) && (
                              <p
                                className={cn(
                                  "text-xs leading-none",
                                  style?.text ?? "text-foreground",
                                )}
                              >
                                نوع المستخدم: {user?.user_type ?? "بدون"}
                              </p>
                            )}
                          </div>
                        );
                      })()}
                    </DropdownMenuLabel>

                    <DropdownMenuSeparator />
                    <DropdownMenuItem asChild>
                      <Link to="/profile" className="w-full flex items-center">
                        <Users className="mr-2 h-4 w-4" /> الملف الشخصي
                      </Link>
                    </DropdownMenuItem>

                    <DropdownMenuItem
                      onClick={() => setIsFavoriteServiceGroupsDialogOpen(true)}
                    >
                      <Star className="mr-2 h-4 w-4" />
                      <span>المجموعات المفضلة</span>
                    </DropdownMenuItem>

                    {/* Reports and Settings for admin users */}

                    <>
                      <DropdownMenuSeparator />

                      {/* Reports Submenu */}
                      {can("عرض التقارير") && (
                        <DropdownMenuSub>
                          <DropdownMenuSubTrigger className="flex items-center">
                            <FileBarChart2 className="mr-2 h-4 w-4" />
                            التقارير
                          </DropdownMenuSubTrigger>
                          <DropdownMenuSubContent>
                            <ReportCategory
                              label="تقارير المختبر"
                              icon={FlaskConical}
                              items={[
                                { to: "/reports/lab-general", icon: BarChartBig, label: "المختبر", permission: "عرض تقرير المختبر" },
                                { to: "/reports/monthly-lab-income", icon: BarChartBig, label: "دخل المختبر الشهري", permission: "عرض تقرير دخل المختبر الشهري" },
                                { to: "/reports/lab-request-discounts", icon: Percent, label: "خصومات المختبر للمرضى", permission: "عرض تقرير خصومات المختبر للمرضى" },
                              ]}
                            />
                            <ReportCategory
                              label="تقارير العيادات والورديات"
                              icon={Stethoscope}
                              items={[
                                { to: "/reports/doctor-shifts", icon: FileBarChart2, label: "عيادات اليوم", permission: "عرض تقرير عيادات اليوم" },
                                { to: "/reports/clinic-shift-summary", icon: FileSpreadsheet, label: "التقرير العام", permission: "عرض التقرير العام" },
                                { to: "/reports/monthly-shifts", icon: FileBarChart2, label: "تقرير الورديات الشهري", permission: "عرض تقرير الورديات الشهري" },
                              ]}
                            />
                            <ReportCategory
                              label="التقارير المالية"
                              icon={CreditCard}
                              items={[
                                { to: "/reports/costs", icon: FileSpreadsheet, label: "المصروفات", permission: "عرض تقرير المصروفات" },
                                { to: "/reports/daily-costs", icon: FileSpreadsheet, label: "المصروفات اليومية", permission: "عرض تقرير المصروفات اليومية" },
                                { to: "/reports/monthly-service-income", icon: BarChartBig, label: "دخل الخدمات الشهري", permission: "عرض تقرير دخل الخدمات الشهري" },
                                { to: "/reports/patient-service-costs", icon: Coins, label: "تكاليف الخدمات للمرضى", permission: "عرض تقرير تكاليف الخدمات للمرضى" },
                                { to: "/reports/yearly-income-comparison", icon: LineChart, label: "مقارنة الدخل السنوية", permission: "عرض تقرير مقارنة الدخل السنوية" },
                                { to: "/reports/department-revenue-expenses", icon: FileSpreadsheet, label: "إيرادات ومصروفات الأقسام", permission: "عرض تقرير إيرادات ومصروفات الأقسام" },
                              ]}
                            />
                            <ReportCategory
                              label="تقارير الشركات والأطباء"
                              icon={Building}
                              items={[
                                { to: "/reports/company-performance", icon: BarChartBig, label: "أداء الشركات", permission: "عرض تقرير أداء الشركات" },
                                { to: "/reports/doctor-company-entitlement", icon: HandCoins, label: "استحقاقات الأطباء للشركات", permission: "عرض تقرير استحقاقات الأطباء للشركات" },
                              ]}
                            />
                            <ReportCategory
                              label="تقارير المرضى"
                              icon={Users}
                              items={[
                                { to: "/reports/patient-phones", icon: Phone, label: "أرقام هواتف المرضى", permission: "عرض تقرير أرقام هواتف المرضى" },
                                { to: "/reports/yearly-patient-frequency", icon: UsersRound, label: "تردد المرضى", permission: "عرض تقرير تردد المرضى" },
                                { to: "/reports/user-patient-activity", icon: ShieldAlert, label: "نشاط تسجيل المرضى للمستخدم", permission: "عرض تقرير نشاط تسجيل المرضى للمستخدم" },
                              ]}
                            />
                            <ReportCategory
                              label="الإحصائيات"
                              icon={BarChartBig}
                              items={[
                                { to: "/reports/doctor-statistics", icon: BarChartBig, label: "إحصائيات الأطباء", permission: "عرض تقرير إحصائيات الأطباء" },
                                { to: "/reports/service-statistics", icon: FileBarChart2, label: "إحصائيات الخدمات", permission: "عرض تقرير إحصائيات الخدمات" },
                                { to: "/reports/lab-test-statistics", icon: BarChartBig, label: "إحصائيات تحاليل المختبر", permission: "عرض تقرير إحصائيات تحاليل المختبر" },
                              ]}
                            />
                          </DropdownMenuSubContent>
                        </DropdownMenuSub>
                      )}

                      {/* Settings Submenu */}
                      {can("عرض الاعدادات") && (
                        <DropdownMenuSub>
                          <DropdownMenuSubTrigger className="flex items-center">
                            <Settings className="mr-2 h-4 w-4" />
                            الإعدادات
                          </DropdownMenuSubTrigger>
                          <DropdownMenuSubContent>
                            <SettingsMenuItem
                              to="/settings/general"
                              icon={Settings}
                              label="عام"
                              permission="عرض اعدادات عام"
                            />
                            <SettingsMenuItem
                              to="/settings/companies"
                              icon={Building}
                              label="الشركات"
                              permission="عرض اعدادات الشركات"
                            />
                            <SettingsMenuItem
                              to="/settings/parties"
                              icon={Handshake}
                              label="الجهات"
                              permission="عرض اعدادات الجهات"
                            />
                            <SettingsMenuItem
                              to="/settings/laboratory"
                              icon={FlaskConical}
                              label="المختبر"
                              permission="عرض اعدادات المختبر"
                            />
                            <SettingsMenuItem
                              to="/settings/laboratory/binding-matching"
                              icon={Link2}
                              label="جداول الربط"
                              permission="عرض اعدادات جداول الربط"
                            />
                            <SettingsMenuItem
                              to="/settings/service-groups"
                              icon={Layers}
                              label="مجموعات الخدمات"
                              permission="عرض اعدادات مجموعات الخدمات"
                            />
                            <SettingsMenuItem
                              to="/settings/operations"
                              icon={Syringe}
                              label="العمليات الجراحية"
                              permission="عرض اعدادات العمليات الجراحية"
                            />
                            <SettingsMenuItem
                              to="/settings/services"
                              icon={ListOrdered}
                              label="إعدادات الخدمات"
                              permission="عرض اعدادات الخدمات"
                            />
                            <SettingsMenuItem
                              to="/settings/offers"
                              icon={Tag}
                              label="العروض"
                              permission="عرض اعدادات العروض"
                            />
                            <SettingsMenuItem
                              to="/settings/doctors"
                              icon={Stethoscope}
                              label="الأطباء"
                              permission="عرض اعدادات الأطباء"
                            />
                            <SettingsMenuItem
                              to="/settings/specialists"
                              icon={Users}
                              label="التخصصات الطبية"
                              permission="عرض اعدادات التخصصات الطبية"
                            />
                            <SettingsMenuItem
                              to="/settings/users"
                              icon={User}
                              permission="عرض اعدادات المستخدمين"
                              label="المستخدمين"
                            />
                            <SettingsMenuItem
                              to="/settings/roles"
                              icon={ShieldCheck}
                              label="الأدوار"
                              permission="عرض اعدادات الأدوار"
                            />
                          </DropdownMenuSubContent>
                        </DropdownMenuSub>
                      )}
                    </>

                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onClick={handleLogout}
                      className="text-destructive focus:text-destructive focus:bg-destructive/10"
                    >
                      <LogOut className="mr-2 h-4 w-4" />
                      <span>تسجيل الخروج</span>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </header>

            <main
              style={{ userSelect: "none" }}
              className="flex-1 p-1 overflow-y-auto overflow-x-hidden"
            >
              <Outlet />
            </main>
          </div>
          <FavoriteServiceGroupsDialog
            open={isFavoriteServiceGroupsDialogOpen}
            onOpenChange={setIsFavoriteServiceGroupsDialogOpen}
          />
          <Toaster richColors position="top-right" />
        </div>
      </TooltipProvider>
    );
  };

  return (
    <ClinicSelectionProvider>
      <PdfPreviewVisibilityProvider>
        <ShiftSelectionProvider>
          <AppLayoutContent />
        </ShiftSelectionProvider>
      </PdfPreviewVisibilityProvider>
    </ClinicSelectionProvider>
  );
};

export default AppLayout;
