import { finalizeEvent, generateSecretKey, getPublicKey, nip44 } from "nostr-tools";
import { FormstrSDK } from "../src/sdk/FormstrSDK";
import { pool } from "../src/sdk/pool";

jest.mock("../src/sdk/pool", () => ({ pool: { publish: jest.fn() } }));

it.each([false, true])("publishes encrypted answers (custom signer: %s)", async (customSigner) => {
  const formKey = generateSecretKey();
  const signerKey = generateSecretKey();
  const formPubkey = getPublicKey(formKey);
  const sdk = new FormstrSDK();
  const form = sdk.normalizeForm([
    ["d", "test"],
    ["pubkey", formPubkey],
    ["relay", "wss://relay.example.com"],
    ["field", "q1", "text", "Name", "[]", "{}"],
  ]);
  const signer = {
    getPublicKey: async () => getPublicKey(signerKey),
    signEvent: async (event: Parameters<typeof finalizeEvent>[0]) => finalizeEvent(event, signerKey),
    nip44Encrypt: async (pubkey: string, plaintext: string) =>
      nip44.v2.encrypt(plaintext, nip44.v2.utils.getConversationKey(signerKey, pubkey)),
    nip44Decrypt: async (pubkey: string, ciphertext: string) =>
      nip44.v2.decrypt(ciphertext, nip44.v2.utils.getConversationKey(signerKey, pubkey)),
  };
  (pool.publish as jest.Mock).mockReturnValue([Promise.resolve()]);

  const event = await sdk.submit(form, { q1: "Alice" }, customSigner ? signer : undefined);

  expect(event.tags).toEqual([["a", `30168:${formPubkey}:test`]]);
  const key = nip44.v2.utils.getConversationKey(formKey, event.pubkey);
  expect(JSON.parse(nip44.v2.decrypt(event.content, key))).toEqual([
    ["response", "q1", "Alice", "{}"],
  ]);
  if (customSigner) expect(event.pubkey).toBe(getPublicKey(signerKey));
});
