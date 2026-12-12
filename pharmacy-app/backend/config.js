// ============================================================
//  Advance Pharmacy - backend config
// ============================================================

// The DEVELOPER PUBLIC KEY.
// License keys are signed with the matching PRIVATE key, which lives
// only in the License Creator app (license-creator/keys/).
// This public key can check a license is real, but it can NOT create one.
// To use your own key pair later: run the License Creator once, copy its
// public key from license-creator/keys/developer-public-key.pem and paste
// it here instead.
const DEVELOPER_PUBLIC_KEY = `-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEAxmgbBn0I/gh7/ezcQP2b1usg0rMJ/5Dp423xu5+HK+8=
-----END PUBLIC KEY-----`;

// Port the local API server listens on (Electron uses the same port).
const PORT = process.env.PORT || 4747;

module.exports = { DEVELOPER_PUBLIC_KEY, PORT };
