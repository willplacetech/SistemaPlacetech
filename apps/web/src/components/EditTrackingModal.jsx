import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Save, X, Truck } from 'lucide-react';
import pb from '@/lib/pocketbaseClient.js';
import { toast } from 'sonner';

const EditTrackingModal = ({ open, onOpenChange, faturamento, onSuccess }) => {
  const [rastreamento, setRastreamento] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open && faturamento) {
      setRastreamento(faturamento.rastreamento || '');
    }
  }, [open, faturamento]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!faturamento) return;

    setSaving(true);
    try {
      await pb.collection('faturamentos').update(faturamento.id, {
        rastreamento: rastreamento.trim()
      }, { $autoCancel: false });

      toast.success('Rastreamento atualizado com sucesso');
      if (onSuccess) onSuccess();
      onOpenChange(false);
    } catch (error) {
      console.error('Erro ao atualizar rastreamento:', error);
      toast.error('Erro ao atualizar código de rastreamento');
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
            Editar Rastreamento
          </DialogTitle>
          <DialogDescription>
            Atualize o código de rastreamento do faturamento #{faturamento?.numero_nfe || 'N/A'}.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSave} className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="rastreamento">Código de Rastreamento</Label>
            <Input
              id="rastreamento"
              value={rastreamento}
              onChange={(e) => setRastreamento(e.target.value)}
              placeholder="Ex: BR123456789"
              className="text-foreground"
              autoFocus
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={saving}
            >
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

export default EditTrackingModal;