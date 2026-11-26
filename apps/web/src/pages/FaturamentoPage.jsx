import React, { useState, useEffect, useMemo } from 'react';
import { Helmet } from 'react-helmet';
import pb from '@/lib/pocketbaseClient.js';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import OrderDetailsCard from '@/components/OrderDetailsCard.jsx';
import PaymentConditionForm from '@/components/PaymentConditionForm.jsx';
import ConfirmBillingDialog from '@/components/ConfirmBillingDialog.jsx';
import { FileText, Upload, AlertCircle, ArrowLeft } from 'lucide-react';
import { toast } from 'sonner';

const FaturamentoPage = () => {
  const [pedidos, setPedidos] = useState([]);
  const [selectedPedido, setSelectedPedido] = useState(null);
  const [items, setItems] = useState([]);
  
  const [notaFiscal, setNotaFiscal] = useState(null);
  const [notaFiscalError, setNotaFiscalError] = useState('');
  
  const [numeroNfe, setNumeroNfe] = useState('');
  const [numeroNfeError, setNumeroNfeError] = useState('');
  
  const [frete, setFrete] = useState(0);
  
  const [desconto, setDesconto] = useState(0);
  const [acrescimo, setAcrescimo] = useState(0);
  
  const [rastreamento, setRastreamento] = useState('');
  
  const [loading, setLoading] = useState(true);
  
  const [paymentData, setPaymentData] = useState(null);
  const [isPaymentValid, setIsPaymentValid] = useState(true);
  
  const [confirmDialogOpen, setConfirmDialogOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchPedidos();
  }, []);

  const fetchPedidos = async () => {
    try {
      const records = await pb.collection('pedidos').getFullList({
        filter: 'status="Compra Confirmada"',
        sort: '-created',
        $autoCancel: false
      });
      setPedidos(records);
      setLoading(false);
    } catch (error) {
      console.error('Error fetching pedidos:', error);
      toast.error('Erro ao carregar pedidos');
      setLoading(false);
    }
  };

  const handleSelectPedido = async (pedido) => {
    setSelectedPedido(pedido);
    try {
      const itemsRecords = await pb.collection('itens_pedido').getFullList({
        filter: `pedido_id="${pedido.id}"`,
        $autoCancel: false
      });
      setItems(itemsRecords);
    } catch (error) {
      console.error('Error fetching items:', error);
      toast.error('Erro ao carregar itens do pedido');
    }
  };

  const handleNotaFiscalValidation = (file) => {
    if (!file) {
      setNotaFiscalError('Nota Fiscal é obrigatória');
    } else {
      setNotaFiscalError('');
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file && file.type === 'application/pdf') {
      setNotaFiscal(file);
      handleNotaFiscalValidation(file);
    } else {
      setNotaFiscal(null);
      handleNotaFiscalValidation(null);
      if (file) toast.error('Por favor, selecione um arquivo PDF');
    }
  };

  const handleNumeroNfeBlur = () => {
    if (!numeroNfe.trim()) {
      setNumeroNfeError('N° NFE é obrigatório');
    } else {
      setNumeroNfeError('');
    }
  };

  const totalAmount = useMemo(() => {
    return items.reduce((sum, item) => sum + (item.preco_venda_revenda * item.quantidade), 0);
  }, [items]);

  const finalTotal = useMemo(() => {
    const desc = parseFloat(desconto) || 0;
    const acr = parseFloat(acrescimo) || 0;
    return Math.max(0, Math.round((totalAmount - desc + acr) * 100) / 100);
  }, [totalAmount, desconto, acrescimo]);

  const handlePreSubmit = (e) => {
    e.preventDefault();
    
    let valid = true;
    
    if (!numeroNfe.trim()) {
      setNumeroNfeError('N° NFE é obrigatório');
      valid = false;
    }
    
    if (!notaFiscal) {
      setNotaFiscalError('Nota Fiscal é obrigatória');
      valid = false;
    }
    
    if (!valid) {
      toast.error('Preencha todos os campos obrigatórios.');
      return;
    }

    if (!isPaymentValid || !paymentData || paymentData.installments.length === 0) {
      toast.error('Verifique as condições de pagamento antes de prosseguir.');
      return;
    }
    setConfirmDialogOpen(true);
  };

  const resetForm = () => {
    setSelectedPedido(null);
    setItems([]);
    setNotaFiscal(null);
    setNotaFiscalError('');
    setNumeroNfe('');
    setNumeroNfeError('');
    setFrete(0);
    setDesconto(0);
    setAcrescimo(0);
    setRastreamento('');
    setPaymentData(null);
  };

  const handleConfirmBilling = async () => {
    setSubmitting(true);

    try {
      const formData = new FormData();
      formData.append('pedido_id', selectedPedido.id);
      if (notaFiscal) formData.append('nota_fiscal', notaFiscal);
      formData.append('numero_nfe', numeroNfe);
      formData.append('frete', frete);
      formData.append('desconto', parseFloat(desconto) || 0);
      formData.append('acrescimo', parseFloat(acrescimo) || 0);
      formData.append('rastreamento', rastreamento);
      
      let condicaoSelect = 'À vista';
      if (paymentData.type === 'A Prazo') {
        condicaoSelect = paymentData.interval === '30' ? '30 dias' : 
                         paymentData.interval === '60' ? '60 dias' : 
                         paymentData.interval === '90' ? '90 dias' : '30 dias';
      }
      formData.append('condicao_pagamento', condicaoSelect);

      const faturamento = await pb.collection('faturamentos').create(formData, { $autoCancel: false });

      await pb.collection('pedidos').update(selectedPedido.id, {
        status: 'Faturado'
      }, { $autoCancel: false });

      for (const parcela of paymentData.installments) {
        await pb.collection('parcelas').create({
          faturamento_id: faturamento.id,
          pedido_id: selectedPedido.id,
          numero_parcela: parcela.numero_parcela,
          valor: parcela.valor,
          data_vencimento: parcela.data_vencimento,
          status_pagamento: 'Pendente'
        }, { $autoCancel: false });
      }

      toast.success(`Faturamento confirmado com sucesso!`);
      
      setConfirmDialogOpen(false);
      resetForm();
      fetchPedidos();
    } catch (error) {
      console.error('Error creating faturamento:', error);
      toast.error('Erro ao confirmar faturamento');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-muted/30">
        <div className="container mx-auto px-4 py-8">
          <Skeleton className="h-10 w-48 mb-8" />
          <Skeleton className="h-96" />
        </div>
      </div>
    );
  }

  return (
    <>
      <Helmet>
        <title>Faturamento - Placetech</title>
        <meta name="description" content="Gerencie faturamento de pedidos no sistema Placetech. Emita notas fiscais e gere parcelas." />
      </Helmet>

      <div className="min-h-screen bg-muted/30">
        <div className="container mx-auto px-4 py-8">
          <div className="flex items-center gap-4 mb-8">
            {selectedPedido && (
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={resetForm}
                className="shrink-0 btn-action"
                title="Voltar para os pedidos"
              >
                <ArrowLeft className="h-5 w-5" />
              </Button>
            )}
            <h1 className="text-3xl font-bold text-foreground">Faturamento</h1>
          </div>

          {!selectedPedido ? (
            <Card className="shadow-sm border-border">
              <CardHeader className="bg-muted/20 border-b">
                <CardTitle className="text-xl font-semibold">Pedidos Prontos para Faturamento</CardTitle>
              </CardHeader>
              <CardContent className="p-6">
                {pedidos.length === 0 ? (
                  <div className="text-center py-16">
                    <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mx-auto mb-4">
                      <FileText className="h-8 w-8 text-muted-foreground" />
                    </div>
                    <h3 className="text-lg font-medium text-foreground mb-1">Nenhum pedido pronto</h3>
                    <p className="text-muted-foreground">Aprove compras para que elas apareçam aqui.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {pedidos.map((pedido) => (
                      <Card
                        key={pedido.id}
                        className="cursor-pointer transition-all duration-200 hover:shadow-md hover:border-primary/50 group"
                        onClick={() => handleSelectPedido(pedido)}
                      >
                        <CardContent className="p-6">
                          <div className="flex justify-between items-start mb-4">
                            <h3 className="font-bold text-lg text-foreground group-hover:text-primary transition-colors">
                              #{pedido.numero_pedido}
                            </h3>
                            <span className="text-xs font-medium px-2 py-1 bg-blue-100 text-blue-800 rounded-full">
                              Pronto
                            </span>
                          </div>
                          <p className="text-foreground font-medium mb-1">{pedido.cliente}</p>
                          <p className="text-sm text-muted-foreground">
                            Criado em: {new Date(pedido.data_criacao).toLocaleDateString('pt-BR')}
                          </p>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-5 space-y-6">
                <OrderDetailsCard pedido={selectedPedido} items={items} />
              </div>

              <div className="lg:col-span-7 space-y-6">
                <Card className="shadow-sm border-border">
                  <CardHeader className="bg-muted/20 border-b">
                    <CardTitle className="text-xl font-semibold">Dados de Faturamento</CardTitle>
                  </CardHeader>
                  <CardContent className="p-6">
                    <form onSubmit={handlePreSubmit} className="space-y-6">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label htmlFor="nota_fiscal" className={notaFiscalError ? "text-destructive font-medium" : "font-medium"}>
                            Nota Fiscal (PDF) *
                          </Label>
                          <div className="flex items-center gap-2">
                            <Input
                              id="nota_fiscal"
                              type="file"
                              accept="application/pdf"
                              onChange={handleFileChange}
                              className={`text-foreground file:text-foreground ${notaFiscalError ? "border-destructive focus-visible:ring-destructive" : ""}`}
                            />
                            {notaFiscal && !notaFiscalError && (
                              <Upload className="h-5 w-5 text-green-600 shrink-0" />
                            )}
                          </div>
                          {notaFiscalError && (
                            <p className="text-sm text-destructive flex items-center gap-1 mt-1">
                              <AlertCircle className="h-3.5 w-3.5" />
                              {notaFiscalError}
                            </p>
                          )}
                        </div>

                        <div className="space-y-2">
                          <Label htmlFor="numero_nfe" className={numeroNfeError ? "text-destructive font-medium" : "font-medium"}>
                            N° NFE *
                          </Label>
                          <Input
                            id="numero_nfe"
                            type="text"
                            value={numeroNfe}
                            onChange={(e) => {
                              setNumeroNfe(e.target.value);
                              if (e.target.value.trim()) setNumeroNfeError('');
                            }}
                            onBlur={handleNumeroNfeBlur}
                            placeholder="Ex: 123456789"
                            className={`text-foreground ${numeroNfeError ? "border-destructive focus-visible:ring-destructive" : ""}`}
                          />
                          {numeroNfeError && (
                            <p className="text-sm text-destructive flex items-center gap-1 mt-1">
                              <AlertCircle className="h-3.5 w-3.5" />
                              {numeroNfeError}
                            </p>
                          )}
                        </div>

                        <div className="space-y-2">
                          <Label htmlFor="rastreamento" className="font-medium">
                            Código de Rastreamento
                          </Label>
                          <Input
                            id="rastreamento"
                            type="text"
                            value={rastreamento}
                            onChange={(e) => setRastreamento(e.target.value)}
                            placeholder="Ex: BR123456789"
                            className="text-foreground"
                          />
                        </div>

                        <div className="space-y-2">
                          <Label htmlFor="frete" className="font-medium">Valor do Frete (R$)</Label>
                          <Input
                            id="frete"
                            type="number"
                            value={frete}
                            onChange={(e) => setFrete(parseFloat(e.target.value) || 0)}
                            placeholder="0.00"
                            min="0"
                            step="0.01"
                            className="text-foreground"
                          />
                          <p className="text-xs text-muted-foreground mt-1">
                            O frete é registrado separadamente.
                          </p>
                        </div>

                        <div className="space-y-2">
                          <Label htmlFor="desconto" className="font-medium">Desconto (R$)</Label>
                          <Input
                            id="desconto"
                            type="number"
                            value={desconto}
                            onChange={(e) => setDesconto(Math.max(0, parseFloat(e.target.value) || 0))}
                            placeholder="0.00"
                            min="0"
                            step="0.01"
                            className="text-foreground"
                          />
                          <p className="text-xs text-muted-foreground mt-1">
                            Opcional. Abate do valor dos produtos.
                          </p>
                        </div>

                        <div className="space-y-2">
                          <Label htmlFor="acrescimo" className="font-medium">Acréscimo / Despesa Adicional (R$)</Label>
                          <Input
                            id="acrescimo"
                            type="number"
                            value={acrescimo}
                            onChange={(e) => setAcrescimo(Math.max(0, parseFloat(e.target.value) || 0))}
                            placeholder="0.00"
                            min="0"
                            step="0.01"
                            className="text-foreground"
                          />
                          <p className="text-xs text-muted-foreground mt-1">
                            Opcional. Somado ao valor dos produtos.
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-col gap-1 text-sm border rounded-lg p-4 bg-muted/30">
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Valor dos Produtos</span>
                          <span className="font-medium tabular-nums">R$ {totalAmount.toFixed(2)}</span>
                        </div>
                        {(parseFloat(desconto) || 0) > 0 && (
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Desconto</span>
                            <span className="font-medium text-green-700 tabular-nums">- R$ {(parseFloat(desconto) || 0).toFixed(2)}</span>
                          </div>
                        )}
                        {(parseFloat(acrescimo) || 0) > 0 && (
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Acréscimo</span>
                            <span className="font-medium text-amber-700 tabular-nums">+ R$ {(parseFloat(acrescimo) || 0).toFixed(2)}</span>
                          </div>
                        )}
                        <div className="flex justify-between border-t pt-2">
                          <span className="font-semibold">Total a Faturar</span>
                          <span className="font-bold text-primary tabular-nums">R$ {finalTotal.toFixed(2)}</span>
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">O frete continua registrado separadamente.</p>
                      </div>

                      <PaymentConditionForm 
                        totalAmount={finalTotal}
                        originalAmount={totalAmount}
                        desconto={parseFloat(desconto) || 0}
                        acrescimo={parseFloat(acrescimo) || 0}
                        frete={parseFloat(frete) || 0}
                        onChange={setPaymentData}
                        onValidationChange={setIsPaymentValid}
                      />

                      <div className="flex gap-3 pt-4 border-t">
                        <Button
                          type="button"
                          variant="outline"
                          onClick={resetForm}
                          className="transition-all duration-200"
                        >
                          Cancelar
                        </Button>
                        <Button
                          type="submit"
                          disabled={!isPaymentValid}
                          className="flex-1 transition-all duration-200 active:scale-[0.98]"
                        >
                          Revisar e Faturar
                        </Button>
                      </div>
                    </form>
                  </CardContent>
                </Card>
              </div>
            </div>
          )}
        </div>
      </div>

      <ConfirmBillingDialog
        open={confirmDialogOpen}
        onOpenChange={setConfirmDialogOpen}
        onConfirm={handleConfirmBilling}
        isSubmitting={submitting}
        data={{
          pedido: selectedPedido,
          totalAmount,
          finalTotal,
          desconto: parseFloat(desconto) || 0,
          acrescimo: parseFloat(acrescimo) || 0,
          frete: parseFloat(frete) || 0,
          paymentData
        }}
      />
    </>
  );
};

export default FaturamentoPage;