const PATHS = {
  back: 'M15 5l-7 7 7 7',
  theme: 'M12 3v18 M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18 M15 6v12 M18 8.500v7',
  compass: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18 M15.500 8.500l-2 5-5 2 2-5z',
  bubble:
    'M3 3h18v5H3z M3 11h5v10H3z M16 11a5 5 0 1 0 0 10a5 5 0 1 0 0-10 M16 14.500a1.500 1.500 0 1 0 0 3a1.500 1.500 0 1 0 0-3 M10 3v5 M14 3v5',
  map: 'M12 21c-4-5-6-8-6-11a6 6 0 0 1 12 0c0 3-2 6-6 11z M12 8a2 2 0 1 0 0 4a2 2 0 1 0 0-4',
  moon: 'M20 14.500A8.500 8.500 0 1 1 9.500 4a7 7 0 0 0 10.500 10.500z',
  morse: 'M4 8h.01 M9 8h7 M20 8h.01 M4 16h7 M15 16h.01 M20 16h.01',
  seismo: 'M3 4h18v16H3z M3 12h4l1.500-3 2 7 2-9 2 7 1.500-2h5',
  scanner: 'M3 8V4h4 M17 4h4v4 M21 16v4h-4 M7 20H3v-4 M7 8v8 M10 8v8 M13.500 8v8 M17 8v8',
  taps: 'M9 12V6a2 2 0 0 1 4 0v5l5 1.500V16a5 5 0 0 1-5 5h-1a5 5 0 0 1-4-2l-3-4.500 2-1z M5 7a6 6 0 0 1 12 0',
  ruler: 'M7 2h10v20H7z M7 6h4 M7 10h6 M7 14h4 M7 18h6',
  light:
    'M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8 M12 2v2 M12 20v2 M2 12h2 M20 12h2 M5 5l1.500 1.500 M17.500 17.500L19 19 M5 19l1.500-1.500 M17.500 6.500L19 5',
  metal: 'M6 3v9a6 6 0 0 0 12 0V3h-4v9a2 2 0 0 1-4 0V3z M6 7h4 M14 7h4',
  sound: 'M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3 M5 11a7 7 0 0 0 14 0 M12 18v3 M8 21h8',
  speed: 'M4 18a9 9 0 1 1 16 0 M12 14l4-6 M12 13a1 1 0 1 0 0 2a1 1 0 1 0 0-2',
  motion: 'M2 12h4l2-7 4 14 3-10 2 3h5',
  steps:
    'M8 3c-2 0-3 2-3 4s1 3 1 5h4c0-2 1-3 1-5s-1-4-3-4 M6 15h4v1a2 2 0 0 1-4 0z M16 7c-2 0-3 2-3 4s1 3 1 5h4c0-2 1-3 1-5s-1-4-3-4 M14 19h4v0a2 2 0 0 1-4 0z',
  windshield: 'M6 5h12l4 13H2z M8 14a4 4 0 0 1 8 0 M12 14l2-2.500',
  stopwatch:
    'M12 6a7.500 7.500 0 1 0 0 15a7.500 7.500 0 1 0 0-15 M12 9.500v4 M10 2.500h4 M12 2.500v3.500 M18 6l1.500 1.500',
  timer: 'M6 3h12 M6 21h12 M7 3c0 5 5 6 5 9s-5 4-5 9 M17 3c0 5-5 6-5 9s5 4 5 9',
  counter: 'M4 4v16 M8 4v16 M12 4v16 M16 4v16 M2 17L20 7',
  torch: 'M8 3h8v4l-2 3v11h-4V10L8 7z M8 7h8 M12 13v2',
  converter: 'M4 8h15l-4-4 M20 16H5l4 4',
  checkup: 'M9 4h6v3H9z M9 5H5v16h14V5h-4 M8.500 14l2.500 2.500 4.500-5',
  screen: 'M7 2h10v20H7z M7 5h10 M7 18h10',
  sensors:
    'M12 10a2 2 0 1 0 0 4a2 2 0 1 0 0-4 M7.500 7.500a6.400 6.400 0 0 0 0 9 M16.500 7.500a6.400 6.400 0 0 1 0 9 M4.500 4.500a10.600 10.600 0 0 0 0 15 M19.500 4.500a10.600 10.600 0 0 1 0 15',
  device: 'M6 6h12v15H6z M10 3h4v3h-4z M12.500 9l-3 5h5l-3 4',
} as const;

export type IconName = keyof typeof PATHS;

export function icon(name: IconName): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', PATHS[name]);
  svg.append(path);

  return svg;
}
