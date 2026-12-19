import styles from "./catalog.module.css";

export function CatalogIntro({ lines }: { lines: readonly string[] }) {
  return (
    <ul className={styles.intro}>
      {lines.map((line) => (
        <li key={line}>{line}</li>
      ))}
    </ul>
  );
}
