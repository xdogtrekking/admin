"use client";

import { useEffect, useId, useState } from "react";
import Link from "next/link";
import { DayPicker } from "@/components/DayPicker";
import { Icon } from "@/components/Icon";
import type { IconName } from "@/components/icons";
import { useAuth } from "@/components/AuthProvider";
import { Shimmer } from "@/components/Shimmer";
import { StaffShell, useStaffGate } from "@/components/StaffShell";
import { MODULES } from "@/config/modules";
import { isRiderRole } from "@/lib/staffAccess";
import { dayHeading, shiftIso, todayIso } from "@/lib/deskDate";
import styles from "./page.module.css";

const moduleIcons: Record<string, IconName> = {
  customers: "user",
  orders: "receipt",
  products: "shop",
  analytics: "bar-chart",
  roles: "shield",
};

export default function DashboardPage() {
  return (
    <StaffShell title="Dashboard">
      <DashboardDesk />
    </StaffShell>
  );
}

function DashboardDesk() {
  const { user } = useAuth();
  const gate = useStaffGate();
  const [day, setDay] = useState(todayIso);
  const [role, setRole] = useState<string | null>(null);
  const rider = isRiderRole(role);

  useEffect(() => {
    if (gate !== "ready" || !user) return;
    let cancelled = false;
    void user.getIdTokenResult().then(
      (token) => {
        if (cancelled) return;
        setRole(typeof token.claims.role === "string" ? token.claims.role : "");
      },
      () => {
        if (!cancelled) setRole("");
      },
    );
    return () => {
      cancelled = true;
    };
  }, [gate, user]);

  const dateLabelId = useId();
  const heading = day ? dayHeading(day) : "Today";

  function move(days: number) {
    setDay((current) => shiftIso(current ?? todayIso(), days));
  }

  return (
      <div className={styles.layout} data-solo={role !== null && rider ? "true" : "false"}>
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
              <div className={styles.dateField}>
                <span id={dateLabelId}>Date</span>
                <DayPicker labelledBy={dateLabelId} value={day} onChange={setDay} />
              </div>
            </div>
          </div>
          {role === null ? (
            <div className={styles.boards} aria-busy="true">
              <BoardHold />
              <BoardHold />
            </div>
          ) : (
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
        {role === null ? (
          <aside className={styles.rail} aria-label="Modules" aria-busy="true">
            <h2 className={styles.railTitle}>Modules</h2>
            <ul className={styles.modules}>
              {MODULES.map((module) => (
                <li key={module.id}>
                  <div className={styles.moduleHold}>
                    <Shimmer className={styles.holdIcon} />
                    <span className={styles.moduleText}>
                      <Shimmer className={styles.holdName} />
                      <Shimmer className={styles.holdHint} />
                    </span>
                    <Shimmer className={styles.holdChevron} />
                  </div>
                </li>
              ))}
            </ul>
          </aside>
        ) : !rider ? <aside className={styles.rail} aria-label="Modules">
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
  );
}

function BoardHold() {
  return (
    <section className={styles.board} aria-hidden="true">
      <div className={styles.boardHead}>
        <Shimmer className={styles.holdIcon} />
        <div className={styles.boardTitle}>
          <Shimmer className={styles.holdWord} />
          <Shimmer className={styles.holdCount} />
        </div>
      </div>
      <p className={styles.empty}>
        <Shimmer className={styles.holdSentence} />
      </p>
    </section>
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
