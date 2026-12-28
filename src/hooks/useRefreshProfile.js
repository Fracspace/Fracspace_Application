import {useCallback} from 'react';
import {request} from '@services/http/client';
import {useSession} from './useSession';

/**
 * Reloads userDetails (owned properties, exit status…) into AppContext,
 * as the old screens do after a transfer or exit. GET /users/me/profile
 * (login token, no email).
 */
export function useRefreshProfile() {
  const {setGlobalState} = useSession();
  return useCallback(async () => {
    const d = await request('GET', '/users/me/profile', {timeout: 10000});
    const user = d && typeof d === 'object' && !Array.isArray(d) ? d.user || d : null;
    if (user && (user._id || user.email)) {
      setGlobalState?.(prev => ({...prev, userDetails: user}));
    }
    return user;
  }, [setGlobalState]);
}
