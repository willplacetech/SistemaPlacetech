import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Helmet } from 'react-helmet';
import pb from '@/lib/pocketbaseClient.js';
import { calculateCommission } from '@/lib/calculateCommission.js';
import { formatPhone, cleanPhone, isValidPhone } from '@/lib/phoneMask.js';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Search, DollarSign, AlertCircle, RefreshCw, CheckCircle2, Printer, FileText, Info, Pencil, MessageCircle, Send } from 'lucide-react';
import { toast } from 'sonner';

const ContasAPagarPage = () => {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchNfe, setSearchNfe] = useState('');
  const [searchStatus, setSearchStatus] = useState('Pendente');
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [isConfirmDialogOpen, setIsConfirmDialogOpen] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [custosAdicionais, setCustosAdicionais] = useState({});
  const [observacoesCusto, setObservacoesCusto] = useState({});
  const [editingFrete, setEditingFrete] = useState(null);
  const [isReportDialogOpen, setIsReportDialogOpen] = useState(false);
  const [whatsappPhone, setWhatsappPhone] = useState('');
  const [sendingReport, setSendingReport] = useState(false);
  const isMounted = useRef(true);

  useEffect(() => {
    isMounted.current = true;
    return () => { isMounted.current = false; };
  }, []);

  const fetchRecords = async () => {
    setLoading(true);
    setError(null);
    try {
      const contas = await pb.collection('contas_a_pagar').getFullList({
        sort: '-created',
        $autoCancel: false
      });

      if (contas.length === 0) {
        setRecords([]);
        setLoading(false);
        return;
      }

      const pedidoIds = contas.map(c => c.pedido_id).filter(Boolean);

      const itens = await pb.collection('itens_pedido').getFullList({
        filter: pedidoIds.map(id => `pedido_id="${id}"`).join(' || '),
        $autoCancel: false
      }).catch(() => []);

      const faturamentosPromises = contas.map(conta =>
        pb.collection('faturamentos').getFirstListItem(`pedido_id="${conta.pedido_id}"`, { $autoCancel: false })
          .catch(() => null)
      );

      const faturamentos = await Promise.all(faturamentosPromises);

      const enrichedRecords = contas.map((conta, index) => {
        const orderItems = itens.filter(i => i.pedido_id === conta.pedido_id);
        const orderFaturamento = faturamentos[index];

        const totalRevenda = orderItems.reduce((sum, item) => sum + (item.preco_venda_revenda * item.quantidade), 0);
        const totalLoja = orderItems.reduce((sum, item) => sum + (item.preco_venda_loja * item.quantidade), 0);

        const frete = orderFaturamento?.frete || 0;
        const numero_nfe = orderFaturamento?.numero_nfe || conta.numero_nfe || '';
        const faturamento_id = orderFaturamento?.id || null;

        const freteIncluido = !conta.frete_excluido;
        const custoAdicional = conta.custo_adicional || 0;
        const { comissao } = calculateCommission(totalRevenda, totalLoja, freteIncluido ? frete : 0, custoAdicional);

        return {
          ...conta,
          numero_nfe,
          faturamento_id,
          frete_incluido: freteIncluido,
          valor_revenda_calculado: totalRevenda,
          valor_loja_calculado: totalLoja,
          frete: frete,
          custo_adicional: custoAdicional,
          comissao_calculada: comissao
        };
      });

      setRecords(enrichedRecords);
    } catch (err) {
      console.error('Error fetching contas a pagar:', err);
      setError('Não foi possível carregar as contas a pagar.');
      toast.error('Erro ao carregar dados');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRecords();
  }, []);

  const filteredRecords = useMemo(() => {
    return records.filter(record => {
      const query = searchQuery.toLowerCase().trim();
      const nfeQuery = searchNfe.toLowerCase().trim();

      const matchesQuery = !query ||
        record.numero_pedido?.toLowerCase().includes(query) ||
        record.cliente?.toLowerCase().includes(query);

      const matchesNfe = !nfeQuery ||
        record.numero_nfe?.toLowerCase().includes(nfeQuery);

      const matchesStatus = searchStatus === 'Todos' || record.status_pagamento === searchStatus;

      return matchesQuery && matchesNfe && matchesStatus;
    });
  }, [records, searchQuery, searchNfe, searchStatus]);

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value || 0);
  };

  const formatDate = (dateString) => {
    if (!dateString) return '';
    return new Date(dateString).toLocaleDateString('pt-BR');
  };

  const handleSelectAll = (checked) => {
    if (checked) {
      const pendingIds = filteredRecords
        .filter(r => r.status_pagamento === 'Pendente')
        .map(r => r.id);
      setSelectedIds(new Set([...Array.from(selectedIds), ...pendingIds]));
    } else {
      const pendingIdsInFilter = new Set(filteredRecords.filter(r => r.status_pagamento === 'Pendente').map(r => r.id));
      const remaining = new Set([...selectedIds].filter(id => !pendingIdsInFilter.has(id)));
      setSelectedIds(remaining);
    }
  };

  const handleSelectRow = (id, checked) => {
    const newSelected = new Set(selectedIds);
    if (checked) {
      newSelected.add(id);
    } else {
      newSelected.delete(id);
    }
    setSelectedIds(newSelected);
  };

  const selectedRecords = useMemo(() => {
    return records.filter(r => selectedIds.has(r.id));
  }, [records, selectedIds]);

  const totalSelectedValue = useMemo(() => {
    return selectedRecords.reduce((sum, r) => {
      const custo = custosAdicionais[r.id] !== undefined ? (parseFloat(custosAdicionais[r.id]) || 0) : (r.custo_adicional || 0);
      const { comissao } = calculateCommission(
        r.valor_revenda_calculado,
        r.valor_loja_calculado,
        r.frete_incluido ? r.frete : 0,
        custo
      );
      return sum + comissao;
    }, 0);
  }, [selectedRecords, custosAdicionais]);

  const totalSelectedFrete = useMemo(() => {
    return selectedRecords.reduce((sum, r) => sum + (r.frete_incluido ? (r.frete || 0) : 0), 0);
  }, [selectedRecords]);

  const totalSelectedCustoAdicional = useMemo(() => {
    return selectedRecords.reduce((sum, r) => {
      const custo = custosAdicionais[r.id] !== undefined ? (parseFloat(custosAdicionais[r.id]) || 0) : (r.custo_adicional || 0);
      return sum + custo;
    }, 0);
  }, [selectedRecords, custosAdicionais]);

  const handleToggleFrete = async (record, checked) => {
    const incluir = !!checked;
    setRecords((prev) =>
      prev.map((r) => {
        if (r.id !== record.id) return r;
        const custo = r.custo_adicional || 0;
        const { comissao } = calculateCommission(
          r.valor_revenda_calculado,
          r.valor_loja_calculado,
          incluir ? r.frete : 0,
          custo
        );
        return { ...r, frete_incluido: incluir, frete_excluido: !incluir, comissao_calculada: comissao };
      })
    );

    try {
      await pb.collection('contas_a_pagar').update(record.id, { frete_excluido: !incluir }, { $autoCancel: false });
    } catch (err) {
      console.error('Erro ao atualizar frete do fechamento:', err);
      toast.error('Erro ao atualizar a inclusão do frete');
      fetchRecords();
    }
  };

  const openEditFrete = (record) => {
    setEditingFrete({ id: record.id, faturamento_id: record.faturamento_id, value: String(record.frete || 0) });
  };

  const handleSaveFrete = async () => {
    if (!editingFrete) return;
    const newValue = parseFloat(editingFrete.value.replace(',', '.')) || 0;
    if (newValue < 0) {
      toast.error('O frete não pode ser negativo');
      return;
    }
    if (!editingFrete.faturamento_id) {
      toast.error('Faturamento não encontrado para editar o frete');
      return;
    }
    try {
      await pb.collection('faturamentos').update(editingFrete.faturamento_id, { frete: newValue }, { $autoCancel: false });
      setRecords((prev) =>
        prev.map((r) => {
          if (r.id !== editingFrete.id) return r;
          const { comissao } = calculateCommission(
            r.valor_revenda_calculado,
            r.valor_loja_calculado,
            r.frete_incluido ? newValue : 0,
            r.custo_adicional || 0
          );
          return { ...r, frete: newValue, comissao_calculada: comissao };
        })
      );
      toast.success('Frete atualizado com sucesso');
      setEditingFrete(null);
    } catch (err) {
      console.error('Erro ao atualizar frete:', err);
      toast.error('Erro ao atualizar o frete');
    }
  };

  const handleCustoAdicionalChange = (id, value) => {
    setCustosAdicionais((prev) => ({ ...prev, [id]: value }));
  };

  const handleConfirmPayment = async () => {
    // Validate: when there is an additional cost, an observation explaining it is required.
    const missingObservacao = selectedRecords.some((r) => {
      const custo = custosAdicionais[r.id] !== undefined ? (parseFloat(custosAdicionais[r.id]) || 0) : (r.custo_adicional || 0);
      const obs = (observacoesCusto[r.id] !== undefined ? observacoesCusto[r.id] : (r.observacao_custo_adicional || '')).trim();
      return custo > 0 && !obs;
    });

    if (missingObservacao) {
      toast.error('Informe o motivo/observação do custo adicional para todos os pedidos com custo maior que zero.');
      return;
    }

    setIsProcessing(true);
    try {
      const today = new Date().toISOString().split('T')[0];
      const promises = Array.from(selectedIds).map(id => {
        const custo = custosAdicionais[id] !== undefined ? (parseFloat(custosAdicionais[id]) || 0) : 0;
        const obs = (observacoesCusto[id] !== undefined ? observacoesCusto[id] : '').trim();
        return pb.collection('contas_a_pagar').update(id, {
          status_pagamento: 'Pago',
          data_pagamento: today,
          custo_adicional: custo,
          observacao_custo_adicional: custo > 0 ? obs : ''
        }, { $autoCancel: false, requestKey: `update-conta-${id}` });
      });

      await Promise.all(promises);

      toast.success(`${selectedIds.size} comissões pagas com sucesso!`);
      setSelectedIds(new Set());
      setCustosAdicionais({});
      setObservacoesCusto({});
      setIsConfirmDialogOpen(false);
      fetchRecords();
    } catch (error) {
      console.error('Error processing payments:', error);
      toast.error('Erro ao processar pagamentos. Tente novamente.');
    } finally {
      setIsProcessing(false);
    }
  };

  const buildReportMessage = () => {
    const dateStr = new Date().toLocaleString('pt-BR');
    let msg = `*Relatório de Comissões a Pagar*\nGerado em: ${dateStr}\n\n`;
    msg += `*Pedidos selecionados (${selectedRecords.length}):*\n`;
    selectedRecords.forEach((r, idx) => {
      const custo = custosAdicionais[r.id] !== undefined ? (parseFloat(custosAdicionais[r.id]) || 0) : (r.custo_adicional || 0);
      const { comissao } = calculateCommission(
        r.valor_revenda_calculado,
        r.valor_loja_calculado,
        r.frete_incluido ? r.frete : 0,
        custo
      );
      msg += `\n${idx + 1}. Pedido: ${r.numero_pedido}\n`;
      msg += `   Cliente: ${r.cliente}\n`;
      if (r.numero_nfe) msg += `   N° NFE: ${r.numero_nfe}\n`;
      msg += `   Valor Revenda: ${formatCurrency(r.valor_revenda_calculado)}\n`;
      msg += `   Frete: ${formatCurrency(r.frete)}${r.frete_incluido ? ' (incluído)' : ' (repassado)'}\n`;
      if (custo > 0) {
        const obs = (observacoesCusto[r.id] !== undefined ? observacoesCusto[r.id] : (r.observacao_custo_adicional || '')).trim();
        msg += `   Custo adicional: ${formatCurrency(custo)}`;
        if (obs) msg += ` — ${obs}`;
        msg += `\n`;
      }
      msg += `   *Comissão Líquida: ${formatCurrency(comissao)}*\n`;
    });
    msg += `\n---------------------------\n`;
    msg += `*Total a Pagar: ${formatCurrency(totalSelectedValue)}*\n`;
    if (totalSelectedFrete > 0) msg += `Total Frete Incluído: ${formatCurrency(totalSelectedFrete)}\n`;
    if (totalSelectedCustoAdicional > 0) msg += `Total Custo Adicional: ${formatCurrency(totalSelectedCustoAdicional)}\n`;
    return msg;
  };

  const handleSendReport = () => {
    const digits = cleanPhone(whatsappPhone);
    if (!isValidPhone(whatsappPhone)) {
      toast.error('Número de WhatsApp inválido. Informe DDD + número (ex: (11) 91234-5678).');
      return;
    }
    const fullNumber = `55${digits}`;
    const msg = buildReportMessage();
    const url = `https://wa.me/${fullNumber}?text=${encodeURIComponent(msg)}`;
    setSendingReport(true);
    window.open(url, '_blank');
    toast.success('Relatório aberto no WhatsApp');
    setSendingReport(false);
    setIsReportDialogOpen(false);
    setWhatsappPhone('');
  };

  const handlePrint = () => {
    window.print();
  };

  const totalPendenteComissoes = useMemo(() => {
    return records
      .filter(r => r.status_pagamento === 'Pendente')
      .reduce((sum, r) => {
        const custo = custosAdicionais[r.id] !== undefined ? (parseFloat(custosAdicionais[r.id]) || 0) : (r.custo_adicional || 0);
        const { comissao } = calculateCommission(
          r.valor_revenda_calculado,
          r.valor_loja_calculado,
          r.frete_incluido ? r.frete : 0,
          custo
        );
        return sum + comissao;
      }, 0);
  }, [records, custosAdicionais]);

  const pendingFilteredRecords = filteredRecords.filter(r => r.status_pagamento === 'Pendente');
  const isAllSelected = pendingFilteredRecords.length > 0 && pendingFilteredRecords.every(r => selectedIds.has(r.id));

  if (loading) {
    return (
      <div className="min-h-screen bg-muted/30">
        <div className="container mx-auto px-4 py-8 max-w-6xl">
          <Skeleton className="h-10 w-64 mb-8" />
          <Skeleton className="h-12 w-full mb-6" />
          <Skeleton className="h-96 w-full rounded-xl" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-muted/30 flex items-center justify-center">
        <div className="text-center space-y-4">
          <AlertCircle className="h-12 w-12 text-destructive mx-auto" />
          <h2 className="text-xl font-semibold text-foreground">{error}</h2>
          <Button onClick={fetchRecords} variant="outline" className="gap-2">
            <RefreshCw className="h-4 w-4" /> Tentar Novamente
          </Button>
        </div>
      </div>
    );
  }

  const currentDateStr = new Date().toLocaleString('pt-BR');

  return (
    <TooltipProvider>
      <Helmet>
        <title>Contas a Pagar - Placetech</title>
        <meta name="description" content="Gerencie contas a pagar e comissões no sistema Placetech." />
      </Helmet>

      {/* Main Application UI - Hidden during print */}
      <div className="min-h-screen bg-muted/30 print:hidden">
        <div className="container mx-auto px-4 py-8 max-w-[1400px]">
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 mb-8">
            <h1 className="text-3xl font-bold text-foreground tracking-tight">Contas a Pagar</h1>

            <div className="flex flex-col sm:flex-row gap-3 w-full xl:w-auto">
              <div className="relative w-full sm:w-64 lg:w-80">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Pesquisar por pedido ou cliente..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9 bg-background border-border focus-visible:ring-primary"
                />
              </div>
              <div className="relative w-full sm:w-40 lg:w-48">
                <FileText className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground z-10" />
                <Input
                  placeholder="Filtrar N° NFE..."
                  value={searchNfe}
                  onChange={(e) => setSearchNfe(e.target.value)}
                  className="pl-9 bg-background border-border focus-visible:ring-primary"
                />
              </div>
              <div className="relative w-full sm:w-40 lg:w-48">
                <Select value={searchStatus} onValueChange={setSearchStatus}>
                  <SelectTrigger className="w-full bg-background border-border focus:ring-primary">
                    <SelectValue placeholder="Status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Todos">Todos os Status</SelectItem>
                    <SelectItem value="Pendente">Pendente</SelectItem>
                    <SelectItem value="Pago">Pago</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          {/* Total Pending Commissions Card */}
          <Card className="mb-6 border-primary/20 bg-gradient-to-br from-primary/5 to-transparent shadow-sm">
            <CardContent className="p-5 flex items-center gap-4">
              <div className="bg-primary/10 p-3 rounded-xl">
                <DollarSign className="h-6 w-6 text-primary" />
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">Total de Comissões Pendentes a Pagar</p>
                <p className="text-3xl font-bold text-foreground tracking-tight">
                  {formatCurrency(totalPendenteComissoes)}
                </p>
              </div>
            </CardContent>
          </Card>

          {selectedIds.size > 0 && (
            <div className="mb-4 flex items-center gap-2 text-sm text-muted-foreground bg-primary/5 border border-primary/20 rounded-lg px-4 py-2">
              <CheckCircle2 className="h-4 w-4 text-primary" />
              <span>{selectedIds.size} pedido(s) selecionado(s). As seleções e opções de frete são mantidas ao alternar entre pesquisas.</span>
            </div>
          )}

          <Card className="shadow-sm border-border overflow-hidden">
            <CardContent className="p-0">
              {filteredRecords.length === 0 ? (
                <div className="text-center py-16 px-4">
                  <DollarSign className="h-12 w-12 text-muted-foreground/50 mx-auto mb-4" />
                  <h3 className="text-lg font-medium text-foreground mb-1">Nenhuma comissão encontrada</h3>
                  <p className="text-muted-foreground">Não existem registros que correspondam à sua busca.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader className="bg-muted/50">
                      <TableRow className="hover:bg-transparent">
                        <TableHead className="w-12 pl-4">
                          <Checkbox
                            checked={isAllSelected}
                            onCheckedChange={handleSelectAll}
                            disabled={pendingFilteredRecords.length === 0}
                            aria-label="Selecionar todos"
                          />
                        </TableHead>
                        <TableHead className="font-semibold">Pedido</TableHead>
                        <TableHead className="font-semibold">N° NFE</TableHead>
                        <TableHead className="font-semibold">Cliente</TableHead>
                        <TableHead className="text-right font-semibold">Valor Revenda</TableHead>
                        <TableHead className="text-right font-semibold">Valor Loja</TableHead>
                        <TableHead className="text-right font-semibold">Frete</TableHead>
                        <TableHead className="text-center font-semibold">Incluir Frete</TableHead>
                        <TableHead className="text-right font-semibold">Custo Adic.</TableHead>
                        <TableHead className="text-right font-semibold">Comissão</TableHead>
                        <TableHead className="w-[140px] text-center font-semibold pr-4">Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredRecords.map((record) => {
                        const isPending = record.status_pagamento === 'Pendente';
                        const isSelected = selectedIds.has(record.id);
                        const custo = custosAdicionais[record.id] !== undefined
                          ? (parseFloat(custosAdicionais[record.id]) || 0)
                          : (record.custo_adicional || 0);
                        const { comissao } = calculateCommission(
                          record.valor_revenda_calculado,
                          record.valor_loja_calculado,
                          record.frete_incluido ? record.frete : 0,
                          custo
                        );

                        return (
                          <TableRow
                            key={record.id}
                            className={`transition-colors ${isSelected ? 'bg-primary/5 hover:bg-primary/10' : 'hover:bg-muted/40'}`}
                          >
                            <TableCell className="pl-4">
                              {isPending ? (
                                <Checkbox
                                  checked={isSelected}
                                  onCheckedChange={(checked) => handleSelectRow(record.id, checked)}
                                  aria-label={`Selecionar pedido ${record.numero_pedido}`}
                                />
                              ) : (
                                <div className="w-4 h-4 flex items-center justify-center">
                                  <CheckCircle2 className="h-4 w-4 text-status-paid/50" />
                                </div>
                              )}
                            </TableCell>
                            <TableCell className="font-medium text-foreground">
                              {record.numero_pedido}
                            </TableCell>
                            <TableCell className="text-muted-foreground">
                              {record.numero_nfe || '-'}
                            </TableCell>
                            <TableCell className="text-muted-foreground">
                              {record.cliente}
                            </TableCell>
                            <TableCell className="text-right text-muted-foreground">
                              {formatCurrency(record.valor_revenda_calculado)}
                            </TableCell>
                            <TableCell className="text-right text-muted-foreground">
                              {formatCurrency(record.valor_loja_calculado)}
                            </TableCell>
                            <TableCell className="text-right">
                              <div className="flex items-center justify-end gap-1">
                                <span className="text-muted-foreground">{formatCurrency(record.frete)}</span>
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <span>
                                      <Button
                                        variant="ghost"
                                        size="icon"
                                        className="h-6 w-6 text-muted-foreground hover:text-primary"
                                        onClick={() => openEditFrete(record)}
                                        aria-label="Editar frete"
                                      >
                                        <Pencil className="h-3.5 w-3.5" />
                                      </Button>
                                    </span>
                                  </TooltipTrigger>
                                  <TooltipContent side="top">
                                    <p>Editar valor do frete</p>
                                  </TooltipContent>
                                </Tooltip>
                              </div>
                            </TableCell>
                            <TableCell className="text-center">
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <span className="inline-flex">
                                    <Checkbox
                                      checked={!!record.frete_incluido}
                                      disabled={!isPending}
                                      onCheckedChange={(checked) => handleToggleFrete(record, checked)}
                                      aria-label="Incluir frete na comissão"
                                    />
                                  </span>
                                </TooltipTrigger>
                                <TooltipContent side="top">
                                  <p>Marcado: o frete é descontado da comissão. Desmarcado: o frete é repassado ao cliente.</p>
                                </TooltipContent>
                              </Tooltip>
                            </TableCell>
                            <TableCell className="text-right text-muted-foreground">
                              {custo > 0 ? (
                                <div className="flex items-center justify-end gap-1">
                                  <span>{formatCurrency(custo)}</span>
                                  {(() => {
                                    const obs = (observacoesCusto[record.id] !== undefined ? observacoesCusto[record.id] : (record.observacao_custo_adicional || '')).trim();
                                    if (!obs) return null;
                                    return (
                                      <Tooltip>
                                        <TooltipTrigger asChild>
                                          <div className="p-0.5 rounded-full hover:bg-muted/60 transition-colors cursor-help">
                                            <Info className="h-3.5 w-3.5 text-muted-foreground" />
                                          </div>
                                        </TooltipTrigger>
                                        <TooltipContent side="top" className="max-w-xs">
                                          <p className="font-medium">Motivo do custo adicional:</p>
                                          <p className="text-muted-foreground">{obs}</p>
                                        </TooltipContent>
                                      </Tooltip>
                                    );
                                  })()}
                                </div>
                              ) : '-'}
                            </TableCell>
                            <TableCell className="text-right font-medium text-foreground">
                              {formatCurrency(comissao)}
                            </TableCell>
                            <TableCell className="text-center pr-4">
                              <div className="flex items-center justify-center gap-1.5">
                                <Badge
                                  variant="outline"
                                  className={`font-medium justify-center ${
                                    !isPending
                                      ? 'bg-status-paid/10 text-status-paid border-status-paid/20'
                                      : 'bg-status-pending/10 text-status-pending border-status-pending/20'
                                  } ${record.status_pagamento === 'Pago' && record.data_pagamento ? 'w-auto' : 'w-full'}`}
                                >
                                  {record.status_pagamento}
                                </Badge>

                                {!isPending && record.data_pagamento && (
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <div className="p-1 rounded-full hover:bg-muted/60 transition-colors cursor-help">
                                        <Info className="h-4 w-4 text-muted-foreground" />
                                      </div>
                                    </TooltipTrigger>
                                    <TooltipContent side="top">
                                      <p className="font-medium">Pago em: <span className="text-muted-foreground">{formatDate(record.data_pagamento)}</span></p>
                                    </TooltipContent>
                                  </Tooltip>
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

          {/* Bottom Action Bar */}
          <div className="mt-6 flex flex-col sm:flex-row items-center justify-between gap-4 bg-card p-4 rounded-xl border border-border shadow-sm">
            <div className="flex items-center gap-3">
              <div className="bg-primary/10 p-3 rounded-lg">
                <DollarSign className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground font-medium">Total a Pagar (Selecionados)</p>
                <p className="text-2xl font-bold text-foreground tracking-tight">
                  {formatCurrency(totalSelectedValue)}
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
              <Button
                variant="outline"
                size="lg"
                onClick={handlePrint}
                disabled={selectedIds.size === 0}
                className="w-full sm:w-auto shadow-sm transition-all active:scale-[0.98]"
              >
                <Printer className="h-4 w-4 mr-2" />
                Imprimir
              </Button>
              <Button
                variant="outline"
                size="lg"
                onClick={() => setIsReportDialogOpen(true)}
                disabled={selectedIds.size === 0}
                className="w-full sm:w-auto shadow-sm transition-all active:scale-[0.98] border-green-500/40 text-green-700 hover:bg-green-50"
              >
                <MessageCircle className="h-4 w-4 mr-2" />
                Relatório WhatsApp
              </Button>
              <Button
                size="lg"
                onClick={() => setIsConfirmDialogOpen(true)}
                disabled={selectedIds.size === 0}
                className="w-full sm:w-auto bg-status-paid hover:bg-status-paid/90 text-status-paid-foreground shadow-sm transition-all active:scale-[0.98]"
              >
                Pagar Selecionados ({selectedIds.size})
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Print-Only Layout */}
      <div className="hidden print:block bg-white text-black p-8 w-full max-w-none m-0">
        <div className="mb-8 border-b border-gray-300 pb-6">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Relatório de Comissões a Pagar</h1>
          <p className="text-gray-600">Gerado em: {currentDateStr}</p>
          {(searchQuery || searchNfe || searchStatus !== 'Todos') && (
            <p className="text-gray-600 mt-2">
              <span className="font-semibold">Filtros aplicados:</span>
              {searchQuery && ` Busca: "${searchQuery}"`}
              {searchQuery && searchNfe && ' | '}
              {searchNfe && ` N° NFE: "${searchNfe}"`}
              {(searchQuery || searchNfe) && searchStatus !== 'Todos' && ' | '}
              {searchStatus !== 'Todos' && ` Status: "${searchStatus}"`}
            </p>
          )}
        </div>

        <table className="w-full border-collapse mb-8 text-sm">
          <thead>
            <tr className="border-b-2 border-gray-800">
              <th className="py-3 px-2 text-left font-bold text-gray-900">Número do Pedido</th>
              <th className="py-3 px-2 text-left font-bold text-gray-900">N° NFE</th>
              <th className="py-3 px-2 text-left font-bold text-gray-900">Cliente</th>
              <th className="py-3 px-2 text-right font-bold text-gray-900">Valor Revenda</th>
              <th className="py-3 px-2 text-right font-bold text-gray-900">Valor Loja</th>
              <th className="py-3 px-2 text-right font-bold text-gray-900">Frete</th>
              <th className="py-3 px-2 text-center font-bold text-gray-900">Frete Incluído</th>
              <th className="py-3 px-2 text-right font-bold text-gray-900">Custo Adic.</th>
              <th className="py-3 px-2 text-left font-bold text-gray-900">Motivo do Custo</th>
              <th className="py-3 px-2 text-right font-bold text-gray-900">Comissão Líquida</th>
            </tr>
          </thead>
          <tbody>
            {selectedRecords.map((record) => {
              const custo = custosAdicionais[record.id] !== undefined ? (parseFloat(custosAdicionais[record.id]) || 0) : (record.custo_adicional || 0);
              const { comissao } = calculateCommission(
                record.valor_revenda_calculado,
                record.valor_loja_calculado,
                record.frete_incluido ? record.frete : 0,
                custo
              );
              return (
                <tr key={record.id} className="border-b border-gray-200">
                  <td className="py-3 px-2 text-gray-800">{record.numero_pedido}</td>
                  <td className="py-3 px-2 text-gray-800">{record.numero_nfe || '-'}</td>
                  <td className="py-3 px-2 text-gray-800">{record.cliente}</td>
                  <td className="py-3 px-2 text-right text-gray-800">{formatCurrency(record.valor_revenda_calculado)}</td>
                  <td className="py-3 px-2 text-right text-gray-800">{formatCurrency(record.valor_loja_calculado)}</td>
                  <td className="py-3 px-2 text-right text-gray-800">{formatCurrency(record.frete)}</td>
                  <td className="py-3 px-2 text-center text-gray-800">{record.frete_incluido ? 'Sim' : 'Não'}</td>
                  <td className="py-3 px-2 text-right text-gray-800">{custo > 0 ? formatCurrency(custo) : '-'}</td>
                  <td className="py-3 px-2 text-left text-gray-800">
                    {custo > 0 ? (observacoesCusto[record.id] !== undefined ? observacoesCusto[record.id] : (record.observacao_custo_adicional || '')) || '-' : '-'}
                  </td>
                  <td className="py-3 px-2 text-right font-medium text-gray-900">{formatCurrency(comissao)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <div className="flex justify-end items-center pt-4 border-t-2 border-gray-800 space-x-12">
          <div className="text-right">
            <p className="text-sm text-gray-600 uppercase tracking-wider font-semibold mb-1">Total Frete Incluído</p>
            <p className="text-xl font-bold text-gray-700">{formatCurrency(totalSelectedFrete)}</p>
          </div>
          {totalSelectedCustoAdicional > 0 && (
            <div className="text-right">
              <p className="text-sm text-gray-600 uppercase tracking-wider font-semibold mb-1">Total Custo Adicional</p>
              <p className="text-xl font-bold text-gray-700">{formatCurrency(totalSelectedCustoAdicional)}</p>
            </div>
          )}
          <div className="text-right">
            <p className="text-sm text-gray-600 uppercase tracking-wider font-semibold mb-1">Total a Pagar</p>
            <p className="text-3xl font-bold text-gray-900">{formatCurrency(totalSelectedValue)}</p>
          </div>
        </div>

        <div className="mt-16 pt-4 border-t border-gray-200 text-center text-sm text-gray-500">
          <p>Documento gerado pelo sistema Placetech em {currentDateStr}</p>
        </div>
      </div>

      {/* Edit Frete Dialog */}
      <Dialog open={!!editingFrete} onOpenChange={(open) => { if (!open) setEditingFrete(null); }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-xl flex items-center gap-2">
              <Pencil className="h-5 w-5 text-primary" />
              Editar Frete
            </DialogTitle>
            <DialogDescription>
              Informe o valor do frete. Ele será considerado no cálculo da comissão quando a opção "Incluir Frete" estiver marcada.
            </DialogDescription>
          </DialogHeader>
          <div className="py-2 space-y-2">
            <Label htmlFor="frete-value">Valor do Frete (R$)</Label>
            <Input
              id="frete-value"
              type="number"
              min="0"
              step="0.01"
              value={editingFrete?.value || ''}
              onChange={(e) => setEditingFrete((prev) => prev ? { ...prev, value: e.target.value } : prev)}
              className="bg-background"
            />
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setEditingFrete(null)}>Cancelar</Button>
            <Button onClick={handleSaveFrete} className="bg-primary hover:bg-primary/90 text-primary-foreground">
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirm Payment Dialog with additional cost */}
      <Dialog open={isConfirmDialogOpen} onOpenChange={setIsConfirmDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl">Confirmar Pagamento de Comissões</DialogTitle>
            <DialogDescription className="pt-2">
              Revise as comissões selecionadas. Informe um custo adicional por pedido, se houver — ele será descontado da comissão (comissão líquida = comissão − custo adicional). Quando houver custo adicional, informe o motivo no campo correspondente.
            </DialogDescription>
          </DialogHeader>

          <div className="border rounded-lg overflow-hidden">
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow>
                  <TableHead>Pedido</TableHead>
                  <TableHead>Cliente</TableHead>
                  <TableHead className="text-right">Comissão</TableHead>
                  <TableHead className="text-right">Custo Adic.</TableHead>
                  <TableHead>Motivo do Custo</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {selectedRecords.map((r) => {
                  const custo = custosAdicionais[r.id] !== undefined ? (parseFloat(custosAdicionais[r.id]) || 0) : (r.custo_adicional || 0);
                  const { comissao } = calculateCommission(
                    r.valor_revenda_calculado,
                    r.valor_loja_calculado,
                    r.frete_incluido ? r.frete : 0,
                    custo
                  );
                  const obsValue = observacoesCusto[r.id] !== undefined ? observacoesCusto[r.id] : (r.observacao_custo_adicional || '');
                  const needsObs = custo > 0 && !obsValue.trim();
                  return (
                    <TableRow key={r.id}>
                      <TableCell className="font-medium">{r.numero_pedido}</TableCell>
                      <TableCell className="text-muted-foreground truncate max-w-[160px]">{r.cliente}</TableCell>
                      <TableCell className="text-right font-medium">{formatCurrency(comissao)}</TableCell>
                      <TableCell className="text-right">
                        <Input
                          type="number"
                          min="0"
                          step="0.01"
                          placeholder="0,00"
                          value={custosAdicionais[r.id] !== undefined ? custosAdicionais[r.id] : (r.custo_adicional || '')}
                          onChange={(e) => handleCustoAdicionalChange(r.id, e.target.value)}
                          className="h-8 w-28 ml-auto text-right"
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          type="text"
                          maxLength={500}
                          placeholder={custo > 0 ? 'Informe o motivo (obrigatório)' : 'Sem custo adicional'}
                          value={obsValue}
                          onChange={(e) => setObservacoesCusto((prev) => ({ ...prev, [r.id]: e.target.value }))}
                          disabled={custo <= 0}
                          className={`h-8 min-w-[180px] ${needsObs ? 'input-error' : ''}`}
                        />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>

          <div className="bg-muted/40 p-4 rounded-lg border border-border flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
            <div className="text-sm text-muted-foreground">
              {totalSelectedCustoAdicional > 0 && (
                <p>Custo adicional total: <span className="font-semibold text-foreground">{formatCurrency(totalSelectedCustoAdicional)}</span></p>
              )}
              <p>Valor Total a Pagar:</p>
            </div>
            <span className="text-2xl font-bold text-primary">{formatCurrency(totalSelectedValue)}</span>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={() => setIsConfirmDialogOpen(false)}
              disabled={isProcessing}
            >
              Cancelar
            </Button>
            <Button
              onClick={handleConfirmPayment}
              disabled={isProcessing}
              className="bg-status-paid hover:bg-status-paid/90 text-status-paid-foreground"
            >
              {isProcessing ? 'Processando...' : 'Confirmar Pagamento'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* WhatsApp Report Dialog */}
      <Dialog open={isReportDialogOpen} onOpenChange={setIsReportDialogOpen}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl flex items-center gap-2">
              <MessageCircle className="h-5 w-5 text-green-600" />
              Relatório de Comissões por WhatsApp
            </DialogTitle>
            <DialogDescription className="pt-2">
              Informe o número de WhatsApp para enviar o relatório com os {selectedRecords.length} pedido(s) selecionado(s).
            </DialogDescription>
          </DialogHeader>

          <div className="py-2 space-y-2">
            <Label htmlFor="whatsapp-phone">Número de WhatsApp</Label>
            <Input
              id="whatsapp-phone"
              type="tel"
              inputMode="tel"
              placeholder="(11) 91234-5678"
              value={whatsappPhone}
              onChange={(e) => setWhatsappPhone(formatPhone(e.target.value))}
              className="bg-background"
            />
            <p className="text-xs text-muted-foreground">
              Informe o DDD + número. O envio será feito para 55 + DDD + número.
            </p>
          </div>

          <div className="bg-muted/40 border border-border rounded-lg p-3 max-h-48 overflow-y-auto">
            <p className="text-xs font-semibold text-muted-foreground mb-1">Pré-visualização da mensagem:</p>
            <pre className="text-xs text-foreground whitespace-pre-wrap font-sans">{buildReportMessage()}</pre>
          </div>

          <div className="bg-muted/40 p-4 rounded-lg border border-border flex justify-between items-center">
            <span className="text-sm text-muted-foreground font-medium">Total a Pagar</span>
            <span className="text-xl font-bold text-primary">{formatCurrency(totalSelectedValue)}</span>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={() => setIsReportDialogOpen(false)}
              disabled={sendingReport}
            >
              Cancelar
            </Button>
            <Button
              onClick={handleSendReport}
              disabled={sendingReport}
              className="bg-green-600 hover:bg-green-700 text-white"
            >
              <Send className="h-4 w-4 mr-2" />
              Enviar pelo WhatsApp
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </TooltipProvider>
  );
};

export default ContasAPagarPage;
