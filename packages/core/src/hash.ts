// Zgodność wstecz: `@wydolni/core/hash` to ten sam SHA-256 co `./sha256` (jedna implementacja).
// Hash treści zgody/dokumentu: `consents.text_hash`, `legal_events.document_hash`. Nie do haseł.
export { sha256Hex, utf8Bytes } from "./sha256";
