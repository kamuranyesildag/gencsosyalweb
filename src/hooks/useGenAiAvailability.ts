import { useEffect, useState } from "react";
import { useAuthStore } from "../context/useAuth";
import {
  getCachedGenAiConfig,
  type GenAiPublicConfig,
} from "../lib/genaiApi";

export interface GenAiAvailabilityState {
  config: GenAiPublicConfig | null;
  loading: boolean;
  /** Whether inline Genç AI triggers should be shown in editors */
  isVisible: boolean;
  /** Whether backend provider & admin status allow live generation right now */
  isOperational: boolean;
  maintenanceMessage: string | null;
  huwen11Available: boolean;
  huwen19Available: boolean;
}

export function useGenAiAvailability(): GenAiAvailabilityState {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const [config, setConfig] = useState<GenAiPublicConfig | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [failed, setFailed] = useState<boolean>(false);

  useEffect(() => {
    if (!isAuthenticated) {
      setConfig(null);
      setLoading(false);
      setFailed(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setFailed(false);

    getCachedGenAiConfig()
      .then((data) => {
        if (!cancelled) {
          setConfig(data);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setFailed(true);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated]);

  if (!isAuthenticated || failed) {
    return {
      config: null,
      loading: false,
      isVisible: false,
      isOperational: false,
      maintenanceMessage: null,
      huwen11Available: false,
      huwen19Available: false,
    };
  }

  // Hide gracefully when admin explicitly disabled Genç AI
  const isDisabled = config?.status === "disabled";
  const fastProfile = config?.profiles.find((p) => p.id === "fast");
  const advancedProfile = config?.profiles.find((p) => p.id === "advanced");

  return {
    config,
    loading,
    isVisible: !isDisabled,
    isOperational: Boolean(config?.isOperational),
    maintenanceMessage: config?.maintenanceMessage || null,
    huwen11Available: fastProfile ? fastProfile.available : true,
    huwen19Available: advancedProfile ? advancedProfile.available : true,
  };
}
