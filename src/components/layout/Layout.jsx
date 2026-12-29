import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import TopBar from './TopBar';
import NavTabs from './NavTabs';
import EmployeePanel from '../panel/EmployeePanel';
import { FilterProvider } from '../../context/FilterContext';

export const PanelContext = React.createContext(null);

export default function Layout() {
  const [panelEmpId, setPanelEmpId] = useState(null);

  return (
    <FilterProvider>
    <PanelContext.Provider value={{ openPanel: setPanelEmpId, closePanel: () => setPanelEmpId(null) }}>
      <div className="app-header">
        <TopBar />
        <NavTabs />
      </div>
      <div className="page">
        <Outlet />
      </div>
      <div className={`overlay${panelEmpId ? ' show' : ''}`} onClick={() => setPanelEmpId(null)} />
      <EmployeePanel empId={panelEmpId} onClose={() => setPanelEmpId(null)} />
    </PanelContext.Provider>
    </FilterProvider>
  );
}
