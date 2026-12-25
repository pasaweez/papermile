export function summary(parts, fraction, box) {
  const sticks = Array(5).fill(0), height = Array(7).fill(0);
  let contacts = 0, wear = 0;
  for (const e of parts) for (let i = 0; i < e.length; i += 4) {
    contacts++; wear += e[i + 3]; sticks[e[i + 2]] += e[i + 3];
    height[Math.min(6, Math.max(0, Math.floor((e[i + 1] / box.y) * 7)))] += e[i + 3];
  }
  const share = (v) => Number((v / wear).toFixed(3));
  return { contacts, wear: Number((wear / fraction).toFixed(2)), sticks: sticks.map(share), height: height.map(share) };
}
