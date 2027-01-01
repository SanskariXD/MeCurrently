# Security and build verification

MeCurrently is open source. The extension uses a local native messaging host rather than a cloud relay. Never give MeCurrently your Discord user token, bot token, password, or client secret.

## Verify a downloaded build

Download the Windows ZIP from [GitHub Releases](https://github.com/SanskariXD/MeCurrently/releases) or the [official Windows package workflow](https://github.com/SanskariXD/MeCurrently/actions/workflows/windows.yml). Extract the archive before running anything.

1. With the [GitHub CLI](https://cli.github.com/) installed, verify the signed manifest and host executable. Run these commands in the extracted directory:

   ```powershell
   gh attestation verify SHA256SUMS.txt --repo SanskariXD/MeCurrently --signer-workflow SanskariXD/MeCurrently/.github/workflows/windows.yml
   gh attestation verify windows/MeCurrently.exe --repo SanskariXD/MeCurrently --signer-workflow SanskariXD/MeCurrently/.github/workflows/windows.yml
   gh attestation verify windows/MeCurrentlyDetector.exe --repo SanskariXD/MeCurrently --signer-workflow SanskariXD/MeCurrently/.github/workflows/windows.yml
   ```

2. **Only after verification succeeds**, check every file listed in the manifest without executing the installer:

   ```powershell
   Get-Content SHA256SUMS.txt | ForEach-Object {
       if ($_ -notmatch '^([a-f0-9]{64})  (.+)$') { throw 'Invalid checksum line' }
       $expected = $Matches[1]
       $file = $Matches[2]
       if ((Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash -ne $expected) {
           throw "Checksum mismatch: $file"
       }
   }
   ```

3. Inspect Windows publisher signatures:

   ```powershell
   Get-ChildItem windows -File | Where-Object Extension -in '.exe','.ps1' |
       Get-AuthenticodeSignature | Format-List Path,Status,SignerCertificate,TimeStamperCertificate
   ```

GitHub provenance authenticates the build's origin; **it does not confer Windows publisher trust**. Until the maintainer activates a verified publisher certificate, builds are not Authenticode-signed by MeCurrently. Do not bypass a Windows security policy or install an unknown root certificate. A valid publisher certificate can still encounter SmartScreen reputation warnings.

## Maintainer signing setup

The Windows workflow supports Microsoft's [Artifact Signing](https://github.com/Azure/artifact-signing-action) using Azure federated identity (OIDC). It signs the final companion and detector executables and installation/removal scripts, timestamps them, checks the signatures, then generates the package checksums and GitHub build attestations.

- Create an Artifact Signing account and complete public-trust identity validation.
- Configure an Azure app registration with a GitHub federated credential restricted to the main branch of this repository, and assign Artifact Signing Certificate Profile Signer on the intended profile.
- Add GitHub Actions secrets `AZURE_CLIENT_ID`, `AZURE_TENANT_ID`, and `AZURE_SUBSCRIPTION_ID`.
- Add repository variables `AZURE_SIGNING_ENDPOINT`, `AZURE_SIGNING_ACCOUNT`, `AZURE_SIGNING_PROFILE` with the verified profile details.
- Set `WINDOWS_SIGNING_ENABLED` to `true` only after configuration. A configured main-branch build fails on missing or invalid timestamped signatures. Preview builds remain unsigned by MeCurrently.
- Do not commit credentials or signing keys, and do not use a self-signed certificate as a substitute for a verified public publisher.

The browser extension is distributed as unpacked source, not as a store-signed CRX. Store signing requires separate Chrome Web Store or Edge Add-ons publication.

## Report a vulnerability

Use GitHub's private vulnerability reporting if enabled on the repository. Otherwise contact the maintainer privately before opening a public issue containing exploitable details. Include the affected version, reproduction steps and impact; do not include passwords, tokens, or personal data.
