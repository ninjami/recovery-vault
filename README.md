# Rekoveri

<img src="src/logo.svg" width="96" alt="A black notebook with a keyhole">

Keep your 2FA recovery codes apart from your passwords, in one encrypted file.

It is a simple page around [age](https://age-encryption.org), an open encryption tool. The vault it saves is the same kind of file you get by running `age` in a terminal, and either one can open it.

There is nothing to install and no account. It is a single HTML file that opens your vault in the browser, on your device. You use it the day you need a recovery code and forget about it the rest of the time.

**Why apart?** A recovery code gets you past 2FA. If it sits next to your passwords, one break-in gives away both. The passphrase for this file can live in your password manager, as long as the file does not.

> Not independently audited. Read the code, or try it with made-up codes first.

## Why it exists

I turned on 2FA for Laravel Forge and got a list of recovery codes to keep somewhere safe. Claude advised against putting them in my password manager, next to the password they protect. I couldn't find a simple place for them, so I made one.

## Use it

**[rekoveri.ninjami.com](https://rekoveri.ninjami.com)** is the quickest way. It serves the same file as this repository, and your vault never leaves your device.

If you would rather not trust a hosted page, download `dist/rekoveri.html` and open it in a browser on your computer. It works offline.

1. Open the page either way.
2. Type a service and its codes, press **Done**, then **Save file**.
3. Store the generated passphrase in your password manager.
4. Keep `recovery.age` somewhere else, such as a cloud drive, with a second copy.

To change something later, open the vault, edit and save. Chrome and Edge on a computer save into the file you opened, so a vault in your Google Drive or iCloud Drive folder syncs as usual. If the file changed in the meantime, it is left alone and your version is downloaded. Safari, Firefox and phones always download a new file, which you put where the old one was. You can also type new entries first and then add them to an existing vault.

Do not keep the only copy of the passphrase, or the codes for your password manager itself, somewhere you can only reach with those codes.

### Install it as an app (optional)

In Chrome or Edge on a computer, open [rekoveri.ninjami.com](https://rekoveri.ninjami.com) and use the install icon in the address bar. You can then open `.age` files with Rekoveri from Finder or Explorer, edit the entries and save into the same file. It is still the hosted page in its own window, so it needs a connection to start.

An `.age` file that holds something other than a vault is never written to.

## Open a vault without this tool

The vault is an ordinary [age](https://age-encryption.org) file, encrypted with a passphrase. Nothing in it is specific to this project.

```sh
brew install age        # or: winget install --id FiloSottile.age, apt install age
age -d recovery.age
```

Enter the passphrase exactly as you stored it, dashes included. You get plain text:

```
# Recovery codes. Service names and codes only, no passwords.

## GitHub
3f9a1-c07d2
8b44e-19fa0
```

## How it is protected

- **Encryption** is done by [typage](https://github.com/FiloSottile/typage), the age author's TypeScript implementation: scrypt (N = 2^18, r = 8) and ChaCha20-Poly1305. This project adds no cryptography of its own.
- **Generated passphrases** are six words from the EFF's list of 7,776, chosen with the browser's secure random source. That is about 77 bits.
- **No outside requests.** Fonts, logo and code are inside the file. A content security policy allows only the exact script and stylesheet in the file, by hash, and blocks connections, outside images, frames and form submissions. The one file the hosted page may fetch is its own `manifest.webmanifest`, which makes it installable.
- **Text stays text.** Entries are never inserted as HTML, and the browser enforces it with Trusted Types.
- **Nothing is stored in the browser.** Locking clears the page, and it locks itself after ten idle minutes if there is nothing unsaved.

## What it does not protect against

- Malware, a hostile browser extension, or someone watching your screen. Use a private window, where extensions are usually off, on a device you trust.
- A changed copy of this page. If you use a hosted copy, you trust the host each time you open it. A copy you downloaded and checked does not change.
- A policy in a page cannot stop the page from navigating to another address. That would take hostile code already running inside it, which the script hash is there to prevent.
- The clipboard. A copied code or passphrase stays there until you copy something else.
- A forgotten passphrase. There is no reset.

Browsers do not let a page wipe memory reliably. After locking, close the tab as well if that matters to you.

## Check and build

`dist/SHA256SUMS` has the hash of the built file. Building from source gives the same bytes:

```sh
npm ci
npm run build
git diff --exit-code dist site
```

The build is not minified. `src/app.js` is the part written for this project, and the rest of the script is the encryption library and the word list.

The tests open the built file offline, exchange vaults with the `age` program in both directions, and try to send data out in eleven ways to a server that records what arrives:

```sh
pip install playwright pexpect
python3 tests/test_vault.py /path/to/chrome
```

## Hosting it

`site/` holds the same file as `index.html`, plus `manifest.webmanifest` for installing it and a `_headers` file for Cloudflare. `wrangler.jsonc` points Cloudflare at that folder. No build runs there, so the site serves exactly what is in this repository.

Leave off anything that rewrites HTML or injects scripts, such as analytics. The `no-transform` header asks Cloudflare not to. On another host, send the headers in `site/_headers` yourself.

To check a hosted copy, compare its hash with `dist/SHA256SUMS`:

```sh
curl -s https://rekoveri.ninjami.com/ | shasum -a 256
```

## Security problems

Please report them privately to viljami@ninjami.com, not in a public issue.

## Licence

The code is [MIT](LICENSE). The bundled library, fonts and word list keep their own licences, in [`licenses`](licenses). The Rekoveri and Ninjami names and logos are not covered: if you publish a changed version, use your own.

Made by [Ninjami](https://ninjami.com).
