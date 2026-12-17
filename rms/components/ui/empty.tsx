export function Empty({
  title,
  detail,
  children,
}: {
  title?: React.ReactNode;
  detail?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <div>
      {title ? <p className="tipo-subtitulo text-texto">{title}</p> : null}
      {detail ? <p className="tipo-ui mt-[var(--espacio-1)] text-texto-secundario">{detail}</p> : null}
      {children ? <div className={title ? "tipo-ui mt-[var(--espacio-2)] text-texto" : "tipo-subtitulo text-texto"}>{children}</div> : null}
    </div>
  );
}
