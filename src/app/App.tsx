import { lazy, Suspense } from 'react';
import { LabProvider } from './store';
import { useRoute } from './router';
import { LandingPage } from '../features/landing/LandingPage';

// The simulation experience is split from the landing bundle.
const ProfilePage = lazy(() => import('../features/profile/ProfilePage'));
const ExplorerPage = lazy(() => import('../features/explorer/ExplorerPage'));
const RetrospectivePage = lazy(() => import('../features/retrospective/RetrospectivePage'));

export function App() {
  const route = useRoute();
  return (
    <LabProvider>
      {route === '/' && <LandingPage />}
      <Suspense fallback={null}>
        {route === '/profile' && <ProfilePage />}
        {route === '/simulation' && <ExplorerPage />}
        {route === '/retrospective' && <RetrospectivePage />}
      </Suspense>
    </LabProvider>
  );
}
