import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { PackagePlus, Save, X, Loader2 } from 'lucide-react';
import pb from '@/lib/pocketbaseClient.js';
import { toast } from 'sonner';

const emptyForm = {
  nome: '',
  quantidade: 1,
  preco_custo: '',
  preco_venda_loja: '',
  preco_venda_revenda: '',
  descricao: '',
  ativo: true,
};

const ProductFormModal = ({ open, onOpenChange, product, onSuccess }) => {
  const isEdit = !!product;
  const [formData, setFormData] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setErrors({});
      setIsSubmitting(false);
      if (isEdit && product) {
        setFormData({
          nome: product.nome || '',
          quantidade: product.quantidade ?? 1,
          preco_custo: product.preco_custo ?? '',
          preco_venda_loja: product.preco_venda_loja ?? '',
          preco_venda_revenda: product.preco_venda_revenda ?? '',
          descricao: product.descricao || '',
          ativo: product.ativo !== false,
        });
      } else {
        setFormData(emptyForm);
      }
    }
  }, [open, product, isEdit]);

  const handleChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const validate = () => {
    const newErrors = {};
    if (!formData.nome.trim()) newErrors.nome = 'Nome do produto é obrigatório';
    if (Number(formData.quantidade) < 0) newErrors.quantidade = 'Quantidade inválida';
    if (formData.preco_custo !== '' && Number(formData.preco_custo) < 0) newErrors.preco_custo = 'Preço inválido';
    if (formData.preco_venda_loja === '' || Number(formData.preco_venda_loja) < 0) newErrors.preco_venda_loja = 'Preço inválido';
    if (formData.preco_venda_revenda === '' || Number(formData.preco_venda_revenda) < 0) newErrors.preco_venda_revenda = 'Preço inválido';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) {
      toast.error('Corrija os erros no formulário.');
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        nome: formData.nome.trim(),
        quantidade: Number(formData.quantidade) || 0,
        preco_custo: formData.preco_custo === '' ? 0 : Number(formData.preco_custo),
        preco_venda_loja: Number(formData.preco_venda_loja),
        preco_venda_revenda: Number(formData.preco_venda_revenda),
        descricao: formData.descricao.trim(),
        ativo: formData.ativo,
      };

      let record;
      if (isEdit) {
        record = await pb.collection('produtos').update(product.id, payload, { $autoCancel: false });
        toast.success('Produto atualizado com sucesso!');
      } else {
        record = await pb.collection('produtos').create(payload, { $autoCancel: false });
        toast.success('Produto cadastrado com sucesso!');
      }
      if (onSuccess) onSuccess(record);
      onOpenChange(false);
    } catch (error) {
      console.error('Error saving product:', error);
      toast.error('Erro ao salvar produto. Tente novamente.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(val) => !isSubmitting && onOpenChange(val)}>
      <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto rounded-2xl p-0">
        <DialogHeader className="p-6 pb-4 bg-muted/30 border-b border-border">
          <DialogTitle className="text-xl font-bold flex items-center gap-2">
            <div className="bg-primary/10 p-2 rounded-full">
              <PackagePlus className="h-5 w-5 text-primary" />
            </div>
            {isEdit ? 'Editar Produto' : 'Cadastrar Novo Produto'}
          </DialogTitle>
          <DialogDescription>
            {isEdit ? 'Atualize os dados do produto no catálogo.' : 'Preencha os dados para cadastrar um novo produto no catálogo.'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          <div className="space-y-2">
            <Label htmlFor="prod-nome" className={errors.nome ? 'text-destructive' : ''}>Nome do Produto *</Label>
            <Input
              id="prod-nome"
              value={formData.nome}
              onChange={(e) => handleChange('nome', e.target.value)}
              placeholder="Ex: Licença Anual Software"
              className={errors.nome ? 'border-destructive focus-visible:ring-destructive' : ''}
            />
            {errors.nome && <p className="text-xs text-destructive">{errors.nome}</p>}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="prod-quantidade" className={errors.quantidade ? 'text-destructive' : ''}>Estoque / Quantidade *</Label>
              <Input
                id="prod-quantidade"
                type="number"
                min="0"
                value={formData.quantidade}
                onChange={(e) => handleChange('quantidade', e.target.value)}
                className={errors.quantidade ? 'border-destructive' : ''}
              />
              {errors.quantidade && <p className="text-xs text-destructive">{errors.quantidade}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="prod-custo" className={errors.preco_custo ? 'text-destructive' : ''}>Preço Custo (R$) <span className="text-muted-foreground font-normal">(opcional)</span></Label>
              <Input
                id="prod-custo"
                type="number"
                min="0"
                step="0.01"
                value={formData.preco_custo}
                onChange={(e) => handleChange('preco_custo', e.target.value)}
                className={errors.preco_custo ? 'border-destructive' : ''}
              />
              {errors.preco_custo && <p className="text-xs text-destructive">{errors.preco_custo}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="prod-loja" className={errors.preco_venda_loja ? 'text-destructive' : ''}>Venda Loja (R$) *</Label>
              <Input
                id="prod-loja"
                type="number"
                min="0"
                step="0.01"
                value={formData.preco_venda_loja}
                onChange={(e) => handleChange('preco_venda_loja', e.target.value)}
                className={errors.preco_venda_loja ? 'border-destructive' : ''}
              />
              {errors.preco_venda_loja && <p className="text-xs text-destructive">{errors.preco_venda_loja}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="prod-revenda" className={errors.preco_venda_revenda ? 'text-destructive' : ''}>Venda Revenda (R$) *</Label>
              <Input
                id="prod-revenda"
                type="number"
                min="0"
                step="0.01"
                value={formData.preco_venda_revenda}
                onChange={(e) => handleChange('preco_venda_revenda', e.target.value)}
                className={errors.preco_venda_revenda ? 'border-destructive' : ''}
              />
              {errors.preco_venda_revenda && <p className="text-xs text-destructive">{errors.preco_venda_revenda}</p>}
            </div>
            <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-muted/20 px-4 py-3">
              <div>
                <Label htmlFor="prod-ativo" className="cursor-pointer">Produto Ativo</Label>
                <p className="text-xs text-muted-foreground">Produtos inativos não aparecem na seleção de pedidos.</p>
              </div>
              <Switch
                id="prod-ativo"
                checked={formData.ativo}
                onCheckedChange={(val) => handleChange('ativo', val)}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="prod-descricao">Descrição (Opcional)</Label>
            <Textarea
              id="prod-descricao"
              value={formData.descricao}
              onChange={(e) => handleChange('descricao', e.target.value)}
              placeholder="Detalhes adicionais do produto..."
              className="resize-none h-20"
            />
          </div>

          <DialogFooter className="gap-2 sm:gap-0 pt-4 border-t">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
              className="w-full sm:w-auto"
            >
              <X className="h-4 w-4 mr-2" />
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="w-full sm:w-auto transition-all active:scale-[0.98]"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Salvando...
                </>
              ) : (
                <>
                  <Save className="h-4 w-4 mr-2" />
                  {isEdit ? 'Salvar Alterações' : 'Cadastrar Produto'}
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default ProductFormModal;
