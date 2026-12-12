import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import type { AxiosError } from 'axios';

import { Box, Typography, CircularProgress, Paper, Stack } from '@mui/material';
import { AccountBalanceWallet as WalletIcon } from '@mui/icons-material';

import { getDenominationsForShift, saveDenominationCounts } from '@/services/cashReconciliationService';
import { deleteCost } from '@/services/costService';
import type { Denomination } from '@/types/cash';
import { getShiftsList } from '@/services/shiftService';
import type { Shift } from '@/types/shifts';
import { getUsers } from '@/services/userService';
import type { User } from '@/types/users';
import apiClient from '@/services/api';
import { webUrl } from '@/pages/constants';

import UserMoneySummary from '@/components/UserMoneySummary';
import ReconciliationToolbar from '@/components/cash-reconciliation/ReconciliationToolbar';
import CostsTable from '@/components/cash-reconciliation/CostsTable';
import DenominationCalculator from '@/components/cash-reconciliation/DenominationCalculator';
import AddCostDialog from '@/components/cash-reconciliation/AddCostDialog';

interface Cost {
  id: number;
  description: string;
  amount: number;
  amount_bankak: number;
  created_at: string;
  user_cost_name?: string;
  comment?: string;
  cost_category_id?: number | null;
  cost_category_name?: string | null;
}

