import {compStayProperties, docRoute, documentsOf, initialsOf, isPDF, referralShareText} from '../src/features/profile/logic';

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
