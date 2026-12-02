import {useCallback} from 'react';
import {useDispatch} from 'react-redux';
import {profileDetails} from '@legacy/index';
import {useSession} from './useSession';

/**
 * Reloads userDetails (owned properties, exit status…) into AppContext,
 * as the old screens do after a transfer or exit.
 */
export function useRefreshProfile() {
  const dispatch = useDispatch();
  const {email, user, setGlobalState} = useSession();
  return useCallback(async () => {
    const action = await dispatch(profileDetails({email: user?.email || email}));
    if (profileDetails.fulfilled.match(action) && action.payload?.data) {
      setGlobalState?.(prev => ({...prev, userDetails: action.payload.data}));
    }
  }, [dispatch, email, user?.email, setGlobalState]);
}
