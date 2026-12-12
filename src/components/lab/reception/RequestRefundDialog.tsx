// src/components/lab/reception/RequestRefundDialog.tsx
import React, { useEffect, useState } from "react";
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogContentText,
  DialogActions,
  Button,
  TextField,
  CircularProgress,
} from "@mui/material";

interface RequestRefundDialogProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  amountPaid: number;
  testName?: string;
  onSubmit: (reason: string) => void;
  isSaving?: boolean;
}

const RequestRefundDialog: React.FC<RequestRefundDialogProps> = ({
  isOpen,
  onOpenChange,
  amountPaid,
  testName,
  onSubmit,
  isSaving,
}) => {
  const [reason, setReason] = useState("");

  useEffect(() => {
    if (isOpen) {
      setReason("");
    }
  }, [isOpen]);

  const handleSubmit = () => {
    onSubmit(reason.trim());
  };

  return (
    <Dialog open={isOpen} onClose={() => onOpenChange(false)} maxWidth="sm" fullWidth>
      <DialogTitle>طلب استرجاع{testName ? ` — ${testName}` : ""}</DialogTitle>
      <DialogContent>
        <DialogContentText sx={{ mb: 2 }}>
          سيتم إرسال طلب استرجاع بمبلغ $
          {amountPaid.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} لمراجعته
          واعتماده. لن يتم خصم المبلغ إلا بعد الاعتماد.
        </DialogContentText>
        <TextField
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="سبب الاسترجاع (اختياري)..."
          multiline
          rows={4}
          fullWidth
        />
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button variant="outlined" onClick={() => onOpenChange(false)} disabled={isSaving}>
          إلغاء
        </Button>
        <Button
          variant="contained"
          onClick={handleSubmit}
          disabled={isSaving}
          startIcon={isSaving ? <CircularProgress size={16} /> : null}
        >
          إرسال الطلب
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default RequestRefundDialog;
