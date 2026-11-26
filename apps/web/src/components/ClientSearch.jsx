import React, { useState, useEffect, useRef } from 'react';
import { Search, Loader2, Plus } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import pb from '@/lib/pocketbaseClient.js';
import RegisterClientModal from './RegisterClientModal.jsx';

const ClientSearch = ({ onClientSelect, error }) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [isRegisterModalOpen, setIsRegisterModalOpen] = useState(false);
  const wrapperRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const searchClients = async () => {
      if (!query.trim()) {
        setResults([]);
        setIsOpen(false);
        return;
      }

      setLoading(true);
      setIsOpen(true);
      try {
        const records = await pb.collection('clientes').getList(1, 10, {
          filter: `nome ~ "${query}" || cpf_cnpj ~ "${query}"`,
          $autoCancel: false
        });
        setResults(records.items);
      } catch (err) {
        console.error('Error searching clients:', err);
        setResults([]);
      } finally {
        setLoading(false);
      }
    };

    const debounceTimer = setTimeout(searchClients, 300);
    return () => clearTimeout(debounceTimer);
  }, [query]);

  const handleClientRegistered = (newClient) => {
    onClientSelect(newClient);
    setQuery('');
    setIsOpen(false);
  };

  return (
    <TooltipProvider>
      <div className="relative w-full" ref={wrapperRef}>
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              type="text"
              placeholder="Buscar cliente por nome ou CPF/CNPJ..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onFocus={() => query.trim() && setIsOpen(true)}
              className={`pl-9 text-foreground ${error ? 'border-destructive focus-visible:ring-destructive' : ''}`}
            />
          </div>
          
          <Tooltip>
            <TooltipTrigger asChild>
              <Button 
                type="button" 
                variant="outline" 
                size="icon" 
                onClick={() => setIsRegisterModalOpen(true)}
                className="shrink-0"
              >
                <Plus className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              <p>Cadastrar Novo Cliente</p>
            </TooltipContent>
          </Tooltip>
        </div>
        
        {isOpen && (
          <div className="absolute z-50 w-full mt-1 bg-popover border border-border rounded-md shadow-lg max-h-60 overflow-auto">
            {loading ? (
              <div className="p-4 flex items-center justify-center text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
                <span>Buscando...</span>
              </div>
            ) : results.length > 0 ? (
              <ul className="py-1">
                {results.map((client) => (
                  <li
                    key={client.id}
                    className="px-4 py-3 hover:bg-muted cursor-pointer flex flex-col border-b border-border/50 last:border-0 transition-colors"
                    onClick={() => {
                      onClientSelect(client);
                      setIsOpen(false);
                      setQuery('');
                    }}
                  >
                    <span className="font-medium text-popover-foreground">{client.nome}</span>
                    <span className="text-xs text-muted-foreground mt-0.5">CPF/CNPJ: {client.cpf_cnpj}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="p-6 flex flex-col items-center justify-center text-center space-y-3">
                <p className="text-sm text-muted-foreground">Nenhum cliente encontrado.</p>
                <Button 
                  type="button" 
                  variant="secondary" 
                  size="sm"
                  onClick={() => {
                    setIsOpen(false);
                    setIsRegisterModalOpen(true);
                  }}
                >
                  <Plus className="h-4 w-4 mr-2" />
                  Cadastrar Cliente
                </Button>
              </div>
            )}
          </div>
        )}

        <RegisterClientModal 
          open={isRegisterModalOpen} 
          onOpenChange={setIsRegisterModalOpen}
          onSuccess={handleClientRegistered}
        />
      </div>
    </TooltipProvider>
  );
};

export default ClientSearch;