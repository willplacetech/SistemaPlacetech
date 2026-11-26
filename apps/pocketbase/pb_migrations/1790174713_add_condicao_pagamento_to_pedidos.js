/// <reference path="../pb_data/types.d.ts" />

migrate(
  (app) => {
    const collection = app.findCollectionByNameOrId("pedidos");

    if (collection.fields.getByName("condicao_pagamento")) return;

    collection.fields.add(
      new TextField({
        name: "condicao_pagamento",
        required: false,
      }),
    );
    app.save(collection);
  },
  (app) => {
    try {
      const collection = app.findCollectionByNameOrId("pedidos");
      collection.fields.removeByName("condicao_pagamento");
      app.save(collection);
    } catch (e) {
      if (e.message && e.message.includes("no rows in result set")) {
        return;
      }
      throw e;
    }
  },
);
