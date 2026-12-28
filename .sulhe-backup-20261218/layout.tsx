import { Suspense } from "react";
import { RegistryProvider } from "@/components/admin/store";

export default function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  // these pages ask to be drawn in the browser, which needs a boundary: without it `next build` stops
  return (
    <Suspense fallback={null}>
      <RegistryProvider>{children}</RegistryProvider>
    </Suspense>
  );
}
