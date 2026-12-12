import React from 'react';
import {
  Card,
  CardHeader,
  CardContent,
  Box,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  Button,
  CircularProgress,
  Divider,
} from '@mui/material';
import { Delete as DeleteIcon, ReceiptLong as ReceiptIcon } from '@mui/icons-material';
import { formatNumber } from '@/lib/utils';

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

interface CostsTableProps {
  costs: Cost[];
  isLoading: boolean;
  totalCosts: number;
  onDelete: (costId: number) => void;
  isDeleting: boolean;
}

const CostsTable: React.FC<CostsTableProps> = ({ costs, isLoading, totalCosts, onDelete, isDeleting }) => {
  return (
    <Card variant="outlined" sx={{ borderRadius: 2 }}>
      <CardHeader
        avatar={<ReceiptIcon color="primary" />}
        title={<Typography variant="subtitle1" fontWeight={700}>المصروفات المسجلة</Typography>}
        subheader={!isLoading ? `${costs.length} مصروف` : undefined}
        sx={{ pb: 0 }}
      />
      <CardContent sx={{ pt: 1 }}>
        {isLoading ? (
          <Box display="flex" justifyContent="center" p={3}>
            <CircularProgress size={28} />
          </Box>
        ) : costs.length === 0 ? (
          <Box sx={{ textAlign: 'center', color: 'text.secondary', py: 4 }}>
            <ReceiptIcon sx={{ fontSize: 40, opacity: 0.3, mb: 1 }} />
            <Typography variant="body2">لا توجد مصروفات مسجلة لهذه الوردية</Typography>
          </Box>
        ) : (
          <>
            <TableContainer sx={{ maxHeight: 440 }}>
              <Table size="small" stickyHeader>
                <TableHead>
                  <TableRow>
                    <TableCell>الوصف</TableCell>
                    <TableCell align="center">الجهة</TableCell>
                    <TableCell align="center">النقدي</TableCell>
                    <TableCell align="center">البنكي</TableCell>
                    <TableCell align="center">المجموع</TableCell>
                    <TableCell align="center">الإجراءات</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {costs.map((cost) => (
                    <TableRow key={cost.id} hover>
                      <TableCell>
                        <Typography variant="body2">{cost.description}</Typography>
                        {cost.user_cost_name && (
                          <Typography variant="caption" color="text.secondary">
                            {cost.user_cost_name}
                          </Typography>
                        )}
                      </TableCell>
                      <TableCell align="center">
                        <Typography variant="body2" color="text.secondary">
                          {cost.cost_category_name || '-'}
                        </Typography>
                      </TableCell>
                      <TableCell align="center">
                        {cost.amount > 0 ? (
                          <Chip label={formatNumber(cost.amount)} color="success" size="small" variant="outlined" />
                        ) : (
                          <Typography variant="body2" color="text.secondary">-</Typography>
                        )}
                      </TableCell>
                      <TableCell align="center">
                        {cost.amount_bankak > 0 ? (
                          <Chip label={formatNumber(cost.amount_bankak)} color="info" size="small" variant="outlined" />
                        ) : (
                          <Typography variant="body2" color="text.secondary">-</Typography>
                        )}
                      </TableCell>
                      <TableCell align="center">
                        <Typography variant="body2" fontWeight="bold">
                          {formatNumber(cost.amount + cost.amount_bankak)}
                        </Typography>
                      </TableCell>
                      <TableCell align="center">
                        <Button
                          variant="text"
                          color="error"
                          size="small"
                          startIcon={<DeleteIcon fontSize="small" />}
                          onClick={() => onDelete(cost.id)}
                          disabled={isDeleting}
                        >
                          حذف
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>

            <Divider sx={{ my: 1.5 }} />

            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                px: 2,
                py: 1.5,
                borderRadius: 1.5,
                bgcolor: 'primary.main',
                color: 'primary.contrastText',
              }}
            >
              <Typography variant="body1" fontWeight={600}>
                إجمالي المصروفات
              </Typography>
              <Typography variant="h6" fontWeight={700}>
                {formatNumber(totalCosts)}
              </Typography>
            </Box>
          </>
        )}
      </CardContent>
    </Card>
  );
};

export default CostsTable;
