"use client";

import { useEffect, useState } from "react";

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

type EtapaCheckout = "identificacao" | "entrega" | "pagamento";

export default function Home() {
  const [produtos, setProdutos] = useState<Produto[]>([]);
  const [carrinho, setCarrinho] = useState<ItemCarrinho[]>([]);
  const [telefone, setTelefone] = useState("");
  const [clienteId, setClienteId] = useState<number | null>(null);
  const [nomeCliente, setNomeCliente] = useState("");
  const [clienteEncontrado, setClienteEncontrado] = useState(false);
  const [checkoutAberto, setCheckoutAberto] = useState(false);
  const [etapaCheckout, setEtapaCheckout] =
    useState<EtapaCheckout>("identificacao");
  const [tipoEntrega, setTipoEntrega] = useState<TipoEntrega | null>(null);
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

  function abrirCheckout() {
    setCheckoutAberto(true);
    setEtapaCheckout("identificacao");
    setClienteEncontrado(false);
    setClienteNaoEncontrado(false);
    setTipoEntrega(null);
    setMostrarNovoEndereco(false);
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
      await carregarEnderecos(cliente.id);
      setEtapaCheckout("entrega");
    }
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
    if (!clienteId || !enderecoSelecionado) {
      alert("Selecione um cliente e um endereço de entrega.");
      return;
    }

    const itensAgrupados = carrinho.map((item) => ({
      produto_id: item.produto.id,
      quantidade: item.quantidade,
      observacao: item.observacao || null,
    }));

    const resposta = await fetch("http://127.0.0.1:8000/api/pedidos", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        cliente_id: clienteId,
        endereco_id: enderecoSelecionado,
        itens: itensAgrupados,
      }),
    });

    if (resposta.ok) {
      const pedido = await resposta.json();

      alert(
        `Pedido #${pedido.id} criado com sucesso!\nStatus: ${pedido.status}\nTotal: R$ ${pedido.total
          .toFixed(2)
          .replace(".", ",")}`,
      );

      setCarrinho([]);
      setCheckoutAberto(false);
      setEtapaCheckout("identificacao");
      setTelefone("");
      setClienteId(null);
      setNomeCliente("");
      setClienteEncontrado(false);
      setClienteNaoEncontrado(false);
      setEnderecos([]);
      setEnderecoSelecionado(null);
    }
  }

  const totalCarrinho = carrinho.reduce(
    (total, item) => total + item.produto.preco * item.quantidade,
    0,
  );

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
        <div className="mx-auto max-w-6xl">
          <h1 className="text-3xl font-bold">iziDelivery</h1>
          <p className="mt-1 text-red-100">
            Faça seu pedido de forma simples e rápida
          </p>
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
          onClick={fecharCheckout}
          className="fixed inset-0 z-50 flex cursor-pointer items-center justify-center bg-black/50 p-4"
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
                      onClick={() => setEtapaCheckout("entrega")}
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
              <div className="p-8">
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setEtapaCheckout("entrega")}
                    className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-2xl text-gray-500 hover:bg-gray-100"
                  >
                    ←
                  </button>

                  <h2 className="text-xl font-semibold text-gray-900">
                    Pagamento
                  </h2>

                  <button
                    type="button"
                    onClick={fecharCheckout}
                    className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-2xl text-gray-500 hover:bg-gray-100"
                  >
                    ×
                  </button>
                </div>

                <div className="mt-10 rounded-xl border border-gray-200 bg-gray-50 p-6 text-center">
                  <p className="font-semibold text-gray-900">
                    Etapa de entrega concluída.
                  </p>

                  <p className="mt-2 text-sm text-gray-500">
                    PIX e dinheiro entram no próximo ajuste.
                  </p>
                </div>
              </div>
            )}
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
