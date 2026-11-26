import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import pb from '@/lib/pocketbaseClient.js';
import { toast } from 'sonner';
import { CalendarClock } from 'lucide-react';

const EditRecebimentoDateDialog = ({ open, onOpenChange, parcela, onSuccess }) => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [novaData, setNovaData] = useState('');

  React.useEffect(() => {
    if (open && parcela) {
      const safe = (parcela.data_recebimento || '').split('T')[0].split(' ')[0];
      setNovaData(safe || new Date().toISOString().split('T')[0]);
    }
  }, [open, parcela]);

  if (!parcela) return null;

  const handleSave = async () => {
    if (!novaData) {
      toast.error('Informe a data do recebimento');
      return;
    }
    setIsSubmitting(true);
    try {
      await pb.collection('parcelas').update(parcela.id, {
        data_recebimento: novaData
      }, { $autoCancel: false });
      toast.success('Data do recebimento atualizada com sucesso!');
      if (onSuccess) onSuccess();
      onOpenChange(false);
    } catch (error) {
      console.error('Error updating receipt date:', error);
      toast.error('Erro ao atualizar a data do recebimento');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="text-xl flex items-center gap-2">
            <CalendarClock className="h-5 w-5 text-primary" />
            Alterar Data do Recebimento
          </DialogTitle>
          <DialogDescription>
            Corrija a data real em que o cliente efetuou o pagamento desta parcela. O histórico de vencimento não é alterado.
          </DialogDescription>
        </DialogHeader>

        <div className="py-4 space-y-4">
          <div className="space-y-2">
            <Label htmlFor="nova_data_recebimento" className="text-sm font-medium">
              Data do Recebimento <span className="text-destructive">*</span>
            </Label>
            <Input
              id="nova_data_recebimento"
              type="date"
              value={novaData}
              onChange={(e) => setNovaData(e.target.value)}
              className="bg-background"
            />
          </div>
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
            onClick={handleSave}
            disabled={isSubmitting}
            className="bg-primary hover:bg-primary/90 text-primary-foreground transition-all duration-200 active:scale-[0.98]"
          >
            {isSubmitting ? 'Salvando...' : 'Salvar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default EditRecebimentoDateDialog;
