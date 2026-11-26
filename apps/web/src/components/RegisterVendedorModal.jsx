import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { User, Save, X, Phone } from 'lucide-react';
import pb from '@/lib/pocketbaseClient.js';
import { toast } from 'sonner';
import { formatPhone, cleanPhone, isValidPhone } from '@/lib/phoneMask.js';

const RegisterVendedorModal = ({ open, onOpenChange, onSuccess }) => {
  const [nome, setNome] = useState('');
  const [telefone, setTelefone] = useState('');
  const [error, setError] = useState('');
  const [phoneError, setPhoneError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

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
      const digits = cleanPhone(telefone);
      if (digits) data.telefone = formatPhone(telefone);
      const record = await pb.collection('vendedores').create(data, { $autoCancel: false });
      toast.success('Vendedor cadastrado com sucesso!');
      setNome('');
      setTelefone('');
      setError('');
      setPhoneError('');
      onSuccess(record);
      onOpenChange(false);
    } catch (err) {
      console.error('Erro ao cadastrar vendedor:', err);
      toast.error('Erro ao cadastrar vendedor. Tente novamente.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenChange = (isOpen) => {
    if (!isOpen) {
      setNome('');
      setTelefone('');
      setError('');
      setPhoneError('');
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
              <User className="h-5 w-5 text-primary" />
            </div>
            Cadastrar Novo Vendedor
          </DialogTitle>
          <DialogDescription>
            Insira o nome e o telefone do novo vendedor para adicioná-lo ao sistema.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 mt-4">
          <div className="space-y-2">
            <Label htmlFor="vendedor-nome" className={error ? "text-destructive" : ""}>
              Nome do Vendedor *
            </Label>
            <Input
              id="vendedor-nome"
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
            <Label htmlFor="vendedor-telefone" className={phoneError ? "text-destructive" : ""}>
              Telefone (opcional)
            </Label>
            <div className="relative">
              <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                id="vendedor-telefone"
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
              {isSubmitting ? 'Salvando...' : 'Salvar Vendedor'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default RegisterVendedorModal;
