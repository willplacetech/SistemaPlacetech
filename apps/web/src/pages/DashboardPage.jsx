import React, { useState, useEffect, useCallback } from 'react';
import { Helmet } from 'react-helmet';
import pb from '@/lib/pocketbaseClient.js';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Calendar, DollarSign, TrendingUp, TrendingDown, Users, ShoppingBag, RefreshCw, Filter, X, CheckCircle2, Wallet } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area, LineChart, Line, Legend } from 'recharts';
import { calculateCommission } from '@/lib/calculateCommission.js';
import { toast } from 'sonner';

const getCurrentMonthDateRange = () => {
  const today = new Date();
  const formatDateInput = (date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  return {
    startDate: formatDateInput(new Date(today.getFullYear(), today.getMonth(), 1)),
    endDate: formatDateInput(today)
  };
};

const DashboardPage = () => {
  const initialDateRange = getCurrentMonthDateRange();
  const [startDate, setStartDate] = useState(initialDateRange.startDate);
  const [endDate, setEndDate] = useState(initialDateRange.endDate);
  
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [metrics, setMetrics] = useState({
    comissoesPendentes: 0,
    comissoesPagas: 0,
    valorTotalVendido: 0,
    ticketMedio: 0,
    roiMedio: 0,
    prejuizoCancelamentos: 0,
    lucroObtido: 0
  });

  const [topSellers, setTopSellers] = useState([]);
  const [topClients, setTopClients] = useState([]);
  const [topProducts, setTopProducts] = useState([]);
  const [salesData, setSalesData] = useState([]);
  const [commissionsData, setCommissionsData] = useState([]);
  const [monthlySalesData, setMonthlySalesData] = useState([]);

  const formatCurrency = (val) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val || 0);

  const fetchDashboardData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [allPedidos, allItens, allFaturamentos, contasAPagar, allParcelas] = await Promise.all([
        pb.collection('pedidos').getFullList({ $autoCancel: false }),
        pb.collection('itens_pedido').getFullList({ $autoCancel: false }),
        pb.collection('faturamentos').getFullList({ $autoCancel: false }),
        pb.collection('contas_a_pagar').getFullList({ $autoCancel: false }),
        pb.collection('parcelas').getFullList({ $autoCancel: false })
      ]);

      const isDateInRange = (dateString) => {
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
      };

      // 1. Comissões a Serem Pagas (Pendente AND inside date range)
      const comissoes = contasAPagar.filter(c => {
        return c.status_pagamento === 'Pendente' && isDateInRange(c.data_pedido);
      }).reduce((sum, c) => sum + c.valor_total_comissao, 0);

      // 1b. Total de Comissões Pagas no período (pela data de pagamento)
      // Exclui pendentes e pedidos cancelados; desconta custo adicional da comissão.
      const cancelledPedidoIds = new Set(allPedidos.filter(p => p.status === 'Cancelado').map(p => p.id));
      const itensByPedidoId = {};
      allItens.forEach(it => {
        if (!itensByPedidoId[it.pedido_id]) itensByPedidoId[it.pedido_id] = [];
        itensByPedidoId[it.pedido_id].push(it);
      });
      const faturamentoByPedidoId = {};
      allFaturamentos.forEach(f => {
        if (!faturamentoByPedidoId[f.pedido_id]) faturamentoByPedidoId[f.pedido_id] = f;
      });
      const comissoesPagas = contasAPagar
        .filter(c => {
          if (c.status_pagamento !== 'Pago') return false;
          if (c.cancelado) return false;
          if (cancelledPedidoIds.has(c.pedido_id)) return false;
          return isDateInRange(c.data_pagamento);
        })
        .reduce((sum, c) => {
          const items = itensByPedidoId[c.pedido_id] || [];
          const totalRevenda = items.reduce((s, it) => s + ((Number(it.preco_venda_revenda) || 0) * (Number(it.quantidade) || 0)), 0);
          const totalLoja = items.reduce((s, it) => s + ((Number(it.preco_venda_loja) || 0) * (Number(it.quantidade) || 0)), 0);
          const fat = faturamentoByPedidoId[c.pedido_id];
          const frete = Number(fat?.frete) || 0;
          const freteIncluido = !c.frete_excluido;
          const custoAdicional = Number(c.custo_adicional) || 0;
          const { comissao } = calculateCommission(totalRevenda, totalLoja, freteIncluido ? frete : 0, custoAdicional);
          return sum + comissao;
        }, 0);

      // 2. Valor Total Vendido & 3. Ticket Médio
      const validFaturamentos = allFaturamentos.filter(f => !f.cancelado && isDateInRange(f.data_faturamento));
      const validPedidoIds = new Set(validFaturamentos.map(f => f.pedido_id));
      
      const faturadoPedidos = allPedidos.filter(p => p.status === 'Faturado' && validPedidoIds.has(p.id));
      const faturadoPedidoIds = new Set(faturadoPedidos.map(p => p.id));
      
      const faturadoItens = allItens.filter(i => faturadoPedidoIds.has(i.pedido_id));
      
      let valorTotalVendido = 0;
      faturadoItens.forEach(i => {
        valorTotalVendido += (i.preco_venda_revenda * i.quantidade);
      });

      const uniqueClients = new Set(faturadoPedidos.map(p => p.cliente)).size;
      const ticketMedio = uniqueClients > 0 ? valorTotalVendido / uniqueClients : 0;

      // 4. ROI = (Lucro Obtido ÷ Valor Total Vendido) × 100
      // Calculado após a obtenção do lucro obtido (mais abaixo).

      // 5. Prejuízos por cancelamento no período (data do cancelamento)
      const prejuizoCancelamentos = allPedidos
        .filter(p => p.status === 'Cancelado' && isDateInRange(p.data_cancelamento))
        .reduce((sum, p) => sum + (p.prejuizo || 0), 0);

      // 6. Lucro Obtido (soma por período de recebimento real das parcelas)
      // Mesma regra da coluna "Lucro Obtido" da tela de Pedidos:
      // ((Venda Loja - Preço de Custo) - Imposto PT) - Frete (quando a empresa paga o frete)
      // Filtra pelos pedidos que tiveram parcelas recebidas (data_recebimento) no período.
      const contasPagarByPedidoId = {};
      contasAPagar.forEach((c) => {
        if (!contasPagarByPedidoId[c.pedido_id]) contasPagarByPedidoId[c.pedido_id] = c;
      });

      const pedidosComRecebimentoNoPeriodo = new Set();
      allParcelas.forEach((p) => {
        if (p.cancelado) return;
        if (p.status_pagamento !== 'Recebido') return;
        if (!p.data_recebimento) return;
        if (!isDateInRange(p.data_recebimento)) return;
        if (cancelledPedidoIds.has(p.pedido_id)) return;
        pedidosComRecebimentoNoPeriodo.add(p.pedido_id);
      });

      let lucroObtido = 0;
      pedidosComRecebimentoNoPeriodo.forEach((pedidoId) => {
        const pedido = allPedidos.find((pd) => pd.id === pedidoId);
        if (!pedido) return;
        const items = itensByPedidoId[pedidoId] || [];
        const vendaLoja = items.reduce(
          (sum, item) => sum + ((Number(item.preco_venda_loja) || 0) * (Number(item.quantidade) || 0)),
          0
        );
        const precoCusto = items.reduce(
          (sum, item) => sum + ((Number(item.preco_custo) || 0) * (Number(item.quantidade) || 0)),
          0
        );
        const impostoPT = Number(pedido.imposto_placetech) || 0;
        const faturamento = faturamentoByPedidoId[pedidoId];
        const conta = contasPagarByPedidoId[pedidoId];
        const frete = Number(faturamento?.frete) || 0;
        const freteIncluido = conta ? !conta.frete_excluido : false;
        const lucro = vendaLoja - precoCusto - impostoPT - (freteIncluido ? frete : 0);
        lucroObtido += lucro;
      });

      // ROI = (Lucro Obtido ÷ Valor Total Vendido) × 100
      const roiMedio = valorTotalVendido > 0 ? (lucroObtido / valorTotalVendido) * 100 : 0;

      setMetrics({
        comissoesPendentes: comissoes,
        comissoesPagas,
        valorTotalVendido,
        ticketMedio,
        roiMedio,
        prejuizoCancelamentos,
        lucroObtido
      });

      // --- Tables Processing ---
      const cancelledIds = new Set(allPedidos.filter(p => p.status === 'Cancelado').map(p => p.id));
      const itensInPeriod = allItens.filter(i => isDateInRange(i.created) && !cancelledIds.has(i.pedido_id));
      const pedidosInPeriod = allPedidos.filter(p => isDateInRange(p.created) && p.status !== 'Cancelado');

      // Top Sellers
      const sellersMap = {};
      itensInPeriod.forEach(i => {
        const v = i.vendedor || 'Desconhecido';
        if (!sellersMap[v]) sellersMap[v] = { vendedor: v, pedidosIds: new Set(), total: 0 };
        sellersMap[v].pedidosIds.add(i.pedido_id);
        sellersMap[v].total += (i.preco_venda_revenda * i.quantidade);
      });
      
      const sellersArr = Object.values(sellersMap)
        .map(s => ({ vendedor: s.vendedor, qtdPedidos: s.pedidosIds.size, total: s.total }))
        .sort((a, b) => b.total - a.total)
        .slice(0, 5);
      
      setTopSellers(sellersArr);

      // Top Clients
      const orderTotals = {};
      allItens.forEach(i => {
        orderTotals[i.pedido_id] = (orderTotals[i.pedido_id] || 0) + (i.preco_venda_revenda * i.quantidade);
      });

      const clientsMap = {};
      pedidosInPeriod.forEach(p => {
        const c = p.cliente || 'Desconhecido';
        if (!clientsMap[c]) clientsMap[c] = { cliente: c, qtdPedidos: 0, total: 0 };
        clientsMap[c].qtdPedidos++;
        clientsMap[c].total += (orderTotals[p.id] || 0);
      });

      const clientsArr = Object.values(clientsMap)
        .sort((a, b) => b.total - a.total)
        .slice(0, 5);
        
      setTopClients(clientsArr);

      // Top Products (based on faturado items in period)
      const productsMap = {};
      faturadoItens.forEach(i => {
        const p = i.produto || 'Desconhecido';
        if (!productsMap[p]) productsMap[p] = { produto: p, quantidade: 0, total: 0 };
        productsMap[p].quantidade += (i.quantidade || 0);
        productsMap[p].total += (i.preco_venda_revenda * i.quantidade);
      });

      const productsArr = Object.values(productsMap)
        .sort((a, b) => b.quantidade - a.quantidade)
        .slice(0, 5);

      setTopProducts(productsArr);

      // --- Charts Processing ---
      const salesChartMap = {};
      faturadoPedidos.forEach(p => {
        const fat = validFaturamentos.find(f => f.pedido_id === p.id);
        if (fat && fat.data_faturamento) {
          const dStr = fat.data_faturamento.split(' ')[0]; // YYYY-MM-DD
          salesChartMap[dStr] = (salesChartMap[dStr] || 0) + (orderTotals[p.id] || 0);
        }
      });

      const cDataMap = {};
      contasAPagar.forEach(c => {
        if (c.status_pagamento !== 'Cancelado' && isDateInRange(c.data_pedido)) {
          const dStr = c.data_pedido.split(' ')[0]; // YYYY-MM-DD
          cDataMap[dStr] = (cDataMap[dStr] || 0) + c.valor_total_comissao;
        }
      });

      // Sort chronological
      const sortedSales = Object.entries(salesChartMap)
        .map(([date, total]) => ({ date, total }))
        .sort((a, b) => a.date.localeCompare(b.date));
        
      const sortedCommissions = Object.entries(cDataMap)
        .map(([date, total]) => ({ date, total }))
        .sort((a, b) => a.date.localeCompare(b.date));

      setSalesData(sortedSales);
      setCommissionsData(sortedCommissions);

      // --- Monthly Sales (comparação mês a mês) ---
      // Agrega pedidos faturados por mês (YYYY-MM) dentro do período filtrado
      const monthlyMap = {};
      faturadoPedidos.forEach(p => {
        const fat = validFaturamentos.find(f => f.pedido_id === p.id);
        if (fat && fat.data_faturamento) {
          const dStr = fat.data_faturamento.split(' ')[0]; // YYYY-MM-DD
          const monthKey = dStr.slice(0, 7); // YYYY-MM
          if (!monthlyMap[monthKey]) monthlyMap[monthKey] = { mes: monthKey, qtdPedidos: 0, valor: 0 };
          monthlyMap[monthKey].qtdPedidos += 1;
          monthlyMap[monthKey].valor += (orderTotals[p.id] || 0);
        }
      });

      const monthNames = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
      const monthlyArr = Object.entries(monthlyMap)
        .map(([key, val]) => {
          const [yr, mo] = key.split('-');
          return {
            ...val,
            mesLabel: `${monthNames[parseInt(mo, 10) - 1]}/${yr.slice(2)}`,
            mesFull: `${monthNames[parseInt(mo, 10) - 1]}/${yr}`
          };
        })
        .sort((a, b) => a.mes.localeCompare(b.mes));

      // Calcula variação percentual em relação ao mês anterior
      const monthlyWithVariation = monthlyArr.map((m, idx) => {
        let variacaoQtd = null;
        let variacaoValor = null;
        if (idx > 0) {
          const prev = monthlyArr[idx - 1];
          if (prev.qtdPedidos > 0) {
            variacaoQtd = ((m.qtdPedidos - prev.qtdPedidos) / prev.qtdPedidos) * 100;
          }
          if (prev.valor > 0) {
            variacaoValor = ((m.valor - prev.valor) / prev.valor) * 100;
          }
        }
        return { ...m, variacaoQtd, variacaoValor };
      });

      setMonthlySalesData(monthlyWithVariation);
      setLoading(false);

    } catch (err) {
      console.error('Error fetching dashboard data:', err);
      setError('Falha ao processar os indicadores. Tente novamente.');
      setLoading(false);
      toast.error('Erro ao carregar dados do dashboard');
    }
  }, [startDate, endDate]);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  const handleApplyFilter = (e) => {
    e.preventDefault();
    fetchDashboardData();
  };

  const handleClearFilters = () => {
    setStartDate('');
    setEndDate('');
    toast.success('Filtros limpos com sucesso');
    
    // If dates were already empty, the useEffect won't trigger a refetch, so we force it here
    if (!startDate && !endDate) {
      fetchDashboardData();
    }
  };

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
          <div className={`p-3 rounded-2xl bg-muted/50 text-muted-foreground`}>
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

  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      const formattedLabel = label.split('-').length === 3 
        ? `${label.split('-')[2]}/${label.split('-')[1]}/${label.split('-')[0]}` 
        : label;
        
      return (
        <div className="bg-card border border-border shadow-lg rounded-xl p-3 text-sm">
          <p className="font-medium mb-1">{formattedLabel}</p>
          <p className="text-primary font-bold tabular-nums-custom">
            {formatCurrency(payload[0].value)}
          </p>
        </div>
      );
    }
    return null;
  };

  const formatChartDate = (val) => {
    const parts = val.split('-');
    return parts.length === 3 ? `${parts[2]}/${parts[1]}` : val;
  };

  const MonthlyTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      const qtd = payload.find((p) => p.dataKey === 'qtdPedidos')?.value ?? 0;
      const valor = payload.find((p) => p.dataKey === 'valor')?.value ?? 0;
      return (
        <div className="bg-card border border-border shadow-lg rounded-xl p-3 text-sm space-y-1">
          <p className="font-medium">{label}</p>
          <p className="text-primary font-bold tabular-nums-custom">{qtd} {qtd === 1 ? 'pedido' : 'pedidos'}</p>
          <p className="text-[hsl(var(--chart-3))] font-bold tabular-nums-custom">{formatCurrency(valor)}</p>
        </div>
      );
    }
    return null;
  };

  if (error) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center p-4">
        <Card className="max-w-md w-full text-center border-border shadow-lg">
          <CardContent className="pt-10 pb-8 space-y-4">
            <div className="mx-auto w-16 h-16 rounded-full bg-destructive/10 flex items-center justify-center mb-4">
              <TrendingUp className="h-8 w-8 text-destructive" />
            </div>
            <h2 className="text-2xl font-bold">Erro no Dashboard</h2>
            <p className="text-muted-foreground">{error}</p>
            <Button onClick={fetchDashboardData} className="mt-4 btn-action">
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
        <title>Dashboard Gerencial - Placetech</title>
        <meta name="description" content="Visão geral de métricas, comissões e vendas da Placetech." />
      </Helmet>

      <div className="container mx-auto px-4 py-8 max-w-7xl space-y-8">
        
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div>
            <h1 className="text-3xl md:text-4xl font-bold text-foreground">Visão Geral</h1>
            <p className="text-muted-foreground mt-1 text-lg">Acompanhe seus principais indicadores e resultados.</p>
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
                  placeholder="Selecione uma data"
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
                  placeholder="Selecione uma data"
                />
              </div>
            </div>
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={handleClearFilters} className="gap-2" title="Limpar Filtros">
                <X className="h-4 w-4" /> Limpar
              </Button>
              <Button type="submit" className="btn-action gap-2 bg-foreground text-background hover:bg-foreground/90">
                <Filter className="h-4 w-4" /> Filtro
              </Button>
            </div>
          </form>
        </div>

        {loading ? (
          <div className="space-y-8 animate-pulse">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {[1,2,3,4,5,6,7].map(i => <Skeleton key={i} className="h-40 rounded-2xl" />)}
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Skeleton className="h-96 rounded-2xl" />
              <Skeleton className="h-96 rounded-2xl" />
            </div>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              <MetricCard 
                title="Comissões a Pagar" 
                value={formatCurrency(metrics.comissoesPendentes)}
                subtitle="Status Pendente no período"
                icon={DollarSign}
                colorClass="text-status-pending"
              />
              <MetricCard 
                title="Comissões Pagas" 
                value={formatCurrency(metrics.comissoesPagas)}
                subtitle="Comissões quitadas no período"
                icon={CheckCircle2}
                colorClass="text-status-paid"
              />
              <MetricCard 
                title="Valor Total Vendido" 
                value={formatCurrency(metrics.valorTotalVendido)}
                subtitle="Pedidos Faturados no período"
                icon={ShoppingBag}
                colorClass="text-primary"
              />
              <MetricCard 
                title="Ticket Médio" 
                value={formatCurrency(metrics.ticketMedio)}
                subtitle="Por cliente (Faturados)"
                icon={Users}
              />
              <MetricCard 
                title="ROI (Lucro Médio)" 
                value={`${metrics.roiMedio.toFixed(2)}%`}
                subtitle="Lucro obtido sobre o total vendido"
                icon={TrendingUp}
                colorClass={metrics.roiMedio > 0 ? 'text-status-paid' : 'text-foreground'}
              />
              <MetricCard 
                title="Prejuízos por Cancelamento" 
                value={formatCurrency(metrics.prejuizoCancelamentos)}
                subtitle="Pedidos cancelados no período"
                icon={TrendingDown}
                colorClass="text-status-overdue"
              />
              <MetricCard 
                title="Lucro Obtido" 
                value={formatCurrency(metrics.lucroObtido)}
                subtitle="Por recebimento de parcelas no período"
                icon={Wallet}
                colorClass={metrics.lucroObtido >= 0 ? 'text-status-paid' : 'text-status-overdue'}
              />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <Card className="border border-border shadow-sm rounded-2xl overflow-hidden flex flex-col">
                <CardHeader className="bg-muted/30 border-b border-border/50">
                  <CardTitle className="text-xl">Top 5 Vendedores</CardTitle>
                  <CardDescription>Baseado em valor total no período filtrado</CardDescription>
                </CardHeader>
                <CardContent className="p-0 flex-1">
                  <Table>
                    <TableHeader className="bg-transparent">
                      <TableRow className="hover:bg-transparent">
                        <TableHead className="pl-6 font-medium">Vendedor</TableHead>
                        <TableHead className="text-center font-medium">Qtd</TableHead>
                        <TableHead className="text-right pr-6 font-medium">Total Vendido</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {topSellers.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={3} className="text-center py-8 text-muted-foreground">Nenhum dado encontrado</TableCell>
                        </TableRow>
                      ) : topSellers.map((s) => (
                        <TableRow 
                          key={s.vendedor}
                          className="hover:bg-muted/50 transition-colors"
                        >
                          <TableCell className="pl-6 font-medium">{s.vendedor}</TableCell>
                          <TableCell className="text-center text-muted-foreground">{s.qtdPedidos}</TableCell>
                          <TableCell className="text-right pr-6 font-bold tabular-nums-custom text-primary">{formatCurrency(s.total)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>

              <Card className="border border-border shadow-sm rounded-2xl overflow-hidden flex flex-col">
                <CardHeader className="bg-muted/30 border-b border-border/50">
                  <CardTitle className="text-xl">Top 5 Clientes</CardTitle>
                  <CardDescription>Baseado no valor total gasto no período</CardDescription>
                </CardHeader>
                <CardContent className="p-0 flex-1">
                  <Table>
                    <TableHeader className="bg-transparent">
                      <TableRow className="hover:bg-transparent">
                        <TableHead className="pl-6 font-medium">Cliente</TableHead>
                        <TableHead className="text-center font-medium">Qtd</TableHead>
                        <TableHead className="text-right pr-6 font-medium">Total Gasto</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {topClients.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={3} className="text-center py-8 text-muted-foreground">Nenhum dado encontrado</TableCell>
                        </TableRow>
                      ) : topClients.map((c) => (
                        <TableRow 
                          key={c.cliente}
                          className="hover:bg-muted/50 transition-colors"
                        >
                          <TableCell className="pl-6 font-medium truncate max-w-[200px]">{c.cliente}</TableCell>
                          <TableCell className="text-center text-muted-foreground">{c.qtdPedidos}</TableCell>
                          <TableCell className="text-right pr-6 font-bold tabular-nums-custom">{formatCurrency(c.total)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>

              <Card className="border border-border shadow-sm rounded-2xl overflow-hidden flex flex-col">
                <CardHeader className="bg-muted/30 border-b border-border/50">
                  <CardTitle className="text-xl">Top 5 Produtos</CardTitle>
                  <CardDescription>Baseado em quantidade vendida (Faturados)</CardDescription>
                </CardHeader>
                <CardContent className="p-0 flex-1">
                  <Table>
                    <TableHeader className="bg-transparent">
                      <TableRow className="hover:bg-transparent">
                        <TableHead className="pl-6 font-medium">Produto</TableHead>
                        <TableHead className="text-center font-medium">Qtd</TableHead>
                        <TableHead className="text-right pr-6 font-medium">Total Vendido</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {topProducts.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={3} className="text-center py-8 text-muted-foreground">Nenhum dado encontrado</TableCell>
                        </TableRow>
                      ) : topProducts.map((p) => (
                        <TableRow 
                          key={p.produto}
                          className="hover:bg-muted/50 transition-colors"
                        >
                          <TableCell className="pl-6 font-medium truncate max-w-[200px]">{p.produto}</TableCell>
                          <TableCell className="text-center text-muted-foreground">{p.quantidade}</TableCell>
                          <TableCell className="text-right pr-6 font-bold tabular-nums-custom text-primary">{formatCurrency(p.total)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card className="border border-border shadow-sm rounded-2xl">
                <CardHeader>
                  <CardTitle className="text-xl">Vendas por Período</CardTitle>
                  <CardDescription>Volume de vendas faturadas</CardDescription>
                </CardHeader>
                <CardContent className="pt-4">
                  {salesData.length === 0 ? (
                    <div className="h-[300px] flex items-center justify-center text-muted-foreground border border-dashed border-border rounded-xl">
                      Sem dados de venda
                    </div>
                  ) : (
                    <div className="h-[300px] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={salesData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                          <XAxis 
                            dataKey="date" 
                            axisLine={false} 
                            tickLine={false} 
                            tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }} 
                            dy={10}
                            tickFormatter={formatChartDate}
                          />
                          <YAxis 
                            axisLine={false} 
                            tickLine={false} 
                            tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }} 
                            tickFormatter={(val) => `R$${(val/1000).toFixed(1)}k`}
                          />
                          <Tooltip content={<CustomTooltip />} cursor={{ fill: 'hsl(var(--muted)/0.5)' }} />
                          <Bar 
                            dataKey="total" 
                            fill="hsl(var(--chart-1))" 
                            radius={[6, 6, 0, 0]} 
                            barSize={32}
                            animationDuration={1000}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card className="border border-border shadow-sm rounded-2xl">
                <CardHeader>
                  <CardTitle className="text-xl">Comissões por Período</CardTitle>
                  <CardDescription>Evolução de comissões geradas</CardDescription>
                </CardHeader>
                <CardContent className="pt-4">
                  {commissionsData.length === 0 ? (
                    <div className="h-[300px] flex items-center justify-center text-muted-foreground border border-dashed border-border rounded-xl">
                      Sem dados de comissão
                    </div>
                  ) : (
                    <div className="h-[300px] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={commissionsData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                          <defs>
                            <linearGradient id="colorCommissions" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="hsl(var(--chart-2))" stopOpacity={0.3}/>
                              <stop offset="95%" stopColor="hsl(var(--chart-2))" stopOpacity={0}/>
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                          <XAxis 
                            dataKey="date" 
                            axisLine={false} 
                            tickLine={false} 
                            tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }} 
                            dy={10}
                            tickFormatter={formatChartDate}
                          />
                          <YAxis 
                            axisLine={false} 
                            tickLine={false} 
                            tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }} 
                            tickFormatter={(val) => `R$${(val/1000).toFixed(1)}k`}
                          />
                          <Tooltip content={<CustomTooltip />} />
                          <Area 
                            type="monotone" 
                            dataKey="total" 
                            stroke="hsl(var(--chart-2))" 
                            strokeWidth={3}
                            fillOpacity={1} 
                            fill="url(#colorCommissions)" 
                            animationDuration={1000}
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Gráfico Mensal de Vendas — comparação mês a mês */}
            <Card className="border border-border shadow-sm rounded-2xl">
              <CardHeader>
                <CardTitle className="text-xl">Vendas por Mês</CardTitle>
                <CardDescription>Comparativo de pedidos faturados e faturamento mês a mês</CardDescription>
              </CardHeader>
              <CardContent className="pt-4 space-y-6">
                {monthlySalesData.length === 0 ? (
                  <div className="h-[300px] flex items-center justify-center text-muted-foreground border border-dashed border-border rounded-xl">
                    Sem dados mensais no período selecionado
                  </div>
                ) : (
                  <>
                    <div className="h-[320px] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={monthlySalesData} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                          <XAxis
                            dataKey="mesLabel"
                            axisLine={false}
                            tickLine={false}
                            tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }}
                            dy={10}
                          />
                          <YAxis
                            yAxisId="left"
                            axisLine={false}
                            tickLine={false}
                            tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }}
                            allowDecimals={false}
                          />
                          <YAxis
                            yAxisId="right"
                            orientation="right"
                            axisLine={false}
                            tickLine={false}
                            tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }}
                            tickFormatter={(val) => `R$${(val/1000).toFixed(1)}k`}
                          />
                          <Tooltip content={<MonthlyTooltip />} />
                          <Legend
                            wrapperStyle={{ fontSize: 12 }}
                            formatter={(value) => (value === 'qtdPedidos' ? 'Nº de Pedidos' : 'Faturamento')}
                          />
                          <Line
                            yAxisId="left"
                            type="monotone"
                            dataKey="qtdPedidos"
                            stroke="hsl(var(--chart-1))"
                            strokeWidth={3}
                            dot={{ r: 5, fill: 'hsl(var(--chart-1))' }}
                            activeDot={{ r: 7 }}
                            animationDuration={1000}
                          />
                          <Line
                            yAxisId="right"
                            type="monotone"
                            dataKey="valor"
                            stroke="hsl(var(--chart-3))"
                            strokeWidth={3}
                            strokeDasharray="5 4"
                            dot={{ r: 5, fill: 'hsl(var(--chart-3))' }}
                            activeDot={{ r: 7 }}
                            animationDuration={1000}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>

                    {/* Indicadores de variação mês a mês */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {monthlySalesData.map((m) => {
                        const hasVar = m.variacaoQtd !== null && m.variacaoQtd !== undefined;
                        const up = hasVar && m.variacaoQtd >= 0;
                        return (
                          <div
                            key={m.mes}
                            className="flex items-center justify-between rounded-xl border border-border bg-muted/20 px-4 py-3"
                          >
                            <div>
                              <p className="text-sm font-semibold text-foreground">{m.mesFull}</p>
                              <p className="text-xs text-muted-foreground mt-0.5">
                                {m.qtdPedidos} {m.qtdPedidos === 1 ? 'pedido' : 'pedidos'} · {formatCurrency(m.valor)}
                              </p>
                            </div>
                            {hasVar ? (
                              <div
                                className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-sm font-bold tabular-nums-custom ${
                                  up
                                    ? 'bg-status-paid/10 text-status-paid'
                                    : 'bg-status-overdue/10 text-status-overdue'
                                }`}
                              >
                                {up ? <TrendingUp className="h-4 w-4" /> : <TrendingDown className="h-4 w-4" />}
                                {up ? '+' : ''}{m.variacaoQtd.toFixed(1)}%
                              </div>
                            ) : (
                              <span className="text-xs text-muted-foreground italic">base</span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </>
  );
};

export default DashboardPage;