import { Empty as UiEmpty } from "@sociopublico/ui-interna";

export function Empty({
  title,
  detail,
  children,
}: {
  title?: React.ReactNode;
  detail?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return <UiEmpty title={title ?? children ?? ""} detail={detail} />;
}
