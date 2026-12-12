import React from 'react';
import { Box, Typography, Card, CardHeader, CardContent, CircularProgress, Stack, Divider } from '@mui/material';
import { AccountBalanceWallet as WalletIcon } from '@mui/icons-material';
import { useQuery } from '@tanstack/react-query';
import { formatNumber } from '@/lib/utils';
import apiClient from '@/services/api';

interface UserMoneySummaryProps {
  shiftId: number;
  totalDenominations: number;
  userId: number;
  isDenominationCalculatorEnabled?: boolean;
}

interface IncomeSummaryData {
  user_id: number;
  user_name: string;
  shift_id: number;
  service_income: {
    total: number;
    bank: number;
    cash: number;
  };
  total: number;
  total_cash: number;
  total_bank: number;
  total_cash_expenses: number;
  total_bank_expenses: number;
  total_cost: number;
  net_cash: number;
  net_bank: number;
  expenses: {
    total_cash_expenses: number;
    total_bank_expenses: number;
  };
  lab_income: {
    total: number;
    bank: number;
    cash: number;
  };
  lab_refunds: {
    total: number;
    bank: number;
    cash: number;
  };
  net_total: number;
}

const UserMoneySummary: React.FC<UserMoneySummaryProps> = ({
  shiftId,
  totalDenominations,
  userId,
  isDenominationCalculatorEnabled = true,
}) => {
  const { data: responseData, isLoading, error } = useQuery<{ data: IncomeSummaryData }, Error>({
    queryKey: ['userIncomeSummary', shiftId],
    queryFn: async () => {
      const response = await apiClient.get(`/user/current-shift-income-summary?shift_id=${shiftId}&user_id=${userId}`);
      return response.data;
    },
    enabled: !!shiftId,
  });

  const incomeData = responseData?.data;

  if (isLoading) {
    return (
      <Card variant="outlined" sx={{ borderRadius: 2, p: 2, textAlign: 'center' }}>
        <CircularProgress size={24} />
        <Typography variant="body2" sx={{ mt: 1 }}>جاري تحميل البيانات...</Typography>
      </Card>
    );
  }

  if (error || !incomeData) {
    return (
      <Card variant="outlined" sx={{ borderRadius: 2, p: 2, textAlign: 'center' }}>
        <Typography variant="body2" color="error">فشل في تحميل البيانات المالية</Typography>
      </Card>
    );
  }

  const cashBalance = incomeData.net_cash;
  const bankBalance = incomeData.net_bank;
  const cashDifference = isDenominationCalculatorEnabled ? cashBalance - totalDenominations : 0;
  const isBalanced = isDenominationCalculatorEnabled && cashDifference === 0;

  const hasLabRefunds = (incomeData.lab_refunds?.total ?? 0) > 0;

  const rows: { label: string; cash: number | null; bank: number | null; emphasize?: boolean; negative?: boolean }[] = [
    { label: 'المتحصل', cash: incomeData.total_cash, bank: incomeData.total_bank },
    { label: 'المصروف', cash: incomeData.total_cash_expenses, bank: incomeData.total_bank_expenses },
    ...(hasLabRefunds
      ? [
          {
            label: 'مرتجعات المختبر',
            cash: -(incomeData.lab_refunds?.cash ?? 0),
            bank: -(incomeData.lab_refunds?.bank ?? 0),
            negative: true,
          },
        ]
      : []),
    { label: 'الصافي', cash: cashBalance, bank: bankBalance, emphasize: true },
    ...(isDenominationCalculatorEnabled
      ? [
          { label: 'الفئات', cash: totalDenominations, bank: null },
          { label: 'الفرق', cash: cashDifference, bank: null },
        ]
      : []),
  ];

  return (
    <Card variant="outlined" sx={{ borderRadius: 2 }}>
      <CardHeader
        avatar={<WalletIcon color="primary" />}
        title={<Typography variant="subtitle1" fontWeight={700}>ملخص الصندوق</Typography>}
        sx={{ pb: 0 }}
      />
      <CardContent sx={{ pt: 1 }}>
        <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 1, mb: 1 }}>
          <Box />
          <Typography variant="subtitle2" fontWeight={600} textAlign="center" color="primary">النقدي</Typography>
          <Typography variant="subtitle2" fontWeight={600} textAlign="center" color="primary">البنك</Typography>
        </Box>

        <Stack divider={<Divider />}>
          {rows.map((row) => (
            <Box
              key={row.label}
              sx={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr 1fr',
                gap: 1,
                py: 1,
                ...(row.emphasize && {
                  bgcolor: 'action.hover',
                  borderRadius: 1,
                  px: 1,
                }),
              }}
            >
              <Typography variant="body2" fontWeight={row.emphasize ? 700 : 400} sx={{ textAlign: 'right' }}>
                {row.label}
              </Typography>

              <Typography
                variant="body2"
                fontWeight={row.emphasize ? 700 : 400}
                textAlign="center"
                color={
                  row.negative
                    ? 'error.main'
                    : row.label === 'الفرق' && row.cash !== 0
                    ? 'error.main'
                    : row.label === 'الفرق' && row.cash === 0
                    ? 'success.main'
                    : 'text.primary'
                }
              >
                {row.cash !== null ? formatNumber(row.cash, 0) : ''}
              </Typography>

              <Typography
                variant="body2"
                fontWeight={row.emphasize ? 700 : 400}
                textAlign="center"
                color={row.negative ? 'error.main' : 'text.primary'}
              >
                {row.bank !== null ? formatNumber(row.bank, 0) : ''}
              </Typography>
            </Box>
          ))}
        </Stack>

        {isBalanced && (
          <Box
            sx={{
              mt: 1.5,
              py: 0.75,
              textAlign: 'center',
              borderRadius: 1,
              bgcolor: 'success.light',
              color: 'success.contrastText',
            }}
          >
            <Typography variant="caption" fontWeight={700}>✓ الصندوق متطابق</Typography>
          </Box>
        )}
      </CardContent>
    </Card>
  );
};

export default UserMoneySummary;
