/// <reference path="../pb_data/types.d.ts" />

migrate(
  (app) => {
    const collection = app.findCollectionByNameOrId("vendedores");

    if (collection.fields.getByName("telefone")) return;

    collection.fields.add(
      new TextField({
        name: "telefone",
        required: false,
        max: 20,
      }),
    );
    app.save(collection);
  },
  (app) => {
    const collection = app.findCollectionByNameOrId("vendedores");
    collection.fields.removeByName("telefone");
    app.save(collection);
  },
);
