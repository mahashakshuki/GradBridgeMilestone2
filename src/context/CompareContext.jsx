import { createContext, useContext, useState } from 'react';

const CompareContext = createContext(null);

export function CompareProvider({ children }) {
  const [selection, setSelection] = useState([]);
  function toggle(program) {
    setSelection((items) => {
      if (items.some((item) => item.id === program.id)) return items.filter((item) => item.id !== program.id);
      if (items.length === 3) return items;
      return [...items, { id: program.id, title: program.title }];
    });
  }
  return <CompareContext.Provider value={{ selection, toggle }}>{children}</CompareContext.Provider>;
}

// eslint-disable-next-line react/only-export-components
export const useCompare = () => useContext(CompareContext);
