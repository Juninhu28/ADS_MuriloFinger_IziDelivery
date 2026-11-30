"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function CadastroEstabelecimento() {
  const router = useRouter();

  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");

  async function cadastrar() {
    setErro("");

    const resposta = await fetch(
      "http://127.0.0.1:8000/api/estabelecimento/cadastro",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          nome,
          email,
          senha,
        }),
      },
    );

    const dados = await resposta.json();

    if (!resposta.ok) {
      setErro(
        dados.detail ||
          "Não foi possível cadastrar.",
      );

      return;
    }

    localStorage.setItem(
      "izidelivery_estabelecimento",
      JSON.stringify(dados),
    );

    router.replace("/estabelecimento");
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-100 p-5">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-sm">
        <h1 className="text-center text-3xl font-bold text-red-600">
          iziDelivery
        </h1>

        <h2 className="mt-8 text-xl font-bold text-gray-900">
          Criar acesso
        </h2>

        <input
          value={nome}
          onChange={(e) =>
            setNome(e.target.value)
          }
          placeholder="Seu nome"
          className="mt-6 w-full rounded-xl border border-gray-300 px-4 py-3 text-gray-900"
        />

        <input
          type="email"
          value={email}
          onChange={(e) =>
            setEmail(e.target.value)
          }
          placeholder="E-mail"
          className="mt-3 w-full rounded-xl border border-gray-300 px-4 py-3 text-gray-900"
        />

        <input
          type="password"
          value={senha}
          onChange={(e) =>
            setSenha(e.target.value)
          }
          placeholder="Senha"
          className="mt-3 w-full rounded-xl border border-gray-300 px-4 py-3 text-gray-900"
        />

        {erro && (
          <p className="mt-3 text-sm text-red-600">
            {erro}
          </p>
        )}

        <button
          type="button"
          onClick={cadastrar}
          disabled={
            nome.trim().length < 2 ||
            !email.includes("@") ||
            senha.length < 6
          }
          className="mt-6 w-full cursor-pointer rounded-xl bg-red-600 py-3 font-semibold text-white hover:bg-red-700 disabled:opacity-50"
        >
          Criar conta
        </button>

        <p className="mt-6 text-center text-sm text-gray-500">
          Já possui acesso?{" "}
          <Link
            href="/estabelecimento/login"
            className="font-semibold text-red-600"
          >
            Entrar
          </Link>
        </p>
      </div>
    </main>
  );
}