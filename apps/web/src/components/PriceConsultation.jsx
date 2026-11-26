import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Search,
  TrendingUp,
  TrendingDown,
  Loader2,
  PackageSearch,
  Info,
  X,
  Package,
} from 'lucide-react';
import pb from '@/lib/pocketbaseClient.js';

const formatCurrency = (val) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(
    val || 0,
  );

const formatDate = (val) => {
  if (!val) return '';
  const d = new Date(
    typeof val === 'string' && val.includes(' ')
      ? val.replace(' ', 'T')
      : val,
  );
  if (isNaN(d.getTime())) return '';
  return d.toLocaleDateString('pt-BR');
};

const normalizeName = (s) =>
  String(s || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');

/**
 * Área independente de consulta de preços/histórico.
 *
 * Lista os produtos cadastrados (catálogo) e também produtos que aparecem
 * apenas no histórico de pedidos, exibindo:
 *  - Nome do produto (para seleção/consulta)
 *  - Descrição (quando disponível no catálogo)
 *  - Último pedido ao qual o item pertenceu (número e data)
 *  - Último valor de venda e último valor de custo/pago praticados
 *
 * A consulta é totalmente independente: selecionar/consultar um produto
 * NÃO adiciona itens ao orçamento nem altera o orçamento em andamento.
 */
const PriceConsultation = () => {
  const [termo, setTermo] = useState('');
  const [produtos, setProdutos] = useState([]);
  const [historico, setHistorico] = useState({});
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const reqIdRef = useRef(0);

  useEffect(() => {
    let cancelled = false;
    const currentReq = ++reqIdRef.current;

    const load = async () => {
      setLoading(true);
      try {
        // Catálogo de produtos (tem descrição).
        const produtosRecords = await pb
          .collection('produtos')
          .getFullList({ sort: 'nome', $autoCancel: false });

        // Histórico de itens de pedidos (mais recentes primeiro).
        const itensRecords = await pb
          .collection('itens_pedido')
          .getFullList({
            sort: '-created',
            expand: 'pedido_id',
            $autoCancel: false,
          });

        if (cancelled || currentReq !== reqIdRef.current) return;

        // Mapa de histórico por nome normalizado de produto.
        // Como os registros vêm ordenados por -created, o primeiro
        // encontrado para cada nome é o mais recente.
        const histMap = {};
        for (const item of itensRecords) {
          const key = normalizeName(item.produto);
          if (!key) continue;

          const pedido = item.expand?.pedido_id;
          const pedidoNumero = pedido?.numero_pedido || '';
          const pedidoData =
            pedido?.data_criacao || pedido?.created || item.created || '';

          const entry = histMap[key] || {
            lastOrder: null,
            lastSale: null,
            lastCost: null,
          };

          // Último pedido (registro mais recente).
          if (!entry.lastOrder) {
            entry.lastOrder = {
              numero: pedidoNumero,
              data: pedidoData,
            };
          }
          // Última venda (primeiro registro com preço de venda > 0).
          if (!entry.lastSale && Number(item.preco_venda_loja) > 0) {
            entry.lastSale = {
              valor: Number(item.preco_venda_loja),
              numero: pedidoNumero,
              data: pedidoData,
            };
          }
          // Último custo (primeiro registro com custo > 0).
          if (!entry.lastCost && Number(item.preco_custo) > 0) {
            entry.lastCost = {
              valor: Number(item.preco_custo),
              numero: pedidoNumero,
              data: pedidoData,
            };
          }

          histMap[key] = entry;
        }

        // Lista unificada: catálogo + produtos que só existem no histórico.
        const catalogo = produtosRecords.map((p) => ({
          id: p.id,
          nome: p.nome || '',
          descricao: p.descricao || '',
          ativo: p.ativo,
          fromCatalog: true,
        }));

        const catalogKeys = new Set(catalogo.map((p) => normalizeName(p.nome)));

        // Produtos do histórico sem catálogo.
        const historicoOnlyNames = Object.keys(histMap).filter(
          (k) => !catalogKeys.has(k),
        );
        const extrasProducts = historicoOnlyNames.map((k) => ({
          id: `hist-${k}`,
          nome: k,
          descricao: '',
          ativo: null,
          fromCatalog: false,
        }));

        if (cancelled || currentReq !== reqIdRef.current) return;
        setProdutos([...catalogo, ...extrasProducts]);
        setHistorico(histMap);
      } catch (err) {
        if (cancelled || currentReq !== reqIdRef.current) return;
        console.error('Price consultation load failed', err);
        setProdutos([]);
        setHistorico({});
      } finally {
        if (!cancelled && currentReq === reqIdRef.current) setLoading(false);
      }
    };

    load();

    return () => {
      cancelled = true;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = termo.trim().toLowerCase();
    if (!q) return produtos;
    return produtos.filter(
      (p) =>
        (p.nome || '').toLowerCase().includes(q) ||
        (p.descricao || '').toLowerCase().includes(q),
    );
  }, [produtos, termo]);

  const handleLimpar = () => {
    setTermo('');
    setSelected(null);
  };

  const renderHistoryDetail = (entry) => {
    if (!entry) {
      return (
        <div className="flex items-start gap-2 text-sm text-muted-foreground bg-muted/40 rounded-lg px-4 py-3">
          <PackageSearch className="h-4 w-4 mt-0.5 shrink-0" />
          <div>
            <p className="font-medium text-foreground">
              Sem histórico para este produto
            </p>
            <p className="mt-0.5">
              Não há venda ou custo registrado nos pedidos.
            </p>
          </div>
        </div>
      );
    }

    return (
      <div className="rounded-xl border border-border bg-background p-4 space-y-3">
        <div className="flex items-center gap-1.5 text-xs uppercase tracking-wider text-muted-foreground">
          <Info className="h-3.5 w-3.5" />
          Histórico do produto selecionado
        </div>

        {/* Último pedido */}
        <div className="rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-100 dark:border-amber-900/50 px-4 py-3">
          <div className="flex items-center gap-1.5 text-amber-700 dark:text-amber-300 text-xs font-medium">
            <Package className="h-4 w-4" />
            Último pedido
          </div>
          {entry.lastOrder ? (
            <div className="mt-1 text-sm text-amber-700 dark:text-amber-300 space-y-0.5">
              {entry.lastOrder.numero && (
                <div className="font-medium">Pedido: {entry.lastOrder.numero}</div>
              )}
              {entry.lastOrder.data && (
                <div>Data: {formatDate(entry.lastOrder.data)}</div>
              )}
              {!entry.lastOrder.numero && !entry.lastOrder.data && (
                <div className="text-muted-foreground">Sem pedido vinculado</div>
              )}
            </div>
          ) : (
            <div className="text-sm text-muted-foreground mt-1">
              Sem pedido registrado
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {entry.lastSale ? (
            <div className="rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-100 dark:border-emerald-900/50 px-4 py-3">
              <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300 text-xs font-medium">
                <TrendingUp className="h-4 w-4" />
                Último valor de venda
              </div>
              <div className="text-2xl font-bold text-emerald-700 dark:text-emerald-300 tabular-nums-custom mt-1">
                {formatCurrency(entry.lastSale.valor)}
              </div>
              <div className="text-xs text-emerald-600/80 dark:text-emerald-400/80 mt-1 space-y-0.5">
                {entry.lastSale.data && <div>Data: {formatDate(entry.lastSale.data)}</div>}
                {entry.lastSale.numero && <div>Pedido: {entry.lastSale.numero}</div>}
              </div>
            </div>
          ) : (
            <div className="rounded-lg bg-muted/40 border border-border px-4 py-3">
              <div className="flex items-center gap-1.5 text-muted-foreground text-xs font-medium">
                <TrendingUp className="h-4 w-4" />
                Último valor de venda
              </div>
              <div className="text-sm text-muted-foreground mt-1">
                Sem venda registrada
              </div>
            </div>
          )}

          {entry.lastCost ? (
            <div className="rounded-lg bg-sky-50 dark:bg-sky-950/40 border border-sky-100 dark:border-sky-900/50 px-4 py-3">
              <div className="flex items-center gap-1.5 text-sky-700 dark:text-sky-300 text-xs font-medium">
                <TrendingDown className="h-4 w-4" />
                Último valor de custo
              </div>
              <div className="text-2xl font-bold text-sky-700 dark:text-sky-300 tabular-nums-custom mt-1">
                {formatCurrency(entry.lastCost.valor)}
              </div>
              <div className="text-xs text-sky-600/80 dark:text-sky-400/80 mt-1 space-y-0.5">
                {entry.lastCost.data && <div>Data: {formatDate(entry.lastCost.data)}</div>}
                {entry.lastCost.numero && <div>Pedido: {entry.lastCost.numero}</div>}
              </div>
            </div>
          ) : (
            <div className="rounded-lg bg-muted/40 border border-border px-4 py-3">
              <div className="flex items-center gap-1.5 text-muted-foreground text-xs font-medium">
                <TrendingDown className="h-4 w-4" />
                Último valor de custo
              </div>
              <div className="text-sm text-muted-foreground mt-1">
                Sem custo registrado
              </div>
            </div>
          )}
        </div>

        <p className="text-xs text-muted-foreground">
          Valores de referência apenas para consulta. Nada foi adicionado ao orçamento.
        </p>
      </div>
    );
  };

  const selectedEntry = selected
    ? historico[normalizeName(selected.nome)]
    : null;

  return (
    <Card className="shadow-sm border-dashed">
      <CardHeader className="border-b bg-muted/20">
        <div className="flex items-center gap-2">
          <Search className="h-5 w-5 text-primary" />
          <CardTitle className="text-lg">Consultar Preço</CardTitle>
        </div>
        <p className="text-xs text-muted-foreground mt-1">
          Pesquise e selecione um produto para ver a descrição, o último pedido ao
 qual ele pertenceu e os últimos valores de venda e de custo praticados.
          Esta consulta é independente e não adiciona itens ao orçamento.
        </p>
      </CardHeader>
      <CardContent className="p-6 space-y-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              type="text"
              placeholder="Pesquisar produto por nome ou descrição..."
              value={termo}
              onChange={(e) => setTermo(e.target.value)}
              className="pl-9 bg-background"
            />
            {termo && (
              <button
                type="button"
                onClick={handleLimpar}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                title="Limpar"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Listagem de produtos */}
        {loading ? (
          <div className="space-y-2">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex items-start gap-2 text-sm text-muted-foreground bg-muted/40 rounded-lg px-4 py-3">
            <PackageSearch className="h-4 w-4 mt-0.5 shrink-0" />
            <div>
              <p className="font-medium text-foreground">
                Nenhum produto encontrado
              </p>
              <p className="mt-0.5">
                {termo
                  ? `Sem resultados para “${termo}”.`
                  : 'Não há produtos cadastrados nem no histórico de pedidos.'}
              </p>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-border overflow-hidden">
            <div className="overflow-x-auto max-h-[360px] overflow-y-auto">
              <Table>
                <TableHeader className="sticky top-0 z-10 bg-card">
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="pl-4">Produto</TableHead>
                    <TableHead>Descrição</TableHead>
                    <TableHead>Último Pedido</TableHead>
                    <TableHead className="text-right">Últ. Venda</TableHead>
                    <TableHead className="text-right pr-4">Últ. Custo</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((p) => {
                    const entry = historico[normalizeName(p.nome)];
                    const isSelected = selected && selected.id === p.id;
                    return (
                      <TableRow
                        key={p.id}
                        onClick={() => setSelected(p)}
                        className={`cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-primary/10'
                            : 'hover:bg-muted/40'
                        }`}
                      >
                        <TableCell className="pl-4 font-medium text-foreground align-top">
                          <div className="flex items-center gap-2">
                            {isSelected ? (
                              <Loader2 className="h-3.5 w-3.5 text-primary animate-spin" />
                            ) : (
                              <Search className="h-3.5 w-3.5 text-muted-foreground" />
                            )}
                            {p.nome || '—'}
                          </div>
                          {!p.fromCatalog && (
                            <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                              apenas no histórico
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="text-muted-foreground align-top max-w-xs">
                          <span className="line-clamp-2">
                            {p.descricao || '—'}
                          </span>
                        </TableCell>
                        <TableCell className="text-muted-foreground align-top">
                          {entry?.lastOrder?.numero ? (
                            <div className="space-y-0.5">
                              <div className="font-medium text-foreground">
                                {entry.lastOrder.numero}
                              </div>
                              {entry.lastOrder.data && (
                                <div className="text-xs">
                                  {formatDate(entry.lastOrder.data)}
                                </div>
                              )}
                            </div>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell className="text-right align-top">
                          {entry?.lastSale ? (
                            <span className="font-semibold text-emerald-700 dark:text-emerald-300 tabular-nums-custom">
                              {formatCurrency(entry.lastSale.valor)}
                            </span>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell className="text-right pr-4 align-top">
                          {entry?.lastCost ? (
                            <span className="font-semibold text-sky-700 dark:text-sky-300 tabular-nums-custom">
                              {formatCurrency(entry.lastCost.valor)}
                            </span>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </div>
        )}

        {/* Detalhe do produto selecionado */}
        {selected && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-sm font-semibold text-foreground">
                {selected.nome}
              </h4>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSelected(null)}
                className="h-7 gap-1 text-muted-foreground"
              >
                <X className="h-3.5 w-3.5" /> Fechar
              </Button>
            </div>
            {selected.descricao && (
              <p className="text-sm text-muted-foreground bg-muted/30 rounded-lg px-3 py-2">
                {selected.descricao}
              </p>
            )}
            {renderHistoryDetail(selectedEntry)}
          </div>
        )}

        {!loading && !selected && filtered.length > 0 && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground bg-muted/30 rounded-lg px-4 py-3">
            <Info className="h-3.5 w-3.5" />
            Clique em um produto da lista para ver o detalhamento do histórico.
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default PriceConsultation;
