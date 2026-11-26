/// <reference path="../pb_data/types.d.ts" />

migrate(
  (app) => {
    const clientes = app.findCollectionByNameOrId("clientes");

    const collection = new Collection({
      type: "base",
      name: "orcamentos",
      listRule: "@request.auth.id != ''",
      viewRule: "@request.auth.id != ''",
      createRule: "@request.auth.id != ''",
      updateRule: "@request.auth.id != ''",
      deleteRule: "@request.auth.id != ''",
      fields: [
        { name: "numero_orcamento", type: "text", required: true, max: 50 },
        {
          name: "cliente_id",
          type: "relation",
          required: true,
          maxSelect: 1,
          collectionId: clientes.id,
          cascadeDelete: false,
        },
        { name: "cliente_nome", type: "text", required: true, max: 255 },
        { name: "cliente_email", type: "email" },
        { name: "itens", type: "json", required: true, maxSize: 2000000 },
        { name: "condicoes_pagamento", type: "text" },
        { name: "observacoes", type: "text" },
        { name: "desconto", type: "number", min: 0 },
        { name: "total", type: "number", min: 0, required: true },
        { name: "validade", type: "date" },
        { name: "data_orcamento", type: "date", required: true },
        {
          name: "status",
          type: "select",
          maxSelect: 1,
          values: ["Rascunho", "Enviado", "Aprovado", "Recusado"],
        },
        { name: "created", type: "autodate", onCreate: true, onUpdate: false },
        { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
      ],
      indexes: [
        "CREATE UNIQUE INDEX idx_orcamentos_numero ON orcamentos (numero_orcamento)",
      ],
    });
    app.save(collection);
  },
  (app) => {
    try {
      const collection = app.findCollectionByNameOrId("orcamentos");
      app.delete(collection);
    } catch (e) {
      if (e.message && e.message.includes("no rows in result set")) {
        return;
      }
      throw e;
    }
  },
);
