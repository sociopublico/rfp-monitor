export type ChipTone = "neutral" | "info" | "ok" | "aviso" | "error" | "violet";

const chipTone: Record<ChipTone, string> = {
  neutral: "bg-gris-claro",
  info: "bg-feedback-info",
  ok: "bg-feedback-ok",
  aviso: "bg-feedback-aviso",
  error: "bg-feedback-error",
  violet: "bg-violeta-claro",
};

export function Chip({ tone = "neutral", children }: { tone?: ChipTone; children: React.ReactNode }) {
  return (
    <span className={`tipo-etiqueta inline-flex items-center px-[var(--espacio-2)] py-[var(--espacio-1)] text-texto-sobre-color ${chipTone[tone]}`}>
      {children}
    </span>
  );
}
