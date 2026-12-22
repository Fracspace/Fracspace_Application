// Profile section registry: layout `type` → component (screen=profile,
// backend doc 21 Dec 2026 §4). Every section reads the screen's data from
// ProfileContext; `props` and `state` come from the layout.
import React, {createContext, useContext} from 'react';
import {Image, Linking, Platform, StyleSheet, View} from 'react-native';
import {registerSections} from '@sdui';
import {Button, GlassCard, Icon, Pill, PressScale, Row, RowGroup, Text, colors, fonts, spacing} from '@ui';
import {useHomeNav} from '@features/home';
import {KYC_FLOW_ENABLED} from '@features/kyc';
import {announcementOf, connectRows, titleOf} from '../layout';
import {CompStayCard} from '../components/CompStayCard';
import {InviteCard} from '../components/InviteCard';

export const ProfileContext = createContext(null);
const useProfile = () => useContext(ProfileContext);

const STORE =
  Platform.OS === 'ios' ? 'https://apps.apple.com/in/app/fracspace/id6498551006' : 'https://play.google.com/store/apps/details?id=com.fracspace';

// Built-in Stay connected rows (the old Profile's links).
const CONNECT = {
  chat: {icon: 'chat', label: 'Chat with us'},
  instagram: {icon: 'instagram', label: 'Follow us on Instagram', url: 'https://www.instagram.com/fracspace?igsh=MXhtdWZpeDV5MWI3eA=='},
  whatsapp: {icon: 'whatsappFull', label: 'Join our WhatsApp channel', url: 'https://whatsapp.com/channel/0029VaoLalvGzzKMazD5eC0r'},
  rate: {icon: 'star', label: 'Rate our app', url: STORE},
};
const CONNECT_ORDER = ['chat', 'instagram', 'whatsapp', 'rate'];

// Built-in names, used for headings and for the coming-soon teaser.
export const BUILT_IN_TITLE = {
  compStays: 'Complimentary stays',
  referral: 'Invite friends to Fracspace',
  account: 'Account',
  connect: 'Stay connected',
  about: 'Fracspace',
};

const open = url => Linking.openURL(url).catch(() => {});

function Heading({children}) {
  return (
    <Text variant="h2" style={styles.shead}>
      {children}
    </Text>
  );
}

/** `coming_soon`: the same teaser Home draws (title, Coming soon tag, Home's line). */
function ComingSoon({title}) {
  return (
    <View>
      {title ? <Heading>{title}</Heading> : null}
      <GlassCard padding={18} style={styles.soon}>
        <Pill variant="tag" label="Coming soon" />
        <Text variant="small" style={styles.soonLine}>
          Something new is on its way.
        </Text>
      </GlassCard>
    </View>
  );
}

const teaser = (type, props, state) => (state === 'coming_soon' ? <ComingSoon title={titleOf(props) || BUILT_IN_TITLE[type]} /> : null);

function CompStaysSection({props, state, onTap}) {
  const {go} = useProfile();
  return (
    teaser('compStays', props, state) || (
      <CompStayCard
        label={titleOf(props)}
        onBook={() => {
          onTap?.('book');
          go('Enquire');
        }}
      />
    )
  );
}

function ReferralSection({props, state, onTap}) {
  const {referral, shareInvite} = useProfile();
  return (
    teaser('referral', props, state) || (
      <InviteCard
        title={titleOf(props)}
        code={referral.referralCode}
        onShare={() => {
          onTap?.('share');
          shareInvite();
        }}
      />
    )
  );
}

function AccountSection({props, state}) {
  const {user, docs, docsOpen, onDocuments, openDoc, go} = useProfile();
  return (
    teaser('account', props, state) || (
      <View>
        <Heading>{titleOf(props) || BUILT_IN_TITLE.account}</Heading>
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
          {KYC_FLOW_ENABLED && !user?.verification ? <Row icon="shield" title="Verify your identity" chevron onPress={() => go('Kyc')} /> : null}
          <Row icon="clock" title="Purchase history" chevron onPress={() => go('BookingHistory')} />
          <Row icon="pin" title="Site visit history" chevron onPress={() => go('SiteHistory')} />
          <Row icon="heart" title="Saved properties" chevron onPress={() => go('Like')} />
          <Row icon="bell" title="Notifications" chevron onPress={() => go('NotificationsScreen')} />
        </RowGroup>
      </View>
    )
  );
}

