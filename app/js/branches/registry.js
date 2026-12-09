// The places in the alley. Pure data (also imported by the Playwright smoke test, so no browser globals).
// A place's module must follow the branch contract in docs/ARCHITECTURE.md:
//   export default { async mount(el, ctx, params), unmount(), route?(params) }
// status: 'live' (module is loaded) or 'soon' (the router shows the «المحل مقفول» sign).
export const places = [
  { id: 'alley', name: 'الحارة', blurb: 'الحارة كلها', tint: 'var(--night)', module: './alley/index.js', status: 'live', hub: true },
  { id: 'kiosk', name: 'كشك الجرايد', blurb: 'جورنال الحارة: أخبارك إنت، كل يوم عدد', tint: 'var(--ink-2)', module: './kiosk/index.js', status: 'live' },
  { id: 'room', name: 'أوضتي', blurb: 'النتيجة والتليفزيون وألبوم الصور', tint: 'var(--place-room)', module: './room/index.js', status: 'live' },
  { id: 'books', name: 'سور الأزبكية', blurb: 'كتب زمان بأغلفتها، وصندوق الدنيا', tint: 'var(--place-books)', module: './books/index.js', status: 'live' },
  { id: 'cafe', name: 'القهوة', blurb: 'كوباية الشاي المقلوبة وفزورة اللمّة', tint: 'var(--place-cafe)', module: './cafe/index.js', status: 'live' },
  { id: 'workshop', name: 'الورشة', blurb: 'العجلة: اسأل وسيب العجلة تختار', tint: 'var(--place-workshop)', module: './workshop/index.js', status: 'live' },
  { id: 'garden', name: 'الجنينة', blurb: 'تلات أصص زرع بيستنوك', tint: 'var(--place-garden)', module: './garden/index.js', status: 'live' },
  { id: 'roof', name: 'السطوح', blurb: 'الحمام والسما والطيارة الورق', tint: 'var(--place-roof)', module: './roof/index.js', status: 'live' },
  { id: 'post', name: 'البوستة', blurb: 'جوابات بخط إيدك لحد بتحبه', tint: 'var(--place-post)', module: './post/index.js', status: 'live' },
  { id: 'family', name: 'بيت جدّو', blurb: 'حكايات وألعاب للعيلة كلها', tint: 'var(--place-family)', module: './family/index.js', status: 'live' },
];
export const byId = id => places.find(p => p.id === id);
