# Usage

One row per agent session. In Gemini CLI, type `/stats` before you quit and copy the input and output tokens. Copilot shows credits instead of tokens: write those in the credits column. The free tier charges nothing, so record what the session **would cost at the provider's published list price**, and note once below the table which price list you used. Leave the cost empty for rows that only show credits.

| Date | Tool | Input tokens | Output tokens | Credits (if no tokens) | List-price cost |
|---|---|---|---|---|---|
| 2026-10-21 | Gemini CLI (`gemini-3.5-flash-lite`; 10,144 cache reads) | 26,687 | 84 |  |  |
| 2026-10-21 | Gemini CLI (`gemini-3.5-flash-lite`) | 45,000 | 250 |  |  |
| 2026-10-28 | Copilot SDK | Not reported | Not reported | Not surfaced |  |
| 2026-12-06 | Copilot SDK in VS Code | Not reported | Not reported | Not surfaced |  |
| 2026-12-14 | ChatGPT · Exercise 5 review, fixes, and documentation | Not reported | Not reported | Not reported | |
| 2026-12-14 | Copilot · review of main | Not reported | Not reported | Not reported | |
| 2026-12-14 | Gemini · review attempt ended without findings | Not reported | Not reported | Not reported | |
| Date not recorded | Gemini CLI · additional incomplete Exercise 5 attempt (72 requests, 1,231,715 cache reads) | 1,717,930 | 3,348 | — | ~$0.246 |

### Gemini CLI · Exercise 5 session with recovered statistics

| Model | Requests | Input tokens | Cache reads included in input | Output tokens | Estimated token cost |
|---|---:|---:|---:|---:|---:|
| `gemini-3.5-flash-lite` | 47 | 1,501,219 | 1,123,572 | 2,752 | $0.15388 |
| `gemini-3.8-flash` | 24 | 216,711 | 108,143 | 596 | $0.09177 |
| `gemini-2.5-pro` | 1 | 0 | 0 | 0 | $0.00 in reported tokens |
| **Total** | **72** | **1,717,930** | **1,231,715** | **3,348** | **$0.24565** |

The session ran for 48m 36s and ended without a completed review. The indented model rows in the CLI report are subdivisions of the model totals.

