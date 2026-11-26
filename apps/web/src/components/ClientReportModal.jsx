import React, { useMemo } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Printer, FileSpreadsheet, Users } from 'lucide-react';
import { toast } from 'sonner';

const formatDate = (dateString) => {
  if (!dateString) return '';
  const d = new Date(dateString);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleDateString('pt-BR');
};

const escapeXml = (str) => {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
};

const ClientReportModal = ({ open, onOpenChange, clients, searchTerm }) => {
  const currentDateStr = new Date().toLocaleString('pt-BR');

  const rows = useMemo(() => {
    return clients.map((c, idx) => ({
      index: idx + 1,
      nome: c.nome || '-',
      cpf_cnpj: c.cpf_cnpj || '-',
      email: c.email || '-',
      telefone: c.telefone || '-',
      endereco: c.endereco || '-',
      cidade: c.cidade || '-',
      estado: c.estado || '-',
      cep: c.cep || '-',
      cadastrado: formatDate(c.created),
    }));
  }, [clients]);

  const buildPrintHtml = () => {
    const headerCells = ['#', 'Nome / Razão Social', 'CPF / CNPJ', 'Email', 'Telefone', 'Endereço', 'Cidade', 'UF', 'CEP', 'Cadastrado em']
      .map((h) => `<th style="border:1px solid #555;padding:6px 8px;text-align:left;background:#f1f1f1;">${escapeXml(h)}</th>`).join('');
    const bodyCells = rows.length === 0
      ? `<tr><td colspan="10" style="border:1px solid #555;padding:10px;text-align:center;color:#777;">Nenhum cliente para exibir no relatório.</td></tr>`
      : rows.map((r) => `<tr>${[r.index, r.nome, r.cpf_cnpj, r.email, r.telefone, r.endereco, r.cidade, r.estado, r.cep, r.cadastrado].map((c) => `<td style="border:1px solid #555;padding:6px 8px;">${escapeXml(c)}</td>`).join('')}</tr>`).join('');

    return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"><title>Relatório de Clientes - Placetech</title>
      <style>
        @page { margin: 14mm; }
        body { font-family: Arial, Helvetica, sans-serif; color:#111; margin:0; }
        h1 { font-size: 20px; margin: 0 0 4px; }
        .meta { font-size: 12px; color:#555; margin: 0 0 2px; }
        table { width:100%; border-collapse: collapse; margin-top: 14px; font-size: 11px; }
        th, td { vertical-align: top; }
        .footer { margin-top: 24px; padding-top: 8px; border-top: 1px solid #ccc; text-align:center; font-size: 10px; color:#888; }
      </style></head><body>
        <h1>Relatório de Clientes - Placetech</h1>
        <p class="meta">Gerado em: ${currentDateStr}</p>
        ${searchTerm ? `<p class="meta"><strong>Busca:</strong> ${escapeXml(searchTerm)}</p>` : ''}
        <p class="meta"><strong>Total de clientes:</strong> ${rows.length}</p>
        <table><thead><tr>${headerCells}</tr></thead><tbody>${bodyCells}</tbody></table>
        <div class="footer">Documento gerado pelo sistema Placetech em ${currentDateStr}</div>
      </body></html>`;
  };

  const handlePrint = () => {
    const win = window.open('', '_blank', 'width=900,height=700');
    if (!win) {
      toast.error('Permita pop-ups para imprimir o relatório.');
      return;
    }
    win.document.open();
    win.document.write(buildPrintHtml());
    win.document.close();
    win.focus();
    setTimeout(() => { win.print(); }, 350);
  };

  const handleExportExcel = () => {
    try {
      const headers = [
        '#', 'Nome / Razão Social', 'CPF / CNPJ', 'Email', 'Telefone',
        'Endereço', 'Cidade', 'Estado', 'CEP', 'Cadastrado em',
      ];

      const bodyRows = rows.map((r) => [
        r.index, r.nome, r.cpf_cnpj, r.email, r.telefone,
        r.endereco, r.cidade, r.estado, r.cep, r.cadastrado,
      ]);

      const tableHeader = `<tr>${headers.map((h) => `<th style="background:#f59e0b;color:#ffffff;border:1px solid #d4d4d4;padding:6px;text-align:left;font-family:Calibri,Arial,sans-serif;">${escapeXml(h)}</th>`).join('')}</tr>`;
      const tableBody = bodyRows
        .map((row) => `<tr>${row.map((cell) => `<td style="border:1px solid #d4d4d4;padding:6px;font-family:Calibri,Arial,sans-serif;">${escapeXml(cell)}</td>`).join('')}</tr>`)
        .join('');

      const html = `
        <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
          <head>
            <meta charset="UTF-8" />
            <!--[if gte mso 9]><xml><x:ExcelWorkbook><x:ExcelWorksheets><x:ExcelWorksheet><x:Name>Clientes</x:Name><x:WorksheetOptions><x:DisplayGridlines/></x:WorksheetOptions></x:ExcelWorksheet></x:ExcelWorksheets></x:ExcelWorkbook></xml><![endif]-->
          </head>
          <body>
            <table>
              <thead>${tableHeader}</thead>
              <tbody>${tableBody}</tbody>
            </table>
          </body>
        </html>`;

      const blob = new Blob(['\ufeff', html], { type: 'application/vnd.ms-excel;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const datePart = new Date().toISOString().slice(0, 10);
      link.href = url;
      link.download = `relatorio_clientes_${datePart}.xls`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast.success('Relatório exportado para Excel');
    } catch (error) {
      console.error('Error exporting to Excel:', error);
      toast.error('Erro ao exportar para Excel');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl max-h-[92vh] overflow-hidden flex flex-col sm:rounded-2xl">
        {/* Header */}
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-2xl font-bold">
            <div className="bg-primary/10 p-2 rounded-full">
              <Users className="h-5 w-5 text-primary" />
            </div>
            Relatório de Clientes
          </DialogTitle>
          <DialogDescription>
            {rows.length} cliente(s) {searchTerm ? `para a busca "${searchTerm}"` : 'cadastrado(s)'}.
            Imprima ou exporte para Excel.
          </DialogDescription>
        </DialogHeader>

        {/* Action buttons */}
        <div className="flex flex-col sm:flex-row gap-3">
          <Button onClick={handlePrint} className="flex-1 btn-action">
            <Printer className="h-4 w-4 mr-2" />
            Imprimir
          </Button>
          <Button onClick={handleExportExcel} variant="outline" className="flex-1 btn-action border-emerald-500/40 text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800">
            <FileSpreadsheet className="h-4 w-4 mr-2" />
            Exportar para Excel
          </Button>
        </div>

        {/* On-screen preview */}
        <div className="overflow-y-auto border border-border rounded-xl">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 sticky top-0">
              <tr>
                <th className="text-left p-3 font-semibold text-muted-foreground">#</th>
                <th className="text-left p-3 font-semibold text-muted-foreground">Nome / Razão Social</th>
                <th className="text-left p-3 font-semibold text-muted-foreground">CPF / CNPJ</th>
                <th className="text-left p-3 font-semibold text-muted-foreground">Email</th>
                <th className="text-left p-3 font-semibold text-muted-foreground">Telefone</th>
                <th className="text-left p-3 font-semibold text-muted-foreground">Cidade / UF</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-10 text-muted-foreground">
                    Nenhum cliente para exibir no relatório.
                  </td>
                </tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.index} className="border-t border-border hover:bg-muted/30">
                    <td className="p-3 text-muted-foreground tabular-nums-custom">{r.index}</td>
                    <td className="p-3 font-medium text-foreground">{r.nome}</td>
                    <td className="p-3 text-muted-foreground">{r.cpf_cnpj}</td>
                    <td className="p-3 text-muted-foreground">{r.email}</td>
                    <td className="p-3 text-muted-foreground">{r.telefone}</td>
                    <td className="p-3 text-muted-foreground">
                      {r.cidade !== '-' || r.estado !== '-' ? `${r.cidade}${r.estado !== '-' ? ' - ' + r.estado : ''}` : '-'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

      </DialogContent>
    </Dialog>
  );
};

export default ClientReportModal;
