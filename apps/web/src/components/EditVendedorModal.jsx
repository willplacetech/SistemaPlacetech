import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Edit2, Save, X, Phone, User } from 'lucide-react';
import pb from '@/lib/pocketbaseClient.js';
import { toast } from 'sonner';
import { formatPhone, isValidPhone } from '@/lib/phoneMask.js';

const EditVendedorModal = ({ vendedor, open, onOpenChange, onSaved }) => {
  const [nome, setNome] = useState('');
  const [telefone, setTelefone] = useState('');
  const [error, setError] = useState('');
  const [phoneError, setPhoneError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (vendedor) {
      setNome(vendedor.nome || '');
      setTelefone(vendedor.telefone || '');
      setError('');
      setPhoneError('');
    }
  }, [vendedor]);

  const handleSubmit = async (e) => {
    e.preventDefault();

    const newErrors = {};
    if (!nome.trim()) newErrors.nome = 'O nome do vendedor é obrigatório.';
    if (telefone.trim() && !isValidPhone(telefone)) {
      newErrors.telefone = 'Telefone inválido. Use o formato (DD) NNNNN-NNNN.';
    }
    setError(newErrors.nome || '');
    setPhoneError(newErrors.telefone || '');
    if (Object.keys(newErrors).length > 0) return;

    setIsSubmitting(true);
    try {
      const data = { nome: nome.trim() };
      const digits = (telefone || '').replace(/\D/g, '');
      data.telefone = digits ? formatPhone(telefone) : '';
      const updated = await pb.collection('vendedores').update(vendedor.id, data, { $autoCancel: false });
      toast.success('Vendedor atualizado com sucesso!');
      onSaved(updated);
      onOpenChange(false);
    } catch (err) {
      console.error('Erro ao atualizar vendedor:', err);
      toast.error('Erro ao atualizar vendedor. Tente novamente.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenChange = (isOpen) => {
    if (!isSubmitting) onOpenChange(isOpen);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-md sm:rounded-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl font-bold">
            <div className="bg-primary/10 p-2 rounded-full">
              <Edit2 className="h-5 w-5 text-primary" />
            </div>
            Editar Vendedor
          </DialogTitle>
          <DialogDescription>
            Altere o nome e o telefone do vendedor quando necessário.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 mt-4">
          <div className="space-y-2">
            <Label htmlFor="edit-vendedor-nome" className={error ? "text-destructive" : ""}>
              Nome do Vendedor *
            </Label>
            <Input
              id="edit-vendedor-nome"
              value={nome}
              onChange={(e) => {
                setNome(e.target.value);
                if (error) setError('');
              }}
              placeholder="Ex: Carlos Silva"
              className={error ? "border-destructive focus-visible:ring-destructive text-foreground" : "text-foreground"}
              autoFocus
            />
            {error && <p className="text-xs text-destructive">{error}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="edit-vendedor-telefone" className={phoneError ? "text-destructive" : ""}>
              Telefone (opcional)
            </Label>
            <div className="relative">
              <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                id="edit-vendedor-telefone"
                value={telefone}
                onChange={(e) => {
                  setTelefone(formatPhone(e.target.value));
                  if (phoneError) setPhoneError('');
                }}
                placeholder="(11) 91234-5678"
                inputMode="tel"
                className={`pl-9 text-foreground ${phoneError ? "border-destructive focus-visible:ring-destructive" : ""}`}
              />
            </div>
            {phoneError && <p className="text-xs text-destructive">{phoneError}</p>}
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
              {isSubmitting ? 'Salvando...' : 'Salvar Alterações'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default EditVendedorModal;
