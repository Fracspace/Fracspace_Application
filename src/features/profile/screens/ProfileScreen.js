// Profile tab (board "B · 07 · Profile"). Takes over the legacy `Profile`
// route. Behaviour is the old Screen/Profile.js: profile refresh on open,
// photo upload, documents, the same links and contacts, and Logout / Delete
// Account through the shared legacy hook. The board's edit form saves name and
// address through PUT /users/me/profile (tracker row 24); phone and email are
// read-only there because they need verification first. The avatar changes
// the photo. The body between the header and Help / Log out follows the
// backend's Profile layout (components/ProfileBody, sections/).
import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Alert, Share, StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {useDispatch, useSelector} from 'react-redux';
import DeviceInfo from 'react-native-device-info';
import messaging from '@react-native-firebase/messaging';
import {ConfirmDialog, Icon, PressScale, Row, RowGroup, Screen, Text, colors, fonts, useToast} from '@ui';
import {refrerLink, useAccountActions} from '@legacy/index';
import {useSession} from '@hooks/useSession';
import {useEkyc} from '@features/kyc';
import {applyPhoto, applyProfile, errorText, fetchProfile, uploadProfilePhoto} from '../account';
import {documentsOf, resolveDocRoute, profileDraftOf, referralShareText} from '../logic';
import {useStayAllowance} from '@features/compstay';
import {useJourney} from '@features/journey';
import {updateProfile} from '../api';
import {EditCard} from '../components/EditCard';
import {Identity} from '../components/Identity';
import {HelpCard} from '../components/HelpCard';
import {ProfileBody} from '../components/ProfileBody';
import {PhotoSheet} from '../components/PhotoSheet';

function Section({title, children}) {
  return (
    <View style={styles.sec}>
      {title ? (
        <Text variant="h2" style={styles.shead}>
          {title}
        </Text>
      ) : null}
      {children}
    </View>
  );
}

function useReferral() {
  const dispatch = useDispatch();
  const referral = useSelector(s => s.property?.referralData);
  const asked = useRef(false);
  useEffect(() => {
    if (!asked.current && !referral?.referralCode) {
      asked.current = true;
      dispatch(refrerLink());
    }
  }, [dispatch, referral?.referralCode]);
  return referral;
}

/** Development builds only: long-press the version to share this device's FCM token. */
async function shareFcmToken() {
  try {
    await Share.share({message: await messaging().getToken()});
  } catch (e) {
    Alert.alert('FCM token', 'Could not read the token. Check the internet connection.');
  }
}

