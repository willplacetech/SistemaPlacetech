import React, { useState, useEffect, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Plus, Trash2, Eye, Save, X, FileText, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import pb from '@/lib/pocketbaseClient.js';
import { integratedAiClient } from '@/lib/integratedAiClient';
import ClientSearch from './ClientSearch.jsx';
import VendedorSearch from './VendedorSearch.jsx';
import AiField from './AiField.jsx';
import ProductHistoryInfo from './ProductHistoryInfo.jsx';

const formatCurrency = (val) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val || 0);

const parseNumber = (val) => {
  const n = parseFloat(String(val).replace(',', '.'));
  return isNaN(n) ? 0 : n;
};

// Converte valores em formato brasileiro ("3.500,00", "R$ 1.234,56") para número.
const parseBrNumber = (val) => {
  if (typeof val === 'number') return isFinite(val) ? val : 0;
  if (val === null || val === undefined) return 0;
  let s = String(val).trim();
  if (!s) return 0;
  s = s.replace(/[R$\s]/gi, '');
  if (s.includes('.') && s.includes(',')) {
    s = s.replace(/\./g, '').replace(',', '.');
  } else if (s.includes(',') && !s.includes('.')) {
    s = s.replace(',', '.');
  }
  const n = parseFloat(s);
  return isNaN(n) ? 0 : n;
};

// Normaliza um item aceitando vários nomes de campo comuns vindos da IA.
const normalizeItem = (i) => {
  if (!i || typeof i !== 'object') return null;
  const produto = String(
    i.produto || i.nome || i.descricao || i.item || i.produto_nome || i.desc || '',
  ).trim();
  if (!produto) return null;
  const quantidade = parseBrNumber(i.quantidade ?? i.qtd ?? i.qty ?? i.quant ?? 1) || 1;
  const valorUnitario = parseBrNumber(
    i.valor_unitario ??
      i.valorUnitario ??
      i.preco_unitario ??
      i.precoUnitario ??
      i.valor ??
      i.preco ??
      i.preco_venda ??
      i.valor_unit ??
      0,
  );
  return { produto, quantidade, valor_unitario: valorUnitario };
};

// Tenta extrair JSON de uma resposta de IA (removendo cercas de código markdown).
const extractJson = (text) => {
  if (!text) return null;
  let cleaned = text.trim();
  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch) cleaned = fenceMatch[1].trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start !== -1 && end !== -1 && end > start) {
    cleaned = cleaned.slice(start, end + 1);
  }
  try {
    return JSON.parse(cleaned);
  } catch (_) {
    return null;
  }
};

// Extrai lista estruturada de itens a partir do texto retornado pela IA.
const extractItensFromText = (text) => {
  const parsed = extractJson(text);
  if (!parsed) return null;
  let rawItens = null;
  if (Array.isArray(parsed.itens)) rawItens = parsed.itens;
  else if (Array.isArray(parsed.items)) rawItens = parsed.items;
  else if (Array.isArray(parsed.produtos)) rawItens = parsed.produtos;
  else if (Array.isArray(parsed)) rawItens = parsed;

  if (Array.isArray(rawItens)) {
    const itens = rawItens.map(normalizeItem).filter(Boolean);
    if (itens.length > 0) {
      return {
        itens,
        desconto: parseBrNumber(parsed.desconto ?? parsed.discount ?? 0),
      };
    }
  }
  return null;
};

const emptyItem = () => ({ produto: '', quantidade: 1, valor_unitario: 0 });

