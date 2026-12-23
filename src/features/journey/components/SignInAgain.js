// A token route answered 401 because the login is gone (guide: "Treat any 401
// on a token route as log in again"). Shows the server's message and logs out
// through the app's shared Logout (clears the session, opens the login screen).
// The customer taps it: nothing logs out on its own in the middle of a step.
import React from 'react';
import {StyleSheet, View} from 'react-native';
import {Button} from '@ui';
import {useAccountActions} from '@legacy/index';
import {Banner} from './parts';

export const TEXT = {cta: 'Log in again', fallback: 'Sign in again'};

export function SignInAgain({message, style}) {
  const {logOut} = useAccountActions();
  return (
    <View style={style}>
      <Banner tone="plain" icon="lock" text={message || TEXT.fallback} />
      <Button title={TEXT.cta} variant="block" onPress={logOut} style={s.cta} />
    </View>
  );
}

const s = StyleSheet.create({cta: {marginTop: 14}});