function ConnectSection({props, state, onTap}) {
  const {go} = useProfile();
  if (state === 'coming_soon') {
    return teaser('connect', props, state);
  }
  const rows = connectRows(props) || CONNECT_ORDER.map(kind => ({kind, label: null, url: null}));
  return (
    <View>
      <Heading>{titleOf(props) || BUILT_IN_TITLE.connect}</Heading>
      <RowGroup>
        {rows.map(r => {
          const b = CONNECT[r.kind];
          const press = () => {
            onTap?.(r.kind);
            if (r.kind === 'chat') {
              go('Chat');
            } else {
              open(r.url || b.url);
            }
          };
          return <Row key={r.kind} icon={b.icon} title={r.label || b.label} chevron onPress={press} />;
        })}
      </RowGroup>
    </View>
  );
}

function AboutSection({props, state}) {
  const {go} = useProfile();
  return (
    teaser('about', props, state) || (
      <View>
        <Heading>{titleOf(props) || BUILT_IN_TITLE.about}</Heading>
        <RowGroup>
          <Row icon="shield" title="Policies" chevron onPress={() => go('Policies')} />
          <Row icon="lock" title="Privacy & data" chevron onPress={() => go('PrivacyData')} />
          <Row icon="info" title="About Fracspace" chevron onPress={() => go('Aboutus')} />
        </RowGroup>
      </View>
    )
  );
}

/** Banner card: image, title, text, optional CTA through Home's action handler and allowlist. */
function AnnouncementSection({props, state, onTap}) {
  const a = announcementOf(props);
  const homeNav = useHomeNav();
  if (!a) {
    return null;
  }
  if (state === 'coming_soon') {
    return <ComingSoon title={a.title} />;
  }
  return (
    <GlassCard radius={22} inset>
      <Image source={{uri: a.image}} style={styles.banner} resizeMode="cover" />
      <View style={styles.bannerBody}>
        <Text style={styles.bannerT}>{a.title}</Text>
        {a.text ? (
          <Text variant="small" style={styles.bannerS}>
            {a.text}
          </Text>
        ) : null}
        {a.cta ? (
          <Button
            title={a.cta.label}
            size="sm"
            style={styles.bannerCta}
            onPress={() => {
              onTap?.('cta');
              homeNav.go(a.cta.action);
            }}
          />
        ) : null}
      </View>
    </GlassCard>
  );
}

registerSections('profile', {
  compStays: CompStaysSection,
  referral: ReferralSection,
  account: AccountSection,
  connect: ConnectSection,
  about: AboutSection,
  announcement: AnnouncementSection,
});

const styles = StyleSheet.create({
  shead: {marginBottom: 14},
  soon: {alignItems: 'flex-start'},
  soonLine: {marginTop: 10},
  docs: {paddingLeft: 64, paddingRight: 14, paddingBottom: 8},
  doc: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10},
  docT: {fontFamily: fonts.semibold, fontSize: 13.5, color: colors.text},
  ver: {height: 22, paddingHorizontal: 8, borderRadius: 999, justifyContent: 'center', backgroundColor: 'rgba(126,214,165,0.1)', borderWidth: 1, borderColor: 'rgba(126,214,165,0.3)'},
  verT: {fontFamily: fonts.bold, fontSize: 10, color: colors.positive},
  banner: {width: '100%', height: 150, backgroundColor: colors.bgRaised},
  bannerBody: {padding: spacing.md},
  bannerT: {fontFamily: fonts.bold, fontSize: 16, lineHeight: 21, color: colors.white},
  bannerS: {marginTop: 6},
  bannerCta: {alignSelf: 'flex-start', marginTop: 14},
});