export function ProfileScreen() {
  const nav = useNavigation();
  const toast = useToast();
  const {user, globalState, setGlobalState} = useSession();
  const {logOut, deleteAccount, deleting} = useAccountActions();
  const referral = useReferral();
  const ekyc = useEkyc(); // new e-KYC on (code switch + `account.ekyc` flag)
  const photoSheet = useRef(null);
  const [photo, setPhoto] = useState(undefined);
  const [uploading, setUploading] = useState(false);
  const [docsOpen, setDocsOpen] = useState(false);
  const [askDelete, setAskDelete] = useState(false);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    fetchProfile()
      .then(p => {
        setPhoto(p.user?.profilePicture || '');
        setGlobalState(applyProfile(p));
      })
      .catch(e => {
        if (e?.response) {
          toast(errorText(e));
        }
      });
  }, [setGlobalState, toast]);

  const docs = useMemo(() => documentsOf(user), [user]);
  // Complimentary stays: the server says whether to show the card (guide, 29 Dec).
  const stays = useStayAllowance();
  const journey = useJourney({whenLive: true}).summary; // the My purchase row
  const shownPhoto = (photo ?? globalState?.userProfile ?? user?.profilePicture) || null;

  const openDoc = async doc => {
    const r = await resolveDocRoute(doc);
    if (r) {
      nav.navigate(r.name, r.params);
    }
  };
  const onDocuments = () => {
    if (docs?.mode === 'single') {
      openDoc(docs.doc);
    } else {
      setDocsOpen(o => !o);
    }
  };

  const onPhoto = useCallback(
    async asset => {
      const before = photo;
      setPhoto(asset.uri);
      setUploading(true);
      try {
        const {message, url} = await uploadProfilePhoto(asset);
        setPhoto(url || asset.uri);
        setGlobalState(applyPhoto(url || asset.uri));
        toast(message);
      } catch (e) {
        setPhoto(before);
        toast(errorText(e));
      } finally {
        setUploading(false);
      }
    },
    [photo, setGlobalState, toast],
  );

  // Saved only when the refreshed profile shows the new values, so a field the server ignored isn't reported as saved.
  const saveProfile = async body => {
    try {
      await updateProfile(body);
      const p = await fetchProfile();
      setGlobalState(applyProfile(p));
      const stuck = (body.userName != null && p.user?.userName !== body.userName) || (body.postalAddress != null && (p.user?.postalAddress || '') !== body.postalAddress);
      if (stuck) {
        throw new Error('Your changes weren’t saved. Please try again.');
      }
      setEditing(false);
      toast('Profile updated');
    } catch (e) {
      toast(e?.message || 'Couldn’t save your changes. Try again.');
      throw e;
    }
  };

  const shareInvite = () => {
    const message = referralShareText(referral);
    if (message) {
      Share.share({message}).catch(() => {});
    }
  };

  // What the server-ordered sections (../sections) draw from.
  const body = {user, docs, docsOpen, onDocuments, openDoc, ekyc, stays, journey, referral, shareInvite, go: (name, params) => nav.navigate(name, params)};

  return (
    <Screen scroll>
      <Identity
        name={user?.userName || globalState?.userName}
        phone={user?.phoneNumber}
        photo={shownPhoto}
        verified={!!user?.verification}
        busy={uploading}
        editing={editing}
        onPhoto={() => photoSheet.current?.open()}
        onEdit={() => setEditing(e => !e)}
      />

      {editing ? (
        <EditCard
          initial={profileDraftOf(user)}
          phone={user?.phoneNumber}
          email={user?.email || globalState?.userEmail}
          onCancel={() => setEditing(false)}
          onSave={saveProfile}
        />
      ) : null}

      <ProfileBody value={body} />

      <Section>
        <HelpCard />
      </Section>

      <Section>
        <RowGroup>
          <Row icon="logout" title="Log out" onPress={logOut} />
        </RowGroup>
        <PressScale to={0.98} onPress={() => setAskDelete(true)} accessibilityRole="button" style={styles.del}>
          <View style={styles.delIc}>
            <Icon name="trash" size={18} color="#FF8A7E" />
          </View>
          <Text style={styles.delT}>Delete account</Text>
          <Icon name="chevronRight" size={16} color="#FF8A7E" />
        </PressScale>
        <View style={styles.foot}>
          <Text variant="caption" onLongPress={__DEV__ ? shareFcmToken : undefined}>
            Version {DeviceInfo.getVersion()}
          </Text>
          <Text style={styles.co}>Fracspace Private Limited</Text>
        </View>
      </Section>

      <PhotoSheet ref={photoSheet} onPicked={onPhoto} />
      {/* Same wording as the old DeleteAccountModal. */}
      <ConfirmDialog
        visible={askDelete}
        icon={<Icon name="trash" size={22} color="#FF8A7E" />}
        title="Delete Account"
        message="Are you sure you want to delete this account?"
        cancelLabel="Cancel"
        confirmLabel="Delete"
        busy={deleting}
        onCancel={() => setAskDelete(false)}
        onConfirm={async () => {
          if (await deleteAccount()) {
            setAskDelete(false);
          }
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  sec: {paddingHorizontal: 20, paddingTop: 34},
  del: {flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 10, padding: 14, borderRadius: 18, backgroundColor: 'rgba(255,120,110,0.06)', borderWidth: 1, borderColor: 'rgba(255,120,110,0.35)'},
  delIc: {width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,120,110,0.14)'},
  delT: {flex: 1, fontFamily: fonts.bold, fontSize: 14, color: colors.white},
  foot: {alignItems: 'center', marginTop: 26, gap: 4},
  co: {fontFamily: fonts.semibold, fontSize: 13, color: colors.textMuted},
});
