/// <reference path="../pb_data/types.d.ts" />

migrate(
  (app) => {
    const itens = app.findCollectionByNameOrId("itens_pedido");
    const itensField = itens.fields.getByName("preco_custo");
    itensField.required = false;
    app.save(itens);

    const produtos = app.findCollectionByNameOrId("produtos");
    const prodField = produtos.fields.getByName("preco_custo");
    prodField.required = false;
    app.save(produtos);
  },
  (app) => {
    const itens = app.findCollectionByNameOrId("itens_pedido");
    const itensField = itens.fields.getByName("preco_custo");
    itensField.required = true;
    app.save(itens);

    const produtos = app.findCollectionByNameOrId("produtos");
    const prodField = produtos.fields.getByName("preco_custo");
    prodField.required = true;
    app.save(produtos);
  },
);
