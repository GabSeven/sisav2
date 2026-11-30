type AvisoPrototipoProps = {
  descricao?: string
}

export function AvisoPrototipo({
  descricao = 'Os dados e as ações desta tela são demonstrativos: nada é enviado ao servidor.',
}: AvisoPrototipoProps) {
  return (
    <div
      role="note"
      className="mb-4 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-800"
    >
      <span aria-hidden="true">⚠️</span>
      <span>
        <strong>Protótipo:</strong> {descricao}
      </span>
    </div>
  )
}
