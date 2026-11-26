import React, { useState } from 'react';
import { Helmet } from 'react-helmet';
import { Download, Database, Code2, ShieldCheck, Loader2, FileArchive, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { downloadBackup } from '@/lib/backupClient.js';

const BackupPage = () => {
  const [loadingSource, setLoadingSource] = useState(false);
  const [loadingDatabase, setLoadingDatabase] = useState(false);
  const [lastSource, setLastSource] = useState(null);
  const [lastDatabase, setLastDatabase] = useState(null);

  const handleExportSource = async () => {
    setLoadingSource(true);
    try {
      const { fileName } = await downloadBackup('/backup/source');
      setLastSource(fileName);
      toast.success('Código-fonte exportado com sucesso!', { description: fileName });
    } catch (error) {
      const msg = error.status === 403
        ? 'Acesso restrito a administradores.'
        : error.message || 'Erro ao exportar código-fonte.';
      toast.error('Erro na exportação', { description: msg });
    } finally {
      setLoadingSource(false);
    }
  };

  const handleExportDatabase = async () => {
    setLoadingDatabase(true);
    try {
      const { fileName } = await downloadBackup('/backup/database');
      setLastDatabase(fileName);
      toast.success('Backup do banco de dados gerado com sucesso!', { description: fileName });
    } catch (error) {
      const msg = error.status === 403
        ? 'Acesso restrito a administradores.'
        : error.message || 'Erro ao exportar banco de dados.';
      toast.error('Erro na exportação', { description: msg });
    } finally {
      setLoadingDatabase(false);
    }
  };

  return (
    <div className="container mx-auto px-4 py-6 max-w-5xl">
      <Helmet>
        <title>Backup & Exportação | Placetech</title>
        <meta name="description" content="Área segura para exportar o código-fonte e o banco de dados do sistema. Acesso restrito a administradores." />
      </Helmet>

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <div className="bg-primary/10 p-3 rounded-xl">
            <ShieldCheck className="h-6 w-6 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-foreground">Backup & Exportação</h1>
            <p className="text-sm text-muted-foreground">Exporte o código-fonte e os dados do sistema com segurança</p>
          </div>
        </div>
        <Badge variant="outline" className="bg-primary/15 text-primary border-primary/30 w-fit">
          <ShieldCheck className="h-3.5 w-3.5 mr-1" />
          Área restrita — Administrador
        </Badge>
      </div>

      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 mb-6 flex gap-3">
        <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
        <div className="text-sm text-amber-800">
          <strong className="font-semibold">Atenção:</strong> os arquivos gerados contêm dados sensíveis do sistema.
          Armazene-os em local seguro. O backup do banco inclui registros e arquivos enviados, permitindo restauração futura.
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Exportar Código-Fonte */}
        <Card className="flex flex-col">
          <CardHeader>
            <div className="flex items-center gap-3 mb-1">
              <div className="bg-blue-500/10 p-2.5 rounded-lg">
                <Code2 className="h-6 w-6 text-blue-600" />
              </div>
              <div>
                <CardTitle className="text-lg">Exportar Código-Fonte</CardTitle>
                <CardDescription>Download do código-fonte do sistema</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="flex flex-col flex-1">
            <ul className="text-sm text-muted-foreground space-y-2 mb-5 flex-1">
              <li className="flex items-start gap-2">
                <FileArchive className="h-4 w-4 mt-0.5 text-muted-foreground shrink-0" />
                Arquivo <code className="text-xs bg-muted px-1.5 py-0.5 rounded">.tar.gz</code> com nome datado
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 mt-0.5 text-emerald-600 shrink-0" />
                Inclui todo o código da aplicação (frontend, API, migrações e hooks)
              </li>
              <li className="flex items-start gap-2">
                <ShieldCheck className="h-4 w-4 mt-0.5 text-primary shrink-0" />
                Exclui credenciais, chaves, segredos e dados sensíveis
              </li>
            </ul>
            {lastSource && !loadingSource && (
              <p className="text-xs text-emerald-600 mb-3 flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Último export: <strong className="font-medium">{lastSource}</strong>
              </p>
            )}
            <Button
              onClick={handleExportSource}
              disabled={loadingSource}
              className="btn-action w-full"
            >
              {loadingSource ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Gerando arquivo...
                </>
              ) : (
                <>
                  <Download className="h-4 w-4 mr-2" />
                  Exportar Código-Fonte
                </>
              )}
            </Button>
          </CardContent>
        </Card>

        {/* Exportar Banco de Dados */}
        <Card className="flex flex-col">
          <CardHeader>
            <div className="flex items-center gap-3 mb-1">
              <div className="bg-emerald-500/10 p-2.5 rounded-lg">
                <Database className="h-6 w-6 text-emerald-600" />
              </div>
              <div>
                <CardTitle className="text-lg">Exportar Banco de Dados</CardTitle>
                <CardDescription>Backup completo dos dados para restauração</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="flex flex-col flex-1">
            <ul className="text-sm text-muted-foreground space-y-2 mb-5 flex-1">
              <li className="flex items-start gap-2">
                <FileArchive className="h-4 w-4 mt-0.5 text-muted-foreground shrink-0" />
                Arquivo <code className="text-xs bg-muted px-1.5 py-0.5 rounded">.tar.gz</code> com nome datado
              </li>
              <li className="flex items-start gap-2">
                <Database className="h-4 w-4 mt-0.5 text-emerald-600 shrink-0" />
                Inclui registros do banco e arquivos enviados (storage)
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 mt-0.5 text-emerald-600 shrink-0" />
                Permite restauração futura do estado completo do sistema
              </li>
            </ul>
            {lastDatabase && !loadingDatabase && (
              <p className="text-xs text-emerald-600 mb-3 flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Último export: <strong className="font-medium">{lastDatabase}</strong>
              </p>
            )}
            <Button
              onClick={handleExportDatabase}
              disabled={loadingDatabase}
              className="btn-action w-full"
            >
              {loadingDatabase ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Gerando backup...
                </>
              ) : (
                <>
                  <Download className="h-4 w-4 mr-2" />
                  Exportar Banco de Dados
                </>
              )}
            </Button>
          </CardContent>
        </Card>
      </div>

      <p className="text-xs text-muted-foreground mt-6 text-center">
        As exportações são geradas em tempo real e o download inicia automaticamente ao concluir.
      </p>
    </div>
  );
};

export default BackupPage;
