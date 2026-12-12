import React from 'react';
import { Card, CardHeader, CardContent, Box, Typography, TextField } from '@mui/material';
import { Calculate as CalculateIcon } from '@mui/icons-material';
import { formatNumber } from '@/lib/utils';
import type { Denomination } from '@/types/cash';

interface DenominationCalculatorProps {
  denominations: Denomination[];
  inputRefs: React.MutableRefObject<{ [key: number]: HTMLInputElement | null }>;
  onCountKeyPress: (id: number, count: string, event: React.KeyboardEvent<HTMLInputElement>) => void;
  onSumChange: (id: number, newSum: string) => void;
}

const DenominationCalculator: React.FC<DenominationCalculatorProps> = ({
  denominations,
  inputRefs,
  onCountKeyPress,
  onSumChange,
}) => {
  return (
    <Card variant="outlined" sx={{ borderRadius: 2 }}>
      <CardHeader
        avatar={<CalculateIcon color="primary" />}
        title={<Typography variant="subtitle1" fontWeight={700}>حاسبة الفئات النقدية</Typography>}
        sx={{ pb: 0 }}
      />
      <CardContent>
        <Box sx={{ display: 'grid', gap: 1 }}>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr 1fr 1fr',
              gap: 1,
              px: 1,
              fontWeight: 600,
              fontSize: 11,
              color: 'text.secondary',
            }}
          >
            <Box textAlign="center">الفئة</Box>
            <Box textAlign="center">الإضافة</Box>
            <Box textAlign="center">الإجمالي الحالي</Box>
            <Box textAlign="center">المجموع</Box>
          </Box>

          {denominations.map((deno) => (
            <Box
              key={deno.id}
              sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: 1, alignItems: 'center' }}
            >
              <Box
                sx={{
                  p: 1,
                  bgcolor: 'primary.light',
                  color: 'primary.contrastText',
                  textAlign: 'center',
                  borderRadius: 1,
                  fontWeight: 700,
                }}
              >
                {deno.name}
              </Box>
              <TextField
                type="number"
                defaultValue=""
                inputRef={(el) => {
                  inputRefs.current[deno.id] = el;
                }}
                onKeyPress={(e) => onCountKeyPress(deno.id, (e.target as HTMLInputElement).value, e as React.KeyboardEvent<HTMLInputElement>)}
                placeholder="+/-"
                size="small"
              />
              <TextField
                value={deno.count}
                onChange={(e) => onSumChange(deno.id, e.target.value)}
                onBlur={(e) => onSumChange(deno.id, e.target.value)}
                onKeyPress={(e) => {
                  if (e.key === 'Enter') {
                    onSumChange(deno.id, (e.target as HTMLInputElement).value);
                    (e.target as HTMLInputElement).blur();
                  }
                }}
                size="small"
                inputProps={{ min: 0 }}
              />
              <TextField value={formatNumber(deno.name * deno.count, 0)} size="small" InputProps={{ readOnly: true }} />
            </Box>
          ))}
        </Box>
      </CardContent>
    </Card>
  );
};

export default DenominationCalculator;
