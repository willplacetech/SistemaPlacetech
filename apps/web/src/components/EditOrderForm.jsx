import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import pb from '@/lib/pocketbaseClient.js';
import { toast } from 'sonner';
import { Trash2, Plus, Receipt, PackageSearch, StickyNote, CreditCard } from 'lucide-react';
import AddProductModal from './AddProductModal.jsx';
import ClientSearch from './ClientSearch.jsx';
import ClientDetailsDisplay from './ClientDetailsDisplay.jsx';
import VendedorSearch from './VendedorSearch.jsx';
import SuccessModal from './SuccessModal.jsx';

const EditOrderForm = ({ open, onOpenChange, pedido, onSuccess }) => {
  const navigate = useNavigate();
  const isNewOrder = !pedido;
  
  const [numeroPedido, setNumeroPedido] = useState('');
  const [numeroOrdemCompra, setNumeroOrdemCompra] = useState('');
  const [selectedClient, setSelectedClient] = useState(null);
  const [selectedVendedor, setSelectedVendedor] = useState(null);
  const [status, setStatus] = useState('Aguardando Compra');
  
  const [items, setItems] = useState([]);
  const [deletedItems, setDeletedItems] = useState([]);
  const [observacoes, setObservacoes] = useState('');
  const [condicaoPagamento, setCondicaoPagamento] = useState('');
  
  const [initialLoading, setInitialLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});
  
  const [addProductModalOpen, setAddProductModalOpen] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);

  useEffect(() => {
    if (open) {
      setErrors({});
      setDeletedItems([]);
      setShowSuccessModal(false);
      
      if (isNewOrder) {
        setNumeroPedido('');
        setNumeroOrdemCompra('');
        setSelectedClient(null);
        setSelectedVendedor(null);
        setStatus('Aguardando Compra');
        setItems([]);
        setObservacoes('');
        setCondicaoPagamento('');
        setInitialLoading(false);
      } else {
        setNumeroPedido(pedido.numero_pedido || '');
        setNumeroOrdemCompra(pedido.numero_ordem_compra || '');
        setSelectedVendedor(pedido.vendedor ? { nome: pedido.vendedor } : null);
        setStatus(pedido.status || '');
        setObservacoes(pedido.observacoes || '');
        setCondicaoPagamento(pedido.condicao_pagamento || '');
        setSelectedClient({ nome: pedido.cliente, cpf_cnpj: 'N/A', email: 'N/A', telefone: 'N/A', endereco: 'N/A', cidade: 'N/A', estado: 'N/A', cep: 'N/A' });
        fetchData();
      }
    }
  }, [open, pedido, isNewOrder]);

  const fetchData = async () => {
    setInitialLoading(true);
    try {
      const orderItems = await pb.collection('itens_pedido').getFullList({
        filter: `pedido_id="${pedido.id}"`,
        $autoCancel: false
      });
      setItems(orderItems.length > 0 ? orderItems : []);
    } catch (error) {
      console.error("Error fetching data for edit:", error);
      toast.error('Erro ao carregar dados do pedido');
    } finally {
      setInitialLoading(false);
    }
  };

  const validateProduto = (val) => {
    if (!val || !val.trim()) return "Obrigatório";
    if (/^\d+$/.test(val.trim())) return "O nome do produto deve conter uma descrição, não apenas números";
    return null;
  };

  const handleBlurProduto = (index, val) => {
    const error = validateProduto(val);
    if (error) {
      setErrors(prev => ({ ...prev, [`item_${index}_produto`]: error }));
    }
  };

  const handleItemChange = (index, field, value) => {
    const newItems = [...items];
    const numericValue = (field === 'produto' || field === 'vendedor') ? value : (value === '' ? '' : Number(value));
    newItems[index] = { ...newItems[index], [field]: numericValue };
    setItems(newItems);
    
    if (errors[`item_${index}_${field}`]) {
      if (field === 'produto') {
        const error = validateProduto(value);
        if (!error) {
          setErrors(prev => {
            const next = { ...prev };
            delete next[`item_${index}_produto`];
            return next;
          });
        }
      } else {
        setErrors(prev => {
          const next = { ...prev };
          delete next[`item_${index}_${field}`];
          return next;
        });
      }
    }
  };

  const handleDeleteItem = (index) => {
    const itemToDelete = items[index];
    if (itemToDelete.id) {
      setDeletedItems([...deletedItems, itemToDelete.id]);
    }
    setItems(items.filter((_, i) => i !== index));
    
    setErrors(prev => {
      const next = { ...prev };
      Object.keys(next).forEach(key => {
        if (key.startsWith(`item_${index}_`)) {
          delete next[key];
        }
      });
      return next;
    });
  };

  const handleAddProduct = (newProduct) => {
    setItems([...items, { ...newProduct, isNew: true }]);
    if (errors.items) {
      setErrors(prev => {
        const next = { ...prev };
        delete next.items;
        return next;
      });
    }
  };

  const totalPedido = items.reduce((sum, item) => sum + ((Number(item.quantidade) || 0) * (Number(item.preco_venda_revenda) || 0)), 0);
  const impostoPlacetech = items.reduce((sum, item) => sum + ((Number(item.quantidade) || 0) * (Number(item.preco_venda_loja) || 0) * 0.078), 0);
  
  const impostoMactecRaw = items.reduce((sum, item) => {
    const qtd = Number(item.quantidade) || 0;
    const revenda = Number(item.preco_venda_revenda) || 0;
    const loja = Number(item.preco_venda_loja) || 0;
    const diferenca = revenda - loja;
    return sum + (qtd * diferenca * 0.0798);
  }, 0);
  
  // Ensure imposto_mactec calculation always results in >= 0
  const impostoMactec = Math.max(impostoMactecRaw, 0);

  const handleSubmit = async (e) => {
    e.preventDefault();
    console.log('Iniciando validação do formulário de pedido...');
    
    if (pedido?.status === 'Faturado') {
      toast.error('Pedidos faturados não podem ser editados.');
      return;
    }

    const newErrors = {};
    let hasVendorError = false;

    const finalNumeroPedido = numeroPedido.trim() || (isNewOrder ? `PED-${Date.now().toString().slice(-6)}` : pedido?.numero_pedido);

    if (!finalNumeroPedido) newErrors.numeroPedido = "Obrigatório";
    if (!selectedClient) newErrors.cliente = "Cliente obrigatório";
    
    if (!selectedVendedor) {
      newErrors.vendedor = "Vendedor é obrigatório";
      hasVendorError = true;
    }
    
    const validItems = items.filter(i => i.produto && i.produto.trim() !== '');
    if (validItems.length === 0) {
      newErrors.items = "O pedido deve ter pelo menos um produto válido";
    }
    
    validItems.forEach((item, idx) => {
      const produtoError = validateProduto(item.produto);
      if (produtoError) newErrors[`item_${idx}_produto`] = produtoError;
      if (Number(item.quantidade) <= 0) newErrors[`item_${idx}_quantidade`] = "Quantidade deve ser maior que zero";
      if (Number(item.preco_custo) < 0) newErrors[`item_${idx}_preco_custo`] = "Preço não pode ser negativo";
      if (Number(item.preco_venda_loja) < 0) newErrors[`item_${idx}_preco_venda_loja`] = "Preço não pode ser negativo";
      if (Number(item.preco_venda_revenda) < 0) newErrors[`item_${idx}_preco_venda_revenda`] = "Preço não pode ser negativo";
    });

    if (Object.keys(newErrors).length > 0) {
      console.log('Erros de validação encontrados:', newErrors);
      setErrors(newErrors);
      if (hasVendorError) {
        toast.error('Vendedor é obrigatório. Por favor, selecione um vendedor.');
      } else if (newErrors.items) {
        toast.error(newErrors.items);
      } else {
        toast.error('Corrija os erros nos campos destacados antes de salvar.');
      }
      return;
    }

    // Client-side validation to prevent negative imposto_mactec
    if (impostoMactecRaw < 0) {
      toast.error('Imposto MACTEC não pode ser negativo. Verifique os preços dos produtos.');
      return;
    }
    
    setSaving(true);
    try {
      let currentPedidoId = pedido?.id;

      // Duplicate check for numero_pedido
      const duplicateCheck = await pb.collection('pedidos').getList(1, 1, {
        filter: `numero_pedido="${finalNumeroPedido}" && id != "${currentPedidoId || ''}"`,
        $autoCancel: false
      });

      if (duplicateCheck.items.length > 0) {
        setErrors(prev => ({ ...prev, numeroPedido: "Este número de pedido já está em uso" }));
        toast.error('Número de pedido já existe.');
        setSaving(false);
        return;
      }

      const pedidoData = {
        numero_pedido: finalNumeroPedido,
        cliente: selectedClient.nome,
        vendedor: selectedVendedor.nome,
        numero_ordem_compra: numeroOrdemCompra,
        status,
        imposto_placetech: impostoPlacetech,
        imposto_mactec: impostoMactec,
        observacoes: observacoes.trim(),
        condicao_pagamento: condicaoPagamento.trim()
      };

      if (isNewOrder) {
        console.log('Criando pedido com dados:', pedidoData);
        const newPedido = await pb.collection('pedidos').create(pedidoData, { $autoCancel: false });
        console.log('Pedido criado com sucesso. ID:', newPedido.id);
        currentPedidoId = newPedido.id;
        
        console.log('Criando registro de compra associado...');
        await pb.collection('compras').create({
          pedido_id: currentPedidoId,
          status: 'Pendente'
        }, { $autoCancel: false });
      } else {
        console.log('Atualizando pedido existente. ID:', currentPedidoId, 'Dados:', pedidoData);
        await pb.collection('pedidos').update(currentPedidoId, pedidoData, { $autoCancel: false });
      }

      if (deletedItems.length > 0) {
        console.log('Removendo itens deletados:', deletedItems);
        await Promise.all(deletedItems.map(id => 
          pb.collection('itens_pedido').delete(id, { $autoCancel: false })
        ));
      }

      console.log(`Iniciando salvamento de ${validItems.length} itens do pedido...`);
      
      for (const item of validItems) {
        const itemData = {
          pedido_id: currentPedidoId,
          produto: item.produto,
          quantidade: Number(item.quantidade),
          preco_custo: Number(item.preco_custo),
          preco_venda_loja: Number(item.preco_venda_loja),
          preco_venda_revenda: Number(item.preco_venda_revenda),
          vendedor: selectedVendedor.nome || item.vendedor || ''
        };

        if (item.produto_id) {
          itemData.produto_id = item.produto_id;
        }

        try {
          if (item.id && !item.isNew) {
            console.log(`Atualizando item existente (${item.id}):`, itemData);
            await pb.collection('itens_pedido').update(item.id, itemData, { $autoCancel: false });
          } else {
            console.log('Criando novo item:', itemData);
            await pb.collection('itens_pedido').create(itemData, { $autoCancel: false });
          }
        } catch (itemError) {
          console.error(`Erro ao salvar o item "${item.produto}":`, itemError.message, itemError.response);
          toast.error(`Aviso: Falha ao salvar o produto "${item.produto}".`);
        }
      }
      
      console.log('Operação concluída com sucesso.');
      if (isNewOrder) {
        setShowSuccessModal(true);
      } else {
        toast.success('Pedido atualizado com sucesso');
        if (onSuccess) onSuccess();
        onOpenChange(false);
      }
    } catch (error) {
      console.error('Erro crítico ao criar/atualizar pedido:', error.message, error.response);
      toast.error(`Erro ao salvar pedido: ${error.message || 'Verifique sua conexão e tente novamente.'}`);
    } finally {
      setSaving(false);
    }
  };

  const handleSuccessModalClose = () => {
    setShowSuccessModal(false);
    if (onSuccess) onSuccess();
    onOpenChange(false);
    navigate('/pedidos');
  };

  return (
    <>
      <Dialog open={open} onOpenChange={(val) => !saving && !showSuccessModal && onOpenChange(val)}>
        <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto rounded-xl p-0">
          <DialogHeader className="p-6 pb-4 border-b border-border bg-muted/30">
            <DialogTitle className="text-2xl font-bold">
              {isNewOrder ? 'Criar Novo Pedido' : `Editar Pedido #${pedido?.numero_pedido}`}
            </DialogTitle>
            <DialogDescription>
              {isNewOrder ? 'Preencha os detalhes para criar um novo pedido.' : 'Modifique os detalhes, adicione ou remova produtos deste pedido.'}
            </DialogDescription>
          </DialogHeader>
          
          {initialLoading ? (
            <div className="space-y-6 p-6">
              <Skeleton className="h-24 rounded-xl" />
              <Skeleton className="h-48 rounded-xl" />
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-6 p-6">
              
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="space-y-2">
                  <Label>Cliente *</Label>
                  {!selectedClient ? (
                    <ClientSearch 
                      onClientSelect={setSelectedClient} 
                      error={errors.cliente} 
                    />
                  ) : (
                    <ClientDetailsDisplay 
                      client={selectedClient} 
                      onChangeClient={() => setSelectedClient(null)} 
                    />
                  )}
                  {errors.cliente && <p className="text-sm text-destructive">{errors.cliente}</p>}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="numero_ordem_compra">N° Ordem de Compra</Label>
                  <Input
                    id="numero_ordem_compra"
                    value={numeroOrdemCompra}
                    onChange={(e) => setNumeroOrdemCompra(e.target.value)}
                    placeholder="Ex: OC-2024-001"
                    className="bg-background"
                  />
                </div>

                <div className={`space-y-2 ${errors.vendedor ? 'p-2 -m-2 border border-destructive rounded-lg bg-destructive/5' : ''}`}>
                  <Label className={errors.vendedor ? 'text-destructive' : ''}>Vendedor *</Label>
                  <VendedorSearch 
                    selectedVendedor={selectedVendedor}
                    onVendedorSelect={(v) => {
                      setSelectedVendedor(v);
                      if (errors.vendedor) {
                        setErrors(prev => {
                          const next = { ...prev };
                          delete next.vendedor;
                          return next;
                        });
                      }
                    }}
                    error={errors.vendedor}
                  />
                  {errors.vendedor && <p className="text-sm text-destructive font-medium">{errors.vendedor}</p>}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 bg-muted/30 rounded-xl border border-border">
                <div className="space-y-2">
                  <Label htmlFor="numero_pedido">Número do Pedido *</Label>
                  <Input
                    id="numero_pedido"
                    value={numeroPedido}
                    onChange={(e) => setNumeroPedido(e.target.value)}
                    className={errors.numeroPedido ? "border-destructive bg-background" : "bg-background"}
                    placeholder="Ex: PED-123456"
                  />
                  {errors.numeroPedido && <p className="text-sm text-destructive">{errors.numeroPedido}</p>}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="edit-status">Status</Label>
                  <Select value={status} onValueChange={setStatus} disabled={isNewOrder}>
                    <SelectTrigger id="edit-status" className="bg-background">
                      <SelectValue placeholder="Selecione o status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Pendente">Pendente</SelectItem>
                      <SelectItem value="Aguardando Compra">Aguardando Compra</SelectItem>
                      <SelectItem value="Compra Confirmada">Compra Confirmada</SelectItem>
                      <SelectItem value="Faturado" disabled>Faturado</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-semibold flex items-center gap-2">
                    Produtos
                    {errors.items && <span className="text-sm font-normal text-destructive ml-2">- {errors.items}</span>}
                  </h3>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setAddProductModalOpen(true)}
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    Adicionar Produto
                  </Button>
                </div>

                <div className="border rounded-xl overflow-hidden shadow-sm">
                  <Table>
                    <TableHeader className="bg-muted/50">
                      <TableRow className="hover:bg-transparent">
                        <TableHead className="w-[25%] font-semibold">Produto</TableHead>
                        <TableHead className="w-[12%] font-semibold">Qtd</TableHead>
                        <TableHead className="w-[18%] font-semibold">Preço Custo (R$) <span className="text-muted-foreground font-normal text-xs">(opcional)</span></TableHead>
                        <TableHead className="w-[18%] font-semibold">Venda Loja (R$)</TableHead>
                        <TableHead className="w-[18%] font-semibold">Venda Revenda (R$)</TableHead>
                        <TableHead className="w-[9%] text-center font-semibold">Ações</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {items.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan="6" className="h-48 text-center bg-background">
                            <div className="flex flex-col items-center justify-center text-muted-foreground">
                              <PackageSearch className="h-10 w-10 mb-3 opacity-40" />
                              <p className="text-base font-medium text-foreground/70">Nenhum produto adicionado</p>
                              <p className="text-sm mt-1">Clique em "Adicionar Produto" para começar</p>
                            </div>
                          </TableCell>
                        </TableRow>
                      ) : items.map((item, index) => (
                        <TableRow key={item.id || `new-${index}`} className="hover:bg-muted/30 bg-background">
                          <TableCell className="align-top py-3">
                            <Input 
                              value={item.produto} 
                              onChange={(e) => handleItemChange(index, 'produto', e.target.value)}
                              onBlur={(e) => handleBlurProduto(index, e.target.value)}
                              className={`h-9 bg-background ${errors[`item_${index}_produto`] ? 'border-destructive focus-visible:ring-destructive' : ''}`}
                            />
                            {errors[`item_${index}_produto`] && <p className="text-[11px] text-destructive mt-1 leading-tight">{errors[`item_${index}_produto`]}</p>}
                          </TableCell>
                          <TableCell className="align-top py-3">
                            <Input 
                              type="number"
                              min="1"
                              value={item.quantidade} 
                              onChange={(e) => handleItemChange(index, 'quantidade', e.target.value)}
                              className={`h-9 bg-background ${errors[`item_${index}_quantidade`] ? 'border-destructive' : ''}`}
                            />
                            {errors[`item_${index}_quantidade`] && <p className="text-[11px] text-destructive mt-1 leading-tight">{errors[`item_${index}_quantidade`]}</p>}
                          </TableCell>
                          <TableCell className="align-top py-3">
                            <Input 
                              type="number"
                              min="0"
                              step="0.01"
                              value={item.preco_custo} 
                              onChange={(e) => handleItemChange(index, 'preco_custo', e.target.value)}
                              className={`h-9 bg-background ${errors[`item_${index}_preco_custo`] ? 'border-destructive' : ''}`}
                            />
                            {errors[`item_${index}_preco_custo`] && <p className="text-[11px] text-destructive mt-1 leading-tight">{errors[`item_${index}_preco_custo`]}</p>}
                            {!errors[`item_${index}_preco_custo`] && !(Number(item.preco_custo) > 0) && (
                              <p className="text-[11px] text-amber-600 mt-1 leading-tight font-medium">Sem custo</p>
                            )}
                          </TableCell>
                          <TableCell className="align-top py-3">
                            <Input 
                              type="number"
                              min="0"
                              step="0.01"
                              value={item.preco_venda_loja} 
                              onChange={(e) => handleItemChange(index, 'preco_venda_loja', e.target.value)}
                              className={`h-9 bg-background ${errors[`item_${index}_preco_venda_loja`] ? 'border-destructive' : ''}`}
                            />
                            {errors[`item_${index}_preco_venda_loja`] && <p className="text-[11px] text-destructive mt-1 leading-tight">{errors[`item_${index}_preco_venda_loja`]}</p>}
                          </TableCell>
                          <TableCell className="align-top py-3">
                            <Input 
                              type="number"
                              min="0"
                              step="0.01"
                              value={item.preco_venda_revenda} 
                              onChange={(e) => handleItemChange(index, 'preco_venda_revenda', e.target.value)}
                              className={`h-9 bg-background ${errors[`item_${index}_preco_venda_revenda`] ? 'border-destructive' : ''}`}
                            />
                            {errors[`item_${index}_preco_venda_revenda`] && <p className="text-[11px] text-destructive mt-1 leading-tight">{errors[`item_${index}_preco_venda_revenda`]}</p>}
                          </TableCell>
                          <TableCell className="align-top py-3 text-center">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => handleDeleteItem(index)}
                              className="h-9 w-9 text-destructive hover:text-destructive hover:bg-destructive/10"
                              title="Remover produto"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>

              <div className="space-y-3">
                <h3 className="text-lg font-semibold flex items-center gap-2">
                  <CreditCard className="h-5 w-5 text-muted-foreground" />
                  Condição de Pagamento
                  <span className="text-sm font-normal text-muted-foreground">(opcional)</span>
                </h3>
                <textarea
                  value={condicaoPagamento}
                  onChange={(e) => setCondicaoPagamento(e.target.value)}
                  placeholder="Informe a forma/condição de pagamento (ex: 30/60/90 dias, à vista, cartão em 3x, etc.)..."
                  rows={3}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 resize-y"
                />
              </div>

              <div className="space-y-3">
                <h3 className="text-lg font-semibold flex items-center gap-2">
                  <StickyNote className="h-5 w-5 text-muted-foreground" />
                  Informações Adicionais
                  <span className="text-sm font-normal text-muted-foreground">(opcional)</span>
                </h3>
                <textarea
                  value={observacoes}
                  onChange={(e) => setObservacoes(e.target.value)}
                  placeholder="Registre observações, detalhes ou informações adicionais sobre o pedido para consulta posterior..."
                  rows={3}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 resize-y"
                />
              </div>

              <div className="flex flex-col md:flex-row justify-between gap-6 pt-6 border-t border-border mt-6">
                <div className="flex gap-4 flex-wrap">
                  <div className="bg-primary/5 border border-primary/20 rounded-xl p-4 min-w-[160px]">
                    <div className="flex items-center gap-2 mb-1 text-primary">
                      <Receipt className="h-4 w-4" />
                      <p className="text-xs font-semibold uppercase tracking-wider">Imposto PT (7.8%)</p>
                    </div>
                    <p className="text-xl font-bold text-primary tabular-nums-custom">R$ {impostoPlacetech.toFixed(2)}</p>
                  </div>
                  <div className="bg-secondary/5 border border-secondary/20 rounded-xl p-4 min-w-[160px]">
                    <div className="flex items-center gap-2 mb-1 text-secondary">
                      <Receipt className="h-4 w-4" />
                      <p className="text-xs font-semibold uppercase tracking-wider">Imposto MT (7.98%)</p>
                    </div>
                    <p className="text-xl font-bold text-secondary tabular-nums-custom">R$ {impostoMactec.toFixed(2)}</p>
                  </div>
                  <div className="bg-muted rounded-xl p-4 min-w-[160px] border border-border shadow-sm">
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">Total do Pedido</p>
                    <p className="text-xl font-bold text-foreground tabular-nums-custom">R$ {totalPedido.toFixed(2)}</p>
                  </div>
                </div>

                <div className="flex items-end gap-3 justify-end mt-auto">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => onOpenChange(false)}
                    disabled={saving}
                    className="w-full md:w-auto"
                  >
                    Cancelar
                  </Button>
                  <Button
                    type="submit"
                    disabled={saving || pedido?.status === 'Faturado'}
                    className="w-full md:w-auto"
                  >
                    {saving ? 'Salvando...' : (isNewOrder ? 'Criar Pedido' : 'Salvar Alterações')}
                  </Button>
                </div>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <AddProductModal
        open={addProductModalOpen}
        onOpenChange={setAddProductModalOpen}
        onAdd={handleAddProduct}
      />

      <SuccessModal 
        isOpen={showSuccessModal} 
        onClose={handleSuccessModalClose} 
      />
    </>
  );
};

export default EditOrderForm;