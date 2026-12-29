import styles from "./builder.module.css";
import type { Item } from "./episode";
import { Icon } from "./icons";
import { TEMPLATE_SECTIONS } from "./templates";
import { getIcon, getTone } from "./tone";
import type { StartDrag } from "./use-block-drag";

type Props = {
  saved: Item[];
  onAdd: (template: Item) => void;
  onForget: (id: string) => void;
  startDrag: StartDrag;
};

export function TemplateList({ saved, onAdd, onForget, startDrag }: Props) {
  const sections = [
    ...(saved.length > 0 ? [{ title: "Saved", items: saved }] : []),
    ...TEMPLATE_SECTIONS,
  ];
  return (
    <section className={styles.library} aria-label="Block templates">
      {sections.map(({ title, items }) => (
        <div key={title} className={styles.librarySection}>
          <h2>{title}</h2>
          <ul>
            {items.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  className={styles.template}
                  data-tone={getTone(item)}
                  title={`Add ${item.name}`}
                  onClick={() => onAdd(item)}
                  onPointerDown={(event) => startDrag(event, item, true)}
                >
                  <Icon name={getIcon(item)} />
                  {item.name || "Untitled"}
                </button>
                {title === "Saved" && (
                  <button
                    type="button"
                    className={styles.forget}
                    aria-label={`Delete template ${item.name}`}
                    onClick={() => onForget(item.id)}
                  >
                    <Icon name="close" size={14} />
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
