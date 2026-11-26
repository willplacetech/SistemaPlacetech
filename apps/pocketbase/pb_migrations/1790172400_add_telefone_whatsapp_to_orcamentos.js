/// <reference path="../pb_data/types.d.ts" />

migrate(
  (app) => {
    const collection = app.findCollectionByNameOrId("orcamentos");

    if (collection.fields.getByName("telefone_whatsapp")) return;

    collection.fields.add(
      new TextField({
        name: "telefone_whatsapp",
        required: false,
        max: 30,
      }),
    );
    app.save(collection);
  },
  (app) => {
    try {
      const collection = app.findCollectionByNameOrId("orcamentos");
      collection.fields.removeByName("telefone_whatsapp");
      app.save(collection);
    } catch (e) {
      if (e.message && e.message.includes("no rows in result set")) {
        return;
      }
      throw e;
    }
  },
);
