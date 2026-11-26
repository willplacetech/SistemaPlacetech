import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { FileText, Download, Receipt } from 'lucide-react';
import { Button } from '@/components/ui/button';
import pb from '@/lib/pocketbaseClient.js';

const BillingSection = ({ faturamento, pedido, totalAmount }) => {
  if (!faturamento) {
    return (
      <div className="py-12 flex flex-col items-center justify-center text-center space-y-4">
        <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center text-muted-foreground">
          <FileText className="h-8 w-8" />
        </div>
        <p className="text-muted-foreground">Sem dados de faturamento</p>
      </div>
    );
  }

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value || 0);
  };

  const getNotaFiscalUrl = () => {
    if (!faturamento.nota_fiscal) return null;
    return pb.files.getUrl(faturamento, faturamento.nota_fiscal);
  };

  return (
    <div className="space-y-6 py-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="bg-primary/5 border-primary/20 shadow-sm">
          <CardContent className="p-5">
            <p className="text-sm font-semibold text-primary/80 uppercase tracking-wider mb-1">Total Faturado</p>
            <p className="text-2xl font-bold text-primary">{formatCurrency(totalAmount)}</p>
            <p className="text-sm text-muted-foreground mt-2">
              Condição: <span className="font-medium text-foreground">{faturamento.condicao_pagamento || 'Não informada'}</span>
            </p>
          </CardContent>
        </Card>

        <Card className="bg-muted/30 border-border shadow-sm">
          <CardContent className="p-5 space-y-3">
            <div className="flex justify-between">
              <span className="text-sm text-muted-foreground">Data do Faturamento</span>
              <span className="font-medium text-foreground">
                {new Date(faturamento.data_faturamento || faturamento.created).toLocaleDateString('pt-BR')}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-sm text-muted-foreground">Frete</span>
              <span className="font-medium text-foreground">{formatCurrency(faturamento.frete)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-sm text-muted-foreground">Rastreamento</span>
              <span className="font-medium text-foreground">{faturamento.rastreamento || 'N/A'}</span>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="bg-card border-border shadow-sm">
          <CardContent className="p-5 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Receipt className="h-8 w-8 text-muted-foreground" />
              <div>
                <p className="text-sm font-medium text-muted-foreground">Imposto Placetech</p>
                <p className="text-lg font-bold">{formatCurrency(pedido?.imposto_placetech)}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card border-border shadow-sm">
          <CardContent className="p-5 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Receipt className="h-8 w-8 text-muted-foreground" />
              <div>
                <p className="text-sm font-medium text-muted-foreground">Imposto Mactec</p>
                <p className="text-lg font-bold">{formatCurrency(pedido?.imposto_mactec)}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {faturamento.nota_fiscal && (
        <Card className="bg-card border-border shadow-sm">
          <CardContent className="p-5 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <FileText className="h-6 w-6 text-primary" />
              <div>
                <p className="font-medium text-foreground">Nota Fiscal</p>
                <p className="text-sm text-muted-foreground">Arquivo PDF</p>
              </div>
            </div>
            <Button variant="outline" asChild>
              <a href={getNotaFiscalUrl()} target="_blank" rel="noopener noreferrer">
                <Download className="h-4 w-4 mr-2" />
                Baixar
              </a>
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default BillingSection;