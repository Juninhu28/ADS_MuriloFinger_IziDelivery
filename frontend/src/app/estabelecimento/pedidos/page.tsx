"use client";

import DetalhesItem from "../../DetalhesItem";

import { useEffect, useRef, useState } from "react";
import { normalizar } from "../../catalogo";
const dataLocal = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

import { useRouter, useSearchParams } from "next/navigation";

import { useEstabelecimentoRealtime } from "../EstabelecimentoRealtime";

type VisaoPedidos = "nao-vistos" | "andamento" | "historico";

type OrdenacaoPedidos = "numero" | "recentes";

type Pedido = {
  id: number;

  cliente: string;

  colaborativo: boolean;

  status: string;

  total: number;

  criado_em: string;

  atualizado_em: string;

  finalizado_em: string | null;

  tipo_entrega: "Entrega" | "Retirada";

  forma_pagamento: "Pix" | "Dinheiro" | null;

  motivo_status: string | null;

  endereco_logradouro: string | null;

  endereco_numero: string | null;

  endereco_complemento: string | null;

  endereco_bairro: string | null;

  endereco_cidade: string | null;

  endereco_referencia: string | null;
};

type ItemPedido = {
  id: number;

  produto_id: number;

  nome: string;

  quantidade: number;

  preco_unitario: number;

  subtotal: number;

  observacao: string | null;
  participante_apelido: string | null;
};

type AcaoMotivo = {
  tipo: "recusar" | "cancelar";

  pedidoId: number;
} | null;

type FeedbackAcao = {
  titulo: string;

  descricao: string;

  tipo: "sucesso" | "negativo" | "erro";
} | null;

