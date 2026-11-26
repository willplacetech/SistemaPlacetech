/// <reference path="../pb_data/types.d.ts" />

migrate(
  (app) => {
    let collection;
    try {
      collection = app.findCollectionByNameOrId("config");
    } catch (_) {
      collection = new Collection({
        type: "base",
        name: "config",
        // Any authenticated user can read the config (logo); only admins write.
        listRule: "@request.auth.id != ''",
        viewRule: "@request.auth.id != ''",
        createRule: "@request.auth.id != '' && @request.auth.perfil = \"Administrador\"",
        updateRule: "@request.auth.id != '' && @request.auth.perfil = \"Administrador\"",
        deleteRule: "@request.auth.id != '' && @request.auth.perfil = \"Administrador\"",
        fields: [
          {
            name: "logo",
            type: "file",
            maxSelect: 1,
            maxSize: 2097152,
            mimeTypes: ["image/jpeg", "image/png", "image/webp", "image/svg+xml"],
            thumbs: ["100x100", "200x80"],
          },
          { name: "nome_empresa", type: "text", max: 100 },
          { name: "created", type: "autodate", onCreate: true, onUpdate: false },
          { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
        ],
      });
      app.save(collection);
    }
  },
  (app) => {
    try {
      const collection = app.findCollectionByNameOrId("config");
      app.delete(collection);
    } catch (e) {
      if (e.message && e.message.includes("no rows in result set")) {
        return;
      }
      throw e;
    }
  },
);
