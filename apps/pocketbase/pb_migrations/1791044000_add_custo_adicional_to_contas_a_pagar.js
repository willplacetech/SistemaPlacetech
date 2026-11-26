/// <reference path="../pb_data/types.d.ts" />

migrate(
  (app) => {
    const collection = app.findCollectionByNameOrId("contas_a_pagar");

    if (!collection.fields.getByName("custo_adicional")) {
      collection.fields.add(new NumberField({ name: "custo_adicional", min: 0 }));
    }
    app.save(collection);
  },
  (app) => {
    const collection = app.findCollectionByNameOrId("contas_a_pagar");
    try {
      collection.fields.removeByName("custo_adicional");
    } catch (_) {}
    app.save(collection);
  },
);
