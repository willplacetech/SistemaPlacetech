import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { ArrowLeft, FileText, Mail, Loader2, Save } from 'lucide-react';
import { toast } from 'sonner';
import pb from '@/lib/pocketbaseClient.js';
import { useLogo } from '@/hooks/useLogo.js';
import WhatsAppIcon from '@/components/WhatsAppIcon.jsx';
import {
  formatCurrency,
  formatDate,
  buildEndereco,
  buildEmailHtml,
  generatePdf,
  buildWhatsAppMessage,
  formatWhatsAppNumber,
} from '@/lib/orcamentoPdf.js';

const OrcamentoPreview = ({ data, onBack, onSave, onSaved, saving }) => {
  const [sending, setSending] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [whatsappSending, setWhatsappSending] = useState(false);
  const [whatsappVendedorSending, setWhatsappVendedorSending] = useState(false);
  const { logoUrl, empresa, nomeEmpresa } = useLogo();

  const subtotal = (data.itens || []).reduce(
    (s, i) => s + (Number(i.quantidade) || 0) * (Number(i.valor_unitario) || 0),
    0,
  );
  const total = Math.max(0, subtotal - (Number(data.desconto) || 0));

  const handlePdf = async () => {
    setGenerating(true);
    try {
      await generatePdf(data, empresa, logoUrl);
      toast.success('PDF gerado com sucesso');
    } catch (err) {
      console.error(err);
      toast.error('Erro ao gerar PDF');
    } finally {
      setGenerating(false);
    }
  };

  const handleEmail = async () => {
    if (!data.cliente_email) {
      toast.error('Este cliente não possui email cadastrado.');
      return;
    }
    setSending(true);
    try {
      // No email o logo precisa de uma URL absoluta para renderizar no cliente.
      const absoluteLogo = logoUrl
        ? new URL(logoUrl, window.location.origin).href
        : null;
      await pb.send('/api/orcamentos/send-email', {
        method: 'POST',
        body: {
          to: data.cliente_email,
          subject: `Proposta Comercial ${data.numero_orcamento || ''} - ${nomeEmpresa}`.replace('  ', ' '),
          html: buildEmailHtml(data, empresa, absoluteLogo),
        },
      });
      toast.success(`Proposta enviada para ${data.cliente_email}`);
      onSaved?.({ ...data, status: 'Enviado' });
    } catch (err) {
      console.error('email send error:', err);
      toast.error(err?.message || 'Falha ao enviar email.');
    } finally {
      setSending(false);
    }
  };

  const handleWhatsApp = async () => {
    if (whatsappSending) return;
    setWhatsappSending(true);
    try {
      // Prioriza o telefone direto informado no orçamento; senão usa o telefone do cliente.
      let numero = formatWhatsAppNumber(data.telefone_whatsapp);
      let origem = 'direto';
      if (!numero && data.cliente_id) {
        const cliente = await pb.collection('clientes').getOne(data.cliente_id, { $autoCancel: false });
        numero = formatWhatsAppNumber(cliente?.telefone);
        origem = 'cliente';
      }
      if (!numero) {
        toast.error('Não há telefone para envio. Informe um telefone direto no orçamento ou vincule um cliente com telefone cadastrado.');
        return;
      }
      // Gera o PDF para o usuário anexar manualmente na conversa.
      try {
        await generatePdf(data, empresa, logoUrl);
      } catch (e) {
        console.error('Falha ao gerar PDF para WhatsApp:', e);
      }
      const mensagem = buildWhatsAppMessage(data, empresa);
      const url = `https://wa.me/${numero}?text=${encodeURIComponent(mensagem)}`;
      window.open(url, '_blank', 'noopener,noreferrer');
      toast.success('Abrindo o WhatsApp com a mensagem pronta. Anexe o PDF baixado na conversa.');
      onSaved?.({ ...data, status: 'Enviado' });
    } catch (err) {
      console.error('Erro ao enviar pelo WhatsApp:', err);
      toast.error('Não foi possível abrir o WhatsApp. Verifique o telefone do cliente.');
    } finally {
      setWhatsappSending(false);
    }
  };

  const handleWhatsAppVendedor = async () => {
    if (whatsappVendedorSending) return;
    if (!data.vendedor_id) {
      toast.error('Nenhum vendedor vinculado a este orçamento. Selecione um vendedor no formulário para enviar pelo WhatsApp.');
      return;
    }
    setWhatsappVendedorSending(true);
    try {
      const vendedor = await pb.collection('vendedores').getOne(data.vendedor_id, { $autoCancel: false });
      const numero = formatWhatsAppNumber(vendedor?.telefone);
      if (!numero) {
        toast.error(`O vendedor "${vendedor?.nome || data.vendedor_nome || ''}" não possui um telefone válido cadastrado. Atualize o cadastro do vendedor para enviar pelo WhatsApp.`);
        return;
      }
      let pdfOk = true;
      try {
        await generatePdf(data, empresa, logoUrl);
      } catch (e) {
        pdfOk = false;
        console.error('Falha ao gerar PDF para WhatsApp:', e);
      }
      const mensagem = buildWhatsAppMessage(data, empresa, { destinatario: 'vendedor' });
      const url = `https://wa.me/${numero}?text=${encodeURIComponent(mensagem)}`;
      window.open(url, '_blank', 'noopener,noreferrer');
      toast.success(
        pdfOk
          ? `Abrindo o WhatsApp para o vendedor ${vendedor.nome}. Anexe o PDF baixado na conversa.`
          : `Abrindo o WhatsApp para o vendedor ${vendedor.nome}. Não foi possível gerar o PDF automaticamente — envie a mensagem e gere o PDF manualmente se necessário.`,
      );
      onSaved?.({ ...data, status: 'Enviado' });
    } catch (err) {
      console.error('Erro ao enviar pelo WhatsApp (vendedor):', err);
      toast.error('Não foi possível abrir o WhatsApp. Verifique o cadastro do vendedor.');
    } finally {
      setWhatsappVendedorSending(false);
    }
  };

  const razao = empresa?.razao_social || '';
  const cnpj = empresa?.cnpj || '';
  const ie = empresa?.inscricao_estadual || '';
  const endereco = buildEndereco(empresa);
  const telefone = empresa?.telefone || '';
  const emailEmpresa = empresa?.email_empresa || '';
  const site = empresa?.site || '';

  const dadosLinha = [
    razao && razao !== nomeEmpresa ? razao : null,
    cnpj ? `CNPJ: ${cnpj}` : null,
    ie ? `IE: ${ie}` : null,
  ].filter(Boolean).join(' · ');

  const contatoLinha = [
    endereco || null,
    telefone || null,
    emailEmpresa || null,
    site || null,
  ].filter(Boolean).join(' · ');

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="icon" onClick={onBack} title="Voltar">
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h2 className="text-2xl font-bold text-foreground">Pré-visualização da Proposta</h2>
            <p className="text-muted-foreground text-sm mt-0.5">Revise antes de salvar ou enviar.</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={handlePdf} disabled={generating} className="gap-2">
            {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
            Gerar PDF
          </Button>
          <Button
            variant="secondary"
            onClick={handleEmail}
            disabled={sending || !data.cliente_email}
            className="gap-2"
            title={data.cliente_email ? 'Enviar por email' : 'Cliente sem email'}
          >
            {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
            Enviar por Email
          </Button>
          <Button
            variant="secondary"
            onClick={handleWhatsApp}
            disabled={whatsappSending || (!data.cliente_id && !data.telefone_whatsapp)}
            className="gap-2 bg-green-600 hover:bg-green-700 text-white"
            title={data.telefone_whatsapp || data.cliente_id ? 'Enviar pelo WhatsApp (cliente/telefone informado)' : 'Sem telefone para envio'}
          >
            {whatsappSending ? <Loader2 className="h-4 w-4 animate-spin" /> : <WhatsAppIcon className="h-4 w-4" />}
            WhatsApp Cliente
          </Button>
          <Button
            variant="secondary"
            onClick={handleWhatsAppVendedor}
            disabled={whatsappVendedorSending || !data.vendedor_id}
            className="gap-2 bg-blue-600 hover:bg-blue-700 text-white"
            title={data.vendedor_id ? 'Enviar pelo WhatsApp para o vendedor cadastrado' : 'Nenhum vendedor vinculado'}
          >
            {whatsappVendedorSending ? <Loader2 className="h-4 w-4 animate-spin" /> : <WhatsAppIcon className="h-4 w-4" />}
            WhatsApp Vendedor
          </Button>
          <Button onClick={onSave} disabled={saving} className="gap-2 bg-primary hover:bg-primary/90">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Salvar
          </Button>
        </div>
      </div>

      {!data.cliente_email && !data.telefone_whatsapp && (
        <div className="rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-sm px-4 py-3">
          {data.cliente_nome
            ? 'Este cliente não possui email cadastrado — o envio por email está indisponível. Você ainda pode salvar e gerar o PDF. Para enviar pelo WhatsApp, informe um telefone direto no orçamento ou vincule um cliente com telefone.'
            : 'Nenhum cliente vinculado e nenhum telefone direto informado — envio por email e WhatsApp está indisponível. Você ainda pode salvar e gerar o PDF. Para o WhatsApp, informe um telefone direto no formulário.'}
        </div>
      )}
      {data.cliente_email && !data.telefone_whatsapp && !data.cliente_id && (
        <div className="rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-sm px-4 py-3">
          O envio por WhatsApp precisa de um telefone. Informe um telefone direto no orçamento ou vincule um cliente com telefone cadastrado.
        </div>
      )}

      {/* Proposta formatada */}
      <div className="bg-card border border-border rounded-2xl shadow-sm overflow-hidden">
        {/* Cabeçalho profissional com logotipo + dados da empresa */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b-[3px] border-primary px-8 py-6">
          <div className="flex items-center gap-4">
            {logoUrl ? (
              <img
                src={logoUrl}
                alt={nomeEmpresa}
                className="max-h-16 max-w-[200px] object-contain"
              />
            ) : (
              <div className="w-12 h-12 bg-primary rounded-lg flex items-center justify-center shrink-0">
                <span className="text-primary-foreground font-bold text-2xl">{nomeEmpresa.charAt(0)}</span>
              </div>
            )}
            <div className="min-w-0">
              <div className="text-2xl font-bold text-foreground leading-tight">{nomeEmpresa}</div>
              {dadosLinha && <div className="text-xs text-muted-foreground mt-1">{dadosLinha}</div>}
              {contatoLinha && <div className="text-xs text-muted-foreground mt-0.5">{contatoLinha}</div>}
            </div>
          </div>
          <div className="text-right text-sm text-muted-foreground shrink-0">
            <div className="font-semibold text-foreground">Orçamento {data.numero_orcamento || 'A ser gerado'}</div>
            <div>{formatDate(data.data_orcamento)}</div>
          </div>
        </div>

        <div className="px-8 py-6 space-y-6">
          <div>
            <h3 className="text-lg font-semibold text-foreground mb-2">Proposta Comercial</h3>
            <div className="bg-muted/40 rounded-lg px-4 py-3 text-sm space-y-1">
              <div><span className="text-muted-foreground">Cliente: </span><span className="font-medium text-foreground">{data.cliente_nome || 'Não informado'}</span></div>
              {data.cliente_email && <div><span className="text-muted-foreground">Email: </span>{data.cliente_email}</div>}
              {data.vendedor_nome && <div><span className="text-muted-foreground">Vendedor: </span><span className="font-medium text-foreground">{data.vendedor_nome}</span></div>}
              <div><span className="text-muted-foreground">Validade: </span>{formatDate(data.validade)}</div>
            </div>
          </div>

          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-muted/60 text-left">
                  <th className="px-4 py-2 font-semibold">Item</th>
                  <th className="px-4 py-2 font-semibold text-center">Qtd</th>
                  <th className="px-4 py-2 font-semibold text-right">Valor Unit.</th>
                  <th className="px-4 py-2 font-semibold text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {(data.itens || []).map((item, idx) => (
                  <tr key={idx} className={idx % 2 === 1 ? 'bg-muted/20' : ''}>
                    <td className="px-4 py-2">{item.produto}</td>
                    <td className="px-4 py-2 text-center">{item.quantidade}</td>
                    <td className="px-4 py-2 text-right tabular-nums-custom">{formatCurrency(item.valor_unitario)}</td>
                    <td className="px-4 py-2 text-right tabular-nums-custom font-medium">
                      {formatCurrency((Number(item.quantidade) || 0) * (Number(item.valor_unitario) || 0))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-col items-end gap-1 text-sm">
            <div className="flex gap-8"><span className="text-muted-foreground">Subtotal:</span><span className="font-medium tabular-nums-custom w-32 text-right">{formatCurrency(subtotal)}</span></div>
            {Number(data.desconto) > 0 && (
              <div className="flex gap-8"><span className="text-muted-foreground">Desconto:</span><span className="font-medium tabular-nums-custom w-32 text-right">-{formatCurrency(data.desconto)}</span></div>
            )}
            <div className="flex gap-8 items-center">
              <span className="text-muted-foreground">Total:</span>
              <span className="text-xl font-bold text-primary tabular-nums-custom w-32 text-right">{formatCurrency(total)}</span>
            </div>
          </div>

          {data.condicoes_pagamento && (
            <div>
              <h4 className="font-semibold text-foreground mb-1">Condições de Pagamento</h4>
              <p className="text-sm text-muted-foreground whitespace-pre-wrap">{data.condicoes_pagamento}</p>
            </div>
          )}

          {data.observacoes && (
            <div>
              <h4 className="font-semibold text-foreground mb-1">Observações</h4>
              <p className="text-sm text-muted-foreground whitespace-pre-wrap">{data.observacoes}</p>
            </div>
          )}
        </div>

        <div className="border-t border-border px-8 py-4 text-center text-xs text-muted-foreground">
          {nomeEmpresa} · Proposta válida até {formatDate(data.validade)}
        </div>
      </div>
    </div>
  );
};

export default OrcamentoPreview;
