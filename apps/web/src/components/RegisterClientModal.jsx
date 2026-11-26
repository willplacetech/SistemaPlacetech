import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { UserPlus, Save, X } from 'lucide-react';
import pb from '@/lib/pocketbaseClient.js';
import { toast } from 'sonner';

const initialFormData = {
  nome: '',
  cpf_cnpj: '',
  email: '',
  telefone: '',
  endereco: '',
  cidade: '',
  cep: '',
  estado: ''
};

const RegisterClientModal = ({ open, onOpenChange, onSuccess }) => {
  const [formData, setFormData] = useState(initialFormData);
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    // Clear error when typing
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: null }));
    }
  };

  const validate = () => {
    const newErrors = {};
    if (!formData.nome.trim()) newErrors.nome = "Nome é obrigatório";
    
    const cleanCpfCnpj = formData.cpf_cnpj.replace(/\D/g, '');
    if (!cleanCpfCnpj || (cleanCpfCnpj.length !== 11 && cleanCpfCnpj.length !== 14)) {
      newErrors.cpf_cnpj = "CPF ou CNPJ inválido (11 ou 14 dígitos)";
    }

    if (formData.email.trim() && !/^\S+@\S+\.\S+$/.test(formData.email)) {
      newErrors.email = "Email inválido";
    }
    
    const cleanCep = formData.cep.replace(/\D/g, '');
    if (!cleanCep || cleanCep.length !== 8) {
      newErrors.cep = "CEP inválido (8 dígitos)";
    }

    if (!formData.endereco.trim()) newErrors.endereco = "Endereço é obrigatório";
    if (!formData.cidade.trim()) newErrors.cidade = "Cidade é obrigatória";
    if (!formData.estado.trim()) newErrors.estado = "Estado é obrigatório";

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
      // Check for duplicate CPF/CNPJ
      const duplicates = await pb.collection('clientes').getList(1, 1, {
        filter: `cpf_cnpj="${formData.cpf_cnpj}"`,
        $autoCancel: false
      });

      if (duplicates.items.length > 0) {
        setErrors((prev) => ({ ...prev, cpf_cnpj: 'CPF/CNPJ já cadastrado' }));
        toast.error('CPF/CNPJ já cadastrado');
        setIsSubmitting(false);
        return;
      }

      const record = await pb.collection('clientes').create(formData, { $autoCancel: false });
      toast.success('Cliente cadastrado com sucesso!');
      setFormData(initialFormData);
      onSuccess(record);
      onOpenChange(false);
    } catch (error) {
      console.error('Error creating client:', error);
      toast.error('Erro ao cadastrar cliente. Tente novamente.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenChange = (isOpen) => {
    if (!isOpen) {
      setFormData(initialFormData);
      setErrors({});
    }
    if (!isSubmitting) {
      onOpenChange(isOpen);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto sm:rounded-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-2xl font-bold">
            <div className="bg-primary/10 p-2 rounded-full">
              <UserPlus className="h-5 w-5 text-primary" />
            </div>
            Cadastrar Novo Cliente
          </DialogTitle>
          <DialogDescription>
            Preencha os dados abaixo para registrar um novo cliente no sistema.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6 mt-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            
            {/* Nome Completo / Razão Social */}
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="nome" className={errors.nome ? "text-destructive" : ""}>Nome Completo / Razão Social *</Label>
              <Input
                id="nome"
                name="nome"
                value={formData.nome}
                onChange={handleChange}
                placeholder="Ex: João da Silva / Empresa XYZ Ltda"
                className={errors.nome ? "border-destructive focus-visible:ring-destructive text-foreground" : "text-foreground"}
              />
              {errors.nome && <p className="text-xs text-destructive">{errors.nome}</p>}
            </div>

            {/* CPF/CNPJ */}
            <div className="space-y-2">
              <Label htmlFor="cpf_cnpj" className={errors.cpf_cnpj ? "text-destructive" : ""}>CPF ou CNPJ *</Label>
              <Input
                id="cpf_cnpj"
                name="cpf_cnpj"
                value={formData.cpf_cnpj}
                onChange={handleChange}
                placeholder="Apenas números"
                className={errors.cpf_cnpj ? "border-destructive focus-visible:ring-destructive text-foreground" : "text-foreground"}
              />
              {errors.cpf_cnpj && <p className="text-xs text-destructive">{errors.cpf_cnpj}</p>}
            </div>

            {/* Email */}
            <div className="space-y-2">
              <Label htmlFor="email" className={errors.email ? "text-destructive" : ""}>Email</Label>
              <Input
                id="email"
                name="email"
                type="email"
                value={formData.email}
                onChange={handleChange}
                placeholder="contato@exemplo.com.br"
                className={errors.email ? "border-destructive focus-visible:ring-destructive text-foreground" : "text-foreground"}
              />
              {errors.email && <p className="text-xs text-destructive">{errors.email}</p>}
            </div>

            {/* Telefone */}
            <div className="space-y-2">
              <Label htmlFor="telefone" className={errors.telefone ? "text-destructive" : ""}>Telefone / WhatsApp</Label>
              <Input
                id="telefone"
                name="telefone"
                value={formData.telefone}
                onChange={handleChange}
                placeholder="(00) 00000-0000"
                className={errors.telefone ? "border-destructive focus-visible:ring-destructive text-foreground" : "text-foreground"}
              />
              {errors.telefone && <p className="text-xs text-destructive">{errors.telefone}</p>}
            </div>

            {/* CEP */}
            <div className="space-y-2">
              <Label htmlFor="cep" className={errors.cep ? "text-destructive" : ""}>CEP *</Label>
              <Input
                id="cep"
                name="cep"
                value={formData.cep}
                onChange={handleChange}
                placeholder="00000-000"
                className={errors.cep ? "border-destructive focus-visible:ring-destructive text-foreground" : "text-foreground"}
              />
              {errors.cep && <p className="text-xs text-destructive">{errors.cep}</p>}
            </div>

            {/* Endereço */}
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="endereco" className={errors.endereco ? "text-destructive" : ""}>Endereço Completo *</Label>
              <Input
                id="endereco"
                name="endereco"
                value={formData.endereco}
                onChange={handleChange}
                placeholder="Rua, número, complemento, bairro"
                className={errors.endereco ? "border-destructive focus-visible:ring-destructive text-foreground" : "text-foreground"}
              />
              {errors.endereco && <p className="text-xs text-destructive">{errors.endereco}</p>}
            </div>

            {/* Cidade */}
            <div className="space-y-2">
              <Label htmlFor="cidade" className={errors.cidade ? "text-destructive" : ""}>Cidade *</Label>
              <Input
                id="cidade"
                name="cidade"
                value={formData.cidade}
                onChange={handleChange}
                placeholder="Ex: São Paulo"
                className={errors.cidade ? "border-destructive focus-visible:ring-destructive text-foreground" : "text-foreground"}
              />
              {errors.cidade && <p className="text-xs text-destructive">{errors.cidade}</p>}
            </div>

            {/* Estado */}
            <div className="space-y-2">
              <Label htmlFor="estado" className={errors.estado ? "text-destructive" : ""}>Estado (UF) *</Label>
              <Input
                id="estado"
                name="estado"
                value={formData.estado}
                onChange={handleChange}
                placeholder="Ex: SP"
                maxLength={2}
                className={errors.estado ? "border-destructive focus-visible:ring-destructive uppercase text-foreground" : "uppercase text-foreground"}
              />
              {errors.estado && <p className="text-xs text-destructive">{errors.estado}</p>}
            </div>
            
          </div>

          <DialogFooter className="gap-2 sm:gap-0 pt-4 border-t">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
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
              <Save className="h-4 w-4 mr-2" />
              {isSubmitting ? 'Salvando...' : 'Salvar Cliente'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default RegisterClientModal;