import React, { useEffect, useRef, useState } from 'react';
import { TrendingUp, TrendingDown, Loader2, Info, PackageSearch } from 'lucide-react';
import pb from '@/lib/pocketbaseClient.js';

const formatCurrency = (val) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val || 0);

const formatDate = (val) => {
  if (!val) return '';
  const d = new Date(typeof val === 'string' && val.includes(' ') ? val.replace(' ', 'T') : val);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleDateString('pt-BR');
};

/**
 * Consulta o histórico de Pedidos para um produto e exibe:
 *  - Último valor de venda praticado (preco_venda_loja do pedido mais recente)
 *  - Último valor de custo/pago praticado (preco_custo do registro mais recente com custo)
 *  - Data e pedido de origem de cada valor
 *
 * Apenas referência — não altera o preço digitado no orçamento.
 */
const ProductHistoryInfo = ({ produto }) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const debounceRef = useRef(null);
  const reqIdRef = useRef(0);

  useEffect(() => {
    const name = (produto || '').trim();

    if (debounceRef.current) clearTimeout(debounceRef.current);

    if (!name || name.length < 2) {
      setData(null);
      setNotFound(false);
      setLoading(false);
      return;
    }

    setLoading(true);
    setNotFound(false);

    debounceRef.current = setTimeout(async () => {
      const currentReq = ++reqIdRef.current;
      try {
        const records = await pb.collection('itens_pedido').getList(1, 50, {
          filter: pb.filter('produto ~ {:name}', { name }),
          sort: '-created',
          expand: 'pedido_id',
          $autoCancel: false,
        });

        if (currentReq !== reqIdRef.current) return;

        const items = records.items || [];

        // Última venda: primeiro registro (mais recente) com preço de venda > 0
        const lastSale = items.find((i) => Number(i.preco_venda_loja) > 0) || null;
        // Último custo: primeiro registro com custo informado (> 0)
        const lastCost = items.find((i) => Number(i.preco_custo) > 0) || null;

        if (!lastSale && !lastCost) {
          setData(null);
          setNotFound(true);
        } else {
          setData({
            sale: lastSale
              ? {
                  valor: Number(lastSale.preco_venda_loja),
                  pedido: lastSale.expand?.pedido_id?.numero_pedido || '',
                  data:
                    lastSale.expand?.pedido_id?.data_criacao ||
                    lastSale.created ||
                    '',
                }
              : null,
            cost: lastCost
              ? {
                  valor: Number(lastCost.preco_custo),
                  pedido: lastCost.expand?.pedido_id?.numero_pedido || '',
                  data:
                    lastCost.expand?.pedido_id?.data_criacao ||
                    lastCost.created ||
                    '',
                }
              : null,
          });
          setNotFound(false);
        }
      } catch (err) {
        if (currentReq !== reqIdRef.current) return;
        console.error('Product history fetch failed', err);
        setData(null);
        setNotFound(true);
      } finally {
        if (currentReq === reqIdRef.current) setLoading(false);
      }
    }, 500);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [produto]);

  if (loading) {
    return (
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground pl-1 py-1">
        <Loader2 className="h-3 w-3 animate-spin" />
        Consultando histórico de vendas...
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground pl-1 py-1">
        <PackageSearch className="h-3 w-3" />
        Sem histórico de venda ou custo registrado para este produto.
      </div>
    );
  }

  if (!data) return null;

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs pl-1 py-1">
      <span className="inline-flex items-center gap-1 text-muted-foreground">
        <Info className="h-3 w-3" />
        Histórico:
      </span>
      {data.sale ? (
        <span
          className="inline-flex items-center gap-1 rounded-md bg-emerald-50 text-emerald-700 px-1.5 py-0.5 dark:bg-emerald-950/40 dark:text-emerald-300"
          title="Último valor de venda praticado"
        >
          <TrendingUp className="h-3 w-3" />
          Últ. venda: <strong className="font-semibold tabular-nums-custom">{formatCurrency(data.sale.valor)}</strong>
          {data.sale.data && <span className="text-emerald-600/70 dark:text-emerald-400/70">· {formatDate(data.sale.data)}</span>}
          {data.sale.pedido && <span className="text-emerald-600/70 dark:text-emerald-400/70">· {data.sale.pedido}</span>}
        </span>
      ) : (
        <span className="inline-flex items-center gap-1 text-muted-foreground">
          <TrendingUp className="h-3 w-3" />
          Sem venda registrada
        </span>
      )}
      {data.cost ? (
        <span
          className="inline-flex items-center gap-1 rounded-md bg-sky-50 text-sky-700 px-1.5 py-0.5 dark:bg-sky-950/40 dark:text-sky-300"
          title="Último valor de custo/pago praticado"
        >
          <TrendingDown className="h-3 w-3" />
          Últ. custo: <strong className="font-semibold tabular-nums-custom">{formatCurrency(data.cost.valor)}</strong>
          {data.cost.data && <span className="text-sky-600/70 dark:text-sky-400/70">· {formatDate(data.cost.data)}</span>}
          {data.cost.pedido && <span className="text-sky-600/70 dark:text-sky-400/70">· {data.cost.pedido}</span>}
        </span>
      ) : (
        <span className="inline-flex items-center gap-1 text-muted-foreground">
          <TrendingDown className="h-3 w-3" />
          Sem custo registrado
        </span>
      )}
    </div>
  );
};

export default ProductHistoryInfo;
