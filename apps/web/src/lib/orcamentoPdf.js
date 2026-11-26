import { jsPDF } from 'jspdf';

const formatCurrency = (val) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val || 0);

const formatDate = (val) => {
  if (!val) return '—';
  const d = new Date(val.includes('T') ? val : `${val}T00:00:00`);
  if (isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('pt-BR');
};

const escapeHtml = (str) =>
  String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

// Monta a linha de endereço completo da empresa.
export const buildEndereco = (e) => {
  if (!e) return '';
  const partes = [];
  if (e.endereco) partes.push(e.endereco);
  const cidadeEstado = [e.cidade, e.estado].filter(Boolean).join(' - ');
  if (cidadeEstado) partes.push(cidadeEstado);
  if (e.cep) partes.push(`CEP: ${e.cep}`);
  return partes.join(', ');
};

export { formatCurrency, formatDate, escapeHtml };

// Carrega uma imagem (URL) como data URL para uso no jsPDF.
const loadImageAsDataUrl = (url) =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        const maxW = 600;
        const scale = Math.min(1, maxW / (img.naturalWidth || img.width || maxW));
        canvas.width = (img.naturalWidth || img.width) * scale;
        canvas.height = (img.naturalHeight || img.height) * scale;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/png'));
      } catch (err) {
        reject(err);
      }
    };
    img.onerror = reject;
    img.src = url;
  });

export const buildEmailHtml = (data, empresa, logoUrl) => {
  const rows = (data.itens || [])
    .map(
      (i) => `<tr>
        <td style="padding:8px;border-bottom:1px solid #eee">${escapeHtml(i.produto)}</td>
        <td style="padding:8px;border-bottom:1px solid #eee;text-align:center">${i.quantidade}</td>
        <td style="padding:8px;border-bottom:1px solid #eee;text-align:right">${formatCurrency(i.valor_unitario)}</td>
        <td style="padding:8px;border-bottom:1px solid #eee;text-align:right">${formatCurrency((Number(i.quantidade) || 0) * (Number(i.valor_unitario) || 0))}</td>
      </tr>`,
    )
    .join('');

  const subtotal = (data.itens || []).reduce(
    (s, i) => s + (Number(i.quantidade) || 0) * (Number(i.valor_unitario) || 0),
    0,
  );
  const total = Math.max(0, subtotal - (Number(data.desconto) || 0));

  const nomeEmpresa = empresa?.nome_empresa || 'Placetech';
  const razao = empresa?.razao_social || '';
  const cnpj = empresa?.cnpj || '';
  const ie = empresa?.inscricao_estadual || '';
  const endereco = buildEndereco(empresa);
  const telefone = empresa?.telefone || '';
  const emailEmpresa = empresa?.email_empresa || '';
  const site = empresa?.site || '';

  const logoHtml = logoUrl
    ? `<img src="${logoUrl}" alt="${escapeHtml(nomeEmpresa)}" style="max-height:64px;max-width:220px;object-fit:contain"/>`
    : `<div style="width:44px;height:44px;background:#f97316;border-radius:8px;display:flex;align-items:center;justify-content:center;color:#fff;font-weight:bold;font-size:22px">${escapeHtml(nomeEmpresa.charAt(0))}</div>`;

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

  return `
    <div style="font-family:Arial,sans-serif;color:#1a1a1a;max-width:680px;margin:0 auto">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:16px;border-bottom:3px solid #f97316;padding-bottom:16px;margin-bottom:20px">
        <div style="display:flex;align-items:center;gap:12px">
          ${logoHtml}
          <div>
            <div style="font-size:22px;font-weight:bold;color:#1a1a1a">${escapeHtml(nomeEmpresa)}</div>
            ${dadosLinha ? `<div style="font-size:12px;color:#666;margin-top:2px">${dadosLinha}</div>` : ''}
            ${contatoLinha ? `<div style="font-size:12px;color:#666;margin-top:2px">${contatoLinha}</div>` : ''}
          </div>
        </div>
        <div style="text-align:right;font-size:13px;color:#666;white-space:nowrap">
          <div><strong>Orçamento ${escapeHtml(data.numero_orcamento || 'A ser gerado')}</strong></div>
          <div>${formatDate(data.data_orcamento)}</div>
        </div>
      </div>

      <h2 style="font-size:18px;margin-bottom:8px">Proposta Comercial</h2>
      <div style="background:#f9fafb;border-radius:8px;padding:12px 16px;margin-bottom:20px;font-size:14px">
        <strong>Cliente:</strong> ${escapeHtml(data.cliente_nome || 'Não informado')}<br/>
        ${data.cliente_email ? `<strong>Email:</strong> ${escapeHtml(data.cliente_email)}<br/>` : ''}
        <strong>Validade:</strong> ${formatDate(data.validade)}
      </div>

      <table style="width:100%;border-collapse:collapse;font-size:14px;margin-bottom:16px">
        <thead>
          <tr style="background:#f3f4f6">
            <th style="padding:8px;text-align:left">Item</th>
            <th style="padding:8px;text-align:center">Qtd</th>
            <th style="padding:8px;text-align:right">Valor Unit.</th>
            <th style="padding:8px;text-align:right">Total</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>

      <div style="text-align:right;font-size:14px;margin-bottom:20px">
        <div>Subtotal: <strong>${formatCurrency(subtotal)}</strong></div>
        ${Number(data.desconto) > 0 ? `<div>Desconto: <strong>-${formatCurrency(data.desconto)}</strong></div>` : ''}
        <div style="font-size:18px;color:#f97316;margin-top:4px">Total: <strong>${formatCurrency(total)}</strong></div>
      </div>

      ${data.condicoes_pagamento ? `<div style="margin-bottom:16px"><strong>Condições de Pagamento:</strong><br/>${escapeHtml(data.condicoes_pagamento).replace(/\n/g, '<br/>')}</div>` : ''}
      ${data.observacoes ? `<div style="margin-bottom:16px"><strong>Observações:</strong><br/>${escapeHtml(data.observacoes).replace(/\n/g, '<br/>')}</div>` : ''}

      <div style="margin-top:32px;padding-top:16px;border-top:1px solid #eee;font-size:12px;color:#999;text-align:center">
        ${escapeHtml(nomeEmpresa)} · Proposta válida até ${formatDate(data.validade)}
      </div>
    </div>
  `;
};

