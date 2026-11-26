import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Save, X, Truck } from 'lucide-react';
import pb from '@/lib/pocketbaseClient.js';
import { toast } from 'sonner';

const EditFreteModal = ({ open, onOpenChange, faturamento, pedido, onSuccess }) => {
  const [frete, setFrete] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open && faturamento) {
      setFrete(String(faturamento.frete ?? 0));
    }
  }, [open, faturamento]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!faturamento) return;

    const value = parseFloat(String(frete).replace(',', '.'));
    if (Number.isNaN(value) || value < 0) {
      toast.error('Informe um valor de frete válido (maior ou igual a zero)');
      return;
    }

    setSaving(true);
    try {
      await pb.collection('faturamentos').update(faturamento.id, { frete: value }, { $autoCancel: false });
      toast.success('Frete atualizado com sucesso');
      if (onSuccess) onSuccess();
      onOpenChange(false);
    } catch (error) {
      console.error('Erro ao atualizar frete:', error);
      toast.error('Erro ao atualizar o valor do frete');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(val) => !saving && onOpenChange(val)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Truck className="h-5 w-5 text-primary" />
            Editar Frete
          </DialogTitle>
          <DialogDescription>
            Altere o valor do frete do pedido #{pedido?.numero_pedido || ''} (NFE {faturamento?.numero_nfe || 'N/A'}).
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSave} className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="freteValue">Valor do Frete (R$)</Label>
            <Input
              id="freteValue"
              type="number"
              step="0.01"
              min="0"
              value={frete}
              onChange={(e) => setFrete(e.target.value)}
              placeholder="0,00"
              autoFocus
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
              <X className="h-4 w-4 mr-2" />
              Cancelar
            </Button>
            <Button type="submit" disabled={saving}>
              <Save className="h-4 w-4 mr-2" />
              {saving ? 'Salvando...' : 'Salvar'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default EditFreteModal;
