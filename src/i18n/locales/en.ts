import type { Dict } from '../types';

export const en: Dict = {
  meta: {
    storeName: 'RePasito: Dance Practice',
    title: 'RePasito: Dance Practice App – Loop, Slow Down & Record',
    description:
      'Loop any part of a song or YouTube video, slow it down and record every take. The dance practice app for learning choreography on iPhone and Android.',
  },
  nav: { language: 'Language', skip: 'Skip to content' },
  hero: {
    title: 'Loop the eight counts you keep missing.',
    lede: 'RePasito repeats any part of a song or video at the speed you choose and records every take, so you can drill a choreography without walking back to your phone.',
    trial: 'Free to download. Your first practice includes every Pro feature. After that, try Pro free for 7 days with the yearly plan.',
  },
  demo: {
    label: 'Interactive demo: an eight-count phrase on loop',
    hint: 'Drag the edges to choose which counts repeat.',
    speed: 'Speed',
    mirror: 'Mirror',
    play: 'Play',
    pause: 'Pause',
    loopStart: 'Loop start',
    loopEnd: 'Loop end',
  },
  store: { appStore: 'Download on the App Store', googlePlay: 'Get it on Google Play' },
  screens: ['Practice it on loop', 'Slow it down', 'Practice one section', 'Practice to any music', 'Record every take'],
  steps: {
    title: 'How a practice session goes',
    items: [
      { title: 'Pick the music or video', body: 'Search YouTube in the app, paste a YouTube or Instagram link, or open your own music and videos.' },
      { title: 'Mark the section', body: 'Set where the loop starts and ends. Add more sections and move between them as you learn the routine.' },
      { title: 'Set the speed', body: 'Slow it down to learn the steps, then bring it back up to tempo.' },
      { title: 'Dance, record, review', body: 'Prop up your phone and dance. Each take is recorded and played back, and you save the good ones to your gallery.' },
    ],
  },
  details: {
    title: 'Built for dance practice',
    items: [
      { title: 'Loops that keep going', body: 'The section repeats until you stop, so you keep dancing instead of tapping replay.' },
      { title: 'Exact speed', body: 'Half speed for new steps, almost full speed before the show. Pro adjusts speed in 0.05× steps.' },
      { title: 'Mirror', body: 'Flip your recordings and the videos you import from your phone, so you can follow them like in the studio mirror.' },
      { title: 'Highest quality', body: 'Pro records in the highest quality, so your dancing looks sharp in every take.' },
      { title: 'Stays on your phone', body: 'Your recordings and imported videos are not uploaded anywhere.' },
    ],
  },
  styles: {
    title: 'For every style you practice to music',
    body: 'Bachata, salsa, kizomba, zouk, merengue, forró, samba, reggaeton, dancehall, afrobeats, hip hop, popping, locking, breakdance, krump, house, waacking, voguing, K-pop, heels, commercial, contemporary, jazz, lyrical, ballet, tap, flamenco, tango, swing, lindy hop, belly dance, Bollywood, line dance. If you learn it from a video or on counts, you can loop it.',
  },
  story: {
    title: 'Why RePasito exists',
    body:
      '“While preparing my first bachata choreography for a show, I kept walking back to my phone to rewind the same twenty seconds and start another recording. RePasito is the app I wanted then: it loops the part I’m working on and records me while I dance.”',
    signature: 'Marcin, maker of RePasito',
  },
  faq: {
    title: 'Questions',
    items: [
      { q: 'How do I loop part of a YouTube or Instagram dance video?', a: 'Search YouTube in RePasito or paste a YouTube or Instagram Reel link, then drag the loop markers to the part you want. It repeats until you stop it.' },
      { q: 'Can I slow down a dance video?', a: 'Yes. With Pro you can practice at any speed from 0.25× to 2×, in 0.05× steps. Slowing down your own takes is free.' },
      { q: 'Is RePasito free?', a: 'Yes, you can download it and practice for free: music and videos play at normal speed, takes are recorded in 1080p with a watermark, and you can review, edit and save them. Pro adds looping, any speed from 0.25× to 2×, 4K at 60 fps and takes without a watermark. Your first practice includes every Pro feature, and after that you can try Pro free for 7 days with the yearly plan.' },
      { q: 'Is RePasito on Android?', a: 'Yes. RePasito is on the App Store for iPhone and on Google Play for Android. Apple Music is available on iPhone only.', android: true },
      { q: 'Are my videos uploaded?', a: 'No. Your recordings and imported media stay on your device.' },
    ],
  },
  cta: {
    title: 'Your next practice starts with one section.',
    body: 'Free to download for iPhone and Android.',
  },
  support: {
    description: 'Get help with RePasito: how to contact us, restore or manage RePasito Pro, and answers to common questions.',
    contact: 'For help, questions or feedback, write to {email}.',
    tip: 'It helps to mention your phone model and what you were doing when the problem appeared. You can also write from the app: open Settings and tap Send feedback.',
    purchasesTitle: 'RePasito Pro purchases',
    purchases: {
      restore: { title: 'Restore Pro', body: 'In the app, open Settings, then RePasito Pro, and tap Restore Purchases. Use the store account you bought Pro with.' },
      iphone: { title: 'Manage or cancel on iPhone', body: 'Open the Settings app, tap your name, then Subscriptions.' },
      android: { title: 'Manage or cancel on Android', body: 'Open Google Play, tap your profile picture, then Payments & subscriptions.' },
      refunds: { title: 'Refunds', body: 'The store you bought Pro from handles billing and refunds.' },
    },
  },
  privacy: { title: 'Privacy Policy', description: 'How RePasito for iPhone and Android, and the repasito.app website, handle your data.' },
  footer: { privacy: 'Privacy policy', support: 'Support', languages: 'Languages' },
};
