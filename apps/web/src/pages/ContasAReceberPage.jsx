import React, { useState, useEffect } from 'react';
import { Helmet } from 'react-helmet';
import pb from '@/lib/pocketbaseClient.js';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import StatusBadge from '@/components/StatusBadge.jsx';
import ConfirmPaymentDialog from '@/components/ConfirmPaymentDialog.jsx';
import RenegotiatePaymentDialog from '@/components/RenegotiatePaymentDialog.jsx';
import EditTrackingModal from '@/components/EditTrackingModal.jsx';
import EditRecebimentoDateDialog from '@/components/EditRecebimentoDateDialog.jsx';
import { DollarSign, Pencil, CalendarClock } from 'lucide-react';
import { toast } from 'sonner';

const displaySafeDate = (dateStr) => {
  if (!dateStr) return '-';
  const safeStr = dateStr.split('T')[0].split(' ')[0];
  if (!safeStr) return '-';
  const parts = safeStr.split('-');
  if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
  return safeStr;
};

const ContasAReceberPage = () => {
  const [parcelas, setParcelas] = useState([]);
  const [filteredParcelas, setFilteredParcelas] = useState([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [loading, setLoading] = useState(true);
  
  const [selectedParcela, setSelectedParcela] = useState(null);
  const [renegotiateParcela, setRenegotiateParcela] = useState(null);
  
  const [trackingModalOpen, setTrackingModalOpen] = useState(false);
  const [selectedFaturamento, setSelectedFaturamento] = useState(null);

  const [editDateParcela, setEditDateParcela] = useState(null);

  useEffect(() => {
    fetchParcelas();
  }, []);

  useEffect(() => {
    applyFilters();
  }, [statusFilter, startDate, endDate, parcelas]);

  const fetchParcelas = async () => {
    try {
      const records = await pb.collection('parcelas').getFullList({
        expand: 'pedido_id,faturamento_id',
        sort: 'data_vencimento',
        $autoCancel: false
      });
      setParcelas(records);
      setFilteredParcelas(records);
      setLoading(false);
    } catch (error) {
      console.error('Error fetching parcelas:', error);
      toast.error('Erro ao carregar parcelas');
      setLoading(false);
    }
  };

  const applyFilters = () => {
    let filtered = [...parcelas];

    if (statusFilter !== 'all') {
      filtered = filtered.filter(p => p.status_pagamento === statusFilter);
    }

    if (startDate) {
      filtered = filtered.filter(p => p.data_vencimento >= startDate);
    }

    if (endDate) {
      filtered = filtered.filter(p => p.data_vencimento <= endDate);
    }

    setFilteredParcelas(filtered);
  };

  const totalAReceber = filteredParcelas
    .filter(p => p.status_pagamento === 'Pendente')
    .reduce((sum, p) => sum + p.valor, 0);

  if (loading) {
    return (
      <div className="min-h-screen bg-muted/30">
        <div className="container mx-auto px-4 py-8">
          <Skeleton className="h-10 w-64 mb-8" />
          <Skeleton className="h-32 mb-8" />
          <Skeleton className="h-96" />
        </div>
      </div>
    );
  }

  return (
    <>
      <Helmet>
        <title>Contas a Receber - Placetech</title>
        <meta name="description" content="Gerencie contas a receber no sistema Placetech. Acompanhe parcelas e dê baixa em pagamentos." />
      </Helmet>

      <div className="min-h-screen bg-muted/30">
        <div className="container mx-auto px-4 py-8">
          <h1 className="text-3xl font-bold mb-8 text-foreground">Contas a Receber</h1>

          <Card className="mb-8 border-border shadow-sm">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-muted-foreground uppercase tracking-wider mb-1">Total a Receber</p>
                  <p className="text-3xl font-bold text-primary">
                    {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(totalAReceber)}
                  </p>
                </div>
                <div className="w-16 h-16 bg-primary/10 rounded-xl flex items-center justify-center">
                  <DollarSign className="h-8 w-8 text-primary" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="shadow-sm border-border">
            <CardHeader className="bg-muted/20 border-b">
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <CardTitle className="text-xl">Parcelas</CardTitle>
                <div className="flex flex-col md:flex-row gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="status_filter" className="text-sm font-medium">Status</Label>
                    <Select value={statusFilter} onValueChange={setStatusFilter}>
                      <SelectTrigger id="status_filter" className="w-40 bg-background">
                        <SelectValue placeholder="Todos" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">Todos</SelectItem>
                        <SelectItem value="Pendente">Pendente</SelectItem>
                        <SelectItem value="Recebido">Recebido</SelectItem>
                        <SelectItem value="Cancelado">Cancelado</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="start_date" className="text-sm font-medium">Data Inicial</Label>
                    <Input
                      id="start_date"
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="text-foreground bg-background"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="end_date" className="text-sm font-medium">Data Final</Label>
                    <Input
                      id="end_date"
                      type="date"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="text-foreground bg-background"
                    />
                  </div>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {filteredParcelas.length === 0 ? (
                <div className="text-center py-16">
                  <DollarSign className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-medium text-foreground mb-1">Nenhuma parcela encontrada</h3>
                  <p className="text-muted-foreground">Não existem parcelas com os filtros selecionados.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="hover:bg-transparent">
                        <TableHead className="pl-6">Nº Pedido</TableHead>
                        <TableHead>Cliente</TableHead>
                        <TableHead>NFe</TableHead>
                        <TableHead>Parcela</TableHead>
                        <TableHead className="text-right">Valor</TableHead>
                        <TableHead>Vencimento</TableHead>
                        <TableHead>Rastreio</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right pr-6">Ações</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredParcelas.map((parcela) => (
                        <TableRow key={parcela.id} className="transition-colors hover:bg-muted/40">
                          <TableCell className="pl-6 font-medium text-foreground">
                            {parcela.expand?.pedido_id?.numero_pedido || 'N/A'}
                          </TableCell>
                          <TableCell className="text-foreground">
                            {parcela.expand?.pedido_id?.cliente || 'N/A'}
                          </TableCell>
                          <TableCell className="text-foreground">
                            <span className={!parcela.expand?.faturamento_id?.numero_nfe ? 'text-muted-foreground italic' : 'font-medium'}>
                              {parcela.expand?.faturamento_id?.numero_nfe || 'Não informado'}
                            </span>
                          </TableCell>
                          <TableCell className="text-muted-foreground">{parcela.numero_parcela}ª</TableCell>
                          <TableCell className="font-medium text-right text-foreground">
                            {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(parcela.valor)}
                          </TableCell>
                          <TableCell className="text-muted-foreground">
                            {displaySafeDate(parcela.data_vencimento)}
                          </TableCell>
                          <TableCell className="text-foreground">
                            <div className="flex items-center gap-2">
                              <span className={!parcela.expand?.faturamento_id?.rastreamento ? 'text-muted-foreground italic' : ''}>
                                {parcela.expand?.faturamento_id?.rastreamento || 'Não informado'}
                              </span>
                              {parcela.expand?.faturamento_id && (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-6 w-6 text-muted-foreground hover:text-foreground"
                                  onClick={() => {
                                    setSelectedFaturamento(parcela.expand?.faturamento_id);
                                    setTrackingModalOpen(true);
                                  }}
                                  title="Editar Rastreio"
                                >
                                  <Pencil className="h-3 w-3" />
                                </Button>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            <StatusBadge status={parcela.status_pagamento} type="parcela" dueDate={parcela.data_vencimento} />
                          </TableCell>
                          <TableCell className="text-right pr-6">
                            {parcela.status_pagamento === 'Pendente' && (
                              <div className="flex items-center justify-end gap-2 flex-wrap">
                                <Button
                                  onClick={() => setRenegotiateParcela(parcela)}
                                  size="sm"
                                  className="bg-blue-500 hover:bg-blue-600 text-white transition-all duration-200 shadow-sm"
                                >
                                  Renegociar
                                </Button>
                                <Button
                                  onClick={() => setSelectedParcela(parcela)}
                                  size="sm"
                                  className="bg-action-orange hover:bg-action-orange/90 text-action-orange-foreground transition-all duration-200 shadow-sm"
                                >
                                  Dar Baixa
                                </Button>
                              </div>
                            )}
                            {parcela.status_pagamento === 'Recebido' && (
                              <div className="flex items-center justify-end gap-2 flex-wrap">
                                {parcela.data_recebimento ? (
                                  <span className="text-sm font-medium text-status-paid/80">
                                    Recebido em {displaySafeDate(parcela.data_recebimento)}
                                  </span>
                                ) : (
                                  <span className="text-sm italic text-muted-foreground">
                                    Recebido (data não informada)
                                  </span>
                                )}
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-6 w-6 text-muted-foreground hover:text-foreground"
                                  onClick={() => setEditDateParcela(parcela)}
                                  title="Alterar Data do Recebimento"
                                >
                                  <CalendarClock className="h-3 w-3" />
                                </Button>
                              </div>
                            )}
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

      <ConfirmPaymentDialog
        open={!!selectedParcela}
        onOpenChange={(open) => {
          if (!open) setSelectedParcela(null);
        }}
        parcela={selectedParcela}
        onSuccess={() => {
          fetchParcelas();
          setSelectedParcela(null);
        }}
      />

      <RenegotiatePaymentDialog
        open={!!renegotiateParcela}
        onOpenChange={(open) => {
          if (!open) setRenegotiateParcela(null);
        }}
        parcela={renegotiateParcela}
        onSuccess={() => {
          fetchParcelas();
          setRenegotiateParcela(null);
        }}
      />
      
      <EditTrackingModal
        open={trackingModalOpen}
        onOpenChange={setTrackingModalOpen}
        faturamento={selectedFaturamento}
        onSuccess={fetchParcelas}
      />

      <EditRecebimentoDateDialog
        open={!!editDateParcela}
        onOpenChange={(open) => {
          if (!open) setEditDateParcela(null);
        }}
        parcela={editDateParcela}
        onSuccess={() => {
          fetchParcelas();
          setEditDateParcela(null);
        }}
      />
    </>
  );
};

export default ContasAReceberPage;