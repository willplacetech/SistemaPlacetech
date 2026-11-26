/// <reference path="../pb_data/types.d.ts" />

migrate(
  (app) => {
    const collection = app.findCollectionByNameOrId("contas_a_pagar");
    if (collection.fields.getByName("frete_excluido")) return;
    collection.fields.add(
      new BoolField({
        name: "frete_excluido",
      }),
    );
    app.save(collection);
  },
  (app) => {
    try {
      const collection = app.findCollectionByNameOrId("contas_a_pagar");
      collection.fields.removeByName("frete_excluido");
      app.save(collection);
    } catch (e) {
      if (e.message.includes("no rows in result set")) return;
      throw e;
    }
  },
);
