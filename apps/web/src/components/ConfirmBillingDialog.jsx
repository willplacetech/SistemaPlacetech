import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Card, CardContent } from '@/components/ui/card';
import ClientInfoCard from '@/components/ClientInfoCard.jsx';
import { CreditCard } from 'lucide-react';

// Safe date parser to avoid timezone shifts
const displaySafeDate = (dateStr) => {
  if (!dateStr) return '-';
  const parts = dateStr.split('T')[0].split(' ')[0].split('-');
  if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
  return dateStr;
};

const ConfirmBillingDialog = ({ open, onOpenChange, onConfirm, data, isSubmitting }) => {
  if (!data || !data.pedido || !data.paymentData) return null;

  const { pedido, totalAmount, finalTotal, desconto, acrescimo, paymentData } = data;
  const valorOriginal = typeof totalAmount === 'number' ? totalAmount : (finalTotal ?? 0);
  const valorFinal = typeof finalTotal === 'number' ? finalTotal : valorOriginal;
  const desc = desconto || 0;
  const acr = acrescimo || 0;
  const fmt = (v) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v || 0);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl">Confirmar Faturamento</DialogTitle>
          <DialogDescription>
            Revise os dados abaixo antes de confirmar o faturamento do pedido.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
          <div className="grid grid-cols-2 gap-4">
            <Card className="bg-muted/30 border-border shadow-sm">
              <CardContent className="p-4">
                <p className="text-sm text-muted-foreground mb-1">Pedido</p>
                <p className="font-semibold text-lg">#{pedido.numero_pedido}</p>
                <div className="mt-3 border-t pt-3">
                  <ClientInfoCard clienteName={pedido.cliente} variant="inline" />
                </div>
                {pedido.condicao_pagamento && pedido.condicao_pagamento.trim() !== '' && (
                  <div className="mt-3 border-t pt-3 flex items-start gap-2">
                    <CreditCard className="h-4 w-4 text-blue-600 mt-0.5 shrink-0" />
                    <div className="flex-1">
                      <p className="text-sm text-muted-foreground">Condição de Pagamento</p>
                      <p className="text-sm font-medium whitespace-pre-wrap">{pedido.condicao_pagamento}</p>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
            <Card className="bg-primary/5 border-primary/20 shadow-sm">
              <CardContent className="p-4">
                <p className="text-sm text-muted-foreground mb-1">Total a Faturar</p>
                <p className="font-bold text-2xl text-primary">{fmt(valorFinal)}</p>
                {(desc > 0 || acr > 0) && (
                  <div className="mt-3 space-y-1 text-sm border-t pt-3">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Valor dos Produtos</span>
                      <span className="font-medium">{fmt(valorOriginal)}</span>
                    </div>
                    {desc > 0 && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Desconto</span>
                        <span className="font-medium text-green-700">- {fmt(desc)}</span>
                      </div>
                    )}
                    {acr > 0 && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Acréscimo</span>
                        <span className="font-medium text-amber-700">+ {fmt(acr)}</span>
                      </div>
                    )}
                  </div>
                )}
                <p className="text-sm mt-2 text-muted-foreground">Condição</p>
                <p className="font-medium">{paymentData.type} ({paymentData.installments.length}x)</p>
              </CardContent>
            </Card>
          </div>

          <div>
            <h4 className="font-semibold mb-3">Previsão de Parcelas</h4>
            <div className="border rounded-md overflow-hidden">
              <Table>
                <TableHeader className="bg-muted/50">
                  <TableRow>
                    <TableHead className="w-[100px]">Parcela</TableHead>
                    <TableHead>Vencimento</TableHead>
                    <TableHead className="text-right">Valor</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paymentData.installments.map((inst) => (
                    <TableRow key={inst.id || inst.numero_parcela}>
                      <TableCell className="font-medium">{inst.numero_parcela}ª</TableCell>
                      <TableCell>
                        {displaySafeDate(inst.data_vencimento)}
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(inst.valor)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isSubmitting}
          >
            Cancelar
          </Button>
          <Button
            variant="destructive"
            onClick={onConfirm}
            disabled={isSubmitting}
            className="bg-primary hover:bg-primary/90 text-primary-foreground"
          >
            {isSubmitting ? 'Processando...' : 'Confirmar Faturamento'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default ConfirmBillingDialog;