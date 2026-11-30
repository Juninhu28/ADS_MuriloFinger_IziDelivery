"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

type EstabelecimentoRealtimeContexto = {
  quantidadePendentes: number;
  ultimoPedidoId: number | null;
  versaoPedidos: number;
  somNovosPedidos: boolean;
  ocultarToast: () => void;
  limparUltimoPedido: () => void;
  alternarSomPedidos: () => void;
};

const Contexto = createContext<EstabelecimentoRealtimeContexto | null>(null);

function tocarSom() {
  try {
    const contexto = new AudioContext();
    const oscilador = contexto.createOscillator();
    const volume = contexto.createGain();

    oscilador.frequency.setValueAtTime(880, contexto.currentTime);
    volume.gain.setValueAtTime(0.15, contexto.currentTime);
    volume.gain.exponentialRampToValueAtTime(0.001, contexto.currentTime + 0.4);

    oscilador.connect(volume);
    volume.connect(contexto.destination);

    oscilador.start();
    oscilador.stop(contexto.currentTime + 0.4);

    oscilador.onended = () => {
      contexto.close();
    };
  } catch (erro) {
    console.error("Não foi possível reproduzir o som.", erro);
  }
}

export function EstabelecimentoRealtimeProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [quantidadePendentes, setQuantidadePendentes] = useState(0);
  const [ultimoPedidoId, setUltimoPedidoId] = useState<number | null>(null);
  const [versaoPedidos, setVersaoPedidos] = useState(0);
  const [toastVisivel, setToastVisivel] = useState(false);
  const [somNovosPedidos, setSomNovosPedidos] = useState(true);
  const [cancelamentoCliente, setCancelamentoCliente] = useState<{
    pedidoId: number;
    motivo: string | null;
  } | null>(null);

  const timerCancelamentoCliente = useRef<
    ReturnType<typeof setTimeout> | undefined
  >(undefined);
  const somRef = useRef(true);
  const estaNosNaoVistosRef = useRef(false);
  const timerToast = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );

  async function atualizarPendentes() {
    try {
      const resposta = await fetch(
        "http://127.0.0.1:8000/api/estabelecimento/resumo",
      );

      if (!resposta.ok) {
        return;
      }

      const resumo = await resposta.json();

      setQuantidadePendentes(resumo.aguardando_confirmacao ?? 0);
    } catch (erro) {
      console.error("Erro ao atualizar pedidos pendentes.", erro);
    }
  }

  useEffect(() => {
    const aba = searchParams.get("aba");

    estaNosNaoVistosRef.current =
      pathname === "/estabelecimento/pedidos" && aba === "nao-vistos";

    if (estaNosNaoVistosRef.current) {
      setToastVisivel(false);
    }
  }, [pathname, searchParams]);

  useEffect(() => {
    const configuracao = localStorage.getItem("izidelivery_som_pedidos");

    if (configuracao !== null) {
      const ligado = configuracao === "true";
      setSomNovosPedidos(ligado);
      somRef.current = ligado;
    }

    atualizarPendentes();
  }, []);

  useEffect(() => {
    somRef.current = somNovosPedidos;
  }, [somNovosPedidos]);

  useEffect(() => {
    let websocket: WebSocket | null = null;
    let reconexao: ReturnType<typeof setTimeout> | undefined;
    let ativo = true;

    function conectar() {
      websocket = new WebSocket("ws://127.0.0.1:8000/ws/pedidos");

      websocket.onmessage = (evento) => {
        const mensagem = JSON.parse(evento.data);

        if (mensagem.tipo === "novo_pedido") {
          setUltimoPedidoId(mensagem.pedido_id);
          setVersaoPedidos((versao) => versao + 1);

          setQuantidadePendentes((quantidade) => quantidade + 1);

          atualizarPendentes();

          if (somRef.current) {
            tocarSom();
          }

          if (estaNosNaoVistosRef.current) {
            setToastVisivel(false);
            return;
          }

          setToastVisivel(true);

          if (timerToast.current) {
            clearTimeout(timerToast.current);
          }

          timerToast.current = setTimeout(() => {
            setToastVisivel(false);
          }, 10000);

          return;
        }

        if (mensagem.tipo === "status_pedido_atualizado") {
          setVersaoPedidos((versao) => versao + 1);

          atualizarPendentes();

          if (
            mensagem.status === "Cancelado" &&
            mensagem.origem !== "estabelecimento"
          ) {
            setCancelamentoCliente({
              pedidoId: mensagem.pedido_id,
              motivo: mensagem.motivo ?? null,
            });

            if (timerCancelamentoCliente.current) {
              clearTimeout(timerCancelamentoCliente.current);
            }

            timerCancelamentoCliente.current = setTimeout(() => {
              setCancelamentoCliente(null);
            }, 4000);
          }
        }
      };

      websocket.onclose = () => {
        if (!ativo) {
          return;
        }

        reconexao = setTimeout(conectar, 2000);
      };
    }

    conectar();

    return () => {
      ativo = false;

      websocket?.close();

      if (reconexao) {
        clearTimeout(reconexao);
      }

      if (timerToast.current) {
        clearTimeout(timerToast.current);
      }

      if (timerCancelamentoCliente.current) {
        clearTimeout(timerCancelamentoCliente.current);
      }
    };
  }, []);

  function alternarSomPedidos() {
    setSomNovosPedidos((atual) => {
      const novo = !atual;

      localStorage.setItem("izidelivery_som_pedidos", String(novo));

      return novo;
    });
  }

  function abrirPedidosNovos() {
    setToastVisivel(false);

    router.push("/estabelecimento/pedidos?aba=nao-vistos&foco=toast");
  }

  return (
    <Contexto.Provider
      value={{
        quantidadePendentes,
        ultimoPedidoId,
        versaoPedidos,
        somNovosPedidos,
        ocultarToast: () => setToastVisivel(false),
        limparUltimoPedido: () => setUltimoPedidoId(null),
        alternarSomPedidos,
      }}
    >
      {children}

      {toastVisivel && quantidadePendentes > 0 && (
        <button
          type="button"
          onClick={abrirPedidosNovos}
          className="fixed bottom-5 right-5 z-[100] w-[calc(100%-2.5rem)] max-w-sm cursor-pointer rounded-2xl border border-gray-700 bg-gray-900 p-5 text-left text-white shadow-2xl transition-all duration-300 hover:-translate-y-1 hover:bg-black"
        >
          <div className="flex items-start gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-red-600 text-lg">
              🔔
            </div>

            <div className="min-w-0 flex-1">
              <p className="font-bold">
                {quantidadePendentes === 1
                  ? "Novo pedido aguardando confirmação"
                  : `${quantidadePendentes} pedidos aguardando confirmação`}
              </p>

              <p className="mt-1 text-sm text-gray-300">
                Clique para visualizar.
              </p>
            </div>

            <span className="rounded-full bg-red-600 px-2.5 py-1 text-xs font-bold">
              {quantidadePendentes}
            </span>
          </div>
        </button>
      )}

      {cancelamentoCliente && (
        <div className="fixed right-5 top-5 z-[150] w-[calc(100%-2.5rem)] max-w-sm rounded-2xl border border-red-200 bg-white p-4 shadow-2xl">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-600 text-xl font-bold text-white">
              ×
            </div>

            <div className="min-w-0 flex-1">
              <p className="font-bold text-gray-900">
                Pedido #{cancelamentoCliente.pedidoId} cancelado pelo cliente
              </p>

              <p className="mt-1 text-sm leading-5 text-gray-500">
                O cliente solicitou o cancelamento deste pedido.
              </p>

              {cancelamentoCliente.motivo && (
                <p className="mt-2 text-sm text-red-700">
                  Motivo: {cancelamentoCliente.motivo}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </Contexto.Provider>
  );
}

export function useEstabelecimentoRealtime() {
  const contexto = useContext(Contexto);

  if (!contexto) {
    throw new Error(
      "useEstabelecimentoRealtime deve ser usado dentro do provider",
    );
  }

  return contexto;
}
