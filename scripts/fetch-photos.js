// Downloads the Wikimedia Commons photos listed in src/data/heroes.js (600px wide) and re-checks each licence.
import fs from 'node:fs';
import path from 'node:path';
import { PHOTOS } from '../src/data/heroes.js';
const out = path.resolve('public/portraits/photos');
fs.mkdirSync(out, { recursive: true });
const UA = { 'User-Agent': 'UnitedTFI/1.0 (fan community prototype)' };
for (const [slug, p] of Object.entries(PHOTOS)) {
  if (p.source || p.unlicensed) continue; // Supplied in the project, not from Commons.
  if (['webp', 'jpg', 'png'].some(e => fs.existsSync(path.join(out, `${slug}.${e}`)))) { console.log(`have ${slug}`); continue; }
  await new Promise(r => setTimeout(r, 1500)); // be polite to Wikimedia
  const api = `https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=600&titles=${encodeURIComponent('File:' + p.title)}`;
  const info = Object.values((await (await fetch(api, { headers: UA })).json()).query.pages)[0].imageinfo[0];
  const lic = info.extmetadata?.LicenseShortName?.value;
  if (lic !== p.license) { console.warn(`skip ${slug}: licence is now "${lic}", expected "${p.license}"`); continue; }
  const res = await fetch(info.thumburl, { headers: UA });
  const type = res.headers.get('content-type') || '';
  if (!res.ok || !/^image\/(jpeg|png)$/.test(type)) { console.warn(`skip ${slug}: ${res.status} ${type}`); continue; }
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(path.join(out, `${slug}.${type.endsWith('png') ? 'png' : 'jpg'}`), buf);
  console.log(`saved ${slug} (${Math.round(buf.length / 1024)} KB, ${lic})`);
}
