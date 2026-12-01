"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import {
  EstabelecimentoRealtimeProvider,
  useEstabelecimentoRealtime,
} from "./EstabelecimentoRealtime";

function Painel({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();

  const { quantidadePendentes, somNovosPedidos, alternarSomPedidos } =
    useEstabelecimentoRealtime();

  function sair() {
    localStorage.removeItem("izidelivery_estabelecimento");
    router.replace("/estabelecimento/login");
  }

  const links = [
    {
      href: "/estabelecimento",
      titulo: "Início",
      icone: "⌂",
    },
    {
      href: "/estabelecimento/pedidos",
      titulo: "Pedidos",
      icone: "🧾",
    },
    {
      href: "/estabelecimento/clientes",
      titulo: "Clientes",
      icone: "👥",
    },
    {
      href: "/estabelecimento/produtos",
      titulo: "Produtos",
      icone: "📦",
    },
    { href: "/estabelecimento/catalogo", titulo: "Configurações", icone: "⚙" },
  ];

  return (
    <div className="min-h-screen bg-gray-100 lg:flex">
      <aside className="border-b border-gray-200 bg-white lg:sticky lg:top-0 lg:h-screen lg:w-64 lg:self-start lg:overflow-y-auto lg:border-b-0 lg:border-r">
        <div className="p-5">
          <img
            src="/logo-principal.png"
            alt="iziDelivery"
            className="h-auto w-full max-w-[190px] object-contain"
          />

          <p className="mt-1 text-xs text-gray-400">
            Painel do estabelecimento
          </p>
        </div>

        <nav className="flex gap-2 overflow-x-auto px-4 pb-4 lg:flex-col">
          {links.map((link) => {
            const ativo =
              link.href === "/estabelecimento"
                ? pathname === link.href
                : pathname.startsWith(link.href);

            return (
              <Link
                key={link.href}
                href={link.href}
                className={`flex shrink-0 items-center gap-3 rounded-xl px-4 py-3 font-medium transition ${
                  ativo
                    ? "bg-red-50 text-red-600"
                    : "text-gray-600 hover:bg-gray-100"
                }`}
              >
                <span>{link.icone}</span>
                <span>{link.titulo}</span>

                {link.titulo === "Pedidos" && quantidadePendentes > 0 && (
                  <span className="ml-auto rounded-full bg-red-600 px-2 py-0.5 text-xs font-bold text-white">
                    {quantidadePendentes}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-gray-100 p-4">
          <button
            type="button"
            onClick={alternarSomPedidos}
            className="w-full cursor-pointer rounded-xl px-4 py-3 text-left text-sm text-gray-600 hover:bg-gray-100"
          >
            {somNovosPedidos ? "🔔 Som ligado" : "🔕 Som desligado"}
          </button>

          <button
            type="button"
            onClick={sair}
            className="mt-1 w-full cursor-pointer rounded-xl px-4 py-3 text-left text-sm font-medium text-red-600 hover:bg-red-50"
          >
            Sair
          </button>
        </div>
      </aside>

      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

export default function LayoutEstabelecimento({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();

  const paginaPublica =
    pathname === "/estabelecimento/login" ||
    pathname === "/estabelecimento/cadastro";

  const [verificado, setVerificado] = useState(false);
  const [autenticado, setAutenticado] = useState(false);

  useEffect(() => {
    if (paginaPublica) {
      setVerificado(true);
      return;
    }

    const usuario = localStorage.getItem("izidelivery_estabelecimento");

    if (!usuario) {
      router.replace("/estabelecimento/login");
      setVerificado(true);
      return;
    }

    setAutenticado(true);
    setVerificado(true);
  }, [paginaPublica, router]);

  if (paginaPublica) {
    return <>{children}</>;
  }

  if (!verificado || !autenticado) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-100 text-gray-500">
        Carregando...
      </div>
    );
  }

  return (
    <EstabelecimentoRealtimeProvider>
      <Painel>{children}</Painel>
    </EstabelecimentoRealtimeProvider>
  );
}
