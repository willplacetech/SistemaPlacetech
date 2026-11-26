import React from 'react';
import { Badge } from '@/components/ui/badge';

const StatusBadge = ({ status, type = 'pedido' }) => {
  const getVariant = () => {
    if (type === 'pedido') {
      switch (status) {
        case 'Aguardando Compra':
          return 'bg-orange-100 text-orange-800 hover:bg-orange-100';
        case 'Compra Confirmada':
          return 'bg-yellow-100 text-yellow-800 hover:bg-yellow-100';
        case 'Faturado':
          return 'bg-green-100 text-green-800 hover:bg-green-100';
        case 'Cancelado':
          return 'bg-red-100 text-red-800 hover:bg-red-100';
        default:
          return 'bg-gray-100 text-gray-800 hover:bg-gray-100';
      }
    } else if (type === 'parcela') {
      switch (status) {
        case 'Pendente':
          return 'bg-red-100 text-red-800 hover:bg-red-100';
        case 'Recebido':
          return 'bg-green-100 text-green-800 hover:bg-green-100';
        case 'Cancelado':
          return 'bg-red-100 text-red-800 hover:bg-red-100';
        default:
          return 'bg-gray-100 text-gray-800 hover:bg-gray-100';
      }
    } else if (type === 'orcamento') {
      switch (status) {
        case 'Rascunho':
          return 'bg-gray-100 text-gray-800 hover:bg-gray-100';
        case 'Enviado':
          return 'bg-blue-100 text-blue-800 hover:bg-blue-100';
        case 'Aprovado':
          return 'bg-green-100 text-green-800 hover:bg-green-100';
        case 'Recusado':
          return 'bg-red-100 text-red-800 hover:bg-red-100';
        default:
          return 'bg-gray-100 text-gray-800 hover:bg-gray-100';
      }
    }
    return 'bg-gray-100 text-gray-800 hover:bg-gray-100';
  };

  return (
    <Badge className={getVariant()}>
      {status}
    </Badge>
  );
};

export default StatusBadge;