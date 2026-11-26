import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { PackagePlus, Search, Loader2, X } from 'lucide-react';
import pb from '@/lib/pocketbaseClient.js';
import { toast } from 'sonner';

const AddProductModal = ({ open, onOpenChange, onAdd }) => {
  const [activeTab, setActiveTab] = useState('existing');
  
  // Data States
  const [products, setProducts] = useState([]);
  const [isLoadingProducts, setIsLoadingProducts] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Search States
  const [searchQuery, setSearchQuery] = useState('');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);

  // Form States
  const [selectedProductId, setSelectedProductId] = useState('');
  const [nome, setNome] = useState('');
  const [quantidade, setQuantidade] = useState(1);
  const [precoCusto, setPrecoCusto] = useState('');
  const [precoVendaLoja, setPrecoVendaLoja] = useState('');
  const [precoVendaRevenda, setPrecoVendaRevenda] = useState('');
  const [descricao, setDescricao] = useState('');
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (open) {
      resetForm();
      fetchProducts();
    }
  }, [open]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsDropdownOpen(false);
      }
    };
    
    if (isDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isDropdownOpen]);

  const fetchProducts = async () => {
    setIsLoadingProducts(true);
    try {
      const records = await pb.collection('produtos').getFullList({
        sort: '-created',
        filter: 'ativo != false',
        $autoCancel: false
      });
      setProducts(records);
    } catch (error) {
      console.error('Error fetching products:', error);
      toast.error('Erro ao carregar lista de produtos.');
    } finally {
      setIsLoadingProducts(false);
    }
  };

  const filteredProducts = useMemo(() => {
    if (!searchQuery.trim()) return products;
    const lowerQuery = searchQuery.toLowerCase();
    return products.filter(p => p.nome.toLowerCase().includes(lowerQuery));
  }, [products, searchQuery]);

  const resetForm = () => {
    setActiveTab('existing');
    clearSelection();
    setDescricao('');
    setErrors({});
    setIsSubmitting(false);
  };

  const clearSelection = () => {
    setSelectedProductId('');
    setSearchQuery('');
    setNome('');
    setQuantidade(1);
    setPrecoCusto('');
    setPrecoVendaLoja('');
    setPrecoVendaRevenda('');
    setIsDropdownOpen(false);
  };

  const handleProductSelect = (prod) => {
    setSelectedProductId(prod.id);
    setNome(prod.nome);
    setQuantidade(1); // Defaulting order quantity to 1
    setPrecoCusto(prod.preco_custo ? prod.preco_custo : '');
    setPrecoVendaLoja(prod.preco_venda_loja || 0);
    setPrecoVendaRevenda(prod.preco_venda_revenda || 0);
    setErrors({});
    
    // Clear search input and close dropdown as requested
    setSearchQuery('');
    setIsDropdownOpen(false);
  };

  const validateForm = () => {
    const newErrors = {};
    if (!nome.trim()) newErrors.nome = "Nome do produto é obrigatório";
    if (Number(quantidade) <= 0) newErrors.quantidade = "Quantidade deve ser maior que 0";
    if (precoCusto !== '' && Number(precoCusto) < 0) newErrors.precoCusto = "Preço inválido";
    if (Number(precoVendaLoja) < 0 || precoVendaLoja === '') newErrors.precoVendaLoja = "Preço inválido";
    if (Number(precoVendaRevenda) < 0 || precoVendaRevenda === '') newErrors.precoVendaRevenda = "Preço inválido";

    if (activeTab === 'existing' && !selectedProductId) {
      newErrors.selectedProductId = "Selecione um produto";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    setIsSubmitting(true);

    try {
      let finalProductId = selectedProductId;

      if (activeTab === 'new') {
        const newProd = await pb.collection('produtos').create({
          nome: nome.trim(),
          quantidade: Number(quantidade),
          preco_custo: Number(precoCusto),
          preco_venda_loja: Number(precoVendaLoja),
          preco_venda_revenda: Number(precoVendaRevenda),
          descricao: descricao.trim(),
          ativo: true
        }, { $autoCancel: false });
        
        finalProductId = newProd.id;
        toast.success('Produto cadastrado com sucesso!');
      }

      onAdd({
        produto_id: finalProductId,
        produto: nome.trim(),
        quantidade: Number(quantidade),
        preco_custo: Number(precoCusto),
        preco_venda_loja: Number(precoVendaLoja),
        preco_venda_revenda: Number(precoVendaRevenda)
      });
      
      onOpenChange(false);
    } catch (error) {
      console.error('Error adding product:', error);
      toast.error('Erro ao processar o produto.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(val) => !isSubmitting && onOpenChange(val)}>
      <DialogContent className="sm:max-w-[550px] rounded-2xl p-0 overflow-visible">
        <DialogHeader className="p-6 pb-4 bg-muted/30 border-b border-border">
          <DialogTitle className="text-xl font-bold flex items-center gap-2">
            <PackagePlus className="h-5 w-5 text-primary" />
            Adicionar Produto ao Pedido
          </DialogTitle>
          <DialogDescription>
            Escolha um produto do catálogo ou cadastre um novo.
          </DialogDescription>
        </DialogHeader>
        
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <div className="px-6 pt-4">
            <TabsList className="grid w-full grid-cols-2 mb-4">
              <TabsTrigger value="existing" disabled={isSubmitting}>Escolher Existente</TabsTrigger>
              <TabsTrigger value="new" disabled={isSubmitting}>Cadastrar Novo</TabsTrigger>
            </TabsList>
          </div>

          <form onSubmit={handleSubmit} className="px-6 pb-6 space-y-4">
            <TabsContent value="existing" className="space-y-4 mt-0 focus-visible:outline-none focus-visible:ring-0">
              <div className="space-y-2 relative" ref={dropdownRef}>
                <Label htmlFor="search-product">Produto do Catálogo *</Label>
                
                {isLoadingProducts ? (
                  <div className="h-10 flex items-center justify-center border rounded-md bg-muted/50 text-muted-foreground text-sm">
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    Carregando produtos...
                  </div>
                ) : !selectedProductId ? (
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="search-product"
                      placeholder="Buscar produto..."
                      value={searchQuery}
                      onChange={(e) => {
                        setSearchQuery(e.target.value);
                        setIsDropdownOpen(true);
                      }}
                      onFocus={() => setIsDropdownOpen(true)}
                      className={`pl-9 ${errors.selectedProductId ? "border-destructive focus-visible:ring-destructive" : ""}`}
                      disabled={isSubmitting}
                      autoComplete="off"
                    />
                    
                    {isDropdownOpen && (
                      <div className="absolute z-50 w-full mt-1 bg-popover border border-border rounded-lg shadow-lg max-h-60 overflow-auto">
                        {filteredProducts.length === 0 ? (
                          <div className="p-4 text-center text-sm text-muted-foreground">
                            Nenhum produto encontrado
                          </div>
                        ) : (
                          filteredProducts.map(p => (
                            <div
                              key={p.id}
                              className="px-4 py-2.5 text-sm cursor-pointer hover:bg-muted transition-colors border-b border-border/50 last:border-0"
                              onClick={() => handleProductSelect(p)}
                            >
                              <div className="font-medium text-foreground">{p.nome}</div>
                              <div className="text-xs text-muted-foreground mt-0.5 flex gap-3">
                                <span>Custo: R$ {p.preco_custo?.toFixed(2) || '0.00'}</span>
                                <span>Venda: R$ {p.preco_venda_loja?.toFixed(2) || '0.00'}</span>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex items-center justify-between p-3 border border-primary/20 bg-primary/5 rounded-lg shadow-sm">
                    <div className="flex flex-col">
                      <span className="text-xs font-semibold text-primary/70 uppercase tracking-wider mb-1">Produto Selecionado</span>
                      <span className="text-sm font-medium text-foreground">{nome}</span>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={clearSelection}
                      className="h-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                    >
                      <X className="h-4 w-4 mr-1" />
                      Trocar
                    </Button>
                  </div>
                )}
                {errors.selectedProductId && !selectedProductId && (
                  <p className="text-sm text-destructive">{errors.selectedProductId}</p>
                )}
              </div>

              {selectedProductId && (
                <div className="grid grid-cols-2 gap-4 pt-2 animate-in fade-in slide-in-from-top-2 duration-300">
                  <div className="space-y-2">
                    <Label htmlFor="ex-quantidade">Qtd no Pedido *</Label>
                    <Input
                      id="ex-quantidade"
                      type="number"
                      min="1"
                      value={quantidade}
                      onChange={(e) => setQuantidade(e.target.value)}
                      disabled={isSubmitting}
                      className={errors.quantidade ? "border-destructive" : ""}
                    />
                    {errors.quantidade && <p className="text-sm text-destructive">{errors.quantidade}</p>}
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="ex-custo">Preço Custo (R$) <span className="text-muted-foreground font-normal">(opcional)</span></Label>
                    <Input
                      id="ex-custo"
                      type="number"
                      min="0"
                      step="0.01"
                      value={precoCusto}
                      onChange={(e) => setPrecoCusto(e.target.value)}
                      disabled={isSubmitting}
                      className={errors.precoCusto ? "border-destructive" : ""}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="ex-loja">Venda Loja (R$) *</Label>
                    <Input
                      id="ex-loja"
                      type="number"
                      min="0"
                      step="0.01"
                      value={precoVendaLoja}
                      onChange={(e) => setPrecoVendaLoja(e.target.value)}
                      disabled={isSubmitting}
                      className={errors.precoVendaLoja ? "border-destructive" : ""}
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="ex-revenda">Venda Revenda (R$) *</Label>
                    <Input
                      id="ex-revenda"
                      type="number"
                      min="0"
                      step="0.01"
                      value={precoVendaRevenda}
                      onChange={(e) => setPrecoVendaRevenda(e.target.value)}
                      disabled={isSubmitting}
                      className={errors.precoVendaRevenda ? "border-destructive" : ""}
                    />
                  </div>
                </div>
              )}
            </TabsContent>

            <TabsContent value="new" className="space-y-4 mt-0 focus-visible:outline-none focus-visible:ring-0">
              <div className="space-y-2">
                <Label htmlFor="new-produto">Nome do Produto *</Label>
                <Input
                  id="new-produto"
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  placeholder="Ex: Licença Anual Software"
                  disabled={isSubmitting}
                  className={errors.nome ? "border-destructive focus-visible:ring-destructive" : ""}
                />
                {errors.nome && <p className="text-sm text-destructive">{errors.nome}</p>}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="new-quantidade">Quantidade *</Label>
                  <Input
                    id="new-quantidade"
                    type="number"
                    min="1"
                    value={quantidade}
                    onChange={(e) => setQuantidade(e.target.value)}
                    disabled={isSubmitting}
                    className={errors.quantidade ? "border-destructive" : ""}
                  />
                  {errors.quantidade && <p className="text-sm text-destructive">{errors.quantidade}</p>}
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="new-custo">Preço Custo (R$) <span className="text-muted-foreground font-normal">(opcional)</span></Label>
                  <Input
                    id="new-custo"
                    type="number"
                    min="0"
                    step="0.01"
                    value={precoCusto}
                    onChange={(e) => setPrecoCusto(e.target.value)}
                    disabled={isSubmitting}
                    className={errors.precoCusto ? "border-destructive" : ""}
                  />
                  {errors.precoCusto && <p className="text-sm text-destructive">{errors.precoCusto}</p>}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="new-loja">Venda Loja (R$) *</Label>
                  <Input
                    id="new-loja"
                    type="number"
                    min="0"
                    step="0.01"
                    value={precoVendaLoja}
                    onChange={(e) => setPrecoVendaLoja(e.target.value)}
                    disabled={isSubmitting}
                    className={errors.precoVendaLoja ? "border-destructive" : ""}
                  />
                  {errors.precoVendaLoja && <p className="text-sm text-destructive">{errors.precoVendaLoja}</p>}
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="new-revenda">Venda Revenda (R$) *</Label>
                  <Input
                    id="new-revenda"
                    type="number"
                    min="0"
                    step="0.01"
                    value={precoVendaRevenda}
                    onChange={(e) => setPrecoVendaRevenda(e.target.value)}
                    disabled={isSubmitting}
                    className={errors.precoVendaRevenda ? "border-destructive" : ""}
                  />
                  {errors.precoVendaRevenda && <p className="text-sm text-destructive">{errors.precoVendaRevenda}</p>}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="new-descricao">Descrição (Opcional)</Label>
                <Textarea
                  id="new-descricao"
                  value={descricao}
                  onChange={(e) => setDescricao(e.target.value)}
                  placeholder="Detalhes adicionais do produto..."
                  disabled={isSubmitting}
                  className="resize-none h-20"
                />
              </div>
            </TabsContent>

            <DialogFooter className="pt-4 mt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={isSubmitting}
                className="transition-colors"
              >
                Cancelar
              </Button>
              <Button 
                type="submit" 
                disabled={isSubmitting || (activeTab === 'existing' && !selectedProductId)} 
                className="transition-all duration-200 active:scale-[0.98] min-w-[120px]"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Processando
                  </>
                ) : (
                  'Adicionar ao Pedido'
                )}
              </Button>
            </DialogFooter>
          </form>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
};

export default AddProductModal;