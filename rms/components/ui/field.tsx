export function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="tipo-ui block text-texto">
      <span className="mb-[var(--espacio-1)] block">{label}</span>
      {children}
      {hint ? <span className="mt-[var(--espacio-1)] block text-texto-secundario">{hint}</span> : null}
      {error ? (
        <span className="mt-[var(--espacio-1)] block bg-feedback-error px-[var(--espacio-2)] py-[var(--espacio-1)] text-texto">
          {error}
        </span>
      ) : null}
    </label>
  );
}

export const controlClass =
  "tipo-ui min-h-[var(--control-alto)] w-full border border-borde bg-superficie px-[var(--espacio-3)] py-[var(--espacio-2)] text-texto";
