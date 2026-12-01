"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function LoginEstabelecimento() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [carregando, setCarregando] = useState(false);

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
        setErro(dados.detail || "Não foi possível entrar.");

        return;
      }

      localStorage.setItem(
        "izidelivery_estabelecimento",
        JSON.stringify(dados),
      );

      router.replace("/estabelecimento");
    } catch {
      setErro("Não foi possível conectar ao servidor. Tente novamente.");
    } finally {
      setCarregando(false);
    }
  }

  return (
    <main className="grid min-h-screen bg-white text-gray-900 lg:grid-cols-2">
      <section className="relative hidden flex-col justify-between overflow-hidden bg-[#e91e27] p-12 text-white lg:flex xl:p-16">
        <img
          src="/logo-negativa.png"
          alt="iziDelivery"
          className="h-auto w-full max-w-[270px] object-contain"
        />
        <div className="relative z-10 max-w-lg">
          <p className="mb-4 text-sm font-semibold uppercase tracking-[0.24em] text-red-100">
            Painel do estabelecimento
          </p>
          <h1 className="text-5xl font-bold leading-tight xl:text-6xl">
            Seu delivery, mais simples.
          </h1>
          <p className="mt-6 text-lg leading-relaxed text-red-100">
            Gerencie pedidos, organize seu cardápio e acompanhe seus clientes em
            um só lugar.
          </p>
        </div>
        <p className="text-sm text-red-100">
          iziDelivery © {new Date().getFullYear()}
        </p>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-40 -right-40 h-[550px] w-[550px] rounded-full border-[80px] border-white/10"
        />
      </section>
      <section className="flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md">
          <img
            src="/logo-principal.png"
            alt="iziDelivery"
            className="mb-10 h-auto w-full max-w-[240px] object-contain"
          />
          <p className="text-sm font-semibold text-red-600">
            ÁREA ADMINISTRATIVA
          </p>
          <h2 className="mt-2 text-4xl font-bold tracking-tight">
            Bem-vindo de volta!
          </h2>
          <p className="mt-3 text-gray-500">
            Entre para acompanhar seu estabelecimento.
          </p>
          <form
            className="mt-8 space-y-5"
            onSubmit={(e) => {
              e.preventDefault();
              if (!carregando) void entrar();
            }}
          >
            <label className="block text-sm font-semibold">
              E-mail
              <input
                type="email"
                autoComplete="username"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="seu@email.com"
                className="mt-2 w-full rounded-xl border border-gray-300 px-4 py-3 outline-none focus:border-red-500 focus:ring-2 focus:ring-red-100"
              />
            </label>
            <label className="block text-sm font-semibold">
              Senha
              <input
                type="password"
                autoComplete="current-password"
                required
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                placeholder="Sua senha"
                className="mt-2 w-full rounded-xl border border-gray-300 px-4 py-3 outline-none focus:border-red-500 focus:ring-2 focus:ring-red-100"
              />
            </label>
            {erro && (
              <p
                role="alert"
                className="rounded-lg bg-red-50 p-3 text-sm text-red-700"
              >
                {erro}
              </p>
            )}
            <button
              disabled={!email || !senha || carregando}
              className="w-full rounded-xl bg-[#e91e27] py-3.5 font-bold text-white shadow-sm hover:bg-red-700 disabled:opacity-50"
            >
              {carregando ? "Entrando..." : "Entrar no painel"}
            </button>
          </form>
          <p className="mt-6 text-center text-sm text-gray-500">
            Ainda não tem acesso?{" "}
            <Link
              href="/estabelecimento/cadastro"
              className="font-semibold text-red-600"
            >
              Criar conta
            </Link>
          </p>
          <Link
            href="/"
            className="mt-8 block text-center text-sm text-gray-500 hover:text-red-600"
          >
            ← Voltar ao cardápio
          </Link>
        </div>
      </section>
    </main>
  );
}
