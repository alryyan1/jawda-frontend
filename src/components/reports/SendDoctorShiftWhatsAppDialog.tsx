import React, { useEffect, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import type { AxiosError } from 'axios';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import CircularProgress from '@mui/material/CircularProgress';
import Divider from '@mui/material/Divider';
import { MessageCircle } from 'lucide-react';
import { sendDoctorShiftWhatsApp } from '@/services/reportService';
import type { SendWhatsAppResult } from '@/types/doses';

interface SendDoctorShiftWhatsAppDialogProps {
  open: boolean;
  onClose: () => void;
  doctorShiftId: number | null;
  doctorPhone?: string | null;
}

const SendDoctorShiftWhatsAppDialog: React.FC<SendDoctorShiftWhatsAppDialogProps> = ({
  open,
  onClose,
  doctorShiftId,
  doctorPhone,
}) => {
  const [phone, setPhone] = useState('');

  useEffect(() => {
    if (open) {
      setPhone(doctorPhone ?? '');
    }
  }, [open, doctorPhone]);

  const mutation = useMutation({
    mutationFn: () => sendDoctorShiftWhatsApp(doctorShiftId!, phone.trim() || undefined),
    onSuccess: () => {
      toast.success('تم إرسال ملخص الوردية إلى الطبيب عبر واتساب');
      onClose();
    },
    onError: (error: AxiosError<SendWhatsAppResult>) => {
      toast.error(error.response?.data?.error ?? 'فشل إرسال الملخص عبر واتساب');
    },
  });

  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <MessageCircle size={20} />
        إرسال ملخص الوردية عبر واتساب
      </DialogTitle>
      <Divider />

      <DialogContent sx={{ pt: 2, display: 'flex', flexDirection: 'column', gap: 2 }}>
        <TextField
          label="رقم هاتف الطبيب"
          size="small"
          fullWidth
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="أدخل رقم الهاتف"
        />
      </DialogContent>

      <Divider />
      <DialogActions sx={{ px: 3, py: 1.5 }}>
        <Button onClick={onClose} color="inherit">إلغاء</Button>
        <Button
          variant="contained"
          disabled={!phone.trim() || !doctorShiftId || mutation.isPending}
          onClick={() => mutation.mutate()}
          startIcon={mutation.isPending ? <CircularProgress size={14} color="inherit" /> : null}
        >
          إرسال
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default SendDoctorShiftWhatsAppDialog;
