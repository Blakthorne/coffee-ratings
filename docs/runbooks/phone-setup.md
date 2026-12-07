# Trusting the root, and Dialed on the home screen

Each device trusts the root certificate once (`~/.dialed-ca/root.crt` from [first-install.md](first-install.md)). After that, Dialed and anything else signed under the root open with a normal padlock and never ask. The root can only vouch for names under your own domain.

Every device must be on NetBird to reach the site.

## Mac (Chrome and Safari)

1. Double-click `root.crt`. Keychain Access opens; add it to the **login** keychain.
2. Find "Dialed Homelab Root CA", open it, expand **Trust**, and set **When using this certificate** to **Always Trust**. Close and enter your password.
3. Quit and reopen the browser. Open the site: a padlock, no warning.

## iPhone (Safari)

1. Send `root.crt` to the phone (AirDrop, or open it from Files). Tap **Allow** to download the profile.
2. Settings › General › VPN & Device Management › **Dialed Homelab Root CA** › Install.
3. Settings › General › About › **Certificate Trust Settings** › turn on full trust for Dialed Homelab Root CA.
4. Open the site in Safari. Share › **Add to Home Screen**. It opens full-screen from there.

## Android (Chrome)

1. Copy `root.cer` (the DER copy) or `root.crt` to the phone.
2. Settings › Security › More security settings › Encryption & credentials › **Install a certificate** › **CA certificate** › Install anyway › choose the file. (Menu names vary a little by maker.)
3. Open the site in Chrome. Menu › **Add to Home screen** (or Install app).

On Android, a site that Google's packaging service cannot reach may install as a shortcut with a small Chrome badge rather than a full app. It still opens full-screen.

## Check

- The padlock appears, with no warning, on each device, also after the browser restarts.
- The certificate's issuer reads "Dialed Homelab Intermediate". Site certificates renew themselves every few hours; nothing to do.
