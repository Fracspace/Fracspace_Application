// The KYC photo step's state from GET /users/me/kyc-photo, fetched when the
// screen gains focus. `uploaded(url)` records a new upload at once.
import {useCallback, useContext, useRef, useState} from 'react';
import {useFocusEffect} from '@react-navigation/native';
import {AppContext} from '@legacy/index';
import {getKycPhoto} from './api';
import {kycPhotoOf, photoState} from './logic';

export function useKycPhoto() {
  const {globalState} = useContext(AppContext) || {};
  const owner = globalState?.userEmail || globalState?.userDetails?.email || null;
  const [server, setServer] = useState(null); // {owner, value}
  const seq = useRef(0);

  useFocusEffect(
    useCallback(() => {
      const mine = ++seq.current;
      getKycPhoto()
        .then(d => mine === seq.current && setServer({owner, value: kycPhotoOf(d)}))
        // No answer: keep what we had; the profile photo stands in.
        .catch(() => {});
    }, [owner]),
  );

  const uploaded = useCallback(
    url => {
      seq.current++; // an older answer must not undo the upload
      setServer(prev => ({owner, value: {required: prev?.value?.required ?? true, done: true, url}}));
    },
    [owner],
  );

  const value = server?.owner === owner ? server.value : null;
  return {...photoState(value, globalState), uploaded};
}
