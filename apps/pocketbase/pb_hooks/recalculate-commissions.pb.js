/// <reference path="../pb_data/types.d.ts" />
// Hook to recalculate commission values in contas_a_pagar
onRecordEnrich((e) => {
  // This hook runs when records are serialized (fetched)
  // It recalculates the commission based on related data
  
  try {
    const pedidoId = e.record.get("pedido_id");
    
    if (!pedidoId) {
      e.next();
      return;
    }
    
    // Get all itens_pedido for this pedido
    const itens = $app.findRecordsByFilter(
      "itens_pedido",
      "pedido_id = '" + pedidoId + "'",
      { sort: "-created" }
    );
    
    // Get faturamento for this pedido
    const faturamentos = $app.findRecordsByFilter(
      "faturamentos",
      "pedido_id = '" + pedidoId + "'",
      { sort: "-created", limit: 1 }
    );
    
    let totalComissao = 0;
    let frete = 0;
    
    // Get frete from faturamento
    if (faturamentos && faturamentos.length > 0) {
      const freteValue = faturamentos[0].get("frete");
      frete = freteValue ? parseFloat(freteValue) : 0;
    }
    
    // Calculate commission for each item
    if (itens && itens.length > 0) {
      for (let i = 0; i < itens.length; i++) {
        const item = itens[i];
        const precoRevenda = parseFloat(item.get("preco_venda_revenda")) || 0;
        const precoLoja = parseFloat(item.get("preco_venda_loja")) || 0;
        const quantidade = parseFloat(item.get("quantidade")) || 1;
        
        // Formula: ((Preço Revenda - Preço Loja) - 7.98%) - Frete
        // Calculate per unit first
        const diferencaUnitaria = precoRevenda - precoLoja;
        const desconto798 = diferencaUnitaria * 0.0798;
        const comissaoUnitaria = diferencaUnitaria - desconto798;
        
        // Multiply by quantity
        const comissaoItem = comissaoUnitaria * quantidade;
        totalComissao += comissaoItem;
      }
    }
    
    // Subtract frete from total commission
    totalComissao = totalComissao - frete;
    
    // Ensure non-negative value
    if (totalComissao < 0) {
      totalComissao = 0;
    }
    
    // Update the record with calculated value
    e.record.set("valor_total_comissao", totalComissao);
  } catch (err) {
    console.log("Error recalculating commission: " + err.message);
  }
  
  e.next();
}, "contas_a_pagar");