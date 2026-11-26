import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { User, Mail, Lock, Key, Save, X, ShieldCheck } from 'lucide-react';
import pb from '@/lib/pocketbaseClient.js';
import { useAuth } from '@/contexts/AuthContext.jsx';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { PROFILES } from '@/lib/permissions.js';

const EditProfileModal = ({ open, onOpenChange }) => {
  const { currentUser } = useAuth();
  
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });
  
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (open && currentUser) {
      setFormData({
        name: currentUser.name || '',
        email: currentUser.email || '',
        currentPassword: '',
        newPassword: '',
        confirmPassword: ''
      });
      setErrors({});
    }
  }, [open, currentUser]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: null }));
    }
  };

  const validateForm = async () => {
    const newErrors = {};
    
    // Name validation
    if (!formData.name.trim()) {
      newErrors.name = "Nome é obrigatório";
    }

    // Email validation
    const emailRegex = /^\S+@\S+\.\S+$/;
    if (!formData.email.trim()) {
      newErrors.email = "Email é obrigatório";
    } else if (!emailRegex.test(formData.email)) {
      newErrors.email = "Formato de email inválido";
    } else if (formData.email !== currentUser.email) {
      try {
        const existingUsers = await pb.collection('users').getList(1, 1, {
          filter: `email="${formData.email}" && id != "${currentUser.id}"`,
          $autoCancel: false
        });
        
        if (existingUsers.items.length > 0) {
          newErrors.email = "Este email já está em uso por outro usuário";
        }
      } catch (error) {
        console.error("Erro ao verificar email:", error);
      }
    }

    // Current Password validation
    if (!formData.currentPassword) {
      newErrors.currentPassword = "A senha atual é obrigatória para salvar alterações";
    } else {
      try {
        // Verify current password
        await pb.collection('users').authWithPassword(currentUser.email, formData.currentPassword, { $autoCancel: false });
      } catch (error) {
        newErrors.currentPassword = "Senha atual incorreta";
      }
    }

    // New Password validation
    if (formData.newPassword) {
      if (formData.newPassword.length < 8) {
        newErrors.newPassword = "A nova senha deve ter no mínimo 8 caracteres";
      } else if (!/[A-Z]/.test(formData.newPassword)) {
        newErrors.newPassword = "A nova senha deve conter pelo menos uma letra maiúscula";
      } else if (!/[0-9]/.test(formData.newPassword)) {
        newErrors.newPassword = "A nova senha deve conter pelo menos um número";
      }

      if (formData.newPassword !== formData.confirmPassword) {
        newErrors.confirmPassword = "As senhas não coincidem";
      }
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
      const updatePayload = {
        name: formData.name,
        email: formData.email,
      };

      if (formData.newPassword) {
        updatePayload.password = formData.newPassword;
        updatePayload.passwordConfirm = formData.confirmPassword;
        updatePayload.oldPassword = formData.currentPassword;
      }

      await pb.collection('users').update(currentUser.id, updatePayload, { $autoCancel: false });
      
      // Re-authenticate to ensure token is fresh if email/password changed
      if (formData.newPassword || formData.email !== currentUser.email) {
        const authEmail = formData.email;
        const authPassword = formData.newPassword || formData.currentPassword;
        await pb.collection('users').authWithPassword(authEmail, authPassword, { $autoCancel: false });
      }
      
      toast.success('Perfil atualizado com sucesso!');
      onOpenChange(false);
    } catch (error) {
      console.error('Erro ao atualizar perfil:', error);
      toast.error('Erro ao atualizar perfil. Verifique os dados e tente novamente.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(val) => !isSubmitting && onOpenChange(val)}>
      <DialogContent className="max-w-md sm:rounded-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl font-bold">
            <div className="bg-primary/10 p-2 rounded-full">
              <User className="h-5 w-5 text-primary" />
            </div>
            Editar Perfil
          </DialogTitle>
          <DialogDescription>
            Atualize suas informações pessoais e credenciais de acesso.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 mt-4">
          <div className="space-y-2">
            <Label htmlFor="profile-name" className={errors.name ? "text-destructive" : ""}>Nome Completo *</Label>
            <div className="relative">
              <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                id="profile-name"
                name="name"
                value={formData.name}
                onChange={handleChange}
                placeholder="Seu nome"
                className={`pl-9 text-foreground ${errors.name ? "border-destructive focus-visible:ring-destructive" : ""}`}
              />
            </div>
            {errors.name && <p className="text-xs text-destructive">{errors.name}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="profile-email" className={errors.email ? "text-destructive" : ""}>Email *</Label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                id="profile-email"
                name="email"
                type="email"
                value={formData.email}
                onChange={handleChange}
                placeholder="seu@email.com"
                className={`pl-9 text-foreground ${errors.email ? "border-destructive focus-visible:ring-destructive" : ""}`}
              />
            </div>
            {errors.email && <p className="text-xs text-destructive">{errors.email}</p>}
          </div>

          <div className="space-y-2">
            <Label>Perfil de Acesso</Label>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className={
                currentUser?.perfil === PROFILES.ADMIN
                  ? 'bg-primary/15 text-primary border-primary/30'
                  : currentUser?.perfil === PROFILES.COMPRAS
                    ? 'bg-blue-500/15 text-blue-600 border-blue-500/30'
                    : currentUser?.perfil === PROFILES.FINANCEIRO
                      ? 'bg-emerald-500/15 text-emerald-600 border-emerald-500/30'
                      : 'bg-muted text-muted-foreground border-border'
              }>
                <ShieldCheck className="h-3 w-3 mr-1" />
                {currentUser?.perfil || '—'}
              </Badge>
              <span className="text-xs text-muted-foreground">
                Apenas administradores podem alterar perfis (pela aba Usuários).
              </span>
            </div>
          </div>

          <div className="pt-4 border-t mt-4">
            <h4 className="text-sm font-medium text-muted-foreground mb-4">Segurança</h4>
            
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="currentPassword" className={errors.currentPassword ? "text-destructive" : ""}>Senha Atual *</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="currentPassword"
                    name="currentPassword"
                    type="password"
                    value={formData.currentPassword}
                    onChange={handleChange}
                    placeholder="Digite sua senha atual para confirmar"
                    className={`pl-9 text-foreground ${errors.currentPassword ? "border-destructive focus-visible:ring-destructive" : ""}`}
                  />
                </div>
                {errors.currentPassword && <p className="text-xs text-destructive">{errors.currentPassword}</p>}
              </div>

              <div className="space-y-2">
                <Label htmlFor="newPassword" className={errors.newPassword ? "text-destructive" : ""}>Nova Senha (Opcional)</Label>
                <div className="relative">
                  <Key className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="newPassword"
                    name="newPassword"
                    type="password"
                    value={formData.newPassword}
                    onChange={handleChange}
                    placeholder="Deixe em branco para não alterar"
                    className={`pl-9 text-foreground ${errors.newPassword ? "border-destructive focus-visible:ring-destructive" : ""}`}
                  />
                </div>
                {errors.newPassword && <p className="text-xs text-destructive">{errors.newPassword}</p>}
              </div>

              {formData.newPassword && (
                <div className="space-y-2">
                  <Label htmlFor="confirmPassword" className={errors.confirmPassword ? "text-destructive" : ""}>Confirmar Nova Senha *</Label>
                  <div className="relative">
                    <Key className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="confirmPassword"
                      name="confirmPassword"
                      type="password"
                      value={formData.confirmPassword}
                      onChange={handleChange}
                      placeholder="Repita a nova senha"
                      className={`pl-9 text-foreground ${errors.confirmPassword ? "border-destructive focus-visible:ring-destructive" : ""}`}
                    />
                  </div>
                  {errors.confirmPassword && <p className="text-xs text-destructive">{errors.confirmPassword}</p>}
                </div>
              )}
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0 pt-6 border-t mt-6">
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
              <Save className="h-4 w-4 mr-2" />
              {isSubmitting ? 'Salvando...' : 'Salvar Alterações'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default EditProfileModal;