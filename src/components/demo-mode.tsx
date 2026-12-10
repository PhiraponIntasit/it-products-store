'use client';
import { createContext, useContext } from 'react';

/** Whether the back office runs as a demo (SHOW_DEMO_ACCOUNTS=true): demo-only helpers show only then. */
const Demo = createContext(false);
export const DemoProvider = ({ demo, children }: { demo: boolean; children: React.ReactNode }) => <Demo.Provider value={demo}>{children}</Demo.Provider>;
export const useDemo = () => useContext(Demo);
