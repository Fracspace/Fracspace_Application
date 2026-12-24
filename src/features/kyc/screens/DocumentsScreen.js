// The old document upload (Screen/Version2_O/ProfileVerification), redrawn in
// the new UI's dark theme with the Digital KYC cards. Same documents, rules,
// wording and endpoint (POST /users/verification1, then /users/profile to
// refresh userDetails); the rules live in ../documents.js.
//
// Shown in the Wallet tab (`tab`) for unverified customers who don't get the
// new e-KYC: anyone who already sent documents (the "received" card), and
// everyone when the e-KYC is switched off (`account.ekyc` hidden).
import React, {useContext, useState} from 'react';
import {Alert, Image, Pressable, ScrollView, StatusBar, StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import LinearGradient from 'react-native-linear-gradient';
import {launchImageLibrary} from 'react-native-image-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {Header, Icon, Text, colors, fonts, ls, spacing, useToast} from '@ui';
import {AppContext, DocumentPicker, ProfileDetails, UPLOAD_PHOTO_OPTIONS, Verification} from '@legacy/index';
import {MAX_SIZE_LABEL, docsFor, docsStage, fileOfAsset, sizeLabel, uploadError, uploadFields} from '../documents';
import {K, KyButton, Note} from '../components/parts';

const TILE = {
  camera: {bg: 'rgba(110,231,160,0.12)', fg: K.ok},
  fingerprint: {bg: 'rgba(180,140,255,0.14)', fg: K.violet},
  idCard: {bg: 'rgba(122,167,255,0.12)', fg: K.blue},
  bank: {bg: 'rgba(122,167,255,0.12)', fg: K.blue},
  pin: {bg: 'rgba(242,184,92,0.12)', fg: K.warn},
};

// The floating tab bar (74pt, `bottom: max(16, inset − 18)`) plus a little air.
const tabBarTop = insets => Math.max(16, insets.bottom - 18) + 74 + 10;

export function DocumentsScreen({tab = false}) {
  const nav = useNavigation();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const {globalState, setGlobalState} = useContext(AppContext) || {};
  const [docs, setDocs] = useState({profile: null, aadhaar: null, pan: null, cheque: null});
  const [uploading, setUploading] = useState(false);

  const phone = globalState?.userPhone;
  const user = globalState?.userDetails;
  const list = docsFor(phone);
  const address = globalState?.verificationAddress || '';
  const stage = docsStage(user);
  const added = list.filter(d => docs[d.key]).length;
  const bottomGap = tab ? tabBarTop(insets) : insets.bottom + 12;

  const pick = async doc => {
    try {
      if (doc.pick === 'pdf') {
        const file = await DocumentPicker.pickSingle({type: [DocumentPicker.types.pdf]});
        setDocs(p => ({...p, [doc.key]: file}));
        return;
      }
      const asset = await new Promise((resolve, reject) =>
        launchImageLibrary(UPLOAD_PHOTO_OPTIONS, res => (res.didCancel ? reject('cancelled') : res.errorCode ? reject(res.errorMessage) : resolve(res.assets?.[0]))),
      );
      const file = fileOfAsset(asset, doc.key);
      if (file) {
        setDocs(p => ({...p, [doc.key]: file}));
      }
    } catch (err) {
      if (err !== 'cancelled' && !DocumentPicker.isCancel(err)) {
        Alert.alert('Couldn’t open the file', String(err?.message || err || 'Please try again.'));
      }
    }
  };

  const refreshProfile = async () => {
    try {
      const [token, email] = await Promise.all([AsyncStorage.getItem('mytoken'), AsyncStorage.getItem('Email')]);
      const res = (await ProfileDetails(JSON.stringify({email}), token))?.data;
      if (res?.success) {
        setGlobalState?.(prev => ({...prev, userDetails: res.data}));
      }
    } catch {
      // The upload went through; the received card shows on the next profile read.
    }
  };

  const submit = async () => {
    const pincode = globalState?.verificationPincode || '';
    const problem = uploadError({phone, docs, address, pincode});
    if (problem) {
      Alert.alert(...problem);
      return;
    }
    const form = new FormData();
    uploadFields({email: globalState?.userEmail, docs, address, pincode}).forEach(([k, v]) => form.append(k, v));
    setUploading(true);
    try {
      const res = (await Verification(form))?.data;
      if (res?.success) {
        toast('Documents uploaded');
        await refreshProfile();
      } else {
        Alert.alert('Upload Failed', res?.message || 'Server rejected the upload.');
      }
    } catch (error) {
      Alert.alert('Upload Failed', error?.response?.data?.message || error?.message || 'Something went wrong. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  const explore = () => nav.navigate('BottomNavigations', {screen: 'HomeStack'});

  return (
    <View style={[st.screen, {paddingTop: insets.top}]}>
      <StatusBar barStyle="light-content" backgroundColor={colors.bg} />
      <LinearGradient colors={['rgba(122,167,255,0.10)', 'rgba(17,17,19,0)']} style={st.glow} pointerEvents="none" />
      {tab ? <View style={st.topGap} /> : <Header back />}
      <ScrollView contentContainerStyle={{paddingBottom: bottomGap + 110}} keyboardShouldPersistTaps="handled">
        <View style={st.titleWrap}>
          <Text style={st.h1} accessibilityRole="header">
            {stage === 'upload' ? 'Verify your profile' : 'Profile verification'}
          </Text>
          {stage === 'upload' ? <Text style={st.lead}>One quick step to unlock investing</Text> : null}
        </View>

        {stage === 'upload' ? (
          <View style={st.body}>
            <View style={st.prog}>
              <Text style={st.progT}>
                <Text style={st.progB}>{added}</Text> of {list.length} added
              </Text>
              <View style={st.bar}>
                <LinearGradient colors={['#A2A2A2', K.ok]} start={{x: 0, y: 0}} end={{x: 1, y: 0}} style={[st.fill, {width: `${(added / list.length) * 100}%`}]} />
              </View>
            </View>
            <View style={st.cards}>
              {list.map(doc => (
                <DocCard key={doc.key} doc={doc} file={docs[doc.key]} onPick={() => pick(doc)} onRemove={() => setDocs(p => ({...p, [doc.key]: null}))} />
              ))}
              <Card
                icon="pin"
                title="Address"
                sub={address || 'Search your residential address'}
                subTone={address ? colors.white : null}
                done={!!address}
                onPress={() => nav.navigate('AddressSearchScreen')}
                right={<Icon name="chevronRight" size={16} color={K.blue} />}
              />
            </View>
            <Note icon="info" style={st.gapT}>
              Each file must be less than {MAX_SIZE_LABEL}.
            </Note>
          </View>
        ) : (
          <View style={st.body}>
            <Received name={globalState?.userName} />
          </View>
        )}
      </ScrollView>

      <View style={[st.dock, {paddingBottom: bottomGap}]} pointerEvents="box-none">
        <LinearGradient colors={['rgba(17,17,19,0)', colors.bg, colors.bg]} locations={[0, 0.3, 1]} style={StyleSheet.absoluteFill} pointerEvents="none" />
        {stage === 'upload' ? (
          <KyButton title="Submit" loading={uploading} loadingText="Uploading…" onPress={submit} style={st.cta} />
        ) : (
          <KyButton title="Explore properties →" onPress={explore} style={st.cta} />
        )}
        <View style={st.sec}>
          <Icon name="lock" size={13} color={colors.label} />
          <Text style={st.secT}>Your data is secure and encrypted</Text>
        </View>
      </View>
    </View>
  );
}

/** One row card: icon tile (or a picture), title, line under it, something on the right. */
function Card({icon, image, title, sub, subTone, done, onPress, right, label}) {
  const tile = TILE[icon] || TILE.idCard;
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={label || `${title}. ${sub}`}
      style={({pressed}) => [st.card, done && st.cardDone, pressed && st.pressed]}>
      {image ? (
        <Image source={{uri: image}} style={st.thumb} />
      ) : (
        <View style={[st.tile, {backgroundColor: tile.bg}]}>
          <Icon name={icon} size={22} color={tile.fg} />
        </View>
      )}
      <View style={st.headText}>
        <Text style={st.title}>{title}</Text>
        <Text style={[st.sub, subTone && {color: subTone}]} numberOfLines={2}>
          {sub}
        </Text>
      </View>
      {right}
    </Pressable>
  );
}

function DocCard({doc, file, onPick, onRemove}) {
  if (!file) {
    return (
      <Card
        icon={doc.icon}
        title={doc.title}
        sub={`Allowed: ${doc.formats}`}
        onPress={onPick}
        label={`Upload ${doc.upload}. Allowed: ${doc.formats}`}
        right={
          <View style={st.up}>
            <Icon name="upload" size={15} color={colors.onInk} />
          </View>
        }
      />
    );
  }
  const size = sizeLabel(file.size);
  return (
    <Card
      icon={doc.icon}
      image={doc.pick === 'image' ? file.uri : null}
      title={doc.title}
      sub={`${file.name || 'File added'}${size ? ` · ${size}` : ''}`}
      done
      right={
        <View style={st.rightRow}>
          <View style={st.ok}>
            <Icon name="check" size={9} color={K.ok} />
            <Text style={st.okT}>Added</Text>
          </View>
          <Pressable onPress={onRemove} hitSlop={10} accessibilityRole="button" accessibilityLabel={`Remove ${doc.title}`} style={st.trash}>
            <Icon name="trash" size={17} color={colors.label} />
          </Pressable>
        </View>
      }
    />
  );
}

/** The old "We’ve received your documents!" page as a card. */
function Received({name}) {
  const first = typeof name === 'string' ? name.trim().split(/\s+/)[0] : '';
  return (
    <View style={st.result}>
      <View style={st.badge}>
        <Icon name="clock" size={28} color={K.warn} />
      </View>
      <Text style={st.rTitle}>We’ve received your documents!</Text>
      <Text style={st.rSub}>
        Verification is in progress and may take up to <Text style={st.rB}>1–2 business days</Text>.
      </Text>
      <Text style={[st.rSub, st.rGap]}>
        <Text style={st.rB}>Thank you{first ? `, ${first},` : ''}</Text> for your patience. You’ll be notified soon.
      </Text>
    </View>
  );
}

const st = StyleSheet.create({
  screen: {flex: 1, backgroundColor: colors.bg},
  glow: {position: 'absolute', top: 0, left: 0, right: 0, height: 320},
  topGap: {height: 16},
  titleWrap: {paddingHorizontal: spacing.gutter, alignItems: 'center', marginBottom: 20},
  h1: {fontFamily: fonts.extrabold, fontSize: 28, lineHeight: 34, letterSpacing: ls(-0.02, 28), color: colors.white, includeFontPadding: false},
  lead: {fontFamily: fonts.regular, fontSize: 13.5, color: colors.label, marginTop: 6},
  body: {paddingHorizontal: spacing.gutter},
  prog: {flexDirection: 'row', alignItems: 'center', gap: 12},
  progT: {fontFamily: fonts.regular, fontSize: 12, color: colors.label},
  progB: {fontFamily: fonts.bold, fontSize: 12, color: colors.white},
  bar: {flex: 1, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.08)', overflow: 'hidden'},
  fill: {height: '100%', borderRadius: 2},
  cards: {gap: 10, marginTop: 14},
  gapT: {marginTop: 12},
  card: {flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 22, backgroundColor: K.card, borderWidth: 1, borderColor: K.line},
  cardDone: {borderColor: K.okLine},
  pressed: {transform: [{scale: 0.98}]},
  tile: {width: 46, height: 46, borderRadius: 15, alignItems: 'center', justifyContent: 'center'},
  thumb: {width: 46, height: 46, borderRadius: 12, backgroundColor: K.field},
  headText: {flex: 1, minWidth: 0},
  title: {fontFamily: fonts.bold, fontSize: 15, color: colors.white},
  sub: {fontFamily: fonts.regular, fontSize: 12, lineHeight: 16, color: colors.label, marginTop: 2},
  up: {width: 30, height: 30, borderRadius: 10, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center'},
  rightRow: {flexDirection: 'row', alignItems: 'center', gap: 10},
  ok: {height: 22, paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 999, backgroundColor: 'rgba(110,231,160,0.12)'},
  okT: {fontFamily: fonts.extrabold, fontSize: 10, color: K.ok, includeFontPadding: false},
  trash: {padding: 2},
  result: {alignItems: 'center', paddingVertical: 26, paddingHorizontal: 22, borderRadius: 28, backgroundColor: K.card, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)'},
  badge: {
    width: 84,
    height: 84,
    borderRadius: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 10,
    backgroundColor: 'rgba(242,184,92,0.14)',
    borderColor: 'rgba(242,184,92,0.06)',
  },
  rTitle: {fontFamily: fonts.bold, fontSize: 19, color: colors.white, marginTop: 16, textAlign: 'center'},
  rSub: {fontFamily: fonts.regular, fontSize: 13, lineHeight: 19.5, color: colors.label, marginTop: 6, textAlign: 'center'},
  rB: {fontFamily: fonts.bold, color: colors.ink},
  rGap: {marginTop: 10},
  dock: {position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: 16, paddingHorizontal: spacing.gutter, zIndex: 30, elevation: 30},
  cta: {height: 56, borderRadius: 999, marginTop: 0},
  sec: {flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 12},
  secT: {fontFamily: fonts.regular, fontSize: 12, color: colors.label},
});
