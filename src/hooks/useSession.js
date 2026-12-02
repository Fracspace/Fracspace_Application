import {useContext} from 'react';
import {AppContext} from '@legacy/index';

/** The signed-in user, from the legacy AppContext. */
export function useSession() {
  const {globalState, setGlobalState} = useContext(AppContext);
  const user = globalState?.userDetails ?? null;
  return {
    email: globalState?.userEmail || user?.email || '',
    user,
    verified: !!user?.verification,
    ownedProperties: user?.ownedProperties ?? [],
    globalState,
    setGlobalState,
  };
}
