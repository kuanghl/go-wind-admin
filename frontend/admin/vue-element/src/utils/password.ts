import { encryptPasswordEnvelope } from "@go-wind/admin-core";

/**
 * 非安全上下文（HTTP + 非 localhost IP）无 crypto.subtle，用纯 JS 的 node-forge
 * 生成同格式 rsa-v1 信封（懒加载，仅 HTTP 访问时下载该 chunk）。
 */
async function encryptPasswordEnvelopeWithForge(password: string, rsaPubB64: string): Promise<string> {
  const forge = (await import("node-forge")).default;
  const pem = "-----BEGIN PUBLIC KEY-----\n" +
    rsaPubB64.replace(/-----BEGIN PUBLIC KEY-----/g, "")
      .replace(/-----END PUBLIC KEY-----/g, "")
      .replace(/\s+/g, "")
      .replace(/(.{64})/g, "$1\n").trim() +
    "\n-----END PUBLIC KEY-----";
  const publicKey = forge.pki.publicKeyFromPem(pem);
  const aesKey = forge.random.getBytesSync(32);
  const nonce = forge.random.getBytesSync(12);
  const cipher = forge.cipher.createCipher("AES-GCM", aesKey);
  cipher.start({ iv: nonce, tagLength: 128 });
  cipher.update(forge.util.createBuffer(forge.util.encodeUtf8(password)));
  cipher.finish();
  // WebCrypto AES-GCM 输出为 ciphertext||tag，forge 的 output 不含 tag，需拼接。
  const tag = (cipher as unknown as { mode: { tag: { getBytes(): string } } }).mode.tag;
  const encrypted = cipher.output.getBytes() + tag.getBytes();
  const wrapped = publicKey.encrypt(aesKey, "RSA-OAEP", { md: forge.md.sha256.create() });
  return (
    "rsa-v1:" + forge.util.encode64(wrapped) + ":" +
    forge.util.encode64(nonce) + ":" +
    forge.util.encode64(encrypted)
  );
}

/**
 * 口令传输加密：安全上下文走 WebCrypto rsa-v1 信封；非安全上下文懒加载
 * node-forge 生成同格式信封（不再回落固定 AES 密钥的旧形态）。
 */
export function encryptPasswordForTransfer(password: string): Promise<string> {
  const rsaPub = import.meta.env.VITE_PASSWORD_RSA_PUB ?? "";
  if (!rsaPub) {
    throw new Error("VITE_PASSWORD_RSA_PUB is not set in environment");
  }
  if (!globalThis.crypto?.subtle) {
    return encryptPasswordEnvelopeWithForge(password, rsaPub);
  }
  return encryptPasswordEnvelope(password, rsaPub);
}
