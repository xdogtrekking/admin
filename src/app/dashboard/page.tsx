"use client";

import { useEffect, useId, useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/Icon";
import type { IconName } from "@/components/icons";
import { useAuth } from "@/components/AuthProvider";
import { StaffShell } from "@/components/StaffShell";
import { MODULES } from "@/config/modules";
import { isRiderRole } from "@/lib/staffAccess";
import { dayHeading, isIsoDate, relativeDay, shiftIso, todayIso } from "@/lib/deskDate";
import styles from "./page.module.css";

const moduleIcons: Record<string, IconName> = {
  customers: "user",
  orders: "receipt",
  analytics: "bar-chart",
  roles: "shield",
  today: "calendar",
};

export default function DashboardPage() {
  const { user } = useAuth();
  const [day, setDay] = useState<string | null>(null);
  const [role, setRole] = useState<string | null>(null);
  const rider = isRiderRole(role);

  useEffect(() => {
    setDay((current) => current ?? todayIso());
  }, []);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    void user.getIdTokenResult().then((token) => {
      if (cancelled) return;
      setRole(typeof token.claims.role === "string" ? token.claims.role : "");
    });
    return () => {
      cancelled = true;
    };
  }, [user]);

  const heading = day ? dayHeading(day) : "Today";
  const onToday = day ? relativeDay(day) === "Today" : true;

  function move(days: number) {
    setDay((current) => shiftIso(current ?? todayIso(), days));
  }

  return (
    <StaffShell title="Dashboard">
      <div className={styles.layout} data-solo={role === null || rider ? "true" : "false"}>
        <div className={styles.work}>
          <div className={styles.toolbar}>
            <div className={styles.switcher}>
              <button type="button" className={styles.step} aria-label="Previous day" onClick={() => move(-1)}>
                <Icon name="chevron-left" size={16} />
              </button>
              <p className={styles.dayName} aria-live="polite">
                {heading}
              </p>
              <button type="button" className={styles.step} aria-label="Next day" onClick={() => move(1)}>
                <Icon name="chevron-right" size={16} />
              </button>
            </div>
            <div className={styles.picker}>
              <button
                type="button"
                className={onToday ? styles.todayOn : styles.today}
                aria-pressed={onToday}
                onClick={() => setDay(todayIso())}
              >
                Today
              </button>
              <label className={styles.dateField}>
                <span>Date</span>
                <input
                  type="date"
                  value={day ?? ""}
                  onChange={(event) => {
                    const next = event.target.value;
                    if (isIsoDate(next)) setDay(next);
                  }}
                />
              </label>
            </div>
          </div>
          {role === null ? null : (
            <div className={styles.boards}>
              <DayColumn title="Deliveries" icon="truck" count={0} empty="No deliveries on this day." />
              {rider ? (
                <DayColumn title="Returns" icon="package" count={0} empty="No returns on this day." />
              ) : (
                <DayColumn title="Pickups" icon="package" count={0} empty="No pickups on this day." />
              )}
            </div>
          )}
        </div>
        {role !== null && !rider ? <aside className={styles.rail} aria-label="Modules">
          <h2 className={styles.railTitle}>Modules</h2>
          <ul className={styles.modules}>
            {MODULES.map((module) => (
              <li key={module.id}>
                <Link href={module.path}>
                  <span className={styles.moduleIcon} aria-hidden>
                    <Icon name={moduleIcons[module.id] ?? "document"} size={18} />
                  </span>
                  <span className={styles.moduleText}>
                    <span className={styles.moduleName}>{module.name}</span>
                    <span className={styles.moduleDescription}>{module.description}</span>
                  </span>
                  <span className={styles.chevron} aria-hidden>
                    <Icon name="chevron-right" size={16} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </aside> : null}
      </div>
    </StaffShell>
  );
}

function DayColumn({
  title,
  icon,
  count,
  empty,
}: {
  title: string;
  icon: IconName;
  count: number;
  empty: string;
}) {
  const titleId = useId();
  return (
    <section className={styles.board} aria-labelledby={titleId}>
      <div className={styles.boardHead}>
        <span className={styles.boardIcon} aria-hidden>
          <Icon name={icon} size={18} />
        </span>
        <h2 id={titleId} className={styles.boardTitle}>
          {title}
          <span className={styles.count}>{count}</span>
        </h2>
      </div>
      <p className={styles.empty}>{empty}</p>
    </section>
  );
}
