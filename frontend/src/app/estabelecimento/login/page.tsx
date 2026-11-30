"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function LoginEstabelecimento() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [carregando, setCarregando] =
    useState(false);

  async function entrar() {
    setErro("");
    setCarregando(true);

    try {
      const resposta = await fetch(
        "http://127.0.0.1:8000/api/estabelecimento/login",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email,
            senha,
          }),
        },
      );

      const dados = await resposta.json();

      if (!resposta.ok) {
        setErro(
          dados.detail ||
            "Não foi possível entrar.",
        );

        return;
      }

      localStorage.setItem(
        "izidelivery_estabelecimento",
        JSON.stringify(dados),
      );

      router.replace("/estabelecimento");
    } finally {
      setCarregando(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-100 p-5">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-sm">
        <h1 className="text-center text-3xl font-bold text-red-600">
          iziDelivery
        </h1>

        <h2 className="mt-8 text-xl font-bold text-gray-900">
          Entrar no estabelecimento
        </h2>

        <input
          type="email"
          value={email}
          onChange={(e) =>
            setEmail(e.target.value)
          }
          placeholder="E-mail"
          className="mt-6 w-full rounded-xl border border-gray-300 px-4 py-3 text-gray-900"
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
          onClick={entrar}
          disabled={
            !email || !senha || carregando
          }
          className="mt-6 w-full cursor-pointer rounded-xl bg-red-600 py-3 font-semibold text-white hover:bg-red-700 disabled:opacity-50"
        >
          {carregando
            ? "Entrando..."
            : "Entrar"}
        </button>

        <p className="mt-6 text-center text-sm text-gray-500">
          Ainda não tem acesso?{" "}
          <Link
            href="/estabelecimento/cadastro"
            className="font-semibold text-red-600"
          >
            Criar conta
          </Link>
        </p>
      </div>
    </main>
  );
}