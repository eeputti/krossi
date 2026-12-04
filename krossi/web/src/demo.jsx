// demo.jsx — demo entry (krossi.app/demo and, until real courts open, the booking site krossi.app/varaa):
// same app on an in-memory backend, with the outdoor courts' booking world (see api/demo/bookingSeed.js).
import { installBackend } from './api/index.js';
import { backend } from './api/demo/index.js';
import { configureDemoWorld } from './api/demo/store.js';
import { mountApp } from './app/App.jsx';

// The booking site's visitor is new to the courts: no bookings, cards or saldo of the demo player's.
const onSite = /^\/varaa(\/|$)/.test(window.location.pathname);
// demo.krossi.app (or ?launch anywhere) is the launch demo: Helsinki, finding company only, no booking.
const launch = window.location.hostname === 'demo.krossi.app' || /[?&]launch\b/.test(window.location.search);
configureDemoWorld({ courts: 'outdoor', visitor: onSite ? 'new' : null, city: launch ? 'Helsinki' : 'Lahti', booking: !launch });
installBackend(backend, { demo: true, launch });
mountApp({ demo: true });
