import { QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type PropsWithChildren } from "react";
import { AppThemeProvider } from "../theme/AppTheme";
import { startLogMutationRecovery } from "../../features/logging/recovery/logMutationRecovery";
import type { NutritionRuntime } from "../../runtime/NutritionRuntime";
import { NutritionRuntimeProvider } from "../../runtime/NutritionRuntimeContext";

function LogMutationRecoveryBootstrap({ runtime }: { runtime: NutritionRuntime }) {
  const client = useQueryClient();
  useEffect(() => startLogMutationRecovery(client, {
    authority: runtime.authority,
    dailyLogs: runtime.dailyLogs,
  }), [client, runtime.authority, runtime.dailyLogs]);
  return null;
}

/**
 * Data comes from on-device SQLite and every mutation hook invalidates the
 * queries it affects, so a short freshness window avoids re-reading unchanged
 * data on every screen visit. Local reads rarely fail transiently, so retry once.
 */
export const QUERY_CLIENT_DEFAULTS = {
  queries: { staleTime: 30_000, retry: 1 },
} as const;

function AuthorityScopedProviders({
  children,
  runtime,
}: PropsWithChildren<{ runtime: NutritionRuntime }>) {
  const [queryClient] = useState(() => new QueryClient({ defaultOptions: QUERY_CLIENT_DEFAULTS }));
  useEffect(() => () => queryClient.clear(), [queryClient]);
  return (
    <NutritionRuntimeProvider runtime={runtime}>
      <QueryClientProvider client={queryClient}>
        <LogMutationRecoveryBootstrap runtime={runtime} />
        <AppThemeProvider>{children}</AppThemeProvider>
      </QueryClientProvider>
    </NutritionRuntimeProvider>
  );
}

export function AppProviders({
  children,
  runtime,
}: PropsWithChildren<{ runtime: NutritionRuntime }>) {
  const authorityKey = `${runtime.authority.kind}:${runtime.authority.recoveryScope}`;
  return (
    <AuthorityScopedProviders key={authorityKey} runtime={runtime}>
      {children}
    </AuthorityScopedProviders>
  );
}
