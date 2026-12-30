// The complimentary-stays answer shared by the Profile card and the request
// screen: read on focus and on reconnect. The last answer stays on screen
// while a new one loads, but only for the account it belongs to; a failed
// read with nothing known shows no card.
import {useCallback, useState} from 'react';
import {useFocusEffect} from '@react-navigation/native';
import {useSession} from '@hooks/useSession';
import {useReconnect} from '@hooks/useReconnect';
import {fetchStayAllowance} from './api';

export const NO_ALLOWANCE = {show: false, canRequest: false, message: null, properties: [], nightsAvailable: null};

let last = null; // {owner, value}

/** → {loaded, show, canRequest, message, properties} */
export function useStayAllowance() {
  const {user, email} = useSession();
  const owner = user?._id || email || null;
  const [answer, setAnswer] = useState(last); // {owner, value}
  const load = useCallback(() => {
    if (!owner) {
      return;
    }
    fetchStayAllowance()
      .then(value => {
        last = {owner, value};
        setAnswer(last);
      })
      .catch(() => {});
  }, [owner]);
  useFocusEffect(load);
  useReconnect(load);
  const mine = answer?.owner === owner ? answer.value : last?.owner === owner ? last.value : null;
  return {loaded: !!mine, ...(mine || NO_ALLOWANCE)};
}

/** Tests only. */
export const __resetStayAllowance = () => {
  last = null;
};
