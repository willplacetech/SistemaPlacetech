/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = app.findCollectionByNameOrId("contas_a_pagar");

  const existing = collection.fields.getByName("numero_nfe");
  if (existing) {
    if (existing.type === "text") {
      return; // field already exists with correct type, skip
    }
    collection.fields.removeByName("numero_nfe"); // exists with wrong type, remove first
  }

  collection.fields.add(new TextField({
    name: "numero_nfe",
    required: false
  }));

  return app.save(collection);
}, (app) => {
  try {
    const collection = app.findCollectionByNameOrId("contas_a_pagar");
    collection.fields.removeByName("numero_nfe");
    return app.save(collection);
  } catch (e) {
    if (e.message.includes("no rows in result set")) {
      console.log("Collection not found, skipping revert");
      return;
    }
    throw e;
  }
})