export default function PedidosEstabelecimento() {
  const router = useRouter();

  const searchParams = useSearchParams();

  const [pedidos, setPedidos] = useState<Pedido[]>([]);

  const [carregando, setCarregando] = useState(true);

  const [erro, setErro] = useState("");

  const [pedidoAberto, setPedidoAberto] = useState<number | null>(null);

  const [itensPorPedido, setItensPorPedido] = useState<
    Record<number, ItemPedido[]>
  >({});

  const [carregandoItens, setCarregandoItens] = useState<number | null>(null);

  const [visao, setVisao] = useState<VisaoPedidos>("andamento");

  const [busca, setBusca] = useState("");
  const [hoje, setHoje] = useState(false);
  const [inicio, setInicio] = useState("");
  const [fim, setFim] = useState("");
  const [periodoAplicado, setPeriodoAplicado] = useState<{
    inicio: string;
    fim: string;
    hoje: boolean;
  } | null>(null);
  const [erroDatas, setErroDatas] = useState("");
  const [filtroStatus, setFiltroStatus] = useState("Todos");

  const [ordenacao, setOrdenacao] = useState<OrdenacaoPedidos>("numero");

  const [pedidosAnimando, setPedidosAnimando] = useState<number[]>([]);

  const [acaoMotivo, setAcaoMotivo] = useState<AcaoMotivo>(null);

  const [motivoAcao, setMotivoAcao] = useState("");

  const [erroModal, setErroModal] = useState("");

  const [enviandoAcao, setEnviandoAcao] = useState(false);

  const [feedbackAcao, setFeedbackAcao] = useState<FeedbackAcao>(null);

  const timerFeedback = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );

  const {
    quantidadePendentes,

    ultimoPedidoId,

    versaoPedidos,

    ocultarToast,

    limparUltimoPedido,
  } = useEstabelecimentoRealtime();

  function mostrarFeedback(
    titulo: string,

    descricao: string,

    tipo: "sucesso" | "negativo" | "erro" = "sucesso",
  ) {
    if (timerFeedback.current) {
      clearTimeout(timerFeedback.current);
    }

    setFeedbackAcao({
      titulo,

      descricao,

      tipo,
    });

    timerFeedback.current = setTimeout(() => {
      setFeedbackAcao(null);
    }, 2400);
  }

  async function carregarPedidos() {
    try {
      setErro("");

      const resposta = await fetch("http://127.0.0.1:8000/api/pedidos");

      if (!resposta.ok) {
        throw new Error("Erro ao buscar pedidos");
      }

      const dados = await resposta.json();

      setPedidos(dados);
    } catch (erro) {
      console.error(erro);

      setErro("Não foi possível carregar os pedidos.");
    } finally {
      setCarregando(false);
    }
  }

  async function atualizarStatus(
    pedidoId: number,

    status: string,

    motivo?: string,
  ) {
    try {
      setErro("");

      const resposta = await fetch(
        `http://127.0.0.1:8000/api/pedidos/${pedidoId}/status`,

        {
          method: "PATCH",

          headers: {
            "Content-Type": "application/json",
          },

          body: JSON.stringify({
            status,

            motivo: motivo || null,
          }),
        },
      );

      const dados = await resposta.json().catch(() => null);

      if (!resposta.ok) {
        const mensagem = dados?.detail || "Não foi possível alterar o status.";

        if (acaoMotivo) {
          setErroModal(mensagem);
        } else {
          setErro(mensagem);

          mostrarFeedback(`Pedido #${pedidoId}`, mensagem, "erro");
        }

        return false;
      }

      await carregarPedidos();

      return true;
    } catch (erro) {
      console.error(erro);

      const mensagem = "Não foi possível alterar o status.";

      if (acaoMotivo) {
        setErroModal(mensagem);
      } else {
        setErro(mensagem);

        mostrarFeedback(`Pedido #${pedidoId}`, mensagem, "erro");
      }

      return false;
    }
  }

  async function confirmarPedido(pedidoId: number) {
    const sucesso = await atualizarStatus(pedidoId, "Confirmado");

    if (sucesso) {
      mostrarFeedback(
        `Pedido #${pedidoId} confirmado`,

        "O pedido foi encaminhado para Em andamento.",
      );
    }
  }

  function abrirModalMotivo(tipo: "recusar" | "cancelar", pedidoId: number) {
    setAcaoMotivo({
      tipo,

      pedidoId,
    });

    setMotivoAcao("");

    setErroModal("");
  }

  function fecharModalMotivo() {
    if (enviandoAcao) {
      return;
    }

    setAcaoMotivo(null);

    setMotivoAcao("");

    setErroModal("");
  }

  async function confirmarAcaoMotivo() {
    if (!acaoMotivo) {
      return;
    }

    const acaoAtual = acaoMotivo;

    const motivo = motivoAcao.trim();

    if (motivo.length < 5) {
      setErroModal("Informe um motivo com pelo menos 5 caracteres.");

      return;
    }

    setEnviandoAcao(true);

    setErroModal("");

    const status = acaoAtual.tipo === "recusar" ? "Recusado" : "Cancelado";

    const sucesso = await atualizarStatus(acaoAtual.pedidoId, status, motivo);

    setEnviandoAcao(false);

    if (sucesso) {
      setAcaoMotivo(null);

      setMotivoAcao("");

      setErroModal("");

      if (acaoAtual.tipo === "recusar") {
        mostrarFeedback(
          `Pedido #${acaoAtual.pedidoId} recusado`,

          "A recusa e o respectivo motivo foram registrados no histórico.",

          "negativo",
        );
      } else {
        mostrarFeedback(
          `Pedido #${acaoAtual.pedidoId} cancelado`,

          "O cancelamento e o respectivo motivo foram registrados no histórico.",

          "negativo",
        );
      }
    }
  }

  async function alterarStatusOperacional(
    pedidoId: number,

    novoStatus: string,
  ) {
    const sucesso = await atualizarStatus(pedidoId, novoStatus);

    if (sucesso) {
      mostrarFeedback(
        `Pedido #${pedidoId} atualizado`,

        `Novo status: ${novoStatus}.`,
      );
    }
  }

  async function alternarItens(pedidoId: number) {
    if (pedidoAberto === pedidoId) {
      setPedidoAberto(null);

      return;
    }

    setPedidoAberto(pedidoId);

    if (itensPorPedido[pedidoId]) {
      return;
    }

    setCarregandoItens(pedidoId);

    try {
      const resposta = await fetch(
        `http://127.0.0.1:8000/api/pedidos/${pedidoId}/itens`,
      );

      if (resposta.ok) {
        const itens = await resposta.json();

        setItensPorPedido((atuais) => ({
          ...atuais,

          [pedidoId]: itens,
        }));
      }
    } finally {
      setCarregandoItens(null);
    }
  }

  function corStatus(status: string) {
    switch (status) {
      case "Aguardando Confirmação":
        return "bg-yellow-500 text-white";

      case "Confirmado":
        return "bg-blue-600 text-white";

      case "Em Preparação":
        return "bg-orange-500 text-white";

      case "Pronto":
        return "bg-purple-600 text-white";

      case "Saiu para Entrega":
        return "bg-cyan-600 text-white";

      case "Concluído":
        return "bg-green-600 text-white";

      case "Recusado":
        return "bg-red-600 text-white";

      case "Cancelado":
        return "bg-red-700 text-white";

      default:
        return "bg-gray-600 text-white";
    }
  }

  function proximoStatus(pedido: Pedido) {
    switch (pedido.status) {
      case "Confirmado":
        return "Em Preparação";

      case "Em Preparação":
        return "Pronto";

      case "Pronto":
        return pedido.tipo_entrega === "Entrega"
          ? "Saiu para Entrega"
          : "Concluído";

      case "Saiu para Entrega":
        return "Concluído";

      default:
        return null;
    }
  }

  function podeCancelarPedido(pedido: Pedido) {
    return [
      "Confirmado",

      "Em Preparação",

      "Pronto",

      "Saiu para Entrega",
    ].includes(pedido.status);
  }

  function formatarData(data: string | null) {
    if (!data) {
      return null;
    }

    return new Date(data).toLocaleString("pt-BR");
  }

  function rotuloFinalizacao(status: string) {
    switch (status) {
      case "Concluído":
        return "Concluído em";

      case "Recusado":
        return "Recusado em";

      case "Cancelado":
        return "Cancelado em";

      default:
        return "Finalizado em";
    }
  }

  function animarPedidos(ids: number[]) {
    if (ids.length === 0) {
      return;
    }

    setPedidosAnimando((atuais) => [...new Set([...atuais, ...ids])]);

    setTimeout(() => {
      setPedidosAnimando((atuais) => atuais.filter((id) => !ids.includes(id)));
    }, 5000);
  }

  function rolarParaPedido(pedidoId: number, tentativa = 0) {
    const elemento = document.getElementById(`pedido-${pedidoId}`);

    if (elemento) {
      elemento.scrollIntoView({
        behavior: "smooth",

        block: "center",
      });

      return;
    }

    if (tentativa < 10) {
      setTimeout(() => {
        rolarParaPedido(pedidoId, tentativa + 1);
      }, 200);
    }
  }

  function mudarVisao(novaVisao: VisaoPedidos) {
    setVisao(novaVisao);
    setBusca("");

    setFiltroStatus("Todos");

    if (novaVisao === "nao-vistos") {
      ocultarToast();

      router.replace("/estabelecimento/pedidos?aba=nao-vistos");

      return;
    }

    if (novaVisao === "historico") {
      router.replace("/estabelecimento/pedidos?aba=historico");

      return;
    }

    router.replace("/estabelecimento/pedidos?aba=andamento");
  }

  useEffect(() => {
    carregarPedidos();

    return () => {
      if (timerFeedback.current) {
        clearTimeout(timerFeedback.current);
      }
    };
  }, []);

  useEffect(() => {
    if (versaoPedidos > 0) {
      carregarPedidos();
    }
  }, [versaoPedidos]);

  useEffect(() => {
    const aba = searchParams.get("aba");

    if (aba === "nao-vistos") {
      setVisao("nao-vistos");

      setFiltroStatus("Todos");

      ocultarToast();

      return;
    }

    if (aba === "historico") {
      setVisao("historico");

      setFiltroStatus("Todos");

      return;
    }

    setVisao("andamento");
  }, [searchParams]);

  useEffect(() => {
    if (!ultimoPedidoId) {
      return;
    }

    if (visao === "nao-vistos") {
      ocultarToast();

      animarPedidos([ultimoPedidoId]);

      setTimeout(() => {
        rolarParaPedido(ultimoPedidoId);
      }, 300);
    }

    limparUltimoPedido();
  }, [ultimoPedidoId, visao]);

  useEffect(() => {
    const foco = searchParams.get("foco");

    if (foco !== "toast" || visao !== "nao-vistos" || carregando) {
      return;
    }

    const pendentes = pedidos

      .filter((pedido) => pedido.status === "Aguardando Confirmação")

      .map((pedido) => pedido.id);

    if (pendentes.length > 0) {
      animarPedidos(pendentes);

      setTimeout(() => {
        rolarParaPedido(pendentes[0]);
      }, 300);
    }

    router.replace("/estabelecimento/pedidos?aba=nao-vistos");
  }, [searchParams, visao, carregando, pedidos, router]);

  const statusFinalizados = ["Concluído", "Recusado", "Cancelado"];

  const pedidosDaVisao = pedidos.filter((pedido) => {
    if (visao === "nao-vistos") {
      return pedido.status === "Aguardando Confirmação";
    }

    if (visao === "historico") {
      return statusFinalizados.includes(pedido.status);
    }

    return (
      !statusFinalizados.includes(pedido.status) &&
      pedido.status !== "Aguardando Confirmação"
    );
  });

  const dataHoje = dataLocal(new Date());
  const dataValida = (v: string) =>
    /^\d{4}-\d{2}-\d{2}$/.test(v) &&
    v >= "1900-01-01" &&
    !Number.isNaN(new Date(v + "T12:00:00").getTime()) &&
    dataLocal(new Date(v + "T12:00:00")) === v;
  function aplicarPeriodo() {
    if (hoje) {
      setPeriodoAplicado({ inicio: "", fim: "", hoje: true });
      setErroDatas("");
      return;
    }
    if (!inicio && !fim) {
      setPeriodoAplicado(null);
      setErroDatas("");
      return;
    }
    if (
      !dataValida(inicio) ||
      !dataValida(fim) ||
      inicio > fim ||
      fim > dataHoje
    ) {
      setErroDatas(
        "Informe as duas datas válidas, em ordem crescente e sem datas futuras.",
      );
      return;
    }
    const maximo = new Date(inicio + "T12:00:00");
    const mes = maximo.getMonth();
    maximo.setFullYear(maximo.getFullYear() + 1);
    if (maximo.getMonth() !== mes) maximo.setDate(0);
    if (fim > dataLocal(maximo)) {
      setErroDatas("O intervalo máximo é de um ano.");
      return;
    }
    setPeriodoAplicado({ inicio, fim, hoje: false });
    setErroDatas("");
  }
  const pedidosFiltrados = pedidosDaVisao
    .filter((pedido) => {
      const termo = normalizar(busca).replace(/^#/, "");
      if (
        termo &&
        (/^\d+$/.test(termo)
          ? String(pedido.id) !== termo
          : !normalizar(pedido.cliente || "").includes(termo))
      )
        return false;
      if (visao !== "historico") return true;
      const data = dataLocal(
        new Date(pedido.finalizado_em || pedido.criado_em),
      );
      return (
        !periodoAplicado ||
        (periodoAplicado.hoje
          ? data === dataHoje
          : data >= periodoAplicado.inicio && data <= periodoAplicado.fim)
      );
    })

    .filter((pedido) => {
      if (filtroStatus === "Todos") {
        return true;
      }

      return pedido.status === filtroStatus;
    })

    .sort((pedidoA, pedidoB) => {
      if (ordenacao === "recentes") {
        const dataA = new Date(
          pedidoA.atualizado_em || pedidoA.criado_em,
        ).getTime();

        const dataB = new Date(
          pedidoB.atualizado_em || pedidoB.criado_em,
        ).getTime();

        if (dataB !== dataA) {
          return dataB - dataA;
        }
      }

      return pedidoB.id - pedidoA.id;
    });

  function agruparItensPorParticipante(itens: ItemPedido[]) {
    const grupos = new Map<string, ItemPedido[]>();

    for (const item of itens) {
      const apelido = item.participante_apelido?.trim() || "Pedido individual";
      const grupoAtual = grupos.get(apelido) ?? [];
      grupoAtual.push(item);
      grupos.set(apelido, grupoAtual);
    }

    return Array.from(grupos.entries()).map(([apelido, itensGrupo]) => ({
      apelido,
      itens: itensGrupo,
      subtotal: itensGrupo.reduce((total, item) => total + item.subtotal, 0),
      quantidade: itensGrupo.reduce(
        (total, item) => total + item.quantidade,
        0,
      ),
    }));
  }

  function pedidoTemParticipantes(itens: ItemPedido[]) {
    return itens.some((item) => Boolean(item.participante_apelido?.trim()));
  }

  return (
    <>
      <main className="min-h-screen bg-gray-100 p-4 sm:p-8">
        <div className="mx-auto max-w-6xl">
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-gray-900">Pedidos</h1>

            <p className="mt-2 text-gray-500">
              Acompanhe os pedidos recebidos pelos clientes.
            </p>

            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => mudarVisao("nao-vistos")}
                className={`cursor-pointer rounded-lg px-4 py-2 font-medium transition ${
                  visao === "nao-vistos"
                    ? "bg-red-600 text-white shadow-sm"
                    : "bg-white text-gray-700 shadow-sm hover:bg-gray-50"
                }`}
              >
                Não vistos
                {quantidadePendentes > 0 && (
                  <span
                    className={`ml-2 inline-flex min-w-6 items-center justify-center rounded-full px-2 py-0.5 text-xs font-bold shadow-sm ${
                      visao === "nao-vistos"
                        ? "bg-white text-red-600 ring-1 ring-white/70"
                        : "bg-red-600 text-white ring-2 ring-red-100"
                    }`}
                  >
                    {quantidadePendentes}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => mudarVisao("andamento")}
                className={`cursor-pointer rounded-lg px-4 py-2 font-medium transition ${
                  visao === "andamento"
                    ? "bg-red-600 text-white shadow-sm"
                    : "bg-white text-gray-700 shadow-sm hover:bg-gray-50"
                }`}
              >
                Em andamento
              </button>

              <button
                type="button"
                onClick={() => mudarVisao("historico")}
                className={`cursor-pointer rounded-lg px-4 py-2 font-medium transition ${
                  visao === "historico"
                    ? "bg-red-600 text-white shadow-sm"
                    : "bg-white text-gray-700 shadow-sm hover:bg-gray-50"
                }`}
              >
                Histórico
              </button>
            </div>

            <div className="mt-4 flex flex-wrap items-end gap-4">
              <label className="text-sm font-medium text-gray-700">
                Buscar pedido
                <input
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  placeholder="Número exato ou nome do cliente"
                  className="mt-1 block w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-900 sm:w-72"
                />
              </label>
              {visao === "historico" && (
                <div className="flex flex-wrap items-end gap-3">
                  <label className="flex items-center gap-2 rounded-lg border bg-white px-3 py-2 text-sm text-gray-700">
                    <input
                      type="checkbox"
                      checked={hoje}
                      onChange={(e) => {
                        setHoje(e.target.checked);
                        setErroDatas("");
                      }}
                    />{" "}
                    Hoje
                  </label>
                  <label className="text-sm text-gray-700">
                    Finalizado de
                    <input
                      type="date"
                      value={inicio}
                      max={dataHoje}
                      disabled={hoje}
                      onChange={(e) => {
                        setInicio(e.target.value);
                        setErroDatas("");
                      }}
                      className="mt-1 block rounded-lg border border-gray-300 bg-white p-2 disabled:opacity-50"
                    />
                  </label>
                  <label className="text-sm text-gray-700">
                    Até
                    <input
                      type="date"
                      value={fim}
                      max={dataHoje}
                      disabled={hoje}
                      onChange={(e) => {
                        setFim(e.target.value);
                        setErroDatas("");
                      }}
                      className="mt-1 block rounded-lg border border-gray-300 bg-white p-2 disabled:opacity-50"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={aplicarPeriodo}
                    className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
                  >
                    Filtrar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setHoje(false);
                      setInicio("");
                      setFim("");
                      setPeriodoAplicado(null);
                      setErroDatas("");
                    }}
                    className="rounded-lg border bg-white px-3 py-2 text-sm text-gray-700"
                  >
                    Limpar
                  </button>
                  {periodoAplicado && (
                    <p className="w-full text-xs text-gray-500">
                      Período aplicado:{" "}
                      {periodoAplicado.hoje
                        ? "Hoje"
                        : `${periodoAplicado.inicio.split("-").reverse().join("/")} a ${periodoAplicado.fim.split("-").reverse().join("/")}`}
                    </p>
                  )}
                  {erroDatas && (
                    <p role="alert" className="w-full text-sm text-red-600">
                      {erroDatas}
                    </p>
                  )}
                </div>
              )}
              {visao !== "nao-vistos" && (
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">
                    Filtrar por status
                  </label>

                  <select
                    value={filtroStatus}
                    onChange={(evento) => setFiltroStatus(evento.target.value)}
                    className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-900 shadow-sm"
                  >
                    <option value="Todos">Todos</option>

                    {visao === "andamento" ? (
                      <>
                        <option value="Confirmado">Confirmado</option>

                        <option value="Em Preparação">Em Preparação</option>

                        <option value="Pronto">Pronto</option>

                        <option value="Saiu para Entrega">
                          Saiu para Entrega
                        </option>
                      </>
                    ) : (
                      <>
                        <option value="Concluído">Concluído</option>

                        <option value="Recusado">Recusado</option>

                        <option value="Cancelado">Cancelado</option>
                      </>
                    )}
                  </select>
                </div>
              )}

              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Ordenar pedidos
                </label>

                <select
                  value={ordenacao}
                  onChange={(evento) =>
                    setOrdenacao(evento.target.value as OrdenacaoPedidos)
                  }
                  className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-900 shadow-sm"
                >
                  <option value="numero">Número do pedido</option>

                  <option value="recentes">Atualizados recentemente</option>
                </select>
              </div>
            </div>
          </div>

          {erro && (
            <div className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-red-700">
              {erro}
            </div>
          )}

          {carregando && <p className="text-gray-600">Carregando pedidos...</p>}

          <div className="space-y-4">
            {!carregando && pedidosFiltrados.length === 0 && (
              <div className="rounded-2xl border border-dashed border-gray-300 bg-white p-10 text-center text-gray-500 shadow-sm">
                {visao === "nao-vistos"
                  ? "Nenhum pedido aguardando confirmação."
                  : "Nenhum pedido encontrado."}
              </div>
            )}

            {pedidosFiltrados.map((pedido) => (
              <div
                key={pedido.id}
                id={`pedido-${pedido.id}`}
                className={`rounded-2xl border bg-white p-5 shadow-sm transition-all sm:p-6 ${
                  pedidosAnimando.includes(pedido.id)
                    ? "animate-pedido-entrando border-red-300 ring-2 ring-red-500 shadow-lg"
                    : "border-gray-200"
                }`}
              >
                {pedidosAnimando.includes(pedido.id) && (
                  <div className="mb-4 flex items-center gap-2 rounded-lg bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
                    <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-red-600" />
                    Novo pedido recebido
                  </div>
                )}

                <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-3">
                      <h2 className="text-xl font-bold text-gray-900">
                        Pedido #{pedido.id}
                      </h2>

                      <span
                        className={`rounded-full px-3 py-1 text-sm font-medium ${corStatus(
                          pedido.status,
                        )}`}
                      >
                        {pedido.status}
                      </span>

                      {pedido.colaborativo && (
                        <span className="rounded-full bg-violet-100 px-3 py-1 text-sm font-semibold text-violet-700">
                          Colaborativo
                        </span>
                      )}
                    </div>

                    <p className="mt-3 text-gray-700">
                      {pedido.colaborativo ? "Responsável:" : "Cliente:"}{" "}
                      <span className="font-medium">{pedido.cliente}</span>
                    </p>

                    <div className="mt-2 space-y-1 text-sm text-gray-500">
                      <p>
                        Recebido em:{" "}
                        <span className="font-medium text-gray-600">
                          {formatarData(pedido.criado_em)}
                        </span>
                      </p>

                      {visao === "historico" && pedido.finalizado_em && (
                        <p>
                          {rotuloFinalizacao(pedido.status)}:{" "}
                          <span className="font-semibold text-gray-700">
                            {formatarData(pedido.finalizado_em)}
                          </span>
                        </p>
                      )}
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2">
                      <span className="rounded-lg bg-gray-100 px-3 py-1.5 text-sm font-medium text-gray-700">
                        {pedido.tipo_entrega}
                      </span>

                      {pedido.forma_pagamento && (
                        <span className="rounded-lg bg-gray-100 px-3 py-1.5 text-sm font-medium text-gray-700">
                          {pedido.forma_pagamento}
                        </span>
                      )}
                    </div>

                    {pedido.tipo_entrega === "Retirada" && (
                      <div className="mt-4 rounded-xl bg-blue-50 p-4 text-sm text-blue-800">
                        <p className="font-semibold">
                          Retirada no estabelecimento
                        </p>

                        <p className="mt-1">O cliente irá retirar o pedido.</p>
                      </div>
                    )}

                    {pedido.tipo_entrega === "Entrega" &&
                      pedido.endereco_logradouro && (
                        <div className="mt-4 rounded-xl bg-gray-50 p-4 text-sm text-gray-600">
                          <p className="font-semibold text-gray-800">
                            Endereço de entrega
                          </p>

                          <p className="mt-1">
                            {pedido.endereco_logradouro},{" "}
                            {pedido.endereco_numero}
                            {pedido.endereco_complemento &&
                              ` - ${pedido.endereco_complemento}`}
                          </p>

                          <p>
                            {pedido.endereco_bairro} - {pedido.endereco_cidade}
                          </p>

                          {pedido.endereco_referencia && (
                            <p>Referência: {pedido.endereco_referencia}</p>
                          )}
                        </div>
                      )}

                    {(pedido.status === "Recusado" ||
                      pedido.status === "Cancelado") &&
                      pedido.motivo_status && (
                        <div className="mt-4 rounded-xl border border-red-100 bg-red-50 p-4 text-sm text-red-700">
                          <p className="font-semibold">
                            {pedido.status === "Recusado"
                              ? "Motivo da recusa"
                              : "Motivo do cancelamento"}
                          </p>

                          <p className="mt-1">{pedido.motivo_status}</p>
                        </div>
                      )}
                  </div>

                  <div className="w-full lg:w-72 lg:shrink-0">
                    {pedido.status === "Aguardando Confirmação" ? (
                      <div className="rounded-xl border border-yellow-200 bg-yellow-50 p-4">
                        <p className="text-sm font-semibold text-yellow-900">
                          Pedido aguardando confirmação
                        </p>

                        <div className="mt-4 grid grid-cols-2 gap-3">
                          <button
                            type="button"
                            onClick={() => confirmarPedido(pedido.id)}
                            className="cursor-pointer rounded-lg bg-green-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-green-700"
                          >
                            Confirmar
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              abrirModalMotivo("recusar", pedido.id)
                            }
                            className="cursor-pointer rounded-lg bg-red-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-red-700"
                          >
                            Recusar
                          </button>
                        </div>
                      </div>
                    ) : proximoStatus(pedido) ? (
                      <div>
                        <label className="mb-1 block text-sm font-medium text-gray-700">
                          Alterar status
                        </label>

                        <select
                          value={pedido.status}
                          onChange={(evento) =>
                            alterarStatusOperacional(
                              pedido.id,

                              evento.target.value,
                            )
                          }
                          className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-900 shadow-sm"
                        >
                          <option value={pedido.status}>{pedido.status}</option>

                          <option value={proximoStatus(pedido)!}>
                            {proximoStatus(pedido)}
                          </option>
                        </select>

                        {podeCancelarPedido(pedido) && (
                          <button
                            type="button"
                            onClick={() =>
                              abrirModalMotivo("cancelar", pedido.id)
                            }
                            className="mt-3 w-full cursor-pointer rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-red-700"
                          >
                            Cancelar pedido
                          </button>
                        )}
                      </div>
                    ) : (
                      <div
                        className={`rounded-lg px-4 py-3 text-sm font-medium ${
                          pedido.status === "Concluído"
                            ? "bg-green-50 text-green-700"
                            : "bg-gray-100 text-gray-600"
                        }`}
                      >
                        {pedido.status}
                      </div>
                    )}

                    <div className="mt-5 lg:text-right">
                      <p className="text-sm text-gray-500">Total do pedido</p>

                      <p className="mt-1 text-2xl font-bold text-red-600">
                        R$ {pedido.total.toFixed(2).replace(".", ",")}
                      </p>

                      <button
                        type="button"
                        onClick={() => alternarItens(pedido.id)}
                        className="mt-4 cursor-pointer rounded-lg border border-gray-300 bg-white px-4 py-2 font-medium text-gray-700 transition hover:bg-gray-100"
                      >
                        {pedidoAberto === pedido.id
                          ? "Ocultar itens"
                          : "Ver itens"}
                      </button>
                    </div>
                  </div>
                </div>

                {pedidoAberto === pedido.id && (
                  <div className="mt-6 border-t border-gray-200 pt-5">
                    <h3 className="mb-4 font-semibold text-gray-900">
                      Itens do pedido
                    </h3>

                    {carregandoItens === pedido.id ? (
                      <p className="text-gray-500">Carregando itens...</p>
                    ) : (
                      (() => {
                        const itens = itensPorPedido[pedido.id] ?? [];
                        const colaborativo = pedidoTemParticipantes(itens);

                        if (!colaborativo) {
                          return (
                            <div className="space-y-3">
                              {itens.map((item) => (
                                <div
                                  key={item.id}
                                  className="flex items-start justify-between gap-6 border-b border-gray-100 pb-3"
                                >
                                  <div className="min-w-0 flex-1">
                                    <p className="break-words font-medium text-gray-900">
                                      {item.quantidade}x {item.nome}
                                    </p>

                                    <p className="text-sm text-gray-500">
                                      R${" "}
                                      {item.preco_unitario
                                        .toFixed(2)
                                        .replace(".", ",")}{" "}
                                      cada
                                    </p>

                                    <DetalhesItem
                                      observacao={item.observacao}
                                    />
                                  </div>

                                  <span className="shrink-0 whitespace-nowrap font-semibold text-gray-900">
                                    R${" "}
                                    {item.subtotal.toFixed(2).replace(".", ",")}
                                  </span>
                                </div>
                              ))}
                            </div>
                          );
                        }

                        const grupos = agruparItensPorParticipante(itens);

                        return (
                          <div>
                            <div className="mb-4 flex flex-wrap items-center gap-2">
                              <span className="rounded-full bg-violet-100 px-3 py-1 text-xs font-bold uppercase tracking-wide text-violet-700">
                                Pedido colaborativo
                              </span>
                              <span className="text-sm text-gray-500">
                                {grupos.length}{" "}
                                {grupos.length === 1
                                  ? "participante"
                                  : "participantes"}
                              </span>
                            </div>

                            <div className="grid gap-4 lg:grid-cols-2">
                              {grupos.map((grupo) => (
                                <div
                                  key={grupo.apelido}
                                  className="overflow-hidden rounded-xl border border-gray-200 bg-gray-50"
                                >
                                  <div className="flex items-center justify-between gap-4 border-b border-gray-200 bg-white px-4 py-3">
                                    <div className="flex min-w-0 items-center gap-3">
                                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-red-100 font-bold text-red-600">
                                        {grupo.apelido.charAt(0).toUpperCase()}
                                      </div>
                                      <div className="min-w-0">
                                        <p className="truncate font-bold text-gray-900">
                                          {grupo.apelido}
                                        </p>
                                        <p className="text-xs text-gray-500">
                                          {grupo.quantidade}{" "}
                                          {grupo.quantidade === 1
                                            ? "item"
                                            : "itens"}
                                        </p>
                                      </div>
                                    </div>

                                    <span className="shrink-0 text-sm font-bold text-gray-900">
                                      R${" "}
                                      {grupo.subtotal
                                        .toFixed(2)
                                        .replace(".", ",")}
                                    </span>
                                  </div>

                                  <div className="space-y-3 p-4">
                                    {grupo.itens.map((item) => (
                                      <div
                                        key={item.id}
                                        className="flex items-start justify-between gap-4 border-b border-gray-200 pb-3 last:border-0 last:pb-0"
                                      >
                                        <div className="min-w-0 flex-1">
                                          <p className="font-medium text-gray-900">
                                            {item.quantidade}x {item.nome}
                                          </p>
                                          <p className="mt-0.5 text-xs text-gray-500">
                                            R${" "}
                                            {item.preco_unitario
                                              .toFixed(2)
                                              .replace(".", ",")}{" "}
                                            cada
                                          </p>

                                          <DetalhesItem
                                            observacao={item.observacao}
                                          />
                                        </div>

                                        <span className="shrink-0 text-sm font-semibold text-gray-900">
                                          R${" "}
                                          {item.subtotal
                                            .toFixed(2)
                                            .replace(".", ",")}
                                        </span>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        );
                      })()
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </main>

      {acaoMotivo && (
        <div
          className="fixed inset-0 z-[200] flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
          onMouseDown={(evento) => {
            if (evento.target === evento.currentTarget) {
              fecharModalMotivo();
            }
          }}
        >
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-5">
              <div>
                <h2 className="text-xl font-bold text-gray-900">
                  {acaoMotivo.tipo === "recusar"
                    ? "Recusar pedido"
                    : "Cancelar pedido"}
                </h2>

                <p className="mt-2 text-sm text-gray-500">
                  {acaoMotivo.tipo === "recusar"
                    ? "Informe ao cliente por que o estabelecimento não poderá aceitar este pedido."
                    : "Informe o motivo do cancelamento. Esta informação ficará registrada no pedido."}
                </p>
              </div>

              <button
                type="button"
                onClick={fecharModalMotivo}
                className="cursor-pointer text-2xl leading-none text-gray-400 hover:text-gray-700"
              >
                ×
              </button>
            </div>

            <textarea
              value={motivoAcao}
              onChange={(evento) => {
                setMotivoAcao(evento.target.value);

                setErroModal("");
              }}
              maxLength={500}
              rows={5}
              autoFocus
              placeholder={
                acaoMotivo.tipo === "recusar"
                  ? "Ex.: Produto indisponível no momento..."
                  : "Ex.: Cliente não foi localizado no endereço informado..."
              }
              className="mt-5 w-full resize-none rounded-xl border border-gray-300 px-4 py-3 text-gray-900 outline-none transition focus:border-red-500 focus:ring-2 focus:ring-red-100"
            />

            <div className="mt-2 flex items-center justify-between">
              <p className="text-xs text-gray-400">Mínimo de 5 caracteres</p>

              <p className="text-xs text-gray-400">{motivoAcao.length}/500</p>
            </div>

            {erroModal && (
              <div className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
                {erroModal}
              </div>
            )}

            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={fecharModalMotivo}
                disabled={enviandoAcao}
                className="cursor-pointer rounded-lg border border-gray-300 px-5 py-2.5 font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
              >
                Voltar
              </button>

              <button
                type="button"
                onClick={confirmarAcaoMotivo}
                disabled={enviandoAcao || motivoAcao.trim().length < 5}
                className="cursor-pointer rounded-lg bg-red-600 px-5 py-2.5 font-semibold text-white shadow-sm transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {enviandoAcao
                  ? "Salvando..."
                  : acaoMotivo.tipo === "recusar"
                    ? "Confirmar recusa"
                    : "Confirmar cancelamento"}
              </button>
            </div>
          </div>
        </div>
      )}

      {feedbackAcao && (
        <div
          className={`fixed right-5 top-5 z-[300] w-[calc(100%-2.5rem)] max-w-sm rounded-2xl border bg-white p-4 shadow-2xl ${
            feedbackAcao.tipo === "sucesso"
              ? "border-green-200"
              : feedbackAcao.tipo === "negativo"
                ? "border-red-200"
                : "border-amber-200"
          }`}
        >
          <div className="flex items-start gap-3">
            <div
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-lg font-bold text-white ${
                feedbackAcao.tipo === "sucesso"
                  ? "bg-green-600"
                  : feedbackAcao.tipo === "negativo"
                    ? "bg-red-600"
                    : "bg-amber-500"
              }`}
            >
              {feedbackAcao.tipo === "sucesso"
                ? "✓"
                : feedbackAcao.tipo === "negativo"
                  ? "×"
                  : "!"}
            </div>

            <div>
              <p className="font-semibold text-gray-900">
                {feedbackAcao.titulo}
              </p>

              <p className="mt-1 text-sm text-gray-500">
                {feedbackAcao.descricao}
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
