// "Your payment plan" on My purchase: every payment of the purchase, past and
// coming, as the server sends it in cases[].paymentPlan (guide, 28 Dec 2026).
// Nothing here is worked out: rows, statuses, amounts and `next` are drawn as
// they come. Shown only when the plan is there (older purchases have none).
import React from 'react';
import {StyleSheet, View} from 'react-native';
import {GlassCard, Icon, Text, colors, fonts, ls, radii} from '@ui';
import {money, planDay, planRowSub} from '../logic';
import {J} from './parts';

export const PLAN_TEXT = {
  title: 'YOUR PAYMENT PLAN',
  next: n => [`Next: ${n.label}`, money(n.amount), n.dueDate ? `due ${planDay(n.dueDate)}` : null].filter(Boolean).join(' · '),
  overdue: amount => `${amount} overdue`,
  done: 'Nothing left to pay',
};

const LOOK = {
  paid: {icon: 'check', tint: J.green, bg: 'rgba(110,231,160,0.12)'},
  being_verified: {icon: 'clock', tint: J.amber, bg: 'rgba(242,184,92,0.12)'},
  part_paid: {icon: 'cash', tint: J.amber, bg: 'rgba(242,184,92,0.12)'},
  overdue: {icon: 'info', tint: J.error, bg: 'rgba(255,154,142,0.12)'},
  upcoming: {icon: 'calendar', tint: J.hint, bg: 'rgba(255,255,255,0.06)'},
};

function PlanRow({r, first}) {
  const look = LOOK[r.status] || LOOK.upcoming;
  const sub = planRowSub(r);
  return (
    <View style={[s.row, !first && s.divider]} accessible accessibilityLabel={[r.label, money(r.amount), r.statusLabel, sub].filter(Boolean).join(', ')}>
      <View style={[s.badge, {backgroundColor: look.bg}]}>
        <Icon name={look.icon} size={15} color={look.tint} />
      </View>
      <View style={s.flex}>
        <Text style={s.label} numberOfLines={1}>
          {r.label}
        </Text>
        {sub ? (
          <Text style={[s.sub, r.status === 'overdue' && {color: J.error}]} numberOfLines={1}>
            {sub}
          </Text>
        ) : null}
      </View>
      <View style={s.right}>
        <Text style={[s.amt, r.status === 'paid' && s.amtPaid]}>{money(r.amount)}</Text>
        {r.statusLabel ? <Text style={[s.status, {color: look.tint}]}>{r.statusLabel}</Text> : null}
      </View>
    </View>
  );
}

/** The plan table and the line for the payment to make now. `plan` from cleanPaymentPlan. */
export function PaymentPlanCard({plan, style}) {
  if (!plan) {
    return null;
  }
  const n = plan.next;
  return (
    <View style={style}>
      <GlassCard radius={18} style={s.card}>
        {plan.rows.map((r, i) => (
          <PlanRow key={r.key} r={r} first={i === 0} />
        ))}
      </GlassCard>
      {n ? (
        <Text style={[s.next, n.overdue && {color: J.error}]}>{PLAN_TEXT.next(n)}</Text>
      ) : plan.left === 0 ? (
        <Text style={s.next}>{PLAN_TEXT.done}</Text>
      ) : null}
      {plan.overdue > 0 && !(n?.overdue && n.amount === plan.overdue) ? <Text style={[s.next, {color: J.error}]}>{PLAN_TEXT.overdue(money(plan.overdue))}</Text> : null}
    </View>
  );
}

const s = StyleSheet.create({
  card: {paddingHorizontal: 14, paddingVertical: 4},
  row: {flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12},
  divider: {borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.whiteA(0.1)},
  badge: {width: 30, height: 30, borderRadius: radii.pill, alignItems: 'center', justifyContent: 'center'},
  flex: {flex: 1},
  label: {fontFamily: fonts.bold, fontSize: 13.5, color: colors.white},
  sub: {marginTop: 2, fontFamily: fonts.medium, fontSize: 11, color: J.hint},
  right: {alignItems: 'flex-end'},
  amt: {fontFamily: fonts.bold, fontSize: 14, color: colors.white},
  amtPaid: {color: colors.label},
  status: {marginTop: 3, fontFamily: fonts.extrabold, fontSize: 10, letterSpacing: ls(0.03, 10)},
  next: {marginTop: 10, paddingHorizontal: 4, fontFamily: fonts.medium, fontSize: 12, lineHeight: 17, color: colors.label},
});
