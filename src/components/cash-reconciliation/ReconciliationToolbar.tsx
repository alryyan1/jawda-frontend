import React from 'react';
import {
  Box,
  Paper,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  TextField,
  Autocomplete,
  Button,
  Stack,
  Switch,
  FormControlLabel,
  Divider,
  Typography,
} from '@mui/material';
import {
  PictureAsPdf as PdfIcon,
  Add as AddIcon,
  PercentOutlined as DiscountIcon,
  Calculate as CalculateIcon,
} from '@mui/icons-material';

import type { Shift } from '@/types/shifts';
import type { User } from '@/types/users';

interface ReconciliationToolbarProps {
  shiftsList: Shift[];
  selectedShiftId: string | null;
  onShiftChange: (shiftId: string) => void;
  isLoadingShifts: boolean;

  usersList: User[];
  selectedUser: User | null;
  onUserChange: (user: User | null) => void;
  isLoadingUsers: boolean;

  isDenominationCalculatorEnabled: boolean;
  onToggleDenominationCalculator: (enabled: boolean) => void;

  isBusy: boolean;
  onGenerateUserPdf: () => void;
  onGenerateDiscountPdf: () => void;
  onAddCost: () => void;
}

const ReconciliationToolbar: React.FC<ReconciliationToolbarProps> = ({
  shiftsList,
  selectedShiftId,
  onShiftChange,
  isLoadingShifts,
  usersList,
  selectedUser,
  onUserChange,
  isLoadingUsers,
  isDenominationCalculatorEnabled,
  onToggleDenominationCalculator,
  isBusy,
  onGenerateUserPdf,
  onGenerateDiscountPdf,
  onAddCost,
}) => {
  return (
    <Paper
      variant="outlined"
      sx={{
        p: { xs: 1.5, md: 2 },
        mb: 2,
        borderRadius: 2,
      }}
    >
      <Stack
        direction={{ xs: 'column', lg: 'row' }}
        spacing={2}
        alignItems={{ xs: 'stretch', lg: 'center' }}
      >
        <Stack direction="row" spacing={2} flex={1} flexWrap="wrap" useFlexGap>
          <FormControl size="small" sx={{ minWidth: 220, flex: 1 }}>
            <InputLabel id="shift-select-label">اختر الوردية</InputLabel>
            <Select
              labelId="shift-select-label"
              label="اختر الوردية"
              value={selectedShiftId || ''}
              onChange={(e) => onShiftChange(String(e.target.value))}
              disabled={isLoadingShifts}
            >
              {shiftsList.map((s) => (
                <MenuItem key={s.id} value={s.id.toString()}>
                  {s.name || `وردية #${s.id} (${new Date(s.created_at).toLocaleDateString('ar-SA')})`}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <Autocomplete
            options={usersList}
            getOptionLabel={(option) => option.name || ''}
            value={selectedUser}
            onChange={(_, newValue) => onUserChange(newValue)}
            loading={isLoadingUsers}
            size="small"
            sx={{ minWidth: 220, flex: 1 }}
            renderInput={(params) => (
              <TextField {...params} label="اختر المستخدم" placeholder="ابحث عن مستخدم..." />
            )}
            renderOption={(props, option) => (
              <Box component="li" {...props} key={option.id}>
                {option.name}
              </Box>
            )}
            isOptionEqualToValue={(option, value) => option.id === value?.id}
          />
        </Stack>

        <Divider orientation="vertical" flexItem sx={{ display: { xs: 'none', lg: 'block' } }} />

        <FormControlLabel
          sx={{ mx: 0 }}
          control={
            <Switch
              checked={isDenominationCalculatorEnabled}
              onChange={(e) => onToggleDenominationCalculator(e.target.checked)}
            />
          }
          label={
            <Stack direction="row" spacing={0.5} alignItems="center">
              <CalculateIcon fontSize="small" color={isDenominationCalculatorEnabled ? 'primary' : 'disabled'} />
              <Typography variant="body2" whiteSpace="nowrap">حاسبة الفئات</Typography>
            </Stack>
          }
        />

        <Divider orientation="vertical" flexItem sx={{ display: { xs: 'none', lg: 'block' } }} />

        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
          <Button
            variant="outlined"
            color="primary"
            startIcon={<PdfIcon />}
            onClick={onGenerateUserPdf}
            disabled={!selectedShiftId || !selectedUser || isBusy}
          >
            تقرير المستخدم
          </Button>

          <Button
            variant="outlined"
            color="secondary"
            startIcon={<DiscountIcon />}
            onClick={onGenerateDiscountPdf}
            disabled={!selectedShiftId || isBusy}
          >
            تقرير التخفيض
          </Button>

          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={onAddCost}
            disabled={!selectedShiftId}
          >
            إضافة مصروف
          </Button>
        </Stack>
      </Stack>
    </Paper>
  );
};

export default ReconciliationToolbar;
