import { Empty as UiEmpty } from "@sociopublico/ui-interna";

function isPlainText(value: React.ReactNode) {
  return typeof value === "string" || typeof value === "number";
}

export function Empty({
  title,
  detail,
  children,
}: {
  title?: React.ReactNode;
  detail?: React.ReactNode;
  children?: React.ReactNode;
}) {
  const heading = title != null && isPlainText(title)
    ? title
    : title == null && isPlainText(children)
      ? children
      : undefined;
  const extra = title != null ? children : !isPlainText(children) ? children : undefined;
  const libraryDetail = isPlainText(detail) ? detail : undefined;

  return (
    <div>
      {heading != null || libraryDetail != null ? <UiEmpty title={heading ?? ""} detail={libraryDetail} /> : null}
      {title != null && !isPlainText(title) ? <div className="tipo-subtitulo text-texto">{title}</div> : null}
      {detail != null && !isPlainText(detail) ? (
        <div className="tipo-ui mt-[var(--espacio-1)] text-texto-secundario">{detail}</div>
      ) : null}
      {extra != null ? (
        <div className={heading != null ? "tipo-ui mt-[var(--espacio-2)] text-texto" : "tipo-subtitulo text-texto"}>{extra}</div>
      ) : null}
    </div>
  );
}
