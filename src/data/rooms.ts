/* The exhibition's text: room list, wall labels, and the contents of the works
   that are not generated. Written to be read at the pace of a gallery wall. */

export interface RoomInfo {
  id: string;
  no: string;
  title: string;
  /** the name the plan strip has room for */
  short: string;
  kind: string;
  theme: string;
  artist?: string;
}

export const ROOMS: RoomInfo[] = [
  { id: 'threshold', no: '00', title: 'Threshold', short: 'Threshold', kind: 'Entrance', theme: 'paper' },
  { id: 'first-room', no: '01', title: 'The First Room', short: 'First Room', kind: 'Introduction', theme: 'paper' },
  { id: 'house', no: '02', title: 'Plan for a House I Never Lived In', short: 'The House', kind: 'Gallery I', theme: 'paper', artist: 'Ines Halvorsen' },
  { id: 'window', no: '03', title: 'Window, 4:17 PM', short: 'The Window', kind: 'Gallery II', theme: 'night', artist: 'Tomás Vieira' },
  { id: 'index-cards', no: '04', title: 'Index of Absent Things', short: 'The Index', kind: 'Gallery III', theme: 'walnut', artist: 'Aiko Murayama' },
  { id: 'palimpsest', no: '05', title: 'Palimpsest', short: 'Palimpsest', kind: 'Gallery IV', theme: 'paper-hi', artist: 'Lukas Brandt' },
  { id: 'rooms', no: '06', title: 'Rooms I Have Left', short: 'Rooms Left', kind: 'Gallery V', theme: 'paper', artist: 'Nadia Okafor' },
  { id: 'long-room', no: '07', title: 'The Long Room', short: 'Long Room', kind: 'Corridor', theme: 'blueprint' },
  { id: 'white-room', no: '08', title: 'The White Room', short: 'White Room', kind: 'Exit', theme: 'white' },
];

/* ── 04 Index of Absent Things ─────────────────────────────── */

export const CATEGORIES = ['Hallway', 'Kitchen', 'Bedroom', 'School', 'Outside'] as const;
export type Category = (typeof CATEGORIES)[number];

export interface Card {
  no: string;
  title: string;
  cat: Category;
  seen: string;
  held: string;
  note: string;
}

export const CARDS: Card[] = [
  { no: 'M-0104', title: 'Spare key to the house on Alder Street', cat: 'Hallway', seen: 'On the hook by the door', held: 'My mother', note: 'It was cut twice. The second copy never turned smoothly.' },
  { no: 'M-0117', title: 'Grandmother’s wristwatch, stopped', cat: 'Bedroom', seen: 'Top drawer, under the folded linen', held: 'My grandmother', note: 'It stopped at twenty past four. Nobody in the family agrees which afternoon.' },
  { no: 'M-0122', title: 'Library book, overdue by eleven years', cat: 'School', seen: 'Shelf 4, north wall, Municipal Library', held: 'Me, aged fourteen', note: 'The fine was paid. The book was not returned. It is still on my shelf.' },
  { no: 'M-0131', title: 'Smell of rain on hot asphalt', cat: 'Outside', seen: 'The road outside the school, June', held: 'Everyone', note: 'It arrives before the rain does, and is gone before the rain is.' },
  { no: 'M-0138', title: 'A phone number I knew by heart', cat: 'Hallway', seen: 'On the pad beside the telephone', held: 'Me', note: 'I can still dial it. It belongs to someone else now.' },
  { no: 'M-0143', title: 'Blue mug with the chipped handle', cat: 'Kitchen', seen: 'On the shelf above the sink', held: 'My father', note: 'He drank from the other side, so as not to cut his lip.' },
  { no: 'M-0152', title: 'Sound of the front door closing', cat: 'Hallway', seen: 'Every evening, 6:10', held: 'My father', note: 'Two knocks and a long one. I would know it in another city.' },
  { no: 'M-0160', title: 'Birthday card, never sent', cat: 'Bedroom', seen: 'In the back of the dictionary', held: 'Me', note: 'It is still in the envelope. The stamp has not been used.' },
  { no: 'M-0167', title: 'The way he said my name', cat: 'Outside', seen: 'On a station platform', held: 'A boy I have not seen since', note: 'He said it as if it were a small joke the two of us shared.' },
  { no: 'M-0175', title: 'My mother’s handwriting on a shopping list', cat: 'Kitchen', seen: 'Pinned to the refrigerator', held: 'My mother', note: 'Milk, bread, something for the weekend. The weekend is not specified.' },
  { no: 'M-0183', title: 'Second-hand bicycle, too big for me', cat: 'Outside', seen: 'The shed behind the house', held: 'My brother', note: 'I rode it standing on the pedals. Then I grew, and it shrank.' },
  { no: 'M-0190', title: 'Cassette tape labelled MIX 3', cat: 'Bedroom', seen: 'Under the bed, in a shoebox', held: 'Me, aged sixteen', note: 'There is no MIX 1 or 2. I do not know who the songs were for.' },
  { no: 'M-0196', title: 'Light switch that clicked the wrong way', cat: 'Hallway', seen: 'By the cellar door', held: 'Nobody', note: 'Up was off. Everyone in the house agreed, and nobody fixed it.' },
  { no: 'M-0203', title: 'Paper map with a route drawn in red', cat: 'Outside', seen: 'Folded in the glove compartment', held: 'My father', note: 'The route is not the fastest. I have never asked why.' },
  { no: 'M-0211', title: 'Password to a diary', cat: 'Bedroom', seen: 'Written inside a desk drawer', held: 'Me, aged eleven', note: 'It was the name of a dog. The dog is also filed here.' },
  { no: 'M-0218', title: 'Train ticket, unpunched', cat: 'Outside', seen: 'In the pocket of a coat I no longer own', held: 'Me', note: 'One way. The journey was made; the ticket was not.' },
  { no: 'M-0224', title: 'Smell of a new textbook', cat: 'School', seen: 'The bookshop on the corner, September', held: 'Me, every year', note: 'It meant a year was starting. It still does.' },
  { no: 'M-0231', title: 'Paper boat folded from homework', cat: 'School', seen: 'The gutter outside the school', held: 'A girl whose name I have lost', note: 'It sailed as far as the drain. Then it was the sea.' },
  { no: 'M-0239', title: 'Window that faced the neighbour’s wall', cat: 'Bedroom', seen: 'The back room, second floor', held: 'Me, aged nine', note: 'I could tell the hour by the colour of the bricks.' },
  { no: 'M-0246', title: 'Pair of skates, one size too small', cat: 'Outside', seen: 'The park, the winter it froze', held: 'My sister', note: 'They hurt. I wore them anyway, for the sound.' },
  { no: 'M-0252', title: 'Tin where we kept the buttons', cat: 'Kitchen', seen: 'The drawer with the string and the scissors', held: 'The family', note: 'Every button in it belongs to a coat that no longer exists.' },
  { no: 'M-0260', title: 'Photograph of people I can no longer name', cat: 'Hallway', seen: 'Behind the clock on the mantelpiece', held: 'Someone’s camera', note: 'Four people at a table. I am fairly sure one of them is me.' },
  { no: 'M-0268', title: 'The third step, which creaked', cat: 'Hallway', seen: 'Between the landing and the kitchen', held: 'The house', note: 'You could skip it. Everyone did, and everyone forgot to.' },
  { no: 'M-0277', title: 'The last word of the last conversation', cat: 'Outside', seen: 'A doorway, in the rain', held: 'A person I loved', note: 'I have tried it out in other sentences. It does not fit anywhere else.' },
];

