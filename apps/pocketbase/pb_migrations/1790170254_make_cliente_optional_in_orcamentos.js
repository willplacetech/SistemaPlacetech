/// <reference path="../pb_data/types.d.ts" />

migrate(
  (app) => {
    const collection = app.findCollectionByNameOrId("orcamentos");

    const clienteId = collection.fields.getByName("cliente_id");
    if (clienteId) {
      clienteId.required = false;
    }

    const clienteNome = collection.fields.getByName("cliente_nome");
    if (clienteNome) {
      clienteNome.required = false;
    }

    app.save(collection);
  },
  (app) => {
    const collection = app.findCollectionByNameOrId("orcamentos");

    const clienteId = collection.fields.getByName("cliente_id");
    if (clienteId) {
      clienteId.required = true;
    }

    const clienteNome = collection.fields.getByName("cliente_nome");
    if (clienteNome) {
      clienteNome.required = true;
    }

    app.save(collection);
  },
);
