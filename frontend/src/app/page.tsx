"use client";

import "./mobile.css";

import DetalhesItem from "./DetalhesItem";

import { useEffect, useRef, useState } from "react";
import {
  carregarCatalogo,
  identidadePadrao,
  normalizar,
  type Adicional,
  type Identidade,
} from "./catalogo";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000";

const WS_URL = process.env.NEXT_PUBLIC_WS_URL ?? "ws://127.0.0.1:8000";

type Produto = {
  id: number;
  grupo_id?: number | null;
  grupo_nome?: string | null;
  nome: string;
  descricao: string;
  preco: number;
  imagem_url: string | null;
};

type ItemCarrinho = {
  produto: Produto;
  quantidade: number;
  observacao: string;
};

type ParticipanteCarrinhoColaborativo = {
  id: number;
  apelido: string;
  eh_criador: boolean;
  status: "Escolhendo" | "Concluido";
  entrou_em: string;
  concluido_em: string | null;
};

type ItemCarrinhoColaborativo = {
  id: number;
  participante_id: number;
  participante_apelido: string;
  participante_eh_criador: boolean;
  produto_id: number;
  produto_nome: string;
  produto_descricao: string | null;
  imagem_url: string | null;
  quantidade: number;
  observacao: string | null;
  preco_unitario: number;
  subtotal: number;
};

type CarrinhoColaborativo = {
  id: number;
  status: "Aberto" | "Finalizando" | "Finalizado" | "Encerrado";
  criador_nome: string;
  pedido_id: number | null;
  criado_em: string;
  atualizado_em: string;
  eh_criador: boolean;
  participante_atual: ParticipanteCarrinhoColaborativo;
  participantes: ParticipanteCarrinhoColaborativo[];
  itens: ItemCarrinhoColaborativo[];
  total: number;
  concluidos: number;
  total_participantes: number;
  todos_concluidos: boolean;
};

type ConviteCarrinhoColaborativo = {
  id: number;
  status: "Aberto" | "Finalizando" | "Finalizado" | "Encerrado";
  criador_nome: string;
  total_participantes: number;
  disponivel_para_entrada: boolean;
};

type Endereco = {
  id: number;
  cliente_id: number;
  logradouro: string;
  numero: string;
  complemento: string | null;
  bairro: string;
  cidade: string;
  referencia: string | null;
};

type TipoEntrega = "Entrega" | "Retirada";

type FormaPagamento = "Pix" | "Dinheiro";

type EtapaCheckout =
  | "identificacao"
  | "entrega"
  | "pagamento"
  | "confirmacao"
  | "pedido_enviado";

type ClienteSessao = {
  id: number;
  nome: string;
  telefone: string;
};

type PedidoCriado = {
  id: number;
  status: string;
  tipo_entrega: TipoEntrega;
  forma_pagamento: FormaPagamento | null;
  total: number;
  motivo_status: string | null;
};

type PedidoHistoricoCliente = {
  id: number;
  status: string;
  total: number;
  criado_em: string;
  tipo_entrega: string;
  forma_pagamento: string | null;
};

type NotificacaoPedido = {
  titulo: string;
  descricao: string;
  status: string;
  tipo: "sucesso" | "negativo" | "erro";
} | null;

