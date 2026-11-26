import React, { useState, useRef, useEffect } from 'react';
import pb from '@/lib/pocketbaseClient.js';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Upload, Trash2, Image as ImageIcon, Loader2, Building2 } from 'lucide-react';
import { toast } from 'sonner';

/**
 * Admin modal to configure company data (razão social, CNPJ, endereço, etc.)
 * and the logo used in the quote header and PDF.
 * Props: open, onOpenChange, configId (existing config record id or null), onSaved (callback)
 */
const LogoSettingsModal = ({ open, onOpenChange, configId, onSaved }) => {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [saving, setSaving] = useState(false);
  const [currentLogoUrl, setCurrentLogoUrl] = useState(null);
  const fileInputRef = useRef(null);

  const [form, setForm] = useState({
    nome_empresa: '',
    razao_social: '',
    cnpj: '',
    inscricao_estadual: '',
    endereco: '',
    cidade: '',
    estado: '',
    cep: '',
    telefone: '',
    email_empresa: '',
    site: '',
  });

  useEffect(() => {
    if (!open) return;
    setFile(null);
    setPreview(null);
    (async () => {
      try {
        if (configId) {
          const rec = await pb.collection('config').getOne(configId, { $autoCancel: false });
          setForm({
            nome_empresa: rec.nome_empresa || '',
            razao_social: rec.razao_social || '',
            cnpj: rec.cnpj || '',
            inscricao_estadual: rec.inscricao_estadual || '',
            endereco: rec.endereco || '',
            cidade: rec.cidade || '',
            estado: rec.estado || '',
            cep: rec.cep || '',
            telefone: rec.telefone || '',
            email_empresa: rec.email_empresa || '',
            site: rec.site || '',
          });
          setCurrentLogoUrl(rec.logo ? pb.files.getURL(rec, rec.logo) : null);
        } else {
          setForm({
            nome_empresa: '',
            razao_social: '',
            cnpj: '',
            inscricao_estadual: '',
            endereco: '',
            cidade: '',
            estado: '',
            cep: '',
            telefone: '',
            email_empresa: '',
            site: '',
          });
          setCurrentLogoUrl(null);
        }
      } catch (e) {
        setForm({
          nome_empresa: '',
          razao_social: '',
          cnpj: '',
          inscricao_estadual: '',
          endereco: '',
          cidade: '',
          estado: '',
          cep: '',
          telefone: '',
          email_empresa: '',
          site: '',
        });
        setCurrentLogoUrl(null);
      }
    })();
  }, [open, configId]);

  const handleFileChange = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (!/^image\/(jpeg|png|webp|svg\+xml)$/.test(f.type)) {
      toast.error('Formato inválido. Use PNG, JPG, WEBP ou SVG.');
      return;
    }
    if (f.size > 2 * 1024 * 1024) {
      toast.error('A imagem deve ter no máximo 2MB.');
      return;
    }
    setFile(f);
    setPreview(URL.createObjectURL(f));
  };

  const handleChange = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => {
        if (v !== '' && v !== null && v !== undefined) fd.append(k, v);
      });
      if (file) fd.append('logo', file);

      if (configId) {
        await pb.collection('config').update(configId, fd, { $autoCancel: false });
      } else {
        await pb.collection('config').create(fd, { $autoCancel: false });
      }
      toast.success('Dados da empresa salvos com sucesso!');
      onOpenChange(false);
      onSaved?.();
    } catch (error) {
      console.error('Erro ao salvar dados da empresa:', error);
      toast.error('Erro ao salvar dados da empresa.');
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async () => {
    setSaving(true);
    try {
      if (configId) {
        await pb.collection('config').update(configId, { logo: null }, { $autoCancel: false });
      }
      toast.success('Logotipo removido.');
      setFile(null);
      setPreview(null);
      setCurrentLogoUrl(null);
      onSaved?.();
    } catch (error) {
      console.error('Erro ao remover logotipo:', error);
      toast.error('Erro ao remover logotipo.');
    } finally {
      setSaving(false);
    }
  };

  const displayUrl = preview || currentLogoUrl;

  return (
    <Dialog open={open} onOpenChange={(v) => !saving && onOpenChange(v)}>
      <DialogContent className="max-w-2xl sm:rounded-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl font-bold">
            <div className="bg-primary/10 p-2 rounded-full">
              <Building2 className="h-5 w-5 text-primary" />
            </div>
            Configurações da Empresa
          </DialogTitle>
          <DialogDescription>
            Cadastre os dados da empresa que aparecerão no cabeçalho dos orçamentos e no PDF gerado.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 mt-4">
          {/* Logotipo */}
          <div className="space-y-3">
            <Label className="text-sm font-semibold">Logotipo</Label>
            <div className="flex flex-col items-center justify-center border-2 border-dashed border-border rounded-xl p-6 bg-muted/30 min-h-[140px]">
              {displayUrl ? (
                <img
                  src={displayUrl}
                  alt="Pré-visualização do logotipo"
                  className="max-h-24 max-w-full object-contain"
                />
              ) : (
                <div className="flex flex-col items-center gap-2 text-muted-foreground">
                  <ImageIcon className="h-10 w-10" />
                  <span className="text-sm">Nenhuma logotipo configurada</span>
                </div>
              )}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              className="hidden"
              onChange={handleFileChange}
            />

            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                onClick={() => fileInputRef.current?.click()}
                disabled={saving}
              >
                <Upload className="h-4 w-4 mr-2" />
                {currentLogoUrl || preview ? 'Escolher outra' : 'Escolher imagem'}
              </Button>
              {(currentLogoUrl || preview) && (
                <Button
                  type="button"
                  variant="outline"
                  className="text-destructive hover:text-destructive"
                  onClick={handleRemove}
                  disabled={saving}
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Remover
                </Button>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              PNG, JPG, WEBP ou SVG até 2MB. Aparece no cabeçalho do orçamento.
            </p>
          </div>

          <div className="border-t border-border pt-4 space-y-4">
            <h4 className="text-sm font-semibold text-foreground">Dados Cadastrais</h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="nome_empresa">Nome Fantasia</Label>
                <Input
                  id="nome_empresa"
                  value={form.nome_empresa}
                  onChange={handleChange('nome_empresa')}
                  placeholder="Placetech"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="razao_social">Razão Social</Label>
                <Input
                  id="razao_social"
                  value={form.razao_social}
                  onChange={handleChange('razao_social')}
                  placeholder="Placetech Tecnologia Ltda"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="cnpj">CNPJ</Label>
                <Input
                  id="cnpj"
                  value={form.cnpj}
                  onChange={handleChange('cnpj')}
                  placeholder="00.000.000/0001-00"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="inscricao_estadual">Inscrição Estadual</Label>
                <Input
                  id="inscricao_estadual"
                  value={form.inscricao_estadual}
                  onChange={handleChange('inscricao_estadual')}
                  placeholder="000.000.000.000"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="endereco">Endereço</Label>
              <Input
                id="endereco"
                value={form.endereco}
                onChange={handleChange('endereco')}
                placeholder="Rua, número, complemento"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="space-y-1.5 col-span-2">
                <Label htmlFor="cidade">Cidade</Label>
                <Input
                  id="cidade"
                  value={form.cidade}
                  onChange={handleChange('cidade')}
                  placeholder="Cidade"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="estado">Estado</Label>
                <Input
                  id="estado"
                  value={form.estado}
                  onChange={handleChange('estado')}
                  placeholder="UF"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cep">CEP</Label>
                <Input
                  id="cep"
                  value={form.cep}
                  onChange={handleChange('cep')}
                  placeholder="00000-000"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="telefone">Telefone</Label>
                <Input
                  id="telefone"
                  value={form.telefone}
                  onChange={handleChange('telefone')}
                  placeholder="(00) 0000-0000"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="email_empresa">Email de Contato</Label>
                <Input
                  id="email_empresa"
                  value={form.email_empresa}
                  onChange={handleChange('email_empresa')}
                  placeholder="contato@empresa.com.br"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="site">Site</Label>
              <Input
                id="site"
                value={form.site}
                onChange={handleChange('site')}
                placeholder="www.empresa.com.br"
              />
            </div>
          </div>
        </div>

        <DialogFooter className="gap-2 sm:gap-0 pt-4 border-t mt-4">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={saving}
            className="w-full sm:w-auto"
          >
            Cancelar
          </Button>
          <Button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="w-full sm:w-auto bg-primary hover:bg-primary/90"
          >
            {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Upload className="h-4 w-4 mr-2" />}
            {saving ? 'Salvando...' : 'Salvar Configurações'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default LogoSettingsModal;
