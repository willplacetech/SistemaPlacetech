import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import pb from '@/lib/pocketbaseClient.js';
import { toast } from 'sonner';
import { CheckCircle2, AlertTriangle, StickyNote, CreditCard } from 'lucide-react';
import ClientInfoCard from '@/components/ClientInfoCard.jsx';

const ApproveCompraDialog = ({ open, onOpenChange, compra, onSuccess }) => {
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState([]);
  const [costPrices, setCostPrices] = useState({});
  const [fetchingItems, setFetchingItems] = useState(false);

  useEffect(() => {
    if (open && compra?.pedido_id) {
      fetchItems();
    } else if (!open) {
      setItems([]);
      setCostPrices({});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, compra]);

  const fetchItems = async () => {
    setFetchingItems(true);
    try {
      const records = await pb.collection('itens_pedido').getFullList({
        filter: `pedido_id="${compra.pedido_id}"`,
        $autoCancel: false
      });
      setItems(records);
      // Pré-preenche todos os campos com o preço de custo atual (se houver)
      const init = {};
      records.forEach((it) => {
        const hasCost = Number(it.preco_custo) > 0;
        init[it.id] = hasCost ? String(it.preco_custo) : '';
      });
      setCostPrices(init);
    } catch (error) {
      console.error('Erro ao carregar itens:', error);
      toast.error('Erro ao carregar itens do pedido.');
    } finally {
      setFetchingItems(false);
    }
  };

  const handleCostChange = (id, value) => {
    setCostPrices((prev) => ({ ...prev, [id]: value }));
  };

  // Itens sem custo válido (vazio, zero ou negativo)
  const itemsWithoutCost = items.filter((it) => {
    const val = costPrices[it.id];
    return val === '' || val === undefined || val === null || Number(val) <= 0;
  });

  const handleApprove = async () => {
    if (!compra) return;

    // Validação: todos os produtos devem ter preço de custo preenchido e positivo
    if (itemsWithoutCost.length > 0) {
      toast.error(
        `Informe o preço de custo de todos os produtos (${itemsWithoutCost.length} pendente(s)) antes de aprovar a compra.`
      );
      return;
    }

    setLoading(true);
    console.log('Iniciando aprovação da compra:', compra.id, 'Pedido ID:', compra.pedido_id);

    try {
      // 1. Salva os preços de custo de TODOS os itens (alterados ou não)
      for (const it of items) {
        await pb.collection('itens_pedido').update(
          it.id,
          { preco_custo: Number(costPrices[it.id]) },
          { $autoCancel: false, requestKey: `update-custo-${it.id}` }
        );
      }

      // 2. Atualiza o status da compra para Confirmada
      await pb.collection('compras').update(
        compra.id,
        {
          status: 'Confirmada',
          data_confirmacao: new Date().toISOString().split('T')[0]
        },
        { $autoCancel: false }
      );

      // 3. Atualiza o status do pedido relacionado para 'Compra Confirmada'
      if (compra.pedido_id) {
        await pb.collection('pedidos').update(
          compra.pedido_id,
          { status: 'Compra Confirmada' },
          { $autoCancel: false }
        );
        console.log('Status do pedido atualizado para Compra Confirmada:', compra.pedido_id);
      }

      toast.success('Compra aprovada com sucesso!');
      onSuccess();
      onOpenChange(false);
    } catch (error) {
      console.error('Erro ao aprovar compra:', error);
      toast.error('Erro ao aprovar a compra. Tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  const pedido = compra?.expand?.pedido_id;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg rounded-2xl transition-all duration-300 max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl">
            <CheckCircle2 className="h-6 w-6 text-primary" />
            Confirmar Aprovação
          </DialogTitle>
          <DialogDescription className="text-base mt-2">
            Revise e ajuste o preço de custo de todos os produtos antes de aprovar a compra. Todos os campos devem estar preenchidos.
          </DialogDescription>
        </DialogHeader>

        {compra && (
          <div className="bg-muted/50 p-4 rounded-xl space-y-3 my-4 border border-border/50">
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground">Número do Pedido:</span>
              <span className="font-medium text-foreground">{pedido?.numero_pedido || 'N/A'}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground">Vendedor:</span>
              <span className="font-medium text-foreground">{pedido?.vendedor || '-'}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground">Data de Criação:</span>
              <span className="font-medium text-foreground">
                {new Date(compra.created).toLocaleDateString('pt-BR')}
              </span>
            </div>
            <div className="pt-2 border-t border-border/50">
              <ClientInfoCard clienteName={pedido?.cliente} variant="inline" />
            </div>
            {pedido?.condicao_pagamento && pedido.condicao_pagamento.trim() !== '' && (
              <div className="flex items-start gap-2 pt-2 border-t border-border/50">
                <CreditCard className="h-4 w-4 text-blue-600 mt-0.5 shrink-0" />
                <div className="flex-1">
                  <p className="text-sm text-muted-foreground">Condição de Pagamento:</p>
                  <p className="text-sm text-foreground mt-0.5 whitespace-pre-wrap">{pedido.condicao_pagamento}</p>
                </div>
              </div>
            )}

            {pedido?.observacoes && pedido.observacoes.trim() !== '' && (
              <div className="flex items-start gap-2 pt-2 border-t border-border/50">
                <StickyNote className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" />
                <div className="flex-1">
                  <p className="text-sm text-muted-foreground">Informações Adicionais:</p>
                  <p className="text-sm text-foreground mt-0.5 whitespace-pre-wrap">{pedido.observacoes}</p>
                </div>
              </div>
            )}
          </div>
        )}

        {fetchingItems ? (
          <div className="space-y-3 py-2">
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
          </div>
        ) : items.length > 0 ? (
          <div className="space-y-3 my-2">
            {itemsWithoutCost.length > 0 && (
              <div className="flex items-start gap-2 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800">
                <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold">Preço de custo pendente</p>
                  <p className="text-sm mt-0.5">
                    {itemsWithoutCost.length} produto(s) sem preço de custo. Informe o preço de custo de cada um antes de aprovar a compra.
                  </p>
                </div>
              </div>
            )}

            <div className="border rounded-xl overflow-hidden">
              <Table>
                <TableHeader className="bg-muted/50">
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="font-semibold">Produto</TableHead>
                    <TableHead className="font-semibold text-right">Qtd</TableHead>
                    <TableHead className="font-semibold text-right">Preço Custo (R$)</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((it) => {
                    const val = costPrices[it.id];
                    const empty = val === '' || val === undefined || val === null || Number(val) <= 0;
                    return (
                      <TableRow key={it.id} className="hover:bg-muted/30">
                        <TableCell className="font-medium">{it.produto}</TableCell>
                        <TableCell className="text-right text-muted-foreground">{it.quantidade}</TableCell>
                        <TableCell className="text-right">
                          <Input
                            type="number"
                            min="0"
                            step="0.01"
                            value={costPrices[it.id] ?? ''}
                            onChange={(e) => handleCostChange(it.id, e.target.value)}
                            placeholder="0,00"
                            className={`h-9 w-28 ml-auto bg-background ${empty ? 'input-error' : ''}`}
                            disabled={loading}
                          />
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </div>
        ) : (
          <div className="text-center py-6 text-muted-foreground text-sm">
            Nenhum item encontrado neste pedido.
          </div>
        )}

        <DialogFooter className="flex gap-3 sm:justify-end mt-2">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={loading}
            className="btn-action text-muted-foreground"
          >
            Cancelar
          </Button>
          <Button
            onClick={handleApprove}
            disabled={loading || fetchingItems || items.length === 0}
            className="btn-action bg-primary text-primary-foreground hover:bg-primary/90"
          >
            {loading ? 'Aprovando...' : 'Confirmar Aprovação'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default ApproveCompraDialog;
