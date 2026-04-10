// ==UserScript==
// @name         Get off distracting sites and back to Learning
// @namespace    http://tampermonkey.net/
// @version      2025.10.20
// @description  Redirect certain origins/URLs to a target URL
// @author       You
// @match        https://www.linkedin.com/*
// @match        https://www.reddit.com/*
// @grant        none
// @run-at       document-start
// ==/UserScript==

(function () {
  'use strict';

  const urls = [
    'https://www.linkedin.com',
    'https://www.reddit.com'
  ];
  const targetURL = 'https://outlook.office365.com/mail/';

  // avoid loops
  if (location.href.startsWith(targetURL)) return;

  // origin-based match (safer than raw startsWith for host matching)
  const currentOrigin = location.origin;
  const shouldRedirect = urls.some(src => {
    try {
      return new URL(src).origin === currentOrigin;
    } catch (e) {
      // ignore malformed entry
      return false;
    }
  });

  if (shouldRedirect) {
    // replace() doesn't create a history entry (better UX)
    location.replace(targetURL);
  }
})();
