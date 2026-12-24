// The old document upload (Screen/Version2_O/ProfileVerification), kept as
// pure rules for its dark redraw (DocumentsScreen): which documents, what's
// missing, and the multipart form for POST /users/verification1. Same rules
// and wording as the old screen.

const PHOTO = {key: 'profile', title: 'Passport size photo', upload: 'Passport size photo', formats: 'JPG / PNG', pick: 'image', icon: 'camera'};

/** Indian numbers (+91) upload photo, Aadhaar (PDF), PAN, cheque; others a photo and a government ID. */
export function docsFor(phone) {
  if (isIndian(phone)) {
    return [
      PHOTO,
      {key: 'aadhaar', title: 'Aadhaar card', upload: 'Aadhaar card', formats: 'PDF only', pick: 'pdf', icon: 'fingerprint'},
      {key: 'pan', title: 'PAN card', upload: 'PAN card', formats: 'PDF / JPG / PNG', pick: 'image', icon: 'idCard'},
      {key: 'cheque', title: 'Cancelled cheque', upload: 'Cancelled cheque', formats: 'PDF / JPG / PNG', pick: 'image', icon: 'bank'},
    ];
  }
  return [PHOTO, {key: 'cheque', title: 'Government issued photo ID', upload: 'Government ID', formats: 'PDF / JPG / PNG', pick: 'image', icon: 'idCard'}];
}

export const MAX_SIZE_LABEL = '10 MB';

export const isIndian = phone => typeof phone === 'string' && phone.startsWith('+91');

/** 'upload' while nothing was sent and the account isn't verified; else 'received'. */
export const docsStage = user => (!user?.verification && !(user?.documents?.length > 0) ? 'upload' : 'received');

/** "230 KB" (old screen's rounding), or '' when unknown. */
export const sizeLabel = bytes => (Number(bytes) > 0 ? `${Math.round(Number(bytes) / 1024)} KB` : '');

/**
 * What stops the upload, as [title, message] (the old screen's alerts), or null.
 * `docs`: {profile, aadhaar, pan, cheque} picked files.
 */
export function uploadError({phone, docs = {}, address, pincode}) {
  if (isIndian(phone)) {
    if (!docs.profile || !docs.aadhaar || !docs.pan || !docs.cheque) {
      return ['Error', 'Please upload all required documents: Passport Size Photo, Aadhaar, PAN & Cheque'];
    }
    if (docs.aadhaar.type !== 'application/pdf') {
      return ['Invalid File', 'Aadhaar must be a PDF file'];
    }
  } else if (!docs.profile || !docs.cheque) {
    return ['Error', 'Please upload all required documents: Passport Size Photo & Government Issued Photo Id'];
  }
  if (!address || !String(address).trim()) {
    return ['Error', 'Please select your address.'];
  }
  if (!pincode || !String(pincode).trim()) {
    return ['Error', 'Unable to determine your postal code. Please select a more specific address.'];
  }
  return null;
}

const part = (f, name) => (f ? {uri: f.uri, name: f.name || name, type: f.type} : null);

/** The form fields, in the old screen's order, as [name, value] pairs. */
export function uploadFields({email, docs = {}, address, pincode}) {
  const fields = [
    ['email', email],
    ['aadhar', part(docs.aadhaar, 'aadhaar.pdf')],
    ['pan', part(docs.pan, 'pan.jpg')],
    ['chequebook', part(docs.cheque, 'cheque.jpg')],
  ];
  if (docs.profile) {
    fields.push(['profile', {uri: docs.profile.uri, name: docs.profile.name || 'profile.jpg', type: docs.profile.type || 'image/jpeg'}]);
  }
  fields.push(['postalAddress', address], ['pincode', pincode]);
  return fields;
}

/** An image-picker asset → the file shape the form uses. */
export const fileOfAsset = (a, key) =>
  a?.uri ? {uri: a.uri, name: a.fileName || `${key}.${a.type?.split('/')[1] || 'jpg'}`, type: a.type || 'image/jpeg', size: a.fileSize} : null;
