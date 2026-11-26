import React, { useState, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { User, MapPin, Phone, Mail, FileText } from 'lucide-react';
import pb from '@/lib/pocketbaseClient.js';

/**
 * Looks up the full client record by name and displays all available fields.
 * - When the client is found in the `clientes` collection, shows cpf/cnpj,
 *   email, telefone, endereço, cidade/estado, cep.
 * - Empty/unregistered fields are omitted so the layout never breaks.
 * - When no matching client is found, falls back to showing just the name.
 *
 * Props:
 *  - clienteName: string (the name stored on the pedido)
 *  - variant: "card" (default, boxed) | "inline" (flat, for tight layouts)
 */
const ClientInfoCard = ({ clienteName, variant = 'card' }) => {
  const [client, setClient] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let active = true;
    const lookup = async () => {
      if (!clienteName || !clienteName.trim()) {
        setClient(null);
        setNotFound(true);
        setLoading(false);
        return;
      }

      setLoading(true);
      setNotFound(false);
      try {
        const records = await pb.collection('clientes').getList(1, 1, {
          filter: pb.filter('nome = {:nome}', { nome: clienteName.trim() }),
          $autoCancel: false,
        });
        if (active) {
          if (records.items.length > 0) {
            setClient(records.items[0]);
            setNotFound(false);
          } else {
            setClient(null);
            setNotFound(true);
          }
        }
      } catch (err) {
        console.error('Erro ao buscar dados do cliente:', err);
        if (active) {
          setClient(null);
          setNotFound(true);
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    lookup();
    return () => {
      active = false;
    };
  }, [clienteName]);

  const hasValue = (val) => val !== null && val !== undefined && String(val).trim() !== '';

  // Fields to render (only non-empty ones)
  const fields = [];
  if (client) {
    if (hasValue(client.cpf_cnpj)) {
      fields.push({ icon: FileText, label: 'CPF/CNPJ', value: client.cpf_cnpj });
    }
    if (hasValue(client.email)) {
      fields.push({ icon: Mail, label: 'E-mail', value: client.email });
    }
    if (hasValue(client.telefone)) {
      fields.push({ icon: Phone, label: 'Telefone', value: client.telefone });
    }
    const enderecoParts = [];
    if (hasValue(client.endereco)) enderecoParts.push(client.endereco);
    const cidadeEstado = [];
    if (hasValue(client.cidade)) cidadeEstado.push(client.cidade);
    if (hasValue(client.estado)) cidadeEstado.push(client.estado);
    if (cidadeEstado.length > 0) enderecoParts.push(cidadeEstado.join(' - '));
    if (hasValue(client.cep)) enderecoParts.push(`CEP ${client.cep}`);
    if (enderecoParts.length > 0) {
      fields.push({ icon: MapPin, label: 'Endereço', value: enderecoParts.join(', ') });
    }
  }

  // Inline variant (flat, for compact cards like OrderDetailsCard)
  if (variant === 'inline') {
    return (
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <div className="bg-primary/10 p-1.5 rounded-full">
            <User className="h-4 w-4 text-primary" />
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Cliente</p>
            <p className="font-semibold text-foreground leading-tight">{clienteName || 'Não informado'}</p>
          </div>
        </div>

        {loading ? (
          <div className="space-y-1.5 pl-1">
            <Skeleton className="h-3 w-40" />
            <Skeleton className="h-3 w-52" />
          </div>
        ) : client ? (
          <div className="space-y-1.5 text-sm pl-1">
            {fields.map((f, i) => (
              <div key={i} className="flex items-start gap-2 text-muted-foreground">
                <f.icon className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                <span className="break-words">{f.value}</span>
              </div>
            ))}
            {fields.length === 0 && (
              <p className="text-xs text-muted-foreground italic pl-1">Sem dados cadastrais complementares.</p>
            )}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground italic pl-1">
            {clienteName ? 'Cliente não encontrado no cadastro.' : 'Não informado.'}
          </p>
        )}
      </div>
    );
  }

  // Default card variant (boxed, for modals like ViewOrderModal)
  return (
    <Card className="bg-muted/30 border-border shadow-sm">
      <CardContent className="p-4">
        <div className="flex items-center gap-2 mb-3">
          <div className="bg-primary/10 p-2 rounded-full">
            <User className="h-5 w-5 text-primary" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Cliente</p>
            <h4 className="font-semibold text-foreground truncate">{clienteName || 'Não informado'}</h4>
          </div>
        </div>

        {loading ? (
          <div className="space-y-2">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        ) : client ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-2 gap-x-4 text-sm">
            {fields.map((f, i) => (
              <div
                key={i}
                className={`flex items-start gap-2 text-muted-foreground ${
                  f.label === 'Endereço' ? 'sm:col-span-2' : ''
                }`}
              >
                <f.icon className="h-4 w-4 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <span className="block text-[11px] font-medium text-muted-foreground/70 uppercase tracking-wide">
                    {f.label}
                  </span>
                  <span className="text-foreground break-words">{f.value}</span>
                </div>
              </div>
            ))}
            {fields.length === 0 && (
              <p className="text-sm text-muted-foreground italic sm:col-span-2">
                Sem dados cadastrais complementares para este cliente.
              </p>
            )}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground italic">
            {clienteName
              ? 'Cliente não encontrado no cadastro. Apenas o nome está registrado neste pedido.'
              : 'Não informado.'}
          </p>
        )}
      </CardContent>
    </Card>
  );
};

export default ClientInfoCard;
