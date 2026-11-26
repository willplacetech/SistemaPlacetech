/// <reference path="../pb_data/types.d.ts" />

routerAdd("POST", "/orcamentos/send-email", (e) => {
  const auth = e.requestInfo.auth;
  if (!auth) {
    e.json(401, { error: "Não autorizado. Faça login para enviar orçamentos." });
    return;
  }

  const body = e.requestInfo.body || {};
  const to = body.to;
  const subject = body.subject || "Proposta Comercial - Placetech";
  const html = body.html;

  if (!to || !html) {
    e.json(400, { error: "Destinatário (to) e conteúdo (html) são obrigatórios." });
    return;
  }

  const message = new MailerMessage({
    from: { name: "Placetech" },
    to: [{ address: to }],
    subject: subject,
    html: html,
  });

  try {
    $app.newMailClient().send(message);
    e.json(200, { success: true });
  } catch (err) {
    $app.logger().error(
      "orcamento email failed",
      "to", to,
      "err", String(err),
    );
    e.json(500, { error: "Falha ao enviar email. Tente novamente." });
  }
});
