/* =====================================================================
   DATA-DRIVEN NAVIGATION + PROJECT CONTENT
   Edit this file to rename, reorder, add, or remove menu items and
   projects -- nothing else in /fabrication/scene needs to change.

   Every route below points at a real, existing page. Nothing here is
   invented: project specs are the real figures provided for Majin Buu,
   and the "panel" items (materials, about, contact) reuse the same real
   copy already approved for the previous fabrication homepage.
   ===================================================================== */

export const NAV_ITEMS = [
  {
    id: 'projects',
    label: 'PROJECTS',
    kind: 'projects', // opens the project-selection (character-select) panel
  },
  {
    id: 'workbench',
    label: 'WORKBENCH',
    kind: 'link',
    href: 'workbench/',
  },
  {
    id: 'materials',
    label: 'MATERIALS & METHODS',
    kind: 'panel',
  },
  {
    id: 'about',
    label: 'ABOUT',
    kind: 'panel',
  },
  {
    id: 'contact',
    label: 'CONTACT',
    kind: 'panel',
  },
];

/* Only real, existing fabrication projects. Add future projects here as
   their process pages are built -- the selection UI and 3D scene need no
   changes to pick them up. */
export const PROJECTS = [
  {
    id: 'majin-buu',
    title: 'Majin Buu',
    href: 'majin-buu/',
    image: '../images/workbench/majin-buu-full.jpg',
    classification: '3D Printed Sculpture · Painted',
    description: 'A four-foot statue, printed in sections and finished by hand over several months.',
    specs: [
      { label: 'Height', value: '~4 feet' },
      { label: 'Components', value: '75 printed parts' },
      { label: 'Material', value: '15 kg ELEGOO Rapid PETG' },
      { label: 'Print time', value: '~3 weeks' },
      { label: 'Finishing time', value: '5+ months' },
    ],
  },
];

export const PANEL_CONTENT = {
  materials: {
    title: 'Materials & Methods',
    kicker: 'Technical Capabilities',
    items: [
      'FDM & resin 3D printing',
      'Large-scale additive manufacturing',
      'Multi-part fabrication & assembly',
      'Surface preparation',
      'Sanding & finishing',
      'Painting & detailing',
      'Equipment maintenance',
      'Mechanical troubleshooting',
      'Slicing & print preparation',
      'Material experimentation',
      'Digital-to-physical production workflows',
    ],
  },
  about: {
    title: 'About the Artist',
    kicker: 'Eight years of printing, sanding, and figuring it out.',
    paragraphs: [
      "I've spent the last eight years working with 3D printing and physical fabrication, creating sculptures, experimenting with materials, and figuring out how to turn digital ideas into physical objects.",
      'My work involves everything from printing and assembling large-scale pieces to spending months sanding, refining, painting, and finishing them.',
      "I'm interested in the relationship between art, technology, and the physical world, particularly when those things come together to create something strange, unexpected, or immersive.",
      'I enjoy the process of making things just as much as I enjoy the finished result.',
    ],
  },
  contact: {
    title: 'Contact',
    kicker: 'Employment, collaborations, exhibitions.',
    email: 'hello@krystynaewing.com',
    emailHref: 'mailto:hello@krystynaewing.com?cc=krystyna.d.l.ewing@gmail.com',
    resumeHref: '../files/Krystyna-Ewing-Resume.pdf',
  },
};
