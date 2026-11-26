import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { UserPlus, Save, X, Mail, Lock, User, ShieldCheck } from 'lucide-react';
import pb from '@/lib/pocketbaseClient.js';
import { toast } from 'sonner';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { PROFILES } from '@/lib/permissions.js';

const initialFormData = {
  name: '',
  email: '',
  password: '',
  perfil: PROFILES.COMPRAS
};

const RegisterUserModal = ({ open, onOpenChange, onCreated }) => {
  const [formData, setFormData] = useState(initialFormData);
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: null }));
    }
  };

  const validateForm = async () => {
    const newErrors = {};
    
    if (!formData.name.trim()) {
      newErrors.name = "Nome é obrigatório";
    }

    const emailRegex = /^\S+@\S+\.\S+$/;
    if (!formData.email.trim()) {
      newErrors.email = "Email é obrigatório";
    } else if (!emailRegex.test(formData.email)) {
      newErrors.email = "Formato de email inválido";
    } else {
      try {
        // Check if email already exists
        const existingUsers = await pb.collection('users').getList(1, 1, {
          filter: `email="${formData.email}"`,
          $autoCancel: false
        });
        
        if (existingUsers.items.length > 0) {
          newErrors.email = "Este email já está em uso";
        }
      } catch (error) {
        console.error("Erro ao verificar email:", error);
        // If it fails due to permissions, we'll catch the duplicate error on create
      }
    }

    if (!formData.password) {
      newErrors.password = "Senha é obrigatória";
    } else if (formData.password.length < 8) {
      newErrors.password = "A senha deve ter no mínimo 8 caracteres";
    }

    if (!formData.perfil) {
      newErrors.perfil = "Selecione um perfil de acesso";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    setIsSubmitting(true);
    const isValid = await validateForm();
    
    if (!isValid) {
      toast.error('Por favor, corrija os erros no formulário.');
      setIsSubmitting(false);
      return;
    }

    try {
      await pb.collection('users').create({
        name: formData.name,
        email: formData.email,
        password: formData.password,
        passwordConfirm: formData.password, // PocketBase requires passwordConfirm
        perfil: formData.perfil,
      }, { $autoCancel: false });
      
      toast.success('Usuário cadastrado com sucesso!');
      setFormData(initialFormData);
      onOpenChange(false);
      if (onCreated) onCreated();
    } catch (error) {
      console.error('Erro ao criar usuário:', error);
      if (error?.data?.data?.email?.code === 'validation_invalid_email' || error?.data?.data?.email?.code === 'validation_not_unique') {
        setErrors(prev => ({ ...prev, email: 'Este email já está em uso ou é inválido' }));
        toast.error('Erro de validação no email.');
      } else {
        toast.error('Erro ao cadastrar usuário. Tente novamente.');
      }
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
      <DialogContent className="max-w-md sm:rounded-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl font-bold">
            <div className="bg-primary/10 p-2 rounded-full">
              <UserPlus className="h-5 w-5 text-primary" />
            </div>
            Cadastrar Novo Usuário
          </DialogTitle>
          <DialogDescription>
            Preencha os dados abaixo para criar uma nova conta de acesso ao sistema.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 mt-4">
          <div className="space-y-2">
            <Label htmlFor="name" className={errors.name ? "text-destructive" : ""}>Nome Completo *</Label>
            <div className="relative">
              <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                id="name"
                name="name"
                value={formData.name}
                onChange={handleChange}
                placeholder="Ex: João Silva"
                className={`pl-9 text-foreground ${errors.name ? "border-destructive focus-visible:ring-destructive" : ""}`}
              />
            </div>
            {errors.name && <p className="text-xs text-destructive">{errors.name}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="email" className={errors.email ? "text-destructive" : ""}>Email *</Label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                id="email"
                name="email"
                type="email"
                value={formData.email}
                onChange={handleChange}
                placeholder="joao@exemplo.com"
                className={`pl-9 text-foreground ${errors.email ? "border-destructive focus-visible:ring-destructive" : ""}`}
              />
            </div>
            {errors.email && <p className="text-xs text-destructive">{errors.email}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="password" className={errors.password ? "text-destructive" : ""}>Senha *</Label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                id="password"
                name="password"
                type="password"
                value={formData.password}
                onChange={handleChange}
                placeholder="Mínimo 8 caracteres"
                className={`pl-9 text-foreground ${errors.password ? "border-destructive focus-visible:ring-destructive" : ""}`}
              />
            </div>
            {errors.password && <p className="text-xs text-destructive">{errors.password}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="perfil" className={errors.perfil ? "text-destructive" : ""}>Perfil de Acesso *</Label>
            <Select
              value={formData.perfil}
              onValueChange={(value) => {
                setFormData((prev) => ({ ...prev, perfil: value }));
                if (errors.perfil) setErrors((prev) => ({ ...prev, perfil: null }));
              }}
            >
              <SelectTrigger id="perfil" className={`text-foreground ${errors.perfil ? "border-destructive focus-visible:ring-destructive" : ""}`}>
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-muted-foreground" />
                  <SelectValue placeholder="Selecione um perfil" />
                </div>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={PROFILES.ADMIN}>Administrador — acesso total</SelectItem>
                <SelectItem value={PROFILES.COMPRAS}>Compras — Pedidos e Compras</SelectItem>
                <SelectItem value={PROFILES.FINANCEIRO}>Financeiro — Faturamento e Contas</SelectItem>
              </SelectContent>
            </Select>
            {errors.perfil && <p className="text-xs text-destructive">{errors.perfil}</p>}
          </div>

          <DialogFooter className="gap-2 sm:gap-0 pt-4 border-t mt-6">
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
              {isSubmitting ? 'Salvando...' : 'Criar Usuário'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default RegisterUserModal;