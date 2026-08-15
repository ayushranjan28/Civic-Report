"use client";
import React from 'react';
import { useRouter } from 'next/navigation';

export default function Page() {
  const router = useRouter();
  const mapRef = React.useRef<HTMLDivElement | null>(null);
  const mapReadyRef = React.useRef<boolean>(false);
  const [error, setError] = React.useState("");
  const API_URL = (process.env.NEXT_PUBLIC_API_URL as string) || 'http://localhost:4000';
  const [view, setView] = React.useState<'map' | 'form' | 'reports'>('map');
  const [description, setDescription] = React.useState("");
  const [category, setCategory] = React.useState("Pothole");
  const [lat, setLat] = React.useState<number | null>(null);
  const [lng, setLng] = React.useState<number | null>(null);
  const [photo, setPhoto] = React.useState<File | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [myReports, setMyReports] = React.useState<any[]>([]);
  const [loadingReports, setLoadingReports] = React.useState(false);

  const ensureLeafletLoaded = React.useCallback(async () => {
    if (typeof window === 'undefined') return false;
    const w: any = window as any;
    if (w.L) return true;
    // Inject CSS if missing
    if (!document.querySelector('link[data-leaflet]')) {
      const link = document.createElement('link');
      link.setAttribute('rel', 'stylesheet');
      link.setAttribute('href', 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css');
      link.setAttribute('data-leaflet', 'true');
      document.head.appendChild(link);
    }
    // Inject script if missing
    if (!document.querySelector('script[data-leaflet]')) {
      await new Promise<void>((resolve, reject) => {
        const script = document.createElement('script');
        script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
        script.async = true;
        script.defer = true;
        script.setAttribute('data-leaflet', 'true');
        script.onload = () => resolve();
        script.onerror = () => reject(new Error('Failed to load Leaflet'));
        document.body.appendChild(script);
      }).catch(() => { });
    }
    return !!(w.L);
  }, []);

  React.useEffect(() => {
    let cancelled = false;

    const attemptInit = (triesLeft: number) => {
      if (cancelled) return;
      const L: any = (window as any).L;
      const container = mapRef.current;
      if (!L || !container) {
        if (triesLeft > 0) {
          // Try to dynamically load Leaflet, then retry
          ensureLeafletLoaded().finally(() => {
            setTimeout(() => attemptInit(triesLeft - 1), 100);
          });
        }
        return;
      }

      // Tear down any previous map to avoid duplicate init
      if ((window as any).map && (window as any).map.remove) {
        try { (window as any).map.remove(); } catch { }
        (window as any).map = null;
      }

      try {
        (window as any).map = L.map(container, {
          maxBounds: [[21.0, 83.0], [25.0, 88.0]],
          maxBoundsViscosity: 1.0,
          minZoom: 7,
          maxZoom: 18
        }).setView([23.6102, 85.2799], 8);

        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: '&copy; OpenStreetMap contributors'
        }).addTo((window as any).map);

        mapReadyRef.current = true;
        try { (window as any).map.invalidateSize?.(); } catch (e) { console.warn('invalidateSize failed', e); }
        setTimeout(() => { try { (window as any).map.invalidateSize?.(); } catch { } }, 50);

        const onResize = () => { try { (window as any).map.invalidateSize?.(); } catch { } };
        window.addEventListener('resize', onResize);
        (window as any).__citizenMapOnResize = onResize;
        // Once map is ready, try to load user's reports
        loadMyReports();
      } catch (e) {
        console.warn('Leaflet init failed on citizen dashboard:', e);
      }
    };

    // Try up to 20 times (~2s) to allow script and layout to be ready
    attemptInit(20);

    return () => {
      cancelled = true;
      try {
        if ((window as any).map && (window as any).map.remove) {
          (window as any).map.remove();
          (window as any).map = null;
        }
        if ((window as any).__citizenMapOnResize) {
          window.removeEventListener('resize', (window as any).__citizenMapOnResize);
          (window as any).__citizenMapOnResize = undefined;
        }
      } catch { }
    };
  }, []);

  const loadMyReports = async () => {
    try {
      setLoadingReports(true);
      const token = typeof window !== 'undefined' ? localStorage.getItem('auth_token') : null;
      if (!token) {
        setError('Please login to view your reports.');
        router.push('/login');
        return;
      }
      const res = await fetch(`${API_URL}/api/reports/my-reports`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        if (res.status === 401) {
          setError('Session expired. Please login again.');
          router.push('/login');
          return;
        }
        let detail = '';
        try { const j = await res.json(); detail = j.error || JSON.stringify(j); } catch { detail = await res.text(); }
        throw new Error(detail || `Failed to fetch reports (${res.status})`);
      }
      const data = await res.json();
      const reports = (data.data?.reports || []).map((r: any) => ({
        id: r.id,
        latitude: r.latitude ?? r.locationLat ?? r.location_lat,
        longitude: r.longitude ?? r.locationLong ?? r.location_long,
        category: r.category,
        description: r.description,
        status: r.status,
        priority: r.priority,
        createdAt: r.createdAt,
      }));

      // Save to state
      setMyReports(reports);

      // Update map markers if map is ready
      if (mapReadyRef.current && (window as any).L && (window as any).map) {
        const L = (window as any).L;
        if ((window as any).markers && Array.isArray((window as any).markers)) {
          try { (window as any).markers.forEach((m: any) => (window as any).map.removeLayer(m)); } catch { }
        }
        (window as any).markers = [];
        reports.forEach((r: any) => {
          if (r.latitude == null || r.longitude == null) return;
          try {
            const marker = L.marker([r.latitude, r.longitude])
              .addTo((window as any).map)
              .bindPopup(`<b>${r.category || 'Report'}</b><br>${r.description || ''}<br>Status: ${r.status || 'SUBMITTED'}`);
            (window as any).markers.push(marker);
          } catch { }
        });
      }
    } catch (e: any) {
      console.error('Load reports error:', e);
      setError(e.message || 'Failed to load reports');
    } finally {
      setLoadingReports(false);
    }
  };

  // Switch tabs and (re)render map when showing map view
  const onShowMap = () => {
    setView('map');
    setTimeout(() => {
      if (mapReadyRef.current && (window as any).map) {
        try { (window as any).map.invalidateSize?.(); } catch { }
      } else {
        // Attempt re-init if map was not ready
        console.log('Map not ready on tab switch, re-init');
        // trigger effect by calling init function sequence again
        // simple approach: call load after slight delay
        setTimeout(() => {
          const L = (window as any).L;
          const container = mapRef.current;
          if (L && container && !(window as any).map) {
            try {
              (window as any).map = L.map(container, {
                maxBounds: [[21.0, 83.0], [25.0, 88.0]],
                maxBoundsViscosity: 1.0,
                minZoom: 7,
                maxZoom: 18
              }).setView([23.6102, 85.2799], 8);
              L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '&copy; OpenStreetMap contributors' }).addTo((window as any).map);
              mapReadyRef.current = true;
              loadMyReports();
              try { (window as any).map.invalidateSize?.(); } catch { }
            } catch (e) { console.warn('Map re-init failed:', e); }
          }
        }, 50);
      }
    }, 0);
  };

  // Geolocation for form
  React.useEffect(() => {
    if (!('geolocation' in navigator)) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => { setLat(pos.coords.latitude); setLng(pos.coords.longitude); },
      () => { },
      { enableHighAccuracy: true }
    );
  }, []);

  const onPhotoChange = async (file?: File) => {
    if (!file) return;
    setPhoto(file);
    try {
      const exifr: any = (window as any).exifr;
      if (exifr && typeof exifr.gps === 'function') {
        const gps = await exifr.gps(file).catch(() => null);
        if (gps && gps.latitude && gps.longitude) { setLat(gps.latitude); setLng(gps.longitude); }
      }
    } catch { }
  };

  const submitReport = async () => {
    try {
      setSubmitting(true);
      const token = typeof window !== 'undefined' ? localStorage.getItem('auth_token') : null;
      if (!token) { router.push('/login'); return; }
      if (lat == null || lng == null) throw new Error('Location not available');
      const res = await fetch('http://localhost:4000/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ description, category, location: { lat, long: lng } })
      });
      if (!res.ok) {
        let detail = '';
        try { const j = await res.json(); detail = j.error || JSON.stringify(j); } catch { detail = await res.text(); }
        throw new Error(detail || `Submit failed (${res.status})`);
      }
      console.log('Report submitted');
      setDescription("");
      setCategory('Pothole');
      setPhoto(null);
      // Refresh map view
      onShowMap();
      loadMyReports();
      setView('map');
      alert('Report submitted successfully');
    } catch (e: any) {
      console.error('Submit report error:', e);
      alert(e.message || 'Failed to submit');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main style={{ padding: 24, fontFamily: 'Inter, ui-sans-serif, system-ui' }}>
      {error && (
        <div style={{ marginBottom: 12, padding: 12, borderRadius: 10, background: '#fef2f2', color: '#991b1b', border: '1px solid #fecaca' }}>
          {error}
        </div>
      )}
      <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
        <button onClick={onShowMap} style={{ padding: '8px 12px', borderRadius: 10, border: '1px solid #e5e7eb', background: view === 'map' ? '#ecfeff' : 'white' }}>Map</button>
        <button onClick={() => { setView('reports'); loadMyReports(); }} style={{ padding: '8px 12px', borderRadius: 10, border: '1px solid #e5e7eb', background: view === 'reports' ? '#fef3c7' : 'white' }}>My Reports</button>
        <button onClick={() => setView('form')} style={{ padding: '8px 12px', borderRadius: 10, border: '1px solid #e5e7eb', background: view === 'form' ? '#ecfdf5' : 'white' }}>New Report</button>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
        <div style={{ width: 40, height: 40, background: 'linear-gradient(90deg,#6366f1,#8b5cf6)', borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <i className="fas fa-map-marked-alt" style={{ color: 'white' }}></i>
        </div>
        <div>
          <h1 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: '#111827' }}>My Reports Map</h1>
          <p style={{ margin: 0, fontSize: 12, color: '#6b7280' }}>Track your submitted issues across Jharkhand</p>
        </div>
      </div>
      {view === 'map' ? (
        <div id="citizen-map" ref={mapRef} style={{ height: 500, width: '100%', borderRadius: 12, overflow: 'hidden', boxShadow: '0 10px 15px -3px rgba(0,0,0,.1), 0 4px 6px -4px rgba(0,0,0,.1)', background: '#f8fafc' }} />
      ) : view === 'reports' ? (
        <div style={{ background: 'white', border: '1px solid #e5e7eb', borderRadius: 12, padding: 16, boxShadow: '0 10px 15px -3px rgba(0,0,0,.05)' }}>
          {loadingReports ? (
            <div style={{ textAlign: 'center', padding: 40, color: '#6b7280' }}>Loading your reports...</div>
          ) : myReports.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 40, color: '#6b7280' }}>
              <i className="fas fa-inbox" style={{ fontSize: 48, marginBottom: 16, opacity: 0.3 }}></i>
              <p>No reports submitted yet. Click "New Report" to submit your first issue!</p>
            </div>
          ) : (
            <div style={{ display: 'grid', gap: 12 }}>
              {myReports.map((report) => (
                <div key={report.id} style={{ border: '1px solid #e5e7eb', borderRadius: 10, padding: 16, background: '#f9fafb' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: 8 }}>
                    <div>
                      <h3 style={{ margin: 0, fontSize: 16, fontWeight: 600, color: '#111827' }}>{report.category}</h3>
                      <p style={{ margin: '4px 0 0 0', fontSize: 14, color: '#6b7280' }}>{report.description}</p>
                    </div>
                    <div style={{ display: 'flex', gap: 6, flexDirection: 'column', alignItems: 'flex-end' }}>
                      <span style={{
                        padding: '4px 8px',
                        borderRadius: 6,
                        fontSize: 11,
                        fontWeight: 600,
                        background: report.status === 'RESOLVED' ? '#d1fae5' : report.status === 'IN_PROGRESS' ? '#dbeafe' : report.status === 'ACKNOWLEDGED' ? '#fef3c7' : '#fee2e2',
                        color: report.status === 'RESOLVED' ? '#065f46' : report.status === 'IN_PROGRESS' ? '#1e40af' : report.status === 'ACKNOWLEDGED' ? '#92400e' : '#991b1b'
                      }}>
                        {report.status === 'SUBMITTED' ? 'Pending' : report.status === 'IN_PROGRESS' ? 'In Progress' : report.status === 'ACKNOWLEDGED' ? 'Acknowledged' : report.status}
                      </span>
                      {report.priority && (
                        <span style={{
                          padding: '4px 8px',
                          borderRadius: 6,
                          fontSize: 11,
                          fontWeight: 600,
                          background: report.priority === 'Critical' ? '#fee2e2' : report.priority === 'High' ? '#fed7aa' : report.priority === 'Medium' ? '#fef3c7' : '#d1fae5',
                          color: report.priority === 'Critical' ? '#991b1b' : report.priority === 'High' ? '#9a3412' : report.priority === 'Medium' ? '#92400e' : '#065f46'
                        }}>
                          {report.priority}
                        </span>
                      )}
                    </div>
                  </div>
                  <div style={{ fontSize: 12, color: '#9ca3af', marginTop: 8 }}>
                    Submitted: {new Date(report.createdAt).toLocaleDateString()} at {new Date(report.createdAt).toLocaleTimeString()}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div style={{ background: 'white', border: '1px solid #e5e7eb', borderRadius: 12, padding: 16, boxShadow: '0 10px 15px -3px rgba(0,0,0,.05)' }}>
          <div style={{ display: 'grid', gap: 12 }}>
            <div>
              <label style={{ fontSize: 12, color: '#374151' }}>Category</label>
              <select value={category} onChange={(e) => setCategory(e.target.value)} style={{ width: '100%', border: '1px solid #e5e7eb', borderRadius: 10, padding: 10 }}>
                <option>Pothole</option>
                <option>Street Light</option>
                <option>Garbage</option>
                <option>Water Leak</option>
                <option>Sewage</option>
                <option>Traffic Signal</option>
                <option>Road Damage</option>
                <option>Tree Fall</option>
                <option>Electricity</option>
                <option>Other</option>
              </select>
            </div>
            <div>
              <label style={{ fontSize: 12, color: '#374151' }}>Description</label>
              <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} style={{ width: '100%', border: '1px solid #e5e7eb', borderRadius: 10, padding: 10 }} />
            </div>
            <div>
              <label style={{ fontSize: 12, color: '#374151' }}>Photo (optional)</label>
              <input type="file" accept="image/*" onChange={(e) => onPhotoChange(e.target.files?.[0] || undefined)} />
            </div>
            <div style={{ fontSize: 12, color: '#6b7280' }}>
              Location: {lat != null && lng != null ? `${lat.toFixed(4)}, ${lng.toFixed(4)}` : 'capturing...'}
            </div>
            <div>
              <button disabled={submitting} onClick={submitReport} style={{ padding: '10px 14px', background: '#10b981', color: 'white', borderRadius: 10, border: '1px solid #059669' }}>
                {submitting ? 'Submitting...' : 'Submit Report'}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}


