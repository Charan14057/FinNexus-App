# FinNexus 3.3 · Product and payment audit

13 December 2026 · Android Personal and responsive web

## Decision

Keep one review screen between reading the QR and opening the selected UPI app. The user sees the complete UPI ID, the unverified QR label when available, the amount and the selected category. A deliberate button press opens the payment app. Scanning, typing, pressing Enter and selecting a category never authorize a payment.

## Interaction audit

Count taps from a decoded QR to requesting the external app. Assume a configured Android device with an available preferred app, sufficient recorded balance and no alerts. Counts omit the scanner, text entry, external authorization, network time and recording the result. These are interaction counts, not speed measurements.

| Scenario | 3.2 | 3.3 |
| --- | --- | --- |
| Fixed amount, default category acceptable | 4 | 1 |
| Fixed amount, different category wanted | 4 | 2 |
| Open amount | Enter amount + 4 actions | Enter amount + 1 action |
| Choose each time | 1 additional choice | 1 additional choice |
| Over budget or insufficient recorded balance | 1 additional acknowledgment | 1 additional acknowledgment |
| Same recipient and amount recently recorded paid | No specific warning | Warning with acknowledgment |

In 3.2 the user picked a category, tapped Review, checked a recipient box and tapped Open. The 3.3 button replaces the separate review and recipient checkbox. The payment app still controls authorization. The new flow saves three of four FinNexus taps for the baseline scenario. It does not predict actual completion time or conversion.

## What changed and why

| Finding | Implemented change | Remaining tradeoff |
| --- | --- | --- |
| QR, gallery and ID entry shared a camera-first path | Three home entry points. Manual and gallery paths skip automatic camera startup. | Camera permission still required for live scan. |
| Repeated category work | Suggest the most recent self-reported paid category for that exact ID. Use Other for a new payee, or the first existing category on legacy profiles without Other. Show all choices and allow inline creation. | A shop can sell different items. Review the suggested category. |
| Repeated confirmation screens | One sheet shows live limits, a locked fixed amount and a single external-app button. | The user still verifies the recipient in the payment app. |
| A repeat charge could go unnoticed | Warn for the same UPI ID and amount recorded paid within ten minutes of handoff. Keep unresolved payments pending. | Only local records are available. This cannot detect a bank-side duplicate or confirm a payment. |
| Empty budgets crowded the home screen | Only active limits appear on Home. Wallet retains every category. Add a seven-day chart from paid entries. | A missing entry will understate spending. Hidden mode suppresses the chart. |
| Flat visual hierarchy | Teal and gold contrast, original moving harbor illustration, dedicated scan bar, distinct shortcuts, compact category chips and a sticky action. | Test thumb reach with a real keyboard on small phones. |

## Release checks

Run npm test with Chromium available through CHROME. The quick-flow regression test loads a synthetic merchant image, counts one click before a mocked handoff and checks the remembered category, duplicate guard, Enter key and hidden chart. Other suites exercise the scanner, app availability, failed launches, pending recovery, logout and custom budgets. The Android workflow uses an emulator and a separate test certificate.

## Before broader release

1. On a physical phone, check camera focus and flash under poor lighting, dynamic and fixed merchant codes, keyboard reach and TalkBack navigation.
2. Resolve the reported Google Pay warning with provider support. Verify eligibility and app compatibility before relying on live payments. Never route a declined payment automatically to another provider.
3. Validate real handoffs and reconciliation with authorized test accounts. Measure time from successful decode to opening the provider separately from authorization. Keep receipts self-reported until a trusted status source exists.
