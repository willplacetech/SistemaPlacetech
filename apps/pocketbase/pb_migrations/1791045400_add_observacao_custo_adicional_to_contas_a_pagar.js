/// <reference path="../pb_data/types.d.ts" />

migrate(
  (app) => {
    const collection = app.findCollectionByNameOrId("contas_a_pagar");

    if (!collection.fields.getByName("observacao_custo_adicional")) {
      collection.fields.add(new TextField({ name: "observacao_custo_adicional", max: 500 }));
    }
    app.save(collection);
  },
  (app) => {
    const collection = app.findCollectionByNameOrId("contas_a_pagar");
    try {
      collection.fields.removeByName("observacao_custo_adicional");
    } catch (_) {}
    app.save(collection);
  },
);
