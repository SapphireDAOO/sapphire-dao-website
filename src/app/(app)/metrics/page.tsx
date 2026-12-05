import { Suspense } from "react";
import MetricsIndex from "@/components/action-components/metrics/MetricsIndex";
import ProtectedPage from "@/components/ProtectedPage";

// Admins only until there's real data for a public version.
export default function MetricsPage() {
  return (
    <ProtectedPage>
      <main>
        <Suspense fallback={<div className="p-8 text-muted-foreground">Loading…</div>}>
          <MetricsIndex />
        </Suspense>
      </main>
    </ProtectedPage>
  );
}
