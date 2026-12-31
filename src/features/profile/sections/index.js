// Profile section registry: layout `type` → component (screen=profile,
// backend doc 21 Dec 2026 §4). Every section reads the screen's data from
// ProfileContext; `props` and `state` come from the layout.
import React, {createContext, useContext} from 'react';
import {Image, Linking, Platform, StyleSheet, View} from 'react-native';
import {registerSections} from '@sdui';
import {Button, GlassCard, Icon, Pill, PressScale, Row, RowGroup, Text, colors, fonts, spacing} from '@ui';
import {useHomeNav} from '@features/home';
import {announcementOf, rowsFor, titleOf} from '../layout';
import {CompStayCard} from '../components/CompStayCard';
import {InviteCard} from '../components/InviteCard';
import {ListPropertyCard} from '../components/ListPropertyCard';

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
// Built-in Account and Fracspace rows: label and screen per kind.
const ACCOUNT = {
  documents: {icon: 'document', label: 'Documents'},
  myPurchase: {icon: 'cash', label: 'My purchase', route: 'MyPurchase'}, // only with a purchase in progress (purchaseShown)
  purchases: {icon: 'clock', label: 'Purchase history', route: 'BookingHistory'},
  siteVisits: {icon: 'pin', label: 'Site visit history', route: 'SiteHistory'},
  saved: {icon: 'heart', label: 'Saved properties', route: 'Like'},
  notifications: {icon: 'bell', label: 'Notifications', route: 'NotificationsScreen'},
};
const ABOUT = {
  policies: {icon: 'shield', label: 'Policies', route: 'Policies'},
  privacyData: {icon: 'lock', label: 'Privacy & data', route: 'PrivacyData'},
  aboutFracspace: {icon: 'info', label: 'About Fracspace', route: 'Aboutus'},
};

// Built-in names, used for headings and for the coming-soon teaser.
export const BUILT_IN_TITLE = {
  compStays: 'Complimentary stays',
  referral: 'Invite friends to Fracspace',
  listProperty: 'List a Property with Fracspace',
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
  const {go, stays} = useProfile();
  return (
    teaser('compStays', props, state) || (
      <CompStayCard
        label={titleOf(props)}
        canBook={stays?.canRequest !== false}
        message={stays?.message}
        nights={stays?.canRequest ? stays.nightsAvailable : null}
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

/**
 * The `documents` row keeps the old rules: verified → Documents (expands to
 * the documents, or opens the only one); not verified with the new e-KYC on →
 * "Verify your identity" (the KYC state, so the built-in label); else nothing.
 */
function DocumentsRow({label, onTap}) {
  const {user, docs, docsOpen, onDocuments, openDoc, go, ekyc} = useProfile();
  if (docs) {
    return (
      <View>
        <Row
          icon="document"
          title={label || ACCOUNT.documents.label}
          onPress={() => {
            onTap?.('documents');
            onDocuments();
          }}
          accessibilityState={docs.mode === 'list' ? {expanded: docsOpen} : undefined}
          right={docs.mode === 'list' ? <Icon name="chevronDown" size={16} color="#7E7E84" /> : <Icon name="chevronRight" size={16} color="#6B6B70" />}
        />
        {docs.mode === 'list' && docsOpen ? (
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
      </View>
    );
  }
  // New e-KYC (`ekyc`, see useEkyc): not on the board, which only shows the Verified chip.
  if (ekyc && !user?.verification) {
    return <Row icon="shield" title="Verify your identity" chevron onPress={() => go('Kyc')} />;
  }
  return null;
}

/** True when the `documents` row draws something for this user. */
export const documentsShown = ({docs, user, ekyc}) => !!docs || (!!ekyc && !user?.verification);

/** True when the `myPurchase` row is drawn: the purchase switch is on and there is a purchase. */
export const purchaseShown = ({journey}) => !!journey?.visible;

/** Whether an Account row draws something for this user. */
const rowShown = (kind, ctx) => (kind === 'documents' ? documentsShown(ctx) : kind === 'myPurchase' ? purchaseShown(ctx) : true);

function AccountSection({props, state, onTap}) {
  const ctx = useProfile();
  if (state === 'coming_soon') {
    return teaser('account', props, state);
  }
  const rows = rowsFor('account', props).filter(r => rowShown(r.kind, ctx));
  return (
    <View>
      <Heading>{titleOf(props) || BUILT_IN_TITLE.account}</Heading>
      <RowGroup>
        {rows.map(r =>
          r.kind === 'documents' ? (
            <DocumentsRow key={r.kind} label={r.label} onTap={onTap} />
          ) : (
            <Row
              key={r.kind}
              icon={ACCOUNT[r.kind].icon}
              title={r.label || ACCOUNT[r.kind].label}
              chevron
              onPress={() => {
                onTap?.(r.kind);
                ctx.go(ACCOUNT[r.kind].route);
              }}
            />
          ),
        )}
      </RowGroup>
    </View>
  );
}

function ConnectSection({props, state, onTap}) {
  const {go} = useProfile();
  if (state === 'coming_soon') {
    return teaser('connect', props, state);
  }
  return (
    <View>
      <Heading>{titleOf(props) || BUILT_IN_TITLE.connect}</Heading>
      <RowGroup>
        {rowsFor('connect', props).map(r => {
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

function AboutSection({props, state, onTap}) {
  const {go} = useProfile();
  if (state === 'coming_soon') {
    return teaser('about', props, state);
  }
  return (
    <View>
      <Heading>{titleOf(props) || BUILT_IN_TITLE.about}</Heading>
      <RowGroup>
        {rowsFor('about', props).map(r => (
          <Row
            key={r.kind}
            icon={ABOUT[r.kind].icon}
            title={r.label || ABOUT[r.kind].label}
            chevron
            onPress={() => {
              onTap?.(r.kind);
              go(ABOUT[r.kind].route);
            }}
          />
        ))}
      </RowGroup>
    </View>
  );
}

/** List a Property card (layout type `listProperty`). */
function ListPropertySection({state, props, onTap}) {
  const {go} = useProfile();
  return (
    teaser('listProperty', props, state) || (
      <ListPropertyCard
        onPress={() => {
          onTap?.('open');
          go('ListProperty');
        }}
      />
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
  listProperty: ListPropertySection,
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
