import React, { useMemo } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { DollarSign } from 'lucide-react';

const getSafeDateIso = (dateStr) => {
  if (!dateStr) return '';
  return dateStr.split('T')[0].split(' ')[0];
};

const displaySafeDate = (dateStr) => {
  const safeStr = getSafeDateIso(dateStr);
  if (!safeStr) return '-';
  const parts = safeStr.split('-');
  if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
  return safeStr;
};

const PaymentInstallmentsSection = ({ parcelas }) => {
  const summary = useMemo(() => {
    let totalReceber = 0;
    let totalRecebido = 0;
    let dataUltimoRecebimento = null;

    parcelas.forEach((parcela) => {
      const valor = parseFloat(parcela.valor) || 0;
      if (parcela.status_pagamento === 'Recebido') {
        totalRecebido += valor;
        if (parcela.data_recebimento) {
          const dataRec = getSafeDateIso(parcela.data_recebimento);
          if (!dataUltimoRecebimento || dataRec > dataUltimoRecebimento) {
            dataUltimoRecebimento = dataRec;
          }
        }
      } else {
        totalReceber += valor;
      }
    });

    return {
      totalReceber,
      totalRecebido,
      dataUltimoRecebimento
    };
  }, [parcelas]);

  if (!parcelas || parcelas.length === 0) {
    return (
      <div className="py-12 flex flex-col items-center justify-center text-center space-y-4">
        <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center text-muted-foreground">
          <DollarSign className="h-8 w-8" />
        </div>
        <p className="text-muted-foreground">Sem dados de contas a receber</p>
      </div>
    );
  }

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
  };

  const getLocalTodayIso = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

  const todayIso = getLocalTodayIso();

  const getStatusBadge = (status, dueDate) => {
    const isOverdue = getSafeDateIso(dueDate) < todayIso && status === 'Pendente';
    
    if (isOverdue) {
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-status-overdue">
          Atrasado
        </span>
      );
    }
    
    if (status === 'Recebido') {
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-status-paid">
          Recebido
        </span>
      );
    }

    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-status-pending">
        Pendente
      </span>
    );
  };

  return (
    <div className="space-y-6 py-4">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="bg-card border-border shadow-sm">
          <CardContent className="p-5">
            <p className="text-sm font-medium text-muted-foreground mb-1">Total a Receber</p>
            <p className="text-2xl font-bold text-foreground">
              {formatCurrency(summary.totalReceber)}
            </p>
          </CardContent>
        </Card>
        
        <Card className="bg-status-paid/10 border-status-paid/20 shadow-sm">
          <CardContent className="p-5">
            <p className="text-sm font-medium text-status-paid mb-1">Total Recebido</p>
            <p className="text-2xl font-bold text-status-paid">
              {formatCurrency(summary.totalRecebido)}
            </p>
          </CardContent>
        </Card>

        <Card className="bg-card border-border shadow-sm">
          <CardContent className="p-5">
            <p className="text-sm font-medium text-muted-foreground mb-1">Último Recebimento</p>
            <p className="text-lg font-semibold text-foreground mt-1">
              {summary.dataUltimoRecebimento ? displaySafeDate(summary.dataUltimoRecebimento) : '-'}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Installments Table */}
      <div className="border rounded-xl overflow-hidden bg-card">
        <Table>
          <TableHeader className="bg-muted/50">
            <TableRow>
              <TableHead className="w-[100px]">Parcela</TableHead>
              <TableHead>Vencimento</TableHead>
              <TableHead className="text-right">Valor</TableHead>
              <TableHead className="text-center">Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {parcelas.map((parcela) => {
              const isOverdue = getSafeDateIso(parcela.data_vencimento) < todayIso && parcela.status_pagamento === 'Pendente';
              return (
                <TableRow key={parcela.id} className="hover:bg-muted/30">
                  <TableCell className="font-medium">{parcela.numero_parcela}ª</TableCell>
                  <TableCell className={isOverdue ? 'text-status-overdue font-medium' : ''}>
                    {displaySafeDate(parcela.data_vencimento)}
                  </TableCell>
                  <TableCell className="text-right font-medium">
                    {formatCurrency(parcela.valor)}
                  </TableCell>
                  <TableCell className="text-center">
                    {getStatusBadge(parcela.status_pagamento, parcela.data_vencimento)}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </div>
  );
};

export default PaymentInstallmentsSection;