"use client";

import { AnalyticsMetrics } from "@/components/analytics/AnalyticsMetrics";
import { UntilReady } from "@/components/StaffShell";

export default function AnalyticsPage() {
  return (
    <UntilReady>
      <AnalyticsMetrics />
    </UntilReady>
  );
}
