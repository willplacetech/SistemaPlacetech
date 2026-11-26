import React, { useState, useEffect, useCallback } from 'react';
import { Helmet } from 'react-helmet';
import { UserPlus, Users, Edit2, Trash2, ShieldCheck, Mail, Save, X } from 'lucide-react';
import pb from '@/lib/pocketbaseClient.js';
import { useAuth } from '@/contexts/AuthContext.jsx';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from '@/components/ui/select';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { toast } from 'sonner';
import RegisterUserModal from '@/components/RegisterUserModal.jsx';
import { PROFILES } from '@/lib/permissions.js';

const perfilBadgeClass = (perfil) => {
  switch (perfil) {
    case PROFILES.ADMIN:
      return 'bg-primary/15 text-primary border-primary/30';
    case PROFILES.COMPRAS:
      return 'bg-blue-500/15 text-blue-600 border-blue-500/30';
    case PROFILES.FINANCEIRO:
      return 'bg-emerald-500/15 text-emerald-600 border-emerald-500/30';
    default:
      return 'bg-muted text-muted-foreground border-border';
  }
};

const UsuariosPage = () => {
  const { currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isRegisterOpen, setIsRegisterOpen] = useState(false);
  const [editUser, setEditUser] = useState(null);
  const [editForm, setEditForm] = useState({ name: '', perfil: PROFILES.COMPRAS });
  const [editErrors, setEditErrors] = useState({});
  const [isSaving, setIsSaving] = useState(false);
  const [deleteUser, setDeleteUser] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const list = await pb.collection('users').getFullList({ sort: 'created', $autoCancel: false });
      setUsers(list);
    } catch (error) {
      console.error('Erro ao carregar usuários:', error);
      toast.error('Erro ao carregar usuários.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const openEdit = (user) => {
    setEditUser(user);
    setEditForm({ name: user.name || '', perfil: user.perfil || PROFILES.COMPRAS });
    setEditErrors({});
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    const newErrors = {};
    if (!editForm.name.trim()) newErrors.name = 'Nome é obrigatório';
    if (!editForm.perfil) newErrors.perfil = 'Selecione um perfil';
    setEditErrors(newErrors);
    if (Object.keys(newErrors).length > 0) return;

    setIsSaving(true);
    try {
      const updated = await pb.collection('users').update(editUser.id, {
        name: editForm.name.trim(),
        perfil: editForm.perfil,
      }, { $autoCancel: false });
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
      toast.success('Usuário atualizado com sucesso!');
      setEditUser(null);
    } catch (error) {
      console.error('Erro ao atualizar usuário:', error);
      toast.error('Erro ao atualizar usuário.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteUser) return;
    setIsDeleting(true);
    try {
      await pb.collection('users').delete(deleteUser.id, { $autoCancel: false });
      setUsers((prev) => prev.filter((u) => u.id !== deleteUser.id));
      toast.success('Usuário removido com sucesso!');
      setDeleteUser(null);
    } catch (error) {
      console.error('Erro ao remover usuário:', error);
      toast.error('Erro ao remover usuário.');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="container mx-auto px-4 py-6 max-w-6xl">
      <Helmet>
        <title>Usuários | Placetech</title>
        <meta name="description" content="Gerenciamento de usuários e perfis de acesso do sistema Placetech." />
      </Helmet>

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <div className="bg-primary/10 p-3 rounded-xl">
            <Users className="h-6 w-6 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-foreground">Usuários</h1>
            <p className="text-sm text-muted-foreground">Gerencie usuários e seus perfis de acesso</p>
          </div>
        </div>
        <Button onClick={() => setIsRegisterOpen(true)} className="btn-action">
          <UserPlus className="h-4 w-4 mr-2" />
          Novo Usuário
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary" />
            Perfis de Acesso
          </CardTitle>
          <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
            <Badge variant="outline" className={perfilBadgeClass(PROFILES.ADMIN)}>Administrador — acesso total</Badge>
            <Badge variant="outline" className={perfilBadgeClass(PROFILES.COMPRAS)}>Compras — Pedidos e Compras</Badge>
            <Badge variant="outline" className={perfilBadgeClass(PROFILES.FINANCEIRO)}>Financeiro — Faturamento e Contas</Badge>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin" />
            </div>
          ) : users.length === 0 ? (
            <p className="text-center text-muted-foreground py-12">Nenhum usuário encontrado.</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nome</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Perfil</TableHead>
                    <TableHead className="text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {users.map((u) => (
                    <TableRow key={u.id}>
                      <TableCell className="font-medium">
                        <div className="flex items-center gap-2">
                          {u.name || '—'}
                          {u.id === currentUser?.id && (
                            <Badge variant="secondary" className="text-[10px]">Você</Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <Mail className="h-3.5 w-3.5" />
                          {u.email}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={perfilBadgeClass(u.perfil)}>
                          {u.perfil || '—'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => openEdit(u)}
                            aria-label="Editar usuário"
                          >
                            <Edit2 className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setDeleteUser(u)}
                            disabled={u.id === currentUser?.id}
                            aria-label="Remover usuário"
                            className="text-destructive hover:text-destructive"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <RegisterUserModal open={isRegisterOpen} onOpenChange={(v) => { setIsRegisterOpen(v); if (v) loadUsers(); }} onCreated={loadUsers} />

      {/* Editar usuário */}
      <Dialog open={!!editUser} onOpenChange={(v) => !isSaving && !v && setEditUser(null)}>
        <DialogContent className="max-w-md sm:rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-xl font-bold">
              <div className="bg-primary/10 p-2 rounded-full">
                <Edit2 className="h-5 w-5 text-primary" />
              </div>
              Editar Usuário
            </DialogTitle>
            <DialogDescription>
              Altere o nome e o perfil de acesso de {editUser?.email}.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleEditSubmit} className="space-y-4 mt-4">
            <div className="space-y-2">
              <Label htmlFor="edit-name" className={editErrors.name ? 'text-destructive' : ''}>Nome Completo *</Label>
              <Input
                id="edit-name"
                value={editForm.name}
                onChange={(e) => setEditForm((p) => ({ ...p, name: e.target.value }))}
                className={editErrors.name ? 'border-destructive focus-visible:ring-destructive' : ''}
              />
              {editErrors.name && <p className="text-xs text-destructive">{editErrors.name}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-perfil" className={editErrors.perfil ? 'text-destructive' : ''}>Perfil de Acesso *</Label>
              <Select
                value={editForm.perfil}
                onValueChange={(v) => setEditForm((p) => ({ ...p, perfil: v }))}
              >
                <SelectTrigger id="edit-perfil" className={editErrors.perfil ? 'border-destructive focus-visible:ring-destructive' : ''}>
                  <SelectValue placeholder="Selecione um perfil" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={PROFILES.ADMIN}>Administrador — acesso total</SelectItem>
                  <SelectItem value={PROFILES.COMPRAS}>Compras — Pedidos e Compras</SelectItem>
                  <SelectItem value={PROFILES.FINANCEIRO}>Financeiro — Faturamento e Contas</SelectItem>
                </SelectContent>
              </Select>
              {editErrors.perfil && <p className="text-xs text-destructive">{editErrors.perfil}</p>}
            </div>

            <DialogFooter className="gap-2 sm:gap-0 pt-4 border-t mt-6">
              <Button type="button" variant="outline" onClick={() => setEditUser(null)} disabled={isSaving} className="w-full sm:w-auto">
                <X className="h-4 w-4 mr-2" />
                Cancelar
              </Button>
              <Button type="submit" disabled={isSaving} className="w-full sm:w-auto">
                <Save className="h-4 w-4 mr-2" />
                {isSaving ? 'Salvando...' : 'Salvar Alterações'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Confirmar exclusão */}
      <AlertDialog open={!!deleteUser} onOpenChange={(v) => !isDeleting && !v && setDeleteUser(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remover usuário?</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja remover <strong>{deleteUser?.name || deleteUser?.email}</strong>?
              Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={isDeleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isDeleting ? 'Removendo...' : 'Remover'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default UsuariosPage;
