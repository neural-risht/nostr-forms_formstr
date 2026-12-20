import { generateSecretKey, getPublicKey, nip19 } from "nostr-tools";
import { bytesToHex } from "@noble/hashes/utils.js";
import { FormstrSDK } from "../src/sdk/FormstrSDK";
import { encodeNKeys } from "../src/sdk/utils/nkeys";
import { pool } from "../src/sdk/pool";

jest.mock("../src/sdk/pool", () => ({ pool: { get: jest.fn() } }));

it("does not expose supplied keys when an encrypted form has no view key", async () => {
  const secretKey = generateSecretKey();
  const pubkey = getPublicKey(secretKey);
  const naddr = nip19.naddrEncode({ kind: 30168, pubkey, identifier: "test" });
  const nkeys = encodeNKeys({ secretKey: bytesToHex(secretKey) });
  (pool.get as jest.Mock).mockResolvedValue({
    pubkey,
    content: "encrypted",
    tags: [["d", "test"]],
  });

  await expect(new FormstrSDK().fetchForm(naddr, nkeys)).rejects.toThrow(
    /^Could not decrypt form with supplied keys$/,
  );
});
