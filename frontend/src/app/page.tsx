"use client";

import { useEffect, useRef, useState } from "react";

type Produto = {
  id: number;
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
  forma_pagamento: FormaPagamento;
  total: number;
  motivo_status: string | null;
};

type NotificacaoPedido = {
  titulo: string;
  descricao: string;
  status: string;
  tipo: "sucesso" | "negativo" | "erro";
} | null;

export default function Home() {
  const [produtos, setProdutos] = useState<Produto[]>([]);
  const [carrinho, setCarrinho] = useState<ItemCarrinho[]>([]);
  const [carrinhoCarregado, setCarrinhoCarregado] = useState(false);
  const [telefone, setTelefone] = useState("");
  const [clienteId, setClienteId] = useState<number | null>(null);
  const [nomeCliente, setNomeCliente] = useState("");
  const [clienteEncontrado, setClienteEncontrado] = useState(false);
  const [clienteLogado, setClienteLogado] = useState(false);
  const [menuContaAberto, setMenuContaAberto] = useState(false);
  const [editarPerfilAberto, setEditarPerfilAberto] = useState(false);
  const [nomePerfil, setNomePerfil] = useState("");
  const [checkoutAberto, setCheckoutAberto] = useState(false);
  const [etapaCheckout, setEtapaCheckout] =
    useState<EtapaCheckout>("identificacao");
  const [pedidoCriado, setPedidoCriado] = useState<PedidoCriado | null>(null);
  const [notificacaoPedido, setNotificacaoPedido] =
    useState<NotificacaoPedido>(null);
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
    fetch("http://127.0.0.1:8000/api/produtos")
      .then((resposta) => resposta.json())
      .then((dados) => setProdutos(dados));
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
    } catch {
      localStorage.removeItem("izidelivery_cliente");
    }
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
    if (!pedidoCriado) {
      return;
    }

    const pedidoAtual = pedidoCriado;

    let websocket: WebSocket | null = null;
    let tentativaReconexao: ReturnType<typeof setTimeout> | undefined;

    let ativo = true;

    function conectar() {
      websocket = new WebSocket("ws://127.0.0.1:8000/ws/pedidos");

      websocket.onmessage = (evento) => {
        const mensagem = JSON.parse(evento.data);

        if (
          mensagem.tipo !== "status_pedido_atualizado" ||
          mensagem.pedido_id !== pedidoAtual.id
        ) {
          return;
        }

        const novoStatus = mensagem.status;
        const motivo = mensagem.motivo ?? null;

        setPedidoCriado((pedidoEstadoAtual) => {
          if (
            !pedidoEstadoAtual ||
            pedidoEstadoAtual.id !== mensagem.pedido_id
          ) {
            return pedidoEstadoAtual;
          }

          return {
            ...pedidoEstadoAtual,
            status: novoStatus,
            motivo_status: motivo,
          };
        });

        const detalhes = detalhesStatusPedido(
          novoStatus,
          pedidoAtual.tipo_entrega,
          motivo,
        );

        setNotificacaoPedido({
          titulo: detalhes.titulo,
          descricao: detalhes.descricao,
          status: novoStatus,
          tipo: ["Recusado", "Cancelado"].includes(novoStatus)
            ? "negativo"
            : "sucesso",
        });

        if (timerNotificacaoPedido.current) {
          clearTimeout(timerNotificacaoPedido.current);
        }

        timerNotificacaoPedido.current = setTimeout(() => {
          setNotificacaoPedido(null);
        }, 3500);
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

      if (timerNotificacaoPedido.current) {
        clearTimeout(timerNotificacaoPedido.current);
      }
    };
  }, [pedidoCriado?.id, pedidoCriado?.tipo_entrega]);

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
    setQuantidadeSelecionada(1);
    setObservacaoProduto("");
  }

  function fecharProduto() {
    setProdutoSelecionado(null);
    setQuantidadeSelecionada(1);
    setObservacaoProduto("");
  }

  function adicionarProdutoSelecionado() {
    if (!produtoSelecionado) {
      return;
    }

    const observacao = observacaoProduto.trim();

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

  function sairCliente() {
    localStorage.removeItem("izidelivery_cliente");

    setMenuContaAberto(false);
    setEditarPerfilAberto(false);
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

    const resposta = await fetch(
      `http://127.0.0.1:8000/api/clientes/${clienteId}`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          nome: nomePerfil.trim(),
        }),
      },
    );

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
      `http://127.0.0.1:8000/api/clientes/telefone/${telefone}`,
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
    const resposta = await fetch("http://127.0.0.1:8000/api/clientes", {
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
      salvarSessaoCliente(cliente.id, cliente.nome, telefone);
      await carregarEnderecos(cliente.id);
      setEtapaCheckout("entrega");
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
      `http://127.0.0.1:8000/api/clientes/${clienteId}/enderecos`,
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

    const resposta = await fetch("http://127.0.0.1:8000/api/enderecos", {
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
    if (!clienteId || !tipoEntrega || !formaPagamento) {
      alert("Preencha as informações do pedido.");
      return;
    }

    if (tipoEntrega === "Entrega" && !enderecoSelecionado) {
      alert("Selecione um endereço de entrega.");
      return;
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
      const resposta = await fetch("http://127.0.0.1:8000/api/pedidos", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          cliente_id: clienteId,
          tipo_entrega: tipoEntrega,
          forma_pagamento: formaPagamento,
          endereco_id: tipoEntrega === "Entrega" ? enderecoSelecionado : null,
          itens: itensAgrupados,
        }),
      });

      if (!resposta.ok) {
        const erro = await resposta.json().catch(() => null);

        alert(erro?.detail || "Não foi possível enviar o pedido.");

        return;
      }

      const pedido: PedidoCriado = await resposta.json();

      setPedidoCriado(pedido);
      setCarrinho([]);
      setEtapaCheckout("pedido_enviado");
    } catch (erro) {
      console.error(erro);
      alert("Não foi possível enviar o pedido.");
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
    setPedidoCriado(null);
    setTipoEntrega(null);
    setFormaPagamento(null);
    setMostrarNovoEndereco(false);
    setEnderecoSelecionado(null);
    setNotificacaoPedido(null);
  }

  function abrirAcompanhamentoPedido() {
    if (!pedidoCriado) {
      return;
    }

    setEtapaCheckout("pedido_enviado");
    setCheckoutAberto(true);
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
    if (!pedidoCriado || !clienteId) {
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
        `http://127.0.0.1:8000/api/pedidos/${pedidoAtual.id}/cancelamento-cliente`,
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
        if (!atual) {
          return atual;
        }

        return {
          ...atual,
          status: "Cancelado",
          motivo_status: motivo,
        };
      });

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

  const totalCarrinho = carrinho.reduce(
    (total, item) => total + item.produto.preco * item.quantidade,
    0,
  );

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

  return (
    <main className="min-h-screen bg-gray-100">
      <header className="bg-red-600 px-6 py-5 text-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-6">
          <div>
            <h1 className="text-3xl font-bold">iziDelivery</h1>

            <p className="mt-1 text-red-100">
              Faça seu pedido de forma simples e rápida
            </p>
          </div>

          {clienteLogado && (
            <div className="relative z-50">
              <button
                type="button"
                onClick={() => setMenuContaAberto((aberto) => !aberto)}
                className="flex cursor-pointer items-center gap-3 rounded-xl border border-transparent px-4 py-3 transition hover:border-white/70 hover:bg-red-700/60"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-lg font-bold text-red-600 shadow-sm">
                  {nomeCliente.charAt(0).toUpperCase()}
                </div>

                <div className="hidden text-left sm:block">
                  <p className="text-xs text-red-100">Minha conta</p>

                  <p className="max-w-40 truncate font-semibold">
                    {nomeCliente}
                  </p>
                </div>

                <span
                  className={`text-sm transition ${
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
          )}
        </div>
      </header>

      <div className="mx-auto grid max-w-6xl gap-8 px-6 py-10 lg:grid-cols-3">
        <section className="lg:col-span-2">
          <h2 className="mb-6 text-2xl font-bold text-gray-900">Cardápio</h2>

          <div className="grid gap-5 md:grid-cols-2">
            {produtos.map((produto) => (
              <button
                key={produto.id}
                type="button"
                onClick={() => abrirProduto(produto)}
                className="flex min-h-[170px] w-full cursor-pointer overflow-hidden rounded-xl border border-gray-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-red-200 hover:shadow-md"
              >
                <div className="flex min-w-0 flex-1 flex-col pr-5">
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

                <div className="h-32 w-32 shrink-0 overflow-hidden rounded-xl bg-gray-100">
                  {produto.imagem_url ? (
                    <img
                      src={`http://127.0.0.1:8000${produto.imagem_url}`}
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
        </section>

        <aside className="h-fit rounded-xl bg-white p-6 shadow-sm">
          <h2 className="text-xl font-bold text-gray-900">Seu pedido</h2>

          {carrinho.length === 0 ? (
            <p className="mt-4 text-gray-500">Seu carrinho está vazio.</p>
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

                        {item.observacao && (
                          <p className="mt-1 break-words text-sm text-gray-500">
                            Obs.: {item.observacao}
                          </p>
                        )}

                        <p className="mt-1 text-sm text-gray-400">
                          R$ {item.produto.preco.toFixed(2).replace(".", ",")}{" "}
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
                Continuar pedido
              </button>
            </div>
          )}
        </aside>
      </div>
      {checkoutAberto && (
        <div
          onClick={
            etapaCheckout === "identificacao" ? fecharCheckout : undefined
          }
          className={`fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 ${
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

                        salvarSessaoCliente(clienteId, nomeCliente, telefone);

                        setEtapaCheckout("entrega");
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
                      autoFocus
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
                        autoFocus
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
                          <p className="font-semibold text-gray-900">PIX</p>

                          <p className="mt-1 text-sm text-gray-500">
                            Pague utilizando chave PIX ou QR Code.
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
                          <p className="font-semibold text-gray-900">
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

                  {formaPagamento === "Pix" && (
                    <div className="mt-5 rounded-xl border border-blue-200 bg-blue-50 p-4">
                      <p className="font-medium text-blue-900">
                        Pagamento via PIX
                      </p>

                      <p className="mt-1 text-sm leading-6 text-blue-700">
                        A chave PIX e o QR Code do estabelecimento serão
                        configurados posteriormente.
                      </p>
                    </div>
                  )}

                  {formaPagamento === "Dinheiro" && (
                    <div className="mt-5 rounded-xl border border-gray-200 bg-gray-50 p-4">
                      <p className="font-medium text-gray-900">
                        Pagamento em dinheiro
                      </p>

                      <p className="mt-1 text-sm text-gray-500">
                        A opção de informar troco poderá ser adicionada depois.
                      </p>
                    </div>
                  )}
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
                  <h4 className="font-bold text-gray-900">Itens do pedido</h4>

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
                            R$ {item.produto.preco.toFixed(2).replace(".", ",")}{" "}
                            cada
                          </p>

                          {item.observacao && (
                            <p className="mt-2 break-words text-sm text-gray-600">
                              <span className="font-medium">Observação:</span>{" "}
                              {item.observacao}
                            </p>
                          )}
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

            {etapaCheckout === "pedido_enviado" && pedidoCriado && (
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
                              {pedidoCriado.total.toFixed(2).replace(".", ",")}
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
                                : "Dinheiro"}
                            </p>
                          </div>
                        </div>

                        {pedidoCriado.tipo_entrega === "Entrega" &&
                          enderecoConfirmacao && (
                            <div className="mt-5 border-t border-gray-200 pt-5">
                              <p className="text-sm font-medium text-gray-500">
                                Entregar em
                              </p>

                              <p className="mt-2 font-semibold text-gray-900">
                                {enderecoConfirmacao.logradouro},{" "}
                                {enderecoConfirmacao.numero}
                              </p>

                              <p className="mt-1 text-sm text-gray-500">
                                {enderecoConfirmacao.bairro} -{" "}
                                {enderecoConfirmacao.cidade}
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

                      {!finalizado ? (
                        <>
                          <div className="mt-6 rounded-xl border border-blue-100 bg-blue-50 p-4 text-center">
                            <p className="text-sm text-blue-800">
                              Esta tela será atualizada automaticamente quando o
                              estabelecimento alterar o status.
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

      {pedidoCriado && !checkoutAberto && (
        <button
          type="button"
          onClick={abrirAcompanhamentoPedido}
          className="fixed bottom-5 right-5 z-40 flex max-w-sm cursor-pointer items-center gap-3 rounded-2xl border border-gray-200 bg-white p-4 text-left shadow-2xl transition hover:-translate-y-1"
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
            <p className="font-bold text-gray-900">Pedido #{pedidoCriado.id}</p>

            <p className="mt-0.5 text-sm text-gray-500">
              {pedidoCriado.status}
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
          className="fixed inset-0 z-50 flex cursor-pointer items-center justify-center bg-black/50 p-4"
        >
          <div
            onClick={(evento) => evento.stopPropagation()}
            className="max-h-[90vh] w-full max-w-5xl cursor-default overflow-y-auto rounded-2xl bg-white shadow-xl"
          >
            <div className="grid md:grid-cols-2">
              <div className="flex min-h-[320px] items-center justify-center bg-gray-100 p-6">
                {produtoSelecionado.imagem_url ? (
                  <img
                    src={`http://127.0.0.1:8000${produtoSelecionado.imagem_url}`}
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
                      onClick={adicionarProdutoSelecionado}
                      className="flex flex-1 cursor-pointer items-center justify-between rounded-xl bg-red-600 px-5 py-3 font-semibold text-white hover:bg-red-700"
                    >
                      <span>Adicionar ao pedido</span>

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
