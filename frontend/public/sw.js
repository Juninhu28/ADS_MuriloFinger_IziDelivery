self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  let dados = {};

  try {
    dados = event.data ? event.data.json() : {};
  } catch {
    dados = {
      title: "iziDelivery",
      body: event.data
        ? event.data.text()
        : "Seu pedido foi atualizado.",
    };
  }

  event.waitUntil(
    (async () => {
      const janelas = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });

      /*
       * Não mostra notificação nativa somente quando a própria tela do
       * cliente está realmente em primeiro plano.
       *
       * - aba do cliente ativa + janela focada: somente toast;
       * - outra aba ativa: notificação;
       * - navegador minimizado/sem foco: notificação;
       * - somente área do estabelecimento aberta: notificação.
       */
      const clienteEstaOlhando = janelas.some((janela) => {
        const url = new URL(janela.url);

        const ehTelaCliente =
          url.origin === self.location.origin &&
          !url.pathname.startsWith("/estabelecimento");

        return (
          ehTelaCliente &&
          janela.visibilityState === "visible" &&
          janela.focused === true
        );
      });

      if (clienteEstaOlhando) {
        return;
      }

      const pedidoId = dados.pedido_id ?? null;

      const urlAcompanhamento = pedidoId
        ? `/?acompanharPedido=${pedidoId}`
        : dados.url || "/";

      await self.registration.showNotification(
        dados.title || "iziDelivery",
        {
          body:
            dados.body ||
            "O status do seu pedido foi atualizado.",
          tag:
            dados.tag ||
            `izidelivery-pedido-${pedidoId || "atual"}`,
          renotify: true,
          data: {
            url: urlAcompanhamento,
            pedido_id: pedidoId,
            status: dados.status || null,
          },
        },
      );
    })(),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const dados = event.notification.data || {};
  const pedidoId = dados.pedido_id ?? null;

  const caminho = pedidoId
    ? `/?acompanharPedido=${pedidoId}`
    : dados.url || "/";

  const destino = new URL(caminho, self.location.origin).href;

  event.waitUntil(
    (async () => {
      const janelas = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });

      const janelaCliente = janelas.find((janela) => {
        const url = new URL(janela.url);

        return (
          url.origin === self.location.origin &&
          !url.pathname.startsWith("/estabelecimento")
        );
      });

      if (janelaCliente) {
        if ("focus" in janelaCliente) {
          await janelaCliente.focus();
        }

        janelaCliente.postMessage({
          tipo: "abrir_acompanhamento_pedido",
          pedido_id: pedidoId,
          url: caminho,
        });

        return;
      }

      if (self.clients.openWindow) {
        return self.clients.openWindow(destino);
      }
    })(),
  );
});

