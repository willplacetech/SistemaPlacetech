import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import pb from '@/lib/pocketbaseClient.js';
import { useAuth } from '@/contexts/AuthContext.jsx';
import { AlertTriangle, Ban, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

const formatBRL = (value) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value || 0);

const CancelOrderDialog = ({ open, onOpenChange, pedido, onSuccess }) => {
  const { user } = useAuth();
  const [motivo, setMotivo] = useState('');
  const [motivoError, setMotivoError] = useState('');
  const [prejuizo, setPrejuizo] = useState('0');
  const [prejuizoError, setPrejuizoError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setMotivo('');
      setMotivoError('');
      setPrejuizo('0');
      setPrejuizoError('');
    }
  }, [open, pedido]);

  if (!pedido) return null;

  const handlePrejuizoChange = (e) => {
    const raw = e.target.value;
    if (raw === '' || /^\d+([.,]\d{0,2})?$/.test(raw)) {
      setPrejuizo(raw);
      setPrejuizoError('');
    }
  };

  const parseCurrency = (raw) => {
    if (raw === '' || raw === null || raw === undefined) return 0;
    const normalized = String(raw).replace(',', '.');
    const value = parseFloat(normalized);
    return isNaN(value) || value < 0 ? NaN : value;
  };

  const handleConfirm = async () => {
    if (pedido.status === 'Cancelado') {
      toast.error('Este pedido já está cancelado.');
      onOpenChange(false);
      return;
    }

    let valid = true;
    if (!motivo.trim()) {
      setMotivoError('Informe o motivo do cancelamento');
      valid = false;
    }
    const valorPrejuizo = parseCurrency(prejuizo);
    if (isNaN(valorPrejuizo)) {
      setPrejuizoError('Informe um valor válido em reais (use 0 se não houver prejuízo)');
      valid = false;
    }
    if (!valid) return;

    setSubmitting(true);
    try {
      const hoje = new Date().toISOString().split('T')[0];
      const canceladoPor = user?.name || user?.email || 'Usuário';

      // 1. Cancela o pedido (preserva o histórico com motivo e prejuízo)
      await pb.collection('pedidos').update(
        pedido.id,
        {
          status: 'Cancelado',
          motivo_cancelamento: motivo.trim(),
          prejuizo: valorPrejuizo,
          data_cancelamento: hoje,
          cancelado_por: canceladoPor,
        },
        { $autoCancel: false }
      );

      // 2. Cancela os faturamentos vinculados
      const faturamentos = await pb.collection('faturamentos').getFullList({
        filter: `pedido_id="${pedido.id}"`,
        $autoCancel: false,
      });
      for (const fat of faturamentos) {
        await pb.collection('faturamentos').update(fat.id, { cancelado: true }, { $autoCancel: false });
      }

      // 3. Cancela as parcelas (Contas a Receber)
      const parcelas = await pb.collection('parcelas').getFullList({
        filter: `pedido_id="${pedido.id}"`,
        $autoCancel: false,
      });
      for (const parc of parcelas) {
        await pb.collection('parcelas').update(parc.id, { status_pagamento: 'Cancelado' }, { $autoCancel: false });
      }

      // 4. Cancela os registros de compras
      const compras = await pb.collection('compras').getFullList({
        filter: `pedido_id="${pedido.id}"`,
        $autoCancel: false,
      });
      for (const compra of compras) {
        await pb.collection('compras').update(compra.id, { status: 'Cancelado' }, { $autoCancel: false });
      }

      // 5. Cancela as comissões (Contas a Pagar)
      const contas = await pb.collection('contas_a_pagar').getFullList({
        filter: `pedido_id="${pedido.id}"`,
        $autoCancel: false,
      });
      for (const conta of contas) {
        await pb.collection('contas_a_pagar').update(conta.id, { status_pagamento: 'Cancelado' }, { $autoCancel: false });
      }

      toast.success(
        `Pedido #${pedido.numero_pedido} cancelado com sucesso${valorPrejuizo > 0 ? ` — prejuízo de ${formatBRL(valorPrejuizo)} registrado` : ''}`
      );
      onOpenChange(false);
      if (onSuccess) onSuccess();
    } catch (error) {
      console.error('Erro ao cancelar pedido:', error);
      toast.error('Erro ao cancelar o pedido. Tente novamente.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(val) => { if (!submitting) onOpenChange(val); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-destructive">
            <Ban className="h-5 w-5" />
            Cancelar Pedido #{pedido.numero_pedido}
          </DialogTitle>
          <DialogDescription>
            Todo o fluxo do pedido será cancelado: faturamento, parcelas (Contas a Receber),
            compras e comissões vinculadas. O histórico é preservado e o pedido deixa de
            contar nas métricas de vendas e lucratividade.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <Label htmlFor="motivo_cancelamento" className={motivoError ? 'text-destructive font-medium' : 'font-medium'}>
              Motivo do Cancelamento *
            </Label>
            <Textarea
              id="motivo_cancelamento"
              value={motivo}
              onChange={(e) => {
                setMotivo(e.target.value);
                if (e.target.value.trim()) setMotivoError('');
              }}
              placeholder="Ex: cliente desistiu, problema com pagamento, devolução..."
              className={motivoError ? 'border-destructive focus-visible:ring-destructive' : ''}
              rows={3}
              autoFocus
            />
            {motivoError && <p className="text-sm text-destructive">{motivoError}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="prejuizo" className={prejuizoError ? 'text-destructive font-medium' : 'font-medium'}>
              Prejuízo (R$) *
            </Label>
            <Input
              id="prejuizo"
              type="text"
              inputMode="decimal"
              value={prejuizo}
              onChange={handlePrejuizoChange}
              placeholder="0,00"
              className={`tabular-nums-custom ${prejuizoError ? 'border-destructive focus-visible:ring-destructive' : ''}`}
            />
            {prejuizoError ? (
              <p className="text-sm text-destructive">{prejuizoError}</p>
            ) : (
              <p className="text-xs text-muted-foreground">
                Informe 0 se não houve prejuízo. Ex: 1500,50
              </p>
            )}
          </div>

          <div className="flex items-start gap-3 p-3 rounded-xl bg-destructive/5 border border-destructive/20">
            <AlertTriangle className="h-4 w-4 text-destructive mt-0.5 shrink-0" />
            <p className="text-xs text-muted-foreground">
              Esta ação não pode ser desfeita. O pedido ficará marcado como
              <span className="font-semibold text-destructive"> Cancelado</span> com o motivo,
              o prejuízo, a data e o usuário responsável registrados.
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>
            Cancelar
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={handleConfirm}
            disabled={submitting}
            className="btn-action"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Cancelando...
              </>
            ) : (
              <>
                <Ban className="h-4 w-4 mr-2" />
                Confirmar Cancelamento
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default CancelOrderDialog;
