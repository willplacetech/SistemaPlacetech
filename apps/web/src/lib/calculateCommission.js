export const calculateCommission = (precoRevenda, precoLoja, frete = 0, custoAdicional = 0) => {
  const revenda = parseFloat(precoRevenda) || 0;
  const loja = parseFloat(precoLoja) || 0;
  const valorFrete = parseFloat(frete) || 0;
  const valorCustoAdicional = parseFloat(custoAdicional) || 0;

  const diferenca = revenda - loja;
  // Formula: ((Preço Revenda - Preço Loja) - 7.98%) - Frete - Custo Adicional
  const imposto = diferenca * 0.0798;
  const comissao = diferenca - imposto - valorFrete - valorCustoAdicional;

  return {
    diferenca,
    imposto,
    comissao: comissao > 0 ? comissao : 0
  };
};
