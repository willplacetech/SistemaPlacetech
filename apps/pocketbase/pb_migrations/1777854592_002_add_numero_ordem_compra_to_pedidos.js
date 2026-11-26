/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = app.findCollectionByNameOrId("pedidos");

  const existing = collection.fields.getByName("numero_ordem_compra");
  if (existing) {
    if (existing.type === "text") {
      return; // field already exists with correct type, skip
    }
    collection.fields.removeByName("numero_ordem_compra"); // exists with wrong type, remove first
  }

  collection.fields.add(new TextField({
    name: "numero_ordem_compra",
    required: false
  }));

  return app.save(collection);
}, (app) => {
  try {
    const collection = app.findCollectionByNameOrId("pedidos");
    collection.fields.removeByName("numero_ordem_compra");
    return app.save(collection);
  } catch (e) {
    if (e.message.includes("no rows in result set")) {
      console.log("Collection not found, skipping revert");
      return;
    }
    throw e;
  }
})