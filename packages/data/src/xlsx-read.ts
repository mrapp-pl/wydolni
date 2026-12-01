// Odczyt archiwum ZIP bez kompresji (dla testów eksportu XLSX): ścieżka → tekst, z kontrolą CRC.

import { crc32 } from "./xlsx";

export function readStoredZip(bytes: Uint8Array): Map<string, string> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const decoder = new TextDecoder();
  const files = new Map<string, string>();
  let pos = 0;
  while (pos + 4 <= bytes.length && view.getUint32(pos, true) === 0x04034b50) {
    if (view.getUint16(pos + 8, true) !== 0) throw new Error("Oczekiwano plików bez kompresji");
    const crc = view.getUint32(pos + 14, true);
    const size = view.getUint32(pos + 18, true);
    const nameLen = view.getUint16(pos + 26, true);
    const name = decoder.decode(bytes.subarray(pos + 30, pos + 30 + nameLen));
    const data = bytes.subarray(pos + 30 + nameLen, pos + 30 + nameLen + size);
    if (crc32(data) !== crc) throw new Error(`Zła suma CRC: ${name}`);
    files.set(name, decoder.decode(data));
    pos += 30 + nameLen + size;
  }
  const end = bytes.length - 22;
  if (view.getUint32(end, true) !== 0x06054b50 || view.getUint16(end + 10, true) !== files.size) {
    throw new Error("Uszkodzony koniec archiwum ZIP");
  }
  return files;
}
