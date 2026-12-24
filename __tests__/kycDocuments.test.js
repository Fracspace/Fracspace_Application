// The old document upload's rules (features/kyc/documents.js), used by the
// dark DocumentsScreen.
import {docsFor, docsStage, fileOfAsset, sizeLabel, uploadError, uploadFields} from '../src/features/kyc/documents';

const f = (name, type = 'image/jpeg') => ({uri: `file:///${name}`, name, type, size: 2048});
const all = {profile: f('me.jpg'), aadhaar: f('a.pdf', 'application/pdf'), pan: f('pan.png', 'image/png'), cheque: f('c.jpg')};
const ok = {address: '12 MG Road, Bengaluru', pincode: '560001'};

test('Indian numbers upload four documents, others a photo and a government ID', () => {
  expect(docsFor('+919876543210').map(d => d.key)).toEqual(['profile', 'aadhaar', 'pan', 'cheque']);
  expect(docsFor('+14155550100').map(d => d.key)).toEqual(['profile', 'cheque']);
  expect(docsFor(undefined).map(d => d.key)).toEqual(['profile', 'cheque']);
  expect(docsFor('+91 1').find(d => d.key === 'aadhaar').pick).toBe('pdf');
});

test('stage: upload until documents are sent or the account is verified', () => {
  expect(docsStage({verification: false, documents: []})).toBe('upload');
  expect(docsStage({verification: false})).toBe('upload');
  expect(docsStage({verification: false, documents: ['x']})).toBe('received');
  expect(docsStage({verification: true, documents: []})).toBe('received');
});

test('missing documents, a non-PDF Aadhaar, no address or pincode stop the upload', () => {
  const india = '+919876543210';
  expect(uploadError({phone: india, docs: {...all, pan: null}, ...ok})[1]).toMatch(/Passport Size Photo, Aadhaar, PAN & Cheque/);
  expect(uploadError({phone: india, docs: {...all, aadhaar: f('a.jpg')}, ...ok})).toEqual(['Invalid File', 'Aadhaar must be a PDF file']);
  expect(uploadError({phone: india, docs: all, ...ok, address: ' '})[1]).toBe('Please select your address.');
  expect(uploadError({phone: india, docs: all, ...ok, pincode: ''})[1]).toMatch(/postal code/);
  expect(uploadError({phone: india, docs: all, ...ok})).toBeNull();
  expect(uploadError({phone: '+1', docs: {profile: all.profile}, ...ok})[1]).toMatch(/Government Issued Photo Id/);
  expect(uploadError({phone: '+1', docs: {profile: all.profile, cheque: all.cheque}, ...ok})).toBeNull();
});

test('the form keeps the old field names and order', () => {
  const fields = uploadFields({email: 'a@b.c', docs: all, ...ok});
  expect(fields.map(([k]) => k)).toEqual(['email', 'aadhar', 'pan', 'chequebook', 'profile', 'postalAddress', 'pincode']);
  expect(fields[1][1]).toEqual({uri: 'file:///a.pdf', name: 'a.pdf', type: 'application/pdf'});
  const abroad = uploadFields({email: 'a@b.c', docs: {profile: all.profile, cheque: all.cheque}, ...ok});
  expect(abroad.find(([k]) => k === 'aadhar')[1]).toBeNull();
});

test('file helpers', () => {
  expect(sizeLabel(2048)).toBe('2 KB');
  expect(sizeLabel(undefined)).toBe('');
  expect(fileOfAsset({uri: 'u', type: 'image/png', fileSize: 9}, 'pan')).toEqual({uri: 'u', name: 'pan.png', type: 'image/png', size: 9});
  expect(fileOfAsset(null, 'pan')).toBeNull();
});
