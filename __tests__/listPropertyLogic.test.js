import {
  EMPTY,
  MAX_MEDIA,
  MAX_VIDEO_BYTES,
  addMedia,
  addMediaNote,
  busyLabel,
  clock,
  contactOf,
  fieldError,
  fileSize,
  linkOf,
  listingPayload,
  localPhone,
  mediaLabel,
  mediaOf,
  mediaSummary,
  missing,
  phoneInput,
  serverFieldErrors,
  uploadTimeout,
  priceInput,
  priceValue,
  summaryRows,
} from '../src/features/listproperty/logic';

const full = {
  name: ' Sea View Villa ',
  type: 'villa',
  map: 'Sea View Villa\nhttps://maps.app.goo.gl/AbC123',
  price: '2,50,00,000',
  arrangement: 'both',
  owner: ' Arjun Rao ',
  phone: '9876543210',
  message: '',
};

describe('list a property: input formatting', () => {
  it('groups the price the Indian way and strips junk', () => {
    expect(priceInput('25000000')).toBe('2,50,00,000');
    expect(priceInput('₹ 1,23,456')).toBe('1,23,456');
    expect(priceInput('999')).toBe('999');
    expect(priceInput('0005000')).toBe('5,000');
    expect(priceInput('abc')).toBe('');
    expect(priceInput('')).toBe('');
    expect(priceInput('12345678901234567')).toBe('12,34,56,78,90,123'); // capped at 13 digits
  });

  it('reads the price back as a number', () => {
    expect(priceValue('2,50,00,000')).toBe(25000000);
    expect(priceValue('')).toBe(0);
  });

  it('keeps 10 phone digits', () => {
    expect(phoneInput('98765 43210 99')).toBe('9876543210');
    expect(phoneInput('+91-98')).toBe('9198');
  });

  it('turns the profile phone into the local number', () => {
    expect(localPhone('+91 91548 67608')).toBe('9154867608');
    expect(localPhone('919154867608')).toBe('9154867608');
    expect(localPhone('09154867608')).toBe('9154867608');
    expect(localPhone('9154867608')).toBe('9154867608');
    expect(localPhone('12345')).toBe('');
    expect(localPhone(null)).toBe('');
  });

  it('fills the contact from the profile', () => {
    expect(contactOf({phoneNumber: '+919154867608', userName: 'Old'}, {userName: 'Fs_App_Demo '})).toEqual({owner: 'Fs_App_Demo', phone: '9154867608'});
    expect(contactOf(null, null)).toEqual({owner: '', phone: ''});
  });
});

describe('list a property: map link', () => {
  it('pulls the https link out of a Google Maps share', () => {
    expect(linkOf('Sea View Villa\nhttps://maps.app.goo.gl/AbC123')).toBe('https://maps.app.goo.gl/AbC123');
    expect(linkOf('see (https://www.google.com/maps/place/x).')).toBe('https://www.google.com/maps/place/x');
  });

  it('accepts any https site, not only Google', () => {
    expect(linkOf('https://maps.apple.com/?q=Goa')).toBe('https://maps.apple.com/?q=Goa');
  });

  it('rejects http, bare text and hosts without a dot', () => {
    expect(linkOf('http://maps.google.com/x')).toBe('');
    expect(linkOf('Goa, near the beach')).toBe('');
    expect(linkOf('https://localhost/x')).toBe('');
    expect(linkOf('')).toBe('');
  });
});

describe('list a property: validation', () => {
  it('an empty form fails every required field, in board order', () => {
    expect(missing(EMPTY)).toEqual(['name', 'type', 'map', 'price', 'arrangement', 'owner', 'phone']);
  });

  it('a complete form passes; message and media are optional', () => {
    expect(missing(full)).toEqual([]);
  });

  it('blank-only text does not count', () => {
    expect(missing({...full, name: '   ', owner: ' '})).toEqual(['name', 'owner']);
  });

  it('explains a non-https map link and a bad phone', () => {
    expect(fieldError('map', {...full, map: 'Goa'})).toBe('Paste a link that starts with https://');
    expect(fieldError('map', {...full, map: ''})).toBe('Please add the map link');
    expect(fieldError('phone', {...full, phone: '98765'})).toBe('Please add a 10-digit mobile number');
    expect(fieldError('phone', {...full, phone: '1234567890'})).toBe('Enter a valid mobile number');
  });

  it('a zero price is missing', () => {
    expect(fieldError('price', {...full, price: '0'})).toBe('Please add the expected price');
  });
});

describe('list a property: request body', () => {
  it('sends trimmed fields, the clean link and the price in rupees', () => {
    expect(listingPayload(full)).toEqual({
      propertyName: 'Sea View Villa',
      propertyType: 'villa',
      mapLink: 'https://maps.app.goo.gl/AbC123',
      expectedPrice: 25000000,
      arrangement: 'both',
      contactName: 'Arjun Rao',
      contactPhone: '9876543210',
    });
  });

  it('adds the message only when there is one', () => {
    expect(listingPayload({...full, message: '  4 rooms, pool  '}).message).toBe('4 rooms, pool');
  });
});

