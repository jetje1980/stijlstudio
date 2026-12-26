// Een nagebootste fotomap (de functie `fotos`) voor de tests.
const JPG = Buffer.from('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=', 'base64');
const link = pad => [`https://fotomap.test/${pad}.jpg`, `https://fotomap.test/${pad}.k.jpg`];
module.exports = async (p, paden = []) => {
  const m = { vragen: [], uploads: [], fout: '', paden: [...paden] };
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
  await p.route(/fotomap\.test/, r => r.fulfill({ status: 200, contentType: 'image/jpeg', headers: cors, body: JPG }));
  await p.route(/functions\/v1\/fotos$/, async r => {
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 200, headers: cors });
    const b = r.request().postDataJSON(); m.vragen.push({ ...b, kop: r.request().headers() });
    const geef = (d, status = 200) => r.fulfill({ status, contentType: 'application/json', headers: cors, body: JSON.stringify(d) });
    if (m.fout) return geef({ fout: m.fout }, 400);
    if (b.actie === 'links') return geef({ links: Object.fromEntries(m.paden.map(x => [x, link(x)])) });
    m.uploads.push(b.pad); m.paden.push(b.pad);
    return geef({ pad: b.pad, link: link(b.pad) });
  });
  return m;
};
