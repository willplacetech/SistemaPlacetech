import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import pb from '@/lib/pocketbaseClient.js';
import { calculateCommission } from '@/lib/calculateCommission.js';
import { toast } from 'sonner';
import { DollarSign, User, Calendar, FileText } from 'lucide-react';

const ConfirmPaymentDialog = ({ open, onOpenChange, parcela, onSuccess }) => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [dataRecebimento, setDataRecebimento] = useState('');

  // Reset the date field each time the dialog opens for a new parcela
  React.useEffect(() => {
    if (open) {
      setDataRecebimento(new Date().toISOString().split('T')[0]);
    }
  }, [open, parcela]);

  if (!parcela) return null;

  const handleConfirm = async () => {
    if (!dataRecebimento) {
      toast.error('Informe a data do recebimento');
      return;
    }
    setIsSubmitting(true);
    try {
      // 1. Update parcela status with the real receipt date informed by the user
      await pb.collection('parcelas').update(parcela.id, {
        status_pagamento: 'Recebido',
        data_recebimento: dataRecebimento
      }, { $autoCancel: false });

      // 2. Create Contas a Pagar record
      const pedidoId = parcela.pedido_id;
      
      // Check if contas_a_pagar already exists for this pedido to avoid duplicates
      const existingContas = await pb.collection('contas_a_pagar').getList(1, 1, {
        filter: `pedido_id="${pedidoId}"`,
        $autoCancel: false
      });

      if (existingContas.items.length === 0) {
        const pedido = await pb.collection('pedidos').getOne(pedidoId, { $autoCancel: false });
        const itens = await pb.collection('itens_pedido').getFullList({
          filter: `pedido_id="${pedidoId}"`,
          $autoCancel: false
        });

        let totalComissao = 0;
        itens.forEach(item => {
          const { comissao } = calculateCommission(item.preco_venda_revenda, item.preco_venda_loja);
          totalComissao += (comissao * item.quantidade);
        });

        await pb.collection('contas_a_pagar').create({
          pedido_id: pedidoId,
          numero_pedido: pedido.numero_pedido,
          cliente: pedido.cliente,
          data_pedido: pedido.data_criacao || pedido.created,
          valor_total_comissao: totalComissao,
          status_pagamento: 'Pendente',
          data_pagamento: null
        }, { $autoCancel: false });
      }

      toast.success('Parcela recebida e comissão gerada com sucesso!');
      if (onSuccess) onSuccess();
      onOpenChange(false);
    } catch (error) {
      console.error('Error confirming payment:', error);
      toast.error('Erro ao dar baixa na parcela');
    } finally {
      setIsSubmitting(false);
    }
  };

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value || 0);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="text-xl flex items-center gap-2">
            <DollarSign className="h-5 w-5 text-status-paid" />
            Confirmar Recebimento
          </DialogTitle>
          <DialogDescription>
            Verifique os dados da parcela antes de confirmar a baixa no sistema. Informe a data real em que o cliente efetuou o pagamento.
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
                  <User className="h-4 w-4" />
                  <span className="text-sm font-medium">Cliente</span>
                </div>
                <span className="font-medium text-foreground text-right max-w-[200px] truncate">
                  {parcela.expand?.pedido_id?.cliente || 'N/A'}
                </span>
              </div>

              <div className="flex items-center justify-between border-b pb-3">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Calendar className="h-4 w-4" />
                  <span className="text-sm font-medium">Vencimento</span>
                </div>
                <span className="font-medium text-foreground">
                  {new Date(parcela.data_vencimento).toLocaleDateString('pt-BR')}
                </span>
              </div>

              <div className="flex items-center justify-between border-b pb-3">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <DollarSign className="h-4 w-4" />
                  <span className="text-sm font-medium">Valor</span>
                </div>
                <span className="font-bold text-xl text-primary">
                  {formatCurrency(parcela.valor)}
                </span>
              </div>

              <div className="space-y-2 pt-1">
                <Label htmlFor="data_recebimento" className="text-sm font-medium">
                  Data do Recebimento <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="data_recebimento"
                  type="date"
                  value={dataRecebimento}
                  max={new Date().toISOString().split('T')[0]}
                  onChange={(e) => setDataRecebimento(e.target.value)}
                  className="bg-background"
                />
                <p className="text-xs text-muted-foreground">
                  Preenche com a data de hoje, mas pode ser alterada para o dia em que o cliente realmente pagou.
                </p>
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
            className="bg-status-paid hover:bg-status-paid/90 text-status-paid-foreground transition-all duration-200 active:scale-[0.98]"
          >
            {isSubmitting ? 'Processando...' : 'Dar Baixa'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default ConfirmPaymentDialog;