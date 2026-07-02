import { useState, useEffect } from 'react';
import {
  MapPin, Users, Package, Calendar, Clock, CheckCircle2,
  AlertCircle, Search, ChevronDown, ChevronUp, Building2, HardHat,
} from 'lucide-react';
import { fetchProjects } from '../services/apiService';
import { formatDate } from '../services/dateUtils';

const STATUS_MAP = {
  active:     { label: 'Active',     color: 'bg-green-100 text-green-700'  },
  ongoing:    { label: 'Ongoing',    color: 'bg-blue-100 text-blue-700'    },
  completed:  { label: 'Completed',  color: 'bg-slate-100 text-slate-600'  },
  on_hold:    { label: 'On Hold',    color: 'bg-amber-100 text-amber-700'  },
  cancelled:  { label: 'Cancelled',  color: 'bg-red-100 text-red-600'      },
};

function StatusBadge({ status }) {
  const s = STATUS_MAP[status] || { label: status, color: 'bg-slate-100 text-slate-600' };
  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded-full ${s.color}`} style={{ fontSize: '12px', fontWeight: 500 }}>
      {s.label}
    </span>
  );
}

function ProjectCard({ project }) {
  const [expanded, setExpanded] = useState(false);

  const employees = Array.isArray(project.employees) ? project.employees
    : (project.employees ? JSON.parse(project.employees) : []);
  const materials = Array.isArray(project.materials) ? project.materials
    : (project.materials ? JSON.parse(project.materials) : []);

  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden hover:shadow-md transition-shadow">
      {/* Card header */}
      <div className="px-5 py-4 flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <h3 className="text-slate-800 font-semibold truncate" style={{ fontSize: '15px' }}>{project.title}</h3>
            <StatusBadge status={project.status} />
          </div>
          <div className="flex items-center gap-1.5 text-slate-500" style={{ fontSize: '13px' }}>
            <MapPin className="w-3.5 h-3.5 text-orange-400 flex-shrink-0" />
            <span>{project.location}</span>
          </div>
          {project.client && (
            <div className="flex items-center gap-1.5 text-slate-400 mt-0.5" style={{ fontSize: '12px' }}>
              <Building2 className="w-3 h-3 flex-shrink-0" />
              <span>Client: {project.client}</span>
            </div>
          )}
        </div>
        <button
          onClick={() => setExpanded(e => !e)}
          className="p-1.5 text-slate-400 hover:text-orange-500 hover:bg-orange-50 rounded-lg transition-colors flex-shrink-0"
        >
          {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
      </div>

      {/* Quick stats row */}
      <div className="grid grid-cols-3 divide-x divide-slate-100 border-t border-slate-100">
        <div className="px-4 py-3 text-center">
          <p className="text-slate-800 font-semibold" style={{ fontSize: '18px' }}>{employees.length}</p>
          <p className="text-slate-400" style={{ fontSize: '11px' }}>Employees</p>
        </div>
        <div className="px-4 py-3 text-center">
          <p className="text-slate-800 font-semibold" style={{ fontSize: '18px' }}>{materials.length}</p>
          <p className="text-slate-400" style={{ fontSize: '11px' }}>Materials</p>
        </div>
        <div className="px-4 py-3 text-center">
          <p className="text-slate-800 font-semibold truncate" style={{ fontSize: '13px' }}>
            {project.start_date ? formatDate(project.start_date) : '—'}
          </p>
          <p className="text-slate-400" style={{ fontSize: '11px' }}>Started</p>
        </div>
      </div>

      {/* Expanded detail */}
      {expanded && (
        <div className="border-t border-slate-100 px-5 py-4 space-y-4 bg-slate-50/40">
          {project.description && (
            <div>
              <p className="text-slate-500 mb-1" style={{ fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Description</p>
              <p className="text-slate-700" style={{ fontSize: '13px' }}>{project.description}</p>
            </div>
          )}

          {/* Employees */}
          {employees.length > 0 && (
            <div>
              <p className="text-slate-500 mb-2 flex items-center gap-1.5" style={{ fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                <Users className="w-3 h-3" /> Assigned Employees
              </p>
              <div className="flex flex-wrap gap-2">
                {employees.map((e, i) => (
                  <span key={i} className="flex items-center gap-1.5 px-2.5 py-1 bg-white border border-slate-200 rounded-full text-slate-700" style={{ fontSize: '12px' }}>
                    <HardHat className="w-3 h-3 text-orange-400" />
                    {typeof e === 'object' ? e.name : e}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Materials */}
          {materials.length > 0 && (
            <div>
              <p className="text-slate-500 mb-2 flex items-center gap-1.5" style={{ fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                <Package className="w-3 h-3" /> Materials Deployed
              </p>
              <div className="space-y-1.5">
                {materials.map((m, i) => (
                  <div key={i} className="flex items-center justify-between px-3 py-2 bg-white border border-slate-100 rounded-lg">
                    <span className="text-slate-700" style={{ fontSize: '13px' }}>{typeof m === 'object' ? m.name : m}</span>
                    {typeof m === 'object' && m.qty && (
                      <span className="text-slate-500 font-medium" style={{ fontSize: '12px' }}>{m.qty} {m.unit || 'pcs'}</span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Dates */}
          <div className="flex gap-4 flex-wrap">
            {project.start_date && (
              <div className="flex items-center gap-1.5 text-slate-500" style={{ fontSize: '12px' }}>
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                Start: {formatDate(project.start_date)}
              </div>
            )}
            {project.end_date && (
              <div className="flex items-center gap-1.5 text-slate-500" style={{ fontSize: '12px' }}>
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                End: {formatDate(project.end_date)}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function ProjectOverview() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading]   = useState(true);
  const [search, setSearch]     = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  useEffect(() => {
    fetchProjects().then(setProjects).catch(() => {}).finally(() => setLoading(false));
  }, []);

  const filtered = projects.filter(p => {
    const q = search.toLowerCase();
    return (p.title?.toLowerCase().includes(q) || p.location?.toLowerCase().includes(q) || p.client?.toLowerCase().includes(q))
      && (statusFilter === 'all' || p.status === statusFilter);
  });

  const active    = projects.filter(p => ['active','ongoing'].includes(p.status)).length;
  const completed = projects.filter(p => p.status === 'completed').length;
  const onHold    = projects.filter(p => p.status === 'on_hold').length;

  return (
    <div className="space-y-5">
      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: 'Total Projects', value: projects.length, icon: HardHat,     color: 'bg-slate-100 text-slate-600'  },
          { label: 'Active',         value: active,          icon: CheckCircle2, color: 'bg-green-100 text-green-600'  },
          { label: 'Completed',      value: completed,       icon: CheckCircle2, color: 'bg-blue-100 text-blue-600'    },
          { label: 'On Hold',        value: onHold,          icon: AlertCircle,  color: 'bg-amber-100 text-amber-600'  },
        ].map(s => (
          <div key={s.label} className="bg-white rounded-xl border border-slate-200 p-4 flex items-center gap-3">
            <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${s.color}`}><s.icon className="w-5 h-5" /></div>
            <div>
              <p className="text-slate-800 font-semibold" style={{ fontSize: '22px' }}>{s.value}</p>
              <p className="text-slate-400" style={{ fontSize: '12px' }}>{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Toolbar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input type="text" placeholder="Search project, location, client…" value={search} onChange={e => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-lg outline-none focus:border-orange-400 text-slate-700" style={{ fontSize: '13px' }} />
        </div>
        <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}
          className="px-3 py-2 border border-slate-200 rounded-lg text-slate-600 outline-none focus:border-orange-400" style={{ fontSize: '13px' }}>
          <option value="all">All Status</option>
          {Object.entries(STATUS_MAP).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
        <p className="text-slate-400 ml-auto" style={{ fontSize: '12px' }}>{filtered.length} project(s)</p>
      </div>

      {/* Project cards */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <span className="w-7 h-7 border-2 border-orange-200 border-t-orange-500 rounded-full animate-spin" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 py-20 text-center">
          <HardHat className="w-10 h-10 mx-auto mb-3 text-slate-200" />
          <p className="text-slate-400" style={{ fontSize: '14px' }}>
            {projects.length === 0 ? 'No projects yet. Admin will add projects here.' : 'No projects match your search.'}
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map(p => <ProjectCard key={p.id} project={p} />)}
        </div>
      )}
    </div>
  );
}
