"use client";
import React from 'react';

export default function Page() {
  const [token, setToken] = React.useState<string>("");
  const [status, setStatus] = React.useState<string>("");
  const [category, setCategory] = React.useState<string>("");
  const [reports, setReports] = React.useState<any[]>([]);        // canonical list — never mutated by search
  const [searchQuery, setSearchQuery] = React.useState<string>(""); // derived search term
  const [loading, setLoading] = React.useState<boolean>(false);
  const [selectedReport, setSelectedReport] = React.useState<any>(null);
  const [showModal, setShowModal] = React.useState<boolean>(false);
  const [loadError, setLoadError] = React.useState<string>("");
  const chartCategoryRef = React.useRef<any>(null);
  const chartStatusRef = React.useRef<any>(null);
  const chartTimeRef = React.useRef<any>(null);
  // Assignment state
  const [departments, setDepartments] = React.useState<any[]>([]);
  const [assignDeptId, setAssignDeptId] = React.useState<string>("");
  const [assignAssigneeId, setAssignAssigneeId] = React.useState<string>("");
  const [assignPriority, setAssignPriority] = React.useState<number>(3);
  const [assignNotes, setAssignNotes] = React.useState<string>("");
  const [assigning, setAssigning] = React.useState(false);
  const [staffUsers, setStaffUsers] = React.useState<any[]>([]);
  const [assignError, setAssignError] = React.useState<string>("");
  const [assignSuccess, setAssignSuccess] = React.useState<string>("");
  // Live toast (Socket.io)
  const [toast, setToast] = React.useState<string>("");
  // Geo / Map state
  const [geoFilter, setGeoFilter] = React.useState({ priority: '', category: '', status: '', startDate: '', endDate: '' });
  const [showLayer, setShowLayer] = React.useState({ reports: true, clusters: true, heatmap: false, hotspots: true, predictions: true });
  const [hotspots, setHotspots] = React.useState<any[]>([]);
  const [predictions, setPredictions] = React.useState<any[]>([]);
  const [geoLoading, setGeoLoading] = React.useState(false);
  // Weather state
  const [weatherContext, setWeatherContext] = React.useState<any>(null);
  const [weatherLoading, setWeatherLoading] = React.useState(false);
  // Prediction generation state
  const [generatingPrediction, setGeneratingPrediction] = React.useState(false);
  const [selectedPrediction, setSelectedPrediction] = React.useState<any>(null);
  const [showPredictionModal, setShowPredictionModal] = React.useState(false);


  React.useEffect(() => {
    const t = window.localStorage.getItem('admin_token') || '';
    setToken(t);
    if (t) {
      fetchReports(t);
      fetchDepartments(t);
      fetchStaff(t);
    }
    // Initialize map after short delay (DOM must exist)
    setTimeout(() => {
      initMap();
      if (t) {
        fetchGeoData(t);
        fetchHotspotsData(t);
        fetchPredictions(t);
      }
    }, 500);
  }, []);

  // Socket.io real-time updates
  React.useEffect(() => {
    const io = (window as any).io;
    if (!io || !token) return;
    const socket = io('http://localhost:4000', {
      auth: { token }
    });
    socket.on('report:new', (report: any) => {
      setReports(prev => [report, ...prev]);
      setToast(`New report: ${report.category}`);
      setTimeout(() => setToast(''), 4000);
    });
    socket.on('report:update', (updated: any) => {
      setReports(prev => prev.map((r: any) => r.id === updated.id ? { ...r, ...updated } : r));
    });
    socket.on('report:ai-analysis', (enriched: any) => {
      setReports(prev => prev.map((r: any) => r.id === enriched.id ? { ...r, ...enriched } : r));
      setToast(`🤖 AI analysis complete: ${enriched.aiCategory || enriched.category}`);
      setTimeout(() => setToast(''), 4000);
    });
    return () => socket.disconnect();
  }, [token]);

  React.useEffect(() => {
    // Update map markers when reports change
    if (window.map && reports.length > 0) {
      updateMapMarkers(reports);
    }
    // Build charts
    try {
      const Chart = (window as any).Chart;
      if (!Chart) return;
      const byCategory: Record<string, number> = {};
      const byStatus: Record<string, number> = {};
      const byDate: Record<string, number> = {};
      reports.forEach((r: any) => {
        byCategory[r.category] = (byCategory[r.category] || 0) + 1;
        byStatus[r.status] = (byStatus[r.status] || 0) + 1;
        const d = new Date(r.createdAt).toLocaleDateString();
        byDate[d] = (byDate[d] || 0) + 1;
      });
      const catCtx = document.getElementById('chartCategory') as any;
      const statCtx = document.getElementById('chartStatus') as any;
      const timeCtx = document.getElementById('chartTime') as any;
      // Destroy previous instances to prevent growth/infinite scroll
      if (chartCategoryRef.current) { chartCategoryRef.current.destroy(); chartCategoryRef.current = null; }
      if (chartStatusRef.current) { chartStatusRef.current.destroy(); chartStatusRef.current = null; }
      if (chartTimeRef.current) { chartTimeRef.current.destroy(); chartTimeRef.current = null; }
      if (catCtx) chartCategoryRef.current = new Chart(catCtx, { type: 'bar', data: { labels: Object.keys(byCategory), datasets: [{ label: 'Reports', data: Object.values(byCategory), backgroundColor: '#6366f1' }] }, options: { plugins: { legend: { display: false } }, responsive: true, maintainAspectRatio: false } });
      if (statCtx) chartStatusRef.current = new Chart(statCtx, { type: 'doughnut', data: { labels: Object.keys(byStatus), datasets: [{ data: Object.values(byStatus), backgroundColor: ['#f59e0b','#3b82f6','#10b981','#ef4444'] }] }, options: { responsive: true, maintainAspectRatio: false } });
      if (timeCtx) chartTimeRef.current = new Chart(timeCtx, { type: 'line', data: { labels: Object.keys(byDate), datasets: [{ label: 'Reports', data: Object.values(byDate), borderColor: '#10b981', backgroundColor: 'rgba(16,185,129,.2)', fill: true }] }, options: { responsive: true, maintainAspectRatio: false } });
    } catch (_) {}
  }, [reports]);

  const fetchReports = async (authToken?: string) => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      const allowedStatus = new Set(['SUBMITTED','ACKNOWLEDGED','IN_PROGRESS','RESOLVED']);
      if (status && allowedStatus.has(status)) params.append('status', status);
      if (category) params.append('category', category);
      const res = await fetch(`http://localhost:4000/api/reports?${params.toString()}`, {
        headers: { 'Authorization': `Bearer ${authToken || token}` }
      });
      if (!res.ok) {
        let detail = '';
        try { const j = await res.json(); detail = j.error || JSON.stringify(j); } catch { detail = await res.text(); }
        throw new Error(`Failed to load reports (${res.status}): ${detail}`);
      }
      const json = await res.json();
      setReports(json.data.reports || []);
      setLoadError("");
    } catch (e: any) {
      console.error('Load reports error:', e);
      setLoadError(e.message || 'Failed to load reports');
    } finally {
      setLoading(false);
    }
  };

  const fetchDepartments = async (authToken?: string) => {
    try {
      const res = await fetch('http://localhost:4000/api/departments', {
        headers: { 'Authorization': `Bearer ${authToken || token}` }
      });
      if (!res.ok) return;
      const json = await res.json();
      setDepartments(json.data?.departments || []);
      if (json.data?.departments?.length > 0 && !assignDeptId) {
        setAssignDeptId(json.data.departments[0].id);
      }
    } catch { /* silent */ }
  };

  const fetchStaff = async (authToken?: string) => {
    try {
      const res = await fetch('http://localhost:4000/api/users?role=STAFF', {
        headers: { 'Authorization': `Bearer ${authToken || token}` }
      });
      if (!res.ok) return;
      const json = await res.json();
      setStaffUsers(json.data?.users || []);
    } catch { /* silent */ }
  };

  const assignReport = async () => {
    if (!assignDeptId || !selectedReport) return;
    setAssigning(true);
    setAssignError('');
    setAssignSuccess('');
    try {
      const existingAssignment = selectedReport.assignments?.find((a: any) => a.departmentId === assignDeptId);
      let res;
      if (existingAssignment) {
        res = await fetch(`http://localhost:4000/api/assignments/${existingAssignment.id}`, {
          method: 'PUT',
          headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ priority: assignPriority, assigneeId: assignAssigneeId || undefined, notes: assignNotes })
        });
      } else {
        res = await fetch('http://localhost:4000/api/assignments', {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ reportId: selectedReport.id, departmentId: assignDeptId, priority: assignPriority, assigneeId: assignAssigneeId || undefined, notes: assignNotes })
        });
      }
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to assign');
      setAssignSuccess(existingAssignment ? 'Updated assignment' : `Assigned to ${departments.find((d: any) => d.id === assignDeptId)?.name}`);
      fetchReports();
    } catch (e: any) {
      setAssignError(e.message || 'Assignment failed');
    } finally {
      setAssigning(false);
    }
  };

  const updateReportStatus = async (reportId: string, newStatus: string) => {
    try {
      const res = await fetch(`http://localhost:4000/api/reports/${reportId}`, {
        method: 'PUT',
        headers: { 
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ status: newStatus })
      });
      if (!res.ok) throw new Error('Failed to update report');
      fetchReports(); // Refresh the list
      setShowModal(false);
    } catch (e: any) {
      alert(e.message || 'Failed to update');
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'SUBMITTED':
      case 'Pending': return '#f59e0b';
      case 'ACKNOWLEDGED':
      case 'IN_PROGRESS':
      case 'InProgress': return '#3b82f6';
      case 'RESOLVED':
      case 'Resolved': return '#10b981';
      case 'Rejected': return '#ef4444';
      default: return '#6b7280';
    }
  };

  const getDisplayStatus = (status: string) => {
    switch (status) {
      case 'SUBMITTED': return 'Pending';
      case 'ACKNOWLEDGED': return 'Acknowledged';
      case 'IN_PROGRESS': return 'In Progress';
      case 'RESOLVED': return 'Resolved';
      default: return status;
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'Critical': return '#dc2626';
      case 'High': return '#ea580c';
      case 'Medium': return '#d97706';
      case 'Low': return '#16a34a';
      default: return '#6b7280';
    }
  };

  // ── Priority / category helpers ──────────────────────────────────────────
  const PRIORITY_COLORS: Record<string, string> = {
    CRITICAL: '#dc2626',
    HIGH:     '#ea580c',
    MEDIUM:   '#d97706',
    LOW:      '#16a34a',
  };
  const CATEGORY_EMOJI: Record<string, string> = {
    POTHOLE: '🕳️', ROAD_DAMAGE: '🛣️', GARBAGE: '🗑️', WATERLOGGING: '💧',
    DRAINAGE: '🌊', WATER_LEAKAGE: '💦', STREETLIGHT: '💡', OPEN_MANHOLE: '⚠️',
    ILLEGAL_DUMPING: '🚮', PUBLIC_INFRASTRUCTURE: '🏗️', OTHER: '📌',
  };

  // ── Geo data fetching ────────────────────────────────────────────────────
  const fetchGeoData = React.useCallback(async (authToken?: string, filters?: any) => {
    const t = authToken || token;
    if (!t) return;
    setGeoLoading(true);
    try {
      const params = new URLSearchParams();
      const f = filters || geoFilter;
      if (f.priority)  params.set('priority',  f.priority);
      if (f.category)  params.set('category',  f.category);
      if (f.status)    params.set('status',     f.status);
      if (f.startDate) params.set('startDate',  f.startDate);
      if (f.endDate)   params.set('endDate',    f.endDate);
      const res = await fetch(`http://localhost:4000/api/geo/incidents?${params}`, {
        headers: { Authorization: `Bearer ${t}` },
      });
      if (!res.ok) return;
      const json: any = await res.json();
      const gReports: any[] = json.data?.reports  || [];
      const gClusters: any[] = json.data?.clusters || [];
      if (window.map) {
        if (showLayer.reports)  updateReportMarkers(gReports);
        if (showLayer.clusters) updateClusterMarkers(gClusters);
        if (showLayer.heatmap)  updateHeatmap(gReports, gClusters);
      }
    } catch { /* silent */ } finally { setGeoLoading(false); }
  }, [token, geoFilter, showLayer]);

  const fetchHotspotsData = React.useCallback(async (authToken?: string) => {
    const t = authToken || token;
    if (!t) return;
    try {
      const params = new URLSearchParams();
      if (geoFilter.category) params.set('category', geoFilter.category);
      const res = await fetch(`http://localhost:4000/api/geo/hotspots?${params}`, {
        headers: { Authorization: `Bearer ${t}` },
      });
      if (!res.ok) return;
      const json: any = await res.json();
      const hs = json.data?.hotspots || [];
      setHotspots(hs);
      if (window.map && showLayer.hotspots) updateHotspotMarkers(hs);
    } catch { /* silent */ }
  }, [token, geoFilter.category, showLayer.hotspots]);

  const fetchPredictions = React.useCallback(async (authToken?: string) => {
    const t = authToken || token;
    if (!t) return;
    try {
      const res = await fetch(`http://localhost:4000/api/predictions/risk`, {
        headers: { Authorization: `Bearer ${t}` },
      });
      if (!res.ok) return;
      const json: any = await res.json();
      const p = json.data || [];
      setPredictions(p);
      if (window.map && showLayer.predictions) updatePredictionMarkers(p);
    } catch { /* silent */ }
  }, [token, showLayer.predictions]);

  // ── Map initialization ───────────────────────────────────────────────────

  const initMap = () => {
    if (typeof window === 'undefined' || !window.L) return;
    if (window.map) return; // already initialized
    
    const JHARKHAND_BOUNDS = [[21.0, 83.0], [25.0, 88.0]];
    window.map = window.L.map('admin-map', {
      maxBounds: JHARKHAND_BOUNDS,
      maxBoundsViscosity: 1.0,
      minZoom: 7,
      maxZoom: 18
    }).setView([23.6102, 85.2799], 8);
    
    window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors'
    }).addTo(window.map);
    
    // Layer groups for independent toggling
    window._reportLayer   = window.L.layerGroup().addTo(window.map);
    window._clusterLayer  = window.L.layerGroup().addTo(window.map);
    window._heatLayer     = null; // managed separately
    window._hotspotLayer  = window.L.layerGroup().addTo(window.map);
    window._predictionLayer = window.L.layerGroup().addTo(window.map);
    window.markers = [];

  };

  // ── Priority-colored DIV icon ────────────────────────────────────────────
  const makePriorityIcon = (priorityLevel: string | null, emoji = '📌') => {
    const L = window.L;
    if (!L) return L?.Icon?.Default;
    const color = PRIORITY_COLORS[priorityLevel?.toUpperCase() ?? ''] || '#6b7280';
    const pulse = priorityLevel === 'CRITICAL' ? 'animation:pulse 1s infinite;' : '';
    return L.divIcon({
      className: '',
      html: `<div style="width:28px;height:28px;border-radius:50%;background:${color};display:flex;align-items:center;justify-content:center;font-size:13px;box-shadow:0 2px 6px ${color}88;border:2px solid white;${pulse}">${emoji}</div>`,
      iconSize: [28, 28],
      iconAnchor: [14, 14],
      popupAnchor: [0, -16],
    });
  };

  // ── Update individual report markers ─────────────────────────────────────
  const updateReportMarkers = (reportsToShow: any[]) => {
    if (!window.map || !window.L || !window._reportLayer) return;
    window._reportLayer.clearLayers();
    reportsToShow.forEach((report: any) => {
      if (!report.latitude || !report.longitude) return;
      const cat = (report.finalCategory || report.category || 'OTHER').toUpperCase();
      const priorityLevel = report.cluster?.priorityLevel || null;
      const emoji = CATEGORY_EMOJI[cat] || '📌';
      const icon = makePriorityIcon(priorityLevel, emoji);
      const fusionBadge = report.fusionState
        ? `<br><span style="font-size:10px;background:#e0e7ff;color:#3730a3;padding:1px 4px;border-radius:3px;">${report.fusionState}</span>`
        : '';
      const verifiedBadge = report.visualVerified ? ' ✅' : '';
      const marker = window.L.marker([report.latitude, report.longitude], { icon })
        .addTo(window._reportLayer)
        .bindPopup(`
          <div style="min-width:180px;font-family:Inter,sans-serif">
            <div style="font-weight:700;font-size:13px;margin-bottom:4px">${emoji} ${report.finalCategory || report.category}${verifiedBadge}</div>
            <div style="font-size:11px;color:#6b7280">Report ID: ${report.id?.slice(-8)}</div>
            <div style="font-size:11px;margin:2px 0">Status: <strong>${report.status}</strong></div>
            ${fusionBadge}
            <button onclick="window.selectReport('${report.id}')" style="margin-top:8px;padding:3px 8px;background:#6366f1;color:white;border:none;border-radius:4px;cursor:pointer;font-size:11px">View Details</button>
          </div>`);
      window.markers.push(marker);
    });
  };

  // ── Legacy shim — keep existing reports.useEffect working ────────────────
  const updateMapMarkers = (reportsToShow: any[]) => { updateReportMarkers(reportsToShow); };

  // ── Cluster markers (count badge + priority color) ────────────────────────
  const updateClusterMarkers = (clusters: any[]) => {
    if (!window.map || !window.L || !window._clusterLayer) return;
    window._clusterLayer.clearLayers();
    clusters.forEach((cluster: any) => {
      if (!cluster.latitude || !cluster.longitude) return;
      const color = PRIORITY_COLORS[cluster.priorityLevel?.toUpperCase() ?? ''] || '#6b7280';
      const count = cluster.reportCount || cluster._count?.reports || 0;
      const icon = window.L.divIcon({
        className: '',
        html: `<div style="min-width:36px;height:36px;border-radius:18px;background:${color};display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;color:white;box-shadow:0 2px 8px ${color}99;border:3px solid white;padding:0 6px">${count}</div>`,
        iconSize: [36, 36],
        iconAnchor: [18, 18],
        popupAnchor: [0, -20],
      });
      const priorityLabel = cluster.priorityLevel ? `<span style="background:${color};color:white;padding:1px 6px;border-radius:3px;font-size:10px">${cluster.priorityLevel}</span>` : '';
      window.L.marker([cluster.latitude, cluster.longitude], { icon })
        .addTo(window._clusterLayer)
        .bindPopup(`
          <div style="min-width:200px;font-family:Inter,sans-serif">
            <div style="font-weight:700;font-size:13px;margin-bottom:6px">📊 Incident Cluster</div>
            <div style="font-size:11px;margin:2px 0">Category: <strong>${cluster.primaryCategory}</strong></div>
            <div style="font-size:11px;margin:2px 0">${count} citizen report${count !== 1 ? 's' : ''} → 1 civic incident</div>
            <div style="font-size:11px;margin:4px 0">${priorityLabel}</div>
            <div style="font-size:11px;color:#6b7280">Status: ${cluster.status}</div>
          </div>`);
    });
  };

  // ── Heatmap layer ─────────────────────────────────────────────────────────
  const updateHeatmap = (gReports: any[], gClusters: any[]) => {
    if (!window.map || !window.L) return;
    const LH = (window.L as any).heatLayer;
    if (!LH) return; // leaflet.heat not loaded yet
    if (window._heatLayer) window.map.removeLayer(window._heatLayer);
    // Use cluster centroids weighted by priorityScore to avoid duplicate report inflation
    const points = gClusters
      .filter((c: any) => c.latitude && c.longitude)
      .map((c: any) => [c.latitude, c.longitude, (c.priorityScore ?? 30) / 100]);
    // Supplement with individual reports that have no cluster (lone submissions)
    gReports
      .filter((r: any) => r.latitude && r.longitude && !r.clusterId)
      .forEach((r: any) => points.push([r.latitude, r.longitude, 0.3]));
    window._heatLayer = LH(points, { radius: 25, blur: 15, maxZoom: 17 }).addTo(window.map);
  };

  // ── Hotspot pulse markers ─────────────────────────────────────────────────
  const updateHotspotMarkers = (hs: any[]) => {
    if (!window.map || !window.L || !window._hotspotLayer) return;
    window._hotspotLayer.clearLayers();
    hs.forEach((h: any) => {
      const riskColor = h.riskLevel === 'HIGH' ? '#dc2626' : h.riskLevel === 'MEDIUM' ? '#d97706' : '#16a34a';
      const icon = window.L.divIcon({
        className: '',
        html: `<div style="position:relative"><div style="width:48px;height:48px;border-radius:50%;background:${riskColor}22;border:2px dashed ${riskColor};animation:pulse 1.5s ease-in-out infinite;display:flex;align-items:center;justify-content:center"><span style="font-size:14px">🔥</span></div><div style="position:absolute;top:-6px;right:-6px;background:${riskColor};color:white;font-size:8px;font-weight:700;padding:1px 4px;border-radius:4px">${h.riskLevel}</div></div>`,
        iconSize: [48, 48],
        iconAnchor: [24, 24],
        popupAnchor: [0, -26],
      });
      window.L.marker([h.center.lat, h.center.lng], { icon })
        .addTo(window._hotspotLayer)
        .bindPopup(`
          <div style="min-width:200px;font-family:Inter,sans-serif">
            <div style="font-weight:700;font-size:13px;margin-bottom:6px">🔥 Civic Hotspot</div>
            <div style="font-size:11px;margin:2px 0">Category: <strong>${h.category}</strong></div>
            <div style="font-size:11px;margin:2px 0">Incidents in area: <strong>${h.incidentCount}</strong></div>
            <div style="font-size:11px;margin:2px 0">Priority Weight: <strong>${h.priorityWeight.toFixed(2)}</strong></div>
            <div style="font-size:11px;margin:2px 0">Radius: <strong>${h.radius.toFixed(2)} km</strong></div>
            <span style="background:${riskColor};color:white;padding:2px 8px;border-radius:4px;font-size:11px;font-weight:700">${h.riskLevel} RISK</span>
          </div>`);
    });
  };

  // ── Prediction zone markers ───────────────────────────────────────────────
  const updatePredictionMarkers = (preds: any[]) => {
    if (!window.map || !window.L || !window._predictionLayer) return;
    window._predictionLayer.clearLayers();
    preds.forEach((p: any) => {
      const riskColor = p.riskLevel === 'CRITICAL' ? '#991b1b' : p.riskLevel === 'HIGH' ? '#dc2626' : p.riskLevel === 'MEDIUM' ? '#d97706' : '#16a34a';
      // Approximate 2km radius circle for visual representation
      const circle = window.L.circle([p.latitude, p.longitude], {
        color: riskColor,
        fillColor: riskColor,
        fillOpacity: 0.15,
        radius: 2000, 
        weight: 2,
        dashArray: '5, 10'
      }).addTo(window._predictionLayer);

      const icon = window.L.divIcon({
        className: '',
        html: `<div style="width:36px;height:36px;border-radius:50%;background:${riskColor}dd;display:flex;align-items:center;justify-content:center;font-size:16px;box-shadow:0 0 10px ${riskColor};border:2px solid white;color:white;font-weight:bold;">🔮</div>`,
        iconSize: [36, 36],
        iconAnchor: [18, 18],
      });

      window.L.marker([p.latitude, p.longitude], { icon })
        .addTo(window._predictionLayer)
        .bindPopup(`
          <div style="min-width:220px;font-family:Inter,sans-serif">
            <div style="font-weight:700;font-size:13px;margin-bottom:6px;color:${riskColor}">🔮 Predicted Risk Zone</div>
            <div style="font-size:11px;margin:2px 0">Type: <strong>${p.type.replace(/_/g, ' ')}</strong></div>
            <div style="font-size:11px;margin:2px 0">Risk Score: <strong>${p.riskScore}/100 (${p.riskLevel})</strong></div>
            <div style="font-size:11px;margin:2px 0">Confidence: <strong>${(p.confidence * 100).toFixed(0)}%</strong></div>
            <button onclick="window.selectPrediction('${p.id}')" style="margin-top:8px;padding:4px 8px;background:#6366f1;color:white;border:none;border-radius:4px;cursor:pointer;font-size:11px;width:100%">View Prediction Details</button>
          </div>`);
    });
  };

  // Make functions globally available

  React.useEffect(() => {
    if (typeof window !== 'undefined') {
      window.updateMapMarkers = updateMapMarkers;
      window.selectReport = async (reportId: string) => {
        const report = reports.find(r => r.id === reportId);
        if (report) {
          setSelectedReport(report);
          setShowModal(true);
          
          // Fetch weather context if coordinates exist
          if (report.latitude && report.longitude) {
            setWeatherLoading(true);
            setWeatherContext(null);
            try {
              const res = await fetch(`http://localhost:4000/api/weather/context?lat=${report.latitude}&lng=${report.longitude}`, {
                headers: { Authorization: `Bearer ${token}` },
              });
              const json = await res.json();
              if (json.success && json.data) {
                setWeatherContext(json.data);
              }
            } catch (err) {
              console.error('Failed to fetch weather context:', err);
            } finally {
              setWeatherLoading(false);
            }
          }
        }
      };
      
      window.selectPrediction = (predictionId: string) => {
        const p = predictions.find(pred => pred.id === predictionId);
        if (p) {
          setSelectedPrediction(p);
          setShowPredictionModal(true);
        }
      };
    }
  }, [reports, token, predictions]);

  const handleGeneratePrediction = async () => {
    if (!window.map) return;
    const center = window.map.getCenter();
    const type = prompt("Enter prediction type:\nWATERLOGGING_RISK\nGARBAGE_SURGE_RISK\nRECURRING_ROAD_DAMAGE_RISK", "WATERLOGGING_RISK");
    if (!type) return;

    setGeneratingPrediction(true);
    try {
      const res = await fetch(`http://localhost:4000/api/predictions/generate`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          latitude: center.lat,
          longitude: center.lng,
          type: type.trim()
        })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        alert('Prediction generated successfully!');
        fetchPredictions(); // refresh map
      } else {
        alert(`Failed to generate prediction: ${data.message || 'Unknown error'}`);
      }
    } catch (e: any) {
      alert(`Error: ${e.message}`);
    } finally {
      setGeneratingPrediction(false);
    }
  };

  return (

    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100">
      {/* Modern Admin Navbar */}
      <nav className="bg-white/80 backdrop-blur-md border-b border-gray-200/50 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-gradient-to-r from-indigo-500 to-purple-600 rounded-xl flex items-center justify-center">
                <i className="fas fa-landmark text-white text-lg"></i>
              </div>
              <div>
                <h1 className="text-xl font-bold bg-gradient-to-r from-gray-900 to-gray-600 bg-clip-text text-transparent">
                  Civic Reporter Admin
                </h1>
                <p className="text-xs text-gray-500">Municipal Management Portal</p>
              </div>
            </div>
            
            <div className="flex items-center gap-4">
              {/* Quick Stats */}
              <div className="hidden md:flex items-center gap-4">
                <div className="text-center">
                  <div className="text-lg font-bold text-gray-900">{reports.length}</div>
                  <div className="text-xs text-gray-500">Total Reports</div>
                </div>
                <div className="text-center">
                  <div className="text-lg font-bold text-yellow-600">{reports.filter(r => r.status === 'SUBMITTED').length}</div>
                  <div className="text-xs text-gray-500">Pending</div>
                </div>
                <div className="text-center">
                  <div className="text-lg font-bold text-emerald-600">{reports.filter(r => r.status === 'RESOLVED').length}</div>
                  <div className="text-xs text-gray-500">Resolved</div>
                </div>
              </div>
              
              {/* User Profile */}
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 bg-gradient-to-r from-indigo-500 to-purple-600 rounded-full flex items-center justify-center">
                  <span className="text-white text-sm font-semibold">A</span>
                </div>
                <div className="hidden md:block">
                  <p className="text-sm font-medium text-gray-900">Administrator</p>
                  <p className="text-xs text-gray-500">admin@civic.local</p>
                </div>
              <button 
                  onClick={() => { localStorage.removeItem('auth_token'); localStorage.removeItem('admin_token'); window.location.href = '/login'; }}
                  className="p-2 text-gray-600 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                  title="Logout"
                >
                  <i className="fas fa-sign-out-alt"></i>
                </button>
              </div>
            </div>
          </div>
        </div>
      </nav>

      {/* ── PREDICTION MODAL ── */}
      {showPredictionModal && selectedPrediction && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.6)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, padding: '1rem' }}>
          <div style={{ background: 'white', borderRadius: '1rem', width: '100%', maxWidth: '600px', maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column' }}>
            
            {/* Header */}
            <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', background: '#faf5ff', borderRadius: '1rem 1rem 0 0' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.25rem' }}>
                  <span style={{ fontSize: '1.5rem' }}>🔮</span>
                  <h2 style={{ fontSize: '1.25rem', fontWeight: '700', color: '#581c87', margin: 0 }}>Predictive Civic Risk</h2>
                  <span style={{ background: selectedPrediction.riskLevel === 'CRITICAL' ? '#991b1b' : selectedPrediction.riskLevel === 'HIGH' ? '#dc2626' : selectedPrediction.riskLevel === 'MEDIUM' ? '#d97706' : '#16a34a', color: 'white', padding: '2px 8px', borderRadius: '4px', fontSize: '0.75rem', fontWeight: '700', marginLeft: '0.5rem' }}>
                    {selectedPrediction.riskLevel} RISK
                  </span>
                </div>
                <div style={{ color: '#6b7280', fontSize: '0.85rem' }}>
                  Type: <strong>{selectedPrediction.type.replace(/_/g, ' ')}</strong> | ID: {selectedPrediction.id.slice(-8)}
                </div>
              </div>
              <button onClick={() => setShowPredictionModal(false)} style={{ background: 'transparent', border: 'none', fontSize: '1.5rem', color: '#9ca3af', cursor: 'pointer', lineHeight: 1 }}>&times;</button>
            </div>

            {/* Content */}
            <div style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
              
              {/* Top Metrics */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1rem' }}>
                <div style={{ background: '#f8fafc', padding: '1rem', borderRadius: '0.75rem', border: '1px solid #e2e8f0', textAlign: 'center' }}>
                  <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: '600', textTransform: 'uppercase', marginBottom: '0.25rem' }}>Risk Score</div>
                  <div style={{ fontSize: '1.75rem', fontWeight: '800', color: '#0f172a' }}>{selectedPrediction.riskScore}<span style={{ fontSize: '1rem', color: '#94a3b8' }}>/100</span></div>
                </div>
                <div style={{ background: '#f8fafc', padding: '1rem', borderRadius: '0.75rem', border: '1px solid #e2e8f0', textAlign: 'center' }}>
                  <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: '600', textTransform: 'uppercase', marginBottom: '0.25rem' }}>Confidence</div>
                  <div style={{ fontSize: '1.75rem', fontWeight: '800', color: '#0f172a' }}>{(selectedPrediction.confidence * 100).toFixed(0)}<span style={{ fontSize: '1rem', color: '#94a3b8' }}>%</span></div>
                </div>
                <div style={{ background: '#f8fafc', padding: '1rem', borderRadius: '0.75rem', border: '1px solid #e2e8f0', textAlign: 'center' }}>
                  <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: '600', textTransform: 'uppercase', marginBottom: '0.25rem' }}>Status</div>
                  <div style={{ fontSize: '1.25rem', fontWeight: '800', color: selectedPrediction.status === 'ACTIVE' ? '#16a34a' : '#94a3b8', marginTop: '0.5rem' }}>{selectedPrediction.status}</div>
                </div>
              </div>

              {/* Factors */}
              <div>
                <div style={{ fontSize: '0.875rem', fontWeight: '700', color: '#334155', marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span>📊</span> Contributing Factors
                </div>
                <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '0.75rem', overflow: 'hidden' }}>
                  {selectedPrediction.contributingFactors?.length > 0 ? (
                    <ul style={{ margin: 0, padding: 0, listStyle: 'none' }}>
                      {selectedPrediction.contributingFactors.map((f: string, i: number) => (
                        <li key={i} style={{ padding: '0.75rem 1rem', borderBottom: i < selectedPrediction.contributingFactors.length - 1 ? '1px solid #f1f5f9' : 'none', fontSize: '0.85rem', color: '#475569', display: 'flex', alignItems: 'flex-start', gap: '0.5rem' }}>
                          <span style={{ color: '#8b5cf6', marginTop: '2px' }}>•</span>
                          {f}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <div style={{ padding: '1rem', fontSize: '0.85rem', color: '#94a3b8', fontStyle: 'italic', textAlign: 'center' }}>No specific factors available.</div>
                  )}
                </div>
              </div>

              {/* Window & Meta */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div style={{ background: '#f8fafc', padding: '1rem', borderRadius: '0.75rem', border: '1px solid #e2e8f0' }}>
                  <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: '600', textTransform: 'uppercase', marginBottom: '0.5rem' }}>Prediction Window</div>
                  <div style={{ fontSize: '0.85rem', color: '#334155', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                    <div><strong>Start:</strong> {new Date(selectedPrediction.predictionWindowStart).toLocaleString()}</div>
                    <div><strong>End:</strong> {new Date(selectedPrediction.predictionWindowEnd).toLocaleString()}</div>
                  </div>
                </div>
                <div style={{ background: '#f8fafc', padding: '1rem', borderRadius: '0.75rem', border: '1px solid #e2e8f0' }}>
                  <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: '600', textTransform: 'uppercase', marginBottom: '0.5rem' }}>Model Info</div>
                  <div style={{ fontSize: '0.85rem', color: '#334155', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                    <div><strong>Engine:</strong> Deterministic (Non-LLM)</div>
                    <div><strong>Version:</strong> {selectedPrediction.modelVersion}</div>
                    <div><strong>Calculated:</strong> {new Date(selectedPrediction.createdAt).toLocaleString()}</div>
                  </div>
                </div>
              </div>
            </div>
            
            <div style={{ padding: '1rem 1.5rem', borderTop: '1px solid #e2e8f0', background: '#f8fafc', borderRadius: '0 0 1rem 1rem', display: 'flex', justifyContent: 'flex-end' }}>
              <button onClick={() => setShowPredictionModal(false)} style={{ padding: '0.5rem 1rem', background: '#e2e8f0', color: '#475569', border: 'none', borderRadius: '0.5rem', fontWeight: '600', cursor: 'pointer', fontSize: '0.875rem' }}>Close</button>
            </div>
          </div>
        </div>
      )}

      <div className="flex">
        {/* Sidebar */}
        <div className="w-80 bg-white/70 backdrop-blur-sm border-r border-gray-200/50 min-h-screen">
          <div className="p-6">
            {/* Quick Stats */}
            <div className="grid grid-cols-2 gap-4 mb-8">
              <div className="bg-gradient-to-r from-blue-500 to-blue-600 p-4 rounded-xl text-white">
                <div className="text-2xl font-bold">{reports.length}</div>
                <div className="text-xs opacity-90">Total Reports</div>
              </div>
              <div className="bg-gradient-to-r from-yellow-500 to-orange-500 p-4 rounded-xl text-white">
                <div className="text-2xl font-bold">{reports.filter(r => r.status === 'SUBMITTED').length}</div>
                <div className="text-xs opacity-90">Pending</div>
              </div>
              <div className="bg-gradient-to-r from-purple-500 to-indigo-600 p-4 rounded-xl text-white">
                <div className="text-2xl font-bold">{reports.filter(r => r.status === 'IN_PROGRESS').length}</div>
                <div className="text-xs opacity-90">In Progress</div>
              </div>
              <div className="bg-gradient-to-r from-emerald-500 to-teal-600 p-4 rounded-xl text-white">
                <div className="text-2xl font-bold">{reports.filter(r => r.status === 'RESOLVED').length}</div>
                <div className="text-xs opacity-90">Resolved</div>
              </div>
            </div>

            {/* Quick Actions */}
            <div className="space-y-3 mb-8">
              <h3 className="text-sm font-semibold text-gray-700 uppercase tracking-wide">Quick Actions</h3>
              <button className="w-full flex items-center gap-3 p-3 bg-gradient-to-r from-indigo-500 to-purple-600 text-white rounded-xl hover:from-indigo-600 hover:to-purple-700 transition-all duration-200 shadow-lg hover:shadow-xl">
                <i className="fas fa-chart-bar text-lg"></i>
                <span className="font-semibold">Analytics</span>
              </button>
              <button className="w-full flex items-center gap-3 p-3 text-gray-700 hover:bg-gray-100 rounded-xl transition-colors">
                <i className="fas fa-users text-lg"></i>
                <span>Manage Users</span>
              </button>
              <button className="w-full flex items-center gap-3 p-3 text-gray-700 hover:bg-gray-100 rounded-xl transition-colors">
                <i className="fas fa-cog text-lg"></i>
                <span>Settings</span>
              </button>
            </div>

            {/* Filters */}
            <div className="space-y-4">
              <h3 className="text-sm font-semibold text-gray-700 uppercase tracking-wide">Filters</h3>
              
              <div>
                <label className="block text-xs text-gray-500 mb-2">Status</label>
                <select 
                  value={status} 
                  onChange={(e) => setStatus(e.target.value)}
                  className="w-full p-3 text-sm border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all duration-200"
                >
                  <option value="">All Statuses</option>
                  <option value="SUBMITTED">Pending</option>
                  <option value="ACKNOWLEDGED">Acknowledged</option>
                  <option value="IN_PROGRESS">In Progress</option>
                  <option value="RESOLVED">Resolved</option>
                </select>
              </div>
              
              <div>
                <label className="block text-xs text-gray-500 mb-2">Category</label>
                <select 
                  value={category} 
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full p-3 text-sm border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all duration-200"
                >
                  <option value="">All Categories</option>
                  <option value="Pothole">Pothole</option>
                  <option value="Street Light">Street Light</option>
                  <option value="Garbage">Garbage</option>
                  <option value="Water Leak">Water Leak</option>
                  <option value="Sewage">Sewage</option>
                  <option value="Traffic Signal">Traffic Signal</option>
                  <option value="Road Damage">Road Damage</option>
                  <option value="Tree Fall">Tree Fall</option>
                  <option value="Electricity">Electricity</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <button
                onClick={() => fetchReports()}
                disabled={loading}
                className="w-full py-3 bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 disabled:from-gray-400 disabled:to-gray-500 text-white rounded-xl font-semibold transition-all duration-200 shadow-lg hover:shadow-xl disabled:shadow-none"
              >
                {loading ? (
                  <div className="flex items-center justify-center gap-2">
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    Loading...
                  </div>
                ) : (
                  <div className="flex items-center justify-center gap-2">
                    <i className="fas fa-sync-alt"></i>
                    Refresh Reports
                  </div>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Main Content */}
        <div className="flex-1 p-6">

          {/* ================================================================
              GEOSPATIAL INTELLIGENCE SECTION
          ================================================================ */}
          <div className="bg-white/80 backdrop-blur-sm rounded-2xl shadow-xl border border-white/20 p-6 mb-6">
            {/* Header */}
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-gradient-to-r from-blue-500 to-indigo-600 rounded-xl flex items-center justify-center">
                  <i className="fas fa-map-marked-alt text-white"></i>
                </div>
                <div>
                  <h2 className="text-xl font-bold text-gray-900">🗺️ Geospatial Intelligence</h2>
                  <p className="text-sm text-gray-600">Incident map · clusters · heatmap · hotspot detection</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {geoLoading && <div className="w-4 h-4 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>}
                <div className="px-3 py-1 bg-blue-100 text-blue-800 rounded-full text-sm font-medium">{reports.length} Reports</div>
                <button onClick={() => { fetchGeoData(); fetchHotspotsData(); }}
                  className="p-2 text-gray-600 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors" title="Refresh Map">
                  <i className="fas fa-sync-alt"></i>
                </button>
              </div>
            </div>

            {/* Layer Toggles */}
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide mr-1">Layers:</span>
              {([['reports', '📌 Reports'], ['clusters', '📊 Clusters'], ['heatmap', '🌡️ Heatmap'], ['hotspots', '🔥 Hotspots']] as [string, string][]).map(([key, label]) => (
                <button key={key}
                  onClick={() => {
                    const next = { ...showLayer, [key]: !showLayer[key as keyof typeof showLayer] };
                    setShowLayer(next);
                    if (window.map) {
                      if (key === 'reports')  { if (next.reports) fetchGeoData(); else window._reportLayer?.clearLayers(); }
                      if (key === 'clusters') { if (next.clusters) fetchGeoData(); else window._clusterLayer?.clearLayers(); }
                      if (key === 'hotspots') { if (next.hotspots) updateHotspotMarkers(hotspots); else window._hotspotLayer?.clearLayers(); }
                      if (key === 'heatmap')  { if (!next.heatmap && window._heatLayer) { window.map.removeLayer(window._heatLayer); window._heatLayer = null; } else if (next.heatmap) fetchGeoData(); }
                    }
                  }}
                  className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors ${showLayer[key as keyof typeof showLayer] ? 'bg-indigo-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>
                  {label}
                </button>
              ))}
            </div>

            {/* Geo Filter Bar */}
            <div className="flex flex-wrap items-center gap-2 mb-4 p-3 bg-gray-50 rounded-xl border border-gray-200">
              <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Filters:</span>
              <select value={geoFilter.priority} onChange={e => setGeoFilter(f => ({ ...f, priority: e.target.value }))}
                className="text-xs px-2 py-1 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-400">
                <option value="">All Priorities</option>
                <option value="CRITICAL">🔴 Critical</option>
                <option value="HIGH">🟠 High</option>
                <option value="MEDIUM">🟡 Medium</option>
                <option value="LOW">🟢 Low</option>
              </select>
              <select value={geoFilter.category} onChange={e => setGeoFilter(f => ({ ...f, category: e.target.value }))}
                className="text-xs px-2 py-1 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-400">
                <option value="">All Categories</option>
                {['POTHOLE','ROAD_DAMAGE','GARBAGE','WATERLOGGING','DRAINAGE','WATER_LEAKAGE','STREETLIGHT','OPEN_MANHOLE','ILLEGAL_DUMPING','PUBLIC_INFRASTRUCTURE','OTHER'].map(c =>
                  <option key={c} value={c}>{c}</option>)}
              </select>
              <select value={geoFilter.status} onChange={e => setGeoFilter(f => ({ ...f, status: e.target.value }))}
                className="text-xs px-2 py-1 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-400">
                <option value="">All Statuses</option>
                <option value="SUBMITTED">Pending</option>
                <option value="ACKNOWLEDGED">Acknowledged</option>
                <option value="IN_PROGRESS">In Progress</option>
                <option value="RESOLVED">Resolved</option>
              </select>
              <input type="date" value={geoFilter.startDate} onChange={e => setGeoFilter(f => ({ ...f, startDate: e.target.value }))}
                className="text-xs px-2 py-1 border border-gray-300 rounded-lg" placeholder="From" />
              <input type="date" value={geoFilter.endDate} onChange={e => setGeoFilter(f => ({ ...f, endDate: e.target.value }))}
                className="text-xs px-2 py-1 border border-gray-300 rounded-lg" placeholder="To" />
              <button onClick={() => { fetchGeoData(); fetchHotspotsData(); }}
                className="px-3 py-1 bg-indigo-600 text-white text-xs rounded-lg hover:bg-indigo-700 transition-colors font-semibold">
                Apply
              </button>
              <button onClick={() => { setGeoFilter({ priority: '', category: '', status: '', startDate: '', endDate: '' }); setTimeout(() => { fetchGeoData(); fetchHotspotsData(); }, 50); }}
                className="px-3 py-1 bg-gray-200 text-gray-700 text-xs rounded-lg hover:bg-gray-300 transition-colors">
                Clear
              </button>
            </div>

            {/* Map Canvas */}
            <div id="admin-map" className="rounded-xl overflow-hidden shadow-lg" style={{ height: '500px' }}></div>

            {/* Map Legend */}
            <div className="flex flex-wrap items-center gap-4 mt-3 text-xs text-gray-600">
              <span className="font-semibold">Legend:</span>
              {[['#dc2626','CRITICAL'],['#ea580c','HIGH'],['#d97706','MEDIUM'],['#16a34a','LOW'],['#6b7280','Unknown']].map(([c,l])=>(
                <div key={l} className="flex items-center gap-1">
                  <div style={{width:10,height:10,borderRadius:'50%',background:c}}></div><span>{l}</span>
                </div>
              ))}
              <span className="ml-2">📌 = Report</span>
              <span>📊 = Cluster (count)</span>
              <span>🔥 = Hotspot</span>
            </div>

            {/* Hotspot Summary Panel */}
            {hotspots.length > 0 && (
              <div className="mt-4 p-4 bg-gradient-to-br from-red-50 to-orange-50 rounded-xl border border-red-200">
                <div className="flex items-center gap-2 mb-3">
                  <span className="text-base">🔥</span>
                  <h3 className="font-bold text-gray-900 text-sm">Civic Hotspots Detected</h3>
                  <span className="ml-auto px-2 py-0.5 bg-red-100 text-red-800 text-xs rounded-full font-semibold">{hotspots.length} area{hotspots.length !== 1 ? 's' : ''}</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
                  {hotspots.slice(0, 6).map((h: any, i: number) => {
                    const riskColor = h.riskLevel === 'HIGH' ? '#dc2626' : h.riskLevel === 'MEDIUM' ? '#d97706' : '#16a34a';
                    return (
                      <button key={i}
                        onClick={() => { if (window.map) window.map.setView([h.center.lat, h.center.lng], 14); }}
                        className="text-left p-3 bg-white rounded-lg border border-gray-200 hover:border-indigo-400 hover:shadow-md transition-all">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs font-bold text-gray-900">{h.category}</span>
                          <span style={{ background: riskColor, color: 'white', padding: '1px 6px', borderRadius: 4, fontSize: '9px', fontWeight: 700 }}>{h.riskLevel}</span>
                        </div>
                        <div className="text-xs text-gray-600">{h.incidentCount} incident{h.incidentCount !== 1 ? 's' : ''} · {h.radius.toFixed(1)} km radius</div>
                        <div className="text-xs text-gray-500 mt-0.5">Priority weight: {h.priorityWeight.toFixed(2)}</div>
                      </button>
                    );
                  })}
                </div>
                {hotspots.length > 6 && <p className="text-xs text-gray-500 mt-2">+{hotspots.length - 6} more hotspot areas detected.</p>}
              </div>
            )}
          </div>


        {/* Analytics Section */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
          <div className="bg-white/80 backdrop-blur-sm rounded-2xl shadow-xl border border-white/20 p-6" style={{height:'280px'}}>
            <h3 className="font-semibold text-gray-900 mb-3">Reports per Category</h3>
            <div style={{position:'relative',height:'220px'}}>
              <canvas id="chartCategory"></canvas>
            </div>
          </div>
          <div className="bg-white/80 backdrop-blur-sm rounded-2xl shadow-xl border border-white/20 p-6" style={{height:'280px'}}>
            <h3 className="font-semibold text-gray-900 mb-3">Status Distribution</h3>
            <div style={{position:'relative',height:'220px'}}>
              <canvas id="chartStatus"></canvas>
            </div>
          </div>
          <div className="bg-white/80 backdrop-blur-sm rounded-2xl shadow-xl border border-white/20 p-6" style={{height:'280px'}}>
            <h3 className="font-semibold text-gray-900 mb-3">Reports Over Time</h3>
            <div style={{position:'relative',height:'220px'}}>
              <canvas id="chartTime"></canvas>
            </div>
          </div>
        </div>

        {/* Reports Table */}
          <div className="bg-white/80 backdrop-blur-sm rounded-2xl shadow-xl border border-white/20 p-6">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-gradient-to-r from-purple-500 to-pink-600 rounded-xl flex items-center justify-center">
                  <i className="fas fa-list text-white"></i>
                </div>
                <div>
                  <h2 className="text-xl font-bold text-gray-900">Reports Management</h2>
                  <p className="text-sm text-gray-600">Manage and track all reported issues</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder="Search by id, category, citizen..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
                />
                <div className="px-3 py-1 bg-gray-100 text-gray-700 rounded-full text-sm font-medium">
                  {reports.length} Total
                </div>
              </div>
            </div>
            {loadError && (
              <div className="mb-4 p-3 rounded-lg border border-red-200 bg-red-50 text-red-700 text-sm">
                {loadError}
              </div>
            )}

            {/* BUG FIX: derive filtered list from canonical `reports` state — never mutate reports directly */}
            {(() => {
              const q = searchQuery.toLowerCase();
              const displayedReports = q
                ? reports.filter((r: any) =>
                    (r.id || '').toLowerCase().includes(q) ||
                    (r.category || '').toLowerCase().includes(q) ||
                    (r.citizen?.name || '').toLowerCase().includes(q)
                  )
                : reports;
              return displayedReports.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="min-w-full">
                  <thead>
                    <tr className="bg-gray-50">
                      <th className="text-left p-4 font-semibold text-gray-700">ID</th>
                      <th className="text-left p-4 font-semibold text-gray-700">Category</th>
                      <th className="text-left p-4 font-semibold text-gray-700">Status</th>
                      <th className="text-left p-4 font-semibold text-gray-700">Priority</th>
                      <th className="text-left p-4 font-semibold text-gray-700">Created</th>
                      <th className="text-left p-4 font-semibold text-gray-700">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {displayedReports.map((report, index) => (
                      <tr key={report.id} className="border-t border-gray-100 hover:bg-gray-50 transition-colors">
                        <td className="p-4 text-sm text-gray-600 font-mono">
                          {report.id.slice(-8)}
                        </td>
                        <td className="p-4">
                          <div className="flex items-center gap-2">
                            <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                            <span className="font-medium text-gray-900">{report.category}</span>
                          </div>
                        </td>
                        <td className="p-4">
                          <span 
                            className="px-3 py-1 rounded-full text-xs font-semibold text-white"
                            style={{ backgroundColor: getStatusColor(report.status) }}
                          >
                            {getDisplayStatus(report.status)}
                          </span>
                        </td>
                        <td className="p-4">
                          <span 
                            className="px-3 py-1 rounded-full text-xs font-semibold text-white"
                            style={{ backgroundColor: getPriorityColor(report.priority) }}
                          >
                            {report.priority || 'Medium'}
                          </span>
                        </td>
                        <td className="p-4 text-sm text-gray-600">
                          {new Date(report.createdAt).toLocaleDateString()}
                        </td>
                        <td className="p-4">
                          <button
                            onClick={() => { setSelectedReport(report); setShowModal(true); }}
                            className="px-4 py-2 bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 text-white rounded-lg text-sm font-semibold transition-all duration-200 shadow-md hover:shadow-lg"
                          >
                            <i className="fas fa-eye mr-1"></i>
                            View Details
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="text-center py-12">
                <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <i className="fas fa-inbox text-gray-400 text-2xl"></i>
                </div>
                <h3 className="text-lg font-semibold text-gray-900 mb-2">No reports found</h3>
                <p className="text-gray-600">
                  {token ? 'No reports match your current filters. Try adjusting your filter settings.' : 'Please authenticate first'}
                </p>
              </div>
            );
            })()}
          </div>
        </div>
      </div>

      {/* Modal */}
      {showModal && selectedReport && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0, 0, 0, 0.5)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000
        }}>
          <div style={{
            background: 'white',
            borderRadius: '1rem',
            padding: '2rem',
            maxWidth: '600px',
            width: '90%',
            maxHeight: '80vh',
            overflow: 'auto',
            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <h3 style={{ fontSize: '1.5rem', fontWeight: '700', color: '#1f2937', margin: 0 }}>
                Report Details
              </h3>
              <button
                onClick={() => setShowModal(false)}
                style={{
                  background: 'none',
                  border: 'none',
                  fontSize: '1.5rem',
                  cursor: 'pointer',
                  color: '#6b7280'
                }}
              >
                ×
              </button>
            </div>
            
            <div style={{ marginBottom: '1.5rem' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
                <div>
                  <label style={{ fontSize: '0.875rem', fontWeight: '600', color: '#374151', display: 'block', marginBottom: '0.25rem' }}>Status</label>
                  {/* BUG FIX: option values are Prisma ReportStatus enum values, not display labels */}
                  <select
                    value={selectedReport.status}
                    onChange={(e) => setSelectedReport({...selectedReport, status: e.target.value})}
                    style={{
                      width: '100%',
                      border: '2px solid #e5e7eb',
                      borderRadius: '0.5rem',
                      padding: '0.75rem',
                      fontSize: '0.875rem'
                    }}
                  >
                    <option value="SUBMITTED">Pending</option>
                    <option value="ACKNOWLEDGED">Acknowledged</option>
                    <option value="IN_PROGRESS">In Progress</option>
                    <option value="RESOLVED">Resolved</option>
                    <option value="REJECTED">Rejected</option>
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: '0.875rem', fontWeight: '600', color: '#374151', display: 'block', marginBottom: '0.25rem' }}>Priority</label>
                  <select
                    value={selectedReport.priority}
                    onChange={(e) => setSelectedReport({...selectedReport, priority: e.target.value})}
                    style={{
                      width: '100%',
                      border: '2px solid #e5e7eb',
                      borderRadius: '0.5rem',
                      padding: '0.75rem',
                      fontSize: '0.875rem'
                    }}
                  >
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                    <option value="Critical">Critical</option>
                  </select>
                </div>
              </div>
              
              <div style={{ marginBottom: '1rem' }}>
                <label style={{ fontSize: '0.875rem', fontWeight: '600', color: '#374151', display: 'block', marginBottom: '0.25rem' }}>Description</label>
                <div style={{
                  border: '2px solid #e5e7eb',
                  borderRadius: '0.5rem',
                  padding: '0.75rem',
                  fontSize: '0.875rem',
                  background: '#f9fafb',
                  minHeight: '100px'
                }}>
                  {selectedReport.description || 'No description provided'}
                </div>
              </div>
              
              {selectedReport.mediaUrl && (
                <div style={{ marginBottom: '1rem' }}>
                  <label style={{ fontSize: '0.875rem', fontWeight: '600', color: '#374151', display: 'block', marginBottom: '0.25rem' }}>Media Evidence</label>
                  <div style={{
                    border: '2px solid #e5e7eb',
                    borderRadius: '0.5rem',
                    overflow: 'hidden',
                    background: '#f9fafb'
                  }}>
                    {/* Check if it's an absolute URL or a relative path from the API */}
                    <img 
                      src={selectedReport.mediaUrl.startsWith('http') ? selectedReport.mediaUrl : `http://localhost:4000${selectedReport.mediaUrl.startsWith('/') ? '' : '/'}${selectedReport.mediaUrl}`} 
                      alt="Report evidence" 
                      style={{ width: '100%', maxHeight: '300px', objectFit: 'contain', display: 'block' }}
                      onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                    />
                  </div>
                </div>
              )}
              
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
                <div>
                  <label style={{ fontSize: '0.875rem', fontWeight: '600', color: '#374151', display: 'block', marginBottom: '0.25rem' }}>Category</label>
                  <div style={{ fontSize: '0.875rem', color: '#6b7280' }}>{selectedReport.category}</div>
                </div>
                <div>
                  <label style={{ fontSize: '0.875rem', fontWeight: '600', color: '#374151', display: 'block', marginBottom: '0.25rem' }}>Created</label>
                  <div style={{ fontSize: '0.875rem', color: '#6b7280' }}>{new Date(selectedReport.createdAt).toLocaleString()}</div>
                </div>
              </div>
            </div>

            {/* AI Analysis Panel */}
            {selectedReport.aiAnalysisStatus && selectedReport.aiAnalysisStatus !== 'PENDING' && (
              <div style={{ marginBottom: '1.5rem', padding: '1rem', background: 'linear-gradient(135deg, #eff6ff, #f0fdf4)', borderRadius: '0.75rem', border: '1px solid #bfdbfe' }}>
                <div style={{ fontWeight: '600', fontSize: '0.875rem', color: '#1e40af', marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span>🤖</span> AI Analysis
                  <span style={{ fontSize: '0.65rem', background: selectedReport.aiAnalysisStatus === 'COMPLETED' ? '#dcfce7' : selectedReport.aiAnalysisStatus === 'FAILED' ? '#fee2e2' : '#fef3c7', color: selectedReport.aiAnalysisStatus === 'COMPLETED' ? '#166534' : selectedReport.aiAnalysisStatus === 'FAILED' ? '#991b1b' : '#92400e', padding: '2px 8px', borderRadius: '9999px', fontWeight: '600' }}>
                    {selectedReport.aiAnalysisStatus}
                  </span>
                </div>
                {selectedReport.aiAnalysisStatus === 'COMPLETED' && (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', fontSize: '0.8rem' }}>
                    <div><strong>AI Category:</strong> {selectedReport.aiCategory}</div>
                    <div><strong>Confidence:</strong> {selectedReport.aiConfidence}%</div>
                    <div><strong>Severity:</strong> {selectedReport.aiSeverity}</div>
                    <div><strong>Recommended Dept:</strong> {selectedReport.aiRecommendedDepartment}</div>
                    {selectedReport.aiKeywords?.length > 0 && (
                      <div style={{ gridColumn: '1 / -1' }}>
                        <strong>Keywords:</strong>{' '}
                        {selectedReport.aiKeywords.map((k: string, i: number) => (
                          <span key={i} style={{ background: '#e0e7ff', color: '#3730a3', padding: '1px 6px', borderRadius: '4px', marginRight: '4px', fontSize: '0.75rem' }}>{k}</span>
                        ))}
                      </div>
                    )}
                    {selectedReport.aiReasoning && (
                      <div style={{ gridColumn: '1 / -1', fontStyle: 'italic', color: '#4b5563' }}>
                        <strong>Reasoning:</strong> {selectedReport.aiReasoning}
                      </div>
                    )}
                  </div>
                )}
                {/* Cluster Info */}
                {selectedReport.cluster && (
                  <div style={{ marginTop: '0.75rem', padding: '0.5rem', background: 'white', borderRadius: '0.5rem', border: '1px solid #e2e8f0', fontSize: '0.8rem' }}>
                    <div style={{ fontWeight: '600', color: '#7c3aed', marginBottom: '0.25rem' }}>📊 Incident Cluster</div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.25rem' }}>
                      <div><strong>Reports:</strong> {selectedReport.cluster._count?.reports ?? '?'}</div>
                      <div><strong>Priority:</strong> <span style={{ color: selectedReport.cluster.priorityLevel === 'CRITICAL' ? '#dc2626' : selectedReport.cluster.priorityLevel === 'HIGH' ? '#ea580c' : selectedReport.cluster.priorityLevel === 'MEDIUM' ? '#d97706' : '#16a34a', fontWeight: '700' }}>{selectedReport.cluster.priorityLevel ?? 'Calculating...'}</span></div>
                      {selectedReport.cluster.priorityScore != null && (
                        <div style={{ gridColumn: '1 / -1' }}><strong>Score:</strong> {selectedReport.cluster.priorityScore}/100</div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
            {/* ============================================================
                MULTIMODAL INTELLIGENCE PANEL
                Shows: Text Evidence | Vision Evidence | Evidence Fusion
            ============================================================= */}
            {(selectedReport.aiAnalysisStatus !== 'PENDING' || selectedReport.visionAnalysis || selectedReport.fusionState) && (
              <div style={{ marginBottom: '1.5rem', borderRadius: '0.75rem', border: '1px solid #c7d2fe', overflow: 'hidden' }}>
                {/* Header */}
                <div style={{ background: 'linear-gradient(135deg, #4f46e5, #7c3aed)', padding: '0.75rem 1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span style={{ fontSize: '1rem' }}>🧠</span>
                  <span style={{ fontWeight: '700', fontSize: '0.875rem', color: 'white', letterSpacing: '0.01em' }}>Multimodal Intelligence</span>
                  {selectedReport.fusionState && (
                    <span style={{
                      marginLeft: 'auto',
                      fontSize: '0.65rem',
                      fontWeight: '700',
                      padding: '2px 10px',
                      borderRadius: '9999px',
                      background:
                        selectedReport.fusionState === 'AGREEMENT' ? '#d1fae5' :
                        selectedReport.fusionState === 'COMPATIBLE' ? '#fef3c7' :
                        selectedReport.fusionState === 'CONFLICT' ? '#fee2e2' :
                        selectedReport.fusionState === 'VISION_ONLY' ? '#fce7f3' :
                        selectedReport.fusionState === 'TEXT_ONLY' ? '#dbeafe' :
                        selectedReport.fusionState === 'LOW_CONFIDENCE' ? '#fef9c3' :
                        selectedReport.fusionState === 'FAILED' ? '#f3f4f6' : '#e0e7ff',
                      color:
                        selectedReport.fusionState === 'AGREEMENT' ? '#065f46' :
                        selectedReport.fusionState === 'COMPATIBLE' ? '#92400e' :
                        selectedReport.fusionState === 'CONFLICT' ? '#991b1b' :
                        selectedReport.fusionState === 'VISION_ONLY' ? '#831843' :
                        selectedReport.fusionState === 'TEXT_ONLY' ? '#1e3a8a' :
                        selectedReport.fusionState === 'LOW_CONFIDENCE' ? '#713f12' :
                        selectedReport.fusionState === 'FAILED' ? '#6b7280' : '#3730a3',
                    }}>
                      {selectedReport.fusionState}
                    </span>
                  )}
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0', background: '#fff' }}>

                  {/* --- Text Evidence --- */}
                  <div style={{ padding: '0.875rem 1rem', borderRight: '1px solid #e0e7ff', borderBottom: '1px solid #e0e7ff' }}>
                    <div style={{ fontSize: '0.7rem', fontWeight: '700', color: '#4f46e5', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                      <span>📝</span> Text Evidence
                      <span style={{ marginLeft: 'auto', padding: '1px 6px', borderRadius: '4px', background: selectedReport.aiAnalysisStatus === 'COMPLETED' ? '#dcfce7' : selectedReport.aiAnalysisStatus === 'FAILED' ? '#fee2e2' : '#fef3c7', color: selectedReport.aiAnalysisStatus === 'COMPLETED' ? '#166534' : selectedReport.aiAnalysisStatus === 'FAILED' ? '#991b1b' : '#92400e', fontSize: '0.6rem', fontWeight: '600' }}>
                        {selectedReport.aiAnalysisStatus}
                      </span>
                    </div>
                    {selectedReport.aiAnalysisStatus === 'COMPLETED' ? (
                      <div style={{ fontSize: '0.78rem', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                        <div><span style={{ color: '#6b7280' }}>Category:</span> <strong>{selectedReport.aiCategory ?? '—'}</strong></div>
                        <div><span style={{ color: '#6b7280' }}>Confidence:</span> <strong>{selectedReport.aiConfidence != null ? `${selectedReport.aiConfidence.toFixed(0)}%` : '—'}</strong></div>
                        <div><span style={{ color: '#6b7280' }}>Severity:</span> <strong style={{ color: selectedReport.aiSeverity === 'Critical' ? '#dc2626' : selectedReport.aiSeverity === 'High' ? '#ea580c' : '#374151' }}>{selectedReport.aiSeverity ?? '—'}</strong></div>
                      </div>
                    ) : (
                      <div style={{ fontSize: '0.75rem', color: '#9ca3af', fontStyle: 'italic' }}>No text analysis available.</div>
                    )}
                  </div>

                  {/* --- Vision Evidence --- */}
                  <div style={{ padding: '0.875rem 1rem', borderBottom: '1px solid #e0e7ff' }}>
                    <div style={{ fontSize: '0.7rem', fontWeight: '700', color: '#701a75', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                      <span>👁️</span> Vision Evidence
                      {selectedReport.visionAnalysis && (
                        <span style={{ marginLeft: 'auto', padding: '1px 6px', borderRadius: '4px', background: selectedReport.visionAnalysis.status === 'COMPLETED' ? '#fce7f3' : selectedReport.visionAnalysis.status === 'FAILED' ? '#fee2e2' : '#fef3c7', color: selectedReport.visionAnalysis.status === 'COMPLETED' ? '#831843' : selectedReport.visionAnalysis.status === 'FAILED' ? '#991b1b' : '#92400e', fontSize: '0.6rem', fontWeight: '600' }}>
                          {selectedReport.visionAnalysis.status}
                        </span>
                      )}
                    </div>
                    {selectedReport.visionAnalysis?.status === 'COMPLETED' ? (
                      <div style={{ fontSize: '0.78rem', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                        <div><span style={{ color: '#6b7280' }}>Image Usable:</span> <strong>{(selectedReport.visionAnalysis.imageQuality as any)?.usable ? '✅ Yes' : '❌ No'}</strong></div>
                        <div><span style={{ color: '#6b7280' }}>Top Detection:</span> <strong>{(selectedReport.visionAnalysis as any).topCategory ?? ((selectedReport.visionAnalysis.detections as any[])?.[0]?.category) ?? '—'}</strong></div>
                        <div><span style={{ color: '#6b7280' }}>Confidence:</span> <strong>{(selectedReport.visionAnalysis as any).topConfidence != null ? `${((selectedReport.visionAnalysis as any).topConfidence * 100).toFixed(0)}%` : '—'}</strong></div>
                        <div><span style={{ color: '#6b7280' }}>Model:</span> <span style={{ fontSize: '0.7rem', color: '#9ca3af' }}>{selectedReport.visionAnalysis.model ?? 'Unknown'}</span></div>
                      </div>
                    ) : selectedReport.visionAnalysis ? (
                      <div style={{ fontSize: '0.75rem', color: '#9ca3af', fontStyle: 'italic' }}>Vision {selectedReport.visionAnalysis.status?.toLowerCase()}.</div>
                    ) : (
                      <div style={{ fontSize: '0.75rem', color: '#9ca3af', fontStyle: 'italic' }}>No image attached.</div>
                    )}
                  </div>

                  {/* --- Evidence Fusion --- */}
                  <div style={{ gridColumn: '1 / -1', padding: '0.875rem 1rem', background: selectedReport.fusionState === 'CONFLICT' ? '#fff5f5' : selectedReport.fusionState === 'AGREEMENT' ? '#f0fdf4' : '#fafafa' }}>
                    <div style={{ fontSize: '0.7rem', fontWeight: '700', color: '#374151', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '0.6rem' }}>⚖️ Evidence Fusion</div>

                    {/* CONFLICT warning */}
                    {selectedReport.fusionState === 'CONFLICT' && (
                      <div style={{ background: '#fee2e2', border: '1px solid #fca5a5', borderRadius: '0.5rem', padding: '0.5rem 0.75rem', marginBottom: '0.6rem', fontSize: '0.78rem' }}>
                        <div style={{ fontWeight: '700', color: '#991b1b', marginBottom: '0.25rem' }}>⚠ Evidence Conflict Detected</div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#374151' }}>
                          <span style={{ background: '#dbeafe', color: '#1e3a8a', padding: '1px 8px', borderRadius: '4px' }}>Text → {selectedReport.aiCategory}</span>
                          <span style={{ color: '#9ca3af' }}>vs</span>
                          <span style={{ background: '#fce7f3', color: '#831843', padding: '1px 8px', borderRadius: '4px' }}>Vision → {(selectedReport.visionAnalysis as any)?.topCategory ?? '?'}</span>
                        </div>
                      </div>
                    )}

                    {/* COMPATIBLE notice */}
                    {selectedReport.fusionState === 'COMPATIBLE' && (
                      <div style={{ background: '#fef3c7', border: '1px solid #fcd34d', borderRadius: '0.5rem', padding: '0.5rem 0.75rem', marginBottom: '0.6rem', fontSize: '0.78rem', color: '#92400e' }}>
                        ℹ️ Categories are related — considered compatible, not a conflict.
                      </div>
                    )}

                    {/* AGREEMENT celebration */}
                    {selectedReport.fusionState === 'AGREEMENT' && (
                      <div style={{ background: '#d1fae5', border: '1px solid #6ee7b7', borderRadius: '0.5rem', padding: '0.5rem 0.75rem', marginBottom: '0.6rem', fontSize: '0.78rem', color: '#065f46' }}>
                        ✅ Text and vision evidence agree — high confidence result.
                      </div>
                    )}

                    {/* Key fusion metrics */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.5rem', fontSize: '0.78rem', marginBottom: '0.5rem' }}>
                      <div><span style={{ color: '#6b7280' }}>Final Category:</span><br /><strong>{selectedReport.finalCategory ?? '—'}</strong></div>
                      <div>
                        <span style={{ color: '#6b7280' }}>Final Confidence:</span><br />
                        <strong>{selectedReport.fusionConfidence != null ? `${(selectedReport.fusionConfidence * 100).toFixed(0)}%` : '—'}</strong>
                      </div>
                      <div>
                        <span style={{ color: '#6b7280' }}>Visual Verified:</span><br />
                        <strong>{selectedReport.visualVerified ? '✅ Yes (+10 pts)' : '❌ No'}</strong>
                      </div>
                    </div>

                    {/* Reasoning */}
                    {selectedReport.fusionReasoning && (
                      <div style={{ fontSize: '0.73rem', color: '#6b7280', fontStyle: 'italic', borderTop: '1px solid #e5e7eb', paddingTop: '0.5rem', lineHeight: '1.5' }}>
                        <strong style={{ fontStyle: 'normal', color: '#374151' }}>Reasoning:</strong> {selectedReport.fusionReasoning}
                      </div>
                    )}
                  </div>

                </div>
              </div>
            )}

            {/* Weather Context Panel */}
            <div style={{ marginBottom: '1.5rem', padding: '1rem', background: '#f0f9ff', borderRadius: '0.75rem', border: '1px solid #bae6fd' }}>
              <div style={{ fontWeight: '600', fontSize: '0.875rem', color: '#0369a1', marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span>🌤️</span> Local Weather Context
                {weatherLoading && <span style={{ fontSize: '0.75rem', fontWeight: 400, marginLeft: 'auto', fontStyle: 'italic', color: '#38bdf8' }}>Loading...</span>}
              </div>
              
              {weatherContext ? (
                <>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.5rem', fontSize: '0.78rem' }}>
                    <div>
                      <div style={{ color: '#0284c7', fontSize: '0.7rem' }}>Condition</div>
                      <div style={{ fontWeight: 600, color: '#0f172a' }}>{weatherContext.weatherCondition}</div>
                    </div>
                    <div>
                      <div style={{ color: '#0284c7', fontSize: '0.7rem' }}>Temperature</div>
                      <div style={{ fontWeight: 600, color: '#0f172a' }}>{weatherContext.temperature}°C</div>
                    </div>
                    <div>
                      <div style={{ color: '#0284c7', fontSize: '0.7rem' }}>Precipitation</div>
                      <div style={{ fontWeight: 600, color: '#0f172a' }}>{weatherContext.precipitation} mm</div>
                    </div>
                    <div>
                      <div style={{ color: '#0284c7', fontSize: '0.7rem' }}>Wind Speed</div>
                      <div style={{ fontWeight: 600, color: '#0f172a' }}>{weatherContext.windSpeed} km/h</div>
                    </div>
                  </div>

                  {/* Weather Risk Flag */}
                  {weatherContext.riskSignal && weatherContext.riskSignal !== 'NONE' && (
                    <div style={{ marginTop: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.75rem', background: weatherContext.riskSignal === 'HIGH' ? '#fee2e2' : '#fef3c7', padding: '0.35rem 0.75rem', borderRadius: '0.5rem', color: weatherContext.riskSignal === 'HIGH' ? '#991b1b' : '#92400e' }}>
                      <span style={{ fontWeight: 700 }}>⚠️ Weather Impact Context:</span>
                      <span>{weatherContext.riskReason} ({weatherContext.riskSignal})</span>
                    </div>
                  )}
                  
                  <div style={{ marginTop: '0.5rem', fontSize: '0.65rem', color: '#7dd3fc', textAlign: 'right' }}>
                    Data source: {weatherContext.source} (Observed: {new Date(weatherContext.observedAt).toLocaleTimeString()})
                  </div>
                </>
              ) : !weatherLoading ? (
                <div style={{ fontSize: '0.75rem', color: '#64748b', fontStyle: 'italic' }}>
                  Weather data unavailable for this location.
                </div>
              ) : null}
            </div>

            {/* Assignment Panel */}
            <div style={{ marginBottom: '1.5rem', padding: '1rem', background: '#f8fafc', borderRadius: '0.75rem', border: '1px solid #e2e8f0' }}>
              <div style={{ fontWeight: '600', fontSize: '0.875rem', color: '#374151', marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span>🏢</span> Assign to Department
              </div>
              {assignSuccess && (
                <div style={{ color: '#065f46', background: '#d1fae5', padding: '0.5rem 0.75rem', borderRadius: '0.5rem', fontSize: '0.8rem', marginBottom: '0.75rem' }}>
                  ✅ {assignSuccess}
                </div>
              )}
              {assignError && (
                <div style={{ color: '#991b1b', background: '#fee2e2', padding: '0.5rem 0.75rem', borderRadius: '0.5rem', fontSize: '0.8rem', marginBottom: '0.75rem' }}>
                  ⚠️ {assignError}
                </div>
              )}
              {selectedReport.assignments?.length > 0 && (
                <div style={{ marginBottom: '1rem' }}>
                  <div style={{ fontSize: '0.8rem', color: '#4b5563', fontWeight: '600', marginBottom: '0.25rem' }}>Assignment History</div>
                  <div style={{ background: 'white', border: '1px solid #e5e7eb', borderRadius: '0.5rem', maxHeight: '100px', overflowY: 'auto' }}>
                    {selectedReport.assignments.map((a: any) => (
                      <div key={a.id} style={{ padding: '0.5rem', borderBottom: '1px solid #f3f4f6', fontSize: '0.75rem', display: 'grid', gridTemplateColumns: '1fr auto', gap: '0.5rem' }}>
                        <div>
                          <strong>{a.department?.name}</strong> 
                          {a.assignee ? ` • Assigned to: ${a.assignee.name}` : ' • (Unassigned)'}
                        </div>
                        <div style={{ color: '#6b7280' }}>Priority: {a.priority}</div>
                        {a.notes && <div style={{ color: '#6b7280', fontStyle: 'italic', gridColumn: '1 / -1' }}>Note: {a.notes}</div>}
                      </div>
                    ))}
                  </div>
                </div>
              )}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.5rem', alignItems: 'end', marginBottom: '0.75rem' }}>
                <div>
                  <label style={{ fontSize: '0.75rem', color: '#6b7280', display: 'block', marginBottom: '0.25rem' }}>Department</label>
                  <select
                    value={assignDeptId}
                    onChange={e => {
                      setAssignDeptId(e.target.value);
                      const existing = selectedReport.assignments?.find((a: any) => a.departmentId === e.target.value);
                      if (existing) {
                        setAssignAssigneeId(existing.assigneeId || "");
                        setAssignPriority(existing.priority || 3);
                        setAssignNotes(existing.notes || "");
                      } else {
                        setAssignAssigneeId("");
                        setAssignPriority(3);
                        setAssignNotes("");
                      }
                    }}
                    style={{ width: '100%', border: '1px solid #d1d5db', borderRadius: '0.5rem', padding: '0.5rem 0.75rem', fontSize: '0.875rem', background: 'white' }}
                  >
                    {departments.length === 0
                      ? <option value="">No departments</option>
                      : departments.map((d: any) => <option key={d.id} value={d.id}>{d.name}</option>)
                    }
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: '0.75rem', color: '#6b7280', display: 'block', marginBottom: '0.25rem' }}>Assignee (Optional)</label>
                  <select
                    value={assignAssigneeId}
                    onChange={e => setAssignAssigneeId(e.target.value)}
                    style={{ width: '100%', border: '1px solid #d1d5db', borderRadius: '0.5rem', padding: '0.5rem 0.75rem', fontSize: '0.875rem', background: 'white' }}
                  >
                    <option value="">-- Unassigned --</option>
                    {staffUsers.map((u: any) => <option key={u.id} value={u.id}>{u.name}</option>)}
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: '0.75rem', color: '#6b7280', display: 'block', marginBottom: '0.25rem' }}>Priority</label>
                  <select
                    value={assignPriority}
                    onChange={e => setAssignPriority(Number(e.target.value))}
                    style={{ width: '100%', border: '1px solid #d1d5db', borderRadius: '0.5rem', padding: '0.5rem 0.75rem', fontSize: '0.875rem', background: 'white' }}
                  >
                    <option value={1}>Critical (1)</option>
                    <option value={2}>High (2)</option>
                    <option value={3}>Medium (3)</option>
                    <option value={4}>Low (4)</option>
                  </select>
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: '0.5rem', alignItems: 'end' }}>
                <div>
                  <label style={{ fontSize: '0.75rem', color: '#6b7280', display: 'block', marginBottom: '0.25rem' }}>Notes (optional)</label>
                  <input
                    type="text"
                    value={assignNotes}
                    onChange={e => setAssignNotes(e.target.value)}
                    placeholder="e.g. Urgent — road blocked"
                    style={{ width: '100%', border: '1px solid #d1d5db', borderRadius: '0.5rem', padding: '0.5rem 0.75rem', fontSize: '0.875rem', background: 'white' }}
                  />
                </div>
                <button
                  onClick={assignReport}
                  disabled={assigning || !assignDeptId || departments.length === 0}
                  style={{ padding: '0.5rem 1.25rem', background: assigning ? '#9ca3af' : '#6366f1', color: 'white', border: 'none', borderRadius: '0.5rem', fontSize: '0.875rem', fontWeight: '600', cursor: assigning ? 'default' : 'pointer', whiteSpace: 'nowrap', height: '38px' }}
                >
                  {assigning ? 'Assigning…' : 'Assign / Update'}
                </button>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end' }}>
              <button
                onClick={() => setShowModal(false)}
                style={{
                  background: '#6b7280',
                  color: 'white',
                  border: 'none',
                  borderRadius: '0.5rem',
                  padding: '0.75rem 1.5rem',
                  fontSize: '0.875rem',
                  fontWeight: '600',
                  cursor: 'pointer'
                }}
              >
                Cancel
              </button>
              <button
                onClick={() => updateReportStatus(selectedReport.id, selectedReport.status)}
                style={{
                  background: '#10b981',
                  color: 'white',
                  border: 'none',
                  borderRadius: '0.5rem',
                  padding: '0.75rem 1.5rem',
                  fontSize: '0.875rem',
                  fontWeight: '600',
                  cursor: 'pointer'
                }}
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Live Toast */}
      {toast && (
        <div style={{
          position: 'fixed', bottom: 24, right: 24, zIndex: 9999,
          background: '#1f2937', color: 'white', padding: '0.75rem 1.25rem',
          borderRadius: '0.75rem', boxShadow: '0 10px 25px rgba(0,0,0,0.3)',
          fontSize: '0.875rem', display: 'flex', alignItems: 'center', gap: '0.5rem'
        }}>
          <span>🔔</span> {toast}
        </div>
      )}
    </div>
  );
}


