import React, { useState, useEffect, useMemo } from 'react';
import { Helmet } from 'react-helmet';
import pb from '@/lib/pocketbaseClient.js';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import StatusBadge from '@/components/StatusBadge.jsx';
import ViewOrderModal from '@/components/ViewOrderModal.jsx';
import ApproveCompraDialog from '@/components/ApproveCompraDialog.jsx';
import { Package, Eye, CheckCircle2, Search, Filter, X } from 'lucide-react';
import { toast } from 'sonner';

const STATUS_OPTIONS = [
  { value: 'todos', label: 'Todos' },
  { value: 'Pendente', label: 'Pendente' },
  { value: 'Confirmada', label: 'Confirmada' },
];

const ComprasPage = () => {
  const [compras, setCompras] = useState([]);
  const [loading, setLoading] = useState(true);

  const [statusFilter, setStatusFilter] = useState('Pendente');
  const [pedidoFilter, setPedidoFilter] = useState('');
  const [clienteFilter, setClienteFilter] = useState('');

  const [viewModalOpen, setViewModalOpen] = useState(false);
  const [selectedPedidoId, setSelectedPedidoId] = useState(null);

  const [approveDialogOpen, setApproveDialogOpen] = useState(false);
  const [selectedCompra, setSelectedCompra] = useState(null);

  useEffect(() => {
    fetchCompras();
  }, []);

  const fetchCompras = async () => {
    setLoading(true);
    try {
      const records = await pb.collection('compras').getList(1, 200, {
        expand: 'pedido_id',
        sort: '-created',
        $autoCancel: false,
      });
      setCompras(records.items);
    } catch (error) {
      console.error('Error fetching compras:', error);
      toast.error('Erro ao carregar compras');
    } finally {
      setLoading(false);
    }
  };

  const handleViewClick = (compra) => {
    setSelectedCompra(compra);
    setSelectedPedidoId(compra.expand?.pedido_id?.id || null);
    setViewModalOpen(true);
  };

  const handleApproveClick = (compra) => {
    setSelectedCompra(compra);
    setApproveDialogOpen(true);
  };

  const clearFilters = () => {
    setStatusFilter('todos');
    setPedidoFilter('');
    setClienteFilter('');
  };

  const filteredCompras = useMemo(() => {
    return compras.filter((compra) => {
      const pedido = compra.expand?.pedido_id;

      if (statusFilter !== 'todos' && compra.status !== statusFilter) {
        return false;
      }

      if (pedidoFilter.trim()) {
        const numero = (pedido?.numero_pedido || '').toLowerCase();
        if (!numero.includes(pedidoFilter.trim().toLowerCase())) {
          return false;
        }
      }

      if (clienteFilter.trim()) {
        const cliente = (pedido?.cliente || '').toLowerCase();
        if (!cliente.includes(clienteFilter.trim().toLowerCase())) {
          return false;
        }
      }

      return true;
    });
  }, [compras, statusFilter, pedidoFilter, clienteFilter]);

  const hasActiveFilters =
    statusFilter !== 'todos' || pedidoFilter.trim() !== '' || clienteFilter.trim() !== '';

  if (loading) {
    return (
      <div className="min-h-screen bg-muted/30">
        <div className="container mx-auto px-4 py-8">
          <Skeleton className="h-10 w-48 mb-8" />
          <Skeleton className="h-24 rounded-2xl mb-4" />
          <Skeleton className="h-96 rounded-2xl" />
        </div>
      </div>
    );
  }

  return (
    <>
      <Helmet>
        <title>Compras - Placetech</title>
        <meta name="description" content="Gerencie compras pendentes no sistema Placetech." />
      </Helmet>

      <div className="min-h-screen bg-muted/30">
        <div className="container mx-auto px-4 py-8 max-w-7xl">
          <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
            <h1 className="text-3xl font-bold text-foreground">Compras</h1>
            <span className="text-sm text-muted-foreground">
              {filteredCompras.length}{' '}
              {filteredCompras.length === 1 ? 'registro encontrado' : 'registros encontrados'}
            </span>
          </div>

          {/* Filtros */}
          <Card className="shadow-sm border-border rounded-2xl mb-6">
            <CardContent className="p-4">
              <div className="flex items-center gap-2 mb-3 text-foreground">
                <Filter className="h-4 w-4 text-primary" />
                <span className="font-medium text-sm">Filtros</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="flex flex-col gap-2">
                  <Label htmlFor="status-filter" className="text-sm font-medium">
                    Status
                  </Label>
                  <Select value={statusFilter} onValueChange={setStatusFilter}>
                    <SelectTrigger id="status-filter" className="w-full">
                      <SelectValue placeholder="Selecione o status" />
                    </SelectTrigger>
                    <SelectContent>
                      {STATUS_OPTIONS.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex flex-col gap-2">
                  <Label htmlFor="pedido-filter" className="text-sm font-medium">
                    Número do Pedido
                  </Label>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                    <Input
                      id="pedido-filter"
                      placeholder="Buscar por número..."
                      value={pedidoFilter}
                      onChange={(e) => setPedidoFilter(e.target.value)}
                      className="pl-9"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <Label htmlFor="cliente-filter" className="text-sm font-medium">
                    Cliente
                  </Label>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                    <Input
                      id="cliente-filter"
                      placeholder="Buscar por cliente..."
                      value={clienteFilter}
                      onChange={(e) => setClienteFilter(e.target.value)}
                      className="pl-9"
                    />
                  </div>
                </div>
              </div>

              {hasActiveFilters && (
                <div className="mt-3 flex justify-end">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={clearFilters}
                    className="text-muted-foreground hover:text-foreground"
                  >
                    <X className="h-4 w-4 mr-1.5" />
                    Limpar filtros
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="shadow-sm border-border rounded-2xl overflow-hidden">
            <CardHeader className="bg-muted/20 border-b border-border/50">
              <CardTitle className="text-xl font-semibold">Gerenciamento de Compras</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {filteredCompras.length === 0 ? (
                <div className="text-center py-16">
                  <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mx-auto mb-4">
                    <Package className="h-8 w-8 text-muted-foreground" />
                  </div>
                  <h3 className="text-lg font-medium text-foreground mb-1">
                    {hasActiveFilters ? 'Nenhuma compra encontrada' : 'Nenhuma compra encontrada'}
                  </h3>
                  <p className="text-muted-foreground">
                    {hasActiveFilters
                      ? 'Tente ajustar os filtros para ver mais resultados.'
                      : 'Não há registros de compras no momento.'}
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto p-4">
                  <Table>
                    <TableHeader>
                      <TableRow className="hover:bg-transparent">
                        <TableHead className="w-[150px] font-medium">Número do Pedido</TableHead>
                        <TableHead className="font-medium">Cliente/Fornecedor</TableHead>
                        <TableHead className="font-medium">Vendedor</TableHead>
                        <TableHead className="font-medium">Data</TableHead>
                        <TableHead className="font-medium">Status</TableHead>
                        <TableHead className="text-right font-medium">Ações</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredCompras.map((compra) => {
                        const pedido = compra.expand?.pedido_id;
                        return (
                          <TableRow key={compra.id} className="transition-colors hover:bg-muted/40">
                            <TableCell className="font-medium">
                              {pedido?.numero_pedido || 'N/A'}
                            </TableCell>
                            <TableCell>{pedido?.cliente || 'N/A'}</TableCell>
                            <TableCell>{pedido?.vendedor || '-'}</TableCell>
                            <TableCell className="text-muted-foreground">
                              {new Date(compra.created).toLocaleDateString('pt-BR')}
                            </TableCell>
                            <TableCell>
                              <StatusBadge status={compra.status} type="compra" />
                            </TableCell>
                            <TableCell className="text-right">
                              <div className="flex justify-end items-center gap-2">
                                {pedido && (
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => handleViewClick(compra)}
                                    className="h-8 w-8 text-blue-600 hover:text-blue-800 hover:bg-blue-100 btn-action"
                                    title="Visualizar Detalhes"
                                  >
                                    <Eye className="h-4 w-4" />
                                  </Button>
                                )}

                                {compra.status === 'Pendente' && (
                                  <Button
                                    size="sm"
                                    onClick={() => handleApproveClick(compra)}
                                    className="transition-all duration-200 active:scale-[0.98] bg-primary text-primary-foreground hover:bg-primary/90 btn-action"
                                  >
                                    <CheckCircle2 className="h-4 w-4 mr-1.5" />
                                    Aprovar
                                  </Button>
                                )}
                              </div>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <ViewOrderModal
        open={viewModalOpen}
        onOpenChange={setViewModalOpen}
        pedidoId={selectedPedidoId}
        compra={selectedCompra}
        onApproveSuccess={fetchCompras}
      />

      <ApproveCompraDialog
        open={approveDialogOpen}
        onOpenChange={setApproveDialogOpen}
        compra={selectedCompra}
        onSuccess={fetchCompras}
      />
    </>
  );
};

export default ComprasPage;
