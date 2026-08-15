"use client";
import React from 'react';

const API = 'http://localhost:4000';

const STATUS_COLORS: Record<string, string> = {
  SUBMITTED:    '#f59e0b',
  ACKNOWLEDGED: '#8b5cf6',
  IN_PROGRESS:  '#3b82f6',
  RESOLVED:     '#10b981',
};
const STATUS_LABELS: Record<string, string> = {
  SUBMITTED:    'Pending',
  ACKNOWLEDGED: 'Acknowledged',
  IN_PROGRESS:  'In Progress',
  RESOLVED:     'Resolved',
};
const PRIORITY_LABELS: Record<number, { label: string; color: string }> = {
  1: { label: 'Critical', color: '#ef4444' },
  2: { label: 'High',     color: '#f97316' },
  3: { label: 'Medium',   color: '#f59e0b' },
  4: { label: 'Low',      color: '#6b7280' },
};

export default function DepartmentDashboardPage() {
  const [token, setToken]             = React.useState('');
  const [user, setUser]               = React.useState<any>(null);
  const [assignments, setAssignments] = React.useState<any[]>([]);
  const [unassignedReports, setUnassignedReports] = React.useState<any[]>([]);
  const [departments, setDepartments] = React.useState<any[]>([]);
  const [selectedDeptId, setSelectedDeptId] = React.useState('');
  const [activeTab, setActiveTab]     = React.useState<'MY_TASKS' | 'DEPARTMENT_QUEUE'>('MY_TASKS');
  const [loading, setLoading]         = React.useState(false);
  const [error, setError]             = React.useState('');
  const [updating, setUpdating]       = React.useState<string | null>(null);
  const [toast, setToast]             = React.useState('');
  const [filterStatus, setFilterStatus] = React.useState('');

  const decodeToken = (t: string) => {
    try {
      return JSON.parse(atob(t.split('.')[1]));
    } catch { return null; }
  };

  React.useEffect(() => {
    const t = localStorage.getItem('auth_token') || '';
    if (!t) { window.location.href = '/login'; return; }
    setToken(t);
    const decoded = decodeToken(t);
    setUser(decoded);
    if (decoded?.role !== 'STAFF' && decoded?.role !== 'ADMIN') {
      window.location.href = '/login';
      return;
    }
    fetchDepartments(t);
    const savedDept = localStorage.getItem('active_dept_id');
    if (savedDept) setSelectedDeptId(savedDept);
  }, []);

  React.useEffect(() => {
    if (token && selectedDeptId && user) {
      fetchAssignments();
      if (activeTab === 'DEPARTMENT_QUEUE') {
        fetchUnassignedReports();
      }
    }
  }, [token, selectedDeptId, activeTab, user]);

  React.useEffect(() => {
    const io = (window as any).io;
    if (!io || !token || !selectedDeptId) return;
    const socket = io(API, {
      auth: { token, departmentId: selectedDeptId }
    });
    socket.on('assignment:update', () => {
       fetchAssignments(); fetchUnassignedReports();
       showToast('Assignment updated');
    });
    socket.on('report:update', () => {
       fetchAssignments(); fetchUnassignedReports();
       showToast('Report updated');
    });
    socket.on('report:new', () => {
       fetchUnassignedReports();
       showToast('New unassigned report');
    });
    return () => socket.disconnect();
  }, [token, selectedDeptId]);

  const fetchDepartments = async (t: string) => {
    try {
      const res = await fetch(`${API}/api/departments`, { headers: { Authorization: `Bearer ${t}` } });
      const json = await res.json();
      setDepartments(json.data?.departments || []);
    } catch {}
  };

  const fetchAssignments = async () => {
    if (!selectedDeptId || !user) return;
    setLoading(true); setError('');
    try {
      const isMyTasks = activeTab === 'MY_TASKS';
      const assigneeFilter = isMyTasks ? user.sub : 'unassigned';
      const res = await fetch(`${API}/api/assignments?departmentId=${selectedDeptId}&assigneeId=${assigneeFilter}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Failed to load assignments');
      const json = await res.json();
      setAssignments(json.data?.assignments || []);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const fetchUnassignedReports = async () => {
    if (!selectedDeptId) return;
    try {
      const res = await fetch(`${API}/api/reports/unassigned?departmentId=${selectedDeptId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const json = await res.json();
        setUnassignedReports(json.data?.reports || []);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const claimTask = async (reportId: string, existingAssignmentId?: string) => {
    setUpdating(reportId);
    try {
      let res;
      if (existingAssignmentId) {
        res = await fetch(`${API}/api/assignments/${existingAssignmentId}`, {
          method: 'PUT',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ assigneeId: user.sub })
        });
      } else {
        res = await fetch(`${API}/api/assignments`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ reportId, departmentId: selectedDeptId, assigneeId: user.sub, priority: 3, notes: 'Self assigned' })
        });
      }
      if (!res.ok) throw new Error('Failed to claim task');
      showToast('Task claimed successfully!');
      fetchAssignments();
      fetchUnassignedReports();
    } catch (e: any) {
      showToast(`Error: ${e.message}`);
    } finally {
      setUpdating(null);
    }
  };

  const updateStatus = async (reportId: string, newStatus: string) => {
    setUpdating(reportId);
    try {
      const res = await fetch(`${API}/api/reports/${reportId}`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });
      if (!res.ok) throw new Error('Failed to update status');
      showToast(`Status updated to ${STATUS_LABELS[newStatus] || newStatus}`);
      fetchAssignments();
    } catch (e: any) {
      showToast(`Error: ${e.message}`);
    } finally {
      setUpdating(null);
    }
  };

  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(''), 3500); };
  const logout = () => { localStorage.removeItem('auth_token'); localStorage.removeItem('admin_token'); window.location.href = '/login'; };
  const handleDeptChange = (e: any) => { const val = e.target.value; setSelectedDeptId(val); localStorage.setItem('active_dept_id', val); };

  const stats = React.useMemo(() => {
    if (activeTab === 'DEPARTMENT_QUEUE') return null;
    return {
      total:      assignments.length,
      pending:    assignments.filter(a => a.report?.status === 'SUBMITTED' || a.report?.status === 'ACKNOWLEDGED').length,
      inProgress: assignments.filter(a => a.report?.status === 'IN_PROGRESS').length,
      resolved:   assignments.filter(a => a.report?.status === 'RESOLVED').length,
    };
  }, [assignments, activeTab]);

  const displayedAssignments = filterStatus ? assignments.filter(a => a.report?.status === filterStatus) : assignments;

  return (
    <div style={{ minHeight: '100vh', background: 'linear-gradient(135deg, #f0f4ff 0%, #faf5ff 100%)', fontFamily: 'Inter, ui-sans-serif, system-ui' }}>
      {/* Header */}
      <header style={{ background: 'white', borderBottom: '1px solid #e5e7eb', padding: '0 2rem', height: '64px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'sticky', top: 0, zIndex: 100 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <div style={{ width: 36, height: 36, borderRadius: '10px', background: 'linear-gradient(135deg, #6366f1, #8b5cf6)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontSize: '1.1rem' }}>
            🏛️
          </div>
          <div>
            <div style={{ fontWeight: 700, color: '#111827', fontSize: '1rem' }}>CivicFlow</div>
            <div style={{ fontSize: '0.7rem', color: '#6b7280', marginTop: '1px' }}>Department Dashboard</div>
          </div>
          {/* Department Selector */}
          <div style={{ marginLeft: '2rem' }}>
             <select value={selectedDeptId} onChange={handleDeptChange} style={{ padding: '0.3rem 0.6rem', borderRadius: '0.5rem', border: '1px solid #e5e7eb', fontSize: '0.8rem', background: '#f9fafb' }}>
               <option value="">Select your department...</option>
               {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
             </select>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: '0.875rem', fontWeight: 600, color: '#111827' }}>
              {user?.name || 'Staff User'}
            </div>
            <div style={{ fontSize: '0.75rem', color: '#6b7280' }}>Staff Member</div>
          </div>
          <button onClick={logout} style={{ padding: '0.4rem 0.9rem', background: '#fef2f2', color: '#dc2626', border: '1px solid #fecaca', borderRadius: '0.5rem', fontSize: '0.8rem', fontWeight: 600, cursor: 'pointer' }}>
            Logout
          </button>
        </div>
      </header>

      <main style={{ maxWidth: '1200px', margin: '0 auto', padding: '2rem 1.5rem' }}>
        
        {/* Tabs */}
        {selectedDeptId && (
          <div style={{ display: 'flex', gap: '1rem', marginBottom: '2rem', borderBottom: '2px solid #e5e7eb', paddingBottom: '0.5rem' }}>
            <button 
              onClick={() => setActiveTab('MY_TASKS')} 
              style={{ background: 'none', border: 'none', fontSize: '1rem', fontWeight: 600, color: activeTab === 'MY_TASKS' ? '#6366f1' : '#6b7280', cursor: 'pointer', padding: '0.5rem 1rem', borderBottom: activeTab === 'MY_TASKS' ? '3px solid #6366f1' : '3px solid transparent', marginBottom: '-9px' }}
            >
              📋 My Tasks
            </button>
            <button 
              onClick={() => setActiveTab('DEPARTMENT_QUEUE')} 
              style={{ background: 'none', border: 'none', fontSize: '1rem', fontWeight: 600, color: activeTab === 'DEPARTMENT_QUEUE' ? '#6366f1' : '#6b7280', cursor: 'pointer', padding: '0.5rem 1rem', borderBottom: activeTab === 'DEPARTMENT_QUEUE' ? '3px solid #6366f1' : '3px solid transparent', marginBottom: '-9px' }}
            >
              📥 Department Queue
            </button>
          </div>
        )}

        {!selectedDeptId ? (
          <div style={{ textAlign: 'center', padding: '4rem', color: '#6b7280' }}>
            <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>🏢</div>
            <h3>Please select your department from the header to view tasks.</h3>
          </div>
        ) : (
          <>
            {activeTab === 'MY_TASKS' && stats && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1rem', marginBottom: '2rem' }}>
                {[
                  { label: 'Total Assigned', value: stats.total,      bg: '#eef2ff', accent: '#6366f1', icon: '📋' },
                  { label: 'Pending',        value: stats.pending,     bg: '#fff7ed', accent: '#f97316', icon: '⏳' },
                  { label: 'In Progress',    value: stats.inProgress,  bg: '#eff6ff', accent: '#3b82f6', icon: '🔧' },
                  { label: 'Resolved',       value: stats.resolved,    bg: '#f0fdf4', accent: '#10b981', icon: '✅' },
                ].map(s => (
                  <div key={s.label} style={{ background: s.bg, borderRadius: '1rem', padding: '1.25rem', display: 'flex', alignItems: 'center', gap: '1rem', border: `1px solid ${s.accent}22` }}>
                    <div style={{ fontSize: '1.75rem' }}>{s.icon}</div>
                    <div>
                      <div style={{ fontSize: '1.75rem', fontWeight: 800, color: s.accent, lineHeight: 1 }}>{s.value}</div>
                      <div style={{ fontSize: '0.75rem', color: '#6b7280', marginTop: '0.25rem' }}>{s.label}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Toolbar */}
            <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
              <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 700, color: '#111827', flex: 1 }}>
                {activeTab === 'MY_TASKS' ? 'My Assigned Work Orders' : 'Unassigned Work Orders'}
              </h2>
              {activeTab === 'MY_TASKS' && (
                <select
                  value={filterStatus}
                  onChange={e => setFilterStatus(e.target.value)}
                  style={{ padding: '0.5rem 0.75rem', border: '1px solid #d1d5db', borderRadius: '0.5rem', fontSize: '0.875rem', background: 'white', color: '#374151' }}
                >
                  <option value="">All Statuses</option>
                  <option value="SUBMITTED">Pending</option>
                  <option value="ACKNOWLEDGED">Acknowledged</option>
                  <option value="IN_PROGRESS">In Progress</option>
                  <option value="RESOLVED">Resolved</option>
                </select>
              )}
              <button
                onClick={() => { fetchAssignments(); fetchUnassignedReports(); }}
                disabled={loading}
                style={{ padding: '0.5rem 1rem', background: '#6366f1', color: 'white', border: 'none', borderRadius: '0.5rem', fontSize: '0.875rem', fontWeight: 600, cursor: loading ? 'default' : 'pointer', opacity: loading ? 0.6 : 1 }}
              >
                {loading ? 'Loading…' : '↻ Refresh'}
              </button>
            </div>

            {error && (
              <div style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b', padding: '1rem', borderRadius: '0.75rem', marginBottom: '1.5rem', fontSize: '0.875rem' }}>
                ⚠️ {error}
              </div>
            )}

            {/* List */}
            {activeTab === 'MY_TASKS' ? (
              loading && assignments.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '4rem', color: '#9ca3af' }}>⏳ Loading assignments…</div>
              ) : displayedAssignments.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '4rem', color: '#9ca3af', background: 'white', borderRadius: '1rem', border: '1px solid #e5e7eb' }}>
                  <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>📭</div>
                  <div style={{ fontWeight: 600, color: '#374151', marginBottom: '0.5rem' }}>No work orders found</div>
                </div>
              ) : (
                <div style={{ display: 'grid', gap: '1rem' }}>
                  {displayedAssignments.map((assignment: any) => {
                    const report   = assignment.report || {};
                    const status   = report.status || 'SUBMITTED';
                    const priority = PRIORITY_LABELS[assignment.priority] || PRIORITY_LABELS[3];
                    const isUpdating = updating === report.id;

                    return (
                      <div key={assignment.id} style={{ background: 'white', borderRadius: '1rem', border: '1px solid #e5e7eb', padding: '1.5rem', display: 'grid', gridTemplateColumns: '1fr auto', gap: '1.5rem', alignItems: 'start', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
                        <div>
                          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', marginBottom: '0.75rem', flexWrap: 'wrap' }}>
                            <span style={{ padding: '0.25rem 0.75rem', borderRadius: '999px', fontSize: '0.75rem', fontWeight: 700, background: STATUS_COLORS[status] + '20', color: STATUS_COLORS[status], border: `1px solid ${STATUS_COLORS[status]}44` }}>
                              {STATUS_LABELS[status] || status}
                            </span>
                            <span style={{ padding: '0.25rem 0.75rem', borderRadius: '999px', fontSize: '0.75rem', fontWeight: 700, background: priority.color + '20', color: priority.color, border: `1px solid ${priority.color}44` }}>
                              {priority.label} Priority
                            </span>
                            <span style={{ fontSize: '0.75rem', color: '#9ca3af' }}>{new Date(assignment.createdAt).toLocaleDateString()}</span>
                          </div>
                          <div style={{ fontWeight: 700, color: '#111827', fontSize: '1rem', marginBottom: '0.25rem' }}>{report.category || 'Unknown Category'}</div>
                          {report.description && <div style={{ fontSize: '0.875rem', color: '#374151', marginBottom: '0.5rem' }}>{report.description}</div>}
                          {report.mediaUrl && (
                            <div style={{ marginTop: '0.5rem', marginBottom: '0.5rem', borderRadius: '0.5rem', overflow: 'hidden', border: '1px solid #e5e7eb' }}>
                              <img 
                                src={report.mediaUrl.startsWith('http') ? report.mediaUrl : `http://localhost:4000${report.mediaUrl.startsWith('/') ? '' : '/'}${report.mediaUrl}`} 
                                alt="Report evidence" 
                                style={{ width: '100%', maxHeight: '200px', objectFit: 'contain', display: 'block' }}
                                onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                              />
                            </div>
                          )}
                          {assignment.notes && <div style={{ fontSize: '0.8rem', color: '#6b7280', fontStyle: 'italic', padding: '0.4rem 0.75rem', background: '#f9fafb', borderRadius: '0.5rem', marginTop: '0.5rem', display: 'inline-block' }}>📝 {assignment.notes}</div>}
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', minWidth: '160px' }}>
                          <div style={{ fontSize: '0.7rem', color: '#9ca3af', fontWeight: 600, textTransform: 'uppercase', marginBottom: '0.25rem' }}>Update Status</div>
                          {status !== 'IN_PROGRESS' && status !== 'RESOLVED' && (
                            <button onClick={() => updateStatus(report.id, 'IN_PROGRESS')} disabled={isUpdating} style={{ padding: '0.5rem 0.75rem', background: '#eff6ff', color: '#2563eb', border: '1px solid #bfdbfe', borderRadius: '0.5rem', fontSize: '0.8rem', fontWeight: 600, cursor: 'pointer' }}>🔧 Mark In Progress</button>
                          )}
                          {status !== 'RESOLVED' && (
                            <button onClick={() => updateStatus(report.id, 'RESOLVED')} disabled={isUpdating} style={{ padding: '0.5rem 0.75rem', background: '#f0fdf4', color: '#059669', border: '1px solid #a7f3d0', borderRadius: '0.5rem', fontSize: '0.8rem', fontWeight: 600, cursor: 'pointer' }}>✅ Mark Resolved</button>
                          )}
                          {status === 'RESOLVED' && <div style={{ fontSize: '0.8rem', color: '#10b981', fontWeight: 600, textAlign: 'center', padding: '0.5rem' }}>✅ Complete</div>}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )
            ) : (
              // DEPARTMENT QUEUE
              <div style={{ display: 'grid', gap: '1rem' }}>
                {assignments.map(a => {
                  const report = a.report || {};
                  return (
                    <div key={a.id} style={{ background: 'white', borderRadius: '1rem', border: '1px dashed #6366f1', padding: '1.5rem', display: 'grid', gridTemplateColumns: '1fr auto', gap: '1.5rem', alignItems: 'start' }}>
                       <div>
                         <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', marginBottom: '0.75rem' }}>
                           <span style={{ padding: '0.25rem 0.75rem', borderRadius: '999px', fontSize: '0.75rem', fontWeight: 700, background: '#eef2ff', color: '#6366f1' }}>Admin Assigned</span>
                           <span style={{ fontSize: '0.75rem', color: '#9ca3af' }}>{new Date(a.createdAt).toLocaleDateString()}</span>
                         </div>
                         <div style={{ fontWeight: 700, color: '#111827', fontSize: '1rem', marginBottom: '0.25rem' }}>{report.category}</div>
                         {report.description && <div style={{ fontSize: '0.875rem', color: '#374151', marginBottom: '0.5rem' }}>{report.description}</div>}
                         {report.mediaUrl && (
                            <div style={{ marginTop: '0.5rem', marginBottom: '0.5rem', borderRadius: '0.5rem', overflow: 'hidden', border: '1px solid #e5e7eb' }}>
                              <img 
                                src={report.mediaUrl.startsWith('http') ? report.mediaUrl : `http://localhost:4000${report.mediaUrl.startsWith('/') ? '' : '/'}${report.mediaUrl}`} 
                                alt="Report evidence" 
                                style={{ width: '100%', maxHeight: '200px', objectFit: 'contain', display: 'block' }}
                                onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                              />
                            </div>
                          )}
                       </div>
                       <button onClick={() => claimTask(report.id, a.id)} disabled={updating === report.id} style={{ padding: '0.5rem 1rem', background: '#6366f1', color: 'white', border: 'none', borderRadius: '0.5rem', fontSize: '0.875rem', fontWeight: 600, cursor: 'pointer' }}>
                         {updating === report.id ? 'Claiming...' : 'Claim Task'}
                       </button>
                    </div>
                  );
                })}
                {unassignedReports.map(report => (
                  <div key={report.id} style={{ background: 'white', borderRadius: '1rem', border: '1px solid #e5e7eb', padding: '1.5rem', display: 'grid', gridTemplateColumns: '1fr auto', gap: '1.5rem', alignItems: 'start' }}>
                       <div>
                         <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', marginBottom: '0.75rem' }}>
                           <span style={{ padding: '0.25rem 0.75rem', borderRadius: '999px', fontSize: '0.75rem', fontWeight: 700, background: '#f3f4f6', color: '#4b5563' }}>Unassigned Report</span>
                           <span style={{ fontSize: '0.75rem', color: '#9ca3af' }}>{new Date(report.createdAt).toLocaleDateString()}</span>
                         </div>
                         <div style={{ fontWeight: 700, color: '#111827', fontSize: '1rem', marginBottom: '0.25rem' }}>{report.category}</div>
                         {report.description && <div style={{ fontSize: '0.875rem', color: '#374151', marginBottom: '0.5rem' }}>{report.description}</div>}
                         {report.mediaUrl && (
                            <div style={{ marginTop: '0.5rem', marginBottom: '0.5rem', borderRadius: '0.5rem', overflow: 'hidden', border: '1px solid #e5e7eb' }}>
                              <img 
                                src={report.mediaUrl.startsWith('http') ? report.mediaUrl : `http://localhost:4000${report.mediaUrl.startsWith('/') ? '' : '/'}${report.mediaUrl}`} 
                                alt="Report evidence" 
                                style={{ width: '100%', maxHeight: '200px', objectFit: 'contain', display: 'block' }}
                                onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                              />
                            </div>
                          )}
                       </div>
                       <button onClick={() => claimTask(report.id)} disabled={updating === report.id} style={{ padding: '0.5rem 1rem', background: '#6366f1', color: 'white', border: 'none', borderRadius: '0.5rem', fontSize: '0.875rem', fontWeight: 600, cursor: 'pointer' }}>
                         {updating === report.id ? 'Claiming...' : 'Claim Task'}
                       </button>
                  </div>
                ))}
                {assignments.length === 0 && unassignedReports.length === 0 && !loading && (
                   <div style={{ textAlign: 'center', padding: '4rem', color: '#9ca3af', background: 'white', borderRadius: '1rem', border: '1px solid #e5e7eb' }}>
                      <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>🎉</div>
                      <div style={{ fontWeight: 600, color: '#374151' }}>Queue is empty!</div>
                   </div>
                )}
              </div>
            )}
          </>
        )}
      </main>

      {/* Toast */}
      {toast && (
        <div style={{ position: 'fixed', bottom: 24, right: 24, zIndex: 9999, background: '#1f2937', color: 'white', padding: '0.75rem 1.25rem', borderRadius: '0.75rem', boxShadow: '0 10px 25px rgba(0,0,0,0.3)', fontSize: '0.875rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          🔔 {toast}
        </div>
      )}
    </div>
  );
}
