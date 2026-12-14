import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  ReactNode,
  useCallback,
} from 'react';
import { Alert } from 'react-native';
import { TeacherPaymentConfig } from '@/types/fee';
import { feesService } from '@/services/teacher/fees.service';

interface TeacherPreferencesContextValue {
  isFeeStatusEnabled: boolean;
  isLoadingPreferences: boolean;
  isSavingFeeStatus: boolean;
  paymentConfig: TeacherPaymentConfig | null;
  setFeeStatusEnabled: (enabled: boolean) => Promise<void>;
  toggleFeeStatusEnabled: () => Promise<void>;
  updatePaymentConfig: (config: TeacherPaymentConfig) => Promise<void>;
  refreshPreferences: () => Promise<void>;
}

const TeacherPreferencesContext = createContext<
  TeacherPreferencesContextValue | undefined
>(undefined);

export function TeacherPreferencesProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [isFeeStatusEnabled, setIsFeeStatusEnabledState] = useState<boolean>(false);
  const [paymentConfig, setPaymentConfig] = useState<TeacherPaymentConfig | null>(null);
  const [isLoadingPreferences, setIsLoadingPreferences] = useState<boolean>(true);
  const [isSavingFeeStatus, setIsSavingFeeStatus] = useState(false);
  const savingFeeStatus = useRef(false);

  const loadPreferences = useCallback(async () => {
    try {
      const [feeEnabled, pConfig] = await Promise.all([
        feesService.isFeeStatusEnabled(),
        feesService.getPaymentConfig(),
      ]);

      setIsFeeStatusEnabledState(feeEnabled);
      setPaymentConfig(pConfig);
    } catch (err) {
      console.warn('Failed to load teacher fee status preference:', err);
    } finally {
      setIsLoadingPreferences(false);
    }
  }, []);

  useEffect(() => {
    loadPreferences();
  }, [loadPreferences]);

  const setFeeStatusEnabled = useCallback(async (enabled: boolean) => {
    if (savingFeeStatus.current) return;
    savingFeeStatus.current = true;
    setIsSavingFeeStatus(true);
    try {
      await feesService.setFeeStatusEnabled(enabled);
      setIsFeeStatusEnabledState(enabled);
    } catch (err) {
      console.warn('Failed to persist fee status preference:', err);
      Alert.alert('Could not save fee status', 'Please try changing the setting again.');
    } finally {
      savingFeeStatus.current = false;
      setIsSavingFeeStatus(false);
    }
  }, []);

  const toggleFeeStatusEnabled = useCallback(async () => {
    const nextVal = !isFeeStatusEnabled;
    await setFeeStatusEnabled(nextVal);
  }, [isFeeStatusEnabled, setFeeStatusEnabled]);

  const updatePaymentConfig = useCallback(async (config: TeacherPaymentConfig) => {
    const saved = await feesService.savePaymentConfig(config);
    setPaymentConfig(saved);
    if (saved.isEnabled) {
      setIsFeeStatusEnabledState(true);
    }
  }, []);

  return (
    <TeacherPreferencesContext.Provider
      value={{
        isFeeStatusEnabled,
        isLoadingPreferences,
        isSavingFeeStatus,
        paymentConfig,
        setFeeStatusEnabled,
        toggleFeeStatusEnabled,
        updatePaymentConfig,
        refreshPreferences: loadPreferences,
      }}
    >
      {children}
    </TeacherPreferencesContext.Provider>
  );
}

export function useTeacherPreferences(): TeacherPreferencesContextValue {
  const context = useContext(TeacherPreferencesContext);
  if (!context) {
    throw new Error(
      'useTeacherPreferences must be used within a TeacherPreferencesProvider',
    );
  }
  return context;
}

