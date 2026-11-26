/// <reference path="../pb_data/types.d.ts" />

migrate(
  (app) => {
    const collection = app.findCollectionByNameOrId("faturamentos");

    if (!collection.fields.getByName("desconto")) {
      collection.fields.add(new NumberField({ name: "desconto", min: 0 }));
    }
    if (!collection.fields.getByName("acrescimo")) {
      collection.fields.add(new NumberField({ name: "acrescimo", min: 0 }));
    }
    app.save(collection);
  },
  (app) => {
    const collection = app.findCollectionByNameOrId("faturamentos");
    collection.fields.removeByName("desconto");
    collection.fields.removeByName("acrescimo");
    app.save(collection);
  },
);
