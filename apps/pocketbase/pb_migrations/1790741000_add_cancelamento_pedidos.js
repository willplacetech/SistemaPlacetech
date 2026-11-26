/// <reference path="../pb_data/types.d.ts" />

migrate(
  (app) => {
    // 1. pedidos: nova opção de status + campos de cancelamento
    const pedidos = app.findCollectionByNameOrId("pedidos");
    const pedidosStatus = pedidos.fields.getByName("status");
    pedidosStatus.values = [
      "Aguardando Compra",
      "Compra Confirmada",
      "Faturado",
      "Cancelado",
    ];
    if (!pedidos.fields.getByName("motivo_cancelamento")) {
      pedidos.fields.add(new TextField({ name: "motivo_cancelamento", max: 500 }));
    }
    if (!pedidos.fields.getByName("prejuizo")) {
      pedidos.fields.add(new NumberField({ name: "prejuizo", min: 0 }));
    }
    if (!pedidos.fields.getByName("data_cancelamento")) {
      pedidos.fields.add(new DateField({ name: "data_cancelamento" }));
    }
    if (!pedidos.fields.getByName("cancelado_por")) {
      pedidos.fields.add(new TextField({ name: "cancelado_por", max: 100 }));
    }
    app.save(pedidos);

    // 2. compras: opção Cancelado
    const compras = app.findCollectionByNameOrId("compras");
    const comprasStatus = compras.fields.getByName("status");
    comprasStatus.values = ["Pendente", "Confirmada", "Cancelado"];
    app.save(compras);

    // 3. parcelas: opção Cancelado
    const parcelas = app.findCollectionByNameOrId("parcelas");
    const parcelasStatus = parcelas.fields.getByName("status_pagamento");
    parcelasStatus.values = ["Pendente", "Recebido", "Cancelado"];
    app.save(parcelas);

    // 4. contas_a_pagar: opção Cancelado
    const contas = app.findCollectionByNameOrId("contas_a_pagar");
    const contasStatus = contas.fields.getByName("status_pagamento");
    contasStatus.values = ["Pendente", "Pago", "Cancelado"];
    app.save(contas);

    // 5. faturamentos: flag cancelado (preserva o histórico)
    const faturamentos = app.findCollectionByNameOrId("faturamentos");
    if (!faturamentos.fields.getByName("cancelado")) {
      faturamentos.fields.add(new BoolField({ name: "cancelado" }));
    }
    app.save(faturamentos);
  },
  (app) => {
    const pedidos = app.findCollectionByNameOrId("pedidos");
    const pedidosStatus = pedidos.fields.getByName("status");
    pedidosStatus.values = ["Aguardando Compra", "Compra Confirmada", "Faturado"];
    ["motivo_cancelamento", "prejuizo", "data_cancelamento", "cancelado_por"].forEach(
      (name) => {
        try {
          pedidos.fields.removeByName(name);
        } catch (_) {}
      },
    );
    app.save(pedidos);

    const compras = app.findCollectionByNameOrId("compras");
    compras.fields.getByName("status").values = ["Pendente", "Confirmada"];
    app.save(compras);

    const parcelas = app.findCollectionByNameOrId("parcelas");
    parcelas.fields.getByName("status_pagamento").values = ["Pendente", "Recebido"];
    app.save(parcelas);

    const contas = app.findCollectionByNameOrId("contas_a_pagar");
    contas.fields.getByName("status_pagamento").values = ["Pendente", "Pago"];
    app.save(contas);

    const faturamentos = app.findCollectionByNameOrId("faturamentos");
    try {
      faturamentos.fields.removeByName("cancelado");
    } catch (_) {}
    app.save(faturamentos);
  },
);
