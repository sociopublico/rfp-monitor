export type NoticeTone = "info" | "ok" | "aviso" | "error";

const noticeTone: Record<NoticeTone, string> = {
  info: "bg-feedback-info",
  ok: "bg-feedback-ok",
  aviso: "bg-feedback-aviso",
  error: "bg-feedback-error",
};

export function Notice({
  tone = "error",
  label,
  children,
}: {
  tone?: NoticeTone;
  label?: string;
  children: React.ReactNode;
}) {
  return (
    <p className={`tipo-ui px-[var(--espacio-4)] py-[var(--espacio-4)] text-texto ${noticeTone[tone]}`}>
      {label ? <span className="tipo-etiqueta mr-[var(--espacio-2)]">{label}</span> : null}
      {children}
    </p>
  );
}
