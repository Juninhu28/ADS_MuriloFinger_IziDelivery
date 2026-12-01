type Props = {
  observacao: string | null | undefined;
};

export default function DetalhesItem({ observacao }: Props) {
  const texto = observacao?.trim() ?? "";

  if (!texto) return null;

  const prefixo = "Adicionais: ";
  const temAdicionais = texto.startsWith(prefixo);
  const separador = texto.indexOf(" | ");

  const adicionais = temAdicionais
    ? texto
        .slice(prefixo.length, separador === -1 ? undefined : separador)
        .trim()
    : "";

  const obs = temAdicionais
    ? separador === -1
      ? ""
      : texto.slice(separador + 3).trim()
    : texto;

  return (
    <div className="mt-1 space-y-1 break-words text-sm text-gray-600">
      {adicionais && (
        <p>
          <span className="font-semibold text-gray-700">Adicionais:</span>{" "}
          {adicionais}
        </p>
      )}

      {obs && (
        <p>
          <span className="font-semibold text-gray-700">Obs.:</span> {obs}
        </p>
      )}
    </div>
  );
}
