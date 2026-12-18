# Addis Eats — AI Fit, Refusal & Cost Arithmetic

## 1. Feature Fit & Refusal Table

| Feature | Decision | Rationale |
| --- | --- | --- |
| Support-message triage (`DELIVERY_FAILURE`, `FOOD_QUALITY`, `PAYMENT`, `ACCOUNT`, `OTHER` + `LOW`/`HIGH`) | **USE AI** (off request path) | Unstructured Amharic + English free text mapped to a strict validated enum; runs asynchronously after `201 Created`, never blocking checkout or order status. |
| Dish description draft (`POST /dishes/:id/description/draft`) | **USE AI (human-reviewed draft)** | Assists restaurant owners writing menu copy; cached in memory, labeled `"Suggested description — please review"`, never auto-published to live menu fields. |
| Order status authorization & state transitions | **REFUSE AI** | Deterministic policy rules belong in `OrderPolicy` and the state machine, never an LLM. |
| Order pricing, VAT, & santim totals | **REFUSE AI** | Money math must be exact integer santim arithmetic. |

## 2. Token & Cost Estimate per 1,000 Orders (Assuming 10% Support Rate = 100 Messages + 10 Drafts)

Pricing assumption (small classifier model, e.g. `gpt-4o-mini` class: \$0.15 / 1M input tokens, \$0.60 / 1M output tokens):

- **Support triage (100 calls per 1,000 orders):**
  - Input: ~220 tokens (`triage.system.md` ~170 tok + 1 redacted customer message ~50 tok) -> 22,000 tokens
  - Output: ~18 tokens (`{"category":"DELIVERY_FAILURE","urgency":"HIGH"}`) -> 1,800 tokens
  - Cost per 1,000 orders: `0.022 * $0.15 + 0.0018 * $0.60` = **\$0.0044 (~0.44 US cents)**
- **Dish description drafts (10 calls per 1,000 orders, cached per dish):**
  - Input: ~80 tokens -> 800 tokens
  - Output: ~60 tokens -> 600 tokens
  - Cost per 1,000 orders: `0.0008 * $0.15 + 0.0006 * $0.60` = **\$0.0005 (~0.05 US cents)**
- **Combined total:** **< \$0.01 per 1,000 orders**.

### Amharic vs. English Token Note
Ethiopic script (Amharic) tokenizes into roughly **2x–3x more tokens per character/word** than English under standard BPE tokenizers, and short messages cost more tokens for the same semantic length. Keeping `maxTokens: 80` and trimming `user` to 1,500 chars prevents unbounded token spikes on non-Latin inputs.
