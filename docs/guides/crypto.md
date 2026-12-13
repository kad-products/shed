# Encryption

`@kad-products/shed/crypto` provides AES-256-GCM encryption for values you need to store at rest — in Cloudflare KV, Durable Object storage, or anywhere else you don't want plaintext sitting in a managed service.

## Basic usage

```ts
import { decrypt, encrypt } from '@kad-products/shed/crypto';

const secret = env.ENCRYPTION_SECRET;

// Store
const ciphertext = await encrypt(JSON.stringify(data), secret);
await env.MY_KV.put(key, ciphertext);

// Retrieve
const stored = await env.MY_KV.get(key);
const data = JSON.parse(await decrypt(stored, secret));
```

Each call to `encrypt` produces a different ciphertext even for the same plaintext, because a random 12-byte IV is generated and prepended to the output. The output is base64-encoded and safe to store as a string.

## Key rotation

Over time you may need to rotate your encryption secret — for compliance, after a suspected exposure, or as routine hygiene. `parseKeyRing` supports this by accepting a JSON array of secrets from a single env var. The first key in the array is always used for new encryptions; older keys are kept available for decrypting existing values.

```jsonc
// wrangler.jsonc
{
	"vars": {
		"ENCRYPTION_KEYS": "[\"new-secret\",\"old-secret\"]"
	}
}
```

```ts
import { decrypt, encrypt, parseKeyRing } from '@kad-products/shed/crypto';

const keys = parseKeyRing(env.ENCRYPTION_KEYS);

// Encrypt with the current (first) key
const ciphertext = await encrypt(plaintext, keys[0]);

// Decrypt — try keys in order until one succeeds
async function decryptWithRotation(stored: string): Promise<string> {
	for (const key of keys) {
		try {
			return await decrypt(stored, key);
		} catch {
			// wrong key — try the next one
		}
	}
	throw new Error('No key in the ring could decrypt this value');
}
```

Once all existing values have been re-encrypted with the new key, remove the old key from the array.

## Key derivation

Internally, each secret string is run through HKDF-SHA-256 before being used as an AES-256 key. This means you can pass any string as a secret — a base64-encoded random value, a passphrase, or a UUID — without worrying about whether it has the right entropy distribution for direct use as a raw key. The HKDF step handles that normalization.

## Generating a secret

Use a cryptographically random value. In a terminal:

```sh
openssl rand -base64 32
```

Store it as a [Cloudflare secret](https://developers.cloudflare.com/workers/configuration/secrets/) rather than a plain var so it isn't committed to source control:

```sh
wrangler secret put ENCRYPTION_SECRET
```

For a key ring, store the JSON array as a single secret:

```sh
wrangler secret put ENCRYPTION_KEYS
# enter: ["new-secret","old-secret"]
```
