// Profile tab (board "B · 07 · Profile"). Takes over the legacy `Profile`
// route. Behaviour is the old Screen/Profile.js: profile refresh on open,
// photo upload, documents, the same links and contacts, and Logout / Delete
// Account through the shared legacy hook. The board's edit form saves name and
// address through PUT /users/me/profile (tracker row 24); phone and email are
// read-only there because they need verification first. The avatar changes
// the photo.
import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Alert, Linking, Platform, Share, StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {useDispatch, useSelector} from 'react-redux';
import DeviceInfo from 'react-native-device-info';
import messaging from '@react-native-firebase/messaging';
import {ConfirmDialog, Icon, PressScale, Row, RowGroup, Screen, Text, colors, fonts, useToast} from '@ui';
import {refrerLink, useAccountActions} from '@legacy/index';
import {useSession} from '@hooks/useSession';
import {KYC_FLOW_ENABLED} from '@features/kyc';
import {applyPhoto, applyProfile, errorText, fetchProfile, uploadProfilePhoto} from '../account';
import {compStayProperties, docRoute, documentsOf, profileDraftOf, referralShareText} from '../logic';
import {updateProfile} from '../api';
import {EditCard} from '../components/EditCard';
import {Identity} from '../components/Identity';
import {CompStayCard} from '../components/CompStayCard';
import {InviteCard} from '../components/InviteCard';
import {HelpCard} from '../components/HelpCard';
import {ListPropertyCard} from '../components/ListPropertyCard';
import {PhotoSheet} from '../components/PhotoSheet';

const INSTAGRAM = 'https://www.instagram.com/fracspace?igsh=MXhtdWZpeDV5MWI3eA==';
const WA_CHANNEL = 'https://whatsapp.com/channel/0029VaoLalvGzzKMazD5eC0r';
const STORE =
  Platform.OS === 'ios' ? 'https://apps.apple.com/in/app/fracspace/id6498551006' : 'https://play.google.com/store/apps/details?id=com.fracspace';

const open = url => Linking.openURL(url).catch(() => {});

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
  const stays = useMemo(() => compStayProperties(user?.ownedProperties), [user?.ownedProperties]);
  const shownPhoto = (photo ?? globalState?.userProfile ?? user?.profilePicture) || null;
  const go = (name, params) => () => nav.navigate(name, params);

  const openDoc = doc => {
    const r = docRoute(doc);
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

      {stays.length ? (
        <View style={styles.first}>
          <CompStayCard onBook={go('Enquire')} />
        </View>
      ) : null}

      {referral?.referralCode ? (
        <View style={styles.secTight}>
          <InviteCard code={referral.referralCode} onShare={shareInvite} />
        </View>
      ) : null}

      <View style={styles.secTight}>
        <ListPropertyCard onPress={go('ListProperty')} />
      </View>

      <Section title="Account">
        <RowGroup>
          {docs ? (
            <Row
              icon="document"
              title="Documents"
              onPress={onDocuments}
              accessibilityState={docs.mode === 'list' ? {expanded: docsOpen} : undefined}
              right={docs.mode === 'list' ? <Icon name="chevronDown" size={16} color="#7E7E84" /> : <Icon name="chevronRight" size={16} color="#6B6B70" />}
            />
          ) : null}
          {docs?.mode === 'list' && docsOpen ? (
            <View style={styles.docs}>
              {docs.docs.map(d => (
                <PressScale key={d.key} to={0.98} disabled={!d.url} onPress={() => openDoc(d)} accessibilityRole="button" style={styles.doc}>
                  <Text style={styles.docT}>{d.label}</Text>
                  {d.url ? (
                    <View style={styles.ver}>
                      <Text style={styles.verT}>Verified</Text>
                    </View>
                  ) : (
                    <Text variant="caption">Not uploaded</Text>
                  )}
                </PressScale>
              ))}
            </View>
          ) : null}
          {/* New e-KYC (KYC_FLOW_ENABLED): not on the board, which only shows the Verified chip. */}
          {KYC_FLOW_ENABLED && !user?.verification ? <Row icon="shield" title="Verify your identity" chevron onPress={go('Kyc')} /> : null}
          <Row icon="clock" title="Purchase history" chevron onPress={go('BookingHistory')} />
          <Row icon="pin" title="Site visit history" chevron onPress={go('SiteHistory')} />
          <Row icon="heart" title="Saved properties" chevron onPress={go('Like')} />
          <Row icon="bell" title="Notifications" chevron onPress={go('NotificationsScreen')} />
        </RowGroup>
      </Section>

      <Section title="Stay connected">
        <RowGroup>
          <Row icon="chat" title="Chat with us" chevron onPress={go('Chat')} />
          <Row icon="instagram" title="Follow us on Instagram" chevron onPress={() => open(INSTAGRAM)} />
          <Row icon="whatsappFull" title="Join our WhatsApp channel" chevron onPress={() => open(WA_CHANNEL)} />
          <Row icon="star" title="Rate our app" chevron onPress={() => open(STORE)} />
        </RowGroup>
      </Section>

      <Section title="Fracspace">
        <RowGroup>
          <Row icon="shield" title="Policies" chevron onPress={go('Policies')} />
          <Row icon="lock" title="Privacy & data" chevron onPress={go('PrivacyData')} />
          <Row icon="info" title="About Fracspace" chevron onPress={go('Aboutus')} />
        </RowGroup>
      </Section>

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
  first: {paddingHorizontal: 20, paddingTop: 22},
  secTight: {paddingHorizontal: 20, paddingTop: 14},
  sec: {paddingHorizontal: 20, paddingTop: 34},
  shead: {marginBottom: 14},
  docs: {paddingLeft: 64, paddingRight: 14, paddingBottom: 8},
  doc: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10},
  docT: {fontFamily: fonts.semibold, fontSize: 13.5, color: colors.text},
  ver: {height: 22, paddingHorizontal: 8, borderRadius: 999, justifyContent: 'center', backgroundColor: 'rgba(126,214,165,0.1)', borderWidth: 1, borderColor: 'rgba(126,214,165,0.3)'},
  verT: {fontFamily: fonts.bold, fontSize: 10, color: colors.positive},
  del: {flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 10, padding: 14, borderRadius: 18, backgroundColor: 'rgba(255,120,110,0.06)', borderWidth: 1, borderColor: 'rgba(255,120,110,0.35)'},
  delIc: {width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,120,110,0.14)'},
  delT: {flex: 1, fontFamily: fonts.bold, fontSize: 14, color: colors.white},
  foot: {alignItems: 'center', marginTop: 26, gap: 4},
  co: {fontFamily: fonts.semibold, fontSize: 13, color: colors.textMuted},
});
