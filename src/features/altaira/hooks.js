import {useCallback, useEffect, useState} from 'react';
import {useDispatch, useSelector} from 'react-redux';
import {labelProperty} from '@legacy/index';
import {useReconnect} from '@hooks/useReconnect';

/** The Altaira list from Redux (same thunk as the legacy LableProperty screen), fetched on mount. */
export function useAltairaList() {
  const dispatch = useDispatch();
  const list = useSelector(state => state.property.labelProperties);
  const [failed, setFailed] = useState(false);
  const load = useCallback(() => {
    setFailed(false);
    dispatch(labelProperty())
      .unwrap()
      .catch(() => setFailed(true));
  }, [dispatch]);
  useEffect(() => {
    load();
  }, [load]);
  useReconnect(() => failed && load());
  return {list: Array.isArray(list) ? list : [], failed, reload: load};
}
