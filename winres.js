// Icon and version details for hush.exe, using the resedit library.
const R = require('resedit'), fs = require('fs'); const [, , exe, ico, ver] = process.argv;
const pe = R.NtExecutable.from(fs.readFileSync(exe)), res = R.NtExecutableResource.from(pe), icon = R.Data.IconFile.from(fs.readFileSync(ico));
for (const g of R.Resource.IconGroupEntry.fromEntries(res.entries)) R.Resource.IconGroupEntry.replaceIconsForResource(res.entries, g.id, g.lang, icon.icons.map((i) => i.data));
for (const v of R.Resource.VersionInfo.fromEntries(res.entries)) { const n = ver.split('.').map(Number); v.setFileVersion(n[0], n[1], n[2], 0, v.lang); v.setProductVersion(n[0], n[1], n[2], 0, v.lang);
  for (const l of v.getAllLanguagesForStringValues()) { for (const k of Object.keys(v.getStringValues(l))) v.removeStringValue(l, k); v.setStringValues(l, { CompanyName: 'Hush', FileDescription: 'Hush', ProductName: 'Hush', InternalName: 'Hush', OriginalFilename: 'hush.exe', FileVersion: ver, ProductVersion: ver, LegalCopyright: 'Built on Gecko, available under the MPL 2 license.' }); } v.outputToResourceEntries(res.entries); }
for (const e of res.entries) if (e.type === 24) { const s = Buffer.from(e.bin).toString('utf8'), t = s.replace(/name="Firefox"/, 'name="Hush"').replace('<description>Firefox</description>', '<description>Hush</description>'); if (t !== s) e.bin = Uint8Array.from(Buffer.from(t)).buffer; }
res.outputResource(pe); fs.writeFileSync(exe, Buffer.from(pe.generate())); console.log('resources ok');
