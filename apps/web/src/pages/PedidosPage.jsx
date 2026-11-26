import React, { useState, useEffect } from 'react';
import { Helmet } from 'react-helmet';
import { useAuth } from '@/contexts/AuthContext.jsx';
import pb from '@/lib/pocketbaseClient.js';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import StatusBadge from '@/components/StatusBadge.jsx';
import ConfirmActionDialog from '@/components/ConfirmActionDialog.jsx';
import ViewOrderModal from '@/components/ViewOrderModal.jsx';
import EditOrderForm from '@/components/EditOrderForm.jsx';
import EditFreteModal from '@/components/EditFreteModal.jsx';
import CancelOrderDialog from '@/components/CancelOrderDialog.jsx';
import { Plus, ShoppingCart, Eye, Pencil, Printer, Trash2, Search, User, Save, X, Truck, Ban } from 'lucide-react';
import { toast } from 'sonner';
import { jsPDF } from 'jspdf';

const PedidosPage = () => {
  const { currentUser } = useAuth();
  const showProfit = currentUser?.perfil === 'Administrador';
  const [pedidos, setPedidos] = useState([]);
  const [filteredPedidos, setFilteredPedidos] = useState([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [itemsByPedido, setItemsByPedido] = useState({});
  const [profitByPedido, setProfitByPedido] = useState({});

  const formatCurrency = (value) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(value) || 0);

  const renderLucro = (lucro) => {
    const value = Number(lucro) || 0;
    if (value > 0) {
      return <span className="text-green-600 font-semibold">{formatCurrency(value)}</span>;
    }
    if (value < 0) {
      return <span className="text-red-600 font-semibold">{formatCurrency(value)}</span>;
    }
    return <span className="text-muted-foreground">{formatCurrency(0)}</span>;
  };

  const [viewModalOpen, setViewModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState(null);

  // Inline edit order number state
  const [editNumberModalOpen, setEditNumberModalOpen] = useState(false);
  const [selectedOrderForNumber, setSelectedOrderForNumber] = useState(null);
  const [newOrderNumber, setNewOrderNumber] = useState('');
  const [savingNumber, setSavingNumber] = useState(false);

  // Inline edit frete state
  const [freteModalOpen, setFreteModalOpen] = useState(false);
  const [freteFaturamento, setFreteFaturamento] = useState(null);
  const [fretePedido, setFretePedido] = useState(null);

  // Cancel order state
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [cancelOrderTarget, setCancelOrderTarget] = useState(null);

  useEffect(() => {
    fetchPedidos();
  }, []);

  useEffect(() => {
    let result = pedidos;

    if (statusFilter !== 'all') {
      result = result.filter(p => p.status === statusFilter);
    }

    if (searchTerm.trim() !== '') {
      const lowerSearch = searchTerm.toLowerCase();
      result = result.filter(p => 
        (p.cliente && p.cliente.toLowerCase().includes(lowerSearch)) ||
        (p.numero_pedido && p.numero_pedido.toLowerCase().includes(lowerSearch)) ||
        (p.numero_ordem_compra && p.numero_ordem_compra.toLowerCase().includes(lowerSearch)) ||
        (p.vendedor && p.vendedor.toLowerCase().includes(lowerSearch))
      );
    }

    setFilteredPedidos(result);
  }, [statusFilter, searchTerm, pedidos]);

  const fetchPedidos = async () => {
    try {
      const [records, allItems, faturamentos, contasPagar] = await Promise.all([
        pb.collection('pedidos').getFullList({
          sort: '-created',
          $autoCancel: false
        }),
        pb.collection('itens_pedido').getFullList({ $autoCancel: false }),
        pb.collection('faturamentos').getFullList({ $autoCancel: false }).catch(() => []),
        pb.collection('contas_a_pagar').getFullList({ $autoCancel: false }).catch(() => [])
      ]);
      setPedidos(records);
      setFilteredPedidos(records);

      const semCustoMap = {};
      allItems.forEach((it) => {
        if (!(Number(it.preco_custo) > 0)) {
          semCustoMap[it.pedido_id] = true;
        }
      });
      setItemsByPedido(semCustoMap);

      // Index items, faturamentos and contas_a_pagar by pedido_id for profit calculation
      const itemsByPedidoId = {};
      allItems.forEach((it) => {
        if (!itemsByPedidoId[it.pedido_id]) itemsByPedidoId[it.pedido_id] = [];
        itemsByPedidoId[it.pedido_id].push(it);
      });

      const faturamentoByPedidoId = {};
      faturamentos.forEach((f) => {
        if (!faturamentoByPedidoId[f.pedido_id]) faturamentoByPedidoId[f.pedido_id] = f;
      });

      const contasPagarByPedidoId = {};
      contasPagar.forEach((c) => {
        if (!contasPagarByPedidoId[c.pedido_id]) contasPagarByPedidoId[c.pedido_id] = c;
      });

      // Lucro Obtido = ((Venda Loja - Preço de Custo) - Imposto PT) - Frete
      // Frete só é considerado quando, no fechamento (Contas a Pagar), foi marcado
      // para a empresa pagar o frete (frete_excluido = false).
      const profitMap = {};
      records.forEach((pedido) => {
        const items = itemsByPedidoId[pedido.id] || [];
        const vendaLoja = items.reduce(
          (sum, item) => sum + ((Number(item.preco_venda_loja) || 0) * (Number(item.quantidade) || 0)),
          0
        );
        const precoCusto = items.reduce(
          (sum, item) => sum + ((Number(item.preco_custo) || 0) * (Number(item.quantidade) || 0)),
          0
        );
        const impostoPT = Number(pedido.imposto_placetech) || 0;
        const faturamento = faturamentoByPedidoId[pedido.id];
        const conta = contasPagarByPedidoId[pedido.id];
        const frete = Number(faturamento?.frete) || 0;
        const freteIncluido = conta ? !conta.frete_excluido : false;

        const lucro = vendaLoja - precoCusto - impostoPT - (freteIncluido ? frete : 0);
        profitMap[pedido.id] = lucro;
      });
      setProfitByPedido(profitMap);

      setLoading(false);
    } catch (error) {
      console.error('Error fetching pedidos:', error);
      toast.error('Erro ao carregar pedidos');
      setLoading(false);
    }
  };

  const handleCreateNewOrder = () => {
    setSelectedOrder(null);
    setEditModalOpen(true);
  };

  const handleDeleteClick = (pedido) => {
    setSelectedOrder(pedido);
    setDeleteConfirmOpen(true);
  };

  const confirmDelete = async () => {
    if (!selectedOrder) return;
    try {
      const items = await pb.collection('itens_pedido').getFullList({
        filter: `pedido_id="${selectedOrder.id}"`,
        $autoCancel: false
      });
      
      for (const item of items) {
        await pb.collection('itens_pedido').delete(item.id, { $autoCancel: false });
      }

      const compras = await pb.collection('compras').getFullList({
        filter: `pedido_id="${selectedOrder.id}"`,
        $autoCancel: false
      });
      
      for (const compra of compras) {
        await pb.collection('compras').delete(compra.id, { $autoCancel: false });
      }

      await pb.collection('pedidos').delete(selectedOrder.id, { $autoCancel: false });
      
      toast.success('Pedido excluído com sucesso');
      fetchPedidos();
    } catch (err) {
      console.error('Detailed Error deleting order:', err);
      toast.error(`Erro ao excluir pedido: ${err.message || 'Erro desconhecido'}`);
    } finally {
      setDeleteConfirmOpen(false);
    }
  };

  const handleSaveOrderNumber = async (e) => {
    e.preventDefault();
    if (!newOrderNumber.trim()) {
      toast.error('O número do pedido não pode estar vazio');
      return;
    }

    setSavingNumber(true);
    try {
      const duplicates = await pb.collection('pedidos').getList(1, 1, {
        filter: `numero_pedido="${newOrderNumber.trim()}" && id != "${selectedOrderForNumber.id}"`,
        $autoCancel: false
      });

      if (duplicates.items.length > 0) {
        toast.error('Número de pedido já existe');
        setSavingNumber(false);
        return;
      }

      await pb.collection('pedidos').update(selectedOrderForNumber.id, {
        numero_pedido: newOrderNumber.trim()
      }, { $autoCancel: false });

      toast.success('Número do pedido atualizado com sucesso');
      setEditNumberModalOpen(false);
      fetchPedidos();
    } catch (error) {
      console.error('Error updating order number:', error);
      toast.error('Erro ao atualizar número do pedido');
    } finally {
      setSavingNumber(false);
    }
  };

  const handleEditFrete = async (pedido) => {
    try {
      const faturamento = await pb
        .collection('faturamentos')
        .getFirstListItem(`pedido_id="${pedido.id}"`, { $autoCancel: false });
      setFretePedido(pedido);
      setFreteFaturamento(faturamento);
      setFreteModalOpen(true);
    } catch (error) {
      console.error('Erro ao carregar faturamento:', error);
      toast.error('Faturamento não encontrado para este pedido');
    }
  };

  const handlePrint = async (pedido) => {
    try {
      const items = await pb.collection('itens_pedido').getFullList({
        filter: `pedido_id="${pedido.id}"`,
        $autoCancel: false
      });
      
      const doc = new jsPDF();
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(22);
      doc.text('Placetech - Detalhes do Pedido', 15, 20);

      doc.setFontSize(12);
      doc.setFont('helvetica', 'normal');
      doc.text(`Número do Pedido: ${pedido.numero_pedido}`, 15, 35);
      if (pedido.numero_ordem_compra) {
        doc.text(`Nº Ordem de Compra: ${pedido.numero_ordem_compra}`, 15, 43);
      }
      doc.text(`Cliente: ${pedido.cliente}`, 15, pedido.numero_ordem_compra ? 51 : 43);
      doc.text(`Vendedor: ${pedido.vendedor || '-'}`, 15, pedido.numero_ordem_compra ? 59 : 51);
      doc.text(`Status: ${pedido.status}`, 15, pedido.numero_ordem_compra ? 67 : 59);
      doc.text(`Data de Criação: ${new Date(pedido.data_criacao || pedido.created).toLocaleDateString('pt-BR')}`, 15, pedido.numero_ordem_compra ? 75 : 67);

      doc.setFont('helvetica', 'bold');
      doc.text('Itens do Pedido:', 15, pedido.numero_ordem_compra ? 90 : 82);
      doc.setFont('helvetica', 'normal');

      let y = pedido.numero_ordem_compra ? 100 : 92;
      items.forEach((item, index) => {
        const text = `${index + 1}. ${item.produto} - Qtd: ${item.quantidade} | Custo: R$ ${(item.preco_custo || 0).toFixed(2)} | Venda Revenda: R$ ${item.preco_venda_revenda.toFixed(2)}`;
        doc.text(text, 15, y);
        y += 8;
      });

      doc.setFont('helvetica', 'bold');
      doc.text(`Imposto Placetech: R$ ${(pedido.imposto_placetech || 0).toFixed(2)}`, 15, y + 15);
      doc.text(`Imposto Mactec: R$ ${(pedido.imposto_mactec || 0).toFixed(2)}`, 15, y + 23);

      doc.save(`pedido_${pedido.numero_pedido}.pdf`);
      toast.success('PDF gerado com sucesso');
    } catch (error) {
      console.error(error);
      toast.error('Erro ao gerar PDF do pedido');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-muted/30">
        <div className="container mx-auto px-4 py-8">
          <Skeleton className="h-10 w-48 mb-8" />
          <Skeleton className="h-96 mb-8" />
        </div>
      </div>
    );
  }

  return (
    <>
      <Helmet>
        <title>Pedidos - Placetech</title>
        <meta name="description" content="Gerencie pedidos no sistema Placetech. Crie novos pedidos e acompanhe o status." />
      </Helmet>

      <div className="min-h-screen bg-muted/30">
        <div className="container mx-auto px-4 py-8">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-8 gap-4">
            <h1 className="text-3xl font-bold text-foreground">Pedidos</h1>
            <Button onClick={handleCreateNewOrder} className="shadow-sm">
              <Plus className="h-4 w-4 mr-2" />
              Novo Pedido
            </Button>
          </div>

          <Card className="shadow-sm">
            <CardHeader className="border-b bg-muted/20">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <CardTitle className="text-xl">Lista de Pedidos</CardTitle>
                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="relative w-full sm:w-64 md:w-80">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      type="text"
                      placeholder="Pesquisar por cliente, número ou vendedor..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="pl-9 bg-background"
                    />
                  </div>
                  <Select value={statusFilter} onValueChange={setStatusFilter}>
                    <SelectTrigger className="w-full sm:w-56 bg-background">
                      <SelectValue placeholder="Filtrar por status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Todos os Status</SelectItem>
                      <SelectItem value="Pendente">Pendente</SelectItem>
                      <SelectItem value="Aguardando Compra">Aguardando Compra</SelectItem>
                      <SelectItem value="Compra Confirmada">Compra Confirmada</SelectItem>
                      <SelectItem value="Faturado">Faturado</SelectItem>
                      <SelectItem value="Cancelado">Cancelado</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {filteredPedidos.length === 0 ? (
                <div className="text-center py-16">
                  <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mx-auto mb-4">
                    <ShoppingCart className="h-8 w-8 text-muted-foreground" />
                  </div>
                  <h3 className="text-lg font-medium text-foreground mb-1">Nenhum pedido encontrado</h3>
                  <p className="text-muted-foreground">Não encontramos resultados para a sua pesquisa ou filtros atuais.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="hover:bg-transparent">
                        <TableHead className="pl-6">Número</TableHead>
                        <TableHead>Nº OC</TableHead>
                        <TableHead>Cliente</TableHead>
                        <TableHead>Vendedor</TableHead>
                        <TableHead>Imp. PT</TableHead>
                        <TableHead>Imp. MT</TableHead>
                        <TableHead>Status</TableHead>
                        {showProfit && <TableHead className="text-right">Lucro Obtido</TableHead>}
                        <TableHead>Data</TableHead>
                        <TableHead className="text-right pr-6">Ações</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredPedidos.map((pedido) => (
                        <TableRow key={pedido.id} className="transition-colors hover:bg-muted/40">
                          <TableCell className="pl-6 font-medium text-foreground">
                            <div className="flex items-center gap-2">
                              {pedido.numero_pedido}
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-6 w-6 text-muted-foreground hover:text-foreground"
                                onClick={() => {
                                  setSelectedOrderForNumber(pedido);
                                  setNewOrderNumber(pedido.numero_pedido);
                                  setEditNumberModalOpen(true);
                                }}
                                title="Editar número do pedido"
                              >
                                <Pencil className="h-3 w-3" />
                              </Button>
                              {itemsByPedido[pedido.id] && (
                                <span className="text-[10px] font-semibold text-amber-700 bg-amber-100 px-1.5 py-0.5 rounded">Sem custo</span>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="text-muted-foreground">{pedido.numero_ordem_compra || '-'}</TableCell>
                          <TableCell className="text-foreground">{pedido.cliente}</TableCell>
                          <TableCell className="text-muted-foreground flex items-center gap-1.5 mt-2.5">
                            {pedido.vendedor ? (
                              <><User className="h-3.5 w-3.5" />{pedido.vendedor}</>
                            ) : '-'}
                          </TableCell>
                          <TableCell className="text-muted-foreground">
                            R$ {(pedido.imposto_placetech || 0).toFixed(2)}
                          </TableCell>
                          <TableCell className="text-muted-foreground">
                            R$ {(pedido.imposto_mactec || 0).toFixed(2)}
                          </TableCell>
                          <TableCell>
                            <StatusBadge status={pedido.status} type="pedido" />
                          </TableCell>
                          {showProfit && (
                            <TableCell className="text-right tabular-nums-custom">
                              {renderLucro(profitByPedido[pedido.id])}
                            </TableCell>
                          )}
                          <TableCell className="text-muted-foreground">
                            {new Date(pedido.data_criacao || pedido.created).toLocaleDateString('pt-BR')}
                          </TableCell>
                          <TableCell className="text-right pr-6 whitespace-nowrap">
                            <div className="flex justify-end gap-1">
                              <Button 
                                variant="ghost" 
                                size="icon" 
                                onClick={() => { setSelectedOrder(pedido); setViewModalOpen(true); }}
                                className="h-8 w-8 text-blue-600 hover:text-blue-800 hover:bg-blue-100 btn-action"
                                title="Visualizar"
                              >
                                <Eye className="h-4 w-4" />
                              </Button>
                              <Button 
                                variant="ghost" 
                                size="icon" 
                                onClick={() => { setSelectedOrder(pedido); setEditModalOpen(true); }}
                                disabled={pedido.status === 'Faturado' || pedido.status === 'Cancelado'}
                                className="h-8 w-8 text-orange-600 hover:text-orange-800 hover:bg-orange-100 btn-action disabled:text-gray-400 disabled:hover:bg-transparent"
                                title="Editar"
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>
                              {pedido.status === 'Faturado' && (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => handleEditFrete(pedido)}
                                  className="h-8 w-8 text-emerald-600 hover:text-emerald-800 hover:bg-emerald-100 btn-action"
                                  title="Editar frete"
                                >
                                  <Truck className="h-4 w-4" />
                                </Button>
                              )}
                              <Button 
                                variant="ghost" 
                                size="icon" 
                                onClick={() => handlePrint(pedido)}
                                className="h-8 w-8 text-gray-600 hover:text-gray-800 hover:bg-gray-200 btn-action"
                                title="Imprimir"
                              >
                                <Printer className="h-4 w-4" />
                              </Button>
                              <Button 
                                variant="ghost" 
                                size="icon" 
                                onClick={() => handleDeleteClick(pedido)}
                                disabled={pedido.status === 'Faturado' || pedido.status === 'Cancelado'}
                                className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10 btn-action disabled:text-gray-400 disabled:hover:bg-transparent"
                                title="Excluir"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                              {pedido.status !== 'Cancelado' && (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => { setCancelOrderTarget(pedido); setCancelDialogOpen(true); }}
                                  className="h-8 w-8 text-red-700 hover:text-red-900 hover:bg-red-100 btn-action"
                                  title="Cancelar pedido"
                                >
                                  <Ban className="h-4 w-4" />
                                </Button>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <ConfirmActionDialog
        open={deleteConfirmOpen}
        onOpenChange={setDeleteConfirmOpen}
        title="Excluir Pedido"
        message={`Tem certeza que deseja excluir o pedido #${selectedOrder?.numero_pedido}? Esta ação não pode ser desfeita e excluirá também os registros de compras associados.`}
        confirmText="Excluir Pedido"
        cancelText="Cancelar"
        onConfirm={confirmDelete}
        isDestructive={true}
      />

      <Dialog open={editNumberModalOpen} onOpenChange={setEditNumberModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Editar Número do Pedido</DialogTitle>
            <DialogDescription>
              Altere o número do pedido. O sistema verificará se o novo número já está em uso.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveOrderNumber} className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="newOrderNumber">Número do Pedido</Label>
              <Input
                id="newOrderNumber"
                value={newOrderNumber}
                onChange={(e) => setNewOrderNumber(e.target.value)}
                placeholder="Ex: PED-123456"
                autoFocus
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditNumberModalOpen(false)}
                disabled={savingNumber}
              >
                <X className="h-4 w-4 mr-2" />
                Cancelar
              </Button>
              <Button type="submit" disabled={savingNumber}>
                <Save className="h-4 w-4 mr-2" />
                {savingNumber ? 'Salvando...' : 'Salvar'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ViewOrderModal
        open={viewModalOpen}
        onOpenChange={setViewModalOpen}
        pedidoId={selectedOrder?.id}
      />

      <EditFreteModal
        open={freteModalOpen}
        onOpenChange={setFreteModalOpen}
        faturamento={freteFaturamento}
        pedido={fretePedido}
        onSuccess={fetchPedidos}
      />

      <EditOrderForm
        open={editModalOpen}
        onOpenChange={setEditModalOpen}
        pedido={selectedOrder}
        onSuccess={fetchPedidos}
      />

      <CancelOrderDialog
        open={cancelDialogOpen}
        onOpenChange={setCancelDialogOpen}
        pedido={cancelOrderTarget}
        onSuccess={fetchPedidos}
      />
    </>
  );
};

export default PedidosPage;