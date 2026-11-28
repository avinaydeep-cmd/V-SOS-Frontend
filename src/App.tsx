import React, { useEffect, useState } from 'react';
import { ThemeProvider } from './context/ThemeContext';
import { AppStateProvider, useAppState } from './context/AppStateContext';
import { nativeBridge } from './services/nativeBridge';
import { SplashScreen } from './components/auth/SplashScreen';
import { LoginScreen } from './components/auth/LoginScreen';
import { MobileSkeletonScreen } from './components/mobile/SkeletonAndStates';
import { RiderApp } from './roles/rider/RiderApp';
import { GarageApp } from './roles/garage/GarageApp';
import { ManagerApp } from './roles/manager/ManagerApp';
import { SupervisorApp } from './roles/supervisor/SupervisorApp';
import { AdminApp } from './roles/admin/AdminApp';

const AppRouter: React.FC = () => {
  const { authUser, authLoading } = useAppState();
  const [splashDone, setSplashDone] = useState(false);

  useEffect(() => {
    nativeBridge.hideSplashScreen();
  }, []);

  useEffect(() => {
    return nativeBridge.registerBackButton(() => {
      if (window.scrollY > 120) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return true;
      }
      return false;
    });
  }, []);

  if (!splashDone) {
    return <SplashScreen onFinish={() => setSplashDone(true)} />;
  }

  if (authLoading) {
    return <MobileSkeletonScreen />;
  }

  if (!authUser) {
    return <LoginScreen />;
  }

  // Strictly route from server-verified authenticated role
  switch (authUser.role) {
    case 'rider':
      return <RiderApp />;
    case 'garage':
      return <GarageApp />;
    case 'manager':
      return <ManagerApp />;
    case 'supervisor':
      return <SupervisorApp />;
    case 'admin':
      return <AdminApp />;
    default:
      return <LoginScreen />;
  }
};

export default function App() {
  return (
    <ThemeProvider>
      <AppStateProvider>
        <AppRouter />
      </AppStateProvider>
    </ThemeProvider>
  );
}
