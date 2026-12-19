import '@fontsource-variable/fraunces/full.css';
import '@fontsource-variable/fraunces/full-italic.css';
import '@fontsource/ibm-plex-mono/300.css';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/chrome.css';
import './styles/rooms.css';
import './styles/window.css';
import './styles/cards.css';
import './styles/palimpsest.css';
import './styles/photos.css';
import './styles/longroom.css';
import './styles/whiteroom.css';

import { runLayouts } from './lib/layout';
import { motion } from './lib/motion';
import { initReveals } from './lib/reveal';
import { measureAll, start } from './lib/track';
import { initCards } from './scenes/cards';
import { initHouse } from './scenes/house';
import { initLongRoom } from './scenes/longroom';
import { initPalimpsest } from './scenes/palimpsest';
import { initPhotos } from './scenes/photos';
import { initThesis } from './scenes/thesis';
import { initThreshold } from './scenes/threshold';
import { initWhiteRoom } from './scenes/whiteroom';
import { initWindow } from './scenes/window';
import { initChrome } from './ui/chrome';

/** Scenes measure type to lay themselves out, so the faces have to be in first. */
async function faces(): Promise<void> {
  if (!('fonts' in document)) return;
  const wanted = [
    document.fonts.load('300 100px "Fraunces Variable"'),
    document.fonts.load('italic 300 100px "Fraunces Variable"'),
    document.fonts.load('400 12px "IBM Plex Mono"'),
    document.fonts.load('500 12px "IBM Plex Mono"'),
  ];
  await Promise.race([Promise.allSettled(wanted), new Promise((r) => setTimeout(r, 1800))]);
}

async function boot() {
  await faces();
  initReveals();
  initThreshold();
  initThesis();
  initHouse();
  initWindow();
  initCards();
  initPalimpsest();
  initPhotos();
  initLongRoom();
  initWhiteRoom();
  initChrome();
  start();

  const relayout = () => {
    runLayouts();
    measureAll();
  };
  let timer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(timer);
    timer = window.setTimeout(relayout, 120);
  });
  document.fonts.ready.then(relayout);
  motion.onChange(relayout);
  window.addEventListener('load', relayout);
}

void boot();
