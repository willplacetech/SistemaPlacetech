import React, { useState, useEffect, useMemo } from 'react';
import { Helmet } from 'react-helmet';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import ConfirmActionDialog from '@/components/ConfirmActionDialog.jsx';
import ProductFormModal from '@/components/ProductFormModal.jsx';
import ClientFormModal from '@/components/ClientFormModal.jsx';
import ClientReportModal from '@/components/ClientReportModal.jsx';
import pb from '@/lib/pocketbaseClient.js';
import { toast } from 'sonner';
import { Plus, Search, Package, Users, Pencil, Trash2, PackageSearch, UserSearch, FileText } from 'lucide-react';

const formatCurrency = (value) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(value) || 0);

const CadastrosPage = () => {
  const [activeTab, setActiveTab] = useState('produtos');

  // Products state
  const [products, setProducts] = useState([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [productSearch, setProductSearch] = useState('');
  const [productStatusFilter, setProductStatusFilter] = useState('all');

  // Clients state
  const [clients, setClients] = useState([]);
  const [clientsLoading, setClientsLoading] = useState(true);
  const [clientSearch, setClientSearch] = useState('');

  // Modals
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [clientModalOpen, setClientModalOpen] = useState(false);
  const [selectedClient, setSelectedClient] = useState(null);
  const [clientReportOpen, setClientReportOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => {
    fetchProducts();
    fetchClients();
  }, []);

  const fetchProducts = async () => {
    setProductsLoading(true);
    try {
      const records = await pb.collection('produtos').getFullList({
        sort: '-created',
        $autoCancel: false,
      });
      setProducts(records);
    } catch (error) {
      console.error('Error fetching products:', error);
      toast.error('Erro ao carregar produtos');
    } finally {
      setProductsLoading(false);
    }
  };

  const fetchClients = async () => {
    setClientsLoading(true);
    try {
      const records = await pb.collection('clientes').getFullList({
        sort: '-created',
        $autoCancel: false,
      });
      setClients(records);
    } catch (error) {
      console.error('Error fetching clients:', error);
      toast.error('Erro ao carregar clientes');
    } finally {
      setClientsLoading(false);
    }
  };

  const filteredProducts = useMemo(() => {
    let result = products;
    if (productStatusFilter === 'ativos') result = result.filter((p) => p.ativo !== false);
    if (productStatusFilter === 'inativos') result = result.filter((p) => p.ativo === false);

    if (productSearch.trim() !== '') {
      const lower = productSearch.toLowerCase();
      result = result.filter(
        (p) =>
          (p.nome && p.nome.toLowerCase().includes(lower)) ||
          (p.descricao && p.descricao.toLowerCase().includes(lower)),
      );
    }
    return result;
  }, [products, productSearch, productStatusFilter]);

  const filteredClients = useMemo(() => {
    if (clientSearch.trim() === '') return clients;
    const lower = clientSearch.toLowerCase();
    return clients.filter(
      (c) =>
        (c.nome && c.nome.toLowerCase().includes(lower)) ||
        (c.cpf_cnpj && c.cpf_cnpj.toLowerCase().includes(lower)) ||
        (c.email && c.email.toLowerCase().includes(lower)) ||
        (c.cidade && c.cidade.toLowerCase().includes(lower)),
    );
  }, [clients, clientSearch]);

  const handleNewProduct = () => {
    setSelectedProduct(null);
    setProductModalOpen(true);
  };

  const handleEditProduct = (product) => {
    setSelectedProduct(product);
    setProductModalOpen(true);
  };

  const handleNewClient = () => {
    setSelectedClient(null);
    setClientModalOpen(true);
  };

  const handleEditClient = (client) => {
    setSelectedClient(client);
    setClientModalOpen(true);
  };

  const handleDeleteClick = (record, type) => {
    setDeleteTarget({ record, type });
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const { record, type } = deleteTarget;
    try {
      if (type === 'produto') {
        await pb.collection('produtos').delete(record.id, { $autoCancel: false });
        toast.success('Produto excluído com sucesso');
        fetchProducts();
      } else {
        await pb.collection('clientes').delete(record.id, { $autoCancel: false });
        toast.success('Cliente excluído com sucesso');
        fetchClients();
      }
    } catch (error) {
      console.error('Error deleting record:', error);
      toast.error(`Erro ao excluir ${type}: ${error.message || 'Erro desconhecido'}`);
    } finally {
      setDeleteTarget(null);
    }
  };

  return (
    <>
      <Helmet>
        <title>Cadastros - Placetech</title>
        <meta name="description" content="Cadastros de produtos e clientes. Consulte, crie e edite dados cadastrais diretamente." />
      </Helmet>

      <div className="min-h-screen bg-muted/30">
        <div className="container mx-auto px-4 py-8">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-8 gap-4">
            <div>
              <h1 className="text-3xl font-bold text-foreground">Cadastros</h1>
              <p className="text-muted-foreground mt-1">Gerencie produtos e clientes em um só lugar.</p>
            </div>
          </div>

          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <TabsList className="grid w-full max-w-md grid-cols-2 mb-6">
              <TabsTrigger value="produtos" className="flex items-center gap-2">
                <Package className="h-4 w-4" />
                Produtos
              </TabsTrigger>
              <TabsTrigger value="clientes" className="flex items-center gap-2">
                <Users className="h-4 w-4" />
                Clientes
              </TabsTrigger>
            </TabsList>

            {/* PRODUTOS */}
            <TabsContent value="produtos">
              <Card className="shadow-sm">
                <CardHeader className="border-b bg-muted/20">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <CardTitle className="text-xl">Catálogo de Produtos</CardTitle>
                    <div className="flex flex-col sm:flex-row gap-3">
                      <div className="relative w-full sm:w-64 md:w-80">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                          type="text"
                          placeholder="Pesquisar produto..."
                          value={productSearch}
                          onChange={(e) => setProductSearch(e.target.value)}
                          className="pl-9 bg-background"
                        />
                      </div>
                      <Select value={productStatusFilter} onValueChange={setProductStatusFilter}>
                        <SelectTrigger className="w-full sm:w-44 bg-background">
                          <SelectValue placeholder="Filtrar por status" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">Todos</SelectItem>
                          <SelectItem value="ativos">Ativos</SelectItem>
                          <SelectItem value="inativos">Inativos</SelectItem>
                        </SelectContent>
                      </Select>
                      <Button onClick={handleNewProduct} className="shadow-sm">
                        <Plus className="h-4 w-4 mr-2" />
                        Novo Produto
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="p-0">
                  {productsLoading ? (
                    <div className="p-6 space-y-3">
                      <Skeleton className="h-12 w-full" />
                      <Skeleton className="h-12 w-full" />
                      <Skeleton className="h-12 w-full" />
                    </div>
                  ) : filteredProducts.length === 0 ? (
                    <div className="text-center py-16">
                      <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mx-auto mb-4">
                        <PackageSearch className="h-8 w-8 text-muted-foreground" />
                      </div>
                      <h3 className="text-lg font-medium text-foreground mb-1">Nenhum produto encontrado</h3>
                      <p className="text-muted-foreground">Cadastre um novo produto ou ajuste a pesquisa.</p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow className="hover:bg-transparent">
                            <TableHead className="pl-6">Produto</TableHead>
                            <TableHead>Estoque</TableHead>
                            <TableHead>Custo</TableHead>
                            <TableHead>Venda Loja</TableHead>
                            <TableHead>Venda Revenda</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead className="text-right pr-6">Ações</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {filteredProducts.map((product) => (
                            <TableRow key={product.id} className="transition-colors hover:bg-muted/40">
                              <TableCell className="pl-6 font-medium text-foreground">
                                <div className="flex flex-col">
                                  <span>{product.nome}</span>
                                  {product.descricao && (
                                    <span className="text-xs text-muted-foreground line-clamp-1 max-w-xs">{product.descricao}</span>
                                  )}
                                </div>
                              </TableCell>
                              <TableCell className="text-muted-foreground tabular-nums-custom">{product.quantidade ?? 0}</TableCell>
                              <TableCell className="text-muted-foreground tabular-nums-custom">{formatCurrency(product.preco_custo)}</TableCell>
                              <TableCell className="text-muted-foreground tabular-nums-custom">{formatCurrency(product.preco_venda_loja)}</TableCell>
                              <TableCell className="text-muted-foreground tabular-nums-custom">{formatCurrency(product.preco_venda_revenda)}</TableCell>
                              <TableCell>
                                {product.ativo !== false ? (
                                  <Badge className="bg-emerald-500/15 text-emerald-700 border-emerald-500/30 hover:bg-emerald-500/15">Ativo</Badge>
                                ) : (
                                  <Badge variant="secondary" className="bg-muted text-muted-foreground">Inativo</Badge>
                                )}
                              </TableCell>
                              <TableCell className="text-right pr-6 whitespace-nowrap">
                                <div className="flex justify-end gap-1">
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => handleEditProduct(product)}
                                    className="h-8 w-8 text-orange-600 hover:text-orange-800 hover:bg-orange-100 btn-action"
                                    title="Editar produto"
                                  >
                                    <Pencil className="h-4 w-4" />
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => handleDeleteClick(product, 'produto')}
                                    className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10 btn-action"
                                    title="Excluir produto"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                </div>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* CLIENTES */}
            <TabsContent value="clientes">
              <Card className="shadow-sm">
                <CardHeader className="border-b bg-muted/20">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <CardTitle className="text-xl">Clientes Cadastrados</CardTitle>
                    <div className="flex flex-col sm:flex-row gap-3">
                      <div className="relative w-full sm:w-64 md:w-80">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                          type="text"
                          placeholder="Pesquisar por nome, CPF/CNPJ, email..."
                          value={clientSearch}
                          onChange={(e) => setClientSearch(e.target.value)}
                          className="pl-9 bg-background"
                        />
                      </div>
                      <Button onClick={handleNewClient} className="shadow-sm">
                        <Plus className="h-4 w-4 mr-2" />
                        Novo Cliente
                      </Button>
                      <Button onClick={() => setClientReportOpen(true)} variant="outline" className="shadow-sm">
                        <FileText className="h-4 w-4 mr-2" />
                        Relatório
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="p-0">
                  {clientsLoading ? (
                    <div className="p-6 space-y-3">
                      <Skeleton className="h-12 w-full" />
                      <Skeleton className="h-12 w-full" />
                      <Skeleton className="h-12 w-full" />
                    </div>
                  ) : filteredClients.length === 0 ? (
                    <div className="text-center py-16">
                      <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mx-auto mb-4">
                        <UserSearch className="h-8 w-8 text-muted-foreground" />
                      </div>
                      <h3 className="text-lg font-medium text-foreground mb-1">Nenhum cliente encontrado</h3>
                      <p className="text-muted-foreground">Cadastre um novo cliente ou ajuste a pesquisa.</p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow className="hover:bg-transparent">
                            <TableHead className="pl-6">Nome / Razão Social</TableHead>
                            <TableHead>CPF / CNPJ</TableHead>
                            <TableHead>Email</TableHead>
                            <TableHead>Telefone</TableHead>
                            <TableHead>Cidade / UF</TableHead>
                            <TableHead className="text-right pr-6">Ações</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {filteredClients.map((client) => (
                            <TableRow key={client.id} className="transition-colors hover:bg-muted/40">
                              <TableCell className="pl-6 font-medium text-foreground">{client.nome}</TableCell>
                              <TableCell className="text-muted-foreground">{client.cpf_cnpj || '-'}</TableCell>
                              <TableCell className="text-muted-foreground">{client.email || '-'}</TableCell>
                              <TableCell className="text-muted-foreground">{client.telefone || '-'}</TableCell>
                              <TableCell className="text-muted-foreground">
                                {client.cidade ? `${client.cidade}${client.estado ? ' - ' + client.estado : ''}` : '-'}
                              </TableCell>
                              <TableCell className="text-right pr-6 whitespace-nowrap">
                                <div className="flex justify-end gap-1">
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => handleEditClient(client)}
                                    className="h-8 w-8 text-orange-600 hover:text-orange-800 hover:bg-orange-100 btn-action"
                                    title="Editar cliente"
                                  >
                                    <Pencil className="h-4 w-4" />
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => handleDeleteClick(client, 'cliente')}
                                    className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10 btn-action"
                                    title="Excluir cliente"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                </div>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </div>

      <ProductFormModal
        open={productModalOpen}
        onOpenChange={setProductModalOpen}
        product={selectedProduct}
        onSuccess={fetchProducts}
      />

      <ClientFormModal
        open={clientModalOpen}
        onOpenChange={setClientModalOpen}
        client={selectedClient}
        onSuccess={fetchClients}
      />

      <ClientReportModal
        open={clientReportOpen}
        onOpenChange={setClientReportOpen}
        clients={filteredClients}
        searchTerm={clientSearch}
      />

      <ConfirmActionDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title={deleteTarget?.type === 'produto' ? 'Excluir Produto' : 'Excluir Cliente'}
        message={
          deleteTarget?.type === 'produto'
            ? `Tem certeza que deseja excluir o produto "${deleteTarget?.record?.nome}"? Esta ação não pode ser desfeita.`
            : `Tem certeza que deseja excluir o cliente "${deleteTarget?.record?.nome}"? Esta ação não pode ser desfeita.`
        }
        confirmText="Excluir"
        cancelText="Cancelar"
        onConfirm={confirmDelete}
        isDestructive={true}
      />
    </>
  );
};

export default CadastrosPage;
