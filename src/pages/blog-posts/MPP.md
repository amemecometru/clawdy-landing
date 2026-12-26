August 12, 2026

Expanding identity support in mppx
Verify agent identity through the lifecycle of a payment

mppx now lets agents use protocols such as Web Bot Auth and the Trusted Agent Protocol to identify themselves to downstream services. Agent identity travels with the request, including automatic MPP retries, so servers can apply their own trust and access policies. MPP leaves the choice of identity protocol to the application and is extensible by design to support a multitude of identity protocols alongside the core payment flow.

Signed identity on every request
When configured, the mppx agent SDK signs the initial request and each paid retry using RFC 9421 HTTP Message Signatures. Each request identity proof carries a fresh timestamp and nonce, and the server verifies it before issuing a Challenge or accepting a Credential.

The first two request identity profiles implemented in mppx are:

Web Bot Auth identifies an automated client through a signed Signature-Agent value and a trusted HTTPS directory.
TAP carries agent identity and browse or payment intent from a trusted provider.
Agents
On the client, configure Web Bot Auth, TAP, or both through Mppx.create:

Web Bot Auth
TAP
```
import { Mppx, tempo } from 'mppx/client'
import * as WebBotAuth from 'mppx/extensions/identity/web-bot-auth'
 
const client = Mppx.create({
  identity: [
    WebBotAuth.Client.prover({
      key: webBotAuthKeys,
      scope: ['https://api.example.com'],
      signatureAgent: 'https://bot.example',
    }),
  ],
  methods: [tempo({ account })],
  polyfill: false,
})
```

Servers
The server creates matching verifiers and requires one accepted protocol on each protected route. Each verifier resolves keys from an application-selected trust source. The generic identity framework also supports third-party identity protocols through its lower-level Client and Server APIs.
```
server.ts
import * as Tap from 'mppx/extensions/identity/tap'
import * as WebBotAuth from 'mppx/extensions/identity/web-bot-auth'
import { Mppx, tempo } from 'mppx/server'
import * as Identity from 'mppx/identity'
 
const tap = Tap.Server.verifier({
  keyResolver: resolveTapKey,
  nonceStore,
})
const webBotAuth = WebBotAuth.Server.verifier({
  keyResolver: resolveWebBotAuthKey,
  nonceStore,
})
 
const server = Mppx.create({ methods: [tempo.charge()] })
 
export const handler = server.charge({ amount: '1', identity: [Identity.anyOf(tap, webBotAuth)] })
```
Extensible identity
mppx was built around a protocol-neutral, extensible identity framework. Web Bot Auth and TAP are the first supported profiles, but more can be added with a Client prover and matching Server verifier from mppx/identity. Each profile can carry identity on the initial HTTP request and every automatic MPP retry. The Server verifies the result for application policy, while the MPP payment flow stays unchanged.

Learn more
Trusted Agent Protocol (TAP)
Identity in MPP
HTTP Message Signatures
Read RFC 9421

Web Bot Auth
Read the Web Bot Auth architecture

Web Bot Auth key directory
Read the HTTPS directory draft

Start building

Use with agents
Add payments to your API
FAQ
Agentic payments
API monetization
Micropayments
Governance
Brand
Machine Payment Protocol
X
GitHub
© 2026 Tempo Labs, Inc. All rights reserved.
San Francisco, California, USA
