import React, { useState, useEffect, useCallback } from 'react';
import { Helmet } from 'react-helmet';
import pb from '@/lib/pocketbaseClient.js';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import StatusBadge from '@/components/StatusBadge.jsx';
import ConfirmActionDialog from '@/components/ConfirmActionDialog.jsx';
import OrcamentoForm from '@/components/OrcamentoForm.jsx';
import OrcamentoPreview from '@/components/OrcamentoPreview.jsx';
import PriceConsultation from '@/components/PriceConsultation.jsx';
import { Plus, FileText, Eye, Pencil, Trash2, Search, Mail, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { useLogo } from '@/hooks/useLogo.js';
import WhatsAppIcon from '@/components/WhatsAppIcon.jsx';
import {
  generatePdf,
  buildWhatsAppMessage,
  formatWhatsAppNumber,
} from '@/lib/orcamentoPdf.js';

const formatCurrency = (val) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val || 0);

const formatDate = (val) => {
  if (!val) return '—';
  const d = new Date(val.includes('T') ? val : `${val}T00:00:00`);
  if (isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('pt-BR');
};

const generateNumeroOrcamento = (existing) => {
  let max = 0;
  existing.forEach((o) => {
    const m = /ORC-(\d+)/i.exec(o.numero_orcamento || '');
    if (m) max = Math.max(max, parseInt(m[1], 10));
  });
  return `ORC-${String(max + 1).padStart(4, '0')}`;
};

const OrcamentosPage = () => {
  const [view, setView] = useState('list'); // list | form | preview
  const [orcamentos, setOrcamentos] = useState([]);
  const [filtered, setFiltered] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [editing, setEditing] = useState(null);
  const [previewData, setPreviewData] = useState(null);
  const [draftPayload, setDraftPayload] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [whatsappLoadingId, setWhatsappLoadingId] = useState(null);
  const [whatsappVendedorLoadingId, setWhatsappVendedorLoadingId] = useState(null);
  const { logoUrl, empresa } = useLogo();

  const fetchOrcamentos = useCallback(async () => {
    try {
      const records = await pb.collection('orcamentos').getFullList({
        sort: '-created',
        $autoCancel: false,
      });
      setOrcamentos(records);
      setLoading(false);
    } catch (err) {
      console.error('Error fetching orcamentos:', err);
      toast.error('Erro ao carregar orçamentos');
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOrcamentos();
  }, [fetchOrcamentos]);

  useEffect(() => {
    let result = orcamentos;
    if (statusFilter !== 'all') {
      result = result.filter((o) => o.status === statusFilter);
    }
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      result = result.filter(
        (o) =>
          (o.numero_orcamento || '').toLowerCase().includes(q) ||
          (o.cliente_nome || '').toLowerCase().includes(q),
      );
    }
    setFiltered(result);
  }, [orcamentos, statusFilter, searchTerm]);

  const handleNew = () => {
    setEditing(null);
    setDraftPayload(null);
    setPreviewData(null);
    setView('form');
  };

  const handleEdit = (orc) => {
    setEditing(orc);
    setDraftPayload(null);
    setPreviewData(null);
    setView('form');
  };

  const handlePreviewFromForm = (payload) => {
    setDraftPayload(payload);
    setPreviewData(payload);
    setView('preview');
  };

  const handleBackToForm = () => {
    setView('form');
  };

  const persist = async (payload) => {
    setSaving(true);
    try {
      if (editing) {
        await pb.collection('orcamentos').update(editing.id, payload, { $autoCancel: false });
        toast.success('Orçamento atualizado com sucesso');
      } else {
        await pb.collection('orcamentos').create(payload, { $autoCancel: false });
        toast.success('Orçamento salvo com sucesso');
      }
      await fetchOrcamentos();
      setView('list');
      setEditing(null);
      setDraftPayload(null);
      setPreviewData(null);
    } catch (err) {
      console.error('Error saving orcamento:', err);
      toast.error(err?.message || 'Erro ao salvar orçamento');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveFromForm = (payload) => {
    const finalPayload = payload.numero_orcamento
      ? payload
      : { ...payload, numero_orcamento: generateNumeroOrcamento(orcamentos) };
    persist(finalPayload);
  };

  const handleSaveFromPreview = () => {
    if (!draftPayload) return;
    const finalPayload = draftPayload.numero_orcamento
      ? draftPayload
      : { ...draftPayload, numero_orcamento: generateNumeroOrcamento(orcamentos) };
    persist(finalPayload);
  };

  const handlePreviewSaved = (updatedData) => {
    // Após envio por email, marca status Enviado e persiste
    setDraftPayload(updatedData);
    if (editing) {
      pb.collection('orcamentos')
        .update(editing.id, { status: 'Enviado' }, { $autoCancel: false })
        .then(() => fetchOrcamentos())
        .catch((err) => console.error('update status failed', err));
    }
  };

  const handleWhatsApp = async (orc) => {
    if (whatsappLoadingId) return;
    // Sem telefone direto nem cliente vinculado — não há como enviar.
    if (!orc.telefone_whatsapp && !orc.cliente_id) {
      toast.error('Não há telefone para envio. Informe um telefone direto no orçamento ou vincule um cliente com telefone.');
      return;
    }
    setWhatsappLoadingId(orc.id);
    try {
      // Prioriza o telefone direto salvo no orçamento; senão busca o telefone do cliente.
      let numero = formatWhatsAppNumber(orc.telefone_whatsapp);
      if (!numero && orc.cliente_id) {
        const cliente = await pb.collection('clientes').getOne(orc.cliente_id, { $autoCancel: false });
        numero = formatWhatsAppNumber(cliente?.telefone);
      }
      if (!numero) {
        toast.error('Não há telefone válido para envio. Informe um telefone direto no orçamento ou atualize o cadastro do cliente.');
        return;
      }

      // Gera o PDF para o usuário anexar manualmente no WhatsApp.
      const previewPayload = {
        numero_orcamento: orc.numero_orcamento,
        cliente_id: orc.cliente_id,
        cliente_nome: orc.cliente_nome,
        cliente_email: orc.cliente_email,
        itens: orc.itens,
        condicoes_pagamento: orc.condicoes_pagamento,
        observacoes: orc.observacoes,
        desconto: orc.desconto,
        total: orc.total,
        validade: orc.validade,
        data_orcamento: orc.data_orcamento,
        telefone_whatsapp: orc.telefone_whatsapp,
        status: orc.status,
      };
      try {
        await generatePdf(previewPayload, empresa, logoUrl);
      } catch (e) {
        console.error('Falha ao gerar PDF para WhatsApp:', e);
      }

      const mensagem = buildWhatsAppMessage(previewPayload, empresa);
      const url = `https://wa.me/${numero}?text=${encodeURIComponent(mensagem)}`;
      window.open(url, '_blank', 'noopener,noreferrer');
      toast.success('Abrindo o WhatsApp com a mensagem pronta. Anexe o PDF baixado na conversa.');
    } catch (err) {
      console.error('Erro ao enviar pelo WhatsApp:', err);
      toast.error('Não foi possível abrir o WhatsApp. Verifique o telefone do cliente.');
    } finally {
      setWhatsappLoadingId(null);
    }
  };

  const handleWhatsAppVendedor = async (orc) => {
    if (whatsappVendedorLoadingId) return;
    if (!orc.vendedor_id) {
      toast.error('Nenhum vendedor vinculado a este orçamento. Edite o orçamento e selecione um vendedor para enviar pelo WhatsApp.');
      return;
    }
    setWhatsappVendedorLoadingId(orc.id);
    try {
      const vendedor = await pb.collection('vendedores').getOne(orc.vendedor_id, { $autoCancel: false });
      const numero = formatWhatsAppNumber(vendedor?.telefone);
      if (!numero) {
        toast.error(`O vendedor "${vendedor?.nome || orc.vendedor_nome || ''}" não possui um telefone válido cadastrado. Atualize o cadastro do vendedor para enviar pelo WhatsApp.`);
        return;
      }
      const previewPayload = {
        numero_orcamento: orc.numero_orcamento,
        cliente_id: orc.cliente_id,
        cliente_nome: orc.cliente_nome,
        cliente_email: orc.cliente_email,
        vendedor_id: orc.vendedor_id,
        vendedor_nome: orc.vendedor_nome,
        itens: orc.itens,
        condicoes_pagamento: orc.condicoes_pagamento,
        observacoes: orc.observacoes,
        desconto: orc.desconto,
        total: orc.total,
        validade: orc.validade,
        data_orcamento: orc.data_orcamento,
        telefone_whatsapp: orc.telefone_whatsapp,
        status: orc.status,
      };
      try {
        await generatePdf(previewPayload, empresa, logoUrl);
      } catch (e) {
        console.error('Falha ao gerar PDF para WhatsApp:', e);
      }
      const mensagem = buildWhatsAppMessage(previewPayload, empresa, { destinatario: 'vendedor' });
      const url = `https://wa.me/${numero}?text=${encodeURIComponent(mensagem)}`;
      window.open(url, '_blank', 'noopener,noreferrer');
      toast.success(`Abrindo o WhatsApp para o vendedor ${vendedor.nome}. Anexe o PDF baixado na conversa.`);
    } catch (err) {
      console.error('Erro ao enviar pelo WhatsApp (vendedor):', err);
      toast.error('Não foi possível abrir o WhatsApp. Verifique o cadastro do vendedor.');
    } finally {
      setWhatsappVendedorLoadingId(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await pb.collection('orcamentos').delete(deleteTarget.id, { $autoCancel: false });
      toast.success('Orçamento excluído');
      fetchOrcamentos();
    } catch (err) {
      console.error(err);
      toast.error('Erro ao excluir orçamento');
    } finally {
      setDeleteTarget(null);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-muted/30">
        <div className="container mx-auto px-4 py-8">
          <Skeleton className="h-10 w-48 mb-8" />
          <Skeleton className="h-96" />
        </div>
      </div>
    );
  }

  if (view === 'form') {
    return (
      <>
        <Helmet>
          <title>Orçamentos - Placetech</title>
          <meta name="description" content="Crie e gerencie propostas comerciais com IA." />
        </Helmet>
        <div className="min-h-screen bg-muted/30">
          <div className="container mx-auto px-4 py-8 max-w-6xl">
            <OrcamentoForm
              initialData={editing || draftPayload}
              onSave={handleSaveFromForm}
              onPreview={handlePreviewFromForm}
              onCancel={() => setView('list')}
              saving={saving}
            />
          </div>
        </div>
      </>
    );
  }

  if (view === 'preview' && previewData) {
    return (
      <>
        <Helmet>
          <title>Pré-visualização - Orçamento {previewData.numero_orcamento}</title>
          <meta name="description" content="Pré-visualização da proposta comercial." />
        </Helmet>
        <div className="min-h-screen bg-muted/30">
          <div className="container mx-auto px-4 py-8 max-w-5xl">
            <OrcamentoPreview
              data={previewData}
              onBack={handleBackToForm}
              onSave={handleSaveFromPreview}
              onSaved={handlePreviewSaved}
              saving={saving}
            />
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <Helmet>
        <title>Orçamentos - Placetech</title>
        <meta name="description" content="Gerencie propostas comerciais geradas com IA." />
      </Helmet>

      <div className="min-h-screen bg-muted/30">
        <div className="container mx-auto px-4 py-8">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-8 gap-4">
            <div>
              <h1 className="text-3xl font-bold text-foreground">Orçamentos</h1>
              <p className="text-muted-foreground mt-1">Crie propostas comerciais com IA, áudio ou texto.</p>
            </div>
            <Button onClick={handleNew} className="shadow-sm gap-2 bg-primary hover:bg-primary/90">
              <Plus className="h-4 w-4" />
              Novo Orçamento
            </Button>
          </div>

          <div className="mb-6">
            <PriceConsultation />
          </div>

          <Card className="shadow-sm">
            <CardHeader className="border-b bg-muted/20">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <CardTitle className="text-xl">Lista de Orçamentos</CardTitle>
                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="relative w-full sm:w-64 md:w-80">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      type="text"
                      placeholder="Pesquisar por número ou cliente..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="pl-9 bg-background"
                    />
                  </div>
                  <Select value={statusFilter} onValueChange={setStatusFilter}>
                    <SelectTrigger className="w-full sm:w-48 bg-background">
                      <SelectValue placeholder="Filtrar por status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Todos os Status</SelectItem>
                      <SelectItem value="Rascunho">Rascunho</SelectItem>
                      <SelectItem value="Enviado">Enviado</SelectItem>
                      <SelectItem value="Aprovado">Aprovado</SelectItem>
                      <SelectItem value="Recusado">Recusado</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {filtered.length === 0 ? (
                <div className="text-center py-16">
                  <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mx-auto mb-4">
                    <FileText className="h-8 w-8 text-muted-foreground" />
                  </div>
                  <h3 className="text-lg font-medium text-foreground mb-1">Nenhum orçamento encontrado</h3>
                  <p className="text-muted-foreground">Crie seu primeiro orçamento com IA.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="hover:bg-transparent">
                        <TableHead className="pl-6">Número</TableHead>
                        <TableHead>Cliente</TableHead>
                        <TableHead>Vendedor</TableHead>
                        <TableHead>Data</TableHead>
                        <TableHead>Validade</TableHead>
                        <TableHead className="text-right">Total</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right pr-6">Ações</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filtered.map((orc) => (
                        <TableRow key={orc.id} className="transition-colors hover:bg-muted/40">
                          <TableCell className="pl-6 font-medium text-foreground">{orc.numero_orcamento}</TableCell>
                          <TableCell className="text-foreground">{orc.cliente_nome || 'Não informado'}</TableCell>
                          <TableCell className="text-muted-foreground">{orc.vendedor_nome || '—'}</TableCell>
                          <TableCell className="text-muted-foreground">{formatDate(orc.data_orcamento)}</TableCell>
                          <TableCell className="text-muted-foreground">{formatDate(orc.validade)}</TableCell>
                          <TableCell className="text-right font-bold tabular-nums-custom text-primary pr-4">
                            {formatCurrency(orc.total)}
                          </TableCell>
                          <TableCell>
                            <StatusBadge status={orc.status} type="orcamento" />
                          </TableCell>
                          <TableCell className="text-right pr-6 whitespace-nowrap">
                            <div className="flex justify-end gap-1">
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleWhatsApp(orc)}
                                disabled={(!orc.cliente_id && !orc.telefone_whatsapp) || whatsappLoadingId === orc.id}
                                className="h-8 w-8 text-green-600 hover:text-green-700 hover:bg-green-100 btn-action"
                                title={
                                  !orc.cliente_id && !orc.telefone_whatsapp
                                    ? 'Sem telefone para envio pelo WhatsApp'
                                    : 'Enviar pelo WhatsApp (cliente/telefone informado)'
                                }
                              >
                                {whatsappLoadingId === orc.id ? (
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                  <WhatsAppIcon className="h-4 w-4" />
                                )}
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleWhatsAppVendedor(orc)}
                                disabled={!orc.vendedor_id || whatsappVendedorLoadingId === orc.id}
                                className="h-8 w-8 text-blue-600 hover:text-blue-800 hover:bg-blue-100 btn-action"
                                title={
                                  !orc.vendedor_id
                                    ? 'Nenhum vendedor vinculado'
                                    : 'Enviar pelo WhatsApp para o vendedor cadastrado'
                                }
                              >
                                {whatsappVendedorLoadingId === orc.id ? (
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                  <WhatsAppIcon className="h-4 w-4" />
                                )}
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => {
                                  setEditing(orc);
                                  setPreviewData({
                                    numero_orcamento: orc.numero_orcamento,
                                    cliente_id: orc.cliente_id,
                                    cliente_nome: orc.cliente_nome,
                                    cliente_email: orc.cliente_email,
                                    vendedor_id: orc.vendedor_id,
                                    vendedor_nome: orc.vendedor_nome,
                                    itens: orc.itens,
                                    condicoes_pagamento: orc.condicoes_pagamento,
                                    observacoes: orc.observacoes,
                                    desconto: orc.desconto,
                                    total: orc.total,
                                    validade: orc.validade,
                                    data_orcamento: orc.data_orcamento,
                                    telefone_whatsapp: orc.telefone_whatsapp,
                                    status: orc.status,
                                  });
                                  setDraftPayload(null);
                                  setView('preview');
                                }}
                                className="h-8 w-8 text-blue-600 hover:text-blue-800 hover:bg-blue-100 btn-action"
                                title="Visualizar"
                              >
                                <Eye className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleEdit(orc)}
                                className="h-8 w-8 text-orange-600 hover:text-orange-800 hover:bg-orange-100 btn-action"
                                title="Editar"
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => setDeleteTarget(orc)}
                                className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10 btn-action"
                                title="Excluir"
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
        </div>
      </div>

      <ConfirmActionDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Excluir Orçamento"
        message={`Tem certeza que deseja excluir o orçamento #${deleteTarget?.numero_orcamento}? Esta ação não pode ser desfeita.`}
        confirmText="Excluir"
        cancelText="Cancelar"
        onConfirm={confirmDelete}
        isDestructive={true}
      />
    </>
  );
};

export default OrcamentosPage;
