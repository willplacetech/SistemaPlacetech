import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Plus, Trash2, AlertCircle, CheckCircle2 } from 'lucide-react';

const getLocalIsoDate = (date = new Date()) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const PaymentConditionForm = ({ totalAmount = 0, originalAmount, desconto = 0, acrescimo = 0, frete = 0, onChange, onValidationChange }) => {
  const [type, setType] = useState('À vista');
  const [initialDate, setInitialDate] = useState('');
  const [interval, setInterval] = useState('30');
  const [installments, setInstallments] = useState([]);
  const [isValid, setIsValid] = useState(true);
  const [validationError, setValidationError] = useState('');

  // Initialize default date in local timezone to prevent shift
  useEffect(() => {
    setInitialDate(getLocalIsoDate());
  }, []);

  // Auto-generate installments when type, initialDate, or interval changes (if not custom)
  const generateInstallments = useCallback((numInstallments, startDateStr, daysInterval) => {
    if (!startDateStr || totalAmount <= 0) return [];
    
    const newInstallments = [];
    const baseValue = totalAmount / numInstallments;
    const roundedValue = Math.round(baseValue * 100) / 100;
    
    let remaining = totalAmount;
    
    // Parse strictly locally to avoid UTC conversion shifts
    const [y, m, d] = startDateStr.split('-');
    let currentDate = new Date(y, m - 1, d);

    for (let i = 0; i < numInstallments; i++) {
      const isLast = i === numInstallments - 1;
      const value = isLast ? Math.round(remaining * 100) / 100 : roundedValue;
      remaining -= value;

      newInstallments.push({
        id: crypto.randomUUID(),
        numero_parcela: i + 1,
        data_vencimento: getLocalIsoDate(currentDate),
        valor: value
      });

      if (daysInterval > 0) {
        currentDate.setDate(currentDate.getDate() + daysInterval);
      } else if (daysInterval === 30) {
        currentDate.setMonth(currentDate.getMonth() + 1);
      }
    }
    return newInstallments;
  }, [totalAmount]);

  // Auto-redistribute installments when the final total changes (desconto/acréscimo edited)
  const prevTotalRef = useRef(totalAmount);
  useEffect(() => {
    if (prevTotalRef.current !== totalAmount) {
      prevTotalRef.current = totalAmount;
      if (installments.length > 0) {
        setInstallments(
          generateInstallments(
            installments.length,
            initialDate,
            interval === 'custom' ? 30 : parseInt(interval) || 30,
          ),
        );
      }
    }
  }, [totalAmount, installments.length, initialDate, interval, generateInstallments]);

  // Reset/Update installments when type changes
  useEffect(() => {
    if (type === 'À vista') {
      setInstallments(generateInstallments(1, initialDate, 0));
    } else if (type === 'A Prazo' && installments.length === 0) {
      setInstallments(generateInstallments(1, initialDate, parseInt(interval) || 30));
    }
  }, [type, initialDate, interval, generateInstallments, installments.length]);

  // Validate total
  useEffect(() => {
    const sum = installments.reduce((acc, curr) => acc + (parseFloat(curr.valor) || 0), 0);
    const diff = Math.abs(sum - totalAmount);
    const valid = diff < 0.01 && installments.length > 0 && installments.every(i => i.data_vencimento && i.valor > 0);
    
    setIsValid(valid);
    if (diff >= 0.01) {
      setValidationError(`A soma das parcelas (R$ ${sum.toFixed(2)}) difere do total a faturar (R$ ${totalAmount.toFixed(2)})`);
    } else if (installments.some(i => !i.data_vencimento)) {
      setValidationError('Todas as parcelas devem ter data de vencimento');
    } else if (installments.some(i => i.valor <= 0)) {
      setValidationError('O valor das parcelas deve ser maior que zero');
    } else {
      setValidationError('');
    }

    if (onValidationChange) onValidationChange(valid);
    
    if (onChange) {
      onChange({
        type,
        initialDate,
        interval,
        installments: installments.map((i, idx) => ({ ...i, numero_parcela: idx + 1 })),
        isValid: valid
      });
    }
  }, [installments, totalAmount, type, initialDate, interval, onChange, onValidationChange]);

  const handleAddInstallment = () => {
    const lastInst = installments[installments.length - 1];
    const baseStr = lastInst ? lastInst.data_vencimento : initialDate;
    
    const [y, m, d] = baseStr.split('-');
    const lastDate = new Date(y, m - 1, d);
    
    if (interval !== 'custom') {
      const days = parseInt(interval) || 30;
      lastDate.setDate(lastDate.getDate() + days);
    }

    setInstallments([
      ...installments,
      {
        id: crypto.randomUUID(),
        numero_parcela: installments.length + 1,
        data_vencimento: getLocalIsoDate(lastDate),
        valor: 0
      }
    ]);
  };

  const handleRemoveInstallment = (id) => {
    setInstallments(installments.filter(i => i.id !== id));
  };

  const handleUpdateInstallment = (id, field, value) => {
    setInstallments(installments.map(i => i.id === id ? { ...i, [field]: value } : i));
  };

  const handleAutoDistribute = () => {
    if (installments.length === 0) return;
    const newInstallments = generateInstallments(installments.length, initialDate, interval === 'custom' ? 30 : parseInt(interval));
    setInstallments(newInstallments);
  };

  return (
    <Card className="border-border shadow-sm">
      <CardHeader className="bg-muted/20 border-b pb-4">
        <CardTitle className="text-lg font-semibold">Condição de Pagamento</CardTitle>
      </CardHeader>
      <CardContent className="p-4 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-2">
            <Label htmlFor="payment-type">Tipo de Pagamento</Label>
            <Select value={type} onValueChange={setType}>
              <SelectTrigger id="payment-type" className="text-foreground">
                <SelectValue placeholder="Selecione o tipo" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="À vista">À vista</SelectItem>
                <SelectItem value="A Prazo">A Prazo / Parcelado</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="initial-date">Data Inicial</Label>
            <Input
              id="initial-date"
              type="date"
              value={initialDate}
              onChange={(e) => setInitialDate(e.target.value)}
              className="text-foreground"
            />
          </div>

          {type === 'A Prazo' && (
            <div className="space-y-2">
              <Label htmlFor="interval">Intervalo</Label>
              <Select value={interval} onValueChange={setInterval}>
                <SelectTrigger id="interval" className="text-foreground">
                  <SelectValue placeholder="Selecione o intervalo" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="30">30 dias</SelectItem>
                  <SelectItem value="15">15 dias</SelectItem>
                  <SelectItem value="7">7 dias</SelectItem>
                  <SelectItem value="custom">Customizado</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}
        </div>

        {/* Summary & Validation Card */}
        <div className={`border rounded-lg p-4 ${isValid ? 'bg-green-50/50 border-green-200' : 'bg-red-50/50 border-red-200'}`}>
          <div className="flex items-start justify-between">
            <div>
              <h4 className="font-semibold mb-2 flex items-center gap-2">
                Resumo do Faturamento
                {isValid ? (
                  <CheckCircle2 className="h-4 w-4 text-green-600" />
                ) : (
                  <AlertCircle className="h-4 w-4 text-destructive" />
                )}
              </h4>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-x-8 gap-y-2 text-sm">
                <div>
                  <span className="text-muted-foreground block text-xs uppercase tracking-wider">Valor dos Produtos</span>
                  <p className="font-semibold">R$ {(typeof originalAmount === 'number' ? originalAmount : totalAmount).toFixed(2)}</p>
                </div>
                {desconto > 0 && (
                  <div>
                    <span className="text-muted-foreground block text-xs uppercase tracking-wider">Desconto</span>
                    <p className="font-semibold text-green-700">- R$ {desconto.toFixed(2)}</p>
                  </div>
                )}
                {acrescimo > 0 && (
                  <div>
                    <span className="text-muted-foreground block text-xs uppercase tracking-wider">Acréscimo</span>
                    <p className="font-semibold text-amber-700">+ R$ {acrescimo.toFixed(2)}</p>
                  </div>
                )}
                {(desconto > 0 || acrescimo > 0) && (
                  <div>
                    <span className="text-muted-foreground block text-xs uppercase tracking-wider">Total a Faturar</span>
                    <p className="font-semibold text-primary">R$ {totalAmount.toFixed(2)}</p>
                  </div>
                )}
                <div>
                  <span className="text-muted-foreground block text-xs uppercase tracking-wider">Frete (Separado)</span>
                  <p className="font-semibold text-muted-foreground">R$ {frete.toFixed(2)}</p>
                </div>
                <div>
                  <span className="text-muted-foreground block text-xs uppercase tracking-wider">Soma das Parcelas</span>
                  <p className={`font-semibold ${!isValid ? 'text-destructive' : 'text-green-700'}`}>
                    R$ {installments.reduce((acc, curr) => acc + (parseFloat(curr.valor) || 0), 0).toFixed(2)}
                  </p>
                </div>
                <div>
                  <span className="text-muted-foreground block text-xs uppercase tracking-wider">Qtd Parcelas</span>
                  <p className="font-semibold">{installments.length}x</p>
                </div>
              </div>
              {!isValid && validationError && (
                <p className="text-destructive font-medium mt-3 text-sm flex items-center gap-1">
                  <AlertCircle className="h-4 w-4" />
                  {validationError}
                </p>
              )}
            </div>
            {type === 'A Prazo' && (
              <Button variant="outline" size="sm" onClick={handleAutoDistribute} className="hidden sm:inline-flex">
                Redistribuir Valores
              </Button>
            )}
          </div>
          {type === 'A Prazo' && (
             <Button variant="outline" size="sm" onClick={handleAutoDistribute} className="w-full sm:hidden mt-3">
               Redistribuir Valores
             </Button>
          )}
        </div>

        {/* Editable Installments Table */}
        <div className="border rounded-md overflow-hidden">
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow>
                <TableHead className="w-[80px]">Parcela</TableHead>
                <TableHead>Vencimento</TableHead>
                <TableHead>Valor (R$)</TableHead>
                {type === 'A Prazo' && <TableHead className="w-[80px] text-right">Ações</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {installments.map((inst, index) => (
                <TableRow key={inst.id}>
                  <TableCell className="font-medium">{index + 1}ª</TableCell>
                  <TableCell>
                    <Input
                      type="date"
                      value={inst.data_vencimento}
                      onChange={(e) => handleUpdateInstallment(inst.id, 'data_vencimento', e.target.value)}
                      className={`h-8 text-foreground ${!inst.data_vencimento ? 'border-destructive focus-visible:ring-destructive' : ''}`}
                    />
                  </TableCell>
                  <TableCell>
                    <Input
                      type="number"
                      min="0"
                      step="0.01"
                      value={inst.valor}
                      onChange={(e) => handleUpdateInstallment(inst.id, 'valor', parseFloat(e.target.value) || 0)}
                      className={`h-8 text-foreground ${inst.valor <= 0 ? 'border-destructive focus-visible:ring-destructive' : ''}`}
                    />
                  </TableCell>
                  {type === 'A Prazo' && (
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleRemoveInstallment(inst.id)}
                        className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10"
                        disabled={installments.length <= 1}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {type === 'A Prazo' && (
            <div className="p-2 bg-muted/20 border-t">
              <Button variant="ghost" size="sm" onClick={handleAddInstallment} className="w-full text-primary hover:text-primary hover:bg-primary/10">
                <Plus className="h-4 w-4 mr-2" />
                Adicionar Parcela
              </Button>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
};

export default PaymentConditionForm;