import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext.jsx';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { 
  User, 
  LogOut, 
  LayoutDashboard, 
  ShoppingCart, 
  Package, 
  FileText, 
  DollarSign, 
  CreditCard, 
  UserPlus, 
  Settings,
  Menu,
  BarChart3,
  FileStack,
  Users,
  ShieldCheck,
  Image as ImageIcon,
  DatabaseBackup,
  ClipboardList
} from 'lucide-react';
import RegisterUserModal from './RegisterUserModal.jsx';
import EditProfileModal from './EditProfileModal.jsx';
import LogoSettingsModal from './LogoSettingsModal.jsx';
import { useLogo } from '@/hooks/useLogo.js';
import { canAccess, isAdmin, PROFILES } from '@/lib/permissions.js';

const allNavItems = [
  { path: '/', label: 'Dashboard', icon: LayoutDashboard },
  { path: '/cadastros', label: 'Cadastros', icon: ClipboardList },
  { path: '/pedidos', label: 'Pedidos', icon: ShoppingCart },
  { path: '/compras', label: 'Compras', icon: Package },
  { path: '/faturamento', label: 'Faturamento', icon: FileText },
  { path: '/contas-a-receber', label: 'Contas a Receber', icon: DollarSign },
  { path: '/contas-a-pagar', label: 'Contas a Pagar', icon: CreditCard },
  { path: '/orcamentos', label: 'Orçamentos', icon: FileStack },
  { path: '/usuarios', label: 'Usuários', icon: Users },
  { path: '/relatorios', label: 'Relatórios', icon: BarChart3 },
  { path: '/backup', label: 'Backup', icon: DatabaseBackup },
];

const perfilBadgeClass = (perfil) => {
  switch (perfil) {
    case PROFILES.ADMIN:
      return 'bg-primary/15 text-primary border-primary/30';
    case PROFILES.COMPRAS:
      return 'bg-blue-500/15 text-blue-600 border-blue-500/30';
    case PROFILES.FINANCEIRO:
      return 'bg-emerald-500/15 text-emerald-600 border-emerald-500/30';
    default:
      return 'bg-muted text-muted-foreground border-border';
  }
};