export const generatePdf = async (data, empresa, logoUrl) => {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 15;
  let y = 18;

  const nomeEmpresa = empresa?.nome_empresa || 'Placetech';
  const razao = empresa?.razao_social || '';
  const cnpj = empresa?.cnpj || '';
  const ie = empresa?.inscricao_estadual || '';
  const endereco = buildEndereco(empresa);
  const telefone = empresa?.telefone || '';
  const emailEmpresa = empresa?.email_empresa || '';
  const site = empresa?.site || '';

  // ---- Cabeçalho com logotipo + dados da empresa ----
  let logoH = 0;
  let logoW = 0;
  let logoDataUrl = null;
  if (logoUrl) {
    try {
      logoDataUrl = await loadImageAsDataUrl(logoUrl);
      const maxH = 22;
      const maxW = 70;
      const tmp = new Image();
      await new Promise((res) => {
        tmp.onload = res;
        tmp.src = logoDataUrl;
      });
      const natW = tmp.naturalWidth || maxW;
      const natH = tmp.naturalHeight || maxH;
      const ratio = Math.min(maxW / natW, maxH / natH);
      logoW = natW * ratio;
      logoH = natH * ratio;
    } catch (e) {
      logoDataUrl = null;
    }
  }

  const headerTop = y;
  const textX = logoDataUrl ? margin + logoW + 6 : margin;

  if (logoDataUrl) {
    try {
      doc.addImage(logoDataUrl, 'PNG', margin, headerTop, logoW, logoH);
    } catch (e) {
      // ignora falha do logo
    }
  } else {
    doc.setFillColor(249, 115, 22);
    doc.roundedRect(margin, headerTop, 12, 12, 2, 2, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text(nomeEmpresa.charAt(0) || 'P', margin + 3, headerTop + 8.5);
  }

  // Nome da empresa + dados cadastrais
  doc.setTextColor(30, 30, 30);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(nomeEmpresa, textX, headerTop + 5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(110, 110, 110);

  let infoY = headerTop + 10;
  const dadosLinha = [
    razao && razao !== nomeEmpresa ? razao : null,
    cnpj ? `CNPJ: ${cnpj}` : null,
    ie ? `IE: ${ie}` : null,
  ].filter(Boolean).join('  ·  ');
  if (dadosLinha) {
    doc.text(dadosLinha, textX, infoY);
    infoY += 4;
  }
  if (endereco) {
    const endLines = doc.splitTextToSize(endereco, pageWidth - textX - margin);
    endLines.forEach((ln) => {
      doc.text(ln, textX, infoY);
      infoY += 4;
    });
  }
  const contatoLinha = [
    telefone || null,
    emailEmpresa || null,
    site || null,
  ].filter(Boolean).join('  ·  ');
  if (contatoLinha) {
    doc.text(contatoLinha, textX, infoY);
    infoY += 4;
  }

  // linha laranja separadora do cabeçalho
  const headerBottom = Math.max(headerTop + (logoDataUrl ? logoH : 14), infoY) + 6;
  doc.setDrawColor(249, 115, 22);
  doc.setLineWidth(1.5);
  doc.line(margin, headerBottom, pageWidth - margin, headerBottom);
  y = headerBottom + 10;

  // ---- Bloco do orçamento (número + data) à direita ----
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(110, 110, 110);
  doc.text(`Orçamento ${data.numero_orcamento || 'A ser gerado'}`, pageWidth - margin, headerTop + 2, { align: 'right' });
  doc.text(formatDate(data.data_orcamento), pageWidth - margin, headerTop + 8, { align: 'right' });

  // ---- Título + cliente ----
  doc.setTextColor(30, 30, 30);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text('Proposta Comercial', margin, y);
  y += 8;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.text(`Cliente: ${data.cliente_nome || 'Não informado'}`, margin, y);
  y += 6;
  if (data.cliente_email) {
    doc.text(`Email: ${data.cliente_email}`, margin, y);
    y += 6;
  }
  doc.text(`Validade: ${formatDate(data.validade)}`, margin, y);
  y += 10;

  // ---- Tabela de itens ----
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setFillColor(243, 244, 246);
  doc.rect(margin, y, pageWidth - margin * 2, 8, 'F');
  doc.setTextColor(30, 30, 30);
  doc.text('Item', margin + 2, y + 5.5);
  doc.text('Qtd', pageWidth - margin - 70, y + 5.5, { align: 'right' });
  doc.text('Valor Unit.', pageWidth - margin - 38, y + 5.5, { align: 'right' });
  doc.text('Total', pageWidth - margin - 2, y + 5.5, { align: 'right' });
  y += 8;

  doc.setFont('helvetica', 'normal');
  (data.itens || []).forEach((item, idx) => {
    if (y > pageHeight - 40) {
      doc.addPage();
      y = 20;
    }
    const total = (Number(item.quantidade) || 0) * (Number(item.valor_unitario) || 0);
    if (idx % 2 === 1) {
      doc.setFillColor(249, 250, 251);
      doc.rect(margin, y, pageWidth - margin * 2, 7, 'F');
    }
    doc.setTextColor(50, 50, 50);
    const nome = doc.splitTextToSize(String(item.produto), pageWidth - margin * 2 - 90)[0];
    doc.text(nome, margin + 2, y + 5);
    doc.text(String(item.quantidade), pageWidth - margin - 70, y + 5, { align: 'right' });
    doc.text(formatCurrency(item.valor_unitario), pageWidth - margin - 38, y + 5, { align: 'right' });
    doc.text(formatCurrency(total), pageWidth - margin - 2, y + 5, { align: 'right' });
    y += 7;
  });

  y += 4;
  const subtotal = (data.itens || []).reduce(
    (s, i) => s + (Number(i.quantidade) || 0) * (Number(i.valor_unitario) || 0),
    0,
  );
  const total = Math.max(0, subtotal - (Number(data.desconto) || 0));

  doc.setDrawColor(220, 220, 220);
  doc.line(margin, y, pageWidth - margin, y);
  y += 6;
  doc.setFontSize(10);
  doc.text('Subtotal:', pageWidth - margin - 50, y, { align: 'right' });
  doc.text(formatCurrency(subtotal), pageWidth - margin - 2, y, { align: 'right' });
  y += 6;
  if (Number(data.desconto) > 0) {
    doc.text('Desconto:', pageWidth - margin - 50, y, { align: 'right' });
    doc.text(`-${formatCurrency(data.desconto)}`, pageWidth - margin - 2, y, { align: 'right' });
    y += 6;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(249, 115, 22);
  doc.text('Total:', pageWidth - margin - 50, y, { align: 'right' });
  doc.text(formatCurrency(total), pageWidth - margin - 2, y, { align: 'right' });
  y += 12;

  // ---- Condições e observações ----
  const addSection = (title, content) => {
    if (!content) return;
    if (y > pageHeight - 40) {
      doc.addPage();
      y = 20;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(30, 30, 30);
    doc.text(title, margin, y);
    y += 6;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(60, 60, 60);
    const lines = doc.splitTextToSize(content, pageWidth - margin * 2);
    lines.forEach((line) => {
      if (y > pageHeight - 20) {
        doc.addPage();
        y = 20;
      }
      doc.text(line, margin, y);
      y += 5;
    });
    y += 6;
  };

  addSection('Condições de Pagamento', data.condicoes_pagamento);
  addSection('Observações', data.observacoes);

  // ---- Rodapé com dados da empresa ----
  doc.setDrawColor(220, 220, 220);
  doc.line(margin, pageHeight - 22, pageWidth - margin, pageHeight - 22);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(150, 150, 150);
  const rodape = [nomeEmpresa, telefone, emailEmpresa, site].filter(Boolean).join('  ·  ');
  if (rodape) {
    doc.text(rodape, pageWidth / 2, pageHeight - 16, { align: 'center' });
  }
  doc.text(
    `Proposta válida até ${formatDate(data.validade)}`,
    pageWidth / 2,
    pageHeight - 11,
    { align: 'center' },
  );

  doc.save(`orcamento_${data.numero_orcamento || 'rascunho'}.pdf`);
};

// Normaliza um telefone brasileiro para o formato internacional do WhatsApp
// (apenas dígitos, com DDI 55). Retorna null quando não há número válido.
export const formatWhatsAppNumber = (rawPhone) => {
  if (!rawPhone) return null;
  let digits = String(rawPhone).replace(/\D/g, '');
  if (!digits) return null;
  if (digits.startsWith('55') && digits.length >= 12) {
    // já está com DDI
  } else if (digits.length === 10 || digits.length === 11) {
    digits = `55${digits}`;
  } else if (digits.length === 12 || digits.length === 13) {
    // pode já ter DDI sem o 55 — assume 55 se começar com 55, senão descarta
    if (!digits.startsWith('55')) return null;
  } else {
    return null;
  }
  return digits;
};

// Monta a mensagem pronta para compartilhamento no WhatsApp.
// Inclui o detalhamento completo dos itens (produto, quantidade, valor
// unitário e subtotal), além do total, condições e observações.
export const buildWhatsAppMessage = (data, empresa, { destinatario } = {}) => {
  const nomeEmpresa = empresa?.nome_empresa || 'Placetech';
  const itens = Array.isArray(data.itens) ? data.itens : [];
  const subtotal = itens.reduce(
    (s, i) => s + (Number(i.quantidade) || 0) * (Number(i.valor_unitario) || 0),
    0,
  );
  const total = Math.max(0, subtotal - (Number(data.desconto) || 0));

  const linhas = [];
  linhas.push(`*${nomeEmpresa}* — Proposta Comercial`);
  linhas.push(`Orçamento: ${data.numero_orcamento || 'A ser gerado'}`);
  linhas.push(`Data: ${formatDate(data.data_orcamento)}`);
  linhas.push(`Cliente: ${data.cliente_nome || 'Não informado'}`);
  if (data.cliente_email) linhas.push(`Email do cliente: ${data.cliente_email}`);
  linhas.push(`Validade: ${formatDate(data.validade)}`);
  linhas.push('');
  linhas.push('*Itens da proposta:*');
  itens.forEach((item, idx) => {
    const qtd = Number(item.quantidade) || 0;
    const vu = Number(item.valor_unitario) || 0;
    const sub = qtd * vu;
    linhas.push(
      `${idx + 1}. ${item.produto || 'Item sem descrição'}`,
    );
    linhas.push(
      `   Qtd: ${qtd} | Valor unit.: ${formatCurrency(vu)} | Subtotal: ${formatCurrency(sub)}`,
    );
  });
  linhas.push('');
  linhas.push(`Subtotal: ${formatCurrency(subtotal)}`);
  if (Number(data.desconto) > 0) {
    linhas.push(`Desconto: -${formatCurrency(data.desconto)}`);
  }
  linhas.push(`*Total: ${formatCurrency(total)}*`);
  if (data.condicoes_pagamento) {
    linhas.push('');
    linhas.push('*Condições de Pagamento:*');
    linhas.push(data.condicoes_pagamento);
  }
  if (data.observacoes) {
    linhas.push('');
    linhas.push('*Observações:*');
    linhas.push(data.observacoes);
  }
  linhas.push('');
  const saudacao =
    destinatario === 'vendedor'
      ? 'Olá! Segue a proposta comercial para repasse ao cliente. O PDF com todos os detalhes foi gerado e deve ser anexado nesta conversa.'
      : 'Olá! Segue nossa proposta comercial. O PDF com todos os detalhes foi gerado e deve ser anexado nesta conversa. Fico à disposição para qualquer dúvida.';
  linhas.push(saudacao);

  return linhas.join('\n');
};
