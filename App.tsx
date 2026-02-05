import React, { useState, useEffect, useMemo } from 'react';
import { 
  LayoutDashboard, 
  Car, 
  Map as MapIcon, 
  Settings as SettingsIcon, 
  Plus, 
  Trash2, 
  FileText,
  Save,
  Users,
  MapPin,
  ExternalLink,
  Briefcase,
  Receipt,
  X,
  CreditCard,
  TrendingUp,
  Lock,
  CheckCircle,
  Gauge,
  Moon,
  Sun,
  PieChart,
  Calendar,
  DollarSign,
  AlertTriangle,
  Pencil,
  Power,
  Archive,
  Ban,
  RefreshCw
} from 'lucide-react';
import { Trip, Vehicle, Settings, TripCalculation, Employee, SavedLocation, Project, Settlement } from './types';
import { DEFAULT_SETTINGS, FUEL_LABELS, SEED_EMPLOYEES, SEED_VEHICLES, SEED_LOCATIONS, SEED_PROJECTS } from './constants';
import { calculateTripCosts, formatCurrency, formatDate, formatRoute } from './utils/calculations';
import { generateTripPDF, generateSummaryPDF } from './services/pdfService';

// --- SHARED COMPONENTS ---

const Modal = ({ children, onClose, title }: { children?: React.ReactNode, onClose: () => void, title: string }) => (
  <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in">
    <div className="bg-white dark:bg-slate-900 rounded-xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto border border-slate-200 dark:border-slate-800">
      <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center sticky top-0 bg-white dark:bg-slate-900 z-10">
        <h3 className="text-xl font-bold text-slate-800 dark:text-slate-100">{title}</h3>
        <button onClick={onClose} className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full text-slate-500 dark:text-slate-400"><X size={20}/></button>
      </div>
      <div className="p-6 text-slate-900 dark:text-slate-200">
        {children}
      </div>
    </div>
  </div>
);

const Sidebar = ({ activeTab, setActiveTab, darkMode, toggleDarkMode }: any) => {
  const menuItems = [
    { id: 'dashboard', label: 'Prehľad', icon: LayoutDashboard },
    { id: 'trips', label: 'Pracovné cesty', icon: MapIcon },
    { id: 'settlements', label: 'Vyúčtovania', icon: Receipt },
    { id: 'employees', label: 'Zamestnanci', icon: Users },
    { id: 'vehicles', label: 'Vozidlá', icon: Car },
    { id: 'projects', label: 'Zákazky', icon: Briefcase },
    { id: 'locations', label: 'Adresár', icon: MapPin },
    { id: 'settings', label: 'Nastavenia', icon: SettingsIcon },
  ];

  return (
    <div className="w-64 bg-slate-900 dark:bg-slate-950 text-white flex-shrink-0 flex flex-col h-screen fixed left-0 top-0 z-20 shadow-xl border-r border-slate-800">
      <div className="p-6">
        <h1 className="text-xl font-bold flex items-center gap-2">
          <span className="bg-blue-600 p-1 rounded-lg shadow-blue-500/50 shadow-lg">CP</span>
          Evidencia
        </h1>
        <p className="text-xs text-slate-400 mt-2 font-medium">Cestovné príkazy SK</p>
      </div>
      <nav className="flex-1 px-4 space-y-1.5 overflow-y-auto">
        {menuItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-all duration-200 ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-lg shadow-blue-900/50' 
                    : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Icon size={18} />
                {item.label}
              </button>
            );
        })}
      </nav>
      <div className="p-4 border-t border-slate-800">
         <button onClick={toggleDarkMode} className="w-full flex items-center justify-center gap-2 bg-slate-800 hover:bg-slate-700 text-slate-300 py-2 rounded-lg text-sm font-medium transition-colors">
            {darkMode ? <><Sun size={16}/> Light Mode</> : <><Moon size={16}/> Dark Mode</>}
         </button>
      </div>
    </div>
  );
};

const Card = ({ title, value, subValue, icon: Icon, colorClass, delay = 0 }: any) => (
  <div className={`bg-white dark:bg-slate-900 p-6 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-800 animate-fade-in`} style={{animationDelay: `${delay}ms`}}>
    <div className="flex justify-between items-start mb-4">
      <div>
        <p className="text-slate-500 dark:text-slate-400 text-xs uppercase font-bold tracking-wider">{title}</p>
        <h3 className="text-3xl font-extrabold text-slate-800 dark:text-white mt-1">{value}</h3>
      </div>
      <div className={`p-3 ${colorClass} bg-opacity-10 rounded-xl`}>
        <Icon size={24} className={colorClass.replace('bg-', 'text-')} />
      </div>
    </div>
    {subValue && <div className="text-sm text-slate-400 dark:text-slate-500 font-medium">{subValue}</div>}
  </div>
);

