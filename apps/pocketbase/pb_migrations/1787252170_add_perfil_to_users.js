/// <reference path="../pb_data/types.d.ts" />

migrate(
  (app) => {
    const users = app.findCollectionByNameOrId("users");

    // Add "perfil" select field if not already present
    if (!users.fields.getByName("perfil")) {
      users.fields.add(
        new SelectField({
          name: "perfil",
          required: false,
          maxSelect: 1,
          values: ["Administrador", "Compras", "Financeiro"],
        }),
      );
    }

    // Update access rules:
    // - Admin (perfil = "Administrador") can list/view/update/delete any user
    // - Any authenticated user can manage only their own record
    // - Only admin can create new users
    users.listRule = `@request.auth.id != '' && (@request.auth.id = id || @request.auth.perfil = "Administrador")`;
    users.viewRule = `@request.auth.id != '' && (@request.auth.id = id || @request.auth.perfil = "Administrador")`;
    users.createRule = `@request.auth.id != '' && @request.auth.perfil = "Administrador"`;
    users.updateRule = `@request.auth.id != '' && (@request.auth.id = id || @request.auth.perfil = "Administrador")`;
    users.deleteRule = `@request.auth.id != '' && (@request.auth.id = id || @request.auth.perfil = "Administrador")`;

    app.save(users);

    // Backfill existing users with a perfil
    const allUsers = app.findAllRecords(users);
    allUsers.forEach((rec) => {
      const current = rec.get("perfil");
      if (current) return; // already has a perfil
      const email = rec.get("email");
      if (email === "diego.silva@placetech.com.br") {
        rec.set("perfil", "Administrador");
      } else {
        rec.set("perfil", "Compras");
      }
      app.save(rec);
    });
  },
  (app) => {
    const users = app.findCollectionByNameOrId("users");
    try {
      users.fields.removeByName("perfil");
    } catch (e) {
      // field may not exist
    }
    users.listRule = "id = @request.auth.id";
    users.viewRule = "id = @request.auth.id";
    users.createRule = "";
    users.updateRule = "id = @request.auth.id";
    users.deleteRule = "id = @request.auth.id";
    app.save(users);
  },
);
