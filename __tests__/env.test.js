// The live and staging apps must never talk to each other's server.
import fs from 'fs';
import path from 'path';

const load = bundleId => {
  let out;
  jest.isolateModules(() => {
    jest.doMock('react-native-device-info', () => ({getBundleId: () => bundleId}));
    out = {...require('../src/services/env'), baseURL: require('../Screen/utils/config/config').baseURL};
  });
  return out;
};

test.each(['com.fracspace', 'com.fracspace.fracspace', undefined])('%s is the live app', id => {
  const env = load(id);
  expect(env.IS_STAGING).toBe(false);
  expect(env.API_ORIGIN).toBe('https://apitest.fracspace.com');
  expect(env.baseURL).toBe('https://apitest.fracspace.com/api/');
});

test('com.fracspace.staging only knows the staging server, with the new UI on', () => {
  const env = load('com.fracspace.staging');
  expect(env.IS_STAGING).toBe(true);
  expect(env.API_ORIGIN).toBe('https://staged.fracspace.com');
  expect(env.baseURL).toBe('https://staged.fracspace.com/api/');
  jest.isolateModules(() => {
    jest.doMock('react-native-device-info', () => ({getBundleId: () => 'com.fracspace.staging'}));
    expect(require('../src/app/config').NEW_UI).toBe(true);
  });
});

test('the server address is written in one file only', () => {
  const root = path.join(__dirname, '..');
  const hits = [];
  const walk = dir =>
    fs.readdirSync(dir, {withFileTypes: true}).forEach(f => {
      const p = path.join(dir, f.name);
      if (f.isDirectory()) {
        return f.name === '__tests__' ? undefined : walk(p);
      }
      if (/\.(js|jsx|ts|tsx)$/.test(f.name) && /https?:\/\/(apitest|staged)\.fracspace\.com/.test(fs.readFileSync(p, 'utf8'))) {
        hits.push(path.relative(root, p));
      }
      return undefined;
    });
  ['src', 'Screen', 'components'].forEach(d => walk(path.join(root, d)));
  if (/(apitest|staged)\.fracspace\.com/.test(fs.readFileSync(path.join(root, 'App.js'), 'utf8'))) {
    hits.push('App.js');
  }
  expect(hits).toEqual(['src/services/env/index.js']);
});