export default function Home() {
  const [identidade, setIdentidade] = useState<Identidade>(identidadePadrao);
  const [adicionais, setAdicionais] = useState<Adicional[]>([]);
  const [selecionados, setSelecionados] = useState<number[]>([]);
  const [buscaProduto, setBuscaProduto] = useState("");
  const [categoriaAtual, setCategoriaAtual] = useState("");
  const [compacto, setCompacto] = useState(false);
  const [animarCarrinho, setAnimarCarrinho] = useState(false);
  const [avisoCatalogo, setAvisoCatalogo] = useState("");
  const timerCarrinho = useRef<ReturnType<typeof setTimeout> | null>(null);
  const topoVitrine = useRef<HTMLDivElement | null>(null);
  const animacaoCarrinho = () => {
    if (timerCarrinho.current) clearTimeout(timerCarrinho.current);
    setAnimarCarrinho(true);
    timerCarrinho.current = setTimeout(() => setAnimarCarrinho(false), 850);
  };
  useEffect(() => {
    carregarCatalogo()
      .then((d) => {
        if (d.identidade) setIdentidade(d.identidade);
        setAdicionais(d.adicionais.filter((a) => a.ativo));
      })
      .catch(() =>
        setAvisoCatalogo(
          "Não foi possível carregar a identidade do estabelecimento.",
        ),
      );
    return () => {
      if (timerCarrinho.current) clearTimeout(timerCarrinho.current);
    };
  }, []);
  const [produtos, setProdutos] = useState<Produto[]>([]);
  const [carrinho, setCarrinho] = useState<ItemCarrinho[]>([]);
  const [carrinhoCarregado, setCarrinhoCarregado] = useState(false);
  const [carrinhoColaborativo, setCarrinhoColaborativo] =
    useState<CarrinhoColaborativo | null>(null);
  const [sessaoTokenColaborativa, setSessaoTokenColaborativa] = useState("");
  const [participanteTokenColaborativo, setParticipanteTokenColaborativo] =
    useState("");
  const [modalColaborativoAberto, setModalColaborativoAberto] = useState(false);
  const [erroColaborativo, setErroColaborativo] = useState("");
  const [carregandoColaborativo, setCarregandoColaborativo] = useState(false);
  const [adicionandoProdutoColaborativo, setAdicionandoProdutoColaborativo] =
    useState(false);
  const [linkCopiado, setLinkCopiado] = useState(false);
  const [conviteColaborativo, setConviteColaborativo] =
    useState<ConviteCarrinhoColaborativo | null>(null);
  const [apelidoColaborativo, setApelidoColaborativo] = useState("");
  const [carregandoConviteColaborativo, setCarregandoConviteColaborativo] =
    useState(false);
  const [erroConviteColaborativo, setErroConviteColaborativo] = useState("");
  const [confirmacaoConclusaoAberta, setConfirmacaoConclusaoAberta] =
    useState(false);
  const [finalizandoParticipacao, setFinalizandoParticipacao] = useState(false);
  const [participanteParaRemover, setParticipanteParaRemover] =
    useState<ParticipanteCarrinhoColaborativo | null>(null);
  const [removendoParticipante, setRemovendoParticipante] = useState(false);
  const [erroRemocaoParticipante, setErroRemocaoParticipante] = useState("");
  const [confirmacaoSaidaColaborativa, setConfirmacaoSaidaColaborativa] =
    useState<"encerrar" | "sair" | null>(null);
  const [erroSaidaColaborativa, setErroSaidaColaborativa] = useState("");
  const [avisoColaborativo, setAvisoColaborativo] = useState<{
    titulo: string;
    descricao: string;
  } | null>(null);
  const sessaoColaborativaBloqueadaRef = useRef("");
  const [telefone, setTelefone] = useState("");
  const [clienteId, setClienteId] = useState<number | null>(null);
  const [nomeCliente, setNomeCliente] = useState("");
  const [clienteEncontrado, setClienteEncontrado] = useState(false);
  const [clienteLogado, setClienteLogado] = useState(false);
  const [menuContaAberto, setMenuContaAberto] = useState(false);
  const [historicoAberto, setHistoricoAberto] = useState(false);
  const [abrirHistoricoAposLogin, setAbrirHistoricoAposLogin] = useState(false);
  const [historicoCliente, setHistoricoCliente] = useState<
    PedidoHistoricoCliente[]
  >([]);
  const [carregandoHistorico, setCarregandoHistorico] = useState(false);
  const [erroHistorico, setErroHistorico] = useState("");
  const [recarregarHistorico, setRecarregarHistorico] = useState(0);
  const historicoRef = useRef<PedidoHistoricoCliente[]>([]);
  const atualizarPedidosRef = useRef<() => void>(() => {});
  const pedidoSelecionadoRef = useRef<PedidoCriado | null>(null);
  const requisicaoAcompanhamentoRef = useRef(0);
  const enderecoPedidoRef = useRef<{ id: number; endereco: Endereco } | null>(null);

  function abrirMeusPedidos() {
    setMenuContaAberto(false);
    if (!clienteLogado || !clienteId) {
      abrirLoginCabecalho();
      setAbrirHistoricoAposLogin(true);
      return;
    }
    setHistoricoAberto(true);
  }
  const [loginCabecalhoAberto, setLoginCabecalhoAberto] = useState(false);
  const [telefoneLogin, setTelefoneLogin] = useState("");
  const [nomeLogin, setNomeLogin] = useState("");
  const [clienteLoginEncontrado, setClienteLoginEncontrado] =
    useState<ClienteSessao | null>(null);
  const [clienteLoginNaoEncontrado, setClienteLoginNaoEncontrado] =
    useState(false);
  const [carregandoLogin, setCarregandoLogin] = useState(false);
  const [erroLogin, setErroLogin] = useState("");
  const [editarPerfilAberto, setEditarPerfilAberto] = useState(false);
  const [nomePerfil, setNomePerfil] = useState("");
  const [checkoutAberto, setCheckoutAberto] = useState(false);
  const [sacolaMobileAberta, setSacolaMobileAberta] = useState(false);
  useEffect(() => {
    if (checkoutAberto) setSacolaMobileAberta(false);
  }, [checkoutAberto]);
  useEffect(() => {
    if (!sacolaMobileAberta) return;
    const fechar = (evento: KeyboardEvent) => {
      if (evento.key === "Escape") setSacolaMobileAberta(false);
    };
    window.addEventListener("keydown", fechar);
    return () => window.removeEventListener("keydown", fechar);
  }, [sacolaMobileAberta]);

  const [etapaCheckout, setEtapaCheckout] =
    useState<EtapaCheckout>("identificacao");
  const [pedidoCriado, setPedidoCriado] = useState<PedidoCriado | null>(null);
  const pedidosAtivos = historicoCliente.filter(p => !pedidoFinalizado(p.status));
  useEffect(() => { pedidoSelecionadoRef.current = pedidoCriado; }, [pedidoCriado]);

  const [notificacaoPedido, setNotificacaoPedido] =
    useState<NotificacaoPedido>(null);
  const [notificacoesSuportadas, setNotificacoesSuportadas] = useState(false);
  const [notificacoesAtivas, setNotificacoesAtivas] = useState(false);
  const [permissaoNotificacoes, setPermissaoNotificacoes] = useState<
    NotificationPermission | "indisponivel"
  >("default");
  const [ativandoNotificacoes, setAtivandoNotificacoes] = useState(false);
  const [erroNotificacoes, setErroNotificacoes] = useState("");
  const [cancelamentoClienteAberto, setCancelamentoClienteAberto] =
    useState(false);
  const [motivoCancelamentoCliente, setMotivoCancelamentoCliente] =
    useState("");
  const [erroCancelamentoCliente, setErroCancelamentoCliente] = useState("");
  const [enviandoCancelamentoCliente, setEnviandoCancelamentoCliente] =
    useState(false);
  const timerNotificacaoPedido = useRef<
    ReturnType<typeof setTimeout> | undefined
  >(undefined);
  const [enviandoPedido, setEnviandoPedido] = useState(false);
  const [tipoEntrega, setTipoEntrega] = useState<TipoEntrega | null>(null);
  const [formaPagamento, setFormaPagamento] = useState<FormaPagamento | null>(
    null,
  );
  const [mostrarNovoEndereco, setMostrarNovoEndereco] = useState(false);
  const [clienteNaoEncontrado, setClienteNaoEncontrado] = useState(false);
  const [enderecos, setEnderecos] = useState<Endereco[]>([]);
  const [enderecoSelecionado, setEnderecoSelecionado] = useState<number | null>(
    null,
  );
  const [logradouro, setLogradouro] = useState("");
  const [numero, setNumero] = useState("");
  const [complemento, setComplemento] = useState("");
  const [bairro, setBairro] = useState("");
  const [cidade, setCidade] = useState("");
  const [referencia, setReferencia] = useState("");
  const [produtoSelecionado, setProdutoSelecionado] = useState<Produto | null>(
    null,
  );
  const [quantidadeSelecionada, setQuantidadeSelecionada] = useState(1);
  const [observacaoProduto, setObservacaoProduto] = useState("");

  useEffect(() => {
    fetch(`${API_URL}/api/produtos`)
      .then((resposta) => resposta.json())
      .then((dados) => {
        if (!Array.isArray(dados)) throw new Error();
        setProdutos(dados);
      })
      .catch(() =>
        setAvisoCatalogo(
          "Não foi possível carregar o cardápio. Atualize a página.",
        ),
      );
  }, []);

  useEffect(() => {
    const sessaoSalva = localStorage.getItem("izidelivery_cliente");

    if (!sessaoSalva) {
      return;
    }

    try {
      const cliente: ClienteSessao = JSON.parse(sessaoSalva);

      setClienteId(cliente.id);
      setNomeCliente(cliente.nome);
      setTelefone(cliente.telefone);
      setClienteLogado(true);
      void recuperarCarrinhoColaborativoDoCriador(cliente.id);
    } catch {
      localStorage.removeItem("izidelivery_cliente");
    }
  }, []);

  useEffect(() => {
    void inicializarAcessoColaborativo();
  }, []);

  useEffect(() => {
    const carrinhoSalvo = localStorage.getItem("izidelivery_carrinho");

    if (carrinhoSalvo) {
      try {
        const itens: ItemCarrinho[] = JSON.parse(carrinhoSalvo);
        setCarrinho(itens);
      } catch {
        localStorage.removeItem("izidelivery_carrinho");
      }
    }

    setCarrinhoCarregado(true);
  }, []);

  useEffect(() => {
    if (!carrinhoCarregado) {
      return;
    }

    if (carrinho.length === 0) {
      localStorage.removeItem("izidelivery_carrinho");
      return;
    }

    localStorage.setItem("izidelivery_carrinho", JSON.stringify(carrinho));
  }, [carrinho, carrinhoCarregado]);

  useEffect(() => {
    const suporteDisponivel =
      typeof window !== "undefined" &&
      window.isSecureContext &&
      "serviceWorker" in navigator &&
      "PushManager" in window &&
      "Notification" in window;

    setNotificacoesSuportadas(suporteDisponivel);

    if (!suporteDisponivel) {
      setPermissaoNotificacoes("indisponivel");
      return;
    }

    setPermissaoNotificacoes(Notification.permission);
  }, []);



  useEffect(() => {
    if (!clienteLogado || !clienteId || !pedidoCriado) return;
    const id = pedidoCriado.id;
    const controller = new AbortController();
    fetch(`${API_URL}/api/clientes/${clienteId}/pedidos/${id}/acompanhamento`, {
      cache: "no-store", signal: controller.signal,
    }).then(async r => r.ok ? r.json() as Promise<PedidoCriado> : null)
      .then(p => {
        if (p && !controller.signal.aborted) {
          setPedidoCriado(atual => atual?.id === id ? p : atual);
        }
      }).catch(() => {});
    return () => controller.abort();
  }, [clienteLogado, clienteId, pedidoCriado?.id, pedidoCriado?.status]);

  useEffect(() => {
    if (
      !clienteLogado ||
      !clienteId ||
      !notificacoesSuportadas ||
      typeof Notification === "undefined" ||
      Notification.permission !== "granted"
    ) {
      return;
    }

    sincronizarInscricaoPush(clienteId, false);
  }, [clienteLogado, clienteId, notificacoesSuportadas]);

  // IZI: acompanhamento por cliente, nao por localStorage
  useEffect(() => {
    if (!clienteLogado || !clienteId || !telefone) return;
    let ativo = true;
    let controller: AbortController | undefined;
    let carregou = false;
    let websocket: WebSocket | null = null;
    let reconectar: ReturnType<typeof setTimeout> | undefined;

    async function atualizar() {
      if (!ativo) return;
      controller?.abort();
      const requisicao = new AbortController();
      controller = requisicao;
      if (!carregou) setCarregandoHistorico(true);
      try {
        const resposta = await fetch(
          `${API_URL}/api/clientes/${clienteId}/meus-pedidos?telefone=${encodeURIComponent(telefone)}`,
          { cache: "no-store", signal: requisicao.signal },
        );
        if (!resposta.ok) throw new Error("Não foi possível consultar seus pedidos.");
        const dados: PedidoHistoricoCliente[] = await resposta.json();
        if (!Array.isArray(dados)) throw new Error("Resposta inválida.");
        if (!ativo || requisicao.signal.aborted) return;
        carregou = true;
        historicoRef.current = dados;
        setHistoricoCliente(dados);
        setErroHistorico("");
        setPedidoCriado(atual => {
          if (atual) {
            const encontrado = dados.find(p => p.id === atual.id);
            if (!encontrado) return atual;
            return { ...atual, status: encontrado.status, total: Number(encontrado.total) };
          }
          const primeiro = dados.find(p => !pedidoFinalizado(p.status));
          return primeiro ? converterPedidoHistorico(primeiro) : null;
        });
      } catch {
        if (ativo && !requisicao.signal.aborted && !carregou) {
          setErroHistorico("Não foi possível consultar seus pedidos. Tente novamente.");
        }
      } finally {
        if (ativo && !requisicao.signal.aborted) setCarregandoHistorico(false);
      }
    }
    atualizarPedidosRef.current = () => { void atualizar(); };

    function conectar() {
      if (!ativo) return;
      websocket = new WebSocket(`${WS_URL}/ws/pedidos`);
      websocket.onopen = () => { void atualizar(); };
      websocket.onmessage = (evento) => {
        try {
          const mensagem = JSON.parse(evento.data);
          if (!ativo || mensagem.tipo !== "status_pedido_atualizado") return;
          const id = Number(mensagem.pedido_id);
          const novoStatus = mensagem.status;
          if (typeof novoStatus !== "string") return;
          const selecionado = pedidoSelecionadoRef.current;
          const meuPedido = historicoRef.current.find(p => p.id === id);
          if (!meuPedido && selecionado?.id !== id) return;
          const motivo = mensagem.motivo ?? null;
          setHistoricoCliente(atual => atual.map(p => p.id === id ? { ...p, status: novoStatus } : p));
          historicoRef.current = historicoRef.current.map(p => p.id === id ? { ...p, status: novoStatus } : p);
          setPedidoCriado(atual => atual?.id === id ? { ...atual, status: novoStatus, motivo_status: motivo } : atual);
          const tipo = meuPedido?.tipo_entrega === "Retirada" || (!meuPedido && selecionado?.tipo_entrega === "Retirada") ? "Retirada" : "Entrega";
          const detalhes = detalhesStatusPedido(novoStatus, tipo, motivo);
          setNotificacaoPedido({ titulo: `#${id} · ${detalhes.titulo}`, descricao: detalhes.descricao, status: novoStatus, tipo: ["Recusado", "Cancelado"].includes(novoStatus) ? "negativo" : "sucesso" });
          if (timerNotificacaoPedido.current) clearTimeout(timerNotificacaoPedido.current);
          timerNotificacaoPedido.current = setTimeout(() => setNotificacaoPedido(null), 3500);
          void atualizar();
        } catch { /* uma mensagem inválida não interrompe a conexão */ }
      };
      websocket.onclose = () => { if (ativo) reconectar = setTimeout(conectar, 2000); };
    }
    void atualizar();
    conectar();
    // Recupera alterações perdidas durante suspensão, troca de rede ou reconexão.
    const intervalo = setInterval(() => { void atualizar(); }, 5000);
    const aoVoltar = () => { if (!document.hidden) void atualizar(); };
    window.addEventListener("focus", aoVoltar);
    document.addEventListener("visibilitychange", aoVoltar);
    return () => {
      ativo = false;
      controller?.abort();
      atualizarPedidosRef.current = () => {};
      websocket?.close();
      if (reconectar) clearTimeout(reconectar);
      if (timerNotificacaoPedido.current) clearTimeout(timerNotificacaoPedido.current);
      clearInterval(intervalo);
      window.removeEventListener("focus", aoVoltar);
      document.removeEventListener("visibilitychange", aoVoltar);
    };
  }, [clienteLogado, clienteId, telefone]);

  useEffect(() => {
    if (historicoAberto) atualizarPedidosRef.current();
  }, [historicoAberto, recarregarHistorico]);

  useEffect(() => {
    const id = Number(new URLSearchParams(window.location.search).get("acompanharPedido"));
    if (!Number.isSafeInteger(id) || id <= 0) return;
    if (clienteLogado && clienteId) {
      void abrirPedidoEspecifico(id);
    } else if (!localStorage.getItem("izidelivery_cliente")) {
      abrirLoginCabecalho();
    }
  }, [clienteLogado, clienteId]);

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    function tratarMensagem(evento: MessageEvent) {
      if (evento.data?.tipo !== "abrir_acompanhamento_pedido") return;
      const id = Number(evento.data.pedido_id);
      if (!Number.isSafeInteger(id) || id <= 0) return;
      const url = new URL(window.location.href);
      url.searchParams.set("acompanharPedido", String(id));
      window.history.replaceState({}, "", url);
      if (clienteLogado && clienteId) void abrirPedidoEspecifico(id);
      else abrirLoginCabecalho();
    }
    navigator.serviceWorker.addEventListener("message", tratarMensagem);
    return () => navigator.serviceWorker.removeEventListener("message", tratarMensagem);
  }, [clienteLogado, clienteId, telefone]);

  useEffect(() => {
    if (
      !carrinhoColaborativo ||
      !sessaoTokenColaborativa ||
      !participanteTokenColaborativo
    ) {
      return;
    }

    const carrinhoAtual = carrinhoColaborativo;

    let websocket: WebSocket | null = null;
    let tentativaReconexao: ReturnType<typeof setTimeout> | undefined;
    let ativo = true;

    async function atualizarCarrinho() {
      try {
        const resposta = await fetch(
          `${API_URL}/api/carrinhos-colaborativos/sessoes/${sessaoTokenColaborativa}/estado?participante_token=${encodeURIComponent(participanteTokenColaborativo)}`,
        );

        if (!resposta.ok) {
          if (resposta.status === 403) {
            setAvisoColaborativo({
              titulo: "Você não faz mais parte desta sessão",
              descricao:
                "Seu acesso ao pedido colaborativo foi encerrado. Se você foi removido pelo criador, seus itens também foram retirados do pedido.",
            });
            limparCarrinhoColaborativoLocal();
          } else if (resposta.status === 404) {
            setAvisoColaborativo({
              titulo: "Sessão indisponível",
              descricao:
                "Este pedido colaborativo foi encerrado ou não está mais disponível.",
            });
            limparCarrinhoColaborativoLocal();
          }

          return;
        }

        const dados: CarrinhoColaborativo = await resposta.json();

        if (
          sessaoColaborativaBloqueadaRef.current === sessaoTokenColaborativa
        ) {
          return;
        }

        if (dados.status === "Finalizado") {
          if (!carrinhoAtual.eh_criador) {
            setAvisoColaborativo({
              titulo: "Pedido colaborativo enviado!",
              descricao:
                "O criador finalizou o checkout e enviou o pedido ao estabelecimento. A sessão colaborativa foi encerrada.",
            });
          }
          limparCarrinhoColaborativoLocal();
          return;
        }

        if (dados.status === "Encerrado") {
          if (!carrinhoAtual.eh_criador) {
            setAvisoColaborativo({
              titulo: "Sessão encerrada",
              descricao:
                "O criador encerrou este pedido colaborativo. A sessão não está mais disponível.",
            });
          }
          limparCarrinhoColaborativoLocal();
          return;
        }

        setCarrinhoColaborativo(dados);
      } catch (erro) {
        console.error("Não foi possível atualizar o lobby colaborativo.", erro);
      }
    }

    function conectar() {
      websocket = new WebSocket(`${WS_URL}/ws/pedidos`);

      websocket.onmessage = (evento) => {
        const mensagem = JSON.parse(evento.data);

        if (
          mensagem.tipo !== "carrinho_colaborativo_atualizado" ||
          mensagem.carrinho_id !== carrinhoAtual.id
        ) {
          return;
        }

        if (
          mensagem.acao === "participante_removido" &&
          mensagem.participante_id === carrinhoAtual.participante_atual.id
        ) {
          setAvisoColaborativo({
            titulo: "Você foi removido da sessão",
            descricao:
              "O criador removeu você deste pedido colaborativo. Seus itens também foram retirados do pedido.",
          });
          limparCarrinhoColaborativoLocal();
          return;
        }

        if (
          mensagem.acao === "finalizado" ||
          mensagem.status === "Finalizado"
        ) {
          if (!carrinhoAtual.eh_criador) {
            setAvisoColaborativo({
              titulo: "Pedido colaborativo enviado!",
              descricao:
                "O criador finalizou o checkout e enviou o pedido ao estabelecimento. A sessão colaborativa foi encerrada.",
            });
          }
          limparCarrinhoColaborativoLocal();
          return;
        }

        if (mensagem.acao === "encerrado" || mensagem.status === "Encerrado") {
          if (!carrinhoAtual.eh_criador) {
            setAvisoColaborativo({
              titulo: "Sessão encerrada",
              descricao:
                "O criador encerrou este pedido colaborativo. A sessão não está mais disponível.",
            });
          }
          limparCarrinhoColaborativoLocal();
          return;
        }

        void atualizarCarrinho();
      };

      websocket.onclose = () => {
        if (!ativo) {
          return;
        }

        tentativaReconexao = setTimeout(conectar, 2000);
      };
    }

    conectar();

    return () => {
      ativo = false;
      websocket?.close();

      if (tentativaReconexao) {
        clearTimeout(tentativaReconexao);
      }
    };
  }, [
    carrinhoColaborativo?.id,
    sessaoTokenColaborativa,
    participanteTokenColaborativo,
  ]);

  function adicionarAoCarrinho(produto: Produto) {
    setCarrinho((carrinhoAtual) => [
      ...carrinhoAtual,
      {
        produto,
        quantidade: 1,
        observacao: "",
      },
    ]);
  }

  function abrirProduto(produto: Produto) {
    setProdutoSelecionado(produto);
    setSelecionados([]);
    setQuantidadeSelecionada(1);
    setObservacaoProduto("");
  }

  function fecharProduto() {
    setProdutoSelecionado(null);
    setQuantidadeSelecionada(1);
    setObservacaoProduto("");
  }

  async function adicionarProdutoSelecionado() {
    if (!produtoSelecionado) {
      return;
    }

    const extras = adicionais
      .filter((a) => selecionados.includes(a.id))
      .map((a) => a.nome);
    const observacao = [
      extras.length ? `Adicionais: ${extras.join(", ")}` : "",
      observacaoProduto.trim(),
    ]
      .filter(Boolean)
      .join(" | ");
    if (observacao.length > 500) {
      setAvisoColaborativo({
        titulo: "Observação muito longa",
        descricao:
          "Reduza as observações ou os adicionais para até 500 caracteres.",
      });
      return;
    }

    if (carrinhoColaborativo) {
      if (!sessaoTokenColaborativa || !participanteTokenColaborativo) {
        setAvisoColaborativo({
          titulo: "Sessão não identificada",
          descricao: "Sua sessão colaborativa não pôde ser identificada.",
        });
        return;
      }

      if (
        carrinhoColaborativo.status !== "Aberto" ||
        carrinhoColaborativo.participante_atual.status !== "Escolhendo"
      ) {
        setAvisoColaborativo({
          titulo: "Participação bloqueada",
          descricao: "Sua participação já está bloqueada para alterações.",
        });
        return;
      }

      setAdicionandoProdutoColaborativo(true);

      try {
        const resposta = await fetch(
          `${API_URL}/api/carrinhos-colaborativos/sessoes/${sessaoTokenColaborativa}/itens`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              participante_token: participanteTokenColaborativo,
              produto_id: produtoSelecionado.id,
              quantidade: quantidadeSelecionada,
              observacao: observacao || null,
            }),
          },
        );

        const dados = await resposta.json().catch(() => null);

        if (!resposta.ok) {
          setAvisoColaborativo({
            titulo: "Não foi possível adicionar o item",
            descricao: dados?.detail || "Não foi possível adicionar este item.",
          });
          return;
        }

        setCarrinhoColaborativo(dados);
        fecharProduto();
        animacaoCarrinho();
      } catch (erro) {
        console.error(erro);
        setAvisoColaborativo({
          titulo: "Não foi possível adicionar o item",
          descricao:
            "Não foi possível adicionar o item ao pedido colaborativo.",
        });
      } finally {
        setAdicionandoProdutoColaborativo(false);
      }

      return;
    }

    setCarrinho((carrinhoAtual) => {
      const itemExistente = carrinhoAtual.find(
        (item) =>
          item.produto.id === produtoSelecionado.id &&
          item.observacao === observacao,
      );

      if (itemExistente) {
        return carrinhoAtual.map((item) =>
          item.produto.id === produtoSelecionado.id &&
          item.observacao === observacao
            ? {
                ...item,
                quantidade: item.quantidade + quantidadeSelecionada,
              }
            : item,
        );
      }

      return [
        ...carrinhoAtual,
        {
          produto: produtoSelecionado,
          quantidade: quantidadeSelecionada,
          observacao,
        },
      ];
    });

    fecharProduto();
    animacaoCarrinho();
  }

  function salvarSessaoCliente(
    id: number,
    nome: string,
    telefoneCliente: string,
  ) {
    const cliente: ClienteSessao = {
      id,
      nome,
      telefone: telefoneCliente,
    };

    localStorage.setItem("izidelivery_cliente", JSON.stringify(cliente));

    setClienteId(id);
    setNomeCliente(nome);
    setTelefone(telefoneCliente);
    setClienteLogado(true);
  }

  function converterPedidoHistorico(p: PedidoHistoricoCliente): PedidoCriado {
    return {
      id: p.id, status: p.status,
      tipo_entrega: p.tipo_entrega === "Retirada" ? "Retirada" : "Entrega",
      forma_pagamento: p.forma_pagamento === "Pix" || p.forma_pagamento === "Dinheiro" ? p.forma_pagamento : null,
      total: Number(p.total), motivo_status: null,
    };
  }

  async function abrirPedidoEspecifico(id: number) {
    if (!clienteLogado || !clienteId || !telefone) { abrirLoginCabecalho(); return; }
    const idCliente = clienteId;
    const numeroRequisicao = ++requisicaoAcompanhamentoRef.current;
    const sessaoValida = () => {
      try {
        const sessao = JSON.parse(localStorage.getItem("izidelivery_cliente") || "null");
        return numeroRequisicao === requisicaoAcompanhamentoRef.current && sessao?.id === idCliente;
      } catch { return false; }
    };
    try {
      // A lista do cliente confirma que o ID da notificação pertence ao cadastro atual.
      const lista = await fetch(`${API_URL}/api/clientes/${idCliente}/meus-pedidos?telefone=${encodeURIComponent(telefone)}`, { cache: "no-store" });
      if (!lista.ok) throw new Error("Não foi possível consultar seus pedidos.");
      const pedidos: PedidoHistoricoCliente[] = await lista.json();
      if (!sessaoValida()) return;
      if (!Array.isArray(pedidos) || !pedidos.some(p => p.id === id)) {
        limparLinkAcompanhamento(id);
        throw new Error("Este pedido não pertence ao cadastro identificado.");
      }
      const resposta = await fetch(`${API_URL}/api/clientes/${idCliente}/pedidos/${id}/acompanhamento`, { cache: "no-store" });
      if (!resposta.ok) throw new Error("Não foi possível abrir o acompanhamento.");
      const pedido: PedidoCriado = await resposta.json();
      if (!sessaoValida()) return;
      setPedidoCriado(pedido);
      setHistoricoAberto(false);
      setMenuContaAberto(false);
      setSacolaMobileAberta(false);
      setLoginCabecalhoAberto(false);
      setCancelamentoClienteAberto(false);
      setEtapaCheckout("pedido_enviado");
      setCheckoutAberto(true);
      limparLinkAcompanhamento(id);
      atualizarPedidosRef.current();
    } catch (erro) {
      if (sessaoValida()) alert(erro instanceof Error ? erro.message : "Não foi possível abrir o pedido. Tente novamente.");
    }
  }

  function limparLinkAcompanhamento(id: number) {
    const url = new URL(window.location.href);
    if (Number(url.searchParams.get("acompanharPedido")) === id) {
      url.searchParams.delete("acompanharPedido");
      window.history.replaceState({}, "", url);
    }
  }

  function chaveSessaoColaborativaLocal(sessaoToken: string) {
    return `izidelivery_colab_${sessaoToken}`;
  }

  function salvarReferenciaCarrinhoColaborativo(
    sessaoToken: string,
    participanteToken: string,
    clienteVinculadoId?: number | null,
  ) {
    if (sessaoColaborativaBloqueadaRef.current === sessaoToken) {
      sessaoColaborativaBloqueadaRef.current = "";
    }

    let clienteIdSalvo: number | null = null;

    if (clienteVinculadoId === undefined) {
      try {
        const referenciaAtual = localStorage.getItem(
          "izidelivery_carrinho_colaborativo",
        );

        if (referenciaAtual) {
          const dadosAtuais = JSON.parse(referenciaAtual);

          if (dadosAtuais?.sessao_token === sessaoToken) {
            const clienteAnterior = Number(dadosAtuais?.cliente_id);
            clienteIdSalvo = Number.isFinite(clienteAnterior)
              ? clienteAnterior
              : null;
          }
        }
      } catch {
        clienteIdSalvo = null;
      }
    } else {
      clienteIdSalvo = clienteVinculadoId;
    }

    localStorage.setItem(
      "izidelivery_carrinho_colaborativo",
      JSON.stringify({
        sessao_token: sessaoToken,
        participante_token: participanteToken,
        cliente_id: clienteIdSalvo,
      }),
    );

    localStorage.setItem(
      chaveSessaoColaborativaLocal(sessaoToken),
      participanteToken,
    );
  }

  function limparCarrinhoColaborativoLocal(removerUrl = true) {
    const tokenAtual = sessaoTokenColaborativa;

    if (tokenAtual) {
      sessaoColaborativaBloqueadaRef.current = tokenAtual;
    }

    localStorage.removeItem("izidelivery_carrinho_colaborativo");

    if (tokenAtual) {
      localStorage.removeItem(chaveSessaoColaborativaLocal(tokenAtual));
    }

    setCarrinhoColaborativo(null);
    setSessaoTokenColaborativa("");
    setParticipanteTokenColaborativo("");
    setErroColaborativo("");
    setModalColaborativoAberto(false);
    setConviteColaborativo(null);
    setApelidoColaborativo("");
    setConfirmacaoConclusaoAberta(false);
    setParticipanteParaRemover(null);
    setErroRemocaoParticipante("");
    setConfirmacaoSaidaColaborativa(null);
    setErroSaidaColaborativa("");

    if (removerUrl && typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.delete("colab");
      window.history.replaceState({}, "", `${url.pathname}${url.search}`);
    }
  }

  function ocultarCarrinhoColaborativoDoCriadorAoSair() {
    if (sessaoTokenColaborativa) {
      localStorage.removeItem(
        chaveSessaoColaborativaLocal(sessaoTokenColaborativa),
      );
    }

    setCarrinhoColaborativo(null);
    setSessaoTokenColaborativa("");
    setParticipanteTokenColaborativo("");
    setModalColaborativoAberto(false);
    setConviteColaborativo(null);
    setApelidoColaborativo("");
    setConfirmacaoConclusaoAberta(false);
    setParticipanteParaRemover(null);
    setErroRemocaoParticipante("");

    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.delete("colab");
      window.history.replaceState({}, "", `${url.pathname}${url.search}`);
    }
  }

  async function recuperarCarrinhoColaborativoDoCriador(idCliente: number) {
    try {
      const resposta = await fetch(
        `${API_URL}/api/clientes/${idCliente}/carrinho-colaborativo-ativo`,
      );

      if (resposta.status === 404) {
        return null;
      }

      const dados = await resposta.json().catch(() => null);

      if (!resposta.ok || !dados) {
        console.error(
          "Não foi possível recuperar o carrinho colaborativo ativo.",
          dados,
        );
        return null;
      }

      const sessaoToken = dados.sessao_token as string;
      const participanteToken = dados.participante_token as string;
      const estado: CarrinhoColaborativo = dados;

      setSessaoTokenColaborativa(sessaoToken);
      setParticipanteTokenColaborativo(participanteToken);
      setCarrinhoColaborativo(estado);
      setConviteColaborativo(null);
      setErroConviteColaborativo("");
      salvarReferenciaCarrinhoColaborativo(
        sessaoToken,
        participanteToken,
        idCliente,
      );

      if (typeof window !== "undefined") {
        const url = new URL(window.location.href);
        url.searchParams.delete("colab");
        window.history.replaceState({}, "", `${url.pathname}${url.search}`);
      }

      return estado;
    } catch (erro) {
      console.error(
        "Não foi possível recuperar o carrinho colaborativo ativo.",
        erro,
      );
      return null;
    }
  }

  async function carregarEstadoCarrinhoColaborativo(
    sessaoToken: string,
    participanteToken: string,
  ) {
    const resposta = await fetch(
      `${API_URL}/api/carrinhos-colaborativos/sessoes/${sessaoToken}/estado?participante_token=${encodeURIComponent(participanteToken)}`,
    );

    if (!resposta.ok) {
      return null;
    }

    const estado: CarrinhoColaborativo = await resposta.json();

    setSessaoTokenColaborativa(sessaoToken);
    setParticipanteTokenColaborativo(participanteToken);
    setCarrinhoColaborativo(estado);
    salvarReferenciaCarrinhoColaborativo(sessaoToken, participanteToken);

    return estado;
  }

  async function inicializarAcessoColaborativo() {
    if (typeof window === "undefined") {
      return;
    }

    const parametros = new URLSearchParams(window.location.search);
    const tokenUrl = parametros.get("colab")?.trim() || "";

    if (tokenUrl) {
      const tokenParticipanteSalvo = localStorage.getItem(
        chaveSessaoColaborativaLocal(tokenUrl),
      );

      if (tokenParticipanteSalvo) {
        try {
          const estado = await carregarEstadoCarrinhoColaborativo(
            tokenUrl,
            tokenParticipanteSalvo,
          );

          if (estado) {
            return;
          }
        } catch (erro) {
          console.error("Não foi possível recuperar a participação.", erro);
        }

        localStorage.removeItem(chaveSessaoColaborativaLocal(tokenUrl));
      }

      setCarregandoConviteColaborativo(true);
      setErroConviteColaborativo("");

      try {
        const resposta = await fetch(
          `${API_URL}/api/carrinhos-colaborativos/sessoes/${tokenUrl}`,
        );
        const dados = await resposta.json().catch(() => null);

        if (!resposta.ok) {
          setErroConviteColaborativo(
            dados?.detail || "Este link colaborativo não está disponível.",
          );
          return;
        }

        setSessaoTokenColaborativa(tokenUrl);
        setConviteColaborativo(dados);
      } catch (erro) {
        console.error(erro);
        setErroConviteColaborativo(
          "Não foi possível carregar o convite colaborativo.",
        );
      } finally {
        setCarregandoConviteColaborativo(false);
      }

      return;
    }

    const referencia = localStorage.getItem(
      "izidelivery_carrinho_colaborativo",
    );

    if (!referencia) {
      return;
    }

    try {
      const dadosReferencia: {
        sessao_token: string;
        participante_token: string;
        cliente_id?: number | null;
      } = JSON.parse(referencia);

      if (
        !dadosReferencia.sessao_token ||
        !dadosReferencia.participante_token
      ) {
        return;
      }

      if (dadosReferencia.cliente_id) {
        const sessaoCliente = localStorage.getItem("izidelivery_cliente");

        if (!sessaoCliente) {
          return;
        }

        try {
          const clienteLocal: ClienteSessao = JSON.parse(sessaoCliente);

          if (clienteLocal.id !== dadosReferencia.cliente_id) {
            return;
          }
        } catch {
          return;
        }
      }

      const estado = await carregarEstadoCarrinhoColaborativo(
        dadosReferencia.sessao_token,
        dadosReferencia.participante_token,
      );

      if (!estado) {
        localStorage.removeItem("izidelivery_carrinho_colaborativo");
      }
    } catch (erro) {
      console.error(
        "Não foi possível recuperar a sessão colaborativa salva.",
        erro,
      );
    }
  }

  function abrirModalCarrinhoColaborativo() {
    if (!clienteLogado || !clienteId) {
      abrirLoginCabecalho();
      return;
    }

    setErroColaborativo("");
    setModalColaborativoAberto(true);
  }

  function fecharModalCarrinhoColaborativo() {
    if (carregandoColaborativo) {
      return;
    }

    setModalColaborativoAberto(false);
    setErroColaborativo("");
  }

  async function criarCarrinhoColaborativo() {
    if (!clienteLogado || !clienteId) {
      abrirLoginCabecalho();
      return;
    }

    setCarregandoColaborativo(true);
    setErroColaborativo("");

    try {
      const resposta = await fetch(`${API_URL}/api/carrinhos-colaborativos`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          cliente_id: clienteId,
          itens: carrinho.map((item) => ({
            produto_id: item.produto.id,
            quantidade: item.quantidade,
            observacao: item.observacao || null,
          })),
        }),
      });

      const dados = await resposta.json().catch(() => null);

      if (!resposta.ok) {
        setErroColaborativo(
          dados?.detail || "Não foi possível criar o pedido colaborativo.",
        );
        return;
      }

      const sessaoToken = dados.sessao_token as string;
      const participanteToken = dados.participante_token as string;
      const estado: CarrinhoColaborativo = dados;

      setSessaoTokenColaborativa(sessaoToken);
      setParticipanteTokenColaborativo(participanteToken);
      setCarrinhoColaborativo(estado);
      salvarReferenciaCarrinhoColaborativo(
        sessaoToken,
        participanteToken,
        clienteId,
      );
      setCarrinho([]);
      setModalColaborativoAberto(false);
    } catch (erro) {
      console.error(erro);
      setErroColaborativo("Não foi possível criar o pedido colaborativo.");
    } finally {
      setCarregandoColaborativo(false);
    }
  }

  async function entrarPorLinkColaborativo() {
    if (
      !sessaoTokenColaborativa ||
      apelidoColaborativo.trim().length < 2 ||
      !conviteColaborativo?.disponivel_para_entrada
    ) {
      return;
    }

    setCarregandoConviteColaborativo(true);
    setErroConviteColaborativo("");

    try {
      const resposta = await fetch(
        `${API_URL}/api/carrinhos-colaborativos/sessoes/${sessaoTokenColaborativa}/entrar`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            apelido: apelidoColaborativo.trim(),
          }),
        },
      );

      const dados = await resposta.json().catch(() => null);

      if (!resposta.ok) {
        setErroConviteColaborativo(
          dados?.detail || "Não foi possível entrar nesta sessão.",
        );
        return;
      }

      const participanteToken = dados.participante_token as string;
      setParticipanteTokenColaborativo(participanteToken);
      setCarrinhoColaborativo(dados);
      setConviteColaborativo(null);
      salvarReferenciaCarrinhoColaborativo(
        sessaoTokenColaborativa,
        participanteToken,
        null,
      );
    } catch (erro) {
      console.error(erro);
      setErroConviteColaborativo("Não foi possível entrar nesta sessão.");
    } finally {
      setCarregandoConviteColaborativo(false);
    }
  }

  function linkCompartilhamentoColaborativo() {
    if (!sessaoTokenColaborativa || typeof window === "undefined") {
      return "";
    }

    return `${window.location.origin}/?colab=${sessaoTokenColaborativa}`;
  }

  async function copiarLinkCarrinho() {
    const link = linkCompartilhamentoColaborativo();

    if (!link) {
      return;
    }

    try {
      await navigator.clipboard.writeText(link);
      setLinkCopiado(true);
      setTimeout(() => setLinkCopiado(false), 1800);
    } catch {
      setLinkCopiado(false);
    }
  }

  async function compartilharLinkCarrinho() {
    const link = linkCompartilhamentoColaborativo();

    if (!link) {
      return;
    }

    if (navigator.share) {
      try {
        await navigator.share({
          title: "Pedido colaborativo iziDelivery",
          text: "Entre no nosso pedido colaborativo:",
          url: link,
        });
        return;
      } catch {
        // O usuário pode simplesmente fechar o compartilhamento.
      }
    }

    await copiarLinkCarrinho();
  }

  async function alterarQuantidadeItemColaborativo(
    item: ItemCarrinhoColaborativo,
    quantidade: number,
  ) {
    if (
      !carrinhoColaborativo ||
      !sessaoTokenColaborativa ||
      !participanteTokenColaborativo ||
      quantidade < 1 ||
      carrinhoColaborativo.status !== "Aberto" ||
      carrinhoColaborativo.participante_atual.status !== "Escolhendo" ||
      item.participante_id !== carrinhoColaborativo.participante_atual.id
    ) {
      return;
    }

    try {
      const resposta = await fetch(
        `${API_URL}/api/carrinhos-colaborativos/sessoes/${sessaoTokenColaborativa}/itens/${item.id}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            participante_token: participanteTokenColaborativo,
            quantidade,
          }),
        },
      );

      const dados = await resposta.json().catch(() => null);

      if (!resposta.ok) {
        setAvisoColaborativo({
          titulo: "Não foi possível alterar o item",
          descricao: dados?.detail || "Não foi possível alterar este item.",
        });
        return;
      }

      setCarrinhoColaborativo(dados);
    } catch (erro) {
      console.error(erro);
      setAvisoColaborativo({
        titulo: "Não foi possível alterar o item",
        descricao: "Não foi possível alterar este item.",
      });
    }
  }

  async function removerItemCarrinhoColaborativo(
    item: ItemCarrinhoColaborativo,
  ) {
    if (
      !carrinhoColaborativo ||
      !sessaoTokenColaborativa ||
      !participanteTokenColaborativo ||
      item.participante_id !== carrinhoColaborativo.participante_atual.id
    ) {
      return;
    }

    try {
      const resposta = await fetch(
        `${API_URL}/api/carrinhos-colaborativos/sessoes/${sessaoTokenColaborativa}/itens/${item.id}?participante_token=${encodeURIComponent(participanteTokenColaborativo)}`,
        { method: "DELETE" },
      );

      const dados = await resposta.json().catch(() => null);

      if (!resposta.ok) {
        setAvisoColaborativo({
          titulo: "Não foi possível remover o item",
          descricao: dados?.detail || "Não foi possível remover este item.",
        });
        return;
      }

      setCarrinhoColaborativo(dados);
    } catch (erro) {
      console.error(erro);
      setAvisoColaborativo({
        titulo: "Não foi possível remover o item",
        descricao: "Não foi possível remover este item.",
      });
    }
  }

  async function concluirParticipacaoColaborativa() {
    if (
      !carrinhoColaborativo ||
      !sessaoTokenColaborativa ||
      !participanteTokenColaborativo ||
      finalizandoParticipacao
    ) {
      return;
    }

    const possuiItens = carrinhoColaborativo.itens.some(
      (item) =>
        item.participante_id === carrinhoColaborativo.participante_atual.id,
    );

    if (!possuiItens) {
      setConfirmacaoConclusaoAberta(false);
      setAvisoColaborativo({
        titulo: "Seu pedido está vazio",
        descricao:
          "Adicione pelo menos um produto antes de concluir sua participação no pedido colaborativo.",
      });
      return;
    }

    setFinalizandoParticipacao(true);

    try {
      const resposta = await fetch(
        `${API_URL}/api/carrinhos-colaborativos/sessoes/${sessaoTokenColaborativa}/concluir`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            participante_token: participanteTokenColaborativo,
          }),
        },
      );

      const dados = await resposta.json().catch(() => null);

      if (!resposta.ok) {
        setConfirmacaoConclusaoAberta(false);
        setAvisoColaborativo({
          titulo: "Não foi possível concluir",
          descricao:
            dados?.detail || "Não foi possível concluir sua participação.",
        });
        return;
      }

      setCarrinhoColaborativo(dados);
      setConfirmacaoConclusaoAberta(false);
    } catch (erro) {
      console.error(erro);
      setConfirmacaoConclusaoAberta(false);
      setAvisoColaborativo({
        titulo: "Não foi possível concluir",
        descricao: "Não foi possível concluir sua participação.",
      });
    } finally {
      setFinalizandoParticipacao(false);
    }
  }

  function solicitarRemocaoParticipanteColaborativo(participanteId: number) {
    if (!carrinhoColaborativo?.eh_criador) {
      return;
    }

    const participante = carrinhoColaborativo.participantes.find(
      (item) => item.id === participanteId,
    );

    if (!participante || participante.eh_criador) {
      return;
    }

    setErroRemocaoParticipante("");
    setParticipanteParaRemover(participante);
  }

  function fecharRemocaoParticipanteColaborativo() {
    if (removendoParticipante) {
      return;
    }

    setParticipanteParaRemover(null);
    setErroRemocaoParticipante("");
  }

  async function confirmarRemocaoParticipanteColaborativo() {
    if (
      !participanteParaRemover ||
      !carrinhoColaborativo?.eh_criador ||
      !sessaoTokenColaborativa ||
      !participanteTokenColaborativo
    ) {
      return;
    }

    setRemovendoParticipante(true);
    setErroRemocaoParticipante("");

    try {
      const resposta = await fetch(
        `${API_URL}/api/carrinhos-colaborativos/sessoes/${sessaoTokenColaborativa}/participantes/${participanteParaRemover.id}?participante_token=${encodeURIComponent(participanteTokenColaborativo)}`,
        { method: "DELETE" },
      );
      const dados = await resposta.json().catch(() => null);

      if (!resposta.ok) {
        setErroRemocaoParticipante(
          dados?.detail || "Não foi possível remover o participante.",
        );
        return;
      }

      setCarrinhoColaborativo(dados);
      setParticipanteParaRemover(null);
    } catch (erro) {
      console.error(erro);
      setErroRemocaoParticipante("Não foi possível remover o participante.");
    } finally {
      setRemovendoParticipante(false);
    }
  }

  function abrirConfirmacaoSaidaCarrinhoColaborativo() {
    if (!carrinhoColaborativo) {
      return;
    }

    setErroSaidaColaborativa("");
    setConfirmacaoSaidaColaborativa(
      carrinhoColaborativo.eh_criador ? "encerrar" : "sair",
    );
  }

  function fecharConfirmacaoSaidaCarrinhoColaborativo() {
    if (carregandoColaborativo) {
      return;
    }

    setConfirmacaoSaidaColaborativa(null);
    setErroSaidaColaborativa("");
  }

  async function sairOuEncerrarCarrinhoColaborativo() {
    if (
      !carrinhoColaborativo ||
      !sessaoTokenColaborativa ||
      !participanteTokenColaborativo ||
      !confirmacaoSaidaColaborativa
    ) {
      return;
    }

    const ehCriador = confirmacaoSaidaColaborativa === "encerrar";

    const itensCriadorParaCarrinho: ItemCarrinho[] = ehCriador
      ? carrinhoColaborativo.itens
          .filter(
            (item) =>
              item.participante_id ===
              carrinhoColaborativo.participante_atual.id,
          )
          .map((item) => ({
            produto: {
              id: item.produto_id,
              nome: item.produto_nome,
              descricao: item.produto_descricao ?? "",
              preco: item.preco_unitario,
              imagem_url: item.imagem_url,
            },
            quantidade: item.quantidade,
            observacao: item.observacao ?? "",
          }))
      : [];

    setCarregandoColaborativo(true);
    setErroSaidaColaborativa("");

    try {
      const resposta = await fetch(
        `${API_URL}/api/carrinhos-colaborativos/sessoes/${sessaoTokenColaborativa}/${ehCriador ? "encerrar" : "sair"}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            participante_token: participanteTokenColaborativo,
          }),
        },
      );
      const dados = await resposta.json().catch(() => null);

      if (!resposta.ok) {
        setErroSaidaColaborativa(
          dados?.detail || "Não foi possível concluir esta ação.",
        );
        return;
      }

      setConfirmacaoSaidaColaborativa(null);

      if (ehCriador && itensCriadorParaCarrinho.length > 0) {
        setCarrinho(itensCriadorParaCarrinho);
      }

      limparCarrinhoColaborativoLocal();
    } catch (erro) {
      console.error(erro);
      setErroSaidaColaborativa("Não foi possível concluir esta ação.");
    } finally {
      setCarregandoColaborativo(false);
    }
  }

  async function iniciarFinalizacaoCarrinhoColaborativo() {
    if (
      !carrinhoColaborativo?.eh_criador ||
      !carrinhoColaborativo.todos_concluidos ||
      !sessaoTokenColaborativa ||
      !participanteTokenColaborativo
    ) {
      return;
    }

    if (carrinhoColaborativo.total_participantes < 2) {
      setAvisoColaborativo({
        titulo: "Convide pelo menos mais uma pessoa",
        descricao:
          "O carrinho colaborativo precisa de pelo menos 2 participantes para prosseguir. Compartilhe o link com alguém ou encerre a sessão para continuar com um pedido individual.",
      });
      return;
    }

    if (!clienteLogado || !clienteId) {
      abrirLoginCabecalho();
      return;
    }

    setCarregandoColaborativo(true);

    try {
      const resposta = await fetch(
        `${API_URL}/api/carrinhos-colaborativos/sessoes/${sessaoTokenColaborativa}/iniciar-finalizacao`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            participante_token: participanteTokenColaborativo,
          }),
        },
      );
      const dados = await resposta.json().catch(() => null);

      if (!resposta.ok) {
        setAvisoColaborativo({
          titulo: "Não foi possível avançar",
          descricao: dados?.detail || "Não foi possível iniciar o checkout.",
        });
        return;
      }

      setCarrinhoColaborativo(dados);
      setCheckoutAberto(true);
      setClienteEncontrado(false);
      setClienteNaoEncontrado(false);
      setTipoEntrega(null);
      setFormaPagamento(null);
      setMostrarNovoEndereco(false);
      await carregarEnderecos(clienteId);
      setEtapaCheckout("entrega");
    } catch (erro) {
      console.error(erro);
      setAvisoColaborativo({
        titulo: "Não foi possível avançar",
        descricao: "Não foi possível iniciar o checkout.",
      });
    } finally {
      setCarregandoColaborativo(false);
    }
  }

  async function concluirLoginCliente(
    id: number,
    nome: string,
    telefoneCliente: string,
    origem: "cabecalho" | "checkout",
  ) {
    salvarSessaoCliente(id, nome, telefoneCliente);

    if (origem === "cabecalho") {
      await recuperarCarrinhoColaborativoDoCriador(id);
      setLoginCabecalhoAberto(false);
      if (abrirHistoricoAposLogin) {
        setHistoricoAberto(true);
        setAbrirHistoricoAposLogin(false);
      }
      setTelefoneLogin("");
      setNomeLogin("");
      setClienteLoginEncontrado(null);
      setClienteLoginNaoEncontrado(false);
      setErroLogin("");
      return;
    }

    await carregarEnderecos(id);
    setEtapaCheckout("entrega");
  }

  function abrirLoginCabecalho() {
    setAbrirHistoricoAposLogin(false);
    setMenuContaAberto(false);
    setTelefoneLogin("");
    setNomeLogin("");
    setClienteLoginEncontrado(null);
    setClienteLoginNaoEncontrado(false);
    setErroLogin("");
    setLoginCabecalhoAberto(true);
  }

  function fecharLoginCabecalho() {
    if (carregandoLogin) {
      return;
    }

    setLoginCabecalhoAberto(false);
    setAbrirHistoricoAposLogin(false);
    setTelefoneLogin("");
    setNomeLogin("");
    setClienteLoginEncontrado(null);
    setClienteLoginNaoEncontrado(false);
    setErroLogin("");
  }

  async function buscarClienteCabecalho() {
    if (!telefoneLogin.trim()) {
      return;
    }

    setCarregandoLogin(true);
    setErroLogin("");

    try {
      const resposta = await fetch(
        `${API_URL}/api/clientes/telefone/${telefoneLogin}`,
      );

      if (resposta.ok) {
        const cliente = await resposta.json();

        setClienteLoginEncontrado({
          id: cliente.id,
          nome: cliente.nome,
          telefone: telefoneLogin,
        });
        setNomeLogin(cliente.nome);
        setClienteLoginNaoEncontrado(false);
        return;
      }

      if (resposta.status === 404) {
        setClienteLoginEncontrado(null);
        setClienteLoginNaoEncontrado(true);
        setNomeLogin("");
        return;
      }

      setErroLogin("Não foi possível consultar o cadastro.");
    } catch (erro) {
      console.error(erro);
      setErroLogin("Não foi possível consultar o cadastro.");
    } finally {
      setCarregandoLogin(false);
    }
  }

  async function entrarClienteCabecalho() {
    if (!clienteLoginEncontrado) {
      return;
    }

    setCarregandoLogin(true);
    setErroLogin("");

    try {
      await concluirLoginCliente(
        clienteLoginEncontrado.id,
        clienteLoginEncontrado.nome,
        telefoneLogin,
        "cabecalho",
      );
    } finally {
      setCarregandoLogin(false);
    }
  }

  async function cadastrarClienteCabecalho() {
    if (!telefoneLogin.trim() || nomeLogin.trim().length < 2) {
      return;
    }

    setCarregandoLogin(true);
    setErroLogin("");

    try {
      const resposta = await fetch(`${API_URL}/api/clientes`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          telefone: telefoneLogin,
          nome: nomeLogin.trim(),
        }),
      });

      const dados = await resposta.json().catch(() => null);

      if (!resposta.ok) {
        setErroLogin(dados?.detail || "Não foi possível criar o cadastro.");
        return;
      }

      await concluirLoginCliente(
        dados.id,
        dados.nome,
        telefoneLogin,
        "cabecalho",
      );
    } catch (erro) {
      console.error(erro);
      setErroLogin("Não foi possível criar o cadastro.");
    } finally {
      setCarregandoLogin(false);
    }
  }

  function converterChaveVapid(chaveBase64: string) {
    const preenchimento = "=".repeat((4 - (chaveBase64.length % 4)) % 4);

    const base64 = (chaveBase64 + preenchimento)
      .replace(/-/g, "+")
      .replace(/_/g, "/");

    const dadosBrutos = window.atob(base64);
    const resultado = new Uint8Array(dadosBrutos.length);

    for (let indice = 0; indice < dadosBrutos.length; indice += 1) {
      resultado[indice] = dadosBrutos.charCodeAt(indice);
    }

    return resultado;
  }

  async function sincronizarInscricaoPush(
    idCliente: number,
    solicitarPermissao = true,
  ) {
    if (!notificacoesSuportadas || typeof Notification === "undefined") {
      setErroNotificacoes(
        "Este navegador não oferece suporte às notificações web neste contexto.",
      );
      return false;
    }

    setAtivandoNotificacoes(true);
    setErroNotificacoes("");

    try {
      let permissao = Notification.permission;

      if (permissao === "default" && solicitarPermissao) {
        permissao = await Notification.requestPermission();
      }

      setPermissaoNotificacoes(permissao);

      if (permissao !== "granted") {
        if (permissao === "denied") {
          setErroNotificacoes(
            "As notificações foram bloqueadas. Libere a permissão nas configurações do navegador.",
          );
        }

        return false;
      }

      const registro = await navigator.serviceWorker.register("/sw.js");

      await navigator.serviceWorker.ready;

      let inscricao = await registro.pushManager.getSubscription();

      if (!inscricao) {
        const respostaChave = await fetch(
          `${API_URL}/api/notificacoes/chave-publica`,
        );

        const dadosChave = await respostaChave.json().catch(() => null);

        if (!respostaChave.ok) {
          throw new Error(
            dadosChave?.detail ||
              "Não foi possível obter a chave de notificações.",
          );
        }

        inscricao = await registro.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: converterChaveVapid(dadosChave.public_key),
        });
      }

      const dadosInscricao = inscricao.toJSON();

      if (
        !dadosInscricao.endpoint ||
        !dadosInscricao.keys?.p256dh ||
        !dadosInscricao.keys?.auth
      ) {
        throw new Error("O navegador não retornou uma inscrição Push válida.");
      }

      const resposta = await fetch(`${API_URL}/api/notificacoes/inscricoes`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          cliente_id: idCliente,
          endpoint: dadosInscricao.endpoint,
          keys: {
            p256dh: dadosInscricao.keys.p256dh,
            auth: dadosInscricao.keys.auth,
          },
        }),
      });

      const dadosResposta = await resposta.json().catch(() => null);

      if (!resposta.ok) {
        throw new Error(
          dadosResposta?.detail ||
            "Não foi possível salvar a inscrição de notificações.",
        );
      }

      setNotificacoesAtivas(true);
      return true;
    } catch (erro) {
      console.error(erro);

      setErroNotificacoes(
        erro instanceof Error
          ? erro.message
          : "Não foi possível ativar as notificações.",
      );

      return false;
    } finally {
      setAtivandoNotificacoes(false);
    }
  }

  async function ativarNotificacoes() {
    if (!clienteLogado || !clienteId) {
      setErroNotificacoes(
        "Entre na sua conta antes de ativar as notificações.",
      );
      return;
    }

    await sincronizarInscricaoPush(clienteId, true);
  }

  async function removerInscricaoPush(idCliente: number) {
    if (!notificacoesSuportadas || !("serviceWorker" in navigator)) {
      return;
    }

    try {
      const registro = await navigator.serviceWorker.getRegistration("/sw.js");

      const inscricao = await registro?.pushManager.getSubscription();

      if (!inscricao) {
        return;
      }

      await fetch(`${API_URL}/api/notificacoes/inscricoes/remover`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          cliente_id: idCliente,
          endpoint: inscricao.endpoint,
        }),
      });

      await inscricao.unsubscribe();
    } catch (erro) {
      console.error("Não foi possível remover a inscrição Push.", erro);
    } finally {
      setNotificacoesAtivas(false);
    }
  }

  async function sairCliente() {
    if (clienteId) {
      await removerInscricaoPush(clienteId);
    }

    localStorage.removeItem("izidelivery_cliente");
    requisicaoAcompanhamentoRef.current += 1;
    historicoRef.current = [];
    setHistoricoCliente([]);
    setHistoricoAberto(false);
    setErroHistorico("");
    enderecoPedidoRef.current = null;
    localStorage.removeItem("izidelivery_pedido_atual");
    localStorage.removeItem("izidelivery_pedido_cliente_id");

    if (carrinhoColaborativo?.eh_criador) {
      ocultarCarrinhoColaborativoDoCriadorAoSair();
    }

    setMenuContaAberto(false);
    setLoginCabecalhoAberto(false);
    setEditarPerfilAberto(false);
    setHistoricoAberto(false);
    setHistoricoCliente([]);
    setAbrirHistoricoAposLogin(false);
    setClienteLogado(false);
    setClienteId(null);
    setNomeCliente("");
    setTelefone("");
    setClienteEncontrado(false);
    setClienteNaoEncontrado(false);
    setEnderecos([]);
    setEnderecoSelecionado(null);
    setTipoEntrega(null);
    setFormaPagamento(null);
    setMostrarNovoEndereco(false);
    setPedidoCriado(null);
    setModalColaborativoAberto(false);
    setNotificacaoPedido(null);
    setCancelamentoClienteAberto(false);
    setEtapaCheckout("identificacao");
    setCheckoutAberto(false);
  }

  function abrirEdicaoPerfil() {
    setNomePerfil(nomeCliente);
    setMenuContaAberto(false);
    setEditarPerfilAberto(true);
  }

  async function salvarPerfil() {
    if (!clienteId || nomePerfil.trim().length < 2) {
      return;
    }

    const resposta = await fetch(`${API_URL}/api/clientes/${clienteId}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        nome: nomePerfil.trim(),
      }),
    });

    if (!resposta.ok) {
      alert("Não foi possível atualizar o perfil.");
      return;
    }

    const clienteAtualizado = await resposta.json();

    setNomeCliente(clienteAtualizado.nome);

    salvarSessaoCliente(clienteId, clienteAtualizado.nome, telefone);

    setEditarPerfilAberto(false);
  }

  async function abrirCheckout() {
    if (carrinhoColaborativo) {
      if (!carrinhoColaborativo.eh_criador) {
        setAvisoColaborativo({
          titulo: "Acesso restrito",
          descricao: "Somente o criador pode acessar o checkout colaborativo.",
        });
        return;
      }

      if (carrinhoColaborativo.status !== "Finalizando") {
        setAvisoColaborativo({
          titulo: "Lobby ainda não finalizado",
          descricao: "Conclua o lobby antes de abrir o checkout.",
        });
        return;
      }
    }

    setCheckoutAberto(true);
    setClienteEncontrado(false);
    setClienteNaoEncontrado(false);
    setTipoEntrega(null);
    setFormaPagamento(null);
    setMostrarNovoEndereco(false);

    if (clienteLogado && clienteId) {
      await carregarEnderecos(clienteId);
      setEtapaCheckout("entrega");
      return;
    }

    setEtapaCheckout("identificacao");
  }

  function fecharCheckout() {
    setCheckoutAberto(false);
    setEtapaCheckout("identificacao");
    setClienteEncontrado(false);
    setClienteNaoEncontrado(false);
  }

  async function buscarCliente() {
    const resposta = await fetch(
      `${API_URL}/api/clientes/telefone/${telefone}`,
    );

    if (resposta.ok) {
      const cliente = await resposta.json();

      setClienteId(cliente.id);
      setNomeCliente(cliente.nome);
      setClienteEncontrado(true);
      setClienteNaoEncontrado(false);
      await carregarEnderecos(cliente.id);
      return;
    }

    if (resposta.status === 404) {
      setClienteId(null);
      setNomeCliente("");
      setClienteEncontrado(false);
      setClienteNaoEncontrado(true);
    }
  }

  async function cadastrarCliente() {
    const resposta = await fetch(`${API_URL}/api/clientes`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        telefone,
        nome: nomeCliente,
      }),
    });

    if (resposta.ok) {
      const cliente = await resposta.json();

      setClienteId(cliente.id);
      setNomeCliente(cliente.nome);
      setClienteEncontrado(true);
      setClienteNaoEncontrado(false);

      await concluirLoginCliente(
        cliente.id,
        cliente.nome,
        telefone,
        "checkout",
      );
    }
  }

  function formatarTelefone(telefoneCliente: string) {
    const numeros = telefoneCliente.replace(/\D/g, "");

    if (numeros.length === 11) {
      return `(${numeros.slice(0, 2)}) ${numeros.slice(2, 7)}-${numeros.slice(7)}`;
    }

    if (numeros.length === 10) {
      return `(${numeros.slice(0, 2)}) ${numeros.slice(2, 6)}-${numeros.slice(6)}`;
    }

    return telefoneCliente;
  }

  async function carregarEnderecos(clienteId: number) {
    const resposta = await fetch(
      `${API_URL}/api/clientes/${clienteId}/enderecos`,
    );

    if (resposta.ok) {
      const dados = await resposta.json();

      setEnderecos(dados);

      if (dados.length > 0) {
        setEnderecoSelecionado(dados[0].id);
      }
    }
  }

  async function cadastrarEndereco() {
    if (!clienteId) {
      return;
    }

    const resposta = await fetch(`${API_URL}/api/enderecos`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        cliente_id: clienteId,
        logradouro,
        numero,
        complemento: complemento || null,
        bairro,
        cidade,
        referencia: referencia || null,
      }),
    });

    if (resposta.ok) {
      const endereco = await resposta.json();

      await carregarEnderecos(clienteId);
      setEnderecoSelecionado(endereco.id);

      setLogradouro("");
      setNumero("");
      setComplemento("");
      setBairro("");
      setCidade("");
      setReferencia("");
      setMostrarNovoEndereco(false);
    }
  }

  async function finalizarPedido() {
    const finalizacaoColaborativa = Boolean(carrinhoColaborativo);
    const sessaoTokenFinalizacao = sessaoTokenColaborativa;

    if (!clienteId || !tipoEntrega || !formaPagamento) {
      if (carrinhoColaborativo) {
        setAvisoColaborativo({
          titulo: "Confira o checkout",
          descricao: "Preencha as informações do pedido antes de continuar.",
        });
      } else {
        alert("Preencha as informações do pedido.");
      }
      return;
    }

    if (carrinhoColaborativo) {
      if (
        !carrinhoColaborativo.eh_criador ||
        carrinhoColaborativo.status !== "Finalizando" ||
        !sessaoTokenColaborativa ||
        !participanteTokenColaborativo
      ) {
        setAvisoColaborativo({
          titulo: "Pedido colaborativo indisponível",
          descricao: "Este pedido colaborativo não pode ser finalizado agora.",
        });
        return;
      }

      if (tipoEntrega === "Entrega" && !enderecoSelecionado) {
        setAvisoColaborativo({
          titulo: "Selecione o endereço",
          descricao:
            "Selecione um endereço de entrega antes de finalizar o pedido colaborativo.",
        });
        return;
      }
    } else {
      if (!tipoEntrega) {
        alert("Selecione como deseja receber o pedido.");
        return;
      }

      if (tipoEntrega === "Entrega" && !enderecoSelecionado) {
        alert("Selecione um endereço de entrega.");
        return;
      }
    }

    if (enviandoPedido) {
      return;
    }

    const itensAgrupados = carrinho.map((item) => ({
      produto_id: item.produto.id,
      quantidade: item.quantidade,
      observacao: item.observacao || null,
    }));

    setEnviandoPedido(true);

    try {
      const url = finalizacaoColaborativa
        ? `${API_URL}/api/carrinhos-colaborativos/sessoes/${sessaoTokenFinalizacao}/finalizar`
        : `${API_URL}/api/pedidos`;

      const corpo = finalizacaoColaborativa
        ? {
            participante_token: participanteTokenColaborativo,
            cliente_id: clienteId,
            tipo_entrega: tipoEntrega,
            forma_pagamento: formaPagamento,
            endereco_id: tipoEntrega === "Entrega" ? enderecoSelecionado : null,
          }
        : {
            cliente_id: clienteId,
            tipo_entrega: tipoEntrega,
            forma_pagamento: formaPagamento,
            endereco_id: tipoEntrega === "Entrega" ? enderecoSelecionado : null,
            itens: itensAgrupados,
          };

      const resposta = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(corpo),
      });

      if (!resposta.ok) {
        const erro = await resposta.json().catch(() => null);

        if (finalizacaoColaborativa) {
          setAvisoColaborativo({
            titulo: "Não foi possível enviar o pedido",
            descricao:
              erro?.detail || "Não foi possível enviar o pedido colaborativo.",
          });
        } else {
          alert(erro?.detail || "Não foi possível enviar o pedido.");
        }
        return;
      }

      const pedido: PedidoCriado = await resposta.json();
      setPedidoCriado(pedido);

      enderecoPedidoRef.current = pedido.tipo_entrega === "Entrega" && enderecoConfirmacao ? { id: pedido.id, endereco: enderecoConfirmacao } : null;
      atualizarPedidosRef.current();

      if (finalizacaoColaborativa) {
        limparCarrinhoColaborativoLocal();
      } else {
        setCarrinho([]);
      }

      setTipoEntrega(pedido.tipo_entrega);
      setEtapaCheckout("pedido_enviado");
    } catch (erro) {
      console.error(erro);

      if (finalizacaoColaborativa) {
        setAvisoColaborativo({
          titulo: "Não foi possível enviar o pedido",
          descricao: "Não foi possível enviar o pedido colaborativo.",
        });
      } else {
        alert("Não foi possível enviar o pedido.");
      }
    } finally {
      setEnviandoPedido(false);
    }
  }

  function fecharPedidoEnviado() {
    setCheckoutAberto(false);
  }

  function encerrarAcompanhamentoPedido() {
    setCheckoutAberto(false);
    setEtapaCheckout("identificacao");
    const proximo = historicoRef.current.find(p => p.id !== pedidoCriado?.id && !pedidoFinalizado(p.status));
    setPedidoCriado(proximo ? converterPedidoHistorico(proximo) : null);
    setNotificacaoPedido(null);
    atualizarPedidosRef.current();
  }

  function abrirAcompanhamentoPedido() {
    if (pedidosAtivos.length > 1) { abrirMeusPedidos(); return; }
    if (pedidosAtivos.length === 1 && pedidosAtivos[0].id !== pedidoCriado?.id) {
      void abrirPedidoEspecifico(pedidosAtivos[0].id);
      return;
    }
    if (!pedidoCriado) return;
    void abrirPedidoEspecifico(pedidoCriado.id);
  }

  function detalhesStatusPedido(
    status: string,
    tipo: TipoEntrega,
    motivo?: string | null,
  ) {
    switch (status) {
      case "Aguardando Confirmação":
        return {
          titulo: "Pedido enviado",
          descricao:
            "Seu pedido foi enviado ao estabelecimento e aguarda confirmação.",
          icone: "⌛",
          corIcone: "bg-yellow-100 text-yellow-700",
          corStatus: "bg-yellow-100 text-yellow-800",
          corBarra: "bg-yellow-500",
        };

      case "Confirmado":
        return {
          titulo: "Pedido confirmado!",
          descricao: "O estabelecimento aceitou seu pedido.",
          icone: "✓",
          corIcone: "bg-blue-100 text-blue-700",
          corStatus: "bg-blue-100 text-blue-800",
          corBarra: "bg-blue-600",
        };

      case "Em Preparação":
        return {
          titulo: "Pedido em preparação",
          descricao: "O estabelecimento já está preparando seu pedido.",
          icone: "●",
          corIcone: "bg-orange-100 text-orange-700",
          corStatus: "bg-orange-100 text-orange-800",
          corBarra: "bg-orange-500",
        };

      case "Pronto":
        return {
          titulo:
            tipo === "Retirada"
              ? "Pedido pronto para retirada!"
              : "Pedido pronto!",
          descricao:
            tipo === "Retirada"
              ? "Seu pedido já pode ser retirado no estabelecimento."
              : "Seu pedido está pronto e será enviado para entrega.",
          icone: "✓",
          corIcone: "bg-purple-100 text-purple-700",
          corStatus: "bg-purple-100 text-purple-800",
          corBarra: "bg-purple-600",
        };

      case "Saiu para Entrega":
        return {
          titulo: "Saiu para entrega!",
          descricao: "Seu pedido está a caminho do endereço informado.",
          icone: "→",
          corIcone: "bg-cyan-100 text-cyan-700",
          corStatus: "bg-cyan-100 text-cyan-800",
          corBarra: "bg-cyan-600",
        };

      case "Concluído":
        return {
          titulo: "Pedido concluído!",
          descricao:
            tipo === "Retirada"
              ? "A retirada do pedido foi concluída."
              : "A entrega do pedido foi concluída.",
          icone: "✓",
          corIcone: "bg-green-100 text-green-700",
          corStatus: "bg-green-100 text-green-800",
          corBarra: "bg-green-600",
        };

      case "Recusado":
        return {
          titulo: "Pedido recusado",
          descricao:
            motivo || "O estabelecimento não pôde aceitar este pedido.",
          icone: "×",
          corIcone: "bg-red-100 text-red-700",
          corStatus: "bg-red-100 text-red-800",
          corBarra: "bg-red-600",
        };

      case "Cancelado":
        return {
          titulo: "Pedido cancelado",
          descricao:
            motivo || "Este pedido foi cancelado pelo estabelecimento.",
          icone: "×",
          corIcone: "bg-red-100 text-red-700",
          corStatus: "bg-red-100 text-red-800",
          corBarra: "bg-red-600",
        };

      default:
        return {
          titulo: status,
          descricao: "O status do pedido foi atualizado.",
          icone: "•",
          corIcone: "bg-gray-100 text-gray-700",
          corStatus: "bg-gray-100 text-gray-700",
          corBarra: "bg-gray-500",
        };
    }
  }

  function progressoPedido(pedido: PedidoCriado) {
    if (pedido.status === "Recusado" || pedido.status === "Cancelado") {
      return 100;
    }

    const etapas =
      pedido.tipo_entrega === "Entrega"
        ? [
            "Aguardando Confirmação",
            "Confirmado",
            "Em Preparação",
            "Pronto",
            "Saiu para Entrega",
            "Concluído",
          ]
        : [
            "Aguardando Confirmação",
            "Confirmado",
            "Em Preparação",
            "Pronto",
            "Concluído",
          ];

    const indice = etapas.indexOf(pedido.status);

    if (indice < 0) {
      return 0;
    }

    return (indice / (etapas.length - 1)) * 100;
  }

  function pedidoFinalizado(status: string) {
    return ["Concluído", "Recusado", "Cancelado"].includes(status);
  }

  function clientePodeCancelarPedido(status: string) {
    return ["Aguardando Confirmação", "Confirmado", "Em Preparação"].includes(
      status,
    );
  }

  function abrirCancelamentoCliente() {
    setMotivoCancelamentoCliente("");
    setErroCancelamentoCliente("");
    setCancelamentoClienteAberto(true);
  }

  function fecharCancelamentoCliente() {
    if (enviandoCancelamentoCliente) {
      return;
    }

    setCancelamentoClienteAberto(false);
    setMotivoCancelamentoCliente("");
    setErroCancelamentoCliente("");
  }

  async function cancelarPedidoCliente() {
    if (!clienteLogado || !pedidoCriado || !clienteId) {
      return;
    }

    const pedidoAtual = pedidoCriado;
    const motivo = motivoCancelamentoCliente.trim();

    if (motivo.length < 5) {
      setErroCancelamentoCliente(
        "Informe um motivo com pelo menos 5 caracteres.",
      );
      return;
    }

    setEnviandoCancelamentoCliente(true);
    setErroCancelamentoCliente("");

    try {
      const resposta = await fetch(
        `${API_URL}/api/pedidos/${pedidoAtual.id}/cancelamento-cliente`,
        {
          method: "PATCH",

          headers: {
            "Content-Type": "application/json",
          },

          body: JSON.stringify({
            cliente_id: clienteId,
            motivo,
          }),
        },
      );

      const dados = await resposta.json().catch(() => null);

      if (!resposta.ok) {
        setErroCancelamentoCliente(
          dados?.detail || "Não foi possível cancelar o pedido.",
        );
        return;
      }

      setPedidoCriado((atual) => {
        if (!atual || atual.id !== pedidoAtual.id) {
          return atual;
        }

        return {
          ...atual,
          status: "Cancelado",
          motivo_status: motivo,
        };
      });
      atualizarPedidosRef.current();

      setCancelamentoClienteAberto(false);
      setMotivoCancelamentoCliente("");

      setNotificacaoPedido({
        titulo: `Pedido #${pedidoAtual.id} cancelado`,
        descricao: "O cancelamento foi realizado com sucesso.",
        status: "Cancelado",
        tipo: "negativo",
      });

      if (timerNotificacaoPedido.current) {
        clearTimeout(timerNotificacaoPedido.current);
      }

      timerNotificacaoPedido.current = setTimeout(() => {
        setNotificacaoPedido(null);
      }, 3500);
    } catch (erro) {
      console.error(erro);

      setErroCancelamentoCliente("Não foi possível cancelar o pedido.");
    } finally {
      setEnviandoCancelamentoCliente(false);
    }
  }

  const totalCarrinho = carrinhoColaborativo
    ? carrinhoColaborativo.total
    : carrinho.reduce(
        (total, item) => total + item.produto.preco * item.quantidade,
        0,
      );

  const meusItensColaborativos = carrinhoColaborativo
    ? carrinhoColaborativo.itens.filter(
        (item) =>
          item.participante_id === carrinhoColaborativo.participante_atual.id,
      )
    : [];

  const enderecoConfirmacao =
    enderecos.find((endereco) => endereco.id === enderecoSelecionado) ?? null;

  function alterarQuantidadeCarrinho(indice: number, quantidade: number) {
    if (quantidade < 1) {
      return;
    }

    setCarrinho((carrinhoAtual) =>
      carrinhoAtual.map((item, itemIndice) =>
        itemIndice === indice
          ? {
              ...item,
              quantidade,
            }
          : item,
      ),
    );
  }

  function removerItemCarrinho(indice: number) {
    setCarrinho((carrinhoAtual) =>
      carrinhoAtual.filter((_, itemIndice) => itemIndice !== indice),
    );
  }

  const gruposVisiveis = Array.from(
    new Set(produtos.map((p) => p.grupo_nome || "Outros")),
  )
    .map((nome) => ({
      nome,
      produtos: produtos.filter(
        (p) =>
          (p.grupo_nome || "Outros") === nome &&
          (!buscaProduto.trim() ||
            normalizar(p.nome + " " + (p.descricao || "")).includes(
              normalizar(buscaProduto),
            )),
      ),
    }))
    .filter((g) => g.produtos.length > 0);
  useEffect(() => {
    const atualizar = () => {
      setCompacto(
        (topoVitrine.current?.getBoundingClientRect().bottom ?? 100) < 90,
      );
      const secoes = Array.from(
        document.querySelectorAll<HTMLElement>("[data-categoria-cardapio]"),
      );
      let atual = secoes[0]?.dataset.categoriaCardapio ?? "";
      for (const secao of secoes) {
        if (secao.getBoundingClientRect().top <= (window.matchMedia("(max-width: 767px)").matches ? 84 : 150))
          atual = secao.dataset.categoriaCardapio ?? atual;
      }
      setCategoriaAtual(atual);
    };
    atualizar();
    window.addEventListener("scroll", atualizar, { passive: true });
    window.addEventListener("resize", atualizar);
    return () => {
      window.removeEventListener("scroll", atualizar);
      window.removeEventListener("resize", atualizar);
    };
  }, [produtos, buscaProduto]);
  const navegarCategoria = (nome: string) => {
    setCategoriaAtual(nome);
    Array.from(
      document.querySelectorAll<HTMLElement>("[data-categoria-cardapio]"),
    )
      .find((el) => el.dataset.categoriaCardapio === nome)
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const seletorCategoria = (
    <select
      aria-label="Ir para categoria"
      value={categoriaAtual}
      onChange={(e) => navegarCategoria(e.target.value)}
      className="min-w-0 max-w-[145px] rounded-lg border border-gray-200 bg-white px-2 py-2.5 text-sm font-semibold text-gray-700 sm:max-w-[210px]"
    >
      <option value="" disabled>
        Categorias
      </option>
      {gruposVisiveis.map((g) => (
        <option key={g.nome} value={g.nome}>
          {g.nome}
        </option>
      ))}
    </select>
  );
  const campoBusca = (
    <input
      aria-label="Buscar produto"
      value={buscaProduto}
      onChange={(e) => setBuscaProduto(e.target.value)}
      placeholder="Buscar no cardápio"
      className="min-w-0 flex-1 rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-red-500 sm:max-w-sm"
    />
  );
  return (
    <main className="izi-mobile-page min-h-screen bg-gray-100">
      {compacto && (
        <div className="izi-mobile-only izi-mobile-top" aria-label="Navegação do cardápio">
          {identidade.logo_url ? (
            <img src={API_URL + identidade.logo_url} alt={identidade.nome} />
          ) : (
            <span className="izi-mobile-logo">{identidade.nome.charAt(0)}</span>
          )}
          {seletorCategoria}
          {campoBusca}
        </div>
      )}
      <header
        className={`izi-desktop-header sticky top-0 z-40 px-4 py-3 transition-colors sm:px-6 ${compacto ? "border-b border-gray-200 bg-white text-gray-900 shadow-sm" : "bg-red-600 text-white"}`}
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-6">
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-4">
            {compacto ? (
              <>
                {identidade.logo_url ? (
                  <img
                    src={API_URL + identidade.logo_url}
                    alt={identidade.nome}
                    className="hidden h-11 w-11 rounded-lg object-cover sm:block"
                  />
                ) : (
                  <span className="hidden h-11 w-11 items-center justify-center rounded-lg bg-red-600 font-bold text-white sm:flex">
                    {identidade.nome.charAt(0)}
                  </span>
                )}
                {seletorCategoria}
                {campoBusca}
              </>
            ) : (
              <button
                type="button"
                onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
                className="flex items-center gap-2 rounded-lg bg-white/15 px-4 py-2 font-semibold"
              >
                ⌂ <span>Início</span>
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() =>
              document
                .getElementById("carrinho")
                ?.scrollIntoView({ behavior: "smooth", block: "start" })
            }
            className={`shrink-0 rounded-lg px-2 py-2 text-sm font-semibold lg:hidden ${compacto ? "text-red-600" : "text-white"}`}
            aria-label="Ver carrinho"
          >
            🛍{" "}
            {carrinhoColaborativo
              ? carrinhoColaborativo.itens.reduce((n, i) => n + i.quantidade, 0)
              : carrinho.reduce((n, i) => n + i.quantidade, 0)}
          </button>
          <button
            type="button"
            onClick={abrirMeusPedidos}
            aria-label="Meus pedidos"
            className="flex shrink-0 items-center gap-2 rounded-lg px-2 py-2 text-sm font-semibold hover:bg-gray-500/10"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              className="h-6 w-6"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M6 7h12l2 14H4L6 7Z M9 9V5a3 3 0 0 1 6 0v4 M9 15l2 2 4-4"
              />
            </svg>
            <span className="hidden sm:inline">Pedidos</span>
          </button>
          {clienteLogado ? (
            <div className="relative z-50">
              <button
                type="button"
                onClick={() => setMenuContaAberto((aberto) => !aberto)}
                className="flex cursor-pointer items-center gap-3 rounded-xl border border-transparent px-3 py-2.5 transition hover:border-gray-300 hover:bg-red-500/10 sm:px-4 sm:py-3"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-lg font-bold text-red-600 shadow-sm">
                  {nomeCliente.charAt(0).toUpperCase()}
                </div>

                <div className="hidden text-left sm:block">
                  <p className="text-xs opacity-75">Minha conta</p>

                  <p className="max-w-40 truncate font-semibold">
                    {nomeCliente}
                  </p>
                </div>

                <span
                  className={`hidden text-sm transition sm:inline ${
                    menuContaAberto ? "rotate-180" : ""
                  }`}
                >
                  ▼
                </span>
              </button>

              {menuContaAberto && (
                <>
                  <button
                    type="button"
                    aria-label="Fechar menu"
                    onClick={() => setMenuContaAberto(false)}
                    className="fixed inset-0 z-40 cursor-default"
                  />

                  <div className="absolute right-0 z-50 mt-2 w-72 overflow-hidden rounded-xl bg-white text-gray-900 shadow-xl">
                    <div className="border-b border-gray-100 p-5">
                      <p className="font-bold">{nomeCliente}</p>

                      <p className="mt-1 text-sm text-gray-500">
                        {formatarTelefone(telefone)}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={abrirEdicaoPerfil}
                      className="w-full cursor-pointer px-5 py-4 text-left font-medium hover:bg-gray-50"
                    >
                      Editar perfil
                    </button>

                    <button
                      type="button"
                      onClick={sairCliente}
                      className="w-full cursor-pointer border-t border-gray-100 px-5 py-4 text-left font-medium text-red-600 hover:bg-red-50"
                    >
                      Sair
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={abrirLoginCabecalho}
              className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2.5 font-semibold transition sm:gap-3 sm:px-4 ${compacto ? "border-gray-200 text-gray-700 hover:bg-gray-100" : "border-white/30 text-white hover:bg-red-700"}`}
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                className="h-6 w-6 shrink-0"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M15.75 6a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0ZM4.5 20.1a7.5 7.5 0 0 1 15 0"
                />
              </svg>

              <span className="hidden sm:inline">Entrar/Cadastrar</span>
              <span className="sm:hidden">Entrar</span>
            </button>
          )}
        </div>
      </header>

      <div
        ref={topoVitrine}
        className="izi-vitrine bg-gradient-to-b from-red-600 from-35% to-gray-100 to-35% px-4 pb-4 sm:px-6"
      >
        <div className="mx-auto max-w-6xl">
          <div className="h-36 overflow-hidden rounded-2xl border-4 border-white bg-gradient-to-br from-red-800 via-red-600 to-orange-500 shadow-sm sm:h-64 lg:h-72">
            {identidade.capa_url ? (
              <img
                src={API_URL + identidade.capa_url}
                alt={`Capa de ${identidade.nome}`}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full items-center justify-center text-2xl font-bold text-white/90">
                {identidade.nome}
              </div>
            )}
          </div>
          <div className="relative -mt-7 flex items-end gap-4 px-3 sm:-mt-12 sm:gap-6 sm:px-6">
            <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-4 border-white bg-red-600 text-4xl font-bold text-white shadow-md sm:h-36 sm:w-36">
              {identidade.logo_url ? (
                <img
                  src={API_URL + identidade.logo_url}
                  alt={`Logotipo de ${identidade.nome}`}
                  className="h-full w-full object-cover"
                />
              ) : (
                identidade.nome.charAt(0).toUpperCase()
              )}
            </div>
            <div className="min-w-0 pb-1">
              <h1 className="break-words text-2xl font-extrabold text-gray-900 sm:text-4xl">
                {identidade.nome}
              </h1>
              <p className="mt-2 text-sm text-gray-600">
                ⌖ {identidade.localizacao}{" "}
                <span className="hidden sm:inline">
                  {" "}
                  · Faça seu pedido online
                </span>
              </p>
            </div>
          </div>
        </div>
      </div>
      <div className="izi-menu-grid mx-auto grid max-w-6xl items-start gap-6 px-4 py-6 sm:gap-8 sm:px-6 sm:py-10 lg:grid-cols-3">
        <section className="min-w-0 lg:col-span-2">
          <h2 className="mb-4 text-2xl font-bold text-gray-900">Cardápio</h2>
          {!compacto && (
            <div className="mb-6 flex flex-wrap gap-2">
              {seletorCategoria}
              {campoBusca}
            </div>
          )}
          {avisoCatalogo && (
            <p
              role="alert"
              className="mb-4 rounded-lg bg-red-50 p-3 text-red-700"
            >
              {avisoCatalogo}
            </p>
          )}
          {!gruposVisiveis.length && (
            <p className="rounded-xl bg-white p-6 text-gray-500">
              Nenhum produto encontrado.
            </p>
          )}
          {gruposVisiveis.map((grupo) => (
            <div
              key={grupo.nome}
              data-categoria-cardapio={grupo.nome}
              className="mb-8 scroll-mt-28"
            >
              <h3 className="mb-4 text-xl font-bold text-gray-900">
                {grupo.nome}
              </h3>
              <div className="grid gap-4 md:grid-cols-2">
                {grupo.produtos.map((produto) => (
                  <button
                    key={produto.id}
                    type="button"
                    onClick={() => abrirProduto(produto)}
                    className="flex min-h-[130px] w-full cursor-pointer flex-row overflow-hidden rounded-xl border border-gray-200 bg-white p-3 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-red-200 hover:shadow-md sm:p-4"
                  >
                    <div className="flex min-w-0 flex-1 flex-col pr-3">
                      <h3 className="text-lg font-bold text-gray-900">
                        {produto.nome}
                      </h3>

                      {produto.descricao && (
                        <p className="mt-2 line-clamp-3 text-sm leading-6 text-gray-500">
                          {produto.descricao}
                        </p>
                      )}

                      <div className="mt-auto pt-4">
                        <span className="text-lg font-bold text-red-600">
                          R$ {produto.preco.toFixed(2).replace(".", ",")}
                        </span>
                      </div>
                    </div>

                    <div className="h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-gray-100 sm:h-28 sm:w-28">
                      {produto.imagem_url ? (
                        <img
                          src={`${API_URL}${produto.imagem_url}`}
                          alt={produto.nome}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center px-3 text-center text-xs text-gray-400">
                          Sem imagem
                        </div>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </section>

        <aside
          id="carrinho"
          data-mobile-open={sacolaMobileAberta}
          className="relative scroll-mt-24 h-fit self-start rounded-2xl bg-white p-5 shadow-sm lg:sticky lg:top-24 lg:max-h-[calc(100dvh-7rem)] lg:overflow-y-auto"
        >
          <div className="izi-mobile-only izi-mobile-cart-head">
            <strong>{identidade.nome} · Sua sacola</strong>
            <button type="button" aria-label="Fechar sacola" onClick={() => setSacolaMobileAberta(false)}>×</button>
          </div>
          {animarCarrinho && (
            <div
              role="status"
              className="izi-cart-feedback pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center rounded-2xl bg-white/70 backdrop-blur-sm"
            >
              <svg
                className="izi-cart-bag h-14 w-14 text-red-600"
                viewBox="0 0 48 48"
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M9 17h30l3 25H6zM16 17v-5a8 8 0 0 1 16 0v5M24 24v12M18 30h12" />
              </svg>
              <span className="mt-2 font-bold text-red-600">Adicionado!</span>
            </div>
          )}
          {!carrinhoColaborativo ? (
            <>
              <div className="flex items-start justify-between gap-3">
                <h2 className="text-xl font-bold text-gray-900">Seu pedido</h2>

                <button
                  type="button"
                  onClick={abrirModalCarrinhoColaborativo}
                  title="Criar pedido colaborativo"
                  className="group flex cursor-pointer items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-600 transition hover:border-red-300 hover:bg-red-100"
                >
                  <svg
                    viewBox="0 0 32 28"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    className="h-6 w-7"
                    aria-hidden="true"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M2.5 3.5h3l2.3 12.2h13.7l2.2-8.2H7.1"
                    />
                    <circle cx="10" cy="21.5" r="1.7" />
                    <circle cx="20" cy="21.5" r="1.7" />
                    <circle cx="23.8" cy="5" r="2.3" />
                    <circle cx="28.3" cy="7.2" r="1.8" />
                    <path
                      strokeLinecap="round"
                      d="M20.5 11c.8-2.1 2.1-3.1 3.8-3.1 1.8 0 3 .8 3.7 2.5"
                    />
                  </svg>
                  <span>Colaborativo</span>
                </button>
              </div>

              {carrinho.length === 0 ? (
                <div className="mt-5">
                  <p className="text-gray-500">Seu carrinho está vazio.</p>

                  <button
                    type="button"
                    onClick={abrirModalCarrinhoColaborativo}
                    className="mt-5 w-full cursor-pointer rounded-xl border border-dashed border-red-200 bg-red-50/60 p-4 text-left transition hover:bg-red-50"
                  >
                    <p className="font-semibold text-gray-900">
                      Vai pedir com outras pessoas?
                    </p>
                    <p className="mt-1 text-sm leading-5 text-gray-500">
                      Crie uma sessão e compartilhe um link com o grupo.
                    </p>
                    <p className="mt-3 text-sm font-semibold text-red-600">
                      Criar pedido colaborativo →
                    </p>
                  </button>
                </div>
              ) : (
                <div className="mt-4">
                  <div className="space-y-4">
                    {carrinho.map((item, indice) => (
                      <div
                        key={`${item.produto.id}-${indice}`}
                        className="border-b border-gray-200 pb-4"
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div className="min-w-0 flex-1">
                            <p className="break-words font-medium text-gray-900">
                              {item.produto.nome}
                            </p>

                            <DetalhesItem observacao={item.observacao} />

                            <p className="mt-1 text-sm text-gray-400">
                              R${" "}
                              {item.produto.preco.toFixed(2).replace(".", ",")}{" "}
                              cada
                            </p>
                          </div>

                          <span className="shrink-0 whitespace-nowrap font-semibold text-gray-900">
                            R${" "}
                            {(item.produto.preco * item.quantidade)
                              .toFixed(2)
                              .replace(".", ",")}
                          </span>
                        </div>

                        <div className="mt-3 flex items-center justify-between">
                          <div className="flex h-9 items-center overflow-hidden rounded-lg border border-gray-300">
                            <button
                              type="button"
                              onClick={() =>
                                alterarQuantidadeCarrinho(
                                  indice,
                                  item.quantidade - 1,
                                )
                              }
                              disabled={item.quantidade === 1}
                              className="h-full w-9 cursor-pointer text-gray-600 hover:bg-gray-100 disabled:cursor-not-allowed disabled:text-gray-300"
                            >
                              −
                            </button>
                            <span className="flex h-full w-10 items-center justify-center text-sm font-semibold text-gray-900">
                              {item.quantidade}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                alterarQuantidadeCarrinho(
                                  indice,
                                  item.quantidade + 1,
                                )
                              }
                              className="h-full w-9 cursor-pointer text-gray-600 hover:bg-gray-100"
                            >
                              +
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => removerItemCarrinho(indice)}
                            className="cursor-pointer text-sm font-medium text-red-600 hover:text-red-700"
                          >
                            Remover
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="mt-5 flex justify-between text-lg font-bold text-gray-900">
                    <span>Total</span>
                    <span>R$ {totalCarrinho.toFixed(2).replace(".", ",")}</span>
                  </div>

                  <button
                    onClick={abrirCheckout}
                    className="mt-6 w-full cursor-pointer rounded-lg bg-green-600 py-3 font-semibold text-white hover:bg-green-700"
                  >
                    Finalizar meu pedido
                  </button>

                  <button
                    type="button"
                    onClick={abrirModalCarrinhoColaborativo}
                    className="mt-3 flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-red-200 py-3 text-sm font-semibold text-red-600 transition hover:bg-red-50"
                  >
                    Usar estes itens em um pedido colaborativo
                  </button>
                </div>
              )}
            </>
          ) : (
            <div>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-red-500">
                    Pedido colaborativo
                  </p>
                  <h2 className="mt-1 text-xl font-bold text-gray-900">
                    Lobby de {carrinhoColaborativo.criador_nome}
                  </h2>
                  <p className="mt-1 text-sm text-gray-500">
                    Você está como{" "}
                    {carrinhoColaborativo.participante_atual.apelido}
                    {carrinhoColaborativo.eh_criador ? " • criador" : ""}.
                  </p>
                </div>

                <div className="rounded-xl bg-gray-900 px-3 py-2 text-center text-white">
                  <p className="text-lg font-black leading-none">
                    {carrinhoColaborativo.concluidos}/
                    {carrinhoColaborativo.total_participantes}
                  </p>
                  <p className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-gray-300">
                    prontos
                  </p>
                </div>
              </div>

              {carrinhoColaborativo.eh_criador &&
                carrinhoColaborativo.status === "Aberto" && (
                  <div className="mt-5 rounded-xl border border-red-100 bg-red-50 p-4">
                    <p className="text-sm font-bold text-gray-900">
                      Convide o grupo
                    </p>
                    <p className="mt-1 break-all text-xs leading-5 text-gray-500">
                      {linkCompartilhamentoColaborativo()}
                    </p>
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => void copiarLinkCarrinho()}
                        className="cursor-pointer rounded-lg bg-white px-3 py-2.5 text-sm font-semibold text-red-600 shadow-sm hover:bg-red-100"
                      >
                        {linkCopiado ? "✓ Copiado" : "Copiar link"}
                      </button>
                      <button
                        type="button"
                        onClick={() => void compartilharLinkCarrinho()}
                        className="cursor-pointer rounded-lg bg-red-600 px-3 py-2.5 text-sm font-semibold text-white hover:bg-red-700"
                      >
                        Compartilhar
                      </button>
                    </div>
                  </div>
                )}

              {carrinhoColaborativo.eh_criador &&
                carrinhoColaborativo.status === "Aberto" &&
                carrinhoColaborativo.total_participantes < 2 && (
                  <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
                    <p className="text-sm font-bold text-amber-900">
                      Falta pelo menos mais uma pessoa
                    </p>
                    <p className="mt-1 text-sm leading-6 text-amber-800">
                      O pedido colaborativo precisa de pelo menos 2
                      participantes. Compartilhe o link acima. Se preferir fazer
                      um pedido individual, use o botão "Encerrar sessão
                      colaborativa" abaixo. Seus itens voltarão automaticamente
                      para o carrinho normal.
                    </p>
                  </div>
                )}

              <div className="mt-5 space-y-2">
                {carrinhoColaborativo.participantes.map((participante) => (
                  <div
                    key={participante.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-gray-200 bg-gray-50 px-3 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-gray-900">
                        {participante.apelido}
                        {Boolean(participante.eh_criador) && (
                          <span className="ml-1 text-xs font-medium text-red-500">
                            criador
                          </span>
                        )}
                      </p>
                      <p
                        className={`mt-0.5 text-xs font-semibold ${
                          participante.status === "Concluido"
                            ? "text-green-600"
                            : "text-amber-600"
                        }`}
                      >
                        {participante.status === "Concluido"
                          ? "✓ Pronto"
                          : "● Escolhendo produtos"}
                      </p>
                    </div>

                    {carrinhoColaborativo.eh_criador &&
                      !participante.eh_criador &&
                      carrinhoColaborativo.status === "Aberto" && (
                        <button
                          type="button"
                          onClick={() =>
                            solicitarRemocaoParticipanteColaborativo(
                              participante.id,
                            )
                          }
                          className="cursor-pointer rounded-lg px-2 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-100"
                        >
                          Remover
                        </button>
                      )}
                  </div>
                ))}
              </div>

              {carrinhoColaborativo.participante_atual.status ===
                "Escolhendo" && carrinhoColaborativo.status === "Aberto" ? (
                <>
                  <div className="mt-6 border-t border-gray-200 pt-5">
                    <div className="flex items-center justify-between">
                      <h3 className="font-bold text-gray-900">Seus itens</h3>
                      <span className="text-xs text-gray-400">
                        Só você pode editar
                      </span>
                    </div>

                    {meusItensColaborativos.length === 0 ? (
                      <div className="mt-3 rounded-xl border border-dashed border-gray-300 p-4 text-center text-sm text-gray-500">
                        Escolha seus produtos no cardápio.
                      </div>
                    ) : (
                      <div className="mt-3 space-y-3">
                        {meusItensColaborativos.map((item) => (
                          <div
                            key={item.id}
                            className="rounded-xl border border-gray-200 p-3"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <p className="font-medium text-gray-900">
                                  {item.produto_nome}
                                </p>
                                <DetalhesItem observacao={item.observacao} />
                              </div>
                              <p className="shrink-0 text-sm font-semibold text-gray-900">
                                R$ {item.subtotal.toFixed(2).replace(".", ",")}
                              </p>
                            </div>

                            <div className="mt-3 flex items-center justify-between">
                              <div className="flex h-8 items-center overflow-hidden rounded-lg border border-gray-300">
                                <button
                                  type="button"
                                  onClick={() =>
                                    void alterarQuantidadeItemColaborativo(
                                      item,
                                      item.quantidade - 1,
                                    )
                                  }
                                  disabled={item.quantidade === 1}
                                  className="h-full w-8 cursor-pointer text-gray-600 hover:bg-gray-100 disabled:text-gray-300"
                                >
                                  −
                                </button>
                                <span className="flex h-full w-9 items-center justify-center text-sm font-semibold">
                                  {item.quantidade}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void alterarQuantidadeItemColaborativo(
                                      item,
                                      item.quantidade + 1,
                                    )
                                  }
                                  className="h-full w-8 cursor-pointer text-gray-600 hover:bg-gray-100"
                                >
                                  +
                                </button>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  void removerItemCarrinhoColaborativo(item)
                                }
                                className="cursor-pointer text-xs font-semibold text-red-600"
                              >
                                Remover
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setConfirmacaoConclusaoAberta(true)}
                    className="mt-5 w-full cursor-pointer rounded-xl bg-gray-900 py-3.5 font-semibold text-white hover:bg-black"
                  >
                    Concluir minha participação
                  </button>
                </>
              ) : (
                <div className="mt-6 border-t border-gray-200 pt-5">
                  <div className="rounded-xl border border-green-200 bg-green-50 p-4 text-center">
                    <p className="font-bold text-green-800">
                      {carrinhoColaborativo.status === "Finalizando"
                        ? "O criador iniciou a finalização"
                        : carrinhoColaborativo.status === "Finalizado"
                          ? "Pedido colaborativo enviado"
                          : carrinhoColaborativo.status === "Encerrado"
                            ? "Sessão encerrada"
                            : "Sua participação está concluída ✓"}
                    </p>
                    <p className="mt-1 text-sm leading-5 text-green-700">
                      {carrinhoColaborativo.status === "Aberto"
                        ? "Seus itens estão bloqueados. Acompanhe abaixo enquanto o restante do grupo termina."
                        : "A sessão não aceita mais alterações."}
                    </p>
                  </div>
                </div>
              )}

              <div className="mt-6 border-t border-gray-200 pt-5">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-gray-900">Pedido do grupo</h3>
                  <span className="font-bold text-red-600">
                    R$ {carrinhoColaborativo.total.toFixed(2).replace(".", ",")}
                  </span>
                </div>

                <div className="mt-4 space-y-4">
                  {carrinhoColaborativo.participantes.map((participante) => {
                    const itensParticipante = carrinhoColaborativo.itens.filter(
                      (item) => item.participante_id === participante.id,
                    );

                    return (
                      <div
                        key={participante.id}
                        className="rounded-xl bg-gray-50 p-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-sm font-bold text-gray-900">
                            {participante.apelido}
                          </p>
                          <span
                            className={`rounded-full px-2 py-1 text-[10px] font-bold ${
                              participante.status === "Concluido"
                                ? "bg-green-100 text-green-700"
                                : "bg-amber-100 text-amber-700"
                            }`}
                          >
                            {participante.status === "Concluido"
                              ? "PRONTO"
                              : "ESCOLHENDO"}
                          </span>
                        </div>
                        {itensParticipante.length === 0 ? (
                          <p className="mt-2 text-xs text-gray-400">
                            Nenhum item ainda.
                          </p>
                        ) : (
                          <div className="mt-2 space-y-1.5">
                            {itensParticipante.map((item) => (
                              <div
                                key={item.id}
                                className="flex justify-between gap-3 text-sm"
                              >
                                <span className="text-gray-600">
                                  {item.quantidade}x {item.produto_nome}
                                </span>
                                <span className="font-medium text-gray-800">
                                  R${" "}
                                  {item.subtotal.toFixed(2).replace(".", ",")}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {carrinhoColaborativo.eh_criador &&
                carrinhoColaborativo.status === "Aberto" && (
                  <button
                    type="button"
                    onClick={iniciarFinalizacaoCarrinhoColaborativo}
                    disabled={
                      !carrinhoColaborativo.todos_concluidos ||
                      carrinhoColaborativo.itens.length === 0 ||
                      carregandoColaborativo
                    }
                    className={`mt-6 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl py-3.5 font-semibold transition ${
                      carrinhoColaborativo.total_participantes < 2 &&
                      carrinhoColaborativo.todos_concluidos
                        ? "border border-gray-300 bg-gray-200 text-gray-600 hover:bg-gray-300"
                        : "bg-green-600 text-white hover:bg-green-700 disabled:cursor-not-allowed disabled:bg-gray-200 disabled:text-gray-500"
                    }`}
                  >
                    {carrinhoColaborativo.total_participantes < 2 &&
                      carrinhoColaborativo.todos_concluidos && (
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          className="h-5 w-5"
                        >
                          <rect width="14" height="11" x="5" y="11" rx="2" />
                          <path d="M8 11V7a4 4 0 0 1 8 0v4" />
                        </svg>
                      )}

                    {carrinhoColaborativo.todos_concluidos
                      ? carrinhoColaborativo.total_participantes < 2
                        ? "Checkout bloqueado"
                        : "Prosseguir para checkout"
                      : `Aguardando o grupo • ${carrinhoColaborativo.concluidos}/${carrinhoColaborativo.total_participantes}`}
                  </button>
                )}

              {carrinhoColaborativo.status === "Aberto" &&
                carrinhoColaborativo.eh_criador && (
                  <button
                    type="button"
                    onClick={abrirConfirmacaoSaidaCarrinhoColaborativo}
                    className="mt-3 w-full cursor-pointer rounded-xl border border-red-200 bg-red-50 py-3 text-sm font-semibold text-red-600 transition hover:bg-red-100"
                  >
                    Encerrar sessão colaborativa
                  </button>
                )}

              {carrinhoColaborativo.status === "Aberto" &&
                !carrinhoColaborativo.eh_criador &&
                carrinhoColaborativo.participante_atual.status ===
                  "Escolhendo" && (
                  <button
                    type="button"
                    onClick={abrirConfirmacaoSaidaCarrinhoColaborativo}
                    className="mt-3 w-full cursor-pointer py-2 text-sm font-semibold text-gray-400 hover:text-red-600"
                  >
                    Sair da sessão
                  </button>
                )}
            </div>
          )}
          <button type="button" className="izi-mobile-only izi-mobile-return" onClick={() => setSacolaMobileAberta(false)}>
            Adicionar mais itens / Voltar ao cardápio
          </button>
        </aside>
      </div>
      <footer className="mt-6 bg-red-600 px-5 py-7 text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 text-sm">
          <div>
            <p className="font-semibold">
              {identidade.nome} · {new Date().getFullYear()} · Todos os direitos
              reservados
            </p>
            <p className="mt-2 text-red-100">
              CNPJ: {identidade.cnpj} | {formatarTelefone(identidade.telefone)}
            </p>
          </div>
          <span>
            Plataforma fornecida por <strong>iziDelivery</strong>
          </span>
        </div>
      </footer>
      <div className="izi-mobile-only izi-mobile-bottom">
        <button type="button" className="izi-mobile-bag" aria-label="Ver sacola" aria-controls="carrinho" aria-expanded={sacolaMobileAberta} onClick={() => { setMenuContaAberto(false); setSacolaMobileAberta(true); }}>
          <span className="izi-mobile-bag-count">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 7h14l2 14H3L5 7ZM8 9V5a4 4 0 0 1 8 0v4" /></svg>
            <span>{carrinhoColaborativo ? carrinhoColaborativo.itens.reduce((n, i) => n + i.quantidade, 0) : carrinho.reduce((n, i) => n + i.quantidade, 0)}</span>
          </span>
          <span>{animarCarrinho ? "Adicionado!" : carrinhoColaborativo ? "Sacola do grupo" : "Ver sacola"}</span>
          <span className="izi-mobile-bag-value">R$ {totalCarrinho.toFixed(2).replace(".", ",")}</span>
        </button>
        <nav className="izi-mobile-nav" aria-label="Menu do cliente">
          <button type="button" onClick={() => { setMenuContaAberto(false); setSacolaMobileAberta(false); window.scrollTo({ top: 0, behavior: "smooth" }); }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m3 10 9-7 9 7M5 9v12h5v-7h4v7h5V9" /></svg>
            <span>Início</span>
          </button>
          <button type="button" onClick={() => { setMenuContaAberto(false); setSacolaMobileAberta(false); abrirMeusPedidos(); }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2h6v2M8 10h8M8 14h8M8 18h5" /></svg>
            <span>Pedidos</span>
          </button>
          <button type="button" onClick={() => { setSacolaMobileAberta(false); if (clienteLogado) setMenuContaAberto(v => !v); else abrirLoginCabecalho(); }} aria-expanded={clienteLogado ? menuContaAberto : undefined}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/></svg>
            <span>Perfil</span>
          </button>
        </nav>
      </div>
      {clienteLogado && menuContaAberto && (
        <>
          <button type="button" className="izi-mobile-only izi-mobile-account-backdrop" aria-label="Fechar menu da conta" onClick={() => setMenuContaAberto(false)} />
          <div className="izi-mobile-only izi-mobile-account">
            <div><p className="font-bold text-gray-900 break-words">{nomeCliente}</p><p className="text-sm text-gray-500">{formatarTelefone(telefone)}</p></div>
            <button type="button" onClick={abrirEdicaoPerfil} className="font-semibold text-gray-800">Editar perfil</button>
            <button type="button" onClick={() => void sairCliente()} className="font-semibold text-red-600">Sair</button>
          </div>
        </>
      )}
      {checkoutAberto && (
        <div
          data-izi-checkout="true" data-izi-etapa={etapaCheckout}
          onClick={
            etapaCheckout === "identificacao" ? fecharCheckout : undefined
          }
          className={`izi-mobile-checkout fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 ${
            etapaCheckout === "identificacao"
              ? "cursor-pointer"
              : "cursor-default"
          }`}
        >
          <div
            onClick={(evento) => evento.stopPropagation()}
            className={`max-h-[90vh] w-full cursor-default overflow-y-auto rounded-2xl bg-white shadow-xl ${
              etapaCheckout === "identificacao" ? "max-w-md" : "max-w-2xl"
            }`}
          >
            {etapaCheckout === "identificacao" && (
              <>
                <div className="flex justify-end p-5 pb-0">
                  <button
                    type="button"
                    onClick={fecharCheckout}
                    className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-gray-100 text-2xl text-gray-500 hover:bg-gray-200"
                  >
                    ×
                  </button>
                </div>

                {clienteEncontrado ? (
                  <div className="px-8 pb-8">
                    <div className="text-center">
                      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-green-100 text-2xl">
                        ✓
                      </div>

                      <h2 className="mt-5 text-2xl font-bold text-gray-900">
                        Olá, {nomeCliente}!
                      </h2>

                      <p className="mt-3 text-gray-500">
                        Encontramos seu cadastro.
                      </p>

                      <p className="mt-1 text-sm text-gray-400">{telefone}</p>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        if (!clienteId) {
                          return;
                        }

                        void concluirLoginCliente(
                          clienteId,
                          nomeCliente,
                          telefone,
                          "checkout",
                        );
                      }}
                      className="mt-8 w-full cursor-pointer rounded-xl bg-red-600 py-4 font-semibold text-white hover:bg-red-700"
                    >
                      Continuar como {nomeCliente}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setClienteEncontrado(false);
                        setClienteId(null);
                        setNomeCliente("");
                        setTelefone("");
                        setEnderecos([]);
                        setEnderecoSelecionado(null);
                      }}
                      className="mt-4 w-full cursor-pointer text-sm font-medium text-gray-500 hover:text-gray-800"
                    >
                      Não sou eu
                    </button>
                  </div>
                ) : !clienteNaoEncontrado ? (
                  <div className="px-8 pb-8">
                    <div className="text-center">
                      <h2 className="text-2xl font-bold text-gray-900">
                        Identifique-se
                      </h2>

                      <p className="mx-auto mt-3 max-w-sm text-gray-500">
                        Informe seu número de telefone para identificarmos seu
                        cadastro e continuarmos o pedido.
                      </p>
                    </div>

                    <label className="mt-8 block text-sm font-medium text-gray-700">
                      Telefone
                    </label>

                    <input
                      type="tel"
                      value={telefone}
                      onChange={(evento) => setTelefone(evento.target.value)}
                      placeholder="(54) 99999-9999"
                      autoFocus={typeof window !== "undefined" && !window.matchMedia("(max-width: 767px)").matches}
                      className="mt-2 w-full rounded-xl border border-gray-300 px-4 py-4 text-lg text-gray-900 outline-none focus:border-red-500"
                    />

                    <button
                      type="button"
                      onClick={buscarCliente}
                      disabled={!telefone.trim()}
                      className="mt-6 w-full cursor-pointer rounded-xl bg-red-600 py-4 font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Continuar
                    </button>
                  </div>
                ) : (
                  <div className="px-8 pb-8">
                    <button
                      type="button"
                      onClick={() => {
                        setClienteNaoEncontrado(false);
                        setNomeCliente("");
                      }}
                      className="mb-5 cursor-pointer text-sm font-medium text-gray-500 hover:text-gray-800"
                    >
                      ← Voltar
                    </button>

                    <div className="text-center">
                      <h2 className="text-2xl font-bold text-gray-900">
                        Como gostaria de ser chamado?
                      </h2>

                      <p className="mt-3 text-gray-500">
                        Vamos criar um cadastro rápido para você.
                      </p>
                    </div>

                    <div className="mt-8">
                      <label className="block text-sm font-medium text-gray-700">
                        Telefone
                      </label>

                      <input
                        type="tel"
                        value={telefone}
                        disabled
                        className="mt-2 w-full rounded-xl border border-gray-200 bg-gray-100 px-4 py-4 text-gray-500"
                      />
                    </div>

                    <div className="mt-5">
                      <label className="block text-sm font-medium text-gray-700">
                        Como gostaria de ser chamado?
                      </label>

                      <input
                        type="text"
                        value={nomeCliente}
                        onChange={(evento) =>
                          setNomeCliente(evento.target.value)
                        }
                        placeholder="Seu nome"
                        autoFocus={typeof window !== "undefined" && !window.matchMedia("(max-width: 767px)").matches}
                        className="mt-2 w-full rounded-xl border border-gray-300 px-4 py-4 text-lg text-gray-900 outline-none focus:border-red-500"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={cadastrarCliente}
                      disabled={!nomeCliente.trim()}
                      className="mt-6 w-full cursor-pointer rounded-xl bg-red-600 py-4 font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Continuar
                    </button>
                  </div>
                )}
              </>
            )}

            {etapaCheckout === "entrega" && (
              <div className="p-6 sm:p-8">
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setEtapaCheckout("identificacao")}
                    className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-2xl text-gray-500 hover:bg-gray-100 hover:text-gray-900"
                  >
                    ←
                  </button>

                  <h2 className="text-xl font-semibold text-gray-900">
                    Checkout
                  </h2>

                  <button
                    type="button"
                    onClick={fecharCheckout}
                    className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-2xl text-gray-500 hover:bg-gray-100 hover:text-gray-900"
                  >
                    ×
                  </button>
                </div>

                <div className="mt-7">
                  <div className="flex items-center">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-red-600 text-sm font-semibold text-white">
                      1
                    </div>

                    <div className="h-1 flex-1 bg-gray-200" />

                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gray-200 text-sm text-gray-500">
                      2
                    </div>

                    <div className="h-1 flex-1 bg-gray-200" />

                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gray-200 text-sm text-gray-500">
                      3
                    </div>
                  </div>

                  <div className="mt-2 grid grid-cols-3 text-center text-xs">
                    <span className="font-medium text-red-600">Entrega</span>

                    <span className="text-gray-400">Pagamento</span>

                    <span className="text-gray-400">Confirmação</span>
                  </div>
                </div>

                <div className="mt-8">
                  <h3 className="text-lg font-bold text-gray-900">
                    Como você deseja receber seu pedido?
                  </h3>

                  <div className="mt-4 space-y-3">
                    <button
                      type="button"
                      onClick={() => setTipoEntrega("Entrega")}
                      className={`w-full cursor-pointer rounded-xl border p-5 text-left transition ${
                        tipoEntrega === "Entrega"
                          ? "border-red-500 bg-red-50"
                          : "border-gray-200 bg-white hover:border-gray-300"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-4">
                        <div>
                          <p className="font-semibold text-gray-900">
                            Receber no meu endereço
                          </p>

                          <p className="mt-1 text-sm text-gray-500">
                            O pedido será entregue no endereço selecionado.
                          </p>
                        </div>

                        <div
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${
                            tipoEntrega === "Entrega"
                              ? "border-red-600"
                              : "border-gray-300"
                          }`}
                        >
                          {tipoEntrega === "Entrega" && (
                            <div className="h-3 w-3 rounded-full bg-red-600" />
                          )}
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setTipoEntrega("Retirada")}
                      className={`w-full cursor-pointer rounded-xl border p-5 text-left transition ${
                        tipoEntrega === "Retirada"
                          ? "border-red-500 bg-red-50"
                          : "border-gray-200 bg-white hover:border-gray-300"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-4">
                        <div>
                          <p className="font-semibold text-gray-900">
                            Retirar no estabelecimento
                          </p>

                          <p className="mt-1 text-sm text-gray-500">
                            Você busca o pedido diretamente no estabelecimento.
                          </p>
                        </div>

                        <div
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${
                            tipoEntrega === "Retirada"
                              ? "border-red-600"
                              : "border-gray-300"
                          }`}
                        >
                          {tipoEntrega === "Retirada" && (
                            <div className="h-3 w-3 rounded-full bg-red-600" />
                          )}
                        </div>
                      </div>
                    </button>
                  </div>
                </div>

                {tipoEntrega === "Entrega" && (
                  <div className="mt-8 border-t border-gray-200 pt-6">
                    <div className="flex items-center justify-between gap-4">
                      <h3 className="font-bold text-gray-900">
                        Endereço de entrega
                      </h3>

                      {enderecos.length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            setMostrarNovoEndereco((mostrar) => !mostrar)
                          }
                          className="cursor-pointer text-sm font-semibold text-red-600 hover:text-red-700"
                        >
                          {mostrarNovoEndereco ? "Cancelar" : "+ Novo endereço"}
                        </button>
                      )}
                    </div>

                    {enderecos.length > 0 && (
                      <div className="mt-4 space-y-3">
                        {enderecos.map((endereco) => (
                          <label
                            key={endereco.id}
                            className={`flex cursor-pointer items-start gap-4 rounded-xl border p-4 transition ${
                              enderecoSelecionado === endereco.id
                                ? "border-red-500 bg-red-50"
                                : "border-gray-200 hover:border-gray-300"
                            }`}
                          >
                            <input
                              type="radio"
                              name="endereco-checkout"
                              checked={enderecoSelecionado === endereco.id}
                              onChange={() =>
                                setEnderecoSelecionado(endereco.id)
                              }
                              className="mt-1"
                            />

                            <div className="min-w-0 flex-1">
                              <p className="font-semibold text-gray-900">
                                {endereco.logradouro}, {endereco.numero}
                              </p>

                              <p className="mt-1 text-sm text-gray-500">
                                {endereco.bairro} - {endereco.cidade}
                              </p>

                              {endereco.complemento && (
                                <p className="mt-1 text-sm text-gray-500">
                                  {endereco.complemento}
                                </p>
                              )}

                              {endereco.referencia && (
                                <p className="mt-1 text-sm text-gray-500">
                                  Referência: {endereco.referencia}
                                </p>
                              )}
                            </div>
                          </label>
                        ))}
                      </div>
                    )}

                    {(enderecos.length === 0 || mostrarNovoEndereco) && (
                      <div className="mt-5 rounded-xl border border-gray-200 bg-gray-50 p-5">
                        <h4 className="font-semibold text-gray-900">
                          {enderecos.length === 0
                            ? "Cadastre seu endereço"
                            : "Novo endereço"}
                        </h4>

                        <div className="mt-4 space-y-3">
                          <input
                            value={logradouro}
                            onChange={(evento) =>
                              setLogradouro(evento.target.value)
                            }
                            placeholder="Rua"
                            className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-gray-900"
                          />

                          <div className="grid gap-3 sm:grid-cols-2">
                            <input
                              value={numero}
                              onChange={(evento) =>
                                setNumero(evento.target.value)
                              }
                              placeholder="Número"
                              className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-gray-900"
                            />

                            <input
                              value={complemento}
                              onChange={(evento) =>
                                setComplemento(evento.target.value)
                              }
                              placeholder="Complemento"
                              className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-gray-900"
                            />
                          </div>

                          <div className="grid gap-3 sm:grid-cols-2">
                            <input
                              value={bairro}
                              onChange={(evento) =>
                                setBairro(evento.target.value)
                              }
                              placeholder="Bairro"
                              className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-gray-900"
                            />

                            <input
                              value={cidade}
                              onChange={(evento) =>
                                setCidade(evento.target.value)
                              }
                              placeholder="Cidade"
                              className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-gray-900"
                            />
                          </div>

                          <input
                            value={referencia}
                            onChange={(evento) =>
                              setReferencia(evento.target.value)
                            }
                            placeholder="Referência"
                            className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-gray-900"
                          />

                          <button
                            type="button"
                            onClick={cadastrarEndereco}
                            disabled={
                              !logradouro || !numero || !bairro || !cidade
                            }
                            className="w-full cursor-pointer rounded-lg bg-gray-900 py-3 font-semibold text-white hover:bg-black disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            Salvar endereço
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {tipoEntrega === "Retirada" && (
                  <div className="mt-8 border-t border-gray-200 pt-6">
                    <h3 className="font-bold text-gray-900">
                      Retirada no estabelecimento
                    </h3>

                    <div className="mt-4 rounded-xl border border-gray-200 bg-gray-50 p-5">
                      <p className="font-semibold text-gray-900">
                        Local de retirada
                      </p>

                      <p className="mt-2 text-sm leading-6 text-gray-500">
                        Os dados do estabelecimento serão exibidos aqui assim
                        que configurarmos o cadastro do estabelecimento no
                        iziDelivery.
                      </p>
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setEtapaCheckout("pagamento")}
                  disabled={
                    !tipoEntrega ||
                    (tipoEntrega === "Entrega" && !enderecoSelecionado)
                  }
                  className="mt-8 w-full cursor-pointer rounded-xl bg-red-600 py-4 font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Continuar
                </button>
              </div>
            )}

            {etapaCheckout === "pagamento" && (
              <div className="p-6 sm:p-8">
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setEtapaCheckout("entrega")}
                    className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-2xl text-gray-500 hover:bg-gray-100 hover:text-gray-900"
                  >
                    ←
                  </button>

                  <h2 className="text-xl font-semibold text-gray-900">
                    Checkout
                  </h2>

                  <button
                    type="button"
                    onClick={fecharCheckout}
                    className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-2xl text-gray-500 hover:bg-gray-100 hover:text-gray-900"
                  >
                    ×
                  </button>
                </div>

                <div className="mt-7">
                  <div className="flex items-center">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-green-600 text-sm font-semibold text-white">
                      ✓
                    </div>

                    <div className="h-1 flex-1 bg-red-600" />

                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-red-600 text-sm font-semibold text-white">
                      2
                    </div>

                    <div className="h-1 flex-1 bg-gray-200" />

                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gray-200 text-sm text-gray-500">
                      3
                    </div>
                  </div>

                  <div className="mt-2 grid grid-cols-3 text-center text-xs">
                    <span className="font-medium text-green-600">Entrega</span>

                    <span className="font-medium text-red-600">Pagamento</span>

                    <span className="text-gray-400">Confirmação</span>
                  </div>
                </div>

                <div className="mt-8">
                  <h3 className="text-lg font-bold text-gray-900">
                    Como você deseja pagar?
                  </h3>

                  <p className="mt-2 text-sm text-gray-500">
                    Escolha a forma de pagamento do pedido.
                  </p>

                  <div className="mt-5 space-y-3">
                    <button
                      type="button"
                      onClick={() => setFormaPagamento("Pix")}
                      className={`w-full cursor-pointer rounded-xl border p-5 text-left transition ${
                        formaPagamento === "Pix"
                          ? "border-red-500 bg-red-50"
                          : "border-gray-200 bg-white hover:border-gray-300"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-4">
                        <div>
                          <p className="flex items-center gap-2 font-semibold text-gray-900">
                            <svg
                              aria-hidden="true"
                              viewBox="0 0 24 24"
                              className="h-7 w-7 text-teal-600"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <path d="m3 10 6-6a4 4 0 0 1 6 0l6 6M3 14l6 6a4 4 0 0 0 6 0l6-6M2 12h3l5 5a3 3 0 0 0 4 0l5-5h3M2 12h3l5-5a3 3 0 0 1 4 0l5 5h3" />
                            </svg>{" "}
                            PIX
                          </p>

                          <p className="mt-1 text-sm text-gray-500">
                            Pagamento via PIX diretamente com o estabelecimento.
                          </p>
                        </div>

                        <div
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${
                            formaPagamento === "Pix"
                              ? "border-red-600"
                              : "border-gray-300"
                          }`}
                        >
                          {formaPagamento === "Pix" && (
                            <div className="h-3 w-3 rounded-full bg-red-600" />
                          )}
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setFormaPagamento("Dinheiro")}
                      className={`w-full cursor-pointer rounded-xl border p-5 text-left transition ${
                        formaPagamento === "Dinheiro"
                          ? "border-red-500 bg-red-50"
                          : "border-gray-200 bg-white hover:border-gray-300"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-4">
                        <div>
                          <p className="flex items-center gap-2 font-semibold text-gray-900">
                            <svg
                              aria-hidden="true"
                              viewBox="0 0 24 24"
                              className="h-7 w-7 text-green-600"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="1.7"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <rect x="2" y="4" width="20" height="11" rx="2" />
                              <path d="M2 18h20M4 21h16M5 8h1m12 3h1" />
                              <circle cx="12" cy="9.5" r="2.5" />
                            </svg>{" "}
                            Dinheiro
                          </p>

                          <p className="mt-1 text-sm text-gray-500">
                            Pagamento realizado no recebimento ou retirada.
                          </p>
                        </div>

                        <div
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${
                            formaPagamento === "Dinheiro"
                              ? "border-red-600"
                              : "border-gray-300"
                          }`}
                        >
                          {formaPagamento === "Dinheiro" && (
                            <div className="h-3 w-3 rounded-full bg-red-600" />
                          )}
                        </div>
                      </div>
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setEtapaCheckout("confirmacao")}
                  disabled={!formaPagamento}
                  className="mt-8 w-full cursor-pointer rounded-xl bg-red-600 py-4 font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Continuar
                </button>
              </div>
            )}

            {etapaCheckout === "confirmacao" && (
              <div className="p-6 sm:p-8">
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setEtapaCheckout("pagamento")}
                    className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-2xl text-gray-500 hover:bg-gray-100 hover:text-gray-900"
                  >
                    ←
                  </button>

                  <h2 className="text-xl font-semibold text-gray-900">
                    Confirmação
                  </h2>

                  <button
                    type="button"
                    onClick={fecharCheckout}
                    className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-2xl text-gray-500 hover:bg-gray-100 hover:text-gray-900"
                  >
                    ×
                  </button>
                </div>

                <div className="mt-7">
                  <div className="flex items-center">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-green-600 text-sm font-semibold text-white">
                      ✓
                    </div>

                    <div className="h-1 flex-1 bg-green-600" />

                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-green-600 text-sm font-semibold text-white">
                      ✓
                    </div>

                    <div className="h-1 flex-1 bg-red-600" />

                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-red-600 text-sm font-semibold text-white">
                      3
                    </div>
                  </div>

                  <div className="mt-2 grid grid-cols-3 text-center text-xs">
                    <span className="font-medium text-green-600">Entrega</span>

                    <span className="font-medium text-green-600">
                      Pagamento
                    </span>

                    <span className="font-medium text-red-600">
                      Confirmação
                    </span>
                  </div>
                </div>

                <div className="mt-8">
                  <h3 className="text-xl font-bold text-gray-900">
                    Revise seu pedido
                  </h3>

                  <p className="mt-2 text-sm text-gray-500">
                    Confira as informações antes de enviar para o
                    estabelecimento.
                  </p>
                </div>

                <div className="mt-6 rounded-xl border border-gray-200 p-5">
                  <p className="text-sm font-medium text-gray-500">Cliente</p>

                  <p className="mt-2 font-semibold text-gray-900">
                    {nomeCliente}
                  </p>

                  <p className="mt-1 text-sm text-gray-500">
                    {formatarTelefone(telefone)}
                  </p>
                </div>

                <div className="mt-4 rounded-xl border border-gray-200 p-5">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-gray-500">
                        {tipoEntrega === "Entrega" ? "Entrega" : "Retirada"}
                      </p>

                      {tipoEntrega === "Entrega" && enderecoConfirmacao && (
                        <div className="mt-2">
                          <p className="font-semibold text-gray-900">
                            {enderecoConfirmacao.logradouro},{" "}
                            {enderecoConfirmacao.numero}
                          </p>

                          <p className="mt-1 text-sm text-gray-500">
                            {enderecoConfirmacao.bairro} -{" "}
                            {enderecoConfirmacao.cidade}
                          </p>

                          {enderecoConfirmacao.complemento && (
                            <p className="mt-1 text-sm text-gray-500">
                              {enderecoConfirmacao.complemento}
                            </p>
                          )}

                          {enderecoConfirmacao.referencia && (
                            <p className="mt-1 text-sm text-gray-500">
                              Referência: {enderecoConfirmacao.referencia}
                            </p>
                          )}
                        </div>
                      )}

                      {tipoEntrega === "Retirada" && (
                        <div className="mt-2">
                          <p className="font-semibold text-gray-900">
                            Retirar no estabelecimento
                          </p>

                          <p className="mt-1 text-sm text-gray-500">
                            Os dados do local de retirada serão configurados
                            posteriormente.
                          </p>
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => setEtapaCheckout("entrega")}
                      className="shrink-0 cursor-pointer text-sm font-semibold text-red-600 hover:text-red-700"
                    >
                      Alterar
                    </button>
                  </div>
                </div>

                <div className="mt-4 rounded-xl border border-gray-200 p-5">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-sm font-medium text-gray-500">
                        Pagamento
                      </p>

                      <p className="mt-2 font-semibold text-gray-900">
                        {formaPagamento === "Pix" ? "PIX" : "Dinheiro"}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => setEtapaCheckout("pagamento")}
                      className="cursor-pointer text-sm font-semibold text-red-600 hover:text-red-700"
                    >
                      Alterar
                    </button>
                  </div>
                </div>

                <div className="mt-4 rounded-xl border border-gray-200 p-5">
                  <div className="flex items-center justify-between gap-4">
                    <h4 className="font-bold text-gray-900">Itens do pedido</h4>

                    {carrinhoColaborativo && (
                      <span className="rounded-full bg-red-50 px-3 py-1 text-xs font-semibold text-red-600">
                        Colaborativo
                      </span>
                    )}
                  </div>

                  {carrinhoColaborativo ? (
                    <div className="mt-4 space-y-5">
                      {carrinhoColaborativo.participantes.map(
                        (participante) => {
                          const itensParticipante =
                            carrinhoColaborativo.itens.filter(
                              (item) =>
                                item.participante_id === participante.id,
                            );

                          if (itensParticipante.length === 0) {
                            return null;
                          }

                          return (
                            <div key={participante.id}>
                              <p className="mb-2 text-sm font-bold text-red-600">
                                {participante.apelido}
                              </p>
                              <div className="space-y-3">
                                {itensParticipante.map((item) => (
                                  <div
                                    key={item.id}
                                    className="flex items-start justify-between gap-5 border-b border-gray-100 pb-3 last:border-0 last:pb-0"
                                  >
                                    <div className="min-w-0 flex-1">
                                      <p className="font-medium text-gray-900">
                                        {item.quantidade}x {item.produto_nome}
                                      </p>
                                      <DetalhesItem
                                        observacao={item.observacao}
                                      />
                                    </div>
                                    <p className="shrink-0 font-semibold text-gray-900">
                                      R${" "}
                                      {item.subtotal
                                        .toFixed(2)
                                        .replace(".", ",")}
                                    </p>
                                  </div>
                                ))}
                              </div>
                            </div>
                          );
                        },
                      )}
                    </div>
                  ) : (
                    <div className="mt-4 space-y-4">
                      {carrinho.map((item, indice) => (
                        <div
                          key={`${item.produto.id}-${indice}`}
                          className="flex items-start justify-between gap-5 border-b border-gray-100 pb-4 last:border-b-0 last:pb-0"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="font-medium text-gray-900">
                              {item.quantidade}x {item.produto.nome}
                            </p>
                            <p className="mt-1 text-sm text-gray-500">
                              R${" "}
                              {item.produto.preco.toFixed(2).replace(".", ",")}{" "}
                              cada
                            </p>
                            <DetalhesItem observacao={item.observacao} />
                          </div>
                          <p className="shrink-0 whitespace-nowrap font-semibold text-gray-900">
                            R${" "}
                            {(item.produto.preco * item.quantidade)
                              .toFixed(2)
                              .replace(".", ",")}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-5 rounded-xl bg-gray-50 p-5">
                  <div className="flex items-center justify-between">
                    <span className="text-gray-600">Subtotal</span>

                    <span className="font-medium text-gray-900">
                      R$ {totalCarrinho.toFixed(2).replace(".", ",")}
                    </span>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-gray-200 pt-4">
                    <span className="text-lg font-bold text-gray-900">
                      Total
                    </span>

                    <span className="text-2xl font-bold text-red-600">
                      R$ {totalCarrinho.toFixed(2).replace(".", ",")}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={finalizarPedido}
                  disabled={enviandoPedido}
                  className="mt-6 w-full cursor-pointer rounded-xl bg-red-600 py-4 text-lg font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {enviandoPedido ? "Enviando pedido..." : "Enviar pedido"}
                </button>

                <p className="mt-3 text-center text-xs text-gray-400">
                  Ao enviar, o pedido será encaminhado ao estabelecimento para
                  confirmação.
                </p>
              </div>
            )}

            {etapaCheckout === "pedido_enviado" &&
              clienteLogado &&
              pedidoCriado && (
                <div className="p-6 sm:p-8">
                  {(() => {
                    const detalhes = detalhesStatusPedido(
                      pedidoCriado.status,
                      pedidoCriado.tipo_entrega,
                      pedidoCriado.motivo_status,
                    );

                    const finalizado = pedidoFinalizado(pedidoCriado.status);

                    return (
                      <>
                        <div className="flex justify-end">
                          <button
                            type="button"
                            onClick={fecharPedidoEnviado}
                            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-gray-100 text-2xl text-gray-500 hover:bg-gray-200"
                          >
                            ×
                          </button>
                        </div>

                        <div className="mx-auto max-w-lg text-center">
                          <div
                            className={`mx-auto flex h-20 w-20 items-center justify-center rounded-full text-4xl font-bold transition-all duration-500 ${detalhes.corIcone}`}
                          >
                            {detalhes.icone}
                          </div>

                          <h2 className="mt-6 text-3xl font-bold text-gray-900">
                            {detalhes.titulo}
                          </h2>

                          <p className="mt-3 text-gray-500">
                            {detalhes.descricao}
                          </p>

                          <div
                            className={`mt-6 inline-flex rounded-full px-4 py-2 text-sm font-semibold ${detalhes.corStatus}`}
                          >
                            {pedidoCriado.status}
                          </div>
                        </div>

                        {!["Recusado", "Cancelado"].includes(
                          pedidoCriado.status,
                        ) && (
                          <div className="mx-auto mt-8 max-w-lg">
                            <div className="h-2 overflow-hidden rounded-full bg-gray-200">
                              <div
                                className={`h-full rounded-full transition-all duration-700 ${detalhes.corBarra}`}
                                style={{
                                  width: `${progressoPedido(pedidoCriado)}%`,
                                }}
                              />
                            </div>

                            <div className="mt-2 flex justify-between text-xs text-gray-400">
                              <span>Recebido</span>

                              <span>
                                {pedidoCriado.tipo_entrega === "Entrega"
                                  ? "Entrega"
                                  : "Retirada"}
                              </span>
                            </div>
                          </div>
                        )}

                        {!finalizado && (
                          <div className="mx-auto mt-6 max-w-lg rounded-xl border border-gray-200 bg-white p-5 text-left shadow-sm">
                            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                              <div>
                                <p className="font-semibold text-gray-900">
                                  Notificações do pedido
                                </p>

                                <p className="mt-1 text-sm leading-6 text-gray-500">
                                  Receba atualizações mesmo com o iziDelivery em
                                  segundo plano.
                                </p>
                              </div>

                              {notificacoesAtivas ? (
                                <span className="inline-flex shrink-0 items-center rounded-full bg-green-100 px-3 py-2 text-sm font-semibold text-green-700">
                                  ✓ Ativadas
                                </span>
                              ) : permissaoNotificacoes === "denied" ? (
                                <span className="inline-flex shrink-0 items-center rounded-full bg-amber-100 px-3 py-2 text-sm font-semibold text-amber-800">
                                  ! Bloqueadas
                                </span>
                              ) : notificacoesSuportadas ? (
                                <button
                                  type="button"
                                  onClick={ativarNotificacoes}
                                  disabled={ativandoNotificacoes}
                                  className="shrink-0 cursor-pointer rounded-lg bg-gray-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-black disabled:cursor-not-allowed disabled:opacity-60"
                                >
                                  {ativandoNotificacoes
                                    ? "Ativando..."
                                    : "Ativar notificações"}
                                </button>
                              ) : (
                                <span className="inline-flex shrink-0 items-center rounded-full bg-gray-100 px-3 py-2 text-sm font-semibold text-gray-600">
                                  Indisponíveis
                                </span>
                              )}
                            </div>

                            {erroNotificacoes && (
                              <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm leading-5 text-amber-800">
                                {erroNotificacoes}
                              </div>
                            )}

                            {!notificacoesSuportadas && (
                              <p className="mt-3 text-xs leading-5 text-gray-400">
                                No celular, as notificações exigem que o site
                                seja aberto por HTTPS.
                              </p>
                            )}
                          </div>
                        )}

                        {(pedidoCriado.status === "Recusado" ||
                          pedidoCriado.status === "Cancelado") &&
                          pedidoCriado.motivo_status && (
                            <div className="mx-auto mt-7 max-w-lg rounded-xl border border-red-200 bg-red-50 p-5 text-left">
                              <p className="font-semibold text-red-800">
                                {pedidoCriado.status === "Recusado"
                                  ? "Motivo da recusa"
                                  : "Motivo do cancelamento"}
                              </p>

                              <p className="mt-2 text-sm leading-6 text-red-700">
                                {pedidoCriado.motivo_status}
                              </p>
                            </div>
                          )}

                        <div className="mt-8 rounded-2xl border border-gray-200 bg-gray-50 p-6">
                          <div className="flex items-center justify-between border-b border-gray-200 pb-5">
                            <div>
                              <p className="text-sm text-gray-500">
                                Número do pedido
                              </p>

                              <p className="mt-1 text-2xl font-bold text-gray-900">
                                #{pedidoCriado.id}
                              </p>
                            </div>

                            <div className="text-right">
                              <p className="text-sm text-gray-500">Total</p>

                              <p className="mt-1 text-2xl font-bold text-red-600">
                                R${" "}
                                {pedidoCriado.total
                                  .toFixed(2)
                                  .replace(".", ",")}
                              </p>
                            </div>
                          </div>

                          <div className="mt-5 grid gap-5 sm:grid-cols-2">
                            <div>
                              <p className="text-sm font-medium text-gray-500">
                                Recebimento
                              </p>

                              <p className="mt-1 font-semibold text-gray-900">
                                {pedidoCriado.tipo_entrega === "Entrega"
                                  ? "Tele-entrega"
                                  : "Retirada no estabelecimento"}
                              </p>
                            </div>

                            <div>
                              <p className="text-sm font-medium text-gray-500">
                                Pagamento
                              </p>

                              <p className="mt-1 font-semibold text-gray-900">
                                {pedidoCriado.forma_pagamento === "Pix"
                                  ? "PIX"
                                  : pedidoCriado.forma_pagamento === "Dinheiro" ? "Dinheiro" : "Não informado"}
                              </p>
                            </div>
                          </div>

                          {pedidoCriado.tipo_entrega === "Entrega" &&
                            enderecoPedidoRef.current?.id === pedidoCriado.id && (
                              <div className="mt-5 border-t border-gray-200 pt-5">
                                <p className="text-sm font-medium text-gray-500">
                                  Entregar em
                                </p>

                                <p className="mt-2 font-semibold text-gray-900">
                                  {enderecoPedidoRef.current.endereco.logradouro},{" "}
                                  {enderecoPedidoRef.current.endereco.numero}
                                </p>

                                <p className="mt-1 text-sm text-gray-500">
                                  {enderecoPedidoRef.current.endereco.bairro} -{" "}
                                  {enderecoPedidoRef.current.endereco.cidade}
                                </p>
                              </div>
                            )}

                          {pedidoCriado.tipo_entrega === "Retirada" && (
                            <div className="mt-5 border-t border-gray-200 pt-5">
                              <p className="text-sm font-medium text-gray-500">
                                Retirada
                              </p>

                              <p className="mt-2 font-semibold text-gray-900">
                                Cliente retira no estabelecimento
                              </p>
                            </div>
                          )}
                        </div>

                        {clientePodeCancelarPedido(pedidoCriado.status) && (
                          <button
                            type="button"
                            onClick={abrirCancelamentoCliente}
                            className="mt-6 w-full cursor-pointer rounded-xl border-2 border-red-200 bg-red-50 py-3.5 font-semibold text-red-600 transition hover:border-red-300 hover:bg-red-100"
                          >
                            Cancelar pedido
                          </button>
                        )}

                        {pedidosAtivos.length > 1 && (
                          <button type="button" onClick={() => { setCheckoutAberto(false); abrirMeusPedidos(); }} className="mt-4 w-full rounded-xl border border-gray-200 py-3 font-semibold text-gray-700 hover:bg-gray-50">Ver outros pedidos em andamento</button>
                        )}
                        {!finalizado ? (
                          <>
                            <div className="mt-6 rounded-xl border border-blue-100 bg-blue-50 p-4 text-center">
                              <p className="text-sm text-blue-800">
                                Esta tela será atualizada automaticamente quando
                                o estabelecimento alterar o status.
                              </p>
                            </div>

                            <button
                              type="button"
                              onClick={fecharPedidoEnviado}
                              className="mt-6 w-full cursor-pointer rounded-xl bg-red-600 py-4 font-semibold text-white hover:bg-red-700"
                            >
                              Voltar ao cardápio
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={encerrarAcompanhamentoPedido}
                            className="mt-6 w-full cursor-pointer rounded-xl bg-gray-900 py-4 font-semibold text-white hover:bg-black"
                          >
                            Encerrar acompanhamento
                          </button>
                        )}
                      </>
                    );
                  })()}
                </div>
              )}
          </div>
        </div>
      )}

      {clienteLogado && pedidoCriado && !checkoutAberto && (
        <button
          type="button"
          onClick={abrirAcompanhamentoPedido}
          className="izi-track-order fixed bottom-5 right-5 z-40 flex max-w-sm cursor-pointer items-center gap-3 rounded-2xl border border-gray-200 bg-white p-4 text-left shadow-2xl transition hover:-translate-y-1"
        >
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full font-bold ${
              detalhesStatusPedido(
                pedidoCriado.status,
                pedidoCriado.tipo_entrega,
                pedidoCriado.motivo_status,
              ).corIcone
            }`}
          >
            {
              detalhesStatusPedido(
                pedidoCriado.status,
                pedidoCriado.tipo_entrega,
                pedidoCriado.motivo_status,
              ).icone
            }
          </div>

          <div className="min-w-0 flex-1">
            <p className="font-bold text-gray-900">{pedidosAtivos.length > 1 ? `${pedidosAtivos.length} pedidos em andamento` : `Pedido #${pedidosAtivos[0]?.id ?? pedidoCriado.id}`}</p>

            <p className="mt-0.5 text-sm text-gray-500">
              {pedidosAtivos.length > 1 ? "Toque para acompanhar seus pedidos" : (pedidosAtivos[0]?.status ?? pedidoCriado.status)}
            </p>
          </div>

          <span className="text-gray-400">→</span>
        </button>
      )}

      {notificacaoPedido && (
        <div
          className={`fixed right-5 top-5 z-[200] w-[calc(100%-2.5rem)] max-w-sm rounded-2xl border bg-white p-4 shadow-2xl ${
            notificacaoPedido.tipo === "sucesso"
              ? "border-green-200"
              : notificacaoPedido.tipo === "negativo"
                ? "border-red-200"
                : "border-amber-200"
          }`}
        >
          <div className="flex items-start gap-3">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xl font-bold text-white ${
                notificacaoPedido.tipo === "sucesso"
                  ? "bg-green-600"
                  : notificacaoPedido.tipo === "negativo"
                    ? "bg-red-600"
                    : "bg-amber-500"
              }`}
            >
              {notificacaoPedido.tipo === "sucesso"
                ? "✓"
                : notificacaoPedido.tipo === "negativo"
                  ? "×"
                  : "!"}
            </div>

            <div>
              <p className="font-bold text-gray-900">
                {notificacaoPedido.titulo}
              </p>

              <p className="mt-1 text-sm leading-5 text-gray-500">
                {notificacaoPedido.descricao}
              </p>
            </div>
          </div>
        </div>
      )}

      {cancelamentoClienteAberto && pedidoCriado && (
        <div
          className="fixed inset-0 z-[150] flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
          onMouseDown={(evento) => {
            if (evento.target === evento.currentTarget) {
              fecharCancelamentoCliente();
            }
          }}
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-5">
              <div>
                <h2 className="text-xl font-bold text-gray-900">
                  Cancelar pedido #{pedidoCriado.id}
                </h2>

                <p className="mt-2 text-sm leading-6 text-gray-500">
                  Informe o motivo do cancelamento.
                </p>
              </div>

              <button
                type="button"
                onClick={fecharCancelamentoCliente}
                className="cursor-pointer text-2xl leading-none text-gray-400 hover:text-gray-700"
              >
                ×
              </button>
            </div>

            <textarea
              value={motivoCancelamentoCliente}
              onChange={(evento) => {
                setMotivoCancelamentoCliente(evento.target.value);

                setErroCancelamentoCliente("");
              }}
              rows={4}
              maxLength={500}
              autoFocus
              placeholder="Ex.: Não precisarei mais do pedido..."
              className="mt-5 w-full resize-none rounded-xl border border-gray-300 px-4 py-3 text-gray-900 outline-none transition focus:border-red-500 focus:ring-2 focus:ring-red-100"
            />

            <div className="mt-2 flex justify-between text-xs text-gray-400">
              <span>Mínimo de 5 caracteres</span>

              <span>{motivoCancelamentoCliente.length}/500</span>
            </div>

            {erroCancelamentoCliente && (
              <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                {erroCancelamentoCliente}
              </div>
            )}

            <div className="mt-6 flex gap-3">
              <button
                type="button"
                onClick={fecharCancelamentoCliente}
                disabled={enviandoCancelamentoCliente}
                className="flex-1 cursor-pointer rounded-xl border border-gray-300 py-3 font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
              >
                Voltar
              </button>

              <button
                type="button"
                onClick={cancelarPedidoCliente}
                disabled={
                  enviandoCancelamentoCliente ||
                  motivoCancelamentoCliente.trim().length < 5
                }
                className="flex-1 cursor-pointer rounded-xl bg-red-600 py-3 font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {enviandoCancelamentoCliente
                  ? "Cancelando..."
                  : "Confirmar cancelamento"}
              </button>
            </div>
          </div>
        </div>
      )}

      {modalColaborativoAberto && (
        <div
          onClick={fecharModalCarrinhoColaborativo}
          className="fixed inset-0 z-[145] flex cursor-pointer items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
        >
          <div
            onClick={(evento) => evento.stopPropagation()}
            className="w-full max-w-lg cursor-default rounded-2xl bg-white p-6 shadow-2xl sm:p-7"
          >
            <div className="flex items-start justify-between gap-5">
              <div>
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-red-600">
                  <svg
                    viewBox="0 0 32 28"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    className="h-8 w-9"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M2.5 3.5h3l2.3 12.2h13.7l2.2-8.2H7.1"
                    />
                    <circle cx="10" cy="21.5" r="1.7" />
                    <circle cx="20" cy="21.5" r="1.7" />
                    <circle cx="23.8" cy="5" r="2.3" />
                    <circle cx="28.3" cy="7.2" r="1.8" />
                    <path
                      strokeLinecap="round"
                      d="M20.5 11c.8-2.1 2.1-3.1 3.8-3.1 1.8 0 3 .8 3.7 2.5"
                    />
                  </svg>
                </div>
                <h2 className="mt-4 text-2xl font-bold text-gray-900">
                  Criar pedido colaborativo
                </h2>
                <p className="mt-2 text-sm leading-6 text-gray-500">
                  Será gerado um link exclusivo. Quem receber entra apenas com
                  um apelido e escolhe os próprios produtos.
                </p>
              </div>

              <button
                type="button"
                onClick={fecharModalCarrinhoColaborativo}
                disabled={carregandoColaborativo}
                className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-gray-100 text-2xl text-gray-500 hover:bg-gray-200 disabled:opacity-50"
              >
                ×
              </button>
            </div>

            <div className="mt-6 space-y-3 rounded-xl bg-gray-50 p-4 text-sm text-gray-600">
              <p>• Cada pessoa poderá alterar somente os próprios itens.</p>
              <p>• Ao concluir, os itens daquela pessoa serão bloqueados.</p>
              <p>
                • O checkout será liberado para você quando o lobby chegar a
                todos prontos.
              </p>
              {carrinho.length > 0 && (
                <p className="font-semibold text-gray-900">
                  • Seus {carrinho.length} item(ns) atuais entrarão na sessão
                  automaticamente.
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={() => void criarCarrinhoColaborativo()}
              disabled={carregandoColaborativo}
              className="mt-6 w-full cursor-pointer rounded-xl bg-red-600 py-4 font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {carregandoColaborativo
                ? "Criando sessão..."
                : "Criar sessão e gerar link"}
            </button>

            {erroColaborativo && (
              <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                {erroColaborativo}
              </div>
            )}
          </div>
        </div>
      )}

      {(conviteColaborativo || erroConviteColaborativo) &&
        !carrinhoColaborativo &&
        sessaoTokenColaborativa && (
          <div className="fixed inset-0 z-[170] flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]">
            <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl sm:p-7">
              {conviteColaborativo ? (
                <>
                  <div className="text-center">
                    <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-red-50 text-2xl">
                      🛒
                    </div>
                    <p className="mt-4 text-sm font-semibold uppercase tracking-wide text-red-500">
                      Convite colaborativo
                    </p>
                    <h2 className="mt-1 text-2xl font-bold text-gray-900">
                      Pedido de {conviteColaborativo.criador_nome}
                    </h2>
                    <p className="mt-2 text-sm leading-6 text-gray-500">
                      Informe somente um apelido para entrar. Não é necessário
                      criar uma conta.
                    </p>
                  </div>

                  {conviteColaborativo.disponivel_para_entrada ? (
                    <>
                      <label className="mt-7 block text-sm font-semibold text-gray-700">
                        Seu apelido
                      </label>
                      <input
                        type="text"
                        value={apelidoColaborativo}
                        onChange={(evento) => {
                          setApelidoColaborativo(evento.target.value);
                          setErroConviteColaborativo("");
                        }}
                        onKeyDown={(evento) => {
                          if (
                            evento.key === "Enter" &&
                            apelidoColaborativo.trim().length >= 2
                          ) {
                            void entrarPorLinkColaborativo();
                          }
                        }}
                        maxLength={80}
                        autoFocus
                        placeholder="Ex.: Murilo, Gui, Anderson..."
                        className="mt-2 w-full rounded-xl border border-gray-300 px-4 py-4 text-lg text-gray-900 outline-none focus:border-red-500"
                      />

                      <button
                        type="button"
                        onClick={() => void entrarPorLinkColaborativo()}
                        disabled={
                          carregandoConviteColaborativo ||
                          apelidoColaborativo.trim().length < 2
                        }
                        className="mt-5 w-full cursor-pointer rounded-xl bg-red-600 py-4 font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {carregandoConviteColaborativo
                          ? "Entrando..."
                          : "Entrar no pedido"}
                      </button>
                    </>
                  ) : (
                    <div className="mt-6 rounded-xl border border-gray-200 bg-gray-50 p-4 text-center text-sm text-gray-600">
                      Esta sessão já está em finalização ou foi encerrada.
                    </div>
                  )}
                </>
              ) : (
                <div className="text-center">
                  <h2 className="text-xl font-bold text-gray-900">
                    Link indisponível
                  </h2>
                </div>
              )}

              {erroConviteColaborativo && (
                <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                  {erroConviteColaborativo}
                </div>
              )}
            </div>
          </div>
        )}

      {confirmacaoConclusaoAberta && carrinhoColaborativo && (
        <div className="fixed inset-0 z-[180] flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <h2 className="text-xl font-bold text-gray-900">
              Concluir sua participação?
            </h2>
            <p className="mt-3 text-sm leading-6 text-gray-500">
              Após a confirmação, não será mais possível adicionar, remover ou
              alterar seus itens neste pedido.
            </p>

            <div className="mt-6 flex gap-3">
              <button
                type="button"
                onClick={() => setConfirmacaoConclusaoAberta(false)}
                disabled={finalizandoParticipacao}
                className="flex-1 cursor-pointer rounded-xl border border-gray-300 py-3 font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
              >
                Voltar
              </button>
              <button
                type="button"
                onClick={() => void concluirParticipacaoColaborativa()}
                disabled={finalizandoParticipacao}
                className="flex-1 cursor-pointer rounded-xl bg-red-600 py-3 font-semibold text-white hover:bg-red-700 disabled:opacity-50"
              >
                {finalizandoParticipacao ? "Concluindo..." : "Sim, concluir"}
              </button>
            </div>
          </div>
        </div>
      )}

      {participanteParaRemover && (
        <div
          className="fixed inset-0 z-[185] flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
          onMouseDown={(evento) => {
            if (evento.target === evento.currentTarget) {
              fecharRemocaoParticipanteColaborativo();
            }
          }}
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-red-500">
                  Remover participante
                </p>
                <h2 className="mt-1 text-xl font-bold text-gray-900">
                  Remover {participanteParaRemover.apelido}?
                </h2>
              </div>

              <button
                type="button"
                onClick={fecharRemocaoParticipanteColaborativo}
                disabled={removendoParticipante}
                className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-gray-100 text-2xl text-gray-500 hover:bg-gray-200 disabled:opacity-50"
              >
                ×
              </button>
            </div>

            <div className="mt-5 rounded-xl border border-red-100 bg-red-50 p-4">
              <p className="text-sm leading-6 text-red-800">
                Os produtos adicionados por {participanteParaRemover.apelido}{" "}
                também serão removidos do pedido colaborativo.
              </p>
            </div>

            {erroRemocaoParticipante && (
              <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                {erroRemocaoParticipante}
              </div>
            )}

            <div className="mt-6 flex gap-3">
              <button
                type="button"
                onClick={fecharRemocaoParticipanteColaborativo}
                disabled={removendoParticipante}
                className="flex-1 cursor-pointer rounded-xl border border-gray-300 py-3 font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => void confirmarRemocaoParticipanteColaborativo()}
                disabled={removendoParticipante}
                className="flex-1 cursor-pointer rounded-xl bg-red-600 py-3 font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {removendoParticipante ? "Removendo..." : "Sim, remover"}
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmacaoSaidaColaborativa && carrinhoColaborativo && (
        <div
          className="fixed inset-0 z-[190] flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
          onMouseDown={(evento) => {
            if (evento.target === evento.currentTarget) {
              fecharConfirmacaoSaidaCarrinhoColaborativo();
            }
          }}
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-red-500">
                  {confirmacaoSaidaColaborativa === "encerrar"
                    ? "Encerrar pedido colaborativo"
                    : "Sair do pedido colaborativo"}
                </p>
                <h2 className="mt-1 text-xl font-bold text-gray-900">
                  {confirmacaoSaidaColaborativa === "encerrar"
                    ? "Encerrar esta sessão para todos?"
                    : "Deseja sair desta sessão?"}
                </h2>
              </div>

              <button
                type="button"
                onClick={fecharConfirmacaoSaidaCarrinhoColaborativo}
                disabled={carregandoColaborativo}
                className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-gray-100 text-2xl text-gray-500 hover:bg-gray-200 disabled:opacity-50"
              >
                ×
              </button>
            </div>

            <div className="mt-5 rounded-xl border border-red-100 bg-red-50 p-4">
              <p className="text-sm leading-6 text-red-800">
                {confirmacaoSaidaColaborativa === "encerrar"
                  ? "A sessão será encerrada para todos e o link deixará de aceitar acessos. Seus próprios itens voltarão para o carrinho normal para que você possa continuar com um pedido individual."
                  : "Seus itens serão removidos deste pedido colaborativo. Os itens das outras pessoas permanecerão normalmente."}
              </p>
            </div>

            {erroSaidaColaborativa && (
              <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                {erroSaidaColaborativa}
              </div>
            )}

            <div className="mt-6 flex gap-3">
              <button
                type="button"
                onClick={fecharConfirmacaoSaidaCarrinhoColaborativo}
                disabled={carregandoColaborativo}
                className="flex-1 cursor-pointer rounded-xl border border-gray-300 py-3 font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
              >
                Voltar
              </button>
              <button
                type="button"
                onClick={() => void sairOuEncerrarCarrinhoColaborativo()}
                disabled={carregandoColaborativo}
                className="flex-1 cursor-pointer rounded-xl bg-red-600 py-3 font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {carregandoColaborativo
                  ? "Processando..."
                  : confirmacaoSaidaColaborativa === "encerrar"
                    ? "Sim, encerrar"
                    : "Sim, sair"}
              </button>
            </div>
          </div>
        </div>
      )}

      {avisoColaborativo && (
        <div className="fixed inset-0 z-[210] flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-red-100 text-2xl font-bold text-red-600">
              !
            </div>

            <h2 className="mt-5 text-xl font-bold text-gray-900">
              {avisoColaborativo.titulo}
            </h2>

            <p className="mt-3 text-sm leading-6 text-gray-600">
              {avisoColaborativo.descricao}
            </p>

            <button
              type="button"
              onClick={() => setAvisoColaborativo(null)}
              className="mt-6 w-full cursor-pointer rounded-xl bg-gray-900 py-3.5 font-semibold text-white hover:bg-black"
            >
              Entendi
            </button>
          </div>
        </div>
      )}

      {historicoAberto && clienteLogado && clienteId && (
        <div
          onClick={() => setHistoricoAberto(false)}
          className="fixed inset-0 z-[130] flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label="Meus pedidos"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-5 shadow-xl sm:p-7"
          >
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-2xl font-bold text-gray-900">Meus pedidos</h2>
              <button
                type="button"
                aria-label="Fechar"
                onClick={() => setHistoricoAberto(false)}
                className="rounded-lg px-3 py-2 text-xl text-gray-500 hover:bg-gray-100"
              >
                ×
              </button>
            </div>
            <p className="mt-2 text-sm text-gray-500">
              Acompanhe seus pedidos em andamento e anteriores.
            </p>
            <button
              type="button"
              onClick={() => setRecarregarHistorico((n) => n + 1)}
              disabled={carregandoHistorico}
              className="mt-4 rounded-lg border border-gray-200 px-3 py-2 text-sm font-semibold text-gray-700 disabled:opacity-50"
            >
              Atualizar
            </button>
            {carregandoHistorico ? (
              <p className="py-8 text-center text-gray-500">
                Carregando pedidos...
              </p>
            ) : erroHistorico ? (
              <p role="alert" className="py-5 text-red-600">
                {erroHistorico}
              </p>
            ) : historicoCliente.length === 0 ? (
              <p className="py-8 text-center text-gray-500">
                Você ainda não realizou nenhum pedido.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {[...historicoCliente].sort((a, b) => Number(pedidoFinalizado(a.status)) - Number(pedidoFinalizado(b.status))).map((p) => (
                  <article
                    key={p.id}
                    className="rounded-xl border border-gray-200 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-bold text-gray-900">Pedido #{p.id}</p>
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-semibold ${p.status === "Concluído" ? "bg-green-50 text-green-700" : ["Cancelado", "Recusado"].includes(p.status) ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-800"}`}
                      >
                        {p.status}
                      </span>
                    </div>
                    <p className="mt-2 text-sm text-gray-500">
                      {new Date(p.criado_em).toLocaleString("pt-BR")}
                    </p>
                    <div className="mt-2 flex justify-between gap-2 text-sm">
                      <span className="text-gray-600">
                        {p.tipo_entrega}
                        {p.forma_pagamento
                          ? ` · ${p.forma_pagamento === "Pix" ? "PIX" : p.forma_pagamento}`
                          : ""}
                      </span>
                      <strong className="text-gray-900">
                        {Number(p.total).toLocaleString("pt-BR", {
                          style: "currency",
                          currency: "BRL",
                        })}
                      </strong>
                    </div>
                    <button type="button" onClick={() => void abrirPedidoEspecifico(p.id)} className="mt-3 w-full rounded-lg border border-red-200 px-3 py-2 text-sm font-semibold text-red-600 hover:bg-red-50">
                      {pedidoFinalizado(p.status) ? "Ver detalhes" : "Acompanhar pedido"}
                    </button>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {loginCabecalhoAberto && (
        <div
          onClick={fecharLoginCabecalho}
          className="fixed inset-0 z-[140] flex cursor-pointer items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
        >
          <div
            onClick={(evento) => evento.stopPropagation()}
            className="w-full max-w-md cursor-default rounded-2xl bg-white p-6 shadow-2xl sm:p-7"
          >
            <div className="flex items-start justify-between gap-5">
              <div>
                <h2 className="text-2xl font-bold text-gray-900">
                  Entrar ou cadastrar
                </h2>

                <p className="mt-2 text-sm leading-6 text-gray-500">
                  Use seu telefone para acessar sua conta e acompanhar seus
                  pedidos.
                </p>
              </div>

              <button
                type="button"
                onClick={fecharLoginCabecalho}
                disabled={carregandoLogin}
                className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-gray-100 text-2xl text-gray-500 hover:bg-gray-200 disabled:opacity-50"
              >
                ×
              </button>
            </div>

            {clienteLoginEncontrado ? (
              <div className="mt-7">
                <div className="rounded-xl border border-green-200 bg-green-50 p-5">
                  <p className="text-sm font-medium text-green-700">
                    Cadastro encontrado
                  </p>

                  <p className="mt-2 text-xl font-bold text-gray-900">
                    {clienteLoginEncontrado.nome}
                  </p>

                  <p className="mt-1 text-sm text-gray-500">
                    {formatarTelefone(telefoneLogin)}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={entrarClienteCabecalho}
                  disabled={carregandoLogin}
                  className="mt-5 w-full cursor-pointer rounded-xl bg-red-600 py-4 font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {carregandoLogin
                    ? "Entrando..."
                    : `Entrar como ${clienteLoginEncontrado.nome}`}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setClienteLoginEncontrado(null);
                    setClienteLoginNaoEncontrado(false);
                    setNomeLogin("");
                    setErroLogin("");
                  }}
                  disabled={carregandoLogin}
                  className="mt-3 w-full cursor-pointer py-2 text-sm font-medium text-gray-500 hover:text-gray-800 disabled:opacity-50"
                >
                  Usar outro número
                </button>
              </div>
            ) : clienteLoginNaoEncontrado ? (
              <div className="mt-7">
                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    Telefone
                  </label>

                  <input
                    type="text"
                    value={formatarTelefone(telefoneLogin)}
                    disabled
                    className="mt-2 w-full rounded-xl border border-gray-200 bg-gray-100 px-4 py-4 text-gray-500"
                  />
                </div>

                <div className="mt-5">
                  <label className="block text-sm font-medium text-gray-700">
                    Como gostaria de ser chamado?
                  </label>

                  <input
                    type="text"
                    value={nomeLogin}
                    onChange={(evento) => {
                      setNomeLogin(evento.target.value);
                      setErroLogin("");
                    }}
                    autoFocus
                    placeholder="Seu nome"
                    className="mt-2 w-full rounded-xl border border-gray-300 px-4 py-4 text-gray-900 outline-none focus:border-red-500"
                  />
                </div>

                <button
                  type="button"
                  onClick={cadastrarClienteCabecalho}
                  disabled={carregandoLogin || nomeLogin.trim().length < 2}
                  className="mt-6 w-full cursor-pointer rounded-xl bg-red-600 py-4 font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {carregandoLogin ? "Cadastrando..." : "Cadastrar e entrar"}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setClienteLoginNaoEncontrado(false);
                    setNomeLogin("");
                    setErroLogin("");
                  }}
                  disabled={carregandoLogin}
                  className="mt-3 w-full cursor-pointer py-2 text-sm font-medium text-gray-500 hover:text-gray-800 disabled:opacity-50"
                >
                  ← Voltar
                </button>
              </div>
            ) : (
              <div className="mt-7">
                <label className="block text-sm font-medium text-gray-700">
                  Telefone
                </label>

                <input
                  type="tel"
                  value={telefoneLogin}
                  onChange={(evento) => {
                    setTelefoneLogin(evento.target.value);
                    setErroLogin("");
                  }}
                  onKeyDown={(evento) => {
                    if (evento.key === "Enter" && telefoneLogin.trim()) {
                      void buscarClienteCabecalho();
                    }
                  }}
                  autoFocus
                  placeholder="(54) 99999-9999"
                  className="mt-2 w-full rounded-xl border border-gray-300 px-4 py-4 text-lg text-gray-900 outline-none focus:border-red-500"
                />

                <button
                  type="button"
                  onClick={buscarClienteCabecalho}
                  disabled={carregandoLogin || !telefoneLogin.trim()}
                  className="mt-6 w-full cursor-pointer rounded-xl bg-red-600 py-4 font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {carregandoLogin ? "Consultando..." : "Continuar"}
                </button>
              </div>
            )}

            {erroLogin && (
              <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                {erroLogin}
              </div>
            )}
          </div>
        </div>
      )}

      {editarPerfilAberto && (
        <div
          onClick={() => setEditarPerfilAberto(false)}
          className="fixed inset-0 z-[60] flex cursor-pointer items-center justify-center bg-black/50 p-4"
        >
          <div
            onClick={(evento) => evento.stopPropagation()}
            className="w-full max-w-md cursor-default rounded-2xl bg-white p-7 shadow-xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-2xl font-bold text-gray-900">
                  Editar perfil
                </h2>

                <p className="mt-2 text-sm text-gray-500">
                  Atualize como você gostaria de ser chamado.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setEditarPerfilAberto(false)}
                className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-gray-100 text-2xl text-gray-500 hover:bg-gray-200"
              >
                ×
              </button>
            </div>

            <div className="mt-7">
              <label className="block text-sm font-medium text-gray-700">
                Telefone
              </label>

              <input
                type="text"
                value={formatarTelefone(telefone)}
                disabled
                className="mt-2 w-full rounded-xl border border-gray-200 bg-gray-100 px-4 py-4 text-gray-500"
              />

              <p className="mt-2 text-xs text-gray-400">
                O telefone identifica seu cadastro e não pode ser alterado aqui.
              </p>
            </div>

            <div className="mt-5">
              <label className="block text-sm font-medium text-gray-700">
                Como gostaria de ser chamado?
              </label>

              <input
                type="text"
                value={nomePerfil}
                onChange={(evento) => setNomePerfil(evento.target.value)}
                autoFocus
                className="mt-2 w-full rounded-xl border border-gray-300 px-4 py-4 text-gray-900 outline-none focus:border-red-500"
              />
            </div>

            <button
              type="button"
              onClick={salvarPerfil}
              disabled={nomePerfil.trim().length < 2}
              className="mt-7 w-full cursor-pointer rounded-xl bg-red-600 py-4 font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Salvar alterações
            </button>
          </div>
        </div>
      )}

      {produtoSelecionado && (
        <div
          onClick={fecharProduto}
          className="izi-mobile-product fixed inset-0 z-50 flex cursor-pointer items-center justify-center bg-black/50 p-4"
        >
          <div
            onClick={(evento) => evento.stopPropagation()}
            className="max-h-[90vh] w-full max-w-5xl cursor-default overflow-y-auto rounded-2xl bg-white shadow-xl"
          >
            <div className="grid md:grid-cols-2">
              <div className="flex min-h-[320px] items-center justify-center bg-gray-100 p-6">
                {produtoSelecionado.imagem_url ? (
                  <img
                    src={`${API_URL}${produtoSelecionado.imagem_url}`}
                    alt={produtoSelecionado.nome}
                    className="max-h-[520px] w-full rounded-xl object-cover"
                  />
                ) : (
                  <div className="text-gray-400">Produto sem imagem</div>
                )}
              </div>

              <div className="flex flex-col">
                <div className="flex items-start justify-between border-b border-gray-200 p-6">
                  <div className="pr-4">
                    <h2 className="text-2xl font-bold text-gray-900">
                      {produtoSelecionado.nome}
                    </h2>

                    {produtoSelecionado.descricao && (
                      <p className="mt-3 leading-6 text-gray-600">
                        {produtoSelecionado.descricao}
                      </p>
                    )}

                    <p className="mt-4 text-xl font-bold text-red-600">
                      R$ {produtoSelecionado.preco.toFixed(2).replace(".", ",")}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={fecharProduto}
                    className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-gray-100 text-2xl text-gray-500 hover:bg-gray-200"
                  >
                    ×
                  </button>
                </div>

                <div className="flex-1 p-6">
                  {adicionais.some(
                    (a) =>
                      a.grupo_id === null ||
                      a.grupo_id === produtoSelecionado.grupo_id,
                  ) && (
                    <fieldset className="mb-5 space-y-2">
                      <legend className="mb-2 font-semibold text-gray-900">
                        Acompanhamentos opcionais
                      </legend>
                      <p className="text-xs text-gray-500">
                        Sem custo adicional
                      </p>
                      {adicionais
                        .filter(
                          (a) =>
                            a.grupo_id === null ||
                            a.grupo_id === produtoSelecionado.grupo_id,
                        )
                        .map((a) => (
                          <label
                            key={a.id}
                            className="flex cursor-pointer items-center gap-3 rounded-lg border border-gray-200 p-3 text-sm text-gray-800"
                          >
                            <input
                              type="checkbox"
                              className="accent-red-600"
                              checked={selecionados.includes(a.id)}
                              onChange={(e) =>
                                setSelecionados((ids) =>
                                  e.target.checked
                                    ? [...ids, a.id]
                                    : ids.filter((id) => id !== a.id),
                                )
                              }
                            />
                            {a.nome}
                            <span className="ml-auto text-xs text-gray-500">
                              Grátis
                            </span>
                          </label>
                        ))}
                    </fieldset>
                  )}
                  <div>
                    <label className="mb-2 block font-semibold text-gray-900">
                      Observações
                    </label>

                    <textarea
                      value={observacaoProduto}
                      onChange={(evento) =>
                        setObservacaoProduto(evento.target.value)
                      }
                      placeholder="Ex.: sem cebola, molho separado..."
                      rows={4}
                      maxLength={500}
                      className="w-full resize-none rounded-xl border border-gray-300 p-3 text-gray-900 outline-none focus:border-red-500"
                    />
                  </div>
                </div>

                <div className="border-t border-gray-200 p-6">
                  <div className="flex flex-col gap-4 sm:flex-row">
                    <div className="flex h-12 items-center overflow-hidden rounded-xl border border-gray-300">
                      <button
                        type="button"
                        onClick={() =>
                          setQuantidadeSelecionada((quantidade) =>
                            Math.max(1, quantidade - 1),
                          )
                        }
                        disabled={quantidadeSelecionada === 1}
                        className="h-full w-12 cursor-pointer text-xl font-semibold text-gray-600 hover:bg-gray-100 disabled:cursor-not-allowed disabled:text-gray-300"
                      >
                        −
                      </button>

                      <span className="flex h-full w-12 items-center justify-center font-semibold text-gray-900">
                        {quantidadeSelecionada}
                      </span>

                      <button
                        type="button"
                        onClick={() =>
                          setQuantidadeSelecionada(
                            (quantidade) => quantidade + 1,
                          )
                        }
                        className="h-full w-12 cursor-pointer text-xl font-semibold text-gray-600 hover:bg-gray-100"
                      >
                        +
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => void adicionarProdutoSelecionado()}
                      disabled={
                        adicionandoProdutoColaborativo ||
                        Boolean(
                          carrinhoColaborativo &&
                          (carrinhoColaborativo.status !== "Aberto" ||
                            carrinhoColaborativo.participante_atual.status !==
                              "Escolhendo"),
                        )
                      }
                      className="flex flex-1 cursor-pointer items-center justify-between rounded-xl bg-red-600 px-5 py-3 font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <span>
                        {adicionandoProdutoColaborativo
                          ? "Adicionando..."
                          : carrinhoColaborativo?.participante_atual.status ===
                              "Concluido"
                            ? "Participação concluída"
                            : carrinhoColaborativo
                              ? "Adicionar aos meus itens"
                              : "Adicionar ao pedido"}
                      </span>

                      <span>
                        R${" "}
                        {(produtoSelecionado.preco * quantidadeSelecionada)
                          .toFixed(2)
                          .replace(".", ",")}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
