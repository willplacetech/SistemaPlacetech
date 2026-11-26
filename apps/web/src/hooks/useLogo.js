import { useState, useEffect, useCallback } from 'react';
import pb from '@/lib/pocketbaseClient.js';

/**
 * Loads the company config (logo + company data) from the `config` collection.
 * Returns { logoUrl, nomeEmpresa, empresa, loading, refresh }.
 * - logoUrl: full PocketBase file URL when a logo is set, else null.
 * - nomeEmpresa: nome_empresa or fallback "Placetech".
 * - empresa: the full config record (razao_social, cnpj, endereco, etc.).
 */
export function useLogo() {
  const [config, setConfig] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await pb.collection('config').getFullList({ $autoCancel: false });
      setConfig(list[0] || null);
    } catch (error) {
      console.error('Erro ao carregar configuração:', error);
      setConfig(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const logoUrl = config?.logo
    ? pb.files.getURL(config, config.logo)
    : null;

  return {
    logoUrl,
    nomeEmpresa: config?.nome_empresa || 'Placetech',
    empresa: config || null,
    configId: config?.id || null,
    loading,
    refresh: load,
  };
}
