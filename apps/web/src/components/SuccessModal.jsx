import React, { useEffect, useState } from 'react';
import { CheckCircle, X } from 'lucide-react';

const SuccessModal = ({ isOpen, onClose }) => {
  const [isClosing, setIsClosing] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setIsClosing(false);
      const timer = setTimeout(() => {
        handleClose();
      }, 4000);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  const handleClose = () => {
    setIsClosing(true);
    setTimeout(() => {
      onClose();
      setIsClosing(false);
    }, 300); // Matches the fadeOut animation duration
  };

  if (!isOpen && !isClosing) return null;

  return (
    <div className={`fixed inset-0 z-[100] flex items-center justify-center bg-black/40 backdrop-blur-sm ${isClosing ? 'animate-fade-out' : ''}`}>
      <div className={`bg-card text-card-foreground rounded-2xl shadow-xl p-8 max-w-sm w-full mx-4 relative flex flex-col items-center text-center ${isClosing ? '' : 'animate-slide-in-up'}`}>
        <button 
          onClick={handleClose} 
          className="absolute top-4 right-4 text-muted-foreground hover:text-foreground transition-colors rounded-full p-1 hover:bg-muted"
          aria-label="Fechar"
        >
          <X className="h-5 w-5" />
        </button>
        
        <div className="w-20 h-20 bg-green-100 text-green-600 rounded-full flex items-center justify-center mb-6 shadow-sm">
          <CheckCircle className="h-10 w-10" />
        </div>
        
        <h2 className="text-2xl font-bold mb-3 text-balance">Pedido Criado com Sucesso!</h2>
        <p className="text-muted-foreground text-base">
          O pedido foi registrado e já está disponível no sistema.
        </p>
      </div>
    </div>
  );
};

export default SuccessModal;