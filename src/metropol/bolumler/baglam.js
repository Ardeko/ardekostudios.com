import { createContext, useContext } from 'react';

export const DuzenBaglami = createContext(null);
export const useDuzen = () => useContext(DuzenBaglami);
