export function IconButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick?: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="inline-flex h-6 w-6 shrink-0 items-center justify-center text-texto-secundario hover:bg-fondo-alt hover:text-texto disabled:text-texto-deshabilitado disabled:hover:bg-transparent disabled:hover:text-texto-deshabilitado"
    >
      {children}
    </button>
  );
}

export function PencilIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-3.5 w-3.5" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 3.487a2.1 2.1 0 0 1 2.97 2.97L8.25 18.04 3.75 19.5l1.46-4.5 11.652-11.513Z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M14.25 6.1 17.9 9.75" />
    </svg>
  );
}

export function RemoveIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-3.5 w-3.5" aria-hidden="true">
      <path strokeLinecap="round" d="M6 6 18 18M18 6 6 18" />
    </svg>
  );
}
