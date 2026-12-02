import type { CarnetDocument } from './carnetTypes';

export const SAMPLE_CARNET: CarnetDocument = {
  title: 'Raid de Première Classe — Crêtes du Vercors & Traversée des Plateaux',
  blocks: [
    {
      id: 'blk_intro',
      type: 'markdown',
      stageTag: 'Départ',
      content: `# Ordre de mission — Patrouille du Faucon

Rassemblez l'ensemble du matériel avant 07h30 au point de départ.
Utilisez les balises inline [morse]DEPART COL[/morse] ou la croix des Templiers [templier]FOI COURAGE[/templier] directement au milieu du récit, ou basculez entre **Participant** et **Solution** dans la barre ci-dessus.`,
    },
    {
      id: 'blk_cartouche',
      type: 'map_overview',
      title: 'Cartouche synoptique & sécurité (apercu_carte)',
      stageTag: 'Sécurité',
      showNorthArrow: true,
      showScale: true,
      emergencyContacts: ['112 (Urgences Europe)', '15 (SAMU)', '06 12 34 56 78 (Chef de Troupe)'],
      zoneNote: 'Massif du Vercors Sud · Secteur Combe Laval · Carte IGN 3136ET',
    },
    {
      id: 'blk_gilwell',
      type: 'gilwell',
      title: 'Étape 1 → 2 : Ruban de route Gilwell (gilwell)',
      stageTag: 'E1–E2',
      readingDirection: 'ltr',
      steps: [
        { id: 'g1', azimuth: 42, distanceM: 650, label: 'Calvaire', text: 'Quitter la D76 par le sentier balisé jaune' },
        { id: 'g2', azimuth: 118, distanceM: 420, label: 'Source', text: 'Traverser le ruisseau à sec puis longer la lisière' },
        { id: 'g3', azimuth: 15, distanceM: 880, label: 'Col', text: 'Monter en lacet jusqu’à la borne IGN 1342' },
        { id: 'g4', azimuth: 295, distanceM: 510, label: 'Bergerie', text: 'Rejoindre le abri sous roche au nord-ouest' },
      ],
    },
    {
      id: 'blk_morse',
      type: 'markdown',
      title: 'Étape 2 → 3 : Transmission Morse (morse)',
      stageTag: 'E2–E3',
      content: '[morse]CAP AU NORD VERS LA SOURCE DU FAYARD[/morse]',
    },
    {
      id: 'blk_vigenere',
      type: 'markdown',
      title: 'Étape 3 → 4 : Message chiffré Vigenère (vigenere)',
      stageTag: 'E3–E4',
      content: '[vigenere key="MOUSTACHE"]CHERCHER LA BALISE SOUS LE GRAND HETRE[/vigenere]',
    },
    {
      id: 'blk_polybe',
      type: 'markdown',
      title: 'Étape 4 → 5 : Coordonnées en Carré de Polybe 6×6 (polybe)',
      stageTag: 'E4–E5',
      content: '[polybe]ALTITUDE 1420M BIVOUAC 04[/polybe]',
    },
    {
      id: 'blk_maritime',
      type: 'markdown',
      title: 'Étape 5 → 6 : Pavillons Maritimes & OTAN (maritime)',
      stageTag: 'E5–E6',
      content: '[maritime]BRAVO HALTE[/maritime]',
    },
    {
      id: 'blk_cistercien',
      type: 'markdown',
      title: 'Étape 6 → 7 : Altitude & horaire en Numération Cistercienne (FRBCistercian)',
      stageTag: 'E6–E7',
      content: '[cistercien]1420 1984 42 7[/cistercien]',
    },
    {
      id: 'blk_maya',
      type: 'markdown',
      title: 'Étape 7 → 8 : Coordonnées en Numération Maya (Noto Sans Mayan Numerals)',
      stageTag: 'E7–E8',
      content: '[maya]0 19 42 400 1984[/maya]',
    },
    {
      id: 'blk_elevation',
      type: 'elevation',
      title: 'Profil altimétrique de la montée finale (profil_altimetrique)',
      stageTag: 'E6–Arr',
      points: [
        { distance_m: 0, elevation_m: 840 },
        { distance_m: 450, elevation_m: 910 },
        { distance_m: 950, elevation_m: 1085 },
        { distance_m: 1400, elevation_m: 1040 },
        { distance_m: 2050, elevation_m: 1290 },
        { distance_m: 2600, elevation_m: 1420 },
      ],
    },
    {
      id: 'blk_caesar',
      type: 'markdown',
      stageTag: 'Annexe',
      content: `## Consigne de repli & codes rapides

* Avocat (+10) : [avocat]REJOINDRE REFUGE[/avocat]
* Cassis (+21) : [cassis]EAU POTABLE A CENT METRES[/cassis]
* Francs-maçons (Pigpen) : [pigpen]SENTIER[/pigpen]
* Wizpen (compact) : [wizpen]sentier 42[/wizpen]
* Tengwar (Elfique) : [tengwar]Mellon[/tengwar]
* Runes (Elder Futhark) : [runes_futhark]NORD CRESTE[/runes_futhark]
* Ogham : [ogham]BOIS DU LOUP[/ogham]
* Braille Unicode : [braille]COL 1420[/braille]
* Alphabet grec : [alphabet_grec]BIVOUAC[/alphabet_grec]
* Code dans un bloc de code Markdown :

\`\`\`
[templier]VEILLEE AU SOMMET[/templier]
\`\`\``,
    },
  ],
};