const CashReconciliationPage: React.FC = () => {
  const { currentClinicShift, user } = useAuth();
  const queryClient = useQueryClient();

  const [selectedShiftId, setSelectedShiftId] = useState<string | null>(currentClinicShift?.id.toString() || null);
  const [denominations, setDenominations] = useState<Denomination[]>([]);
  const [isDenominationCalculatorEnabled, setIsDenominationCalculatorEnabled] = useState(() => {
    try {
      return localStorage.getItem('cashReconciliation.denominationCalculatorEnabled') === 'true';
    } catch {
      return false;
    }
  });
  const inputRefs = useRef<{ [key: number]: HTMLInputElement | null }>({});
  const [costDialogOpen, setCostDialogOpen] = useState(false);

  const { data: shiftsList, isLoading: isLoadingShifts } = useQuery<Shift[], Error>({
    queryKey: ['allShiftsForReconciliation'],
    queryFn: () => getShiftsList({ per_page: 0 }),
  });

  const { data: usersData, isLoading: isLoadingUsers } = useQuery({
    queryKey: ['allUsersForReconciliation'],
    queryFn: () => getUsers(1, { per_page: 400 }),
  });
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const hasInitializedUser = useRef(false);

  const usersList = useMemo(() => usersData?.data || [], [usersData?.data]);

  useEffect(() => {
    if (user?.id && usersList.length > 0 && !hasInitializedUser.current) {
      const currentUserInList = usersList.find((u) => u.id === user.id);
      if (currentUserInList) {
        setSelectedUser(currentUserInList);
        hasInitializedUser.current = true;
      }
    }
  }, [user, usersList]);

  const { data: fetchedDenominations, isLoading: isLoadingDenominations } = useQuery<Denomination[], Error>({
    queryKey: ['denominationsForShift', selectedShiftId],
    queryFn: () => getDenominationsForShift(Number(selectedShiftId)),
    enabled: !!selectedShiftId,
  });

  useEffect(() => {
    if (fetchedDenominations) {
      setDenominations(fetchedDenominations);
    }
  }, [fetchedDenominations]);

  useEffect(() => {
    try {
      localStorage.setItem('cashReconciliation.denominationCalculatorEnabled', String(isDenominationCalculatorEnabled));
    } catch {
      // ignore storage errors (e.g. private browsing)
    }
  }, [isDenominationCalculatorEnabled]);

  const { data: costsData, isLoading: isLoadingCosts } = useQuery<{ data: Cost[] }, Error>({
    queryKey: ['shiftCosts', selectedShiftId],
    queryFn: async () => {
      const response = await apiClient.get(`/costs-report-data?shift_id=${selectedShiftId}&user_cost_id=${user?.id}`);
      return response.data;
    },
    enabled: !!selectedShiftId,
  });

  const costs = useMemo(() => costsData?.data || [], [costsData?.data]);

  const { data: incomeSummaryData } = useQuery<{ data: { net_cash: number; net_bank: number } }, Error>({
    queryKey: ['userIncomeSummary', Number(selectedShiftId)],
    queryFn: async () => {
      const response = await apiClient.get(`/user/current-shift-income-summary?shift_id=${selectedShiftId}&user_id=${user?.id}`);
      return response.data;
    },
    enabled: !!selectedShiftId && !!user?.id,
  });

  const availableCash = incomeSummaryData?.data?.net_cash ?? null;
  const availableBank = incomeSummaryData?.data?.net_bank ?? null;

  const totalCosts = useMemo(() => costs.reduce((total, cost) => total + cost.amount + cost.amount_bankak, 0), [costs]);

  const saveMutation = useMutation({
    mutationFn: (data: { shiftId: number; counts: Denomination[] }) => saveDenominationCounts(data.shiftId, data.counts),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['denominationsForShift', selectedShiftId] });
    },
    onError: () => toast.error('فشل الحفظ'),
  });

  const deleteCostMutation = useMutation({
    mutationFn: (costId: number) => deleteCost(costId),
    onSuccess: () => {
      toast.success('تم حذف المصروف بنجاح');
      queryClient.invalidateQueries({ queryKey: ['shiftCosts', selectedShiftId] });
      queryClient.invalidateQueries({ queryKey: ['userIncomeSummary'] });
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(error.response?.data?.message || 'فشل في حذف المصروف');
    },
  });

  const handleCountKeyPress = (id: number, count: string, event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      const newCount = parseInt(count, 10);
      if (!isNaN(newCount)) {
        setDenominations((prev) => {
          const updatedDenominations = prev.map((deno) => {
            if (deno.id === id) {
              const updatedCount = Math.max(0, deno.count + newCount);
              return { ...deno, count: updatedCount };
            }
            return deno;
          });
          if (selectedShiftId) {
            saveMutation.mutate({ shiftId: Number(selectedShiftId), counts: updatedDenominations });
          }
          return updatedDenominations;
        });
        const inputElement = inputRefs.current[id];
        if (inputElement) {
          inputElement.value = '';
        }
      }
    }
  };

  const handleSumChange = (id: number, newSum: string) => {
    const newCount = parseInt(newSum, 10);
    if (!isNaN(newCount) && newCount >= 0) {
      setDenominations((prev) => {
        const updatedDenominations = prev.map((deno) => (deno.id === id ? { ...deno, count: newCount } : deno));
        if (selectedShiftId) {
          saveMutation.mutate({ shiftId: Number(selectedShiftId), counts: updatedDenominations });
        }
        return updatedDenominations;
      });
    }
  };

  const totalCalculated = useMemo(() => denominations.reduce((acc, deno) => acc + deno.name * deno.count, 0), [denominations]);

  const handleGenerateUserPdf = () => {
    if (!selectedShiftId) {
      toast.error('يرجى اختيار وردية أولاً');
      return;
    }
    if (!selectedUser) {
      toast.error('يرجى اختيار مستخدم أولاً');
      return;
    }
    const pdfUrl = `${webUrl}reports/cash-reconciliation/pdf?shift_id=${selectedShiftId}&user_id=${selectedUser.id}`;
    window.open(pdfUrl, '_blank');
    toast.success('تم فتح التقرير في تبويب جديد');
  };

  const handleGenerateDiscountPdf = () => {
    if (!selectedShiftId) {
      toast.error('يرجى اختيار وردية أولاً');
      return;
    }
    const pdfUrl = `${webUrl}reports/shift-patients-discount/pdf?shift_id=${selectedShiftId}`;
    window.open(pdfUrl, '_blank');
    toast.success('تم فتح تقرير الخصومات في تبويب جديد');
  };

  const isLoading = isLoadingShifts || (!!selectedShiftId && isLoadingDenominations);

  return (
    <Box sx={{ maxWidth: 1200, mx: 'auto', py: 1 }}>
      <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 2 }}>
        <WalletIcon color="primary" />
        <Typography variant="h5" fontWeight={700}>تسوية الصندوق</Typography>
      </Stack>

      <ReconciliationToolbar
        shiftsList={shiftsList || []}
        selectedShiftId={selectedShiftId}
        onShiftChange={setSelectedShiftId}
        isLoadingShifts={isLoadingShifts}
        usersList={usersList}
        selectedUser={selectedUser}
        onUserChange={setSelectedUser}
        isLoadingUsers={isLoadingUsers}
        isDenominationCalculatorEnabled={isDenominationCalculatorEnabled}
        onToggleDenominationCalculator={setIsDenominationCalculatorEnabled}
        isBusy={isLoading}
        onGenerateUserPdf={handleGenerateUserPdf}
        onGenerateDiscountPdf={handleGenerateDiscountPdf}
        onAddCost={() => setCostDialogOpen(true)}
      />

      {isLoading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: 256 }}>
          <CircularProgress />
        </Box>
      ) : !selectedShiftId ? (
        <Paper variant="outlined" sx={{ p: 4, textAlign: 'center', color: 'text.secondary', borderRadius: 2 }}>
          يرجى اختيار وردية
        </Paper>
      ) : (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '2fr 1fr' }, gap: 2, overflow: 'auto', height: window.innerHeight - 220 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <CostsTable
              costs={costs}
              isLoading={isLoadingCosts}
              totalCosts={totalCosts}
              onDelete={(costId) => deleteCostMutation.mutate(costId)}
              isDeleting={deleteCostMutation.isPending}
            />
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <UserMoneySummary
              userId={user?.id as number}
              shiftId={Number(selectedShiftId)}
              totalDenominations={totalCalculated}
              isDenominationCalculatorEnabled={isDenominationCalculatorEnabled}
            />

            {isDenominationCalculatorEnabled && (
              <DenominationCalculator
                denominations={denominations}
                inputRefs={inputRefs}
                onCountKeyPress={handleCountKeyPress}
                onSumChange={handleSumChange}
              />
            )}
          </Box>
        </Box>
      )}

      {selectedShiftId && (
        <AddCostDialog
          open={costDialogOpen}
          onClose={() => setCostDialogOpen(false)}
          shiftId={Number(selectedShiftId)}
          availableCash={availableCash}
          availableBank={availableBank}
        />
      )}
    </Box>
  );
};

export default CashReconciliationPage;
