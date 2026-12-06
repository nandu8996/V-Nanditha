import { useCallback, useEffect, useState } from 'react';
import { LanguageProvider } from './context/LanguageContext';
import { AuthProvider } from './context/AuthContext';
import type { AppPage, EmergencyRequestPublic, LocationItem, StatsData } from './types';
import { Navbar } from './components/Navbar';
import { LanguageBar } from './components/LanguageBar';
import { HomePage } from './components/HomePage';
import { FindDonorPage } from './components/FindDonorPage';
import { RegisterDonorPage } from './components/RegisterDonorPage';
import { EmergencyRequestPage } from './components/EmergencyRequestPage';
import { TrackRequestsPage } from './components/TrackRequestsPage';
import { PortalPage } from './components/PortalPage';
import { Footer } from './components/Footer';

function MainApp() {
  const [page, setPage] = useState<AppPage>('home');
  const [stats, setStats] = useState<StatsData | null>(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [locations, setLocations] = useState<LocationItem[]>([]);
  const [requests, setRequests] = useState<EmergencyRequestPublic[]>([]);

  const loadSharedData = useCallback(async () => {
    try {
      const [statsRes, reqRes] = await Promise.all([
        fetch('/api/stats'),
        fetch('/api/requests'),
      ]);
      if (statsRes.ok) {
        setStats(await statsRes.json());
      }
      if (reqRes.ok) {
        const reqData = await reqRes.json();
        setRequests(Array.isArray(reqData.requests) ? reqData.requests : []);
      }
    } finally {
      setStatsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSharedData();
    fetch('/api/locations')
      .then((res) => (res.ok ? res.json() : { locations: [] }))
      .then((data) => setLocations(Array.isArray(data.locations) ? data.locations : []))
      .catch(() => setLocations([]));
  }, [loadSharedData]);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAFA] text-neutral-900">
      <Navbar currentPage={page} onNavigate={setPage} />
      <LanguageBar />

      <main className="flex-1">
        {page === 'home' && (
          <HomePage
            stats={stats}
            statsLoading={statsLoading}
            recentRequests={requests}
            onNavigate={setPage}
          />
        )}
        {page === 'find' && <FindDonorPage locations={locations} />}
        {page === 'register' && (
          <RegisterDonorPage
            locations={locations}
            onRegistered={() => void loadSharedData()}
            onNavigate={setPage}
          />
        )}
        {page === 'emergency' && (
          <EmergencyRequestPage
            locations={locations}
            onCreated={() => void loadSharedData()}
            onNavigate={setPage}
          />
        )}
        {page === 'track' && (
          <TrackRequestsPage requests={requests} onRefresh={loadSharedData} />
        )}
        {page === 'portal' && (
          <PortalPage locations={locations} onDataChanged={() => void loadSharedData()} />
        )}
      </main>

      <Footer onNavigate={setPage} />
    </div>
  );
}

export default function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <MainApp />
      </AuthProvider>
    </LanguageProvider>
  );
}
