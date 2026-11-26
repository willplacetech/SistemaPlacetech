/// <reference path="../pb_data/types.d.ts" />

migrate(
  (app) => {
    const collection = app.findCollectionByNameOrId('orcamentos');
    const vendedores = app.findCollectionByNameOrId('vendedores');

    if (!collection.fields.getByName('vendedor_id')) {
      collection.fields.add(
        new RelationField({
          name: 'vendedor_id',
          required: false,
          maxSelect: 1,
          minSelect: 0,
          collectionId: vendedores.id,
          cascadeDelete: false,
        }),
      );
    }

    if (!collection.fields.getByName('vendedor_nome')) {
      collection.fields.add(
        new TextField({
          name: 'vendedor_nome',
          required: false,
          max: 0,
          min: 0,
        }),
      );
    }

    app.save(collection);
  },
  (app) => {
    try {
      const collection = app.findCollectionByNameOrId('orcamentos');
      if (collection.fields.getByName('vendedor_id')) {
        collection.fields.removeByName('vendedor_id');
      }
      if (collection.fields.getByName('vendedor_nome')) {
        collection.fields.removeByName('vendedor_nome');
      }
      app.save(collection);
    } catch (e) {
      if (e.message.includes('no rows in result set')) {
        console.log('Collection not found, skipping revert');
        return;
      }
      throw e;
    }
  },
);