describe('list a property: media', () => {
  const photo = (n, size = 2e6) => ({uri: `file:///p${n}.jpg`, type: 'image/jpeg', fileName: `IMG_${n}.jpg`, fileSize: size});
  const video = {uri: 'file:///v.mp4', type: 'video/mp4', fileName: 'tour.mp4', fileSize: 5e7, duration: 42.4};

  it('describes a picked asset', () => {
    expect(mediaOf(video)).toEqual({key: 'file:///v.mp4', uri: 'file:///v.mp4', kind: 'video', mime: 'video/mp4', name: 'tour.mp4', size: 5e7, duration: 42});
    expect(mediaOf({uri: 'file:///x'})).toMatchObject({kind: 'image', mime: 'image/jpeg', name: 'photo.jpg'});
  });

  it('adds up to 10 files and skips duplicates', () => {
    const first = addMedia([], [photo(1), photo(2), photo(1)]);
    expect(first.list.map(m => m.name)).toEqual(['IMG_1.jpg', 'IMG_2.jpg']);
    const many = addMedia(first.list, Array.from({length: 12}, (_, i) => photo(i + 3)));
    expect(many.list).toHaveLength(MAX_MEDIA);
    expect(many.overLimit).toBe(4);
    expect(addMediaNote(many)).toBe('Up to 10 photos and videos per property');
  });

  it('drops files over the size limit', () => {
    const r = addMedia([], [photo(1, 16 * 1024 * 1024), {...video, fileSize: MAX_VIDEO_BYTES + 1}, video]);
    expect(r.list.map(m => m.kind)).toEqual(['video']);
    expect(r.tooBig).toBe(2);
    expect(addMediaNote(r)).toBe('2 files are too large (photos up to 15 MB, videos up to 100 MB)');
    expect(addMediaNote({badType: 0, tooBig: 0, overLimit: 0})).toBeNull();
  });

  it('takes only what the server takes: JPEG, PNG, MP4, MOV', () => {
    expect(mediaOf({uri: 'a', type: 'image/jpg', fileName: 'IMG_1.jpg'})).toMatchObject({mime: 'image/jpeg', name: 'IMG_1.jpg'});
    expect(mediaOf({uri: 'b', type: 'image/png', fileName: 'shot.PNG'})).toMatchObject({mime: 'image/png', name: 'shot.png'});
    expect(mediaOf({uri: 'c', type: 'video/quicktime', fileName: 'IMG_2.MOV', duration: 9})).toMatchObject({kind: 'video', mime: 'video/quicktime', name: 'IMG_2.mov'});
    const r = addMedia([], [
      {uri: 'h', type: 'image/heic', fileName: 'IMG_3.HEIC'},
      {uri: 'g', type: 'image/gif'},
      {uri: 'w', type: 'video/webm', duration: 3},
      photo(9),
    ]);
    expect(r.list.map(m => m.key)).toEqual(['file:///p9.jpg']);
    expect(r.badType).toBe(3);
    expect(addMediaNote(r)).toBe('Only JPEG or PNG photos and MP4 or MOV videos');
  });

  it('gives videos the server’s 5 minutes', () => {
    expect(uploadTimeout({kind: 'video'})).toBe(300000);
    expect(uploadTimeout({kind: 'image'})).toBe(90000);
  });

  it('names rows Photo n / Video n, counted per kind', () => {
    const list = [{kind: 'image'}, {kind: 'video'}, {kind: 'image'}];
    expect(list.map((_, i) => mediaLabel(list, i))).toEqual(['Photo 1', 'Video 1', 'Photo 2']);
  });

  it('labels sizes and durations', () => {
    expect(fileSize(2.4 * 1024 * 1024)).toBe('2.4 MB');
    expect(fileSize(640 * 1024)).toBe('640 KB');
    expect(fileSize(0)).toBe('');
    expect(clock(42)).toBe('0:42');
    expect(clock(125)).toBe('2:05');
    expect(clock(0)).toBe('');
  });
});

describe('list a property: success and progress', () => {
  it('summarises the media', () => {
    expect(mediaSummary(0)).toBe('Not added');
    expect(mediaSummary(1)).toBe('1 file');
    expect(mediaSummary(3, 1)).toBe('2 of 3 files uploaded');
  });

  it('lists the board summary rows', () => {
    expect(summaryRows(full, {total: 2, failed: 0})).toEqual([
      ['Property', 'Sea View Villa'],
      ['Type', 'Villa'],
      ['Arrangement', 'Lease or sell'],
      ['Price', '₹ 2,50,00,000'],
      ['Media', '2 files'],
      ['Contact', 'Arjun Rao · +91 9876543210'],
    ]);
    expect(summaryRows({...full, arrangement: 'lease', message: 'Call after 6'}).slice(-1)).toEqual([['Message', 'Call after 6']]);
  });

  it('labels the busy button', () => {
    expect(busyLabel(null)).toBeNull();
    expect(busyLabel({phase: 'send'})).toBe('Sending…');
    expect(busyLabel({phase: 'upload', done: 1, total: 3})).toBe('Uploading 2 of 3…');
  });

  it('puts the server’s field errors on the form’s fields', () => {
    expect(
      serverFieldErrors({propertyName: 'Name is too long', contactPhone: 'Enter a valid mobile number', mapLink: 'Use an https:// link', extra: 'x', message: 7}),
    ).toEqual({name: 'Name is too long', phone: 'Enter a valid mobile number', map: 'Use an https:// link'});
    expect(serverFieldErrors(null)).toEqual({});
  });
});
