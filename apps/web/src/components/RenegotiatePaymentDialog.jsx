import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import pb from '@/lib/pocketbaseClient.js';
import { toast } from 'sonner';
import { CalendarClock, Calendar, FileText } from 'lucide-react';

const getSafeDateIso = (dateStr) => {
  if (!dateStr) return '';
  return dateStr.split('T')[0].split(' ')[0];
};

const displaySafeDate = (dateStr) => {
  const safeStr = getSafeDateIso(dateStr);
  if (!safeStr) return '-';
  const parts = safeStr.split('-');
  if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
  return safeStr;
};

const RenegotiatePaymentDialog = ({ open, onOpenChange, parcela, onSuccess }) => {
  const [newDate, setNewDate] = useState('');
  const [motivo, setMotivo] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (open && parcela) {
      setNewDate(getSafeDateIso(parcela.data_vencimento));
      setMotivo('');
    }
  }, [open, parcela]);

  if (!parcela) return null;

  const handleConfirm = async () => {
    if (!newDate) {
      toast.error('Por favor, selecione a nova data de vencimento.');
      return;
    }

    setIsSubmitting(true);
    try {
      // Use 12:00:00.000Z to avoid timezone boundary shifts when saving
      const formattedNewDate = `${newDate} 12:00:00.000Z`;
      
      // 1. Update parcela due date
      await pb.collection('parcelas').update(parcela.id, {
        data_vencimento: formattedNewDate
      }, { $autoCancel: false });

      // 2. Create Renegotiation record
      await pb.collection('renegociacoes').create({
        parcela_id: parcela.id,
        data_anterior: parcela.data_vencimento,
        data_nova: formattedNewDate,
        motivo: motivo || 'Renegociação de data'
      }, { $autoCancel: false });

      toast.success('Data de vencimento renegociada com sucesso!');
      if (onSuccess) onSuccess();
      onOpenChange(false);
    } catch (error) {
      console.error('Error renegotiating payment:', error);
      toast.error('Erro ao renegociar a parcela. Tente novamente.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="text-xl flex items-center gap-2">
            <CalendarClock className="h-5 w-5 text-blue-500" />
            Renegociar Vencimento
          </DialogTitle>
          <DialogDescription>
            Altere a data de vencimento desta parcela. O histórico de renegociação será salvo no sistema.
          </DialogDescription>
        </DialogHeader>

        <div className="py-4 space-y-4">
          <Card className="bg-muted/30 border-border shadow-sm">
            <CardContent className="p-4 space-y-4">
              <div className="flex items-center justify-between border-b pb-3">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <FileText className="h-4 w-4" />
                  <span className="text-sm font-medium">Parcela</span>
                </div>
                <span className="font-bold text-foreground">{parcela.numero_parcela}ª</span>
              </div>

              <div className="flex items-center justify-between border-b pb-3">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Calendar className="h-4 w-4" />
                  <span className="text-sm font-medium">Vencimento Atual</span>
                </div>
                <span className="font-medium text-foreground">
                  {displaySafeDate(parcela.data_vencimento)}
                </span>
              </div>

              <div className="space-y-2 pt-2">
                <Label htmlFor="new-date" className="text-sm font-medium">Nova Data de Vencimento</Label>
                <Input
                  id="new-date"
                  type="date"
                  value={newDate}
                  onChange={(e) => setNewDate(e.target.value)}
                  className="text-foreground bg-background"
                />
              </div>

              <div className="space-y-2 pt-2">
                <Label htmlFor="motivo" className="text-sm font-medium">Motivo da Renegociação (Opcional)</Label>
                <Input
                  id="motivo"
                  type="text"
                  placeholder="Ex: Cliente solicitou extensão de prazo"
                  value={motivo}
                  onChange={(e) => setMotivo(e.target.value)}
                  className="text-foreground bg-background"
                />
              </div>
            </CardContent>
          </Card>
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isSubmitting}
            className="transition-all duration-200"
          >
            Cancelar
          </Button>
          <Button
            onClick={handleConfirm}
            disabled={isSubmitting}
            className="bg-blue-500 hover:bg-blue-600 text-white transition-all duration-200 active:scale-[0.98]"
          >
            {isSubmitting ? 'Salvando...' : 'Confirmar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default RenegotiatePaymentDialog;