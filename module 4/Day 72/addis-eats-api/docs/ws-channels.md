# Day 66 Real-Time Channel Specification (Checkpoint 1)

| Feature | Direction | Honest Answer | What We Build |
|---|---|---|---|
| Customer watches order status | Server -> client | SSE would do | WebSocket (`/orders`, `order:{id}`) for teaching |
| Kitchen tablet: new orders arrive | Server -> client | SSE would do | WebSocket (`restaurant:{id}`) |
| Rider streams live location | Client -> server | WebSocket | Out of scope today (Module 8) |
| Support chat | Bidirectional | WebSocket | Not in this product |
| Menu changes | Server -> client | Nobody is watching; use HTTP cache headers | Nothing pushed |
