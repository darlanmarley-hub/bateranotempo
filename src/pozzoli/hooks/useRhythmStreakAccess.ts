/** Access adapter: RudimentsView already gates Pozzoli Sequência Rítmica behind Annual Pro. */
export function useRhythmStreakAccess(_userId?: string) {
  return {
    hasAccess: true,
    isLoading: false,
    isChecking: false,
    refreshAccess: async (): Promise<boolean> => true,
  };
}
