import { createContext, useContext } from 'react';

interface ShellActions {
  openLocation: () => void;
}

/** Lets page content open the dialogs owned by AppShell. */
export const ShellActionsContext = createContext<ShellActions>({ openLocation: () => {} });

export function useShellActions(): ShellActions {
  return useContext(ShellActionsContext);
}
