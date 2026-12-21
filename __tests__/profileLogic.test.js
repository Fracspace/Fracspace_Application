import {
  PHOTO_LIBRARY,
  compStayProperties,
  docRoute,
  documentsOf,
  initialsOf,
  isPDF,
  photoFile,
  photoUploadOf,
  referralShareText,
} from '../src/features/profile/logic';

describe('profile logic', () => {
  it('initials', () => {
    expect(initialsOf('Fs_App_Demo')).toBe('FA');
    expect(initialsOf('arjun mehta')).toBe('AM');
    expect(initialsOf('')).toBe('FS');
  });

  it('PDF check ignores signed-URL query strings', () => {
    expect(isPDF('https://x/doc.PDF?X-Amz=1')).toBe(true);
    expect(isPDF('https://x/doc.jpg?a=.pdf')).toBe(false);
    expect(isPDF(null)).toBe(false);
  });

  it('documents: hidden unless verified', () => {
    expect(documentsOf({verification: false, documents: ['a']})).toBeNull();
    expect(documentsOf(null)).toBeNull();
  });

  it('documents: +91 numbers list Aadhaar, PAN, cheque by index', () => {
    const d = documentsOf({verification: true, phoneNumber: '+919154867608', documents: ['a.pdf', 'b.jpg']});
    expect(d.mode).toBe('list');
    expect(d.docs.map(x => [x.label, x.url])).toEqual([
      ['Aadhaar card', 'a.pdf'],
      ['PAN card', 'b.jpg'],
      ['Cancelled cheque', null],
    ]);
  });

  it('documents: other numbers open the single document', () => {
    expect(documentsOf({verification: true, phoneNumber: '+447700900000', documents: ['p.pdf']})).toEqual({
      mode: 'single',
      doc: {key: 'doc0', label: 'Document', url: 'p.pdf'},
    });
    expect(documentsOf({verification: true, phoneNumber: '+1', documents: []}).doc).toBeNull();
  });

  it('documents open PDFs in DisplayDoc and images in the photo viewer', () => {
    expect(docRoute({url: 'x.pdf', label: 'PAN card'})).toEqual({name: 'DisplayDoc', params: {Link: 'x.pdf', screen: 'Doc'}});
    expect(docRoute({url: 'x.png', label: 'PAN card'})).toEqual({name: 'PhotoViewer', params: {images: ['x.png'], index: 0, title: 'PAN card'}});
    expect(docRoute({url: null})).toBeNull();
  });

  it('comp stays: active holdings of complete properties only (old Dashboard rule)', () => {
    const owned = [
      {status: 'active', propertyDetails: {_id: 'a', name: 'Dreamscape', PropertyStatus: 100, location: 'Hyderabad', image: {Image1: 'i'}}},
      {status: 'active', propertyDetails: {_id: 'b', name: 'Under build', PropertyStatus: '60'}},
      {status: 'exited', propertyDetails: {_id: 'c', name: 'Gone', PropertyStatus: 100}},
      {status: 'active', propertyDetails: {_id: 'd', name: 'Hilltop', PropertyStatus: '100'}},
    ];
    expect(compStayProperties(owned).map(p => [p.id, p.name, p.city, p.image])).toEqual([
      ['a', 'Dreamscape', 'Hyderabad', 'i'],
      ['d', 'Hilltop', '', null],
    ]);
    expect(compStayProperties(undefined)).toEqual([]);
  });

  it('referral share text uses the backend link when there is one', () => {
    expect(referralShareText({referralCode: 'AB12', shareLinkBase: 'https://fs.link/r'})).toBe('Invest smarter with Fracspace 🚀\nJoin using my link:\nhttps://fs.link/r?code=AB12');
    expect(referralShareText({referralCode: 'AB12'})).toBe('Invest smarter with Fracspace 🚀\nJoin using my code: AB12');
    expect(referralShareText({})).toBe('');
  });
});

describe('profile photo upload', () => {
  it('photoFile: JPEG/PNG only, 10 MB at most, type from the picker or the extension', () => {
    expect(photoFile({uri: 'file://a.jpg', type: 'image/jpeg', fileName: 'a.jpg', fileSize: 2e6})).toEqual({file: {uri: 'file://a.jpg', type: 'image/jpeg', name: 'a.jpg'}});
    expect(photoFile({uri: 'file://x/IMG_1.PNG'}).file).toEqual({uri: 'file://x/IMG_1.PNG', type: 'image/png', name: 'profile.png'});
    expect(photoFile({uri: 'file://a', type: 'image/jpg'}).file.type).toBe('image/jpeg');
    // A HEIC name on a JPEG copy (iOS "compatible") gets a .jpg name.
    expect(photoFile({uri: 'file://a.jpg', type: 'image/jpeg', fileName: 'IMG_1.HEIC'}).file.name).toBe('profile.jpg');
    expect(photoFile({uri: 'file://a.heic', type: 'image/heic'})).toEqual({error: 'The photo must be a JPEG or PNG'});
    expect(photoFile({uri: 'file://a.webp'})).toEqual({error: 'The photo must be a JPEG or PNG'});
    expect(photoFile({uri: 'file://a.jpg', type: 'image/jpeg', fileSize: 10 * 1024 * 1024 + 1})).toEqual({error: 'The photo is too big: 10 MB at most'});
    expect(photoFile(null)).toEqual({error: 'Choose a photo to upload'});
  });

  it('library picks ask iOS for a JPEG copy and are resized', () => {
    expect(PHOTO_LIBRARY).toMatchObject({mediaType: 'photo', assetRepresentationMode: 'compatible', maxWidth: 1600, maxHeight: 1600});
  });

  it('photoUploadOf reads profilePic from the top level', () => {
    expect(photoUploadOf({success: true, message: 'Profile picture uploaded successfully', profilePic: 'https://cdn/p.jpg'})).toEqual({
      message: 'Profile picture uploaded successfully',
      url: 'https://cdn/p.jpg',
    });
    expect(photoUploadOf({data: {profilePic: 'x'}})).toEqual({message: 'Profile photo updated', url: null});
  });
});