const Dashboard = ({ trips, settings, vehicles, projects, employees }: any) => {
  const stats = useMemo(() => {
    let totalCost = 0;
    let settledCost = 0;
    let unsettledCost = 0;
    let totalKm = 0;
    const projectCosts: Record<string, number> = {};
    const vehicleCosts: Record<string, number> = {};

    trips.forEach((t: Trip) => {
      const v = vehicles.find((veh: Vehicle) => veh.id === t.vehicleId);
      const c = calculateTripCosts(t, v, settings);
      totalCost += c.totalCost;
      totalKm += t.distanceKm;
      if (t.isSettled) settledCost += c.totalCost; else unsettledCost += c.totalCost;
      const pName = projects.find((p:Project) => p.id === t.projectId)?.name || 'Bez projektu';
      projectCosts[pName] = (projectCosts[pName] || 0) + c.totalCost;
      const vName = v ? `${v.name} (${v.spz})` : 'Neznáme';
      vehicleCosts[vName] = (vehicleCosts[vName] || 0) + c.totalCost;
    });

    return { totalCost, settledCost, unsettledCost, totalKm, tripsCount: trips.length, topProjects: Object.entries(projectCosts).sort((a,b)=>b[1]-a[1]), topVehicles: Object.entries(vehicleCosts).sort((a,b)=>b[1]-a[1]) };
  }, [trips, settings, vehicles, projects, employees]);

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <h2 className="text-3xl font-bold text-slate-800 dark:text-white">Prehľad</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card title="Celkové Náklady" value={formatCurrency(stats.totalCost)} subValue={`${stats.tripsCount} ciest | ${stats.totalKm} km`} icon={DollarSign} colorClass="text-blue-600 bg-blue-600" />
        <Card title="Vyúčtované" value={formatCurrency(stats.settledCost)} subValue="Uzavreté" icon={CheckCircle} colorClass="text-green-600 bg-green-600" delay={100} />
        <Card title="Nevyúčtované" value={formatCurrency(stats.unsettledCost)} subValue="Otvorené" icon={Lock} colorClass="text-orange-500 bg-orange-500" delay={200} />
      </div>
      <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-800">
         <h3 className="font-bold text-lg mb-6 text-slate-800 dark:text-white flex items-center gap-2"><PieChart size={20}/> Náklady podľa projektov</h3>
         <div className="space-y-4">{stats.topProjects.map(([name, amount]) => (<div key={name}><div className="flex justify-between text-sm font-medium mb-1 dark:text-slate-300"><span>{name}</span><span>{formatCurrency(amount)}</span></div><div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-2.5"><div className="bg-blue-600 h-2.5 rounded-full" style={{width: `${(amount / (stats.totalCost || 1)) * 100}%`}}></div></div></div>))}</div>
      </div>
    </div>
  );
};

// --- ENTITY MANAGEMENT (Employees, Vehicles, Projects) ---

const EntityListLayout = ({ title, onAdd, children, isAdding, addForm }: any) => (
    <div className="max-w-5xl mx-auto animate-fade-in">
        <div className="flex justify-between items-center mb-6"><h2 className="text-2xl font-bold text-slate-800 dark:text-white">{title}</h2><button onClick={onAdd} className="bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-lg flex items-center gap-2 shadow-lg shadow-blue-900/20"><Plus size={18}/> Pridať</button></div>
        {isAdding && <div className="bg-white dark:bg-slate-900 p-6 rounded-xl border border-blue-200 dark:border-blue-900 shadow-xl mb-6">{addForm}</div>}
        <div className="space-y-3">{children}</div>
    </div>
);

const EmployeesView = ({ employees, setEmployees, trips }: any) => {
    const [editingId, setEditingId] = useState<string | null>(null);
    const [formData, setFormData] = useState<Partial<Employee>>({});

    const handleSave = () => {
        if (!formData.name) return;
        if (editingId === 'NEW') {
            setEmployees([...employees, { id: crypto.randomUUID(), name: formData.name, address: formData.address, role: formData.role, isActive: true }]);
        } else {
            setEmployees(employees.map((e: Employee) => e.id === editingId ? { ...e, ...formData } : e));
        }
        setEditingId(null); setFormData({});
    };

    const handleDelete = (id: string) => {
        const isUsed = trips.some((t: Trip) => t.employeeId === id);
        if (isUsed) {
            alert("Tento zamestnanec má priradené pracovné cesty. Nemožno ho vymazať. Namiesto toho ho deaktivujte.");
            return;
        }
        if (confirm("Naozaj vymazať?")) setEmployees(employees.filter((e: Employee) => e.id !== id));
    };

    const toggleActive = (e: Employee) => {
        setEmployees(employees.map((x: Employee) => x.id === e.id ? { ...x, isActive: !x.isActive } : x));
    };

    return (
        <EntityListLayout title="Zamestnanci" onAdd={() => { setEditingId('NEW'); setFormData({ isActive: true }); }} isAdding={editingId === 'NEW'} addForm={
            <div className="flex gap-4 items-end">
                <div className="flex-1 space-y-2">
                    <input className="w-full border dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2 rounded dark:text-white" placeholder="Meno" value={formData.name || ''} onChange={e => setFormData({ ...formData, name: e.target.value })} />
                    <input className="w-full border dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2 rounded dark:text-white" placeholder="Adresa" value={formData.address || ''} onChange={e => setFormData({ ...formData, address: e.target.value })} />
                </div>
                <button onClick={handleSave} className="bg-green-600 text-white px-4 py-2 rounded h-10 mb-0.5">Uložiť</button>
                <button onClick={() => setEditingId(null)} className="text-slate-500 px-4 py-2">Zrušiť</button>
            </div>
        }>
            {employees.map((e: Employee) => (
                <div key={e.id} className={`bg-white dark:bg-slate-900 p-4 border dark:border-slate-800 rounded-lg flex justify-between items-center ${!e.isActive ? 'opacity-60 grayscale' : ''}`}>
                    <div className="text-slate-800 dark:text-white">
                        <div className="font-bold flex items-center gap-2">
                            {e.name}
                            {!e.isActive && <span className="text-[10px] bg-slate-200 dark:bg-slate-700 text-slate-500 px-1.5 py-0.5 rounded">NEAKTÍVNY</span>}
                        </div>
                        <div className="text-sm text-slate-500">{e.address}</div>
                    </div>
                    <div className="flex gap-2">
                        <button onClick={() => toggleActive(e)} className={`p-2 rounded-full ${e.isActive ? 'text-green-500 hover:bg-green-50 dark:hover:bg-green-900/20' : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'}`} title={e.isActive ? "Deaktivovať" : "Aktivovať"}>
                            <Power size={18} />
                        </button>
                        <button onClick={() => { setEditingId('EDIT_MODAL'); setFormData(e); }} className="p-2 text-blue-500 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-full"><Pencil size={18} /></button>
                        <button onClick={() => handleDelete(e.id)} className="p-2 text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-full"><Trash2 size={18} /></button>
                    </div>
                </div>
            ))}
            {editingId === 'EDIT_MODAL' && (
                <Modal title="Upraviť zamestnanca" onClose={() => setEditingId(null)}>
                    <div className="space-y-4">
                        <input className="w-full border dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2 rounded dark:text-white" placeholder="Meno" value={formData.name || ''} onChange={e => setFormData({ ...formData, name: e.target.value })} />
                        <input className="w-full border dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2 rounded dark:text-white" placeholder="Adresa" value={formData.address || ''} onChange={e => setFormData({ ...formData, address: e.target.value })} />
                        <div className="flex justify-end gap-2 mt-4">
                            <button onClick={() => setEditingId(null)} className="px-4 py-2 text-slate-500">Zrušiť</button>
                            <button onClick={handleSave} className="bg-blue-600 text-white px-6 py-2 rounded">Uložiť zmeny</button>
                        </div>
                    </div>
                </Modal>
            )}
        </EntityListLayout>
    );
};

const ProjectsView = ({ projects, setProjects, trips }: any) => {
    const [editingId, setEditingId] = useState<string | null>(null);
    const [formData, setFormData] = useState<Partial<Project>>({});

    const handleSave = () => {
        if (!formData.name || !formData.code) return;
        if (editingId === 'NEW') {
            setProjects([...projects, { id: crypto.randomUUID(), ...formData, isActive: true }]);
        } else {
            setProjects(projects.map((p: Project) => p.id === editingId ? { ...p, ...formData } : p));
        }
        setEditingId(null); setFormData({});
    };

    const handleDelete = (id: string) => {
        const isUsed = trips.some((t: Trip) => t.projectId === id);
        if (isUsed) {
            alert("Túto zákazku nemožno vymazať, je použitá v cestách. Deaktivujte ju.");
            return;
        }
        if (confirm("Naozaj vymazať?")) setProjects(projects.filter((p: Project) => p.id !== id));
    };

    const toggleActive = (p: Project) => {
        setProjects(projects.map((x: Project) => x.id === p.id ? { ...x, isActive: !x.isActive } : x));
    };

    return (
        <EntityListLayout title="Zákazky" onAdd={() => { setEditingId('NEW'); setFormData({ isActive: true }); }} isAdding={editingId === 'NEW'} addForm={
            <div className="flex gap-4 items-end">
                <input className="w-32 border dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2 rounded dark:text-white" placeholder="Kód" value={formData.code || ''} onChange={e => setFormData({ ...formData, code: e.target.value })} />
                <input className="flex-1 border dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2 rounded dark:text-white" placeholder="Názov" value={formData.name || ''} onChange={e => setFormData({ ...formData, name: e.target.value })} />
                <button onClick={handleSave} className="bg-green-600 text-white px-4 py-2 rounded">Uložiť</button>
                <button onClick={() => setEditingId(null)} className="text-slate-500 px-4 py-2">Zrušiť</button>
            </div>
        }>
            {projects.map((p: Project) => (
                <div key={p.id} className={`bg-white dark:bg-slate-900 p-4 border dark:border-slate-800 rounded-lg flex justify-between items-center ${!p.isActive ? 'opacity-60 grayscale' : ''}`}>
                    <div className="text-slate-800 dark:text-white">
                        <div className="font-bold flex items-center gap-2">
                             <span className="bg-indigo-100 dark:bg-indigo-900 text-indigo-700 dark:text-indigo-300 text-xs px-2 py-0.5 rounded">{p.code}</span>
                             {p.name}
                             {!p.isActive && <span className="text-[10px] bg-slate-200 dark:bg-slate-700 text-slate-500 px-1.5 py-0.5 rounded">NEAKTÍVNA</span>}
                        </div>
                    </div>
                    <div className="flex gap-2">
                        <button onClick={() => toggleActive(p)} className={`p-2 rounded-full ${p.isActive ? 'text-green-500 hover:bg-green-50 dark:hover:bg-green-900/20' : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'}`} title={p.isActive ? "Deaktivovať" : "Aktivovať"}><Power size={18} /></button>
                        <button onClick={() => { setEditingId('EDIT_MODAL'); setFormData(p); }} className="p-2 text-blue-500 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-full"><Pencil size={18} /></button>
                        <button onClick={() => handleDelete(p.id)} className="p-2 text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-full"><Trash2 size={18} /></button>
                    </div>
                </div>
            ))}
            {editingId === 'EDIT_MODAL' && (
                <Modal title="Upraviť zákazku" onClose={() => setEditingId(null)}>
                    <div className="space-y-4">
                        <div className="grid grid-cols-3 gap-4">
                            <input className="col-span-1 border dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2 rounded dark:text-white" placeholder="Kód" value={formData.code || ''} onChange={e => setFormData({ ...formData, code: e.target.value })} />
                            <input className="col-span-2 border dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2 rounded dark:text-white" placeholder="Názov" value={formData.name || ''} onChange={e => setFormData({ ...formData, name: e.target.value })} />
                        </div>
                        <div className="flex justify-end gap-2 mt-4">
                            <button onClick={() => setEditingId(null)} className="px-4 py-2 text-slate-500">Zrušiť</button>
                            <button onClick={handleSave} className="bg-blue-600 text-white px-6 py-2 rounded">Uložiť zmeny</button>
                        </div>
                    </div>
                </Modal>
            )}
        </EntityListLayout>
    );
};

const VehiclesViewComponent = ({ vehicles, setVehicles, trips }: any) => {
    const [editingId, setEditingId] = useState<string | null>(null);
    const [formData, setFormData] = useState<Partial<Vehicle>>({});

    const handleSave = () => {
        if (!formData.name || !formData.spz) return;
        if (editingId === 'NEW') {
            setVehicles([...vehicles, { id: crypto.randomUUID(), ...formData, isActive: true }]);
        } else {
            setVehicles(vehicles.map((v: Vehicle) => v.id === editingId ? { ...v, ...formData } : v));
        }
        setEditingId(null); setFormData({});
    };

    const handleDelete = (id: string) => {
        const isUsed = trips.some((t: Trip) => t.vehicleId === id);
        if (isUsed) {
            alert("Toto vozidlo je použité v cestách. Nemožno ho vymazať. Deaktivujte ho.");
            return;
        }
        if (confirm("Naozaj vymazať?")) setVehicles(vehicles.filter((v: Vehicle) => v.id !== id));
    };

    const toggleActive = (v: Vehicle) => {
        setVehicles(vehicles.map((x: Vehicle) => x.id === v.id ? { ...x, isActive: !x.isActive } : x));
    };

    const VehicleForm = ({ data, onChange }: any) => (
        <div className="space-y-4">
             <div className="grid grid-cols-2 gap-4">
                 <input className="border dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2 rounded text-slate-900 dark:text-white" placeholder="Názov" value={data.name || ''} onChange={e=>onChange({...data, name:e.target.value})}/>
                 <input className="border dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2 rounded text-slate-900 dark:text-white" placeholder="SPZ" value={data.spz || ''} onChange={e=>onChange({...data, spz:e.target.value})}/>
             </div>
             <div className="grid grid-cols-2 gap-4">
                 <input type="number" step="0.1" className="border dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2 rounded text-slate-900 dark:text-white" placeholder="Spotreba (l/100km)" value={data.consumption || ''} onChange={e=>onChange({...data, consumption:parseFloat(e.target.value)})}/>
                 <select className="border dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2 rounded text-slate-900 dark:text-white" value={data.fuelType || 'diesel'} onChange={e=>onChange({...data, fuelType:e.target.value})}>{Object.entries(FUEL_LABELS).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select>
             </div>
             <div className="flex gap-4"><label className="flex items-center gap-2 dark:text-slate-300"><input type="radio" checked={data.ownershipType==='private'} onChange={()=>onChange({...data, ownershipType:'private'})}/> Súkromné</label><label className="flex items-center gap-2 dark:text-slate-300"><input type="radio" checked={data.ownershipType==='company'} onChange={()=>onChange({...data, ownershipType:'company'})}/> Firemné</label></div>
        </div>
    );

    return (
        <EntityListLayout title="Vozidlá" onAdd={() => { setEditingId('NEW'); setFormData({ isActive: true, fuelType: 'diesel', ownershipType: 'private' }); }} isAdding={editingId === 'NEW'} addForm={
            <>
                <VehicleForm data={formData} onChange={setFormData} />
                <div className="flex gap-2 mt-4"><button onClick={handleSave} className="bg-green-600 text-white px-4 py-2 rounded">Uložiť</button><button onClick={() => setEditingId(null)} className="text-slate-500 px-4 py-2">Zrušiť</button></div>
            </>
        }>
            {vehicles.map((v: Vehicle) => (
                <div key={v.id} className={`bg-white dark:bg-slate-900 p-4 border dark:border-slate-800 rounded-lg flex justify-between items-center ${!v.isActive ? 'opacity-60 grayscale' : ''}`}>
                    <div className="text-slate-800 dark:text-white">
                        <div className="font-bold flex items-center gap-2">
                             {v.name} ({v.spz})
                             {!v.isActive && <span className="text-[10px] bg-slate-200 dark:bg-slate-700 text-slate-500 px-1.5 py-0.5 rounded">NEAKTÍVNE</span>}
                        </div>
                        <div className="text-sm text-slate-500">{FUEL_LABELS[v.fuelType]} • {v.ownershipType==='company' ? 'Firemné' : 'Súkromné'}</div>
                    </div>
                    <div className="flex gap-2">
                        <button onClick={() => toggleActive(v)} className={`p-2 rounded-full ${v.isActive ? 'text-green-500 hover:bg-green-50 dark:hover:bg-green-900/20' : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'}`} title={v.isActive ? "Deaktivovať" : "Aktivovať"}><Power size={18} /></button>
                        <button onClick={() => { setEditingId('EDIT_MODAL'); setFormData(v); }} className="p-2 text-blue-500 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-full"><Pencil size={18} /></button>
                        <button onClick={() => handleDelete(v.id)} className="p-2 text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-full"><Trash2 size={18} /></button>
                    </div>
                </div>
            ))}
            {editingId === 'EDIT_MODAL' && (
                <Modal title="Upraviť vozidlo" onClose={() => setEditingId(null)}>
                    <VehicleForm data={formData} onChange={setFormData} />
                    <div className="flex justify-end gap-2 mt-4">
                        <button onClick={() => setEditingId(null)} className="px-4 py-2 text-slate-500">Zrušiť</button>
                        <button onClick={handleSave} className="bg-blue-600 text-white px-6 py-2 rounded">Uložiť zmeny</button>
                    </div>
                </Modal>
            )}
        </EntityListLayout>
    );
};

const SettingsView = ({ settings, onSave }: any) => {
  const [localSettings, setLocalSettings] = useState<Settings>(settings);

  const handleChange = (key: keyof Settings, value: string) => {
    setLocalSettings({ ...localSettings, [key]: parseFloat(value) });
  };

  const save = () => {
    onSave(localSettings);
    alert('Nastavenia boli uložené.');
  };

  return (
    <div className="max-w-4xl mx-auto animate-fade-in">
      <h2 className="text-2xl font-bold text-slate-800 dark:text-white mb-6">Nastavenia</h2>
      
      <div className="bg-white dark:bg-slate-900 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-800 space-y-8">
        
        {/* Meal Rates */}
        <div>
          <h3 className="text-lg font-bold text-slate-800 dark:text-white mb-4 border-b dark:border-slate-800 pb-2">Stravné (Diéty)</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div>
              <label className="block text-sm font-medium text-slate-500 mb-1">5 až 12 hodín (€)</label>
              <input type="number" step="0.1" className="w-full border dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2 rounded dark:text-white" 
                     value={localSettings.mealRateLow} onChange={e => handleChange('mealRateLow', e.target.value)} />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-500 mb-1">12 až 18 hodín (€)</label>
              <input type="number" step="0.1" className="w-full border dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2 rounded dark:text-white" 
                     value={localSettings.mealRateMid} onChange={e => handleChange('mealRateMid', e.target.value)} />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-500 mb-1">Nad 18 hodín (€)</label>
              <input type="number" step="0.1" className="w-full border dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2 rounded dark:text-white" 
                     value={localSettings.mealRateHigh} onChange={e => handleChange('mealRateHigh', e.target.value)} />
            </div>
          </div>
        </div>

        {/* Fuel Prices */}
        <div>
          <h3 className="text-lg font-bold text-slate-800 dark:text-white mb-4 border-b dark:border-slate-800 pb-2">Ceny pohonných hmôt (Predvolené)</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
             {Object.entries(FUEL_LABELS).map(([key, label]) => {
                const settingKey = `fuelPrice${key.charAt(0).toUpperCase() + key.slice(1)}` as keyof Settings;
                return (
                  <div key={key}>
                    <label className="block text-sm font-medium text-slate-500 mb-1">{label} (€/l)</label>
                    <input type="number" step="0.01" className="w-full border dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2 rounded dark:text-white" 
                           value={localSettings[settingKey]} onChange={e => handleChange(settingKey, e.target.value)} />
                  </div>
                );
             })}
          </div>
        </div>

        {/* Amortization */}
        <div>
          <h3 className="text-lg font-bold text-slate-800 dark:text-white mb-4 border-b dark:border-slate-800 pb-2">Amortizácia</h3>
          <div className="max-w-xs">
              <label className="block text-sm font-medium text-slate-500 mb-1">Sadzba za 1 km (€)</label>
              <input type="number" step="0.001" className="w-full border dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2 rounded dark:text-white" 
                     value={localSettings.amortizationRate} onChange={e => handleChange('amortizationRate', e.target.value)} />
              <p className="text-xs text-slate-400 mt-1">Platí len pre súkromné vozidlá.</p>
          </div>
        </div>

        <div className="pt-4 flex justify-end">
          <button onClick={save} className="bg-blue-600 hover:bg-blue-500 text-white px-8 py-3 rounded-lg font-bold shadow-lg shadow-blue-900/20 flex items-center gap-2">
            <Save size={18}/> Uložiť nastavenia
          </button>
        </div>

      </div>
    </div>
  );
};

const SettlementsView = ({ settlements, setSettlements, trips, setTrips, employees, vehicles, projects, settings }: any) => {
    const [isCreating, setIsCreating] = useState(false);
    const [selectedTrips, setSelectedTrips] = useState<string[]>([]);
    const [settlementName, setSettlementName] = useState('');

    // Filter unsettled trips
    const unsettledTrips = trips.filter((t: Trip) => !t.isSettled);

    const toggleTripSelection = (id: string) => {
        if (selectedTrips.includes(id)) setSelectedTrips(selectedTrips.filter(x => x !== id));
        else setSelectedTrips([...selectedTrips, id]);
    };

    const createSettlement = () => {
        if (selectedTrips.length === 0 || !settlementName) {
            alert("Vyberte aspoň jednu cestu a zadajte názov.");
            return;
        }

        const tripsToSettle = trips.filter((t: Trip) => selectedTrips.includes(t.id));
        let totalAmount = 0;
        tripsToSettle.forEach((t: Trip) => {
            const v = vehicles.find((veh: Vehicle) => veh.id === t.vehicleId);
            const c = calculateTripCosts(t, v, settings);
            totalAmount += c.totalCost;
        });

        const newSettlement: Settlement = {
            id: crypto.randomUUID(),
            dateCreated: new Date().toISOString(),
            name: settlementName,
            status: 'draft',
            totalAmount,
            tripIds: selectedTrips
        };

        // Update trips
        const updatedTrips = trips.map((t: Trip) => 
            selectedTrips.includes(t.id) ? { ...t, isSettled: true, settlementId: newSettlement.id } : t
        );

        setSettlements([newSettlement, ...settlements]);
        setTrips(updatedTrips);
        setIsCreating(false);
        setSettlementName('');
        setSelectedTrips([]);
    };
    
    const deleteSettlement = (id: string) => {
        if(!confirm("Vymazať vyúčtovanie? Cesty budú opäť označené ako nevyúčtované.")) return;
        const settlement = settlements.find((s: Settlement) => s.id === id);
        if(settlement) {
             const updatedTrips = trips.map((t: Trip) => 
                settlement.tripIds.includes(t.id) ? { ...t, isSettled: false, settlementId: undefined } : t
            );
            setTrips(updatedTrips);
            setSettlements(settlements.filter((s: Settlement) => s.id !== id));
        }
    };

    const toggleStatus = (s: Settlement) => {
        const newStatus = s.status === 'draft' ? 'approved' : 'draft';
        setSettlements(settlements.map((item: Settlement) => item.id === s.id ? { ...item, status: newStatus } : item));
    };

    // Helper to generate PDF for settlement
    const printSettlement = async (settlement: Settlement) => {
        const sTrips = trips.filter((t: Trip) => settlement.tripIds.includes(t.id));
        const statusText = settlement.status === 'approved' ? 'Schválené' : 'Návrh';
        await generateSummaryPDF(sTrips, employees, vehicles, projects, settings, settlement.name, statusText);
    };

    return (
        <div className="max-w-6xl mx-auto animate-fade-in">
            <div className="flex justify-between items-center mb-6">
                <h2 className="text-2xl font-bold text-slate-800 dark:text-white">Vyúčtovania</h2>
                <button onClick={() => setIsCreating(true)} className="bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-lg flex items-center gap-2 shadow-lg shadow-blue-900/20"><Plus size={18}/> Nové vyúčtovanie</button>
            </div>

            {isCreating && (
                <div className="bg-white dark:bg-slate-900 p-6 rounded-xl shadow-xl border border-blue-200 dark:border-blue-900 mb-8">
                    <h3 className="font-bold text-lg mb-4 text-slate-800 dark:text-white">Vytvoriť hromadné vyúčtovanie</h3>
                    <div className="mb-4">
                        <label className="block text-sm font-medium text-slate-500 mb-1">Názov (napr. Február 2024)</label>
                        <input className="w-full border dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2 rounded dark:text-white" value={settlementName} onChange={e => setSettlementName(e.target.value)} />
                    </div>
                    
                    <div className="mb-4 max-h-60 overflow-y-auto border dark:border-slate-800 rounded-lg">
                        <table className="w-full text-sm text-left text-slate-600 dark:text-slate-400">
                            <thead className="bg-slate-100 dark:bg-slate-800 font-bold sticky top-0">
                                <tr>
                                    <th className="p-3 w-10"><input type="checkbox" onChange={(e) => {
                                        if(e.target.checked) setSelectedTrips(unsettledTrips.map((t: Trip) => t.id));
                                        else setSelectedTrips([]);
                                    }} checked={selectedTrips.length === unsettledTrips.length && unsettledTrips.length > 0}/></th>
                                    <th className="p-3">Dátum</th>
                                    <th className="p-3">Osoba</th>
                                    <th className="p-3">Trasa</th>
                                    <th className="p-3 text-right">Suma</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                {unsettledTrips.length === 0 ? <tr><td colSpan={5} className="p-4 text-center">Žiadne nevyúčtované cesty.</td></tr> : 
                                unsettledTrips.map((t: Trip) => {
                                    const v = vehicles.find((veh: Vehicle) => veh.id === t.vehicleId);
                                    const e = employees.find((emp: Employee) => emp.id === t.employeeId);
                                    const c = calculateTripCosts(t, v, settings);
                                    return (
                                        <tr key={t.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer" onClick={() => toggleTripSelection(t.id)}>
                                            <td className="p-3"><input type="checkbox" checked={selectedTrips.includes(t.id)} readOnly /></td>
                                            <td className="p-3">{formatDate(t.dateStart)}</td>
                                            <td className="p-3">{e?.name || '-'}</td>
                                            <td className="p-3">{formatRoute(t)}</td>
                                            <td className="p-3 text-right font-mono">{formatCurrency(c.totalCost)}</td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>

                    <div className="flex justify-end gap-3">
                         <button onClick={() => setIsCreating(false)} className="px-4 py-2 text-slate-500">Zrušiť</button>
                         <button onClick={createSettlement} className="bg-green-600 text-white px-6 py-2 rounded-lg font-bold">Vytvoriť ({selectedTrips.length})</button>
                    </div>
                </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {settlements.map((s: Settlement) => (
                    <div key={s.id} className="bg-white dark:bg-slate-900 p-5 rounded-xl shadow-sm border border-slate-200 dark:border-slate-800 flex flex-col justify-between">
                        <div>
                            <div className="flex justify-between items-start mb-2">
                                <h3 className="font-bold text-lg text-slate-800 dark:text-white">{s.name}</h3>
                                <div className="flex items-center gap-1">
                                    <button onClick={() => toggleStatus(s)} className={`px-2 py-0.5 rounded text-[10px] uppercase font-bold flex items-center gap-1 hover:brightness-95 transition-all ${s.status === 'approved' ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'}`} title="Zmeniť stav">
                                        {s.status === 'approved' ? <><CheckCircle size={10}/> Schválené</> : <><Lock size={10}/> Návrh</>}
                                    </button>
                                </div>
                            </div>
                            <p className="text-xs text-slate-500 mb-4">Vytvorené: {new Date(s.dateCreated).toLocaleDateString('sk-SK')}</p>
                            
                            <div className="flex justify-between items-center mb-1 text-sm text-slate-600 dark:text-slate-400">
                                <span>Počet ciest:</span>
                                <span className="font-bold text-slate-800 dark:text-white">{s.tripIds.length}</span>
                            </div>
                            <div className="flex justify-between items-center text-sm text-slate-600 dark:text-slate-400">
                                <span>Celkom:</span>
                                <span className="font-bold text-xl text-blue-600 dark:text-blue-400">{formatCurrency(s.totalAmount)}</span>
                            </div>
                        </div>
                        <div className="mt-6 pt-4 border-t dark:border-slate-800 flex justify-between items-center">
                            <button onClick={() => deleteSettlement(s.id)} className="text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 p-2 rounded-full"><Trash2 size={18}/></button>
                            <button onClick={() => printSettlement(s)} className="flex items-center gap-1 text-sm font-bold text-slate-700 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400"><FileText size={16}/> PDF</button>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};

const LocationsView = ({ locations, setLocations }: any) => {
    const [editingId, setEditingId] = useState<string | null>(null);
    const [formData, setFormData] = useState<Partial<SavedLocation>>({});

    const handleSave = () => {
        if (!formData.name || !formData.address) return;
        if (editingId === 'NEW') {
            setLocations([...locations, { id: crypto.randomUUID(), ...formData }]);
        } else {
            setLocations(locations.map((l: SavedLocation) => l.id === editingId ? { ...l, ...formData } : l));
        }
        setEditingId(null); setFormData({});
    };

    const handleDelete = (id: string) => {
        if (confirm("Naozaj vymazať?")) setLocations(locations.filter((l: SavedLocation) => l.id !== id));
    };

    return (
        <EntityListLayout title="Adresár" onAdd={() => { setEditingId('NEW'); setFormData({}); }} isAdding={editingId === 'NEW'} addForm={
            <div className="flex gap-4 items-end">
                <input className="flex-1 border dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2 rounded dark:text-white" placeholder="Názov (napr. Sídlo)" value={formData.name || ''} onChange={e => setFormData({ ...formData, name: e.target.value })} />
                <input className="flex-[2] border dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2 rounded dark:text-white" placeholder="Adresa" value={formData.address || ''} onChange={e => setFormData({ ...formData, address: e.target.value })} />
                <button onClick={handleSave} className="bg-green-600 text-white px-4 py-2 rounded">Uložiť</button>
                <button onClick={() => setEditingId(null)} className="text-slate-500 px-4 py-2">Zrušiť</button>
            </div>
        }>
            {locations.map((l: SavedLocation) => (
                <div key={l.id} className="bg-white dark:bg-slate-900 p-4 border dark:border-slate-800 rounded-lg flex justify-between items-center">
                    <div className="text-slate-800 dark:text-white">
                        <div className="font-bold">{l.name}</div>
                        <div className="text-sm text-slate-500">{l.address}</div>
                    </div>
                    <div className="flex gap-2">
                        <button onClick={() => { setEditingId('EDIT_MODAL'); setFormData(l); }} className="p-2 text-blue-500 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-full"><Pencil size={18} /></button>
                        <button onClick={() => handleDelete(l.id)} className="p-2 text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-full"><Trash2 size={18} /></button>
                    </div>
                </div>
            ))}
             {editingId === 'EDIT_MODAL' && (
                <Modal title="Upraviť adresu" onClose={() => setEditingId(null)}>
                    <div className="space-y-4">
                        <input className="w-full border dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2 rounded dark:text-white" placeholder="Názov" value={formData.name || ''} onChange={e => setFormData({ ...formData, name: e.target.value })} />
                        <input className="w-full border dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2 rounded dark:text-white" placeholder="Adresa" value={formData.address || ''} onChange={e => setFormData({ ...formData, address: e.target.value })} />
                        <div className="flex justify-end gap-2 mt-4">
                            <button onClick={() => setEditingId(null)} className="px-4 py-2 text-slate-500">Zrušiť</button>
                            <button onClick={handleSave} className="bg-blue-600 text-white px-6 py-2 rounded">Uložiť zmeny</button>
                        </div>
                    </div>
                </Modal>
            )}
        </EntityListLayout>
    );
};

const TripsView = ({ trips, setTrips, employees, vehicles, projects, locations, settings }: any) => {
    const [isEditing, setIsEditing] = useState(false);
    const [currentTrip, setCurrentTrip] = useState<Partial<Trip>>({});
    const [odoWarning, setOdoWarning] = useState<string | null>(null);

    const LocationInput = ({ label, value, countryVal, onChange, onCountryChange }: any) => (
        <div>
            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">{label}</label>
            <div className="flex gap-1">
                <div className="flex-1 relative">
                    <input 
                        list="locs" 
                        className="w-full border dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2 rounded dark:text-white" 
                        value={value || ''} 
                        onChange={e => onChange(e.target.value)} 
                    />
                </div>
                <input 
                    className="w-24 border dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2 rounded dark:text-white" 
                    value={countryVal || 'Slovensko'} 
                    onChange={e => onCountryChange(e.target.value)} 
                    placeholder="Štát" 
                />
            </div>
        </div>
    );

    const handleEdit = (trip?: Trip) => {
        setOdoWarning(null);
        if (trip) {
            setCurrentTrip({ ...trip });
        } else {
             const now = new Date();
             const end = new Date(now.getTime() + 3600000); 
            setCurrentTrip({
                id: crypto.randomUUID(),
                dateStart: now.toISOString().slice(0, 16),
                dateEnd: end.toISOString().slice(0, 16),
                origin: '', originCountry: 'Slovensko',
                destination: '', destinationCountry: 'Slovensko',
                distanceKm: 0, purpose: '', isSettled: false,
                waypoints: [],
                employeeId: employees.find((e:any)=>e.isActive)?.id || '',
                vehicleId: vehicles.find((v:any)=>v.isActive)?.id || ''
            });
        }
        setIsEditing(true);
    };

    const handleOdometerChange = (field: 'start' | 'end', val: string) => {
        const numVal = parseFloat(val);
        setOdoWarning(null);
        
        if (isNaN(numVal)) {
            setCurrentTrip(prev => ({ ...prev, [field === 'start' ? 'odometerStart' : 'odometerEnd']: undefined }));
            return;
        }
    
        if (field === 'start') {
            const start = numVal;
            const end = currentTrip.odometerEnd;
            if (end !== undefined && end > start) {
                setCurrentTrip(prev => ({ ...prev, odometerStart: start, distanceKm: end - start }));
            } else if (currentTrip.distanceKm) {
                setCurrentTrip(prev => ({ ...prev, odometerStart: start, odometerEnd: start + currentTrip.distanceKm }));
            } else {
                setCurrentTrip(prev => ({ ...prev, odometerStart: start }));
            }
        } else {
            const end = numVal;
            const start = currentTrip.odometerStart;
            if (start !== undefined && end > start) {
                 setCurrentTrip(prev => ({ ...prev, odometerEnd: end, distanceKm: end - start }));
            } else {
                 setCurrentTrip(prev => ({ ...prev, odometerEnd: end }));
            }
        }
    };
    
    const handleDistanceChange = (val: string) => {
        const dist = parseFloat(val);
        if (isNaN(dist)) {
            setCurrentTrip(prev => ({ ...prev, distanceKm: 0 }));
            setOdoWarning(null);
            return;
        }
        
        let warning = null;
        let calculatedEnd = currentTrip.odometerEnd;
  
        if (currentTrip.odometerStart !== undefined && !isNaN(currentTrip.odometerStart)) {
            const expectedEnd = currentTrip.odometerStart + dist;
            if (currentTrip.odometerEnd === undefined || isNaN(currentTrip.odometerEnd)) {
               calculatedEnd = expectedEnd;
            } else if (currentTrip.odometerEnd !== expectedEnd) {
               warning = `Nezhoda: Tachometer rozdiel je ${currentTrip.odometerEnd - currentTrip.odometerStart} km, ale zadali ste ${dist} km.`;
            } else {
               calculatedEnd = expectedEnd;
            }
        }
  
        setOdoWarning(warning);
        setCurrentTrip(prev => ({ ...prev, distanceKm: dist, odometerEnd: calculatedEnd }));
    };

    const openGoogleMaps = () => {
        if(!currentTrip.origin || !currentTrip.destination) {
          alert("Zadajte aspoň štart a cieľ.");
          return;
        }
        let url = `https://www.google.com/maps/dir/${encodeURIComponent(currentTrip.origin)}`;
        if (currentTrip.waypoints) {
          currentTrip.waypoints.forEach(wp => {
            if(wp.location) url += `/${encodeURIComponent(wp.location)}`;
          });
        }
        url += `/${encodeURIComponent(currentTrip.destination)}`;
        window.open(url, '_blank');
    };

    const saveTrip = () => {
        if (!currentTrip.employeeId || !currentTrip.vehicleId) {
            alert("Vyplňte zamestnanca a vozidlo.");
            return;
        }
        if (trips.find((t: Trip) => t.id === currentTrip.id)) {
            setTrips(trips.map((t: Trip) => t.id === currentTrip.id ? currentTrip : t));
        } else {
            setTrips([currentTrip, ...trips]);
        }
        setIsEditing(false);
    };
    
    const deleteTrip = (id: string) => {
        if(confirm("Vymazať cestu?")) setTrips(trips.filter((t: Trip) => t.id !== id));
    };

    const generatePDF = (trip: Trip) => {
        const v = vehicles.find((x: Vehicle) => x.id === trip.vehicleId);
        const e = employees.find((x: Employee) => x.id === trip.employeeId);
        const p = projects.find((x: Project) => x.id === trip.projectId);
        generateTripPDF(trip, v, e, p, settings);
    };

    return (
        <div className="max-w-6xl mx-auto animate-fade-in">
             <datalist id="locs">
                {locations.map((l: SavedLocation) => <option key={l.id} value={l.address}>{l.name}</option>)}
             </datalist>

             <div className="flex justify-between items-center mb-6">
                <h2 className="text-2xl font-bold text-slate-800 dark:text-white">Pracovné cesty</h2>
                <button onClick={() => handleEdit()} className="bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-lg flex items-center gap-2 shadow-lg shadow-blue-900/20"><Plus size={18}/> Nová cesta</button>
            </div>

            {isEditing && (
                <Modal title={currentTrip.id ? "Upraviť cestu" : "Nová cesta"} onClose={() => setIsEditing(false)}>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {/* LEFT COLUMN: Basic Info */}
                        <div className="space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Zamestnanec</label>
                                    <select className="w-full border dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2 rounded dark:text-white" value={currentTrip.employeeId || ''} onChange={e => setCurrentTrip({ ...currentTrip, employeeId: e.target.value })}>
                                        <option value="">Vyberte...</option>
                                        {employees.filter((e:Employee) => e.isActive || e.id === currentTrip.employeeId).map((e: Employee) => <option key={e.id} value={e.id}>{e.name}</option>)}
                                    </select>
                                </div>
                                 <div>
                                    <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Vozidlo</label>
                                    <select className="w-full border dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2 rounded dark:text-white" value={currentTrip.vehicleId || ''} onChange={e => setCurrentTrip({ ...currentTrip, vehicleId: e.target.value })}>
                                        <option value="">Vyberte...</option>
                                        {vehicles.filter((v:Vehicle) => v.isActive || v.id === currentTrip.vehicleId).map((v: Vehicle) => <option key={v.id} value={v.id}>{v.name} ({v.spz})</option>)}
                                    </select>
                                </div>
                            </div>
                            
                            <div>
                                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Zákazka (Projekt)</label>
                                <select className="w-full border dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2 rounded dark:text-white" value={currentTrip.projectId || ''} onChange={e => setCurrentTrip({ ...currentTrip, projectId: e.target.value })}>
                                    <option value="">(Žiadna)</option>
                                    {projects.filter((p:Project)=>p.isActive || p.id === currentTrip.projectId).map((p: Project) => <option key={p.id} value={p.id}>{p.code} - {p.name}</option>)}
                                </select>
                            </div>

                            <div className="grid grid-cols-2 gap-2">
                                <div>
                                    <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Odchod</label>
                                    <input type="datetime-local" className="w-full border dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2 rounded dark:text-white" value={currentTrip.dateStart || ''} onChange={e => setCurrentTrip({ ...currentTrip, dateStart: e.target.value })} />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Príchod</label>
                                    <input type="datetime-local" className="w-full border dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2 rounded dark:text-white" value={currentTrip.dateEnd || ''} onChange={e => setCurrentTrip({ ...currentTrip, dateEnd: e.target.value })} />
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Účel cesty</label>
                                <input className="w-full border dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2 rounded dark:text-white" value={currentTrip.purpose || ''} onChange={e => setCurrentTrip({ ...currentTrip, purpose: e.target.value })} />
                            </div>
                        </div>

                        {/* RIGHT COLUMN: Route & Odometer */}
                        <div className="space-y-4 bg-slate-50 dark:bg-slate-950 p-4 rounded-xl border dark:border-slate-800">
                             <LocationInput 
                                label="Miesto štartu" 
                                value={currentTrip.origin} 
                                countryVal={currentTrip.originCountry} 
                                onChange={(v:string)=>setCurrentTrip({...currentTrip, origin:v})} 
                                onCountryChange={(v:string)=>setCurrentTrip({...currentTrip, originCountry:v})} 
                             />

                             {/* Waypoints */}
                             {currentTrip.waypoints?.map((wp, i) => (
                                <div key={i} className="flex gap-2 items-center pl-4 border-l-2 border-slate-300 dark:border-slate-700">
                                   <div className="flex-1">
                                      <LocationInput 
                                        label={`Zastávka ${i + 1}`}
                                        value={wp.location} 
                                        countryVal={wp.country}
                                        onChange={(val: string)=>{const w=[...(currentTrip.waypoints||[])]; w[i].location=val; setCurrentTrip({...currentTrip, waypoints:w})}} 
                                        onCountryChange={(val: string)=>{const w=[...(currentTrip.waypoints||[])]; w[i].country=val; setCurrentTrip({...currentTrip, waypoints:w})}} 
                                      />
                                   </div>
                                   <button onClick={()=>{const w=[...(currentTrip.waypoints||[])]; w.splice(i,1); setCurrentTrip({...currentTrip, waypoints:w})}} className="mt-6 p-1.5 rounded-full hover:bg-slate-200 dark:hover:bg-slate-800"><Trash2 size={14} className="text-red-400"/></button>
                                </div>
                             ))}
                             <button onClick={()=>setCurrentTrip({...currentTrip, waypoints:[...(currentTrip.waypoints||[]), {location:'', country:'Slovensko'}]})} className="text-xs text-blue-600 dark:text-blue-400 font-bold hover:underline">+ Pridať zastávku</button>

                             <LocationInput 
                                label="Cieľ cesty" 
                                value={currentTrip.destination} 
                                countryVal={currentTrip.destinationCountry} 
                                onChange={(v:string)=>setCurrentTrip({...currentTrip, destination:v})} 
                                onCountryChange={(v:string)=>setCurrentTrip({...currentTrip, destinationCountry:v})} 
                             />

                             <hr className="dark:border-slate-800 my-2"/>

                             {/* Odometer Section */}
                             <div>
                                <h4 className="text-xs font-bold text-slate-500 uppercase mb-2 flex items-center gap-1"><Gauge size={12}/> Tachometer (Voliteľné)</h4>
                                <div className="flex gap-2 mb-2">
                                    <div className="flex-1">
                                        <input type="number" className="w-full border dark:border-slate-700 bg-white dark:bg-slate-800 p-2 rounded text-sm dark:text-white" placeholder="Štart KM" value={currentTrip.odometerStart ?? ''} onChange={e=>handleOdometerChange('start', e.target.value)} />
                                    </div>
                                    <div className="flex-1">
                                        <input type="number" className="w-full border dark:border-slate-700 bg-white dark:bg-slate-800 p-2 rounded text-sm dark:text-white" placeholder="Koniec KM" value={currentTrip.odometerEnd ?? ''} onChange={e=>handleOdometerChange('end', e.target.value)} />
                                    </div>
                                </div>
                                {odoWarning && (
                                   <div className="mb-2 p-2 bg-yellow-50 dark:bg-yellow-900/30 text-yellow-800 dark:text-yellow-200 text-xs rounded border border-yellow-100 dark:border-yellow-800 flex items-start gap-1">
                                      <AlertTriangle size={12} className="mt-0.5 shrink-0"/> {odoWarning}
                                   </div>
                                )}
                                <div>
                                    <div className="flex justify-between items-center mb-1">
                                         <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">Celková vzdialenosť (km)</label>
                                         <button type="button" onClick={openGoogleMaps} className="text-[10px] flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline font-bold bg-blue-50 dark:bg-blue-900/20 px-2 py-0.5 rounded"><ExternalLink size={10}/> Google Maps</button>
                                    </div>
                                    <input type="number" min="0" className="w-full border dark:border-slate-700 bg-white dark:bg-slate-800 p-2 rounded font-bold text-lg text-slate-800 dark:text-white" value={currentTrip.distanceKm || ''} onChange={e=>handleDistanceChange(e.target.value)} />
                                </div>
                             </div>
                        </div>
                    </div>
                    <div className="mt-6 pt-4 border-t dark:border-slate-800 flex justify-end gap-3">
                        <button onClick={() => setIsEditing(false)} className="px-4 py-2 text-slate-500">Zrušiť</button>
                        <button onClick={saveTrip} className="bg-blue-600 text-white px-6 py-2 rounded font-bold shadow-lg shadow-blue-900/20">Uložiť cestu</button>
                    </div>
                </Modal>
            )}

            <div className="space-y-4">
                {trips.map((t: Trip) => {
                    const v = vehicles.find((veh: Vehicle) => veh.id === t.vehicleId);
                    const e = employees.find((emp: Employee) => emp.id === t.employeeId);
                    const cost = calculateTripCosts(t, v, settings).totalCost;
                    return (
                        <div key={t.id} className="bg-white dark:bg-slate-900 p-4 border dark:border-slate-800 rounded-lg shadow-sm flex flex-col md:flex-row justify-between items-center gap-4 transition-all hover:border-blue-300 dark:hover:border-blue-700">
                            <div className="flex-1">
                                <div className="flex items-center gap-2 mb-1">
                                    <span className="font-bold text-slate-800 dark:text-white">{formatDate(t.dateStart)}</span>
                                    {t.isSettled && <span className="bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 text-[10px] px-1.5 py-0.5 rounded border border-green-200 dark:border-green-800 font-bold flex items-center gap-1"><Lock size={8}/> VYÚČTOVANÉ</span>}
                                </div>
                                <div className="text-sm text-slate-600 dark:text-slate-400 font-medium">{formatRoute(t)} ({t.distanceKm} km)</div>
                                <div className="text-xs text-slate-400 mt-1 flex gap-2">
                                   <span>{e?.name || 'Neznámy'}</span>
                                   <span>•</span>
                                   <span>{v?.spz || 'Neznáme'}</span>
                                </div>
                            </div>
                            <div className="text-right">
                                <div className="text-xl font-bold text-blue-600 dark:text-blue-400">{formatCurrency(cost)}</div>
                                <div className="text-xs text-slate-400">{t.purpose}</div>
                            </div>
                            <div className="flex gap-2">
                                 <button onClick={() => generatePDF(t)} className="p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded transition-colors" title="Stiahnuť PDF"><FileText size={18}/></button>
                                 {!t.isSettled && (
                                     <>
                                        <button onClick={() => handleEdit(t)} className="p-2 text-blue-500 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded transition-colors" title="Upraviť"><Pencil size={18}/></button>
                                        <button onClick={() => deleteTrip(t.id)} className="p-2 text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 rounded transition-colors" title="Vymazať"><Trash2 size={18}/></button>
                                     </>
                                 )}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

// --- MAIN APP COMPONENT ---

const App = () => {
    const [activeTab, setActiveTab] = useState('dashboard');
    const [darkMode, setDarkMode] = useState(false);

    // Data State (In a real app, this would come from a backend or local storage)
    const [trips, setTrips] = useState<Trip[]>([]);
    const [employees, setEmployees] = useState<Employee[]>(SEED_EMPLOYEES);
    const [vehicles, setVehicles] = useState<Vehicle[]>(SEED_VEHICLES);
    const [projects, setProjects] = useState<Project[]>(SEED_PROJECTS);
    const [locations, setLocations] = useState<SavedLocation[]>(SEED_LOCATIONS);
    const [settlements, setSettlements] = useState<Settlement[]>([]);
    const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);

    useEffect(() => {
        if (darkMode) document.documentElement.classList.add('dark');
        else document.documentElement.classList.remove('dark');
    }, [darkMode]);

    const renderContent = () => {
        switch (activeTab) {
            case 'dashboard': return <Dashboard trips={trips} settings={settings} vehicles={vehicles} projects={projects} employees={employees} />;
            case 'trips': return <TripsView trips={trips} setTrips={setTrips} employees={employees} vehicles={vehicles} projects={projects} locations={locations} settings={settings} />;
            case 'settlements': return <SettlementsView settlements={settlements} setSettlements={setSettlements} trips={trips} setTrips={setTrips} employees={employees} vehicles={vehicles} projects={projects} settings={settings} />;
            case 'employees': return <EmployeesView employees={employees} setEmployees={setEmployees} trips={trips} />;
            case 'vehicles': return <VehiclesViewComponent vehicles={vehicles} setVehicles={setVehicles} trips={trips} />;
            case 'projects': return <ProjectsView projects={projects} setProjects={setProjects} trips={trips} />;
            case 'locations': return <LocationsView locations={locations} setLocations={setLocations} />;
            case 'settings': return <SettingsView settings={settings} onSave={setSettings} />;
            default: return <Dashboard trips={trips} settings={settings} vehicles={vehicles} projects={projects} employees={employees} />;
        }
    };

    return (
        <div className={`min-h-screen bg-slate-50 dark:bg-slate-950 transition-colors duration-200 flex`}>
            <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} darkMode={darkMode} toggleDarkMode={() => setDarkMode(!darkMode)} />
            <main className="flex-1 ml-64 p-8 overflow-y-auto h-screen">
                {renderContent()}
            </main>
        </div>
    );
};

export default App;
