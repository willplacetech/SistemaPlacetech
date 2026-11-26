import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import pb from '@/lib/pocketbaseClient.js';
import StatusBadge from '@/components/StatusBadge.jsx';
import BillingSection from '@/components/BillingSection.jsx';
import PaymentInstallmentsSection from '@/components/PaymentInstallmentsSection.jsx';
import EditTrackingModal from '@/components/EditTrackingModal.jsx';
import ClientInfoCard from '@/components/ClientInfoCard.jsx';
import CancelOrderDialog from '@/components/CancelOrderDialog.jsx';
import ApproveCompraDialog from '@/components/ApproveCompraDialog.jsx';
import { ShoppingCart, Calendar, Receipt, AlertCircle, Truck, Pencil, Save, X, Loader2, StickyNote, CreditCard, Ban, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';

const ViewOrderModal = ({ open, onOpenChange, pedidoId, compra, onApproveSuccess }) => {
  const [pedido, setPedido] = useState(null);
  const [items, setItems] = useState([]);
  const [faturamentos, setFaturamentos] = useState([]);
  const [parcelas, setParcelas] = useState([]);
  
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [trackingModalOpen, setTrackingModalOpen] = useState(false);
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [approveDialogOpen, setApproveDialogOpen] = useState(false);

  // Inline tracking edit state
  const [isEditingTracking, setIsEditingTracking] = useState(false);
  const [trackingInputValue, setTrackingInputValue] = useState('');
  const [isSavingTracking, setIsSavingTracking] = useState(false);

  useEffect(() => {
    if (open && pedidoId) {
      fetchOrderDetails();
    } else {
      if (!open) {
        setPedido(null);
        setItems([]);
        setFaturamentos([]);
        setParcelas([]);
        setError(null);
        setTrackingModalOpen(false);
        setIsEditingTracking(false);
        setTrackingInputValue('');
      }
    }
  }, [open, pedidoId]);

  const fetchOrderDetails = async () => {
    setLoading(true);
    setError(null);
    setIsEditingTracking(false);
    try {
      const [fetchedPedido, fetchedItems, fetchedFaturamentos, fetchedParcelas] = await Promise.all([
        pb.collection('pedidos').getOne(pedidoId, { $autoCancel: false }),
        pb.collection('itens_pedido').getFullList({
          filter: `pedido_id="${pedidoId}"`,
          $autoCancel: false
        }),
        pb.collection('faturamentos').getList(1, 50, {
          filter: `pedido_id="${pedidoId}"`,
          sort: '-created',
          $autoCancel: false
        }),
        pb.collection('parcelas').getList(1, 50, {
          filter: `pedido_id="${pedidoId}"`,
          sort: 'numero_parcela',
          $autoCancel: false
        })
      ]);

      setPedido(fetchedPedido);
      setItems(fetchedItems);
      setFaturamentos(fetchedFaturamentos.items || []);
      setParcelas(fetchedParcelas.items || []);
    } catch (err) {
      console.error('Error fetching order details:', err);
      setError('Não foi possível carregar os detalhes do pedido.');
    } finally {
      setLoading(false);
    }
  };

  const calcularTotal = () => {
    return items.reduce((total, item) => {
      return total + (item.quantidade * item.preco_venda_revenda);
    }, 0);
  };

  const calcularTotalComFrete = () => {
    const totalItems = calcularTotal();
    const frete = faturamentos.length > 0 ? (faturamentos[0].frete || 0) : 0;
    return totalItems + frete;
  };

  const handleSaveTracking = async () => {
    if (!faturamentos.length) return;
    
    setIsSavingTracking(true);
    try {
      const faturamentoId = faturamentos[0].id;
      const updated = await pb.collection('faturamentos').update(faturamentoId, {
        rastreamento: trackingInputValue.trim()
      }, { $autoCancel: false });

      setFaturamentos((prev) => [updated, ...prev.slice(1)]);
      toast.success('Rastreamento atualizado com sucesso!');
      setIsEditingTracking(false);
    } catch (err) {
      console.error('Erro ao atualizar rastreamento:', err);
      toast.error('Erro ao atualizar código de rastreamento.');
    } finally {
      setIsSavingTracking(false);
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={(val) => {
        if (!isSavingTracking) onOpenChange(val);
      }}>
        <DialogContent className="max-w-4xl max-h-[85vh] overflow-y-auto rounded-2xl">
          <DialogHeader className="pb-4 border-b">
            <div className="flex items-center justify-between pr-8">
              <DialogTitle className="text-2xl font-bold flex items-center gap-2">
                <ShoppingCart className="h-6 w-6 text-primary" />
                {loading ? <Skeleton className="h-8 w-40" /> : `Pedido #${pedido?.numero_pedido}`}
              </DialogTitle>
              {!loading && pedido && <StatusBadge status={pedido.status} type="pedido" />}
            </div>
            <DialogDescription>
              Detalhes da ordem de compra, faturamento e contas a receber.
            </DialogDescription>
          </DialogHeader>

          {loading ? (
            <div className="space-y-6 py-4">
              <Skeleton className="h-10 w-full max-w-sm rounded-lg" />
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Skeleton className="h-24 w-full rounded-xl" />
                <Skeleton className="h-24 w-full rounded-xl" />
              </div>
              <div className="space-y-3">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            </div>
          ) : error ? (
            <div className="py-12 flex flex-col items-center justify-center text-center space-y-4">
              <div className="w-16 h-16 bg-destructive/10 rounded-full flex items-center justify-center text-destructive">
                <AlertCircle className="h-8 w-8" />
              </div>
              <p className="text-muted-foreground">{error}</p>
              <Button variant="outline" onClick={() => onOpenChange(false)}>Fechar</Button>
            </div>
          ) : pedido ? (
            <Tabs defaultValue="pedido" className="w-full mt-4">
              <TabsList className="grid w-full grid-cols-3 mb-6">
                <TabsTrigger value="pedido">Pedido</TabsTrigger>
                <TabsTrigger value="faturamento">Faturamento</TabsTrigger>
                <TabsTrigger value="contas">Contas a Receber</TabsTrigger>
              </TabsList>

              <TabsContent value="pedido" className="space-y-6 mt-0">
                <ClientInfoCard clienteName={pedido.cliente} variant="card" />

                {pedido.status === 'Cancelado' && (
                  <div className="flex items-start gap-3 p-4 rounded-xl bg-red-50 border border-red-200">
                    <Ban className="h-5 w-5 text-red-600 mt-0.5 shrink-0" />
                    <div className="flex-1">
                      <p className="text-sm font-semibold text-red-800">Pedido Cancelado</p>
                      <p className="text-sm text-red-900 mt-1">
                        <span className="font-medium">Motivo:</span> {pedido.motivo_cancelamento || 'Não informado'}
                      </p>
                      <p className="text-sm text-red-900">
                        <span className="font-medium">Prejuízo:</span>{' '}
                        {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(pedido.prejuizo || 0)}
                      </p>
                      <p className="text-xs text-red-700 mt-1">
                        Cancelado em{' '}
                        {pedido.data_cancelamento
                          ? new Date(`${String(pedido.data_cancelamento).split(' ')[0]}T00:00:00`).toLocaleDateString('pt-BR')
                          : '-'}
                        {pedido.cancelado_por ? ` por ${pedido.cancelado_por}` : ''}
                      </p>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-3">
                    <div className="flex items-start gap-3 p-4 rounded-xl bg-muted/40 border border-border/50">
                      <Calendar className="h-5 w-5 text-muted-foreground mt-0.5" />
                      <div>
                        <p className="text-sm font-medium text-muted-foreground">Data de Criação</p>
                        <p className="text-base font-semibold text-foreground">
                          {new Date(pedido.data_criacao || pedido.created).toLocaleDateString('pt-BR')}
                        </p>
                      </div>
                    </div>
                    
                    <div className="flex items-start gap-3 p-4 rounded-xl bg-muted/40 border border-border/50">
                      <Truck className="h-5 w-5 text-muted-foreground mt-0.5" />
                      <div className="flex-1">
                        <p className="text-sm font-medium text-muted-foreground">Rastreamento</p>
                        {faturamentos.length > 0 ? (
                          isEditingTracking ? (
                            <div className="flex items-center gap-2 mt-1.5">
                              <Input
                                value={trackingInputValue}
                                onChange={(e) => setTrackingInputValue(e.target.value)}
                                className="h-8 text-sm"
                                placeholder="BR123456789"
                                autoFocus
                                disabled={isSavingTracking}
                              />
                              <Button 
                                size="icon" 
                                className="h-8 w-8 shrink-0" 
                                onClick={handleSaveTracking} 
                                disabled={isSavingTracking}
                              >
                                {isSavingTracking ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                              </Button>
                              <Button 
                                size="icon" 
                                variant="ghost" 
                                className="h-8 w-8 shrink-0 text-muted-foreground" 
                                onClick={() => setIsEditingTracking(false)} 
                                disabled={isSavingTracking}
                              >
                                <X className="h-4 w-4" />
                              </Button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2 mt-0.5">
                              <p className="text-base font-semibold text-foreground">
                                {faturamentos[0].rastreamento || <span className="italic text-muted-foreground text-sm font-normal">Não informado</span>}
                              </p>
                              <Button 
                                variant="ghost" 
                                size="icon" 
                                className="h-6 w-6 text-muted-foreground hover:text-foreground shrink-0" 
                                onClick={() => { 
                                  setTrackingInputValue(faturamentos[0].rastreamento || ''); 
                                  setIsEditingTracking(true); 
                                }}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          )
                        ) : (
                          <p className="text-sm font-normal italic text-muted-foreground mt-0.5">
                            Pedido ainda não faturado.
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-4 rounded-xl bg-primary/5 border border-primary/20 flex flex-col justify-center">
                      <p className="text-xs font-semibold text-primary/80 uppercase tracking-wider mb-1">Imposto PT</p>
                      <p className="text-lg font-bold text-primary">R$ {(pedido.imposto_placetech || 0).toFixed(2)}</p>
                    </div>
                    <div className="p-4 rounded-xl bg-secondary/5 border border-secondary/20 flex flex-col justify-center">
                      <p className="text-xs font-semibold text-secondary/80 uppercase tracking-wider mb-1">Imposto MT</p>
                      <p className="text-lg font-bold text-secondary">R$ {(pedido.imposto_mactec || 0).toFixed(2)}</p>
                    </div>
                  </div>
                </div>

                <div>
                  <h3 className="font-semibold text-lg mb-4 flex items-center gap-2">
                    <Receipt className="h-5 w-5 text-muted-foreground" />
                    Itens do Pedido
                  </h3>
                  
                  <div className="border rounded-xl overflow-hidden bg-card">
                    <Table>
                      <TableHeader className="bg-muted/50">
                        <TableRow>
                          <TableHead>Produto</TableHead>
                          <TableHead className="text-right">Qtd</TableHead>
                          <TableHead className="text-right">Custo</TableHead>
                          <TableHead className="text-right">Venda Loja</TableHead>
                          <TableHead className="text-right">Venda Revenda</TableHead>
                          <TableHead className="text-right">Subtotal</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {items.length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                              Nenhum item encontrado neste pedido.
                            </TableCell>
                          </TableRow>
                        ) : (
                          items.map((item) => (
                            <TableRow key={item.id} className="hover:bg-muted/30">
                              <TableCell className="font-medium">{item.produto}</TableCell>
                              <TableCell className="text-right">{item.quantidade}</TableCell>
                              <TableCell className="text-right">
                                {Number(item.preco_custo) > 0 ? (
                                  <span className="text-muted-foreground">R$ {item.preco_custo.toFixed(2)}</span>
                                ) : (
                                  <span className="text-amber-600 font-medium text-xs">Sem custo</span>
                                )}
                              </TableCell>
                              <TableCell className="text-right text-muted-foreground">
                                R$ {item.preco_venda_loja.toFixed(2)}
                              </TableCell>
                              <TableCell className="text-right text-muted-foreground">
                                R$ {item.preco_venda_revenda.toFixed(2)}
                              </TableCell>
                              <TableCell className="text-right font-medium">
                                R$ {(item.quantidade * item.preco_venda_revenda).toFixed(2)}
                              </TableCell>
                            </TableRow>
                          ))
                        )}
                      </TableBody>
                    </Table>
                    
                    {items.length > 0 && (
                      <div className="bg-muted/30 p-4 border-t flex justify-end items-center gap-4">
                        <span className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
                          Valor Total do Pedido:
                        </span>
                        <span className="text-2xl font-bold text-foreground">
                          R$ {calcularTotal().toFixed(2)}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </TabsContent>

              {pedido.condicao_pagamento && pedido.condicao_pagamento.trim() !== '' && (
                <div className="flex items-start gap-3 p-4 rounded-xl bg-blue-50 border border-blue-200">
                  <CreditCard className="h-5 w-5 text-blue-600 mt-0.5 shrink-0" />
                  <div className="flex-1">
                    <p className="text-sm font-medium text-blue-800">Condição de Pagamento</p>
                    <p className="text-sm text-blue-900 mt-1 whitespace-pre-wrap">{pedido.condicao_pagamento}</p>
                  </div>
                </div>
              )}

              {pedido.observacoes && pedido.observacoes.trim() !== '' && (
                <div className="flex items-start gap-3 p-4 rounded-xl bg-amber-50 border border-amber-200">
                  <StickyNote className="h-5 w-5 text-amber-600 mt-0.5 shrink-0" />
                  <div className="flex-1">
                    <p className="text-sm font-medium text-amber-800">Informações Adicionais</p>
                    <p className="text-sm text-amber-900 mt-1 whitespace-pre-wrap">{pedido.observacoes}</p>
                  </div>
                </div>
              )}

              <TabsContent value="faturamento" className="mt-0">
                <div className="space-y-6">
                  {faturamentos.length > 0 && (
                    <div className="flex items-center justify-between p-4 bg-muted/40 rounded-xl border border-border">
                      <div className="flex items-center gap-3">
                        <div className="p-2 bg-background rounded-lg border border-border/50">
                          <Truck className="h-5 w-5 text-muted-foreground" />
                        </div>
                        <div>
                          <p className="text-sm font-medium text-muted-foreground">Código de Rastreamento</p>
                          <p className="text-base font-semibold text-foreground">
                            {faturamentos[0].rastreamento || <span className="italic text-muted-foreground text-sm font-normal">Não informado</span>}
                          </p>
                        </div>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setTrackingModalOpen(true)}
                        className="shadow-sm"
                      >
                        <Pencil className="h-4 w-4 mr-2" />
                        Editar Rastreio
                      </Button>
                    </div>
                  )}
                  {faturamentos.length > 0 ? (
                    <BillingSection 
                      faturamento={faturamentos[0]} 
                      pedido={pedido} 
                      totalAmount={calcularTotalComFrete()} 
                    />
                  ) : (
                    <div className="py-8 text-center border rounded-xl border-dashed">
                      <p className="text-muted-foreground">Este pedido ainda não foi faturado.</p>
                    </div>
                  )}
                </div>
              </TabsContent>

              <TabsContent value="contas" className="mt-0">
                <PaymentInstallmentsSection parcelas={parcelas} />
              </TabsContent>
            </Tabs>
          ) : null}

          <div className="flex justify-end gap-2 pt-4 border-t mt-2">
            {!loading && pedido && pedido.status !== 'Cancelado' && (
              <Button
                variant="destructive"
                onClick={() => setCancelDialogOpen(true)}
                className="btn-action mr-auto"
              >
                <Ban className="h-4 w-4 mr-2" />
                Cancelar Pedido
              </Button>
            )}
            {!loading && compra && compra.status === 'Pendente' && pedido && pedido.status === 'Aguardando Compra' && (
              <Button
                onClick={() => setApproveDialogOpen(true)}
                className="btn-action bg-primary text-primary-foreground hover:bg-primary/90"
              >
                <CheckCircle2 className="h-4 w-4 mr-2" />
                Aprovar Compra
              </Button>
            )}
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Fechar
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <ApproveCompraDialog
        open={approveDialogOpen}
        onOpenChange={setApproveDialogOpen}
        compra={compra}
        onSuccess={async () => {
          await fetchOrderDetails();
          if (onApproveSuccess) onApproveSuccess();
        }}
      />

      <EditTrackingModal
        open={trackingModalOpen}
        onOpenChange={setTrackingModalOpen}
        faturamento={faturamentos[0]}
        onSuccess={fetchOrderDetails}
      />

      <CancelOrderDialog
        open={cancelDialogOpen}
        onOpenChange={setCancelDialogOpen}
        pedido={pedido}
        onSuccess={fetchOrderDetails}
      />
    </>
  );
};

export default ViewOrderModal;