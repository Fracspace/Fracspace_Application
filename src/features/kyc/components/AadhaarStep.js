// Aadhaar step body (board card 2): what to expect, then DigiLocker's own
// pages in a full-screen WebView, then a "Checking…" overlay while we sync.
// Logic from the parked KycAadhaar (4d158a3 / 8c41fbb): one start per tap,
// the return URL closes the sheet and syncs once, app links (intent://,
// market://) are ignored, a slow DigiLocker is polled 6 × 3 s.
import React, {useEffect, useRef, useState} from 'react';
import {ActivityIndicator, Modal, Pressable, StyleSheet, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {WebView} from 'react-native-webview';
import {Icon, Text, colors, fonts} from '@ui';
import {DIGILOCKER_RETURN, KYC_MOCK, setMockDigilockerOutcome, startDigilocker, syncDigilocker} from '../api';
import {checkError, isStepLocked, refreshKyc, setKyc} from '../store';
import {DIGILOCKER_ERROR_PROBE, DIGILOCKER_PAGE_TIMEOUT_MS, DIGILOCKER_TROUBLE, isDigilockerError, isFailed, isPageLeaving} from '../logic';
import {K, KyButton, Note, Why} from './parts';

const SYNC_TRIES = 6;
const SYNC_GAP = 3000;

const hostOf = url => {
  const m = /^https?:\/\/([^/?#]+)/i.exec(url || '');
  return m ? m[1] : 'digilocker.gov.in';
};

function Expect({n, title, children, art}) {
  return (
    <View style={st.ast}>
      <View style={st.astRow}>
        <View style={st.asn}>
          <Text style={st.asnT}>{n}</Text>
        </View>
        <Text style={st.astT}>{title}</Text>
        {art}
      </View>
      {children}
    </View>
  );
}

/** `.dlov` / `.dlcard`: the overlay while we hear back from DigiLocker. */
function Overlay({title, sub}) {
  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={() => {}}>
      <View style={st.ov}>
        <View style={st.ovCard}>
          <View style={st.dlg}>
            <Text style={st.dlgT}>D</Text>
          </View>
          <Text style={st.ovTitle}>{title}</Text>
          <Text style={st.ovSub}>{sub}</Text>
          <ActivityIndicator color={K.blue} style={st.ovSpin} />
        </View>
      </View>
    </Modal>
  );
}

/** `step` is this customer's aadhaar entry from /kyc/me. */
export function AadhaarStep({step, onDone, onOff}) {
  const [phase, setPhase] = useState('intro'); // intro | sheet | checking | pending
  const [session, setSession] = useState(null);
  const [starting, setStarting] = useState(false);
  const inFlight = useRef(false);
  const [note, setNote] = useState(null);
  const [pageUrl, setPageUrl] = useState('');
  const [pageLoading, setPageLoading] = useState(true);
  const [locked, setLocked] = useState(isStepLocked('aadhaar'));
  const web = useRef(null);
  const canGoBack = useRef(false);
  const returned = useRef(false);
  const alive = useRef(true);
  const hung = useRef(null);
  const ignoreLeave = useRef(0); // a blocked app link also fires the page's "leaving"
  useEffect(
    () => () => {
      alive.current = false;
      clearTimeout(hung.current);
    },
    [],
  );

  // A page that never arrives (28 Dec: DigiLocker's consent server stopped
  // answering after the PIN): timed from the moment a page starts going to
  // the next one, cleared when the next page has loaded.
  const stopWaiting = () => {
    clearTimeout(hung.current);
    hung.current = null;
  };
  const waitForPage = () => {
    stopWaiting();
    hung.current = setTimeout(() => {
      hung.current = null;
      if (alive.current && !returned.current) {
        setNote(DIGILOCKER_TROUBLE);
        closeSheet();
      }
    }, DIGILOCKER_PAGE_TIMEOUT_MS);
  };

  // The step failed earlier (e.g. no Aadhaar on that DigiLocker account).
  const earlier = isFailed(step?.status) ? step.message : null;

  const start = async () => {
    if (inFlight.current || locked) {
      return;
    }
    inFlight.current = true;
    setStarting(true);
    setNote(null);
    try {
      const data = await startDigilocker();
      returned.current = false;
      setSession(data);
      setPageUrl(data.url || '');
      setPageLoading(true);
      setPhase('sheet');
    } catch (e) {
      const r = checkError(e, 'aadhaar');
      setNote(r.field || r.note);
      if (r.locked) {
        setLocked(true);
      }
      if (r.off) {
        onOff?.();
      }
    } finally {
      inFlight.current = false;
      setStarting(false);
    }
  };

  const sync = async (verificationId, tries = 0) => {
    try {
      const data = await syncDigilocker(verificationId);
      if (!alive.current) {
        return;
      }
      if (data.pending && tries < SYNC_TRIES - 1) {
        setTimeout(() => alive.current && sync(verificationId, tries + 1), SYNC_GAP);
        return;
      }
      const s = data.check?.status;
      if (data.pending) {
        setKyc(data.kyc);
        setPhase('pending');
      } else if (s === 'passed' || s === 'needs_review') {
        setPhase('intro');
        setKyc(data.kyc);
        onDone?.(data.kyc, s);
      } else {
        setKyc(data.kyc);
        setNote(data.check?.message || 'We couldn’t get your Aadhaar from DigiLocker. Please try again.');
        setPhase('intro');
      }
    } catch (e) {
      if (!alive.current) {
        return;
      }
      setNote(checkError(e, 'aadhaar').note);
      setPhase('intro');
    }
  };

  // DigiLocker finished (or the user cancelled there): close and check.
  const onReturn = url => {
    if (returned.current) {
      return;
    }
    returned.current = true;
    stopWaiting();
    if (KYC_MOCK.on) {
      const m = /[?&]mock=(\w+)/.exec(url);
      setMockDigilockerOutcome(m ? m[1] : null);
    }
    setPhase('checking');
    sync(session.verificationId);
  };

  // DigiLocker's server failed and left its raw JSON error on screen: close
  // the page and say so, with the Try again button below.
  const onPageMessage = e => {
    const data = e?.nativeEvent?.data;
    if (returned.current) {
      return;
    }
    if (isPageLeaving(data)) {
      if (Date.now() > ignoreLeave.current) {
        waitForPage();
      }
    } else if (isDigilockerError(data)) {
      setNote(DIGILOCKER_TROUBLE);
      closeSheet();
    }
  };

  const closeSheet = () => {
    stopWaiting();
    setPhase('intro');
    refreshKyc(); // the card may now show "started"
  };

  const onAndroidBack = () => {
    if (canGoBack.current) {
      web.current?.goBack();
    } else {
      closeSheet();
    }
  };

  if (phase === 'pending') {
    return (
      <View>
        <Note icon="clock" tone="warn">
          Still checking. DigiLocker is taking a little longer. We’ll update this shortly. You can carry on with the other steps.
        </Note>
        <KyButton title="Check again" onPress={() => refreshKyc()} />
      </View>
    );
  }

  const failed = !!(note || earlier);
  return (
    <View>
      <Why>Aadhaar confirms your identity and address. We only receive what you allow on DigiLocker.</Why>
      {locked ? (
        <Note icon="lock" tone="error" style={st.gapB}>
          Too many attempts today. Please try again tomorrow.
        </Note>
      ) : failed ? (
        <Note tone="error" style={st.gapB}>
          {note || earlier}
        </Note>
      ) : null}
      <Text variant="caption" style={st.lead}>
        Before you continue to DigiLocker, here’s what to expect
      </Text>
      <Expect n={1} title="Verify Aadhaar via OTP" art={<AadhaarMini />} />
      <Expect n={2} title="Enter DigiLocker PIN" art={<PinMini />} />
      <Expect n={3} title="Allow document permission">
        <Text style={st.astSub}>
          Select your <Text style={st.astB}>Aadhaar card</Text> and tap <Text style={st.astB}>Allow</Text> to share it securely.
        </Text>
      </Expect>
      <Note icon="phone" tone="warn" style={st.gapT}>
        The OTP goes to the mobile number linked to your Aadhaar, which may not be the number you use today. Keep that phone handy.
      </Note>
      <KyButton
        title={failed ? 'Try again with DigiLocker' : 'Verify Aadhaar'}
        icon={<Icon name="arrowUpRight" size={14} color={colors.onInk} />}
        onPress={start}
        loading={starting}
        loadingText="Opening DigiLocker…"
        disabled={locked}
        style={st.gapT}
      />
      <Text variant="caption" style={st.redirect}>
        You’ll be redirected to DigiLocker (Meri Pehchaan)
      </Text>

      {phase === 'checking' ? <Overlay title="Checking your Aadhaar…" sub="This takes a few seconds. Please keep the app open." /> : null}

      <Modal visible={phase === 'sheet'} animationType="slide" onRequestClose={onAndroidBack} presentationStyle="fullScreen">
        <SafeAreaView style={st.sheet} edges={['top', 'bottom']}>
          <View style={st.sheetBar}>
            <Pressable onPress={closeSheet} hitSlop={12} accessibilityRole="button" accessibilityLabel="Close DigiLocker">
              <Icon name="close" size={20} color={colors.ink} />
            </Pressable>
            <View style={st.urlPill}>
              <Icon name="lock" size={12} color={K.ok} />
              <Text style={st.urlText} numberOfLines={1}>
                {KYC_MOCK.on ? 'digilocker.gov.in (mock)' : hostOf(pageUrl)}
              </Text>
            </View>
            <View style={st.sheetSpin}>{pageLoading ? <ActivityIndicator size="small" color={colors.ink} /> : null}</View>
          </View>
          {session ? (
            <WebView
              ref={web}
              source={session.url ? {uri: session.url} : {html: session.mockHtml}}
              originWhitelist={['*']}
              onShouldStartLoadWithRequest={req => {
                if (req.url.startsWith(DIGILOCKER_RETURN)) {
                  onReturn(req.url);
                  return false; // don't load our web page inside the app
                }
                // intent://, market:// etc. (DigiLocker offering its app) can't
                // load in a WebView; stay on the web flow (and don't time it).
                const ok = /^(https?|about|data|blob):/i.test(req.url);
                if (!ok) {
                  stopWaiting();
                  ignoreLeave.current = Date.now() + 2000;
                }
                return ok;
              }}
              onNavigationStateChange={nav => {
                canGoBack.current = nav.canGoBack;
                if (nav.url?.startsWith(DIGILOCKER_RETURN)) {
                  onReturn(nav.url); // backup for redirects some Android versions don't offer above
                } else if (nav.url && !nav.url.startsWith('about:')) {
                  setPageUrl(nav.url);
                }
              }}
              injectedJavaScript={DIGILOCKER_ERROR_PROBE}
              onMessage={onPageMessage}
              onLoadStart={() => {
                setPageLoading(true);
                waitForPage();
              }}
              onLoadEnd={() => {
                setPageLoading(false);
                stopWaiting();
              }}
              startInLoadingState
              renderLoading={() => (
                <View style={st.webLoading}>
                  <ActivityIndicator color={colors.ink} />
                </View>
              )}
              incognito
              javaScriptEnabled
              domStorageEnabled
              setSupportMultipleWindows={false}
            />
          ) : null}
        </SafeAreaView>
      </Modal>
    </View>
  );
}

// `.mini-aad`: a tiny Aadhaar card.
function AadhaarMini() {
  return (
    <View style={st.miniAad}>
      <View style={st.miniLine} />
      <View style={[st.miniLine, st.miniShort]} />
      <View style={st.miniSun} />
    </View>
  );
}

// `.mini-pin`: DigiLocker tile and a masked PIN.
function PinMini() {
  return (
    <View style={st.miniPin}>
      <View style={[st.dlg, st.dlgSm]}>
        <Text style={[st.dlgT, st.dlgSmT]}>D</Text>
      </View>
      <Text style={st.pinT}>• • • •</Text>
    </View>
  );
}

const st = StyleSheet.create({
  lead: {fontSize: 12, lineHeight: 18, marginHorizontal: 2, marginBottom: 2},
  gapB: {marginBottom: 12},
  gapT: {marginTop: 12},
  ast: {padding: 12, borderRadius: 16, backgroundColor: K.field, borderWidth: 1, borderColor: K.line, marginTop: 8},
  astRow: {flexDirection: 'row', alignItems: 'center', gap: 10},
  asn: {width: 24, height: 24, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(180,140,255,0.14)'},
  asnT: {fontFamily: fonts.extrabold, fontSize: 11, color: K.violet},
  astT: {flex: 1, fontFamily: fonts.bold, fontSize: 13.5, color: colors.white},
  astSub: {fontFamily: fonts.regular, fontSize: 11.5, lineHeight: 17, color: colors.label, marginTop: 8, marginLeft: 34},
  astB: {fontFamily: fonts.bold, fontSize: 11.5, color: colors.textSoft},
  redirect: {fontSize: 10.5, textAlign: 'center', marginTop: 8},
  miniAad: {width: 54, height: 34, borderRadius: 7, backgroundColor: '#F6ECDB', padding: 6, gap: 3, transform: [{rotate: '-4deg'}]},
  miniLine: {height: 3, borderRadius: 2, backgroundColor: 'rgba(181,53,43,0.35)', width: '80%'},
  miniShort: {width: '60%'},
  miniSun: {position: 'absolute', right: 5, bottom: 4, width: 12, height: 6, borderTopLeftRadius: 6, borderTopRightRadius: 6, borderWidth: 1.5, borderBottomWidth: 0, borderColor: '#E2572B'},
  miniPin: {flexDirection: 'row', alignItems: 'center', gap: 6},
  pinT: {fontFamily: fonts.extrabold, fontSize: 12, color: K.violet, letterSpacing: 1.2},
  dlg: {width: 56, height: 56, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: '#3B63DF'},
  dlgT: {fontFamily: fonts.extrabold, fontSize: 26, color: colors.white},
  dlgSm: {width: 22, height: 22, borderRadius: 7},
  dlgSmT: {fontSize: 11},
  ov: {flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, backgroundColor: 'rgba(5,5,7,0.86)'},
  ovCard: {
    width: '100%',
    maxWidth: 320,
    alignItems: 'center',
    paddingVertical: 26,
    paddingHorizontal: 22,
    borderRadius: 28,
    backgroundColor: K.card,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  ovTitle: {fontFamily: fonts.bold, fontSize: 17, color: colors.white, marginTop: 16, textAlign: 'center'},
  ovSub: {fontFamily: fonts.regular, fontSize: 12.5, lineHeight: 18, color: colors.label, marginTop: 6, textAlign: 'center'},
  ovSpin: {marginTop: 18},
  sheet: {flex: 1, backgroundColor: colors.bg},
  sheetBar: {flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, height: 52, borderBottomWidth: 1, borderBottomColor: colors.hairline},
  urlPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: K.field,
    borderRadius: 16,
    paddingVertical: 6,
    paddingHorizontal: 12,
    marginHorizontal: 14,
  },
  urlText: {fontFamily: fonts.medium, fontSize: 12.5, color: colors.textSoft, marginLeft: 6, flexShrink: 1},
  sheetSpin: {width: 22, alignItems: 'flex-end'},
  webLoading: {...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.white},
});