const OrcamentoForm = ({ initialData, onSave, onPreview, onCancel, saving }) => {
  const [cliente, setCliente] = useState(null);
  const [clienteError, setClienteError] = useState(false);
  const [vendedor, setVendedor] = useState(null);
  const [telefoneWhatsapp, setTelefoneWhatsapp] = useState('');
  const [itens, setItens] = useState([emptyItem()]);
  const [itensText, setItensText] = useState('');
  const [condicoes, setCondicoes] = useState('');
  const [condicoesText, setCondicoesText] = useState('');
  const [observacoes, setObservacoes] = useState('');
  const [observacoesText, setObservacoesText] = useState('');
  const [desconto, setDesconto] = useState(0);
  // Prazo padrão de validade: 7 dias a partir da data do orçamento.
  const PRAZO_VALIDADE_DIAS = 7;
  const [validade, setValidade] = useState('');
  const [dataOrcamento, setDataOrcamento] = useState(
    new Date().toISOString().split('T')[0],
  );
  const [numeroOrcamento, setNumeroOrcamento] = useState('');
  const isEditing = Boolean(initialData && initialData.id);

  // Calcula uma data de validade padrão (data do orçamento + 7 dias).
  const calcularValidadePadrao = (dataBase) => {
    if (!dataBase) return '';
    const d = new Date(`${dataBase}T00:00:00`);
    if (isNaN(d.getTime())) return '';
    d.setDate(d.getDate() + PRAZO_VALIDADE_DIAS);
    return d.toISOString().split('T')[0];
  };

  // Para novos orçamentos, preenche a validade padrão automaticamente
  // quando a data do orçamento muda e a validade está vazia.
  useEffect(() => {
    if (isEditing) return;
    setValidade((prev) => prev || calcularValidadePadrao(dataOrcamento));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataOrcamento, isEditing]);

  useEffect(() => {
    if (initialData) {
      setCliente(
        initialData.cliente_id
          ? {
              id: initialData.cliente_id,
              nome: initialData.cliente_nome,
              email: initialData.cliente_email,
            }
          : null,
      );
      setVendedor(
        initialData.vendedor_id
          ? {
              id: initialData.vendedor_id,
              nome: initialData.vendedor_nome,
              telefone: initialData.vendedor_telefone || '',
            }
          : null,
      );
      setTelefoneWhatsapp(initialData.telefone_whatsapp || '');
      setItens(
        Array.isArray(initialData.itens) && initialData.itens.length > 0
          ? initialData.itens.map((i) => ({
              produto: i.produto || '',
              quantidade: Number(i.quantidade) || 1,
              valor_unitario: Number(i.valor_unitario) || 0,
            }))
          : [emptyItem()],
      );
      setCondicoes(initialData.condicoes_pagamento || '');
      setCondicoesText(initialData.condicoes_pagamento || '');
      setObservacoes(initialData.observacoes || '');
      setObservacoesText(initialData.observacoes || '');
      setDesconto(Number(initialData.desconto) || 0);
      setValidade(initialData.validade ? initialData.validade.split(' ')[0] : '');
      setDataOrcamento(
        initialData.data_orcamento
          ? initialData.data_orcamento.split(' ')[0]
          : new Date().toISOString().split('T')[0],
      );
      setNumeroOrcamento(initialData.numero_orcamento || '');
    }
  }, [initialData]);

  // Ao editar, busca o telefone do vendedor vinculado (não vem no registro do orçamento).
  useEffect(() => {
    if (initialData?.vendedor_id && !initialData.vendedor_telefone) {
      pb.collection('vendedores')
        .getOne(initialData.vendedor_id, { $autoCancel: false })
        .then((v) =>
          setVendedor((prev) =>
            prev && prev.id === v.id ? { ...prev, telefone: v.telefone || '' } : prev,
          ),
        )
        .catch(() => {});
    }
  }, [initialData]);

  // O número do orçamento é gerado automaticamente no salvamento quando
  // é um novo orçamento. Ao editar, mantemos o número existente.

  const subtotal = useMemo(
    () =>
      itens.reduce(
        (sum, i) => sum + (parseNumber(i.quantidade) * parseNumber(i.valor_unitario)),
        0,
      ),
    [itens],
  );

  const total = useMemo(
    () => Math.max(0, subtotal - parseNumber(desconto)),
    [subtotal, desconto],
  );

  const handleItemChange = (index, field, value) => {
    setItens((prev) =>
      prev.map((it, idx) =>
        idx === index
          ? {
              ...it,
              [field]:
                field === 'produto' ? value : parseNumber(value),
            }
          : it,
      ),
    );
  };

  const addItem = () => setItens((prev) => [...prev, emptyItem()]);
  const removeItem = (index) =>
    setItens((prev) => (prev.length === 1 ? prev : prev.filter((_, i) => i !== index)));

  const callAi = async (type, description) => {
    const data = await integratedAiClient.fetch('/orcamentos-ai/extract', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type, description }),
    });
    return data;
  };

  const applyItens = (itensList, descontoVal, rawText) => {
    const newItens = itensList.map((i) => ({
      produto: String(i.produto || '').trim(),
      quantidade: parseBrNumber(i.quantidade) || 1,
      valor_unitario: parseBrNumber(i.valor_unitario),
    }));
    if (newItens.length > 0) {
      setItens(newItens);
    }
    if (typeof descontoVal === 'number') {
      setDesconto(parseBrNumber(descontoVal));
    }
    setItensText(rawText || '');
  };

  const handleItensAi = async (text) => {
    const data = await callAi('itens', text);
    const rawText = data?.text || '';

    // 1) Usa os itens estruturados retornados pelo backend, se houver.
    if (Array.isArray(data?.itens) && data.itens.length > 0) {
      applyItens(data.itens, data.desconto, rawText);
      toast.success(`${data.itens.length} item(ns) adicionados pela IA.`);
      return rawText;
    }

    // 2) Fallback: tenta extrair do texto no cliente.
    const structured = extractItensFromText(rawText);
    if (structured && structured.itens.length > 0) {
      applyItens(structured.itens, structured.desconto, rawText);
      toast.success(`${structured.itens.length} item(ns) adicionados pela IA.`);
      return rawText;
    }

    // 3) Não conseguiu estruturar — mantém o texto para edição manual.
    setItensText(rawText);
    toast.info(
      'A IA não retornou itens estruturados. O texto foi mantido — edite manualmente abaixo.',
    );
    return rawText;
  };

  const handleCondicoesAi = async (text) => {
    const data = await callAi('condicoes', text);
    const result = data?.text || '';
    setCondicoes(result);
    setCondicoesText(result);
    return result;
  };

  const handleObservacoesAi = async (text) => {
    const data = await callAi('observacoes', text);
    const result = data?.text || '';
    setObservacoes(result);
    setObservacoesText(result);
    return result;
  };

  const buildPayload = () => {
    const cleanItens = itens
      .filter((i) => i.produto.trim() !== '')
      .map((i) => ({
        produto: i.produto.trim(),
        quantidade: parseNumber(i.quantidade),
        valor_unitario: parseNumber(i.valor_unitario),
      }));

    return {
      numero_orcamento: numeroOrcamento.trim(),
      cliente_id: cliente?.id,
      cliente_nome: cliente?.nome || '',
      cliente_email: cliente?.email || '',
      vendedor_id: vendedor?.id || null,
      vendedor_nome: vendedor?.nome || '',
      itens: cleanItens,
      condicoes_pagamento: condicoes,
      observacoes,
      desconto: parseNumber(desconto),
      total,
      validade: validade || null,
      data_orcamento: dataOrcamento,
      telefone_whatsapp: telefoneWhatsapp.trim(),
      status: initialData?.status || 'Rascunho',
    };
  };

  const validate = () => {
    const payload = buildPayload();
    if (payload.itens.length === 0) {
      toast.error('Adicione ao menos um item com descrição.');
      return false;
    }
    return true;
  };

  const handleSave = () => {
    if (!validate()) return;
    onSave(buildPayload());
  };

  const handlePreview = () => {
    if (!validate()) return;
    onPreview(buildPayload());
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h2 className="text-2xl font-bold text-foreground">
            {initialData ? 'Editar Orçamento' : 'Novo Orçamento'}
          </h2>
          <p className="text-muted-foreground text-sm mt-1">
            Use áudio ou texto e deixe a IA montar a proposta.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={onCancel} className="gap-2">
            <X className="h-4 w-4" /> Cancelar
          </Button>
          <Button variant="secondary" onClick={handlePreview} className="gap-2">
            <Eye className="h-4 w-4" /> Visualizar
          </Button>
          <Button onClick={handleSave} disabled={saving} className="gap-2 bg-primary hover:bg-primary/90">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Salvar
          </Button>
        </div>
      </div>

      <Card className="shadow-sm">
        <CardHeader className="border-b bg-muted/20">
          <CardTitle className="text-lg">Dados do Orçamento</CardTitle>
        </CardHeader>
        <CardContent className="p-6 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="data">Data do Orçamento</Label>
              <Input
                id="data"
                type="date"
                value={dataOrcamento}
                onChange={(e) => setDataOrcamento(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="validade">Validade do Orçamento</Label>
              <Input
                id="validade"
                type="date"
                value={validade}
                onChange={(e) => setValidade(e.target.value)}
              />
            </div>
          </div>

          {isEditing && numeroOrcamento && (
            <div className="text-sm text-muted-foreground bg-muted/40 rounded-lg px-3 py-2">
              Número do orçamento: <span className="font-medium text-foreground">{numeroOrcamento}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <Label>Cliente (opcional)</Label>
            <ClientSearch
              onClientSelect={(c) => {
                setCliente(c);
                setClienteError(false);
              }}
              error={clienteError}
            />
            {cliente && (
              <div className="text-sm text-muted-foreground bg-muted/40 rounded-lg px-3 py-2">
                <span className="font-medium text-foreground">{cliente.nome}</span>
                {cliente.email && <> · {cliente.email}</>}
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <Label>Vendedor (opcional)</Label>
            <VendedorSearch
              selectedVendedor={vendedor}
              onVendedorSelect={setVendedor}
            />
            <p className="text-xs text-muted-foreground">
              Vincule um vendedor para permitir o envio do orçamento diretamente para o telefone dele pelo WhatsApp.
            </p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="telefone_whatsapp">Telefone para WhatsApp (opcional)</Label>
            <Input
              id="telefone_whatsapp"
              type="tel"
              value={telefoneWhatsapp}
              onChange={(e) => setTelefoneWhatsapp(e.target.value)}
              placeholder="Ex: (11) 91234-5678 — usado para enviar o orçamento pelo WhatsApp"
            />
            <p className="text-xs text-muted-foreground">
              Informe um número direto para receber a proposta no WhatsApp. Se vazio, será usado o telefone cadastrado do cliente.
            </p>
          </div>
        </CardContent>
      </Card>

      <Card className="shadow-sm">
        <CardHeader className="border-b bg-muted/20">
          <CardTitle className="text-lg">Itens e Valores</CardTitle>
        </CardHeader>
        <CardContent className="p-6 space-y-5">
          <AiField
            label="Descreva os itens e valores (áudio ou texto)"
            value={itensText}
            onChange={setItensText}
            onAiGenerate={handleItensAi}
            onAiResult={() => {}}
            placeholder="Ex: 2 notebooks Dell Inspiron a 3500 cada, 1 mouse sem fio 80 reais, 3 teclados a 120..."
            rows={4}
            hint="A IA extrai produto, quantidade e valor unitário. Você pode editar a tabela abaixo manualmente."
          />

          <div className="rounded-xl border border-border overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="pl-4 w-[45%]">Produto / Descrição</TableHead>
                  <TableHead className="text-center">Qtd</TableHead>
                  <TableHead className="text-right">Valor Unit.</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead className="w-10"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {itens.map((item, idx) => (
                  <React.Fragment key={idx}>
                    <TableRow>
                      <TableCell className="pl-4 align-top">
                        <Input
                          value={item.produto}
                          onChange={(e) => handleItemChange(idx, 'produto', e.target.value)}
                          placeholder="Descrição do item"
                          className="border-0 shadow-none focus-visible:ring-1 bg-transparent"
                        />
                      </TableCell>
                      <TableCell className="text-center align-top">
                        <Input
                          type="number"
                          min="1"
                          value={item.quantidade}
                          onChange={(e) => handleItemChange(idx, 'quantidade', e.target.value)}
                          className="w-20 text-center border-0 shadow-none focus-visible:ring-1 bg-transparent"
                        />
                      </TableCell>
                      <TableCell className="text-right align-top">
                        <Input
                          type="number"
                          min="0"
                          step="0.01"
                          value={item.valor_unitario}
                          onChange={(e) => handleItemChange(idx, 'valor_unitario', e.target.value)}
                          className="w-28 text-right border-0 shadow-none focus-visible:ring-1 bg-transparent"
                        />
                      </TableCell>
                      <TableCell className="text-right font-medium tabular-nums-custom pr-4 align-top">
                        {formatCurrency(parseNumber(item.quantidade) * parseNumber(item.valor_unitario))}
                      </TableCell>
                      <TableCell className="pr-2 align-top">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-destructive hover:bg-destructive/10"
                          onClick={() => removeItem(idx)}
                          disabled={itens.length === 1}
                          title="Remover item"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                    <TableRow className="hover:bg-transparent">
                      <TableCell colSpan={5} className="pt-0 pb-2 pl-4">
                        <ProductHistoryInfo produto={item.produto} />
                      </TableCell>
                    </TableRow>
                  </React.Fragment>
                ))}
              </TableBody>
            </Table>
          </div>

          <Button variant="outline" size="sm" onClick={addItem} className="gap-2">
            <Plus className="h-4 w-4" /> Adicionar Item
          </Button>

          <div className="flex flex-col sm:flex-row justify-between gap-4 pt-2 border-t border-border">
            <div className="flex items-center gap-3">
              <Label htmlFor="desconto" className="text-sm whitespace-nowrap">Desconto (R$)</Label>
              <Input
                id="desconto"
                type="number"
                min="0"
                step="0.01"
                value={desconto}
                onChange={(e) => setDesconto(parseNumber(e.target.value))}
                className="w-32"
              />
            </div>
            <div className="flex flex-col items-end gap-1">
              <div className="flex gap-6 text-sm">
                <span className="text-muted-foreground">Subtotal: <span className="font-medium text-foreground tabular-nums-custom">{formatCurrency(subtotal)}</span></span>
                <span className="text-muted-foreground">Total: <span className="font-bold text-primary text-lg tabular-nums-custom">{formatCurrency(total)}</span></span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="shadow-sm">
          <CardHeader className="border-b bg-muted/20">
            <CardTitle className="text-lg">Condições de Pagamento</CardTitle>
          </CardHeader>
          <CardContent className="p-6">
            <AiField
              label="Descreva as condições (áudio ou texto)"
              value={condicoesText}
              onChange={setCondicoesText}
              onAiGenerate={handleCondicoesAi}
              onAiResult={() => {}}
              placeholder="Ex: 50% entrada e 50% em 30 dias, ou parcelado em 3x..."
              rows={4}
              hint="A IA redige as condições de pagamento de forma profissional."
            />
            {condicoes && (
              <div className="mt-4">
                <Label className="text-xs uppercase tracking-wider text-muted-foreground">Condições geradas</Label>
                <Textarea
                  value={condicoes}
                  onChange={(e) => setCondicoes(e.target.value)}
                  rows={4}
                  className="mt-1.5"
                />
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <CardHeader className="border-b bg-muted/20">
            <CardTitle className="text-lg">Observações Adicionais</CardTitle>
          </CardHeader>
          <CardContent className="p-6">
            <AiField
              label="Observações extras (áudio ou texto)"
              value={observacoesText}
              onChange={setObservacoesText}
              onAiGenerate={handleObservacoesAi}
              onAiResult={() => {}}
              placeholder="Ex: validade 15 dias, frete por conta do cliente, garantia de 12 meses..."
              rows={4}
              hint="A IA redige observações adicionais para a proposta."
            />
            {observacoes && (
              <div className="mt-4">
                <Label className="text-xs uppercase tracking-wider text-muted-foreground">Observações geradas</Label>
                <Textarea
                  value={observacoes}
                  onChange={(e) => setObservacoes(e.target.value)}
                  rows={4}
                  className="mt-1.5"
                />
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-col sm:flex-row justify-end gap-2 pt-2">
        <Button variant="outline" onClick={onCancel} className="gap-2">
          <X className="h-4 w-4" /> Cancelar
        </Button>
        <Button variant="secondary" onClick={handlePreview} className="gap-2">
          <Eye className="h-4 w-4" /> Visualizar Proposta
        </Button>
        <Button onClick={handleSave} disabled={saving} className="gap-2 bg-primary hover:bg-primary/90">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Salvar Orçamento
        </Button>
      </div>
    </div>
  );
};

export default OrcamentoForm;
