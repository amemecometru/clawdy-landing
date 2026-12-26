---
name:TAP-Merch-Specs
description:TAP-Merch-Specs
Coding Agents Notes:
---

** TAP-Merch-Specs: **
*By accessing, downloading, or using this specification, you agree to the terms and conditions outlined in the* 
[*Visa Trusted Agent Protocol Product Terms*](/docs/trusted-agent-protocol/product-terms).

*Introduction*

This material outlines the next phase of Agentic Commerce, focusing on how merchants can recognize when an "approved Agent with commerce intent" is interacting with their website or server and how merchants can make requests to the Agent (for example, for payment or additional information).

While Agents may have bi-lateral agreements with merchants and interact through authenticated, secure interfaces, this protocol is applicable to the scenario when the Agent is initially unknown to the merchant. That is, this protocol is intended for those scenarios \[where the Agent is initially unknown\] and includes an Agent interacting with a merchant website or message protocols exposed by a merchant - and the user directs an agent with an intent for commerce.

As agentic commerce becomes more prevalent, we believe this recognition will become necessary, as merchants (or their Site Protection Providers) can confuse these Agent interactions with bots (such as web crawlers) or nefarious actors that may be attempting to degrade the merchant services, be a product reseller of limited-edition releases, or be trying to actively attack the merchant property. Additionally, merchants need a mechanism to request payment for access to certain information (for example, customer product reviews) or request additional information from an Agent (for example, a consumer email address for an unrecognized consumer).

While there are several ways that merchants can identify Agents, such as through user agent headers, allowlisting of IP addresses, registries of approved Agents, or shared keys, a more efficient mechanism is to provide linked, verifiable, purpose-identifying, and time-based signed credentials in the headers and/or in the request body of messages when interacting with a merchant especially when it is originating with a verified intent for commerce. Each of these signatures can be ignored by merchants that do not adopt, or have not yet adopted, this mechanism.

While there are several upstream processes that may occur for an Agent to determine whether a product or service is sold by a merchant, this protocol is intended during two specific interactions with the merchant. That is, (1) a browsing interaction, when the Agent has been initiated by a verified consumer with commerce intent and needs to determine further information about a product and whether inventory is available (for example, in a specific size or color and shippable to an address) and to determine the final cost of a product after taxes and shipping, and (2) a payment interaction, when the Agent is providing all the information necessary to purchase a product from the merchant or gain paid access to a merchant resource.

For merchants that adopt this mechanism, the purpose of this material is to describe (i) the steps that can be taken to verify each of the signatures, (ii) how the data provided by each signature can be used to identify whether the interaction originated from a trusted Agent, and (iii) how that data can be used to control, limit or complement the interaction.

The protocol is designed to enable agentic commerce at scale with a framework where an Agent can:

- Facilitate verifiable trust over existing web infrastructure (HTTP), with minimal changes required to existing merchant systems
- Securely carry various forms of payment credentials
- Communicate over a variety of channels (such as web and API) and protocols (such as MCP and ACP)

**Audience**

This material is intended for merchants and Site Protection Providers to inform them how to recognize approved Agents and verify that the data agents are including in messages comply with the defined requirements. The document defines the framework for a generic protocol and references the Visa implementation specifications. Where examples are provided, we label them explicitly as part of the Visa implementation to distinguish them from the broader Trusted Agent Protocol.

**Participants**

**Agent Providers** are certified AI platforms that have been onboarded as an "Agent" to Payment Schemes and that the respective Payment Schemes approve and trust to make payments on behalf of thei account holders.

**Checkout Enablers** may be used by agents to interact with merchant websites. While the role of these Checkout Enablers is recognized, the only expectation in regard to this proposal is that these entities will pass through \[to the merchant\] any message signatures and query parameters provided by the Agents.

