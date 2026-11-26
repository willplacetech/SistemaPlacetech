import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Helmet } from 'react-helmet';
import pb from '@/lib/pocketbaseClient.js';
import { calculateCommission } from '@/lib/calculateCommission.js';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Calendar, Filter, X, Printer, DollarSign, TrendingUp, ShoppingBag, Users, Package, Truck, RefreshCw, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';

const formatCurrency = (val) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val || 0);
const formatNumber = (val) => new Intl.NumberFormat('pt-BR').format(val || 0);
const formatDate = (dateString) => {
  if (!dateString) return '';
  return new Date(dateString).toLocaleDateString('pt-BR');
};

const RelatoriosPage = () => {
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [data, setData] = useState(null);

  const isDateInRange = useCallback((dateString) => {
    if (!dateString) return false;
    const d = new Date(dateString);
    if (isNaN(d.getTime())) return false;
    if (startDate) {
      const start = new Date(`${startDate}T00:00:00`);
      if (d < start) return false;
    }
    if (endDate) {
      const end = new Date(`${endDate}T23:59:59`);
      if (d > end) return false;
    }
    return true;
  }, [startDate, endDate]);

  const fetchReports = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [allPedidos, allItens, allFaturamentos, contasAPagar] = await Promise.all([
        pb.collection('pedidos').getFullList({ $autoCancel: false }),
        pb.collection('itens_pedido').getFullList({ $autoCancel: false }),
        pb.collection('faturamentos').getFullList({ $autoCancel: false }),
        pb.collection('contas_a_pagar').getFullList({ $autoCancel: false })
      ]);

      // Faturamentos in period
      const validFaturamentos = allFaturamentos.filter(f => isDateInRange(f.data_faturamento));
      const validPedidoIds = new Set(validFaturamentos.map(f => f.pedido_id));
      const faturadoPedidos = allPedidos.filter(p => p.status === 'Faturado' && validPedidoIds.has(p.id));
      const faturadoPedidoIds = new Set(faturadoPedidos.map(p => p.id));
      const faturadoItens = allItens.filter(i => faturadoPedidoIds.has(i.pedido_id));

      // Order totals helper
      const orderTotals = {};
      allItens.forEach(i => {
        orderTotals[i.pedido_id] = (orderTotals[i.pedido_id] || 0) + (i.preco_venda_revenda * i.quantidade);
      });
      const orderTotalsLoja = {};
      allItens.forEach(i => {
        orderTotalsLoja[i.pedido_id] = (orderTotalsLoja[i.pedido_id] || 0) + (i.preco_venda_loja * i.quantidade);
      });
      const orderCusto = {};
      allItens.forEach(i => {
        orderCusto[i.pedido_id] = (orderCusto[i.pedido_id] || 0) + (i.preco_custo * i.quantidade);
      });

      // ===== 1. Faturamento por Período =====
      let totalFaturado = 0;
      faturadoItens.forEach(i => { totalFaturado += (i.preco_venda_revenda * i.quantidade); });
      const qtdPedidos = faturadoPedidos.length;
      const uniqueClients = new Set(faturadoPedidos.map(p => p.cliente)).size;
      const ticketMedio = uniqueClients > 0 ? totalFaturado / uniqueClients : 0;

      const faturamentoOrders = faturadoPedidos.map(p => ({
        numero_pedido: p.numero_pedido,
        cliente: p.cliente,
        vendedor: p.vendedor || '-',
        valor: orderTotals[p.id] || 0
      })).sort((a, b) => b.valor - a.valor);

      // ===== 2. Margem de Lucro =====
      let totalLucro = 0;
      let totalWeightedRoi = 0;
      let totalItemsQuantity = 0;
      const itemsByOrder = {};
      faturadoItens.forEach(item => {
        if (!itemsByOrder[item.pedido_id]) itemsByOrder[item.pedido_id] = [];
        itemsByOrder[item.pedido_id].push(item);
      });

      Object.keys(itemsByOrder).forEach(pedidoId => {
        const orderItems = itemsByOrder[pedidoId];
        const fat = validFaturamentos.find(f => f.pedido_id === pedidoId);
        const freteTotal = fat?.frete || 0;
        const unidadesNoPedido = orderItems.reduce((sum, i) => sum + (i.quantidade || 0), 0);
        const fretePorUnidade = unidadesNoPedido > 0 ? (freteTotal / unidadesNoPedido) : 0;

        orderItems.forEach(item => {
          const pLoja = item.preco_venda_loja || 0;
          const pCusto = item.preco_custo || 0;
          const qtd = item.quantidade || 0;
          totalLucro += ((pLoja - pCusto) * qtd) - (fretePorUnidade * qtd);
          if (pLoja > 0 && qtd > 0) {
            const roiItem = ((pLoja - pCusto) - fretePorUnidade) / pLoja * 100;
            totalWeightedRoi += (roiItem * qtd);
            totalItemsQuantity += qtd;
          }
        });
      });

      const roiMedio = totalItemsQuantity > 0 ? (totalWeightedRoi / totalItemsQuantity) : 0;
      const margemMedia = totalFaturado > 0 ? (totalLucro / totalFaturado) * 100 : 0;

      // ===== 3. Vendedores que Mais Venderam =====
      const sellersMap = {};
      faturadoItens.forEach(i => {
        const v = i.vendedor || 'Desconhecido';
        if (!sellersMap[v]) sellersMap[v] = { vendedor: v, pedidosIds: new Set(), total: 0, quantidade: 0 };
        sellersMap[v].pedidosIds.add(i.pedido_id);
        sellersMap[v].total += (i.preco_venda_revenda * i.quantidade);
        sellersMap[v].quantidade += (i.quantidade || 0);
      });
      const sellersRanking = Object.values(sellersMap)
        .map(s => ({ vendedor: s.vendedor, qtdPedidos: s.pedidosIds.size, total: s.total, quantidade: s.quantidade }))
        .sort((a, b) => b.total - a.total);

      // ===== 4. Clientes que Mais Compraram =====
      const clientsMap = {};
      faturadoPedidos.forEach(p => {
        const c = p.cliente || 'Desconhecido';
        if (!clientsMap[c]) clientsMap[c] = { cliente: c, qtdPedidos: 0, total: 0 };
        clientsMap[c].qtdPedidos++;
        clientsMap[c].total += (orderTotals[p.id] || 0);
      });
      const clientsRanking = Object.values(clientsMap).sort((a, b) => b.total - a.total);

      // ===== 5. Produtos Mais Vendidos =====
      const productsMap = {};
      faturadoItens.forEach(i => {
        const p = i.produto || 'Desconhecido';
        if (!productsMap[p]) productsMap[p] = { produto: p, quantidade: 0, total: 0, pedidos: new Set() };
        productsMap[p].quantidade += (i.quantidade || 0);
        productsMap[p].total += (i.preco_venda_revenda * i.quantidade);
        productsMap[p].pedidos.add(i.pedido_id);
      });
      const productsRanking = Object.values(productsMap)
        .map(p => ({ produto: p.produto, quantidade: p.quantidade, total: p.total, qtdPedidos: p.pedidos.size }))
        .sort((a, b) => b.quantidade - a.quantidade);

      // ===== 6. Análise de Frete =====
      let totalFrete = 0;
      const freightByOrder = [];
      validFaturamentos.forEach(f => {
        const frete = f.frete || 0;
        totalFrete += frete;
        const pedido = allPedidos.find(p => p.id === f.pedido_id);
        freightByOrder.push({
          numero_pedido: pedido?.numero_pedido || '-',
          cliente: pedido?.cliente || '-',
          frete,
          valor_pedido: orderTotals[f.pedido_id] || 0,
          data_faturamento: f.data_faturamento
        });
      });
      freightByOrder.sort((a, b) => b.frete - a.frete);
      const freteMedio = validFaturamentos.length > 0 ? totalFrete / validFaturamentos.length : 0;
      const maiorFrete = freightByOrder.length > 0 ? freightByOrder[0].frete : 0;

      // ===== 7. Análise de Comissões Pagas =====
      const contasInPeriod = contasAPagar.filter(c => isDateInRange(c.data_pedido));
      const comissoesPagas = contasInPeriod.filter(c => c.status_pagamento === 'Pago');
      const comissoesPendentes = contasInPeriod.filter(c => c.status_pagamento === 'Pendente');
      const totalComissaoPaga = comissoesPagas.reduce((sum, c) => sum + (c.valor_total_comissao || 0), 0);
      const totalComissaoPendente = comissoesPendentes.reduce((sum, c) => sum + (c.valor_total_comissao || 0), 0);

      // Comissões por vendedor
      const comissaoBySeller = {};
      contasInPeriod.forEach(c => {
        const pedido = allPedidos.find(p => p.id === c.pedido_id);
        const itens = allItens.filter(i => i.pedido_id === c.pedido_id);
        const vendedor = (itens[0]?.vendedor) || pedido?.vendedor || 'Desconhecido';
        if (!comissaoBySeller[vendedor]) comissaoBySeller[vendedor] = { vendedor, pago: 0, pendente: 0, total: 0, qtd: 0 };
        const valor = c.valor_total_comissao || 0;
        comissaoBySeller[vendedor].total += valor;
        comissaoBySeller[vendedor].qtd++;
        if (c.status_pagamento === 'Pago') comissaoBySeller[vendedor].pago += valor;
        else comissaoBySeller[vendedor].pendente += valor;
      });
      const comissaoSellersRanking = Object.values(comissaoBySeller).sort((a, b) => b.total - a.total);

      setData({
        faturamento: { totalFaturado, qtdPedidos, ticketMedio, uniqueClients, orders: faturamentoOrders },
        margem: { totalLucro, roiMedio, margemMedia, totalFaturado },
        sellers: sellersRanking,
        clients: clientsRanking,
        products: productsRanking,
        frete: { totalFrete, freteMedio, maiorFrete, orders: freightByOrder, qtdFaturamentos: validFaturamentos.length },
        comissoes: { totalComissaoPaga, totalComissaoPendente, qtdPagas: comissoesPagas.length, qtdPendentes: comissoesPendentes.length, sellers: comissaoSellersRanking }
      });
      setLoading(false);
    } catch (err) {
      console.error('Error fetching reports data:', err);
      setError('Falha ao processar os relatórios. Tente novamente.');
      setLoading(false);
      toast.error('Erro ao carregar relatórios');
    }
  }, [isDateInRange]);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  const handleApplyFilter = (e) => {
    e.preventDefault();
    fetchReports();
  };

  const handleClearFilters = () => {
    setStartDate('');
    setEndDate('');
    toast.success('Filtros limpos com sucesso');
    if (!startDate && !endDate) {
      fetchReports();
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const periodLabel = useMemo(() => {
    if (!startDate && !endDate) return 'Todo o período';
    if (startDate && endDate) return `${formatDate(startDate)} a ${formatDate(endDate)}`;
    if (startDate) return `A partir de ${formatDate(startDate)}`;
    return `Até ${formatDate(endDate)}`;
  }, [startDate, endDate]);

  const currentDateStr = new Date().toLocaleString('pt-BR');

  const MetricCard = ({ title, value, subtitle, icon: Icon, colorClass }) => (
    <Card className="flex flex-col h-full border border-border shadow-sm rounded-2xl">
      <CardContent className="p-6 flex-1 flex flex-col justify-between">
        <div className="flex items-start justify-between">
          <div className="space-y-2">
            <p className="text-sm font-medium text-muted-foreground">{title}</p>
            <p className={`text-3xl font-bold tracking-tight tabular-nums-custom ${colorClass || 'text-foreground'}`}>
              {value}
            </p>
          </div>
          <div className="p-3 rounded-2xl bg-muted/50 text-muted-foreground">
            <Icon className="h-6 w-6" />
          </div>
        </div>
        {subtitle && (
          <div className="mt-4 pt-4 border-t border-border/50 text-sm text-muted-foreground">
            {subtitle}
          </div>
        )}
      </CardContent>
    </Card>
  );

  if (error) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center p-4">
        <Card className="max-w-md w-full text-center border-border shadow-lg">
          <CardContent className="pt-10 pb-8 space-y-4">
            <div className="mx-auto w-16 h-16 rounded-full bg-destructive/10 flex items-center justify-center mb-4">
              <AlertCircle className="h-8 w-8 text-destructive" />
            </div>
            <h2 className="text-2xl font-bold">Erro nos Relatórios</h2>
            <p className="text-muted-foreground">{error}</p>
            <Button onClick={fetchReports} className="mt-4 btn-action">
              <RefreshCw className="mr-2 h-4 w-4" /> Recarregar
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <>
      <Helmet>
        <title>Relatórios - Placetech</title>
        <meta name="description" content="Relatórios gerenciais de faturamento, margem, vendedores, clientes, produtos, frete e comissões." />
      </Helmet>

      {/* Main UI - hidden during print */}
      <div className="container mx-auto px-4 py-8 max-w-7xl space-y-8 print:hidden">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div>
            <h1 className="text-3xl md:text-4xl font-bold text-foreground">Relatórios</h1>
            <p className="text-muted-foreground mt-1 text-lg">Análises gerenciais com filtro de período.</p>
          </div>

          <form onSubmit={handleApplyFilter} className="flex flex-wrap items-end gap-3 bg-card p-3 rounded-2xl border border-border shadow-sm">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-muted-foreground px-1 uppercase tracking-wider">Data Inicial</label>
              <div className="relative">
                <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="pl-9 bg-transparent border-muted-foreground/20 hover:border-primary/50 transition-colors"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-muted-foreground px-1 uppercase tracking-wider">Data Final</label>
              <div className="relative">
                <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="pl-9 bg-transparent border-muted-foreground/20 hover:border-primary/50 transition-colors"
                />
              </div>
            </div>
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={handleClearFilters} className="gap-2" title="Limpar Filtros">
                <X className="h-4 w-4" /> Limpar
              </Button>
              <Button type="submit" className="btn-action gap-2 bg-foreground text-background hover:bg-foreground/90">
                <Filter className="h-4 w-4" /> Filtrar
              </Button>
              <Button type="button" variant="outline" onClick={handlePrint} className="gap-2" title="Imprimir Relatório">
                <Printer className="h-4 w-4" /> Imprimir
              </Button>
            </div>
          </form>
        </div>

        {loading ? (
          <div className="space-y-8 animate-pulse">
            <Skeleton className="h-12 w-full rounded-xl" />
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1,2,3].map(i => <Skeleton key={i} className="h-40 rounded-2xl" />)}
            </div>
            <Skeleton className="h-96 rounded-2xl" />
          </div>
        ) : (
          <Tabs defaultValue="faturamento" className="w-full">
            <TabsList className="grid w-full grid-cols-2 md:grid-cols-4 lg:grid-cols-7 h-auto py-1 bg-muted/50">
              <TabsTrigger value="faturamento" className="text-xs md:text-sm">Faturamento</TabsTrigger>
              <TabsTrigger value="margem" className="text-xs md:text-sm">Margem</TabsTrigger>
              <TabsTrigger value="vendedores" className="text-xs md:text-sm">Vendedores</TabsTrigger>
              <TabsTrigger value="clientes" className="text-xs md:text-sm">Clientes</TabsTrigger>
              <TabsTrigger value="produtos" className="text-xs md:text-sm">Produtos</TabsTrigger>
              <TabsTrigger value="frete" className="text-xs md:text-sm">Frete</TabsTrigger>
              <TabsTrigger value="comissoes" className="text-xs md:text-sm">Comissões</TabsTrigger>
            </TabsList>

            {/* 1. Faturamento por Período */}
            <TabsContent value="faturamento" className="space-y-6 mt-6">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                <MetricCard title="Total Faturado" value={formatCurrency(data.faturamento.totalFaturado)} subtitle="Pedidos faturados no período" icon={DollarSign} colorClass="text-primary" />
                <MetricCard title="Qtd. de Pedidos" value={formatNumber(data.faturamento.qtdPedidos)} subtitle="Pedidos faturados" icon={ShoppingBag} />
                <MetricCard title="Ticket Médio" value={formatCurrency(data.faturamento.ticketMedio)} subtitle="Por cliente (faturados)" icon={Users} />
              </div>
              <Card className="border border-border shadow-sm rounded-2xl overflow-hidden">
                <CardHeader className="bg-muted/30 border-b border-border/50">
                  <CardTitle className="text-xl">Pedidos Faturados no Período</CardTitle>
                  <CardDescription>{data.faturamento.qtdPedidos} pedido(s) • {data.faturamento.uniqueClients} cliente(s)</CardDescription>
                </CardHeader>
                <CardContent className="p-0">
                  <Table>
                    <TableHeader className="bg-transparent">
                      <TableRow className="hover:bg-transparent">
                        <TableHead className="pl-6 font-medium">Pedido</TableHead>
                        <TableHead className="font-medium">Cliente</TableHead>
                        <TableHead className="font-medium">Vendedor</TableHead>
                        <TableHead className="text-right pr-6 font-medium">Valor</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.faturamento.orders.length === 0 ? (
                        <TableRow><TableCell colSpan={4} className="text-center py-8 text-muted-foreground">Nenhum pedido faturado no período</TableCell></TableRow>
                      ) : data.faturamento.orders.map((o) => (
                        <TableRow key={o.numero_pedido} className="hover:bg-muted/50 transition-colors">
                          <TableCell className="pl-6 font-medium">{o.numero_pedido}</TableCell>
                          <TableCell className="text-muted-foreground truncate max-w-[200px]">{o.cliente}</TableCell>
                          <TableCell className="text-muted-foreground">{o.vendedor}</TableCell>
                          <TableCell className="text-right pr-6 font-bold tabular-nums-custom text-primary">{formatCurrency(o.valor)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </TabsContent>

            {/* 2. Margem de Lucro */}
            <TabsContent value="margem" className="space-y-6 mt-6">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                <MetricCard title="Lucro Total" value={formatCurrency(data.margem.totalLucro)} subtitle="Venda loja - custo - frete" icon={DollarSign} colorClass={data.margem.totalLucro >= 0 ? 'text-status-paid' : 'text-destructive'} />
                <MetricCard title="Margem Média" value={`${data.margem.margemMedia.toFixed(2)}%`} subtitle="Lucro / total faturado" icon={TrendingUp} colorClass={data.margem.margemMedia >= 0 ? 'text-status-paid' : 'text-destructive'} />
                <MetricCard title="ROI Médio" value={`${data.margem.roiMedio.toFixed(2)}%`} subtitle="((Venda loja - custo) - frete) / venda loja" icon={TrendingUp} colorClass={data.margem.roiMedio > 0 ? 'text-status-paid' : 'text-foreground'} />
              </div>
              <Card className="border border-border shadow-sm rounded-2xl">
                <CardContent className="p-6">
                  <p className="text-sm text-muted-foreground">
                    A análise de margem considera apenas pedidos <strong className="text-foreground">faturados</strong> dentro do período selecionado.
                    O lucro é calculado como <em>(preço de venda loja - preço de custo) × quantidade - frete proporcional</em>.
                  </p>
                </CardContent>
              </Card>
            </TabsContent>

            {/* 3. Vendedores */}
            <TabsContent value="vendedores" className="space-y-6 mt-6">
              <Card className="border border-border shadow-sm rounded-2xl overflow-hidden">
                <CardHeader className="bg-muted/30 border-b border-border/50">
                  <CardTitle className="text-xl">Ranking de Vendedores</CardTitle>
                  <CardDescription>Por valor vendido (pedidos faturados no período)</CardDescription>
                </CardHeader>
                <CardContent className="p-0">
                  <Table>
                    <TableHeader className="bg-transparent">
                      <TableRow className="hover:bg-transparent">
                        <TableHead className="pl-6 font-medium w-16">#</TableHead>
                        <TableHead className="font-medium">Vendedor</TableHead>
                        <TableHead className="text-center font-medium">Pedidos</TableHead>
                        <TableHead className="text-center font-medium">Itens</TableHead>
                        <TableHead className="text-right pr-6 font-medium">Total Vendido</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.sellers.length === 0 ? (
                        <TableRow><TableCell colSpan={5} className="text-center py-8 text-muted-foreground">Nenhum dado encontrado</TableCell></TableRow>
                      ) : data.sellers.map((s, idx) => (
                        <TableRow key={s.vendedor} className="hover:bg-muted/50 transition-colors">
                          <TableCell className="pl-6 font-bold text-muted-foreground">{idx + 1}º</TableCell>
                          <TableCell className="font-medium">{s.vendedor}</TableCell>
                          <TableCell className="text-center text-muted-foreground">{s.qtdPedidos}</TableCell>
                          <TableCell className="text-center text-muted-foreground">{formatNumber(s.quantidade)}</TableCell>
                          <TableCell className="text-right pr-6 font-bold tabular-nums-custom text-primary">{formatCurrency(s.total)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </TabsContent>

            {/* 4. Clientes */}
            <TabsContent value="clientes" className="space-y-6 mt-6">
              <Card className="border border-border shadow-sm rounded-2xl overflow-hidden">
                <CardHeader className="bg-muted/30 border-b border-border/50">
                  <CardTitle className="text-xl">Ranking de Clientes</CardTitle>
                  <CardDescription>Por valor gasto (pedidos faturados no período)</CardDescription>
                </CardHeader>
                <CardContent className="p-0">
                  <Table>
                    <TableHeader className="bg-transparent">
                      <TableRow className="hover:bg-transparent">
                        <TableHead className="pl-6 font-medium w-16">#</TableHead>
                        <TableHead className="font-medium">Cliente</TableHead>
                        <TableHead className="text-center font-medium">Pedidos</TableHead>
                        <TableHead className="text-right pr-6 font-medium">Total Gasto</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.clients.length === 0 ? (
                        <TableRow><TableCell colSpan={4} className="text-center py-8 text-muted-foreground">Nenhum dado encontrado</TableCell></TableRow>
                      ) : data.clients.map((c, idx) => (
                        <TableRow key={c.cliente} className="hover:bg-muted/50 transition-colors">
                          <TableCell className="pl-6 font-bold text-muted-foreground">{idx + 1}º</TableCell>
                          <TableCell className="font-medium truncate max-w-[300px]">{c.cliente}</TableCell>
                          <TableCell className="text-center text-muted-foreground">{c.qtdPedidos}</TableCell>
                          <TableCell className="text-right pr-6 font-bold tabular-nums-custom">{formatCurrency(c.total)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </TabsContent>

            {/* 5. Produtos */}
            <TabsContent value="produtos" className="space-y-6 mt-6">
              <Card className="border border-border shadow-sm rounded-2xl overflow-hidden">
                <CardHeader className="bg-muted/30 border-b border-border/50">
                  <CardTitle className="text-xl">Ranking de Produtos</CardTitle>
                  <CardDescription>Por quantidade vendida (pedidos faturados no período)</CardDescription>
                </CardHeader>
                <CardContent className="p-0">
                  <Table>
                    <TableHeader className="bg-transparent">
                      <TableRow className="hover:bg-transparent">
                        <TableHead className="pl-6 font-medium w-16">#</TableHead>
                        <TableHead className="font-medium">Produto</TableHead>
                        <TableHead className="text-center font-medium">Pedidos</TableHead>
                        <TableHead className="text-center font-medium">Quantidade</TableHead>
                        <TableHead className="text-right pr-6 font-medium">Total Vendido</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.products.length === 0 ? (
                        <TableRow><TableCell colSpan={5} className="text-center py-8 text-muted-foreground">Nenhum dado encontrado</TableCell></TableRow>
                      ) : data.products.map((p, idx) => (
                        <TableRow key={p.produto} className="hover:bg-muted/50 transition-colors">
                          <TableCell className="pl-6 font-bold text-muted-foreground">{idx + 1}º</TableCell>
                          <TableCell className="font-medium truncate max-w-[300px]">{p.produto}</TableCell>
                          <TableCell className="text-center text-muted-foreground">{p.qtdPedidos}</TableCell>
                          <TableCell className="text-center text-muted-foreground">{formatNumber(p.quantidade)}</TableCell>
                          <TableCell className="text-right pr-6 font-bold tabular-nums-custom text-primary">{formatCurrency(p.total)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </TabsContent>

            {/* 6. Frete */}
            <TabsContent value="frete" className="space-y-6 mt-6">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                <MetricCard title="Total de Frete" value={formatCurrency(data.frete.totalFrete)} subtitle={`${data.frete.qtdFaturamentos} faturamento(s)`} icon={Truck} colorClass="text-primary" />
                <MetricCard title="Frete Médio" value={formatCurrency(data.frete.freteMedio)} subtitle="Por faturamento" icon={Truck} />
                <MetricCard title="Maior Frete" value={formatCurrency(data.frete.maiorFrete)} subtitle="Em um único pedido" icon={Truck} />
              </div>
              <Card className="border border-border shadow-sm rounded-2xl overflow-hidden">
                <CardHeader className="bg-muted/30 border-b border-border/50">
                  <CardTitle className="text-xl">Frete por Pedido</CardTitle>
                  <CardDescription>Ordenado pelo maior frete</CardDescription>
                </CardHeader>
                <CardContent className="p-0">
                  <Table>
                    <TableHeader className="bg-transparent">
                      <TableRow className="hover:bg-transparent">
                        <TableHead className="pl-6 font-medium">Pedido</TableHead>
                        <TableHead className="font-medium">Cliente</TableHead>
                        <TableHead className="text-right font-medium">Valor Pedido</TableHead>
                        <TableHead className="text-right font-medium">Frete</TableHead>
                        <TableHead className="text-right pr-6 font-medium">% do Pedido</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.frete.orders.length === 0 ? (
                        <TableRow><TableCell colSpan={5} className="text-center py-8 text-muted-foreground">Nenhum dado encontrado</TableCell></TableRow>
                      ) : data.frete.orders.map((o) => (
                        <TableRow key={o.numero_pedido} className="hover:bg-muted/50 transition-colors">
                          <TableCell className="pl-6 font-medium">{o.numero_pedido}</TableCell>
                          <TableCell className="text-muted-foreground truncate max-w-[200px]">{o.cliente}</TableCell>
                          <TableCell className="text-right text-muted-foreground">{formatCurrency(o.valor_pedido)}</TableCell>
                          <TableCell className="text-right font-medium">{formatCurrency(o.frete)}</TableCell>
                          <TableCell className="text-right pr-6 text-muted-foreground tabular-nums-custom">
                            {o.valor_pedido > 0 ? `${((o.frete / o.valor_pedido) * 100).toFixed(1)}%` : '-'}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </TabsContent>

            {/* 7. Comissões */}
            <TabsContent value="comissoes" className="space-y-6 mt-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                <MetricCard title="Comissões Pagas" value={formatCurrency(data.comissoes.totalComissaoPaga)} subtitle={`${data.comissoes.qtdPagas} registro(s)`} icon={DollarSign} colorClass="text-status-paid" />
                <MetricCard title="Comissões Pendentes" value={formatCurrency(data.comissoes.totalComissaoPendente)} subtitle={`${data.comissoes.qtdPendentes} registro(s)`} icon={DollarSign} colorClass="text-status-pending" />
                <MetricCard title="Total Geral" value={formatCurrency(data.comissoes.totalComissaoPaga + data.comissoes.totalComissaoPendente)} subtitle="Pagas + pendentes" icon={DollarSign} colorClass="text-primary" />
                <MetricCard title="Qtd. Registros" value={formatNumber(data.comissoes.qtdPagas + data.comissoes.qtdPendentes)} subtitle="No período" icon={ShoppingBag} />
              </div>
              <Card className="border border-border shadow-sm rounded-2xl overflow-hidden">
                <CardHeader className="bg-muted/30 border-b border-border/50">
                  <CardTitle className="text-xl">Comissões por Vendedor</CardTitle>
                  <CardDescription>Baseado nas contas a pagar no período</CardDescription>
                </CardHeader>
                <CardContent className="p-0">
                  <Table>
                    <TableHeader className="bg-transparent">
                      <TableRow className="hover:bg-transparent">
                        <TableHead className="pl-6 font-medium">Vendedor</TableHead>
                        <TableHead className="text-center font-medium">Registros</TableHead>
                        <TableHead className="text-right font-medium">Pago</TableHead>
                        <TableHead className="text-right font-medium">Pendente</TableHead>
                        <TableHead className="text-right pr-6 font-medium">Total</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.comissoes.sellers.length === 0 ? (
                        <TableRow><TableCell colSpan={5} className="text-center py-8 text-muted-foreground">Nenhum dado encontrado</TableCell></TableRow>
                      ) : data.comissoes.sellers.map((s) => (
                        <TableRow key={s.vendedor} className="hover:bg-muted/50 transition-colors">
                          <TableCell className="pl-6 font-medium">{s.vendedor}</TableCell>
                          <TableCell className="text-center text-muted-foreground">{s.qtd}</TableCell>
                          <TableCell className="text-right text-status-paid font-medium">{formatCurrency(s.pago)}</TableCell>
                          <TableCell className="text-right text-status-pending font-medium">{formatCurrency(s.pendente)}</TableCell>
                          <TableCell className="text-right pr-6 font-bold tabular-nums-custom">{formatCurrency(s.total)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        )}
      </div>

      {/* Print-Only Layout */}
      <div className="hidden print:block bg-white text-black p-8 w-full max-w-none m-0">
        <div className="mb-8 border-b border-gray-300 pb-6">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Relatórios Gerenciais - Placetech</h1>
          <p className="text-gray-600">Gerado em: {currentDateStr}</p>
          <p className="text-gray-600 mt-1"><span className="font-semibold">Período:</span> {periodLabel}</p>
        </div>

        {data && (
          <div className="space-y-8">
            {/* Faturamento */}
            <section>
              <h2 className="text-xl font-bold text-gray-900 mb-3 border-b border-gray-300 pb-1">Faturamento por Período</h2>
              <div className="grid grid-cols-3 gap-4 mb-4">
                <div><p className="text-xs text-gray-600 uppercase">Total Faturado</p><p className="text-lg font-bold">{formatCurrency(data.faturamento.totalFaturado)}</p></div>
                <div><p className="text-xs text-gray-600 uppercase">Qtd. Pedidos</p><p className="text-lg font-bold">{formatNumber(data.faturamento.qtdPedidos)}</p></div>
                <div><p className="text-xs text-gray-600 uppercase">Ticket Médio</p><p className="text-lg font-bold">{formatCurrency(data.faturamento.ticketMedio)}</p></div>
              </div>
            </section>

            {/* Margem */}
            <section>
              <h2 className="text-xl font-bold text-gray-900 mb-3 border-b border-gray-300 pb-1">Margem de Lucro</h2>
              <div className="grid grid-cols-3 gap-4 mb-4">
                <div><p className="text-xs text-gray-600 uppercase">Lucro Total</p><p className="text-lg font-bold">{formatCurrency(data.margem.totalLucro)}</p></div>
                <div><p className="text-xs text-gray-600 uppercase">Margem Média</p><p className="text-lg font-bold">{data.margem.margemMedia.toFixed(2)}%</p></div>
                <div><p className="text-xs text-gray-600 uppercase">ROI Médio</p><p className="text-lg font-bold">{data.margem.roiMedio.toFixed(2)}%</p></div>
              </div>
            </section>

            {/* Vendedores */}
            <section>
              <h2 className="text-xl font-bold text-gray-900 mb-3 border-b border-gray-300 pb-1">Vendedores que Mais Venderam</h2>
              <table className="w-full border-collapse text-sm mb-2">
                <thead><tr className="border-b border-gray-400">
                  <th className="py-2 px-2 text-left">#</th><th className="py-2 px-2 text-left">Vendedor</th>
                  <th className="py-2 px-2 text-center">Pedidos</th><th className="py-2 px-2 text-right">Total Vendido</th>
                </tr></thead>
                <tbody>
                  {data.sellers.map((s, i) => (
                    <tr key={s.vendedor} className="border-b border-gray-200">
                      <td className="py-2 px-2">{i+1}º</td><td className="py-2 px-2">{s.vendedor}</td>
                      <td className="py-2 px-2 text-center">{s.qtdPedidos}</td><td className="py-2 px-2 text-right">{formatCurrency(s.total)}</td>
                    </tr>
                  ))}
                  {data.sellers.length === 0 && <tr><td colSpan={4} className="py-4 text-center text-gray-500">Sem dados</td></tr>}
                </tbody>
              </table>
            </section>

            {/* Clientes */}
            <section>
              <h2 className="text-xl font-bold text-gray-900 mb-3 border-b border-gray-300 pb-1">Clientes que Mais Compraram</h2>
              <table className="w-full border-collapse text-sm mb-2">
                <thead><tr className="border-b border-gray-400">
                  <th className="py-2 px-2 text-left">#</th><th className="py-2 px-2 text-left">Cliente</th>
                  <th className="py-2 px-2 text-center">Pedidos</th><th className="py-2 px-2 text-right">Total Gasto</th>
                </tr></thead>
                <tbody>
                  {data.clients.map((c, i) => (
                    <tr key={c.cliente} className="border-b border-gray-200">
                      <td className="py-2 px-2">{i+1}º</td><td className="py-2 px-2">{c.cliente}</td>
                      <td className="py-2 px-2 text-center">{c.qtdPedidos}</td><td className="py-2 px-2 text-right">{formatCurrency(c.total)}</td>
                    </tr>
                  ))}
                  {data.clients.length === 0 && <tr><td colSpan={4} className="py-4 text-center text-gray-500">Sem dados</td></tr>}
                </tbody>
              </table>
            </section>

            {/* Produtos */}
            <section>
              <h2 className="text-xl font-bold text-gray-900 mb-3 border-b border-gray-300 pb-1">Produtos Mais Vendidos</h2>
              <table className="w-full border-collapse text-sm mb-2">
                <thead><tr className="border-b border-gray-400">
                  <th className="py-2 px-2 text-left">#</th><th className="py-2 px-2 text-left">Produto</th>
                  <th className="py-2 px-2 text-center">Quantidade</th><th className="py-2 px-2 text-right">Total Vendido</th>
                </tr></thead>
                <tbody>
                  {data.products.map((p, i) => (
                    <tr key={p.produto} className="border-b border-gray-200">
                      <td className="py-2 px-2">{i+1}º</td><td className="py-2 px-2">{p.produto}</td>
                      <td className="py-2 px-2 text-center">{formatNumber(p.quantidade)}</td><td className="py-2 px-2 text-right">{formatCurrency(p.total)}</td>
                    </tr>
                  ))}
                  {data.products.length === 0 && <tr><td colSpan={4} className="py-4 text-center text-gray-500">Sem dados</td></tr>}
                </tbody>
              </table>
            </section>

            {/* Frete */}
            <section>
              <h2 className="text-xl font-bold text-gray-900 mb-3 border-b border-gray-300 pb-1">Análise de Frete</h2>
              <div className="grid grid-cols-3 gap-4 mb-3">
                <div><p className="text-xs text-gray-600 uppercase">Total Frete</p><p className="text-lg font-bold">{formatCurrency(data.frete.totalFrete)}</p></div>
                <div><p className="text-xs text-gray-600 uppercase">Frete Médio</p><p className="text-lg font-bold">{formatCurrency(data.frete.freteMedio)}</p></div>
                <div><p className="text-xs text-gray-600 uppercase">Maior Frete</p><p className="text-lg font-bold">{formatCurrency(data.frete.maiorFrete)}</p></div>
              </div>
            </section>

            {/* Comissões */}
            <section>
              <h2 className="text-xl font-bold text-gray-900 mb-3 border-b border-gray-300 pb-1">Análise de Comissões</h2>
              <div className="grid grid-cols-3 gap-4 mb-3">
                <div><p className="text-xs text-gray-600 uppercase">Comissões Pagas</p><p className="text-lg font-bold">{formatCurrency(data.comissoes.totalComissaoPaga)}</p></div>
                <div><p className="text-xs text-gray-600 uppercase">Comissões Pendentes</p><p className="text-lg font-bold">{formatCurrency(data.comissoes.totalComissaoPendente)}</p></div>
                <div><p className="text-xs text-gray-600 uppercase">Total Geral</p><p className="text-lg font-bold">{formatCurrency(data.comissoes.totalComissaoPaga + data.comissoes.totalComissaoPendente)}</p></div>
              </div>
            </section>
          </div>
        )}

        <div className="mt-12 pt-4 border-t border-gray-200 text-center text-sm text-gray-500">
          <p>Documento gerado pelo sistema Placetech em {currentDateStr}</p>
        </div>
      </div>
    </>
  );
};

export default RelatoriosPage;
