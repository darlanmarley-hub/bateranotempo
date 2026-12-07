import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Activity, Zap, Settings, ListMusic, X, Repeat, BookOpen, User as UserIcon, AlertCircle, RefreshCw, WifiOff, Trophy, Target, Megaphone } from 'lucide-react';
import { MetronomeEngine, MetronomeConfig, SmartFeatures } from './lib/MetronomeEngine';
import MetronomeView from './components/MetronomeView';
import SmartFeaturesView from './components/SmartFeaturesView';
import SetlistView, { Setlist } from './components/SetlistView';
import LoopsView from './components/LoopsView';
import RudimentsView from './components/RudimentsView';
import NewsView from './components/NewsView';
import ErrorBoundary from './components/ErrorBoundary';
import ProfileView from './components/ProfileView';
import AuthScreen from './components/AuthScreen';
import ResetPasswordScreen from './components/ResetPasswordScreen';
import ChangePasswordScreen from './components/ChangePasswordScreen';
import { supabase, hasSupabaseConfig } from './lib/supabase';
import type { User } from '@supabase/supabase-js';
import { getDeviceId } from './utils/deviceId';
import { safeStorage } from './utils/safeStorage';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [requirePasswordSetup, setRequirePasswordSetup] = useState(false);
  const [isApproved, setIsApproved] = useState<boolean | null>(null);
  const [userPlan, setUserPlan] = useState<'standard' | 'pro'>('standard');
  const [proExpiresAt, setProExpiresAt] = useState<string | null>(null);
  const [unlockedFeatures, setUnlockedFeatures] = useState<string[]>([]);
  const [deviceBlocked, setDeviceBlocked] = useState(false);
  const [activeTab, setActiveTab] = useState('metronome');
  const [hideBottomNav, setHideBottomNav] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean>(navigator.onLine);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);
  const engineRef = useRef<MetronomeEngine | null>(null);
  const [isEngineReady, setIsEngineReady] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentBeat, setCurrentBeat] = useState(0);
  const [showUpdateNotice, setShowUpdateNotice] = useState(false);
  const [hasNewVersion, setHasNewVersion] = useState(false);

  // Check for new Git/deploy version via /version.json (in production)
  useEffect(() => {
    if (!import.meta.env.PROD || typeof __APP_BUILD_ID__ === 'undefined') return;
    let cancelled = false;

    const checkForUpdates = async () => {
      try {
        const res = await fetch(`/version.json?t=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled && data?.buildId && data.buildId !== __APP_BUILD_ID__) {
          setHasNewVersion(true);
          setShowUpdateNotice(true);
        }
      } catch {
        // Ignore offline/network errors
      }
    };

    checkForUpdates();
    const intervalId = window.setInterval(checkForUpdates, 3 * 60 * 1000);
    const onFocus = () => checkForUpdates();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') checkForUpdates();
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  // Check 7 days since last Recarregar App / visit
  useEffect(() => {
    try {
      const lastVisitStr = safeStorage.getItem('batera_last_visit');
      const now = Date.now();
      const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

      if (!lastVisitStr) {
        setShowUpdateNotice(true);
      } else {
        const lastVisit = parseInt(lastVisitStr, 10);
        if (isNaN(lastVisit) || (now - lastVisit >= SEVEN_DAYS_MS)) {
          setShowUpdateNotice(true);
        }
      }
    } catch (e) {
      console.warn('Error reading last visit:', e);
    }
  }, []);

  const handleCloseNotice = () => {
    setShowUpdateNotice(false);
  };

  const handleGoToProfileReload = () => {
    setShowUpdateNotice(false);
    setActiveTab('profile');
  };

  const handleReloadNow = async () => {
    try {
      safeStorage.setItem('batera_last_visit', Date.now().toString());
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg) await reg.update();
      }
    } catch (e) { }
    window.location.reload();
  };

  const handleLogout = useCallback(async () => {
    try {
      safeStorage.removeItem('batera_offline_auth');
      safeStorage.removeItem('batera_last_visit');

      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          const keysToRemove: string[] = [];
          for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            if (key && (key.startsWith('sb-') || key.includes('auth') || key.includes('token'))) {
              keysToRemove.push(key);
            }
          }
          keysToRemove.forEach(k => localStorage.removeItem(k));
        }
        if (typeof window !== 'undefined' && window.sessionStorage) {
          sessionStorage.clear();
        }
      } catch (e) { }
    } catch (e) {
      console.error('Error clearing storage on logout:', e);
    }

    setUser(null);
    setIsApproved(null);
    setUserPlan('standard');
    setProExpiresAt(null);
    setUnlockedFeatures([]);
    setDeviceBlocked(false);

    try {
      if (hasSupabaseConfig) {
        await Promise.race([
          supabase.auth.signOut({ scope: 'local' }),
          new Promise(resolve => setTimeout(resolve, 1000))
        ]);
      }
    } catch (e) {
      console.warn('SignOut error ignored:', e);
    }
  }, []);

  const handleEnterOfflineMode = useCallback(() => {
    const offlineUser = {
      id: 'offline-user',
      email: 'estudos.offline@bateranotempo.app',
      app_metadata: {},
      user_metadata: { name: 'Baterista Offline' },
      aud: 'authenticated',
      created_at: new Date().toISOString()
    } as User;

    setUser(offlineUser);
    setIsApproved(true);
    setDeviceBlocked(false);
    safeStorage.setItem('batera_offline_auth', JSON.stringify({ user: offlineUser, isApproved: true, deviceBlocked: false, userPlan: 'standard', proExpiresAt: null, unlockedFeatures: [] }));
  }, []);

  // Helper to restore cached plan/features and validate pro_expires_at
  const applyCachedPlanAndFeatures = useCallback((parsed: any) => {
    const expiry: string | null = parsed?.proExpiresAt || null;
    const isExpired = expiry ? new Date(expiry).getTime() <= Date.now() : false;
    const activePlan: 'standard' | 'pro' = parsed?.userPlan === 'pro' && !isExpired ? 'pro' : 'standard';
    const features: string[] = Array.isArray(parsed?.unlockedFeatures)
      ? (isExpired ? parsed.unlockedFeatures.filter((f: string) => f !== 'inward' && f !== 'score_creator') : parsed.unlockedFeatures)
      : [];
    setUserPlan(activePlan);
    setProExpiresAt(isExpired ? null : expiry);
    setUnlockedFeatures(features);
    return { activePlan, proExpiresAt: isExpired ? null : expiry, features };
  }, []);

  // Authentication check
  useEffect(() => {
    if (!hasSupabaseConfig) {
      setAuthLoading(false);
      return;
    }

    // Safety timeout: Never let auth loading stay true for more than 2.5 seconds
    const authTimeout = setTimeout(() => {
      setAuthLoading(false);
    }, 2500);

    // Check URL hash for invite/recovery flow
    const hash = window.location.hash;
    if (hash.includes('type=invite') || hash.includes('type=recovery')) {
      setRequirePasswordSetup(true);
      // Remove hash to prevent triggering again on reload
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }

    supabase.auth.getSession().then(({ data: { session }, error }) => {
      clearTimeout(authTimeout);
      if (session?.user) {
        setUser(session.user);
        setIsApproved(true);
        setDeviceBlocked(false);
        const cachedAuthStr = safeStorage.getItem('batera_offline_auth');
        let cachedState = { activePlan: 'standard' as 'standard' | 'pro', proExpiresAt: null as string | null, features: [] as string[] };
        if (cachedAuthStr) {
          try {
            const parsed = JSON.parse(cachedAuthStr);
            cachedState = applyCachedPlanAndFeatures(parsed);
          } catch (e) { }
        } else {
          setUserPlan('standard');
          setProExpiresAt(null);
          setUnlockedFeatures([]);
        }
        safeStorage.setItem('batera_offline_auth', JSON.stringify({
          user: session.user,
          isApproved: true,
          deviceBlocked: false,
          userPlan: cachedState.activePlan,
          proExpiresAt: cachedState.proExpiresAt,
          unlockedFeatures: cachedState.features
        }));
      } else {
        // Always check cached offline session before logging user out
        const cachedAuthStr = safeStorage.getItem('batera_offline_auth');
        if (cachedAuthStr) {
          try {
            const cached = JSON.parse(cachedAuthStr);
            if (cached?.user) {
              console.log('Restored offline authenticated session for:', cached.user.email);
              setUser(cached.user);
              setIsApproved(cached.isApproved ?? true);
              setDeviceBlocked(cached.deviceBlocked ?? false);
              applyCachedPlanAndFeatures(cached);
            } else {
              setUser(null);
            }
          } catch (e) {
            setUser(null);
          }
        } else {
          setUser(null);
        }
      }
      setAuthLoading(false);
    }).catch(() => {
      clearTimeout(authTimeout);
      const cachedAuthStr = safeStorage.getItem('batera_offline_auth');
      if (cachedAuthStr) {
        try {
          const cached = JSON.parse(cachedAuthStr);
          if (cached?.user) {
            setUser(cached.user);
            setIsApproved(true);
            setDeviceBlocked(false);
            applyCachedPlanAndFeatures(cached);
          }
        } catch (e) { }
      }
      setAuthLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (session?.user) {
        setUser(session.user);
        setIsApproved(true);
        setDeviceBlocked(false);
        if (event !== 'TOKEN_REFRESHED') {
          const cachedAuthStr = safeStorage.getItem('batera_offline_auth');
          let cachedState = { activePlan: 'standard' as 'standard' | 'pro', proExpiresAt: null as string | null, features: [] as string[] };
          if (cachedAuthStr) {
            try {
              const parsed = JSON.parse(cachedAuthStr);
              cachedState = applyCachedPlanAndFeatures(parsed);
            } catch (e) { }
          }
          safeStorage.setItem('batera_offline_auth', JSON.stringify({
            user: session.user,
            isApproved: true,
            deviceBlocked: false,
            userPlan: cachedState.activePlan,
            proExpiresAt: cachedState.proExpiresAt,
            unlockedFeatures: cachedState.features
          }));
        }
      } else if (event === 'SIGNED_OUT') {
        if (!navigator.onLine) {
          // Device is offline - do NOT disconnect user or remove cached offline auth
          const cachedAuthStr = safeStorage.getItem('batera_offline_auth');
          if (cachedAuthStr) {
            try {
              const cached = JSON.parse(cachedAuthStr);
              if (cached?.user) {
                setUser(cached.user);
                setIsApproved(true);
                setDeviceBlocked(false);
                applyCachedPlanAndFeatures(cached);
              }
            } catch (e) { }
          }
        } else {
          safeStorage.removeItem('batera_offline_auth');
          setUser(null);
          setUserPlan('standard');
          setProExpiresAt(null);
          setUnlockedFeatures([]);
        }
      } else {
        // Network or token refresh drop while offline: preserve cached user
        const cachedAuthStr = safeStorage.getItem('batera_offline_auth');
        if (cachedAuthStr) {
          try {
            const cached = JSON.parse(cachedAuthStr);
            if (cached?.user) {
              setUser(cached.user);
              setIsApproved(true);
              setDeviceBlocked(false);
              applyCachedPlanAndFeatures(cached);
            }
          } catch (e) { }
        }
      }
      if (event === 'PASSWORD_RECOVERY') {
        setRequirePasswordSetup(true);
      }
    });

    return () => {
      clearTimeout(authTimeout);
      subscription.unsubscribe();
    };
  }, [applyCachedPlanAndFeatures]);

  // Reusable callback to check user and device status
  const checkAccess = useCallback(async () => {
    if (!user || !user.email) return;

    if (!navigator.onLine) {
      setIsApproved(true);
      setDeviceBlocked(false);
      return;
    }

    try {
      const cleanEmail = user.email.trim().toLowerCase();
      let detectedPlan: 'standard' | 'pro' = 'standard';
      let detectedExpiry: string | null = null;
      let detectedFeatures: string[] = [];

      // Query customers, users_plano, user_plans and profiles in parallel
      const [{ data, error }, { data: userPlanoData }, { data: userPlansRows }, { data: profileData }] = await Promise.all([
        supabase.from("customers").select("*").ilike("email", cleanEmail),
        supabase
          .from("users_plano")
          .select("*, planos(id, nome, duracao_dias, syncpay_plano)")
          .eq("id", user.id)
          .maybeSingle(),
        supabase
          .from("user_plans")
          .select("plano_id, data_final, status")
          .eq("user_id", user.id),
        supabase
          .from("profiles")
          .select("plano, plano_expira_em")
          .eq("id", user.id)
          .maybeSingle(),
      ]);

      const nowMs = Date.now();
      let hasProFromUsersPlano = false;
      let expiryFromUsersPlano: string | null = null;

      if (userPlanoData) {
        const planoInfo = Array.isArray(userPlanoData.planos)
          ? userPlanoData.planos[0]
          : userPlanoData.planos;
        const pNome = `${planoInfo?.nome || ''} ${planoInfo?.syncpay_plano || ''}`.toLowerCase();
        const isAnnualPlano =
          (planoInfo?.duracao_dias && planoInfo.duracao_dias > 0 && planoInfo.duracao_dias <= 366) ||
          pNome.includes('anual') ||
          pNome.includes('annual') ||
          pNome.includes('premium') ||
          pNome.includes('pro');

        const dfMs = userPlanoData.data_final ? new Date(userPlanoData.data_final).getTime() : null;
        if (isAnnualPlano && (!dfMs || dfMs > nowMs)) {
          hasProFromUsersPlano = true;
          expiryFromUsersPlano = userPlanoData.data_final || null;
        } else if (dfMs && dfMs <= nowMs && !isAnnualPlano) {
          setIsApproved(false);
          return;
        }
      }

      if (Array.isArray(userPlansRows)) {
        const activeAnnualPlan = userPlansRows.find((up: any) => {
          const pId = String(up.plano_id || '').toLowerCase();
          const st = String(up.status || 'ativo').toLowerCase();
          if (st !== 'ativo' && st !== 'active' && st !== 'approved') return false;
          if (pId !== 'anual' && pId !== 'premium' && pId !== 'pro') return false;
          if (up.data_final && new Date(up.data_final).getTime() <= nowMs) return false;
          return true;
        });
        if (activeAnnualPlan) {
          hasProFromUsersPlano = true;
          if (!expiryFromUsersPlano && activeAnnualPlan.data_final) {
            expiryFromUsersPlano = activeAnnualPlan.data_final;
          }
        }
      }

      if (profileData) {
        const pName = String(profileData.plano || '').toLowerCase();
        const expMs = profileData.plano_expira_em ? new Date(profileData.plano_expira_em).getTime() : null;
        if ((pName === 'anual' || pName === 'premium' || pName === 'pro') && (!expMs || expMs > nowMs)) {
          hasProFromUsersPlano = true;
          if (!expiryFromUsersPlano && profileData.plano_expira_em) {
            expiryFromUsersPlano = profileData.plano_expira_em;
          }
        }
      }

      if (error) {
        console.error('Error verifying customer record:', error.message);
        if (hasProFromUsersPlano) {
          detectedPlan = 'pro';
          detectedExpiry = expiryFromUsersPlano;
          detectedFeatures = ['inward', 'score_creator'];
          setUserPlan('pro');
          setProExpiresAt(detectedExpiry);
          setUnlockedFeatures(detectedFeatures);
        }
        // Under database/RLS error, default to allowed so authentic users aren't locked out
        setIsApproved(true);
        setDeviceBlocked(false);
      } else if ((data && data.length > 0) || hasProFromUsersPlano) {
        const customerRows = data || [];
        // Check if any record for this customer has an active 'pro' (Anual) plan
        const activeProRecords = customerRows.filter((c: any) => {
          const p = (c.plan || '').toLowerCase().trim();
          const isProRecord = p === 'pro' || p === 'premium' || p === 'completo' || p === '87' || p === 'anual' || p === 'annual';
          if (!isProRecord) return false;
          if (c.pro_expires_at && new Date(c.pro_expires_at).getTime() <= nowMs) return false;
          return true;
        });
        const hasPro = activeProRecords.length > 0 || hasProFromUsersPlano;
        detectedExpiry =
          activeProRecords
            .map((c: any) => c.pro_expires_at)
            .filter(Boolean)
            .sort((a: string, b: string) => new Date(b).getTime() - new Date(a).getTime())[0] ||
          expiryFromUsersPlano ||
          null;
        setProExpiresAt(detectedExpiry);
        detectedPlan = hasPro ? 'pro' : 'standard';
        const featSet = new Set<string>();
        customerRows.forEach((c: any) => {
          const p = (c.plan || '').toLowerCase().trim();
          const isProRecord = p === 'pro' || p === 'premium' || p === 'completo' || p === '87' || p === 'anual' || p === 'annual';
          const isExpiredPro = isProRecord && c.pro_expires_at && new Date(c.pro_expires_at).getTime() <= nowMs;
          if (!isExpiredPro && Array.isArray(c.unlocked_features)) {
            c.unlocked_features.forEach((f: string) => featSet.add(f));
          }
        });
        if (hasPro) {
          featSet.add('inward');
          featSet.add('score_creator');
        }
        detectedFeatures = Array.from(featSet);
        setUserPlan(detectedPlan);
        setUnlockedFeatures(detectedFeatures);
        safeStorage.setItem('batera_offline_auth', JSON.stringify({ user, isApproved: true, deviceBlocked: false, userPlan: detectedPlan, proExpiresAt: detectedExpiry, unlockedFeatures: detectedFeatures }));

        // If customer record exists, block ONLY if explicitly canceled or refunded
        if (customerRows.length > 0) {
          const customer = customerRows[0];
          const status = (customer.status || '').toLowerCase().trim();
          const blockedStatuses = ['canceled', 'cancelado', 'refunded', 'reembolsado', 'refused', 'recusado', 'charged_back', 'chargeback', 'blocked', 'bloqueado'];

          if (blockedStatuses.includes(status)) {
            setIsApproved(false);
            return;
          }
        }
      }

      const deviceId = getDeviceId();

      // Fetch current user session tracking
      const { data: dbSession, error: sessionErr } = await supabase
        .from('user_sessions')
        .select('*')
        .eq('user_id', user.id)
        .maybeSingle();

      if (sessionErr) {
        console.error('Error fetching user_sessions:', sessionErr.message);
        setIsApproved(true);
        setDeviceBlocked(false);
        return;
      }

      if (!dbSession || !dbSession.device_id) {
        await supabase.from('user_sessions').upsert({
          id: dbSession?.id,
          user_id: user.id,
          device_id: deviceId,
          revoked: false
        }, { onConflict: 'user_id' });
        setIsApproved(true);
        setDeviceBlocked(false);
        safeStorage.setItem('batera_offline_auth', JSON.stringify({ user, isApproved: true, deviceBlocked: false, userPlan: detectedPlan, proExpiresAt: detectedExpiry, unlockedFeatures: detectedFeatures }));
      } else {
        if (dbSession.device_id !== deviceId || dbSession.revoked === true) {
          setDeviceBlocked(true);
          setIsApproved(false);
        } else {
          setDeviceBlocked(false);
          setIsApproved(true);
          safeStorage.setItem('batera_offline_auth', JSON.stringify({ user, isApproved: true, deviceBlocked: false, userPlan: detectedPlan, proExpiresAt: detectedExpiry, unlockedFeatures: detectedFeatures }));
        }
      }
    } catch (e) {
      console.error('Error verifying user_session:', e);
      setIsApproved(true); // default to allowed under safety fallback
      setDeviceBlocked(false);
    }
  }, [user]);

  // Check if user is an approved customer and handle device tracking using user_sessions and realtime subscription
  useEffect(() => {
    if (user) {
      checkAccess();

      // Safety timer: Never leave isApproved stuck at null for more than 2 seconds
      const approvalTimeout = setTimeout(() => {
        setIsApproved(prev => prev === null ? true : prev);
      }, 2000);

      // Realtime channel checking for changes in user_sessions table
      console.log('Starting realtime channel for user_sessions updates...');
      const channel = supabase
        .channel(`user_sessions_${user.id}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'user_sessions',
            filter: `user_id=eq.${user.id}`,
          },
          (payload) => {
            console.log('Realtime update received on user_sessions:', payload);
            const newSession = payload.new as { id?: string; user_id?: string; device_id?: string; revoked?: boolean } | null;
            const currentDeviceId = getDeviceId();

            if (!newSession) {
              // Deletion or empty payload
              setDeviceBlocked(true);
              setIsApproved(false);
              return;
            }

            if (newSession.device_id !== currentDeviceId || newSession.revoked === true) {
              setDeviceBlocked(true);
              setIsApproved(false);
            } else {
              setDeviceBlocked(false);
              setIsApproved(true);
            }
          }
        )
        .subscribe((status) => {
          console.log(`Realtime channel status: ${status}`);
        });

      return () => {
        clearTimeout(approvalTimeout);
        supabase.removeChannel(channel);
      };
    } else {
      setIsApproved(null);
    }
  }, [user, checkAccess]);

  // Check device whenever navigating back to the home tab (metronome)
  useEffect(() => {
    if (user && activeTab === 'metronome') {
      checkAccess();
    }
  }, [activeTab, user, checkAccess]);

  // Removed currentSubdivision and currentMeasure to prevent excessive re-renders

  const [config, setConfig] = useState<MetronomeConfig>({
    bpm: 120,
    beatsPerMeasure: 4,
    beatUnit: 4,
    subdivision: 1,
    accents: [0],
    volume: 0.8,
    sound: 'default',
  });

  const [smartFeatures, setSmartFeatures] = useState<SmartFeatures>({
    progressiveBpm: { enabled: false, increaseBy: 5, intervalSeconds: 120 },
    randomBpm: { enabled: false, minBpm: 80, maxBpm: 120, changeEveryMeasures: 4 },
    dropMode: { enabled: false, playMeasures: 4, muteMeasures: 4 },
    ghostMode: { enabled: false, activeBeats: [2, 4] },
    readingMode: { enabled: false, totalMeasures: 16 },
    aiAnalysis: { enabled: false },
    speedChallenge: { enabled: false },
    programmedSequence: {
      enabled: false,
      step1: { measures: 4, beatsPerMeasure: 4, sound: 'default' },
      step2: { measures: 4, beatsPerMeasure: 4, sound: 'woodblock' },
    },
  });

  const [setlists, setSetlists] = useState<Setlist[]>([]);
  const [isInitialLoad, setIsInitialLoad] = useState(true);
  const [syncEnabled, setSyncEnabled] = useState(false);
  const syncQueue = useRef<Promise<void>>(Promise.resolve());

  // Load setlists from Supabase or localStorage
  useEffect(() => {
    const loadSetlists = async () => {
      if (user && hasSupabaseConfig) {
        try {
          const { data, error } = await supabase
            .from('setlists')
            .select('*')
            .order('created_at', { ascending: true });

          if (error) throw error;

          if (data) {
            setSetlists(data.map(d => ({
              id: d.id,
              name: d.name,
              type: d.type as 'show' | 'study',
              songs: d.songs
            })));
          }
          setSyncEnabled(true);
        } catch (error) {
          console.error('Error loading setlists from Supabase:', error);
          setSetlists(getLocalSetlists());
          setSyncEnabled(false);
        }
      } else {
        setSetlists(getLocalSetlists());
        setSyncEnabled(false);
      }
      setIsInitialLoad(false);
    };

    loadSetlists();
  }, [user]);

  // Helper to get local setlists
  const generateUUID = () => {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
      return crypto.randomUUID();
    }
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
      var r = Math.random() * 16 | 0, v = c == 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
  };

  const getLocalSetlists = (): Setlist[] => {
    const saved = safeStorage.getItem('metronome_setlists');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        return parsed.map((s: Setlist) => ({ ...s, type: s.type || 'show' }));
      } catch (e) {
        console.error('Failed to parse setlists from localStorage', e);
      }
    }
    return [];
  };

  // Save setlists to localStorage and Supabase whenever they change
  useEffect(() => {
    if (isInitialLoad) return;

    safeStorage.setItem('metronome_setlists', JSON.stringify(setlists));

    // Sync to Supabase
    if (user && hasSupabaseConfig && syncEnabled) {
      syncQueue.current = syncQueue.current.then(async () => {
        try {
          // Get current setlists from Supabase to find what to delete
          const { data: currentDbSetlists } = await supabase.from('setlists').select('id');
          const dbIds = currentDbSetlists?.map(s => s.id) || [];
          const localIds = setlists.map(s => s.id);

          // Delete removed setlists
          const toDelete = dbIds.filter(id => !localIds.includes(id));
          if (toDelete.length > 0) {
            await supabase.from('setlists').delete().in('id', toDelete);
          }

          // Upsert current setlists
          for (const sl of setlists) {
            const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(sl.id);

            const payload = {
              user_id: user.id,
              name: sl.name,
              type: sl.type || 'show',
              songs: sl.songs,
              updated_at: new Date().toISOString()
            };

            if (isUuid) {
              await supabase.from('setlists').upsert({ id: sl.id, ...payload });
            } else {
              await supabase.from('setlists').insert(payload);
            }
          }
        } catch (error) {
          console.error('Error syncing to Supabase:', error);
        }
      });
    }
  }, [setlists, user, isInitialLoad]);

  // Stop metronome when changing to tabs that have their own audio
  useEffect(() => {
    if (engineRef.current && isPlaying) {
      if (activeTab === 'loops' || activeTab === 'rudiments') {
        engineRef.current.stop();
        setIsPlaying(false);
      }
    }
  }, [activeTab]);

  // Modal State
  const [isSaveModalOpen, setIsSaveModalOpen] = useState(false);
  const [saveSongName, setSaveSongName] = useState('');
  const [saveType, setSaveType] = useState<'show' | 'study'>('show');
  const [saveSetlistId, setSaveSetlistId] = useState('');
  const [newSetlistName, setNewSetlistName] = useState('');
  const [activeSongId, setActiveSongId] = useState<string | null>(null);
  const [saveSongMinutes, setSaveSongMinutes] = useState(0);
  const [saveSongSeconds, setSaveSongSeconds] = useState(0);

  useEffect(() => {
    const filteredSetlists = setlists.filter(s => (s.type || 'show') === saveType);
    if (saveSetlistId === 'new') return;

    if (filteredSetlists.length > 0 && !filteredSetlists.find(s => s.id === saveSetlistId)) {
      setSaveSetlistId(filteredSetlists[0].id);
    } else if (filteredSetlists.length === 0) {
      setSaveSetlistId('new');
    }
  }, [setlists, saveSetlistId, saveType]);

  useEffect(() => {
    if (!engineRef.current) {
      engineRef.current = new MetronomeEngine();
      engineRef.current.onBeat = (beat, sub, isMuted, measure) => {
        if (!isMuted) {
          setCurrentBeat(prev => prev !== beat ? beat : prev);
        } else {
          setCurrentBeat(prev => prev !== -1 ? -1 : prev); // Visual indicator for muted
        }
      };
      engineRef.current.onBpmChange = (newBpm) => {
        setConfig((prev) => ({ ...prev, bpm: newBpm }));
      };
      engineRef.current.onStop = () => {
        setIsPlaying(false);
      };
      setIsEngineReady(true);
    }

    return () => {
      if (engineRef.current) {
        engineRef.current.stop();
      }
    };
  }, []);

  const handleSaveToSetlist = () => {
    if (!saveSongName.trim()) return;

    let targetSetlistId = saveSetlistId;

    // If "new" is selected, create a new setlist first
    if (saveSetlistId === 'new') {
      if (!newSetlistName.trim()) return;
      const newSetlist: Setlist = {
        id: generateUUID(),
        name: newSetlistName,
        type: saveType,
        songs: []
      };
      targetSetlistId = newSetlist.id;
      setSetlists(prev => [...prev, newSetlist]);
    }

    const totalSeconds = (saveSongMinutes * 60) + saveSongSeconds;

    const newSong = {
      id: generateUUID(),
      name: saveSongName,
      bpm: config.bpm,
      beatsPerMeasure: config.beatsPerMeasure,
      beatUnit: config.beatUnit,
      subdivision: config.subdivision,
      accents: config.accents || [0],
      timerSeconds: totalSeconds > 0 ? totalSeconds : undefined
    };

    setSetlists(prev => prev.map(s => {
      if (s.id === targetSetlistId) {
        return { ...s, songs: [...s.songs, newSong] };
      }
      return s;
    }));

    setIsSaveModalOpen(false);
    setSaveSongName('');
    setNewSetlistName('');
    setSaveSongMinutes(0);
    setSaveSongSeconds(0);
    setSaveSetlistId(targetSetlistId);
  };

  const tabs = [
    { id: 'metronome', icon: <Activity size={24} />, label: 'Metrônomo' },
    { id: 'setlists', icon: <ListMusic size={24} />, label: 'Setlist' },
    { id: 'loops', icon: <Repeat size={24} />, label: 'Áudios' },
    { id: 'rudiments', icon: <BookOpen size={24} />, label: 'Estudos' },
    { id: 'smart', icon: <Zap size={24} />, label: 'Smart' },
    { id: 'news', icon: <Megaphone size={24} />, label: 'News' },
    { id: 'profile', icon: <UserIcon size={24} />, label: 'Perfil' },
  ];

  const activeSong = setlists.flatMap(s => s.songs).find(s => s.id === activeSongId);
  const activeSongName = activeSong ? activeSong.name : null;

  if (typeof window !== 'undefined' && window.location.pathname === '/change-password') {
    return <ChangePasswordScreen />;
  }

  if (authLoading || (user && isApproved === null)) {
    return (
      <div className="min-h-[100dvh] bg-black flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-yellow-500"></div>
      </div>
    );
  }

  if (user && deviceBlocked) {
    const handleForceLogin = async () => {
      try {
        const deviceId = getDeviceId();
        if (!deviceId) return;

        const { data: dbSession } = await supabase
          .from('user_sessions')
          .select('*')
          .eq('user_id', user.id)
          .maybeSingle();

        await supabase.from('user_sessions').upsert({
          id: dbSession?.id,
          user_id: user.id,
          device_id: deviceId,
          revoked: false
        }, { onConflict: 'user_id' });

        setDeviceBlocked(false);
        setIsApproved(true);
      } catch (err) {
        console.error("Error forcing login:", err);
      }
    };

    return (
      <div className="min-h-[100dvh] bg-black flex flex-col items-center justify-center p-6 text-center relative overflow-hidden">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-red-500/20 rounded-full blur-[120px] pointer-events-none"></div>
        <div className="w-20 h-20 bg-red-500/20 rounded-full flex items-center justify-center mb-6 z-10">
          <AlertCircle size={40} className="text-red-500" />
        </div>
        <h1 className="text-3xl font-black text-white mb-4 z-10 tracking-tight">Acesso Bloqueado</h1>
        <p className="text-zinc-400 mb-8 max-w-sm z-10">
          Essa conta já está sendo usada em outro dispositivo.
        </p>
        <div className="flex flex-col space-y-4 w-full max-w-xs z-10">
          <button
            onClick={handleForceLogin}
            className="bg-yellow-500 hover:bg-yellow-400 text-black font-bold py-3 px-8 rounded-xl transition-colors"
          >
            Deslogar de outros dispositivos
          </button>
          <button
            onClick={handleLogout}
            className="bg-zinc-800 hover:bg-zinc-700 text-white font-bold py-3 px-8 rounded-xl transition-colors"
          >
            Sair da Conta
          </button>
        </div>
      </div>
    );
  }

  if (user && isApproved === false) {
    return (
      <div className="min-h-[100dvh] bg-black flex flex-col items-center justify-center p-6 text-center relative overflow-hidden">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-red-500/20 rounded-full blur-[120px] pointer-events-none"></div>
        <div className="w-20 h-20 bg-red-500/20 rounded-full flex items-center justify-center mb-6 z-10">
          <AlertCircle size={40} className="text-red-500" />
        </div>
        <h1 className="text-3xl font-black text-white mb-4 z-10 tracking-tight">Acesso Negado</h1>
        <p className="text-zinc-400 mb-8 max-w-sm z-10">
          Sua conta não possui uma assinatura ativa ou o pagamento ainda não foi aprovado.
        </p>
        <button
          onClick={handleLogout}
          className="bg-zinc-800 hover:bg-zinc-700 text-white font-bold py-3 px-8 rounded-xl transition-colors z-10"
        >
          Sair da Conta
        </button>
      </div>
    );
  }

  if (requirePasswordSetup) {
    return <ResetPasswordScreen onComplete={() => setRequirePasswordSetup(false)} />;
  }

  if (!user) {
    if (!navigator.onLine || !isOnline) {
      handleEnterOfflineMode();
      return (
        <div className="min-h-[100dvh] bg-black flex items-center justify-center">
          <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-yellow-500"></div>
        </div>
      );
    }
    return <AuthScreen />;
  }

  return (
    <div className="flex flex-col h-[100dvh] bg-black text-white font-sans overflow-hidden">
      {!isOnline && (
        <div className="bg-amber-500 text-black text-xs font-black px-4 py-2 text-center flex items-center justify-center space-x-2 shrink-0 z-50 shadow-lg border-b border-amber-600">
          <WifiOff size={16} />
          <span>Modo Offline — Reproduzindo dados e áudios salvos localmente</span>
        </div>
      )}
      {/* Main Content Area */}
      <div className="flex-1 overflow-hidden relative">
        {activeTab === 'metronome' && engineRef.current && (
          <MetronomeView
            engine={engineRef.current}
            config={config}
            setConfig={(newConfig) => {
              setConfig(newConfig);
              setActiveSongId(null); // Clear active song when manually changed
            }}
            isPlaying={isPlaying}
            setIsPlaying={setIsPlaying}
            currentBeat={currentBeat}
            onSaveClick={() => setIsSaveModalOpen(true)}
            activeSongName={activeSongName}
          />
        )}
        {activeTab === 'smart' && engineRef.current && (
          <SmartFeaturesView
            engine={engineRef.current}
            smartFeatures={smartFeatures}
            setSmartFeatures={setSmartFeatures}
            isPlaying={isPlaying}
            setIsPlaying={setIsPlaying}
          />
        )}
        {activeTab === 'setlists' && engineRef.current && (
          <SetlistView
            engine={engineRef.current}
            config={config}
            setConfig={setConfig}
            setTab={setActiveTab}
            setlists={setlists}
            setSetlists={setSetlists}
            onPlaySong={(song) => setActiveSongId(song.id)}
            isPlaying={isPlaying}
            setIsPlaying={setIsPlaying}
            activeSongId={activeSongId}
          />
        )}
        {activeTab === 'loops' && (
          <LoopsView />
        )}
        {activeTab === 'rudiments' && (
          <ErrorBoundary fallbackTitle="Erro ao carregar a sessão de Estudos">
            <RudimentsView
              engine={engineRef.current}
              config={config}
              setConfig={setConfig}
              isMetronomePlaying={isPlaying}
              setIsMetronomePlaying={setIsPlaying}
              userPlan={userPlan}
              unlockedFeatures={unlockedFeatures}
              userEmail={user.email}
              onHideBottomNavChange={setHideBottomNav}
            />
          </ErrorBoundary>
        )}

        {activeTab === 'news' && (
          <NewsView />
        )}

        {activeTab === 'profile' && (
          <ProfileView onLogout={handleLogout} userPlan={userPlan} proExpiresAt={proExpiresAt} userEmail={user.email} />
        )}
      </div>

      {/* Bottom Navigation */}
      <div className="fixed bottom-0 left-0 right-0 bg-zinc-950/85 backdrop-blur-xl border-t border-zinc-900 pb-safe z-40">
        <div id="bottom-nav-slot" />
        {!(activeTab === 'rudiments' && hideBottomNav) && (
          <div className="flex justify-start sm:justify-around items-center h-20 px-2 sm:px-4 gap-1 overflow-x-auto">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`shrink-0 flex flex-col items-center justify-center w-16 sm:w-20 h-16 rounded-2xl transition-all ${activeTab === tab.id
                  ? 'text-yellow-500 bg-yellow-500/10'
                  : 'text-zinc-500 hover:text-zinc-300 hover:bg-zinc-900'
                  }`}
              >
                {tab.icon}
                <span className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider mt-1">{tab.label}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Save Modal */}
      {isSaveModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-zinc-900 border border-zinc-800 rounded-3xl w-full max-w-md p-6 shadow-2xl">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-black text-white">Salvar</h3>
              <button onClick={() => setIsSaveModalOpen(false)} className="text-zinc-500 hover:text-white transition-colors">
                <X size={24} />
              </button>
            </div>

            <div className="space-y-4">
              <div className="flex bg-zinc-950 rounded-xl p-1 border border-zinc-800">
                <button
                  onClick={() => setSaveType('show')}
                  className={`flex-1 py-2 text-sm font-bold rounded-lg transition-colors ${saveType === 'show' ? 'bg-yellow-500 text-black' : 'text-zinc-400 hover:text-white'}`}
                >
                  Shows
                </button>
                <button
                  onClick={() => setSaveType('study')}
                  className={`flex-1 py-2 text-sm font-bold rounded-lg transition-colors ${saveType === 'study' ? 'bg-yellow-500 text-black' : 'text-zinc-400 hover:text-white'}`}
                >
                  Estudos
                </button>
              </div>

              <div>
                <label className="text-zinc-500 text-xs uppercase font-bold tracking-wider mb-2 block">Nome da Música / Exercício</label>
                <input
                  autoFocus
                  type="text"
                  value={saveSongName}
                  onChange={e => setSaveSongName(e.target.value)}
                  placeholder={saveType === 'show' ? "Ex: Música 1" : "Ex: Aquecimento 1"}
                  className="w-full bg-zinc-950 text-white rounded-xl px-4 py-3 border border-zinc-800 focus:border-yellow-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-zinc-500 text-xs uppercase font-bold tracking-wider mb-2 block">Salvar em qual {saveType === 'show' ? 'Setlist' : 'Estudo'} (Pasta)?</label>
                <select
                  value={saveSetlistId}
                  onChange={e => setSaveSetlistId(e.target.value)}
                  className="w-full bg-zinc-950 text-white rounded-xl px-4 py-3 border border-zinc-800 focus:border-yellow-500 focus:outline-none appearance-none"
                >
                  {setlists.filter(s => (s.type || 'show') === saveType).map(s => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                  <option value="new">+ Criar Novo {saveType === 'show' ? 'Setlist' : 'Estudo'}</option>
                </select>
              </div>

              {saveSetlistId === 'new' && (
                <div>
                  <label className="text-zinc-500 text-xs uppercase font-bold tracking-wider mb-2 block">Nome do Novo {saveType === 'show' ? 'Setlist' : 'Estudo'}</label>
                  <input
                    type="text"
                    value={newSetlistName}
                    onChange={e => setNewSetlistName(e.target.value)}
                    placeholder={saveType === 'show' ? "Ex: Show de Sábado" : "Ex: Rotina Diária"}
                    className="w-full bg-zinc-950 text-white rounded-xl px-4 py-3 border border-zinc-800 focus:border-yellow-500 focus:outline-none"
                  />
                </div>
              )}

              <div className="bg-zinc-950 p-3 rounded-xl border border-zinc-800 space-y-2">
                <span className="text-zinc-400 text-xs font-bold uppercase tracking-wider block">Duração do Metrônomo:</span>
                <div className="flex items-center space-x-4">
                  <div className="flex-1 flex items-center space-x-2">
                    <input
                      type="number"
                      value={saveSongMinutes === 0 ? '' : saveSongMinutes}
                      onChange={(e) => setSaveSongMinutes(Math.max(0, Number(e.target.value)))}
                      placeholder="0"
                      className="w-full bg-zinc-900 text-yellow-400 font-mono font-bold text-center rounded-lg py-2 border border-zinc-800 focus:border-yellow-500 focus:outline-none text-sm"
                      min="0"
                    />
                    <span className="text-zinc-500 text-xs">min</span>
                  </div>
                  <div className="flex-1 flex items-center space-x-2">
                    <input
                      type="number"
                      value={saveSongSeconds === 0 ? '' : saveSongSeconds}
                      onChange={(e) => setSaveSongSeconds(Math.max(0, Math.min(59, Number(e.target.value))))}
                      placeholder="0"
                      className="w-full bg-zinc-900 text-yellow-400 font-mono font-bold text-center rounded-lg py-2 border border-zinc-800 focus:border-yellow-500 focus:outline-none text-sm"
                      min="0"
                      max="59"
                    />
                    <span className="text-zinc-500 text-xs">seg</span>
                  </div>
                </div>
                <p className="text-zinc-600 text-[10px] italic">Deixe em 0 para tocar sem limite de tempo.</p>
              </div>

              <div className="flex items-center justify-between bg-zinc-950 p-4 rounded-xl border border-zinc-800 mt-2">
                <span className="text-zinc-400 text-sm">Andamento Atual:</span>
                <span className="text-yellow-400 font-mono font-bold text-lg">{config.bpm} BPM • {config.beatsPerMeasure}/{config.beatUnit || 4}</span>
              </div>

              <button
                onClick={handleSaveToSetlist}
                disabled={!saveSongName.trim() || (saveSetlistId === 'new' && !newSetlistName.trim())}
                className="w-full py-4 rounded-xl font-bold bg-yellow-500 text-black hover:bg-yellow-400 transition-colors disabled:opacity-50 disabled:cursor-not-allowed mt-4"
              >
                Salvar Música
              </button>
            </div>
          </div>
        </div>
      )}

      {/* UPDATE REMINDER / NEW DEPLOY MODAL */}
      {showUpdateNotice && (hasNewVersion || activeTab === 'metronome') && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-fade-in">
          <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 sm:p-8 max-w-sm w-full text-center shadow-2xl shadow-yellow-500/10 relative overflow-hidden flex flex-col items-center">
            <button
              onClick={handleCloseNotice}
              className="absolute top-4 right-4 text-zinc-500 hover:text-white p-2 rounded-full hover:bg-zinc-800 transition-colors"
              title="Fechar"
            >
              <X size={20} />
            </button>

            <div className="w-16 h-16 rounded-full bg-yellow-500/10 border border-yellow-500/20 flex items-center justify-center text-yellow-500 mb-4 shadow-lg">
              <RefreshCw size={28} />
            </div>

            <h3 className="text-xl font-bold text-white mb-2">
              {hasNewVersion ? 'Nova Atualização Disponível!' : 'Aviso de Atualização'}
            </h3>

            <p className="text-zinc-300 text-sm leading-relaxed mb-6 font-medium">
              {hasNewVersion ? (
                <>
                  Uma nova versão do <strong className="text-yellow-400">Batera no Tempo</strong> acabou de ser lançada. Atualize agora para receber as novidades!
                </>
              ) : (
                <>
                  Atualize sempre seu app, no menu <strong className="text-yellow-400">Perfil/Recarregar App</strong>
                </>
              )}
            </p>

            <div className="w-full space-y-2.5">
              <button
                onClick={handleReloadNow}
                className="w-full bg-yellow-500 hover:bg-yellow-400 text-black font-bold py-3.5 px-6 rounded-xl transition-all shadow-lg active:scale-95 text-sm flex items-center justify-center space-x-2"
              >
                <RefreshCw size={18} />
                <span>Recarregar App Agora</span>
              </button>

              <button
                onClick={handleGoToProfileReload}
                className="w-full bg-zinc-800 hover:bg-zinc-700 text-white font-bold py-3 px-6 rounded-xl transition-all text-xs"
              >
                Ir para Perfil
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
