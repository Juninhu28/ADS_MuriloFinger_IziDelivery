"use client";

import Link from "next/link";
import {
  useEffect,
  useState,
} from "react";

type Resumo = {
  aguardando_confirmacao: number;
  pedidos_em_andamento: number;
  produtos_ativos: number;
  clientes: number;
};

export default function EstabelecimentoHome() {
  const [resumo, setResumo] =
    useState<Resumo | null>(null);

  useEffect(() => {
    fetch(
      "http://127.0.0.1:8000/api/estabelecimento/resumo",
    )
      .then((resposta) => resposta.json())
      .then(setResumo);
  }, []);

  return (
    <main className="p-6 sm:p-8">
      <h1 className="text-3xl font-bold text-gray-900">
        Visão geral
      </h1>

      <p className="mt-2 text-gray-500">
        Acompanhe a operação do estabelecimento.
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl bg-white p-6 shadow-sm">
          <p className="text-sm text-gray-500">
            Aguardando confirmação
          </p>

          <p className="mt-3 text-3xl font-bold text-yellow-600">
            {resumo?.aguardando_confirmacao ?? 0}
          </p>
        </div>

        <div className="rounded-2xl bg-white p-6 shadow-sm">
          <p className="text-sm text-gray-500">
            Em andamento
          </p>

          <p className="mt-3 text-3xl font-bold text-red-600">
            {resumo?.pedidos_em_andamento ?? 0}
          </p>
        </div>

        <div className="rounded-2xl bg-white p-6 shadow-sm">
          <p className="text-sm text-gray-500">
            Produtos ativos
          </p>

          <p className="mt-3 text-3xl font-bold text-gray-900">
            {resumo?.produtos_ativos ?? 0}
          </p>
        </div>

        <div className="rounded-2xl bg-white p-6 shadow-sm">
          <p className="text-sm text-gray-500">
            Clientes
          </p>

          <p className="mt-3 text-3xl font-bold text-gray-900">
            {resumo?.clientes ?? 0}
          </p>
        </div>
      </div>

      <div className="mt-8 grid gap-5 md:grid-cols-3">
        <Link
          href="/estabelecimento/pedidos"
          className="rounded-2xl bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-md"
        >
          <p className="text-3xl">🧾</p>
          <h2 className="mt-4 text-xl font-bold text-gray-900">
            Pedidos
          </h2>
          <p className="mt-2 text-sm text-gray-500">
            Acompanhe pedidos em tempo real.
          </p>
        </Link>

        <Link
          href="/estabelecimento/clientes"
          className="rounded-2xl bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-md"
        >
          <p className="text-3xl">👥</p>
          <h2 className="mt-4 text-xl font-bold text-gray-900">
            Clientes
          </h2>
          <p className="mt-2 text-sm text-gray-500">
            Consulte clientes e históricos.
          </p>
        </Link>

        <Link
          href="/estabelecimento/produtos"
          className="rounded-2xl bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-md"
        >
          <p className="text-3xl">📦</p>
          <h2 className="mt-4 text-xl font-bold text-gray-900">
            Produtos
          </h2>
          <p className="mt-2 text-sm text-gray-500">
            Gerencie o cardápio.
          </p>
        </Link>
      </div>
    </main>
  );
}