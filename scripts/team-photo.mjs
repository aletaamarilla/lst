// Crops of the team's photos that keep the face in view. Sanity does the cropping on its CDN.
// Where the face is comes from the circle the editor drew on it or, without one, from the cut-out.
const clamp = (value, low, high) => Math.min(Math.max(value, low), high);

// Centre and height of the face, as fractions of the photo. `known` is false when it is only a guess.
export function faceOf(photo) {
  const face = photo.cutout?.face, spot = photo.focus;
  if (spot && spot[3] < .95) return {x: spot[0], y: spot[1], h: spot[3] / 1.4, known: true}; // The editor's circle takes in the hair.
  if (face) return {x: face[0] + face[2] / 2, y: face[1] + face[3] / 2, h: face[3], known: true};
  const box = photo.cutout?.box;
  if (box) return {x: box[0] + box[2] / 2, y: box[1] + box[3] * .3, h: box[3] * .4, known: false};
  return {x: spot?.[0] ?? .5, y: spot?.[1] ?? .4, h: .25, known: false};
}

function crop(photo, width, height, left, top, side) {
  const w = Math.round(side), h = Math.round(side * height / width);
  const x = Math.round(clamp(left, 0, photo.width - w)), y = Math.round(clamp(top, 0, photo.height - h));
  return `${photo.src}?rect=${x},${y},${w},${h}&w=${width}&h=${height}`;
}

// Square around the head, for the round faces.
export function faceCrop(photo, size) {
  const face = faceOf(photo), limit = Math.min(photo.width, photo.height);
  const side = face.known ? clamp(face.h * photo.height * 2.3, Math.min(160, limit), limit) : limit;
  return `${crop(photo, size, size, face.x * photo.width - side / 2, face.y * photo.height - side * .48, side)}&auto=format`;
}

// Link previews expect 1200×630 and JPEG: as much of the photo as fits, with the face in the upper part.
export function shareCrop(photo) {
  const face = faceOf(photo), width = Math.min(photo.width, photo.height * 1200 / 630), height = width * 630 / 1200;
  return `${crop(photo, 1200, 630, face.x * photo.width - width / 2, face.y * photo.height - height * .42, width)}&fm=jpg&q=82`;
}

export function focusPosition(photo) {
  const {x, y} = faceOf(photo);
  return `${Math.round(x * 100)}% ${Math.round(y * 100)}%`;
}
