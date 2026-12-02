/** Access adapter: RudimentsView already gates Pozzoli Memória Rítmica behind Annual Pro. */
export function useRhythmMemoryAccess(_userId?: string) {
  return {
    hasAccess: true,
    isLoading: false,
    isChecking: false,
    isLocalTestMode: false,
    simulateBlockedInLocal: false,
    setSimulateBlockedInLocal: (_v: boolean) => {},
    refreshAccess: async (): Promise<boolean> => true,
  };
}
