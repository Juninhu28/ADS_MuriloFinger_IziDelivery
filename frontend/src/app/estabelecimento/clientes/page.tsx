"use client";

import { useEffect, useState } from "react";
import { normalizar } from "../../catalogo";

type Cliente = {
  id: number;
  nome: string;
  telefone: string;
  quantidade_total_pedidos: number;
  quantidade_historico: number;
  ultimo_pedido: string | null;
};

type PedidoCliente = {
  id: number;
  status: string;
  tipo_entrega: string;
  forma_pagamento: string | null;
  motivo_status: string | null;
  total: number;
  criado_em: string;
  finalizado_em: string | null;
};

export default function ClientesEstabelecimento() {
  const [busca,setBusca] = useState("");
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [clienteAberto, setClienteAberto] = useState<number | null>(null);
  const [pedidos, setPedidos] = useState<Record<number, PedidoCliente[]>>({});
  const [carregandoCliente, setCarregandoCliente] = useState<number | null>(
    null,
  );

  useEffect(() => {
    fetch("http://127.0.0.1:8000/api/estabelecimento/clientes")
      .then((resposta) => resposta.json())
      .then(setClientes);
  }, []);

  function formatarTelefone(telefone: string) {
    const numeros = telefone.replace(/\D/g, "");

    if (numeros.length === 11) {
      return `(${numeros.slice(0, 2)}) ${numeros.slice(
        2,
        7,
      )}-${numeros.slice(7)}`;
    }

    if (numeros.length === 10) {
      return `(${numeros.slice(0, 2)}) ${numeros.slice(
        2,
        6,
      )}-${numeros.slice(6)}`;
    }

    return telefone;
  }

  function formatarData(data: string | null) {
    if (!data) {
      return "Não informado";
    }

    return new Date(data).toLocaleString("pt-BR");
  }

  function iniciais(nome: string) {
    return nome
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((parte) => parte[0])
      .join("")
      .toUpperCase();
  }

  async function abrirCliente(clienteId: number) {
    if (clienteAberto === clienteId) {
      setClienteAberto(null);
      return;
    }

    setClienteAberto(clienteId);

    if (pedidos[clienteId]) {
      return;
    }

    setCarregandoCliente(clienteId);

    try {
      const resposta = await fetch(
        `http://127.0.0.1:8000/api/estabelecimento/clientes/${clienteId}/pedidos`,
      );

      const dados = await resposta.json();

      setPedidos((atuais) => ({
        ...atuais,
        [clienteId]: dados,
      }));
    } finally {
      setCarregandoCliente(null);
    }
  }

  const filtrados = clientes.filter(c => !busca.trim() || normalizar(c.nome).includes(normalizar(busca)) || (/^[\d\s()+.-]+$/.test(busca) && c.telefone.replace(/\D/g, "").includes(busca.replace(/\D/g,""))));
  return (
    <main className="min-h-screen bg-gray-100 p-4 sm:p-8">
      <div className="mx-auto max-w-6xl">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Clientes</h1>

          <p className="mt-2 text-gray-500">
            Consulte clientes e seus históricos de pedidos.
          </p>
        </div>

        <input aria-label="Buscar clientes" value={busca} onChange={e=>setBusca(e.target.value)} placeholder="Buscar por nome ou celular" className="mt-6 w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-gray-900 sm:max-w-md" />
        <p className="mt-3 text-sm text-gray-500">{filtrados.length} cliente(s)</p>
        <div className="mt-4 space-y-4">
          {filtrados.length === 0 && <p className="rounded-xl bg-white p-6 text-gray-500">Nenhum cliente encontrado.</p>}
          {filtrados.map((cliente) => {
            const aberto = clienteAberto === cliente.id;

            return (
              <div
                key={cliente.id}
                className={`overflow-hidden rounded-2xl border bg-gradient-to-br from-white to-red-50/40 shadow-sm transition-all duration-300 ${
                  aberto
                    ? "border-red-200 shadow-md"
                    : "border-gray-200 hover:-translate-y-0.5 hover:shadow-md"
                }`}
              >
                <button
                  type="button"
                  onClick={() => abrirCliente(cliente.id)}
                  className="flex w-full cursor-pointer items-center gap-4 p-5 text-left sm:p-6"
                >
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-red-600 font-bold text-white shadow-sm">
                    {iniciais(cliente.nome)}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-3">
                      <p className="truncate text-lg font-bold text-gray-900">
                        {cliente.nome}
                      </p>

                      <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                        {cliente.quantidade_total_pedidos} pedidos
                      </span>
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-3">
                      <div className="flex items-center gap-2 rounded-lg bg-white px-3 py-1.5 text-sm text-gray-600 shadow-sm ring-1 ring-gray-200">
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          className="h-4 w-4 text-red-600"
                        >
                          <path
                            d="M8.5 4H6.8C5.8 4 5 4.8 5 5.8C5 13.1 10.9 19 18.2 19C19.2 19 20 18.2 20 17.2V15.5L16.4 14.6L15.5 16.2C12.2 14.8 9.2 11.8 7.8 8.5L9.4 7.6L8.5 4Z"
                            stroke="currentColor"
                            strokeWidth="1.7"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>

                        <span className="font-medium">
                          {formatarTelefone(cliente.telefone)}
                        </span>
                      </div>

                      <span className="text-sm text-gray-500">
                        {cliente.quantidade_historico} no histórico
                      </span>
                    </div>
                  </div>

                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white shadow-sm ring-1 ring-gray-200">
                    <svg
                      viewBox="0 0 20 20"
                      fill="none"
                      className={`h-5 w-5 text-gray-600 transition-transform duration-300 ${
                        aberto ? "rotate-180" : ""
                      }`}
                    >
                      <path
                        d="M5 7.5L10 12.5L15 7.5"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </div>
                </button>

                <div
                  className={`grid transition-all duration-300 ease-out ${
                    aberto
                      ? "grid-rows-[1fr] opacity-100"
                      : "grid-rows-[0fr] opacity-0"
                  }`}
                >
                  <div className="overflow-hidden">
                    <div className="border-t border-red-100 bg-white/70 p-5 sm:p-6">
                      <div className="mb-4">
                        <h2 className="font-bold text-gray-900">Histórico</h2>

                        <p className="mt-1 text-sm text-gray-500">
                          Pedidos concluídos, cancelados ou recusados.
                        </p>
                      </div>

                      {carregandoCliente === cliente.id && (
                        <div className="rounded-xl bg-gray-50 p-5 text-sm text-gray-500">
                          Carregando histórico...
                        </div>
                      )}

                      {carregandoCliente !== cliente.id &&
                        pedidos[cliente.id]?.length === 0 && (
                          <div className="rounded-xl border border-dashed border-gray-300 bg-gray-50 p-6 text-center text-sm text-gray-500">
                            Este cliente ainda não possui pedidos finalizados no
                            histórico.
                          </div>
                        )}

                      <div className="space-y-3">
                        {pedidos[cliente.id]?.map((pedido) => (
                          <div
                            key={pedido.id}
                            className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm transition hover:border-red-200 hover:shadow-md"
                          >
                            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                              <div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <p className="font-bold text-gray-900">
                                    Pedido #{pedido.id}
                                  </p>

                                  <span
                                    className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                                      pedido.status === "Concluído"
                                        ? "bg-green-100 text-green-700"
                                        : "bg-red-100 text-red-700"
                                    }`}
                                  >
                                    {pedido.status}
                                  </span>
                                </div>

                                <div className="mt-3 space-y-1.5 text-sm text-gray-500">
                                  <p>
                                    Pedido realizado em:{" "}
                                    <span className="font-medium text-gray-700">
                                      {formatarData(pedido.criado_em)}
                                    </span>
                                  </p>

                                  <p>
                                    {pedido.status === "Concluído"
                                      ? "Concluído em"
                                      : pedido.status === "Recusado"
                                        ? "Recusado em"
                                        : "Cancelado em"}
                                    :{" "}
                                    <span className="font-semibold text-gray-700">
                                      {formatarData(pedido.finalizado_em)}
                                    </span>
                                  </p>
                                </div>

                                <div className="mt-3 flex flex-wrap gap-2 text-xs text-gray-600">
                                  <span className="rounded-md bg-gray-100 px-2 py-1">
                                    {pedido.tipo_entrega}
                                  </span>

                                  {pedido.forma_pagamento && (
                                    <span className="rounded-md bg-gray-100 px-2 py-1">
                                      {pedido.forma_pagamento}
                                    </span>
                                  )}
                                </div>
                              </div>

                              <p className="text-xl font-bold text-red-600">
                                R$ {pedido.total.toFixed(2).replace(".", ",")}
                              </p>
                            </div>

                            {(pedido.status === "Cancelado" ||
                              pedido.status === "Recusado") &&
                              pedido.motivo_status && (
                                <div className="mt-4 rounded-lg border border-red-100 bg-red-50 p-3 text-sm text-red-700">
                                  <span className="font-semibold">
                                    {pedido.status === "Recusado"
                                      ? "Motivo da recusa:"
                                      : "Motivo do cancelamento:"}
                                  </span>{" "}
                                  {pedido.motivo_status}
                                </div>
                              )}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </main>
  );
}
