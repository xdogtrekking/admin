"use client";

import { useId, useRef, useState } from "react";
import { Icon } from "./Icon";
import styles from "./FilePick.module.css";

export function FilePick({
  accept,
  multiple,
  disabled,
  onFiles,
}: {
  accept: string;
  multiple?: boolean;
  disabled?: boolean;
  onFiles: (files: File[]) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();
  const [names, setNames] = useState<string[]>([]);
  const caption = names.length === 0 ? "Choose file" : names.length === 1 ? names[0] : `${names.length} files`;

  return (
    <span className={styles.root}>
      <input
        ref={inputRef}
        id={inputId}
        className={styles.native}
        type="file"
        accept={accept}
        multiple={multiple}
        disabled={disabled}
        tabIndex={-1}
        onChange={(event) => {
          const files = Array.from(event.target.files ?? []);
          setNames(files.map((file) => file.name));
          onFiles(files);
          event.target.value = "";
        }}
      />
      <button
        type="button"
        className={styles.trigger}
        disabled={disabled}
        aria-controls={inputId}
        onClick={() => inputRef.current?.click()}
      >
        <Icon name="image" size={16} />
        <span className={styles.caption}>{caption}</span>
      </button>
    </span>
  );
}
