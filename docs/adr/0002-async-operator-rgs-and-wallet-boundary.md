# Isolate Spin Math and Wallet Behind Async Operator Adapter Contracts

Even though the initial deliverable runs purely in the browser with client-side demo credits, all spin resolution and balance mutations pass through async provider interfaces (`OutcomeProvider` and `WalletProvider`). This lets the product demo live with zero backend setup while allowing an **Operator** to swap in a certified **Remote Game Server (RGS)** and production wallet without refactoring UI, animations, or 3D choreography.

## Considered Options

- **Direct synchronous client state updates:** Rejected because embedding RNG directly inside React or reel components would force a costly rewrite for any commercial B2B **Operator** integration.
- **Full backend RGS + database from day one:** Rejected because it slows down standalone pitching, raises hosting friction, and locks buyers into our specific server stack.