**Consumers**are account holders of respective Payment Schemes that have a profile created at an Agent and have at least one payment credential linked to their profile \[for the purpose of being used by the Agent to make purchases on the consumer's behalf\].

**Site Protection Providers** are defined as systems that are typically a layer sitting in front of a merchant's website. These systems also provide a level of protection to their customers by identifying traffic that may degrade services or be malicious. These are typically CDNs (Content Delivery Networks), trust management systems, or other such proxies.

**Identity Provider** is an entity that has verified the credentials used to identify a Consumer and can provide a value \[containing the verified credential\] that can be authenticated by the relying entity \[in this case the merchant or its Site Protection Provider\].

**Merchants**are online entities selling goods or services and that, through their acquirer relationship, accept credentials from Payment Schemes as a payment method for these goods and services. Merchants are not required to use this proposal and do not necessarily have to be registered with the Payment Schemes to accept these payment credentials.

Merchants can expose their goods or services directly to Agents through APIs or similar message protocols or through a web protocol. Merchants that expose web sites and can recognize when Agents are visiting their web properties may choose to present an agent-specific experience to the Agent - for example, present simpler html pages and/or scale down the number of checkout pages with less navigation.

**Payment Schemes** refer to systems that facilitate electronic payments between consumers, merchants, and financial institutions. These schemes set the rules, standards, and infrastructure for Agent initiated transactions, ensuring interoperability, security, and efficiency across various payment channels and third-party payment providers.

**Key Store** will be the location on the web where merchants or Site Protection Providers can retrieve the public keys needed to verify the signatures.

*Trust Model*

The trust model described here is comprised of three distinct signatures.

- An agent recognition signature provided in the message header (HTTP header, REST API header or similar message header). This signature is intended to ensure that the Agent is a trusted agent interacting with the merchant to retrieve additional information about a specific product/service sold by the merchant or to make an actual purchase. This signature is provided both during the browsing and payment interactions.
- A linked and signed consumer/device identity provided in the message request body. This signature is intended to allow the merchant to determine whether the consumer that the Agent is shopping on behalf of is known to the merchant. That is, whether the consumer (through a consumer or device identity) has previously shopped at the merchant or whether the consumer (through a consumer identity or loyalty number) has an account at the merchant. This signature is provided during the browsing interaction and may be provided during the payment interaction.
- A linked and signed payment container provided in the message request body. This signature is intended to provide information related to the payment credentials and information necessary to complete or complement a purchase. The content provided in the signature is dependent upon the mechanism being used to interact with the merchant and may contain a range of information. For example, if browser automation is being used to complete a web-based guest checkout, key-entry experience, this signature may contain a hash of the payment credential data that will be key entered, while if the protocol allows the complete payment payload , this signature may contain all the data necessary to complete the payment. This signature can be provided during the payment interaction or at any point the merchant is requesting a payment.

*Agent Recognition Signature*

The Agent recognition signature is based on the **HTTP Message Signatures** defined by RCF 9421 \[and aligned with web-bot-auth\] and offers a secure, standardized, and verifiable way to ensure the legitimacy of clients (bots, agents, or any automated traffic) and the integrity of their requests. Here's why it's beneficial:

1. **Strong Identity Verification**

   Agents can sign requests using a private key. Servers verify the signature using the corresponding public key \[retrieved from a trusted Key Store\]. This proves the Agent's participation in the Payment Scheme-specific program. In the case that the public key is associated with Visa, this implies the Agent's participation in (and compliance with) Visa Intelligent Commerce program requirements.
2. **Tamper-Proof Requests**

   The signature covers critical parts of the message (such as method, path, and headers). Any modification to the request (such as changing a header or path) invalidates the signature.
3. **Replay Attack Protection**

   Agents include timestamps (created, expires) and nonces in the signature. Servers can reject reused or expired signatures, thereby preventing replay attacks.
4. **No Reliance on IP addresses or overloading of header fields**

   Traditional bot detection often relies on IP addresses or adding content to other HTTP header fields. HTTP message signatures are specifically intended to provide cryptographic assurance of origin.

As per RFC9421, HTTP Message Signatures comprise two fields in the HTTP header or message header:

*HTTP message signature fields*

| FIELD NAME | DESCRIPTION |
| --- | --- |
| Signature-Input | A Dictionary Structured Field containing the metadata of the message signature generated from components within the HTTP message |
| Signature | A Dictionary Structured Field containing a message signature generated from the signature context of the target message |

A browsing example of these fields in an HTTP header, as defined in this material:

```json
Signature-Input: sig2=("@authority" "@path");
created=1735689600;
expires=1735693200;
keyId="poqkLGiymh_W0uP6PZFw-dvez3QJT5SolqXBCW38r0U";
alg="Ed25519";
nonce= "e8N7S2MFd/qrd6T2R3tdfAuuANngKI7LFtKYI/vowzk4lAZyadIX6wW25MwG7DCT9RUKAJ0qVkU0mEeLElW1qg==";
tag="agent-browser-auth"
Signature: sig2=:jdq0SqOwHdyHr9+r5jw3iYZH6aNGKijYp/EstF4RQTQdi5N5YYKrD+mCT1HA1nZDsi6nJKuHxUi/5Syp3rLWBA==:
```

Copied!

**Processes**

A merchant, or a Site Protection Provider acting on the merchant's behalf, can independently validate the agent recognition signature and verify the signed content.

In the context of Visa Intelligent Commerce, Agents are expected to interact with a merchant site at two points.

- The first point is when the Agent is navigating to a product detail page to retrieve more details about a specific product (for example, determine what materials were used in the production process) or, to determine whether the product is currently available is a specific size or color.
- The second point is when the Agent is navigating to a checkout page to complete the purchase.

Both interactions can contain a slightly different message signature, and the steps apply to either interaction.

*Example Agent Verification for Payments*

[![example diagram of agent verification payments](/images2/products/trusted%20agent%20protocol/example_agent_verification_payments.png)](/content/dam/vdp/products/trusted%20agent%20protocol/example_agent_verification_payments.png)

*Signature Verification*

A merchant verifies the Message Signature the same way for any agent-to-merchant interaction.

The Message Signature will follow the RFC9421 standard ([RFC 9421: HTTP Message Signatures](https://datatracker.ietf.org/doc/html/rfc9421#section-2.3-3)) and contain the minimum set of parameters required for a trusted Agent.

**Sample Browsing Request with Message Signature**

```json
URL:
https://www.example.com/example-product
Request Headers:
Accept:
User-Agent:
Signature-Input: sig2=("@authority" "@path");
created=1735689600;
keyid="poqkLGiymh_W0uP6PZFw-dvez3QJT5SolqXBCW38r0U";
alg="Ed25519";
expires=1735693200;
nonce="e8N7S2MFd/qrd6T2R3tdfAuuANngKI7LFtKYI/vowzk4lAZYadIX6wW25MwG7DCT9RUKAJ0qVkU0mEeLElW1qg==";
tag="agent-browser-auth"
Signature: sig2=:jdq0SqOwHdyHr9+r5jw3iYZH6aNGKijYp/EstF4RQTQdi5N5YYKrD+mCT1HA1nZDsi6nJKuHxUi/5Syp3rLWBA==:
```

Copied!

**Sample Checkout Request with Message Signature**

```json
URL:
https://www.example.com/checkout
Request Headers:
Accept:
User-Agent:
Signature-Input: sig2=("@authority" "@path");
created=1735689600;
keyid="poqkLGiymh_W0uP6PZFw-dvez3QJT5SolqXBCW38r0U";
alg="Ed25519";
expires=1735693200;
nonce="e8N7S2MFd/qrd6T2R3tdfAuuANngKI7LFtKYI/vowzk4lAZYadIX6wW25MwG7DCT9RUKAJ0qVkU0mEeLElW1qg==";
tag="agent-payer-auth"
Signature: sig2=:jdq0SqOwHdyHr9+r5jw3iYZH6aNGKijYp/EstF4RQTQdi5N5YYKrD+mCT1HA1nZDsi6nJKuHxUi/5Syp3rLWBA==:
```

Copied!

**Required Message Signature Fields**

A trusted Agent requires at least these fields. An Agent or a Payment Scheme may optionally define additional fields that can be part of the signature.

| FIELD | DESCRIPTION |
| --- | --- |
| @authority | The authority of the target URI for a request |
| @path | The absolute path portion of the target URI for a request |
| created | The timestamp of when the message request was created |
| keyid | The identity of the public key that will be used to verify the signature. The merchant may have cached the public key for the keyid. |
| expires | The timestamp of when the message request will no longer be valid |
| tag | Will contain the value of agent-browser-auth or agent-payer-auth based on the type of interaction |
| alg | The algorithm used to generate/verify the signature |
| nonce | A session identifier. If there are multiple message signatures in the header, the session identifier is the same nonce used in other message signatures. |

**Verification Steps**

Perform these steps to verify that the message you receive has not been manipulated in any way, is not being replayed or relayed, and has been signed using a key maintained by a trusted agent.

If the header does not contain a message signature with a Signature-Input field containing a tag of either agent-browser-auth or agent-payer-auth, the message has not been signed by a trusted agent. You may block the message or use some other mechanism to determine whether the interaction can continue. The remaining steps apply only if the Signature-Input field contains a tag of either agent-browser-auth or agent-payer-auth.

- **Minimum fields**
  - If any of the required message signature fields are missing, block the message.
- **Timestamps**
  - The timestamps (created and expired) fall within the current UTC time and are not more than 8 minutes apart. That is, if the interval between the created and expired timestamps is greater than 8 minutes, or if the created timestamp is not in the past, or the expired timestamp is not in the future, block the message.
- **Nonce**
  - If maintaining a record of all nonces received in the last 8 minutes, if the nonce received matches a recorded nonce, block the message.
- **Locate the public key**
  - If the public key for the keyid in the Signature-Input field has not been previously retrieved and cached, refer to the Public Keys Retrieval Service section for details of how to retrieve the public key. If the public key cannot be retrieved or the public key has expired, block the message.
- **Validate the signature**
  - Create the signature base string. The signature base string is a canonical representation of critical request attributes (such as the authority, path, signature agent, timestamps, key identifier, nonce, and tag) formatted in a precise, structured manner. This ensures that both sender and receiver reconstruct the exact same data for signing and verification, and any alteration in order, spacing, or values will cause validation to fail.
  - Provide the signature base string and public key to the library used to validate the signature.
  - If signature validation fails, block the message.

If none of these steps results in blocking the message, and signature validation is successful, this implies that the signature was generated by a trusted agent and that the Agent is interacting with the merchant to retrieve information about a specific product/service or attempting to make a payment to the merchant for product(s)/service(s).

Based on this validation the merchant can allow the interaction to continue while still potentially limiting the interaction to these specific steps.

*Consumer Recognition*

An Agentic Consumer Recognition Object is provided in the message request body and contains consumer recognition data and a signature that links the content provided in the object to the message signature. That is, the Agentic Consumer Recognition Object contains a signature signed with the same private key used to sign the message signature and one of the fields signed is the same nonce present in the message signature.

The Agentic Consumer Recognition Object may contain one of more fields that can be used by the merchant to identify the consumer that an Agent is acting on behalf of. For Visa Intelligent Commerce, Visa will provide an ID Token (see ID Token) but additional fields, such as consumer device identifiers, country and postal code, a loyalty number, or an identity token provided by another entity may also be present.

The Agentic Consumer Recognition Object comprises at least these fields:

*Agentic Consumer Recognition Object fields*

| FIELD NAME | DESCRIPTION |
| --- | --- |
| nonce | The same nonce present in the message signature |
| idToken | A JWT |
| contextualData | An object containing device and location consumer identifiers |
| kid | The identity of the public key that will be used to verify the signature. This value is the same key identifier (keyid) present in the message signature. |
| alg | The algorithm used to generate/verify the signature |
| signature | A Signature |

A JSON example of these fields in the request body, as defined in this material:

```json
"agenticConsumer" {
"nonce" : "e8N7S2MFd/qrd6T2R3tdfAuuANngKI7LFtKYI/vowzk4lAZyadIX6wW25MwG7DCT9RUKAJ0qVkU0mEeLElW1qg==",
"IdToken" : { },
"contextualData" : { },
"kid" : "poqkLGiymh_W0uP6PZFw-dvez3QJT5SolqXBCW38r0U",
"alg" : "PS256",
"signature" : "jdq0SqOwHdyHr9+r5jw3iYZH6aNGKijYp/EstF4RQTQdi5N5YYKrD+mCT1HA1nZDsi5N5YYKrD+mCT1HA1nZDsi6nJKuHxUi/5Syp3rLWBA=="
}
```

Copied!

**Processes**

A merchant can validate the Agentic Consumer Recognition Object and verify the signed content.

In the context of Visa Intelligent Commerce, Agents are expected to interact with a merchant site at two points.

- The first point is when the Agent is navigating to a product detail page to retrieve more details about a specific product (for example, determine what materials were used in the production process) or, to determine whether the product is currently available is a specific size or color.
- The second point is when the Agent is navigating to a checkout page to complete the purchase.

Both interactions may contain an Agentic Consumer Recognition Object, and the steps apply to both interactions.

**Signature Verification**

A merchant verifies the Agentic Consumer Recognition Object the same way for any agent-to-merchant interaction.

**Verification Steps**

Perform these steps to determine whether the object you receive has not been manipulated in any way, is not being replayed or relayed, and has been signed using a key maintained by a trusted agent. You decide whether the content of the object is usable even if verification is not successful.

- **Minimum fields**
  - If any of the required fields are missing, the content may be inaccurate.
- **Nonce**
  - If the nonce contained in the object does not match the nonce received in the message signature, the content of the object may be inaccurate even if the signature verification is successful.
- **Locate the public key**
  - If the public key for the kid field has not been previously retrieved and cached, refer to the Public Keys Retrieval Service section for details of how to retrieve the public key. If the public key cannot be retrieved or the public key has expired, the content of the object may be inaccurate.
- **Validate the signature**
  - Create the signature base string. The signature base string is a canonical representation of all fields in the object in the order received except for the signature itself. This ensures that both sender and receiver reconstruct the exact same data for signing and verification, and any alteration in order, spacing, or values will cause validation to fail.
  - Provide the signature base string and public key to the library used to validate the signature.
  - If signature validation fails, the content of the object may be inaccurate.

If signature validation is successful, this implies that the signature was generated by a Visa trusted agent and that the Agent is interacting with the merchant to retrieve information about a specific product/service or attempting to make a payment to the merchant for product(s)/service(s). Based on this validation, or even if the validation was not successful, the merchant may use the data to determine if they have a relationship with the consumer the Agent is acting on behalf of.

If the merchant is using the Visa ID Token to determine whether they have an account for the consumer, as no identities are provided in the clear, the merchant must also maintain a mapping table that can be used to match a hashed phone number or hashed email address to an actual phone number or email address of their account holder.

**Processing of Identity Data**

This section describes the potential usage of each of the fields in the Contextual Data object present in the Agentic Consumer Recognition Object.

**Contextual Data (contextualData)**

The object contains these fields:

- countryCode - 2-digit country code as per ISO 3166-1 alpha-2 country code
- zip - 16 characters containing either a zip/postal code or a city/state combination
- ipAddress - IP Address of the consumer's device collected during Payment Instruction
- deviceData - A Device Data object of the consumer's device collected during Payment Instruction

This data can be used by a merchant to determine whether a previous interaction occurred using the same device data and ipAddress and/or optimize the information provided based on the location information.

*Payment*

An Agentic Payment Container object is provided in the message request body and contains payment data and a signature that links the content provided in the object to the message signature.

That is, the agentic payment container object contains a signature signed with the same private key used to sign the message signature and one of the fields signed is the same nonce present in the message signature.

The Agentic Payment Container object may contain one of more fields that can be used for processing of a payment. While the implementation of this may vary depending on type of payment method used, this is an example of how it is implemented in Visa Intelligent Commerce where the fields present are dependent on what type of payment the merchant is requesting or how the merchant has indicated that the payment will be processed. For example:

- If the merchant has requested a payment using a 402 response code, a payment IOU will be present.
- If the merchant is expecting payment through a guest checkout, key-entry form, a hash of the payment credentials will be present.
- If the merchant is expecting a network token, a complete payment object will be present.
- In addition to payment data, card meta data may also be present.

The Agentic Payment Container object comprises at least these four fields:

### Agentic Payment Container object fields

| FIELD NAME | DESCRIPTION |
| --- | --- |
| nonce | The same nonce present in the message signature |
| kid | The identity of the public key that will be used to verify the signature, This value is the same key identifier (keyid) present in the message signature. |
| alg | The algorithm used to generate/verify the signature |
| signature | A Signature |

A JSON example of these fields, including a payment credential hash, in the request body as defined in this material:

```json
"agenticPaymentContainer" {
"nonce" : "e8N7S2MFd/qrd6T2R3tdfAuuANngKI7LFtKYI/vowzk4lAZyadIX6wW25MwG7DCT9RUKAJ0qVkU0mEeLElW1qg==",
"paymentCredentialsHash" : { }
"kid" : "poqkLGiymh_W0uP6PZFw-dvez3QJT5SolqXBCW38r0U",
"alg" : "PS256",
"signature" : "jdq0SqOwHdyHr9+r5jw3iYZH6aNGKijYp/EstF4RQTQdi5N5YYKrD+mCT1HA1nZDsi6nJKuHxUi/5Syp3rLWBA=="
}
```

Copied!

**Processes**

A merchant can validate the Agentic Payment Container and verify the signed content.

While the implementation of this may vary depending on type of payment method used, this example demonstrates how it is implemented for Visa Intelligent Commerce. Agents can be expected to interact with a merchant site at two points.

- The first point is when the Agent is navigating to a product detail page to retrieve more details about a specific product (for example, determine what materials were used in the production process) or, to determine whether the product is currently available is a specific size or color.
- The second point is when the Agent is navigating to a checkout page to complete the purchase.

In addition to these two points, an Agent may be required to make a payment in many other instances, and the steps apply to any such interaction.

**Signature Verification**

A merchant verifies the Agentic Payment Container the same way for any agent-to-merchant interaction.

*Verification Steps*

Perform these steps to determine whether the object you receive has not been manipulated in any way, is not being replayed or relayed, and has been signed using a key maintained by a trusted agent. You decide whether the content of the object is usable even if verification is not successful.

- **Minimum fields**
  - If any of the required fields are missing, the content of the object is inaccurate. Do not use it to process any payment.
- **Nonce**
  - If a message signature was present for this interaction and the nonce contained in the object does not match the nonce received in the message signature, the content of the object is inaccurate. Do not use it to process any payment. As there may be instances where a payment is required but a message signature is not required , this step may be skipped.
- **Locate the public key**
  - If the public key for the kid field has not been previously retrieved and cached, refer to the Public Keys Retrieval Service section for details of how to retrieve the public key. If the public key cannot be retrieved or the public key has expired, the content of the object may be inaccurate.
- **Validate the signature**
  - Create the signature base string. The signature base string is a canonical representation of all fields in the object in the order received except for the signature itself. This ensures that both sender and receiver reconstruct the exact same data for signing and verification, and any alteration in order, spacing, or values will cause validation to fail.
  - Provide the signature base string and public key to the library used to validate the signature.
  - If signature validation fails, the content of the object is inaccurate. Do not use it to process any payment.

If signature validation is successful, this implies that the signature was generated by a trusted agent and that the Agent is making a payment, is interacting with the merchant to retrieve information about a specific product/service or attempting to make a payment to the merchant for product(s)/service(s).

**Processing of Payment Data**

The describes the potential usage of each of the possible payment objects present in the Agentic Payment Container specifically for Cards. This may vary depending on the underlying payment source.

*Card Metadata (cardMetadata)*

The card metadata object contains these fields and may be present if the payment is being processed through a guest checkout, key-entry form.

- lastFour - last 4 digits printed on the physical card link to the payment credential
- paymentAccountReference - reference to the underlying funding account of the payment credential
- shortDescription
- a list of CardData objects
  - contentType
  - Content object (mimeType, width, and height)

This data can be used by a merchant when providing receipt or order updates to the consumer and to link payments made with tokens or virtual cards to a single underlying funding account.

*Payment Credential Hash (credentialHash)*

The payment credential hash contains a hash of these fields and is present when the payment is being processed using a guest checkout, key-entry form:

- 16-digit account number
- 2-digit expiration month
- 2-digit expiration year
- 3-digit card security code

This data can be used by the merchant to ensure that the data being key entered is the actual data provided by the respective Payment Scheme. The merchant achieves this by using the same key-entered information to generate a hash and compares the hashes. If the hashes do not match, the information being key entered is most likely fraudulent and the merchant declines the transaction.

*Payment Object (payload)*

The payload is encrypted using the merchant's public key and containing these fields, and is present when the merchant is using an API or similar protocol to process the payment:

- A Token object
  - paymentToken
  - expirationMonth
  - expirationYear
  - cardholderName
- dynamicData
- A ShippingAddress object
- A BillingAddress object
- consumerEmailAddress
- consumerName
- consumerMobileNumber

This data is only present when using an API or similar protocol and the respective Payment Scheme is aware of the exact method the merchant will use to process the payment.

The merchant public key is onboarded to all the Payment Schemes that the merchant accepts using a Payment Scheme-specific API.

*Browsing IOU (browsingIOU)*

The Browsing IOU object contains these fields and is present if the merchant has requested payment using a 402 response code:

- invoiceId (received in the 402 response code)
- amount (amount received in the 402 response code)
- cardAcceptorId (CAID received in the 402 response code)
- acquirerId (AID of the acquirer with whom the funds will be settled)
- uri (the URI of the page requiring payment)
- sequenceCounter (agent tracking number)
- paymentService (the payment service with which the Agent has an account)
- kid
- alg
- signature

Prior to granting access to the resource, the merchant must verify that the data in the IOU matches the data returned in the 402 response and verify the signature. If the data and the signature is valid, the merchant can grant access with the expectation that the funds will be available when settlement occurs.

*Additional Information*

This section provides details on public key retrieval, ID Tokens and sample code to build the message signature base string.

*Public Keys Retrieval Service*

The Public Keys Retrieval service enables retrieval of cryptographic public keys from a well-known URL. For the Visa implementation, Visa will host a well-known URL.

The goal is to have a shared approach across Payment Schemes. The keys retrieved are used by merchants for Message Signature, JWS signature, and Agentic Consumer Recognition Object verification.

In the case of a Visa-hosted well-known URL, cryptographic public keys will be available for retrieval to allow signature verification in these cases:

- The ID Token provided by Visa as an object in the Agentic Consumer Recognition Object is a signed JWT in the form of a JWS
- Agentic Consumer Recognition Object, Browser IOU Object, and Payment Credentials are signed in the form identified by the alg field.
- The message signature is signed in the form identified by the alg field.

For non-Visa keys, refer to the documentation for the specific JWS to determine the mechanism to retrieve public keys.

Visa publishes public keys on the web in a well-known location to allow discovery of the keys by the relying party. Each key must be easily identifiable so it can be selected by the relying party based on the kid or keyid specified in the header of the JWS or Signature-Input respectively.

For signature verification, key retrieval and selection process follows these steps:

1. The relying party discovers the URI of the signature issuer by examining the JWS content (that is, iss) or in the case of the message signature as specified in this material.
2. The relying party retrieves the set of public keys available at the well-known path as per the discovered or known URI.
3. The relying party examines JWS header or Signature-Input to discover the key ID (kid or keyid member) and cryptographic signature algorithm (alg member).
4. The relying party selects the corresponding public key that matched the key ID and performs verification of the signature following the known or indicated algorithm

*Public Key Retrieval*

The Public Key Retrieval operation retrieves a set of public keys.

*Public Key Retrieval Definition*

| PARAMETER | VALUE |
| --- | --- |
| HTTP Verb | GET |
| Path | /keys |
| Parameters | keyID |

If the operation is processed successfully (status code of 2xx), the response body will return a JWK Object (JSON Web Key) with these fields:

*JWK object fields*

| FIELD | DESCRIPTION |
| --- | --- |
| kty | Key type (such as RSA, EC, or oct) |
| kid | Key ID - used to identify the key |
| use | Intended use (sig for signature) |
| alg | Algorithm (such as PS256 or ES256) |
| n | RSA modulus (base64url-encoded) |
| e | RSA exponent (base64url-encoded) |

Refer to the common set of HTTP error status codes to determine the cause of any unsuccessful key retrieval.

*ID Token*

The ID Token is a JSON Web Token (JWT) in line with RFC 7519 and compatible with an OpenID Connect ID Token.

In the Visa implementation, Visa digitally signs the ID Token. Relying parties (merchants) need to be able to validate this token using the Visa public key. The signature is compliant with JSON Web Signature (JWS) specification RFC 7515.

*Token Header*

The header of the JWT must be compliant with the JOSE Header as specified by RFC 7519. The JOSE Header requires these fields, in accordance with RFC.

*JOSE Header fields*

| PARAMETER NAME | DESCRIPTION |
| --- | --- |
| alg | Algorithm used to digitally sign the payload according to RFC 7518 Section 3.1: None is not supported PS256 is preferred to RS256 following the recommendation in RFC 3447 |
| kid | Key ID for the Visa public key to be used to verify the signature. Relying party SHOULD use the Key ID to select the appropriate key to verify the signature. The key type of the public key identified by the Key ID MUST match the type of the signing algorithm |
| typ | Media type of the token. For JWT tokens the value is JWT+ext.id\_token |

*Token Claims*

The ID Token represents a digitally-signed attestation that a Consumer has been identified by the respective Payment Scheme. The token contains Consumer Identities that allow merchants to identify whether they have an existing account for the Consumer.

As no identities are provided in the clear, the merchant must also maintain a mapping table that can be used to match an obfuscated phone number or obfuscated email address to an actual phone number or email address of their account holder.

*Public Claims*

| CLAIM NAME | CARDINALITY | NOTES |
| --- | --- | --- |
| iss | 1 | Issuer identifier for the Issuer of the response. |
| sub | 1 | Subject Identifier. A locally unique and never reassigned identifier within the Issuer for the end user (Consumer) |
| aud | 1..n | JSON Array of the audience(s) that this ID Token is intended for. |
| exp | 1 | Expiration time on or after which the ID Token SHOULD NOT be accepted for processing. Its value is a JSON number representing the number of seconds from 1970-01-01T0:0:0Z as measured in UTC until the date/time. |
| iat | 1 | Time at which the ID Token was issued. Its value is a JSON number representing the number of seconds from 1970-01-01T0:0:0Z as measured in UTC until the date/time. |
| jti | 0..1 | The jti (JWT ID) claim provides a unique identifier for the JWT. The value is a case-sensitive string. |
| auth\_time | 0..1 | Time when the end user authentication occurred. Its value is a JSON number representing the number of seconds from 1970-01-01T0:0:0Z as measured in UTC until the date/time. |
| amr | 0..n | List of methods end user was authenticated with. |

*Standard ID Token Claims*

| CLAIM NAME | CARDINALITY | NOTES |
| --- | --- | --- |
| phone\_number | 0..1 | Obfuscated end user's preferred mobile phone number. Underlying phone number value MUST conform with E.164 format except that the leading + special character MUST be excluded. |
| phone\_number\_verified | 0..1 | true if the end user's phone number has been verified; otherwise false.When this claim value is true, this means that the OP (OpenID Provider) took affirmative steps to ensure that this phone number was controlled by the end user at the time the verification was performed. The means by which a phone number is verified is context-specific, and dependent upon the trust framework or contractual agreements within which the parties are operating.The Relying Party MUST NOT rely upon this value being unique. |
| email | 0..1 | Obfuscated end user's preferred e-mail address. Underlying email address value MUST conform to the RFC 5322 addr-spec syntax simplified to all lowercase characters. |
| email\_verified | 0..1 | true if the end user's e-mail address has been verified; otherwise false.When this claim value is true, this means that the OP took affirmative steps to ensure that this e-mail address was controlled by the end user at the time the verification was performed. The means by which an e-mail address is verified is context-specific, and dependent upon the trust framework or contractual agreements within which the parties are operating. |

*Private Claims*

| CLAIM NAME | CARDINALITY | NOTES |
| --- | --- | --- |
| phone\_number\_mask | 0..1 | Masked Consumer mobile phone number. This MUST use E.164 format with Payment Scheme-specific masking rules.Used by the Relying Party to properly render the UI and allow a frictionless user experience. |
| email\_mask | 0..1 | Masked Consumer e-mail address in RFC 5322 format with Payment Scheme-specific masking rules.Used by the Relying Party to properly render the UI and allow a frictionless user experience. |

*Sample Code to Create Signature Base*

```
json
Input values from the HTTP request

authority = "example.com"
path = "/example-product"
created = 1735689600
expires = 1735693200
keyid = "poaKLGjymh_W0uP6PZFw-dvez3QJTSolqXBCW38r0U"
nonce = "e8N7S2MFd/qrddE7R23tdfAuuANngKI7LFtKYI/vIowzk4lAZYadIX6wW25MwG7DCT9RUKAJ0qVkUOmEeLEWI1qq=="
tag = "agent-browser-auth"

Construct the signature base
signature_base = (
    f"@authority: {authority}\n"
    f"@path: {path}\n"
    f"\"@signature-params\": sig2=(\"@authority\" \"@path\");"
    f"created={created};"
    f"keyid=\"{keyid}\";"
    f"expires={expires};"
    f"nonce=\"{nonce}\";"
    f"tag=\"{tag}\""
)

print(signature_base)
Result String
authority: example.com\
@path: /example.html\
"@signature-params": sig2=("@authority" "@path");created=1735689600;keyid="poaKLGjymh_W0uP6PZFw-dvez3QJTSolqXBCW38r0U";expires=1735693200;nonce="e8N7S2MFd/qrddE7R23tdfAuuANngKI7LFtKYI/vIowzk4lAZYadIX6wW25MwG7DCT9RUKAJ0qVkUOmEeLEWI1qq==";tag="agent-browser-auth"
```

Copied!

Copied!

*Result String**

```
json
authority: example.com\
@path: /example-product\
"@signature-params": sig2=("@authority" "@path");created=1735689600;keyid="poaKLGjymh_W0uP6PZFw-dvez3QJTSolqXBCW38r0U";expires=1735693200;nonce="e8N7S2MFd/qrddE7R23tdfAuuANngKI7LFtKYI/vIowzk4lAZYadIX6wW25MwG7DCT9RUKAJ0qVkUOmEeLEWI1qq==";tag="agent-browser-auth"
```

Copied!

Copied!

