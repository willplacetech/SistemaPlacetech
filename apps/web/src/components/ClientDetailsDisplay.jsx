import React from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { User, MapPin, Phone, Mail, FileText, RefreshCw } from 'lucide-react';

const ClientDetailsDisplay = ({ client, onChangeClient }) => {
  if (!client) return null;

  return (
    <Card className="bg-muted/30 border-border shadow-sm">
      <CardContent className="p-4">
        <div className="flex justify-between items-start mb-4">
          <div className="flex items-center gap-2">
            <div className="bg-primary/10 p-2 rounded-full">
              <User className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h4 className="font-semibold text-foreground">{client.nome}</h4>
              <p className="text-sm text-muted-foreground flex items-center gap-1">
                <FileText className="h-3 w-3" /> {client.cpf_cnpj}
              </p>
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={onChangeClient} className="h-8">
            <RefreshCw className="h-3 w-3 mr-2" />
            Trocar Cliente
          </Button>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-y-2 gap-x-4 text-sm">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Mail className="h-4 w-4 shrink-0" />
            <span className="truncate">{client.email}</span>
          </div>
          <div className="flex items-center gap-2 text-muted-foreground">
            <Phone className="h-4 w-4 shrink-0" />
            <span>{client.telefone}</span>
          </div>
          <div className="flex items-start gap-2 text-muted-foreground md:col-span-2">
            <MapPin className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{client.endereco}, {client.cidade} - {client.estado}, {client.cep}</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default ClientDetailsDisplay;