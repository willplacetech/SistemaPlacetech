import React, { useState, useEffect, useRef } from 'react';
import { Search, Loader2, Plus, X, User, Phone, Edit2 } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import pb from '@/lib/pocketbaseClient.js';
import RegisterVendedorModal from './RegisterVendedorModal.jsx';
import EditVendedorModal from './EditVendedorModal.jsx';

const VendedorSearch = ({ selectedVendedor, onVendedorSelect, error }) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [isRegisterModalOpen, setIsRegisterModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editTarget, setEditTarget] = useState(null);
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
    const searchVendedores = async () => {
      if (!query.trim()) {
        setResults([]);
        setIsOpen(false);
        return;
      }

      setLoading(true);
      setIsOpen(true);
      try {
        const records = await pb.collection('vendedores').getList(1, 10, {
          filter: `nome ~ "${query}"`,
          $autoCancel: false
        });
        setResults(records.items);
      } catch (err) {
        console.error('Error searching vendedores:', err);
        setResults([]);
      } finally {
        setLoading(false);
      }
    };

    const debounceTimer = setTimeout(searchVendedores, 300);
    return () => clearTimeout(debounceTimer);
  }, [query]);

  const handleVendedorRegistered = (newVendedor) => {
    onVendedorSelect(newVendedor);
    setQuery('');
    setIsOpen(false);
  };

  const handleVendedorSaved = (updated) => {
    // Atualiza o vendedor selecionado se for o mesmo editado.
    if (selectedVendedor && selectedVendedor.id === updated.id) {
      onVendedorSelect(updated);
    }
    // Atualiza a lista de resultados em exibição.
    setResults((prev) => prev.map((v) => (v.id === updated.id ? updated : v)));
  };

  const openEdit = (vendedor, e) => {
    e.stopPropagation();
    setIsOpen(false);
    setEditTarget(vendedor);
    setIsEditModalOpen(true);
  };

  const clearSelection = () => {
    onVendedorSelect(null);
    setQuery('');
  };

  if (selectedVendedor) {
    return (
      <>
        <div className={`flex items-center justify-between p-2 px-3 border rounded-md bg-muted/30 ${error ? 'border-destructive' : 'border-border'}`}>
          <div className="flex items-center gap-2 overflow-hidden">
            <User className="h-4 w-4 text-muted-foreground shrink-0" />
            <div className="flex flex-col min-w-0">
              <span className="font-medium text-sm truncate">{selectedVendedor.nome}</span>
              {selectedVendedor.telefone && (
                <span className="flex items-center gap-1 text-xs text-muted-foreground truncate">
                  <Phone className="h-3 w-3 shrink-0" />
                  {selectedVendedor.telefone}
                </span>
              )}
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6 text-muted-foreground hover:text-primary"
                    onClick={(e) => openEdit(selectedVendedor, e)}
                    aria-label="Editar vendedor"
                  >
                    <Edit2 className="h-3 w-3" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>
                  <p>Editar Vendedor</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-6 w-6 text-muted-foreground hover:text-foreground"
              onClick={clearSelection}
              aria-label="Remover vendedor selecionado"
            >
              <X className="h-3 w-3" />
            </Button>
          </div>
        </div>

        <EditVendedorModal
          vendedor={editTarget}
          open={isEditModalOpen}
          onOpenChange={setIsEditModalOpen}
          onSaved={handleVendedorSaved}
        />
      </>
    );
  }

  return (
    <TooltipProvider>
      <div className="relative w-full" ref={wrapperRef}>
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              type="text"
              placeholder="Buscar vendedor por nome..."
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
              <p>Cadastrar Novo Vendedor</p>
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
                {results.map((vendedor) => (
                  <li
                    key={vendedor.id}
                    className="px-4 py-3 hover:bg-muted cursor-pointer flex items-center justify-between border-b border-border/50 last:border-0 transition-colors"
                    onClick={() => {
                      onVendedorSelect(vendedor);
                      setIsOpen(false);
                      setQuery('');
                    }}
                  >
                    <div className="flex items-center min-w-0">
                      <User className="h-4 w-4 mr-2 text-muted-foreground shrink-0" />
                      <div className="flex flex-col min-w-0">
                        <span className="font-medium text-popover-foreground truncate">{vendedor.nome}</span>
                        {vendedor.telefone && (
                          <span className="flex items-center gap-1 text-xs text-muted-foreground truncate">
                            <Phone className="h-3 w-3 shrink-0" />
                            {vendedor.telefone}
                          </span>
                        )}
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6 text-muted-foreground hover:text-primary shrink-0"
                      onClick={(e) => openEdit(vendedor, e)}
                      aria-label="Editar vendedor"
                    >
                      <Edit2 className="h-3 w-3" />
                    </Button>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="p-6 flex flex-col items-center justify-center text-center space-y-3">
                <p className="text-sm text-muted-foreground">Nenhum vendedor encontrado.</p>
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
                  Cadastrar Vendedor
                </Button>
              </div>
            )}
          </div>
        )}

        <RegisterVendedorModal 
          open={isRegisterModalOpen} 
          onOpenChange={setIsRegisterModalOpen}
          onSuccess={handleVendedorRegistered}
        />

        <EditVendedorModal
          vendedor={editTarget}
          open={isEditModalOpen}
          onOpenChange={setIsEditModalOpen}
          onSaved={handleVendedorSaved}
        />
      </div>
    </TooltipProvider>
  );
};

export default VendedorSearch;