const Header = () => {
  const { currentUser, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [isRegisterModalOpen, setIsRegisterModalOpen] = useState(false);
  const [isEditProfileModalOpen, setIsEditProfileModalOpen] = useState(false);
  const [isLogoModalOpen, setIsLogoModalOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const { logoUrl, nomeEmpresa, configId, refresh: refreshLogo } = useLogo();

  const perfil = currentUser?.perfil;
  const admin = isAdmin(perfil);
  const navItems = allNavItems.filter((item) => canAccess(perfil, item.path));

  const isActive = (path) => location.pathname === path;

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <>
      <header className="border-b bg-background sticky top-0 z-50 shadow-sm">
        <div className="mx-auto w-full max-w-screen-2xl px-4">
          <div className="flex items-center justify-between h-16">
            <div className="flex shrink-0 items-center space-x-4 xl:space-x-0">
              
              {/* Mobile Menu Trigger */}
              <div className="xl:hidden flex items-center">
                <Sheet open={isMobileMenuOpen} onOpenChange={setIsMobileMenuOpen}>
                  <SheetTrigger asChild>
                    <Button variant="ghost" size="icon" aria-label="Abrir menu">
                      <Menu className="h-6 w-6" />
                    </Button>
                  </SheetTrigger>
                  <SheetContent side="left" className="w-[280px] sm:w-[320px] p-0 flex flex-col">
                    <SheetHeader className="p-6 border-b text-left">
                      <SheetTitle className="flex items-center space-x-3">
                        {logoUrl ? (
                          <img src={logoUrl} alt={nomeEmpresa} className="h-8 max-w-[160px] object-contain" />
                        ) : (
                          <>
                            <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center shrink-0">
                              <span className="text-primary-foreground font-bold text-lg">P</span>
                            </div>
                            <span className="text-xl font-bold text-foreground">{nomeEmpresa}</span>
                          </>
                        )}
                      </SheetTitle>
                    </SheetHeader>
                    <div className="flex-1 overflow-y-auto py-4 px-3">
                      <nav className="flex flex-col space-y-1">
                        {navItems.map((item) => {
                          const Icon = item.icon;
                          const active = isActive(item.path);
                          return (
                            <Link
                              key={item.path}
                              to={item.path}
                              onClick={() => setIsMobileMenuOpen(false)}
                              className={`flex items-center space-x-3 px-3 py-3 rounded-lg transition-colors text-sm font-medium ${
                                active
                                  ? 'bg-primary/10 text-primary'
                                  : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                              }`}
                            >
                              <Icon className={`h-5 w-5 ${active ? 'text-primary' : 'text-muted-foreground'}`} />
                              <span>{item.label}</span>
                            </Link>
                          );
                        })}
                      </nav>
                    </div>
                  </SheetContent>
                </Sheet>
              </div>

              {/* Logo */}
              <Link to="/" className="flex items-center space-x-2">
                {logoUrl ? (
                  <img
                    src={logoUrl}
                    alt={nomeEmpresa}
                    className="h-9 max-w-[180px] object-contain"
                  />
                ) : (
                  <>
                    <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center shrink-0">
                      <span className="text-primary-foreground font-bold text-lg">P</span>
                    </div>
                    <span className="text-xl font-bold text-foreground hidden sm:block tracking-tight">{nomeEmpresa}</span>
                  </>
                )}
              </Link>

            </div>

            <nav className="hidden min-w-0 flex-1 items-center justify-between gap-0.5 xl:flex">
              {navItems.map((item) => (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`shrink-0 whitespace-nowrap rounded-lg py-2 text-xs transition-all duration-200 ${
                    isActive(item.path)
                      ? 'text-primary font-medium bg-primary/10'
                      : 'text-muted-foreground hover:text-foreground hover:bg-muted'
                  }`}
                >
                  {item.label}
                </Link>
              ))}
            </nav>

            <div className="flex items-center space-x-2 sm:space-x-3">
              {admin && (
                <>
                  <Button 
                    variant="outline" 
                    size="sm" 
                    className="hidden sm:flex items-center gap-2"
                    onClick={() => setIsRegisterModalOpen(true)}
                  >
                    <UserPlus className="h-4 w-4" />
                    <span>Novo Usuário</span>
                  </Button>
                  
                  <Button 
                    variant="outline" 
                    size="icon" 
                    className="sm:hidden flex items-center justify-center"
                    onClick={() => setIsRegisterModalOpen(true)}
                    aria-label="Novo Usuário"
                  >
                    <UserPlus className="h-4 w-4" />
                  </Button>
                </>
              )}

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    aria-label={currentUser?.name || currentUser?.email || 'Menu da conta'}
                    className="flex items-center space-x-2 transition-all duration-200 px-2 sm:px-3"
                  >
                    <div className="w-8 h-8 bg-primary/10 rounded-full flex items-center justify-center shrink-0">
                      <User className="h-4 w-4 text-primary" />
                    </div>
                    <div className="hidden flex-col items-start leading-tight md:flex xl:hidden 2xl:flex">
                      <span className="max-w-[150px] truncate font-medium text-sm">
                        {currentUser?.name || currentUser?.email}
                      </span>
                      {perfil && (
                        <Badge variant="outline" className={`text-[10px] px-1.5 py-0 h-4 ${perfilBadgeClass(perfil)}`}>
                          {perfil}
                        </Badge>
                      )}
                    </div>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuLabel className="font-normal">
                    <div className="flex flex-col space-y-1">
                      <p className="text-sm font-medium leading-none">{currentUser?.name || 'Usuário'}</p>
                      <p className="text-xs leading-none text-muted-foreground">{currentUser?.email}</p>
                      {perfil && (
                        <Badge variant="outline" className={`text-[10px] mt-1 w-fit ${perfilBadgeClass(perfil)}`}>
                          <ShieldCheck className="h-3 w-3 mr-1" />
                          {perfil}
                        </Badge>
                      )}
                    </div>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {admin && (
                    <DropdownMenuItem onClick={() => setIsLogoModalOpen(true)} className="cursor-pointer">
                      <ImageIcon className="mr-2 h-4 w-4" />
                      <span>Configurações da Empresa</span>
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem onClick={() => setIsEditProfileModalOpen(true)} className="cursor-pointer">
                    <Settings className="mr-2 h-4 w-4" />
                    <span>Editar Perfil</span>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={handleLogout} className="cursor-pointer text-destructive focus:text-destructive focus:bg-destructive/10">
                    <LogOut className="mr-2 h-4 w-4" />
                    <span>Sair</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>

        </div>
      </header>

      {admin && (
        <RegisterUserModal 
          open={isRegisterModalOpen} 
          onOpenChange={setIsRegisterModalOpen} 
        />
      )}
      
      <EditProfileModal
        open={isEditProfileModalOpen}
        onOpenChange={setIsEditProfileModalOpen}
      />

      {admin && (
        <LogoSettingsModal
          open={isLogoModalOpen}
          onOpenChange={setIsLogoModalOpen}
          configId={configId}
          onSaved={refreshLogo}
        />
      )}
    </>
  );
};

export default Header;