/* ── 07 The Long Room ──────────────────────────────────────── */

export const INSCRIPTIONS: { year: number; text: string }[] = [
  { year: 2026, text: 'You are here. You will not remember this room as it is.' },
  { year: 2019, text: 'A hallway that smelled of raincoats.' },
  { year: 2013, text: 'The third step, which announced you.' },
  { year: 2008, text: 'A kitchen light left on for someone.' },
  { year: 2003, text: 'The window that faced the neighbour’s wall.' },
  { year: 1998, text: 'A door closing softly, so as not to wake anyone.' },
  { year: 1994, text: 'The room you shared with a brother who is now a stranger.' },
  { year: 1990, text: 'A table set for a number that has since changed.' },
  { year: 1987, text: 'The last time you saw the house, from the corner, in the mirror.' },
  { year: 1984, text: 'The first room. It has no door. You are already inside.' },
];

/* ── 06 Rooms I Have Left ──────────────────────────────────── */

export interface Photo {
  src: string;
  plate: string;
  place: string;
  left: string; // ISO date
  alt: string;
  /** where the eye should rest, for the inner parallax */
  focus: number;
}

export const PHOTOS: Photo[] = [
  { src: 'plates/plate-kitchen.jpg', plate: 'Plate V.1', place: 'Kitchen, Rue des Tanneurs', left: '2018-06-12', alt: 'A kitchen at dusk: a wooden table, a blue window, copper pans on a rail, a kettle on the stove.', focus: 0.62 },
  { src: 'plates/plate-bedroom.jpg', plate: 'Plate V.2', place: 'Bedroom, Kestrel Road', left: '2019-11-03', alt: 'A bedroom with an iron bedstead, a lace curtain, a radiator under the window and a small table with one chair.', focus: 0.7 },
  { src: 'plates/plate-attic.jpg', plate: 'Plate V.3', place: 'Attic, the house on Alder Street', left: '2019-11-03', alt: 'An attic under bare rafters: a round window, a bare bulb on a cord, a trunk and a packing box.', focus: 0.5 },
  { src: 'plates/plate-hallway.jpg', plate: 'Plate V.4', place: 'Hallway, Flat 4B, Harbour Buildings', left: '2022-08-21', alt: 'A narrow hallway with coats on hooks, a mirror, dark panelled doors and light from a glazed front door.', focus: 0.64 },
  { src: 'plates/plate-living.jpg', plate: 'Plate V.5', place: 'Living room, Södermalm', left: '2025-05-09', alt: 'A living room with two armchairs in dust sheets, a fireplace, a plant and a tall curtained window.', focus: 0.6 },
];

/* ── 08 The White Room ─────────────────────────────────────── */

export interface VisitorRoom {
  name: string;
  age: number;
  text: string;
}

export const VISITOR_ROOMS: VisitorRoom[] = [
  { name: 'Marta', age: 71, text: 'the kitchen in Gdańsk, with the green cupboards' },
  { name: 'Kenji', age: 34, text: 'my grandfather’s study' },
  { name: 'Awa', age: 52, text: 'the attic where we slept in August' },
  { name: 'Tomás', age: 9, text: 'the cellar with the coal' },
  { name: 'Lena', age: 28, text: 'my first apartment’s hallway' },
  { name: 'Ibrahim', age: 46, text: 'the room my brother and I shared' },
  { name: 'Sofia', age: 63, text: 'my mother’s sewing room' },
  { name: 'Nils', age: 19, text: 'the bathroom with the yellow tiles' },
];
