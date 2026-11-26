// Perfis de acesso disponíveis no sistema
export const PROFILES = {
  ADMIN: 'Administrador',
  COMPRAS: 'Compras',
  FINANCEIRO: 'Financeiro',
};

// Mapa de rota -> perfis que podem acessá-la
export const ROUTE_PERMISSIONS = {
  '/': ['Administrador'], // Dashboard
  '/pedidos': ['Administrador', 'Compras'],
  '/compras': ['Administrador', 'Compras'],
  '/faturamento': ['Administrador', 'Financeiro'],
  '/contas-a-receber': ['Administrador', 'Financeiro'],
  '/contas-a-pagar': ['Administrador', 'Financeiro'],
  '/relatorios': ['Administrador'],
  '/orcamentos': ['Administrador'],
  '/cadastros': ['Administrador', 'Compras'],
  '/usuarios': ['Administrador'],
  '/backup': ['Administrador'],
};

// Retorna a lista de rotas que o perfil pode acessar
export const getAllowedRoutes = (perfil) => {
  if (!perfil) return [];
  return Object.entries(ROUTE_PERMISSIONS)
    .filter(([, profiles]) => profiles.includes(perfil))
    .map(([route]) => route);
};

// Verifica se o perfil pode acessar uma rota
export const canAccess = (perfil, route) => {
  const allowed = ROUTE_PERMISSIONS[route];
  if (!allowed) return false;
  return allowed.includes(perfil);
};

// Rota inicial/padrão para o perfil (para redirecionamento)
export const getDefaultRoute = (perfil) => {
  const allowed = getAllowedRoutes(perfil);
  if (allowed.includes('/')) return '/';
  // Prioridade para a primeira rota operacional disponível
  const priority = ['/pedidos', '/faturamento'];
  for (const r of priority) {
    if (allowed.includes(r)) return r;
  }
  return allowed[0] || '/login';
};

export const isAdmin = (perfil) => perfil === PROFILES.ADMIN;
