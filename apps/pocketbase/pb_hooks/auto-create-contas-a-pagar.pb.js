/// <reference path="../pb_data/types.d.ts" />
onRecordUpdate((e) => {
  // Only process if status_pagamento is being set to 'Recebido'
  const statusPagamento = e.record.get("status_pagamento");
  if (statusPagamento !== "Recebido") {
    e.next();
    return;
  }

  try {
    // Get the pedido_id and faturamento_id from the parcela record
    const pedidoId = e.record.get("pedido_id");
    const faturamentoId = e.record.get("faturamento_id");

    if (!pedidoId || !faturamentoId) {
      e.next();
      return;
    }

    // Fetch the related pedido record
    const pedido = $app.findRecordById("pedidos", pedidoId);
    if (!pedido) {
      e.next();
      return;
    }

    // Fetch all itens_pedido records for this pedido
    const itens = $app.findRecordsByFilter("itens_pedido", "pedido_id = '" + pedidoId + "'", {});

    // Calculate total commission
    let totalComissao = 0;
    for (let i = 0; i < itens.length; i++) {
      const item = itens[i];
      const precoVendaRevenda = item.get("preco_venda_revenda") || 0;
      const precoVendaLoja = item.get("preco_venda_loja") || 0;
      const quantidade = item.get("quantidade") || 1;

      // Formula: (preco_venda_revenda - preco_venda_loja) - (preco_venda_revenda * 0.078)
      const comissaoPorItem = (precoVendaRevenda - precoVendaLoja) - (precoVendaRevenda * 0.078);
      totalComissao += comissaoPorItem * quantidade;
    }

    // Check if a contas_a_pagar record already exists for this pedido_id
    const existingConta = $app.findFirstRecordByFilter("contas_a_pagar", "pedido_id = '" + pedidoId + "'", {});

    if (existingConta) {
      // Record already exists, skip creation
      e.next();
      return;
    }

    // Create new contas_a_pagar record
    const contaAPagar = new Record("contas_a_pagar");
    contaAPagar.set("pedido_id", pedidoId);
    contaAPagar.set("numero_pedido", pedido.get("numero_pedido"));
    contaAPagar.set("cliente", pedido.get("cliente"));
    contaAPagar.set("data_pedido", pedido.get("data_criacao"));
    contaAPagar.set("valor_total_comissao", totalComissao);
    contaAPagar.set("status_pagamento", "Pendente");
    contaAPagar.set("data_pagamento", null);

    $app.save(contaAPagar);
  } catch (error) {
    console.log("Error in auto-create-contas-a-pagar hook: " + error.message);
  }

  e.next();
}, "parcelas");