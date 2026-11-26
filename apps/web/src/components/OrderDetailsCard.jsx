import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import StatusBadge from '@/components/StatusBadge.jsx';
import ClientInfoCard from '@/components/ClientInfoCard.jsx';
import { CreditCard } from 'lucide-react';

const OrderDetailsCard = ({ pedido, items }) => {
  const total = items.reduce((sum, item) => sum + (item.preco_venda_revenda * item.quantidade), 0);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <span>Pedido #{pedido.numero_pedido}</span>
          <StatusBadge status={pedido.status} type="pedido" />
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <ClientInfoCard clienteName={pedido.cliente} variant="inline" />

          <div className="grid grid-cols-2 gap-4 text-sm border-t pt-4">
            <div>
              <p className="text-muted-foreground">Data de Criação</p>
              <p className="font-medium">
                {new Date(pedido.data_criacao).toLocaleDateString('pt-BR')}
              </p>
            </div>
            {pedido.vendedor && (
              <div>
                <p className="text-muted-foreground">Vendedor</p>
                <p className="font-medium">{pedido.vendedor}</p>
              </div>
            )}
          </div>

          <div className="border-t pt-4">
            <h4 className="font-semibold mb-3">Itens do Pedido</h4>
            <div className="space-y-2">
              {items.map((item, index) => (
                <div key={index} className="flex justify-between text-sm border-b pb-2">
                  <div>
                    <p className="font-medium">{item.produto}</p>
                    <p className="text-muted-foreground">
                      Quantidade: {item.quantidade} | Preço: R$ {item.preco_venda_revenda.toFixed(2)}
                    </p>
                  </div>
                  <p className="font-medium">
                    R$ {(item.preco_venda_revenda * item.quantidade).toFixed(2)}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {pedido.condicao_pagamento && pedido.condicao_pagamento.trim() !== '' && (
            <div className="border-t pt-4 flex items-start gap-2">
              <CreditCard className="h-4 w-4 text-blue-600 mt-0.5 shrink-0" />
              <div className="flex-1">
                <p className="text-muted-foreground text-sm">Condição de Pagamento</p>
                <p className="font-medium whitespace-pre-wrap">{pedido.condicao_pagamento}</p>
              </div>
            </div>
          )}

          <div className="border-t pt-4">
            <div className="flex justify-between text-lg font-bold">
              <span>Total</span>
              <span className="text-primary">R$ {total.toFixed(2)}</span>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default OrderDetailsCard;