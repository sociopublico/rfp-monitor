export function Tabs({
  tabs,
  value,
  onChange,
}: {
  tabs: { id: string; label: string; count?: number }[];
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <div className="mb-[var(--espacio-4)] flex gap-[var(--espacio-1)] overflow-x-auto border-b border-borde">
      {tabs.map((tab) => {
        const active = value === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onChange(tab.id)}
            className={`whitespace-nowrap border-b-[length:var(--foco-ancho)] px-[var(--espacio-3)] py-[var(--espacio-2)] ${
              active ? "tipo-ui-fuerte border-casi-negro text-texto" : "tipo-ui border-transparent text-texto-secundario"
            }`}
          >
            {tab.label}
            {tab.count != null ? ` ${tab.count}` : ""}
          </button>
        );
      })}
    </div>
  );
}
