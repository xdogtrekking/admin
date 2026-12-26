"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { bookingTimeLabel, bookingTimeMatches, bookingTimeOptions } from "@/lib/bookings";
import { Icon } from "@/components/Icon";
import styles from "./BookingTimePicker.module.css";

export function BookingTimePicker({
  value,
  disabled,
  labelledBy,
  onChange,
}: {
  value: string;
  disabled?: boolean;
  labelledBy: string;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(value);
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const options = bookingTimeOptions(value).filter((time) => bookingTimeMatches(time, query));

  useEffect(() => {
    if (disabled) setOpen(false);
  }, [disabled]);

  useEffect(() => {
    if (!open) return;
    function onPointer(event: PointerEvent) {
      const target = event.target;
      if (!(target instanceof Node) || !rootRef.current?.contains(target)) {
        setOpen(false);
        setQuery("");
      }
    }
    document.addEventListener("pointerdown", onPointer);
    return () => document.removeEventListener("pointerdown", onPointer);
  }, [open]);

  function close() {
    setOpen(false);
    setQuery("");
  }

  function choose(next: string) {
    close();
    if (next !== value) onChange(next);
  }

  function move(step: number) {
    if (options.length === 0) return;
    const index = Math.max(0, options.indexOf(cursor));
    const next = options[(index + step + options.length) % options.length];
    if (!next) return;
    setCursor(next);
    rootRef.current?.querySelector<HTMLButtonElement>(`[data-option="${CSS.escape(next)}"]`)?.scrollIntoView({
      block: "nearest",
    });
  }

  function onKey(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      close();
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) {
        setOpen(true);
        setCursor(value || options[0] || "");
        return;
      }
      move(event.key === "ArrowDown" ? 1 : -1);
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      if (!open) {
        setOpen(true);
        return;
      }
      const next = options.includes(cursor) ? cursor : options[0];
      if (next) choose(next);
    }
  }

  const shown = open ? query : value ? bookingTimeLabel(value) : "";

  return (
    <div ref={rootRef} className={styles.root} data-open={open ? "true" : "false"}>
      <input
        ref={inputRef}
        className={styles.input}
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-labelledby={labelledBy}
        autoComplete="off"
        inputMode="text"
        disabled={disabled}
        placeholder="Select time"
        value={shown}
        onFocus={() => {
          setOpen(true);
          setQuery("");
          setCursor(value);
        }}
        onChange={(event) => {
          setOpen(true);
          setQuery(event.target.value);
          const next = bookingTimeOptions(value).filter((time) => bookingTimeMatches(time, event.target.value));
          setCursor(next[0] || "");
        }}
        onKeyDown={onKey}
      />
      <span className={styles.chevron} aria-hidden>
        <Icon name="chevron-down" size={16} />
      </span>
      {open ? (
        <ul id={listId} className={styles.menu} role="listbox" aria-labelledby={labelledBy}>
          {options.length === 0 ? (
            <li className={styles.empty} role="none">
              No matching time
            </li>
          ) : (
            options.map((option) => {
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
                    <span>{bookingTimeLabel(option)}</span>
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
            })
          )}
        </ul>
      ) : null}
    </div>
  );
}
