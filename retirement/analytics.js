/* Google Analytics setup for the retirement calculator and guides.
   GA itself only loads after the visitor accepts cookies (/consent.js, shared with the main site).
   - page_location never includes the #… part: share links keep the visitor's numbers there.
   - track(name, params) queues an event; it is only sent if GA has loaded. Never pass amounts or ages. */
window.dataLayer = window.dataLayer || [];
window.gtag = window.gtag || function () { dataLayer.push(arguments); };
gtag('set', { page_location: location.origin + location.pathname + location.search });
window.track = function (name, params) { try { gtag('event', name, params || {}); } catch (e) {} };
