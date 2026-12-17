"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { Icon } from "./Icon";
import styles from "./OptionMenu.module.css";

export function OptionMenu({
  value,
  options,
  disabled,
  labelledBy,
  onChange,
}: {
  value: string;
  options: readonly string[];
  disabled?: boolean;
  labelledBy: string;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(value);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listId = useId();

  useEffect(() => {
    if (disabled) setOpen(false);
  }, [disabled]);

  useEffect(() => {
    if (!open) return;
    setCursor(value);
    rootRef.current?.querySelector<HTMLButtonElement>(`[data-option="${CSS.escape(value)}"]`)?.focus();
    function onPointer(event: PointerEvent) {
      const target = event.target;
      if (!(target instanceof Node) || !rootRef.current?.contains(target)) setOpen(false);
    }
    document.addEventListener("pointerdown", onPointer);
    return () => document.removeEventListener("pointerdown", onPointer);
  }, [open, value]);

  function close(focusTrigger: boolean) {
    setOpen(false);
    if (focusTrigger) triggerRef.current?.focus();
  }

  function choose(next: string) {
    close(true);
    if (next !== value) onChange(next);
  }

  function onListKey(event: KeyboardEvent<HTMLUListElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      close(true);
      return;
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const index = Math.max(0, options.indexOf(cursor));
    const step = event.key === "ArrowDown" ? 1 : -1;
    const next = options[(index + step + options.length) % options.length];
    if (!next) return;
    setCursor(next);
    rootRef.current?.querySelector<HTMLButtonElement>(`[data-option="${CSS.escape(next)}"]`)?.focus();
  }

  return (
    <div ref={rootRef} className={styles.root} data-open={open ? "true" : "false"}>
      <button
        ref={triggerRef}
        type="button"
        className={styles.trigger}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-labelledby={labelledBy}
        onClick={() => setOpen((current) => !current)}
      >
        <span>{value}</span>
        <span className={styles.chevron} aria-hidden>
          <Icon name="chevron-down" size={16} />
        </span>
      </button>
      {open ? (
        <ul id={listId} className={styles.menu} role="listbox" aria-labelledby={labelledBy} onKeyDown={onListKey}>
          {options.map((option) => {
            const selected = option === value;
            return (
              <li key={option} role="none">
                <button
                  type="button"
                  role="option"
                  data-option={option}
                  className={styles.option}
                  aria-selected={selected}
                  data-current={option === cursor ? "true" : "false"}
                  onMouseEnter={() => setCursor(option)}
                  onClick={() => choose(option)}
                >
                  <span>{option}</span>
                  {selected ? (
                    <span className={styles.check}>
                      <Icon name="check" size={16} />
                    </span>
                  ) : (
                    <span className={styles.check} aria-hidden />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
