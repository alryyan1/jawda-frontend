import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import type { AxiosError } from 'axios';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Stack,
  TextField,
  Button,
  Box,
  Autocomplete,
  CircularProgress,
  createFilterOptions,
  InputAdornment,
} from '@mui/material';
import { Add as AddIcon, Receipt as ReceiptIcon } from '@mui/icons-material';

import { formatNumber } from '@/lib/utils';
import { getCostCategoriesList, createCostCategory } from '@/services/costService';
import apiClient from '@/services/api';
import type { CostCategory } from '@/types/finance';

// Option shown in the "الجهة" autocomplete; the synthetic "add new" entry carries isNew + inputValue
type CostCategoryOption = CostCategory | { id?: undefined; name: string; inputValue: string; isNew: true };

const costCategoryFilter = createFilterOptions<CostCategoryOption>();

interface AddCostDialogProps {
  open: boolean;
  onClose: () => void;
  shiftId: number;
  availableCash: number | null;
  availableBank: number | null;
}

const AddCostDialog: React.FC<AddCostDialogProps> = ({ open, onClose, shiftId, availableCash, availableBank }) => {
  const queryClient = useQueryClient();

  const [costForm, setCostForm] = useState({ description: '', amount_cash: '', amount_bank: '' });
  const [selectedCostCategory, setSelectedCostCategory] = useState<CostCategory | null>(null);

  const { data: costCategories, isLoading: isLoadingCostCategories } = useQuery<CostCategory[], Error>({
    queryKey: ['costCategoriesList'],
    queryFn: getCostCategoriesList,
    enabled: open,
  });

  const createCostCategoryMutation = useMutation({
    mutationFn: createCostCategory,
    onSuccess: (newCategory) => {
      queryClient.setQueryData<CostCategory[]>(['costCategoriesList'], (old) =>
        old ? [...old, newCategory] : [newCategory]
      );
      setSelectedCostCategory(newCategory);
      toast.success('تم إضافة الجهة بنجاح');
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(error.response?.data?.message || 'فشل في إضافة الجهة');
    },
  });

  const resetForm = () => {
    setCostForm({ description: '', amount_cash: '', amount_bank: '' });
    setSelectedCostCategory(null);
  };

  const createCostMutation = useMutation({
    mutationFn: async (costData: {
      description: string;
      amount_cash_input: number;
      amount_bank_input: number;
      shift_id: number;
      cost_category_id?: number | null;
    }) => {
      const response = await apiClient.post('/costs', costData);
      return response.data;
    },
    onSuccess: () => {
      toast.success('تم إضافة المصروف بنجاح');
      resetForm();
      onClose();
      queryClient.invalidateQueries({ queryKey: ['userIncomeSummary'] });
      queryClient.invalidateQueries({ queryKey: ['shiftCosts', shiftId.toString()] });
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(error.response?.data?.message || 'فشل في إضافة المصروف');
    },
  });

  const handleCreateCost = () => {
    if (!costForm.description.trim()) {
      toast.error('يرجى إدخال وصف المصروف');
      return;
    }

    const cashAmount = costForm.amount_cash.trim() ? parseFloat(costForm.amount_cash) : 0;
    const bankAmount = costForm.amount_bank.trim() ? parseFloat(costForm.amount_bank) : 0;

    if (isNaN(cashAmount) || isNaN(bankAmount) || cashAmount < 0 || bankAmount < 0) {
      toast.error('يرجى إدخال مبالغ صحيحة');
      return;
    }

    if (cashAmount === 0 && bankAmount === 0) {
      toast.error('يرجى إدخال مبلغ نقدي أو بنكي');
      return;
    }

    if (availableCash !== null && cashAmount > availableCash + 0.01) {
      toast.error(`المبلغ النقدي يتجاوز الرصيد النقدي المتاح (${formatNumber(availableCash, 0)})`);
      return;
    }

    if (availableBank !== null && bankAmount > availableBank + 0.01) {
      toast.error(`المبلغ البنكي يتجاوز الرصيد البنكي المتاح (${formatNumber(availableBank, 0)})`);
      return;
    }

    createCostMutation.mutate({
      description: costForm.description,
      amount_cash_input: cashAmount,
      amount_bank_input: bankAmount,
      shift_id: shiftId,
      cost_category_id: selectedCostCategory?.id ?? null,
    });
  };

  const handleClose = () => {
    if (createCostMutation.isPending) {
      return;
    }
    resetForm();
    onClose();
  };

  return (
    <Dialog open={open} onClose={handleClose} fullWidth maxWidth="xs">
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <ReceiptIcon color="primary" fontSize="small" />
        إضافة مصروف
      </DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          <TextField
            label="وصف المصروف"
            value={costForm.description}
            onChange={(e) => setCostForm((prev) => ({ ...prev, description: e.target.value }))}
            placeholder="مثال: شراء مستلزمات، صيانة، إلخ"
            fullWidth
            size="small"
            autoFocus
          />
          <Autocomplete
            value={selectedCostCategory}
            onChange={(_, newValue) => {
              if (newValue && typeof newValue !== 'string' && 'isNew' in newValue && newValue.isNew) {
                createCostCategoryMutation.mutate(newValue.inputValue);
              } else {
                setSelectedCostCategory(newValue as CostCategory | null);
              }
            }}
            filterOptions={(options, params) => {
              const filtered = costCategoryFilter(options, params);
              const { inputValue } = params;
              const alreadyExists = options.some((option) => inputValue.trim().toLowerCase() === option.name.toLowerCase());
              if (inputValue.trim() !== '' && !alreadyExists) {
                filtered.push({ inputValue: inputValue.trim(), name: `إضافة "${inputValue.trim()}"`, isNew: true });
              }
              return filtered;
            }}
            options={costCategories || []}
            getOptionLabel={(option) => (typeof option === 'string' ? option : option.name)}
            isOptionEqualToValue={(option, value) => option.id === value?.id}
            renderOption={(props, option) => (
              <Box component="li" {...props} key={'isNew' in option && option.isNew ? option.inputValue : option.id}>
                {'isNew' in option && option.isNew ? (
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, color: 'primary.main', fontWeight: 600 }}>
                    <AddIcon fontSize="small" />
                    {option.name}
                  </Box>
                ) : (
                  option.name
                )}
              </Box>
            )}
            selectOnFocus
            clearOnBlur
            handleHomeEndKeys
            loading={isLoadingCostCategories || createCostCategoryMutation.isPending}
            disabled={createCostCategoryMutation.isPending}
            size="small"
            renderInput={(params) => (
              <TextField
                {...params}
                label="الجهة"
                placeholder="ابحث أو أضف جهة جديدة..."
                InputProps={{
                  ...params.InputProps,
                  endAdornment: (
                    <>
                      {(isLoadingCostCategories || createCostCategoryMutation.isPending) && <CircularProgress size={16} />}
                      {params.InputProps.endAdornment}
                    </>
                  ),
                }}
              />
            )}
          />
          <TextField
            label="المبلغ النقدي"
            type="number"
            value={costForm.amount_cash}
            onChange={(e) => setCostForm((prev) => ({ ...prev, amount_cash: e.target.value }))}
            placeholder="0.00"
            fullWidth
            size="small"
            InputProps={{ startAdornment: <InputAdornment position="start">ج.س</InputAdornment> }}
            inputProps={{ min: 0, step: 0.01, max: availableCash ?? undefined }}
            error={availableCash !== null && parseFloat(costForm.amount_cash || '0') > availableCash + 0.01}
            helperText={availableCash !== null ? `المتاح: ${formatNumber(availableCash, 0)}` : ' '}
          />
          <TextField
            label="المبلغ البنكي"
            type="number"
            value={costForm.amount_bank}
            onChange={(e) => setCostForm((prev) => ({ ...prev, amount_bank: e.target.value }))}
            placeholder="0.00"
            fullWidth
            size="small"
            InputProps={{ startAdornment: <InputAdornment position="start">ج.س</InputAdornment> }}
            inputProps={{ min: 0, step: 0.01, max: availableBank ?? undefined }}
            error={availableBank !== null && parseFloat(costForm.amount_bank || '0') > availableBank + 0.01}
            helperText={availableBank !== null ? `المتاح: ${formatNumber(availableBank, 0)}` : ' '}
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={handleClose} disabled={createCostMutation.isPending}>إلغاء</Button>
        <Button
          variant="contained"
          onClick={handleCreateCost}
          disabled={createCostMutation.isPending}
          startIcon={createCostMutation.isPending ? <CircularProgress size={18} /> : null}
        >
          {createCostMutation.isPending ? 'جاري الإضافة...' : 'إضافة'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default AddCostDialog;
