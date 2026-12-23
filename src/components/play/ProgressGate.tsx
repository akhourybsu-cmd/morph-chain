import type { ReactNode } from "react";
import { useLocation } from "react-router-dom";

// The homepage is read-only; game screens must still wait for saved progress.
export function ProgressGate({ restoring, children }: { restoring: boolean; children: ReactNode }) {
  const { pathname } = useLocation();
  return restoring && pathname !== "/"
    ? <div className="loading" role="status">Restoring your games…</div>
    : <>{children}</>;
}