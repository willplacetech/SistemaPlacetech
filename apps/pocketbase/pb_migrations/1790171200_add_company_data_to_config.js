/// <reference path="../pb_data/types.d.ts" />

migrate(
  (app) => {
    let collection;
    try {
      collection = app.findCollectionByNameOrId("config");
    } catch (_) {
      // Se a coleção config ainda não existir, cria com os campos padrão.
      collection = new Collection({
        type: "base",
        name: "config",
        listRule: "@request.auth.id != ''",
        viewRule: "@request.auth.id != ''",
        createRule:
          "@request.auth.id != '' && @request.auth.perfil = \"Administrador\"",
        updateRule:
          "@request.auth.id != '' && @request.auth.perfil = \"Administrador\"",
        deleteRule:
          "@request.auth.id != '' && @request.auth.perfil = \"Administrador\"",
        fields: [
          {
            name: "logo",
            type: "file",
            maxSelect: 1,
            maxSize: 2097152,
            mimeTypes: [
              "image/jpeg",
              "image/png",
              "image/webp",
              "image/svg+xml",
            ],
            thumbs: ["100x100", "200x80"],
          },
          { name: "nome_empresa", type: "text", max: 100 },
          { name: "created", type: "autodate", onCreate: true, onUpdate: false },
          { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
        ],
      });
      app.save(collection);
    }

    // Adiciona os campos de dados cadastrais da empresa usados no cabeçalho
    // do orçamento, apenas se ainda não existirem.
    const addText = (name, max) => {
      if (!collection.fields.getByName(name)) {
        collection.fields.add(new TextField({ name, max: max || 0 }));
      }
    };

    addText("razao_social", 150);
    addText("cnpj", 30);
    addText("inscricao_estadual", 50);
    addText("endereco", 200);
    addText("cidade", 100);
    addText("estado", 10);
    addText("cep", 20);
    addText("telefone", 40);
    addText("email_empresa", 100);
    addText("site", 100);

    app.save(collection);
  },
  (app) => {
    try {
      const collection = app.findCollectionByNameOrId("config");
      [
        "razao_social",
        "cnpj",
        "inscricao_estadual",
        "endereco",
        "cidade",
        "estado",
        "cep",
        "telefone",
        "email_empresa",
        "site",
      ].forEach((name) => {
        const f = collection.fields.getByName(name);
        if (f) collection.fields.remove(f);
      });
      app.save(collection);
    } catch (e) {
      if (e.message && e.message.includes("no rows in result set")) {
        return;
      }
      throw e;
    }
  },
);
