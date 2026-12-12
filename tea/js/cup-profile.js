// The inside of the cup as a surface of revolution: rows of [y, radius],
// ascending y. Shared by the pour simulation (Node) and the tea surface.

export function radiusAt(profile, y) {
  if (y <= profile[0][0]) return profile[0][1];
  for (let i = 1; i < profile.length; i++) {
    const [y1, r1] = profile[i];
    if (y <= y1) {
      const [y0, r0] = profile[i - 1];
      return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
    }
  }
  return profile[profile.length - 1][1];
}

// Height the tea reaches when `volume` sits on the floor of the cup.
export function levelForVolume(profile, floorY, volume) {
  if (volume <= 0) return floorY;
  const top = profile[profile.length - 1][0];
  const dy = Math.max(top - floorY, 1e-3) / 4000;
  let y = floorY, v = 0;
  for (;;) {
    const a = Math.PI * radiusAt(profile, y + dy / 2) ** 2;
    if (v + a * dy >= volume) return y + (volume - v) / a;
    v += a * dy;
    y += dy;
  }
}
