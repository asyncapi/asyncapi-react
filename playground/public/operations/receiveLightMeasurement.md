# SUB `smartylighting/streetlights/1/0/event/{streetlightId}/lighting/measured` (receiveLightMeasurement)

_Operation from the Streetlights API 1.0.0 AsyncAPI document._

The application sends this message. Clients receive it by subscribing to the channel.

Receive information about environmental lighting conditions of a particular streetlight.

The topic on which measured values may be produced and consumed.

- Operation ID: `receiveLightMeasurement`
- Channel: `smartylighting/streetlights/1/0/event/{streetlightId}/lighting/measured`
- Available on servers: `production`, `dommy-kafka`

**External docs:** [Find more info here](https://example.com)

## Channel parameters

**Type:** `object`

| Field | Type | Required | Description | Constraints |
| --- | --- | --- | --- | --- |
| `streetlightId` | string | yes | The ID of the streetlight. | location: `$message.payload#/user/id` |

## Operation bindings

**mqtt** (binding version 0.1.0)

```json
{
  "qos": 1
}
```

**http**

```json
{
  "type": "request",
  "method": "GET",
  "query": {
    "type": "object",
    "required": [
      "companyId"
    ],
    "properties": {
      "companyId": {
        "type": "number",
        "minimum": 1,
        "description": "The Id of the company."
      }
    },
    "additionalProperties": false
  }
}
```

**kafka**

```json
{
  "clientId": "my-app-id"
}
```

## Channel extensions

```json
{
  "x-security": {
    "tokenUrl": "https://authserver.example/token",
    "scopes": {
      "streetlights:on": "Ability to switch lights on",
      "streetlights:off": "Ability to switch lights off",
      "streetlights:dim": "Ability to dim the lights"
    }
  }
}
```

## Message

### lightMeasured (Light measured)

Inform about environmental lighting conditions for a particular streetlight.

- Message ID: `lightMeasured Message ID`
- Content type: `application/json`
- Correlation ID: `$message.payload#/sentAt` (Data from message payload used as correlation ID)

**External docs:** [https://www.asyncapi.com/](https://www.asyncapi.com/)

#### Headers

**Type:** `object`

| Field | Type | Required | Description | Constraints |
| --- | --- | --- | --- | --- |
| `my-app-header` | integer | yes |  | 0 <= value <= 100 |

#### Payload

**Type:** `object`

| Field | Type | Required | Description | Constraints |
| --- | --- | --- | --- | --- |
| `lumens` | integer oneOf | yes | Light intensity measured in lumens. | write-only |
| `lumens.oneOf[0]` | restricted any |  |  | 0 <= value <= 5 |
| `lumens.oneOf[1]` | restricted any |  |  | 10 <= value <= 20 |
| `sentAt` | string |  | Date and time when the message was sent. | format: `date-time` |
| `ifElseThen` | integer |  |  | 1 <= value <= 1000 |
| `dependencies` | object |  |  |  |
| `dependencies.name` | string | yes |  |  |
| `dependencies.credit_card` | integer |  |  |  |
| `dependencies.billing_address` | string |  |  |  |
| `dependencies.schema_dependency` | string |  |  |  |
| `anySchema` | any |  |  |  |
| `cannotBeDefined` | never |  |  |  |
| `restrictedAny` | restricted any |  |  | 1 <= value <= 1000 |

#### Headers examples

**Example 1**

```json
{
  "my-app-header": 12
}
```

**Example 2**

```json
{
  "my-app-header": 13
}
```

#### Payload examples

**Example 1**

```json
{
  "lumens": 1,
  "sentAt": "2020-01-31T13:24:53Z"
}
```

**Example 2**

```json
{
  "lumens": 3,
  "sentAt": "2020-10-31T13:24:53Z"
}
```

#### Bindings

**mqtt** (binding version 0.1.0)

```json
{}
```

#### Extensions

```json
{
  "x-schema-extensions-as-object": {
    "type": "object",
    "properties": {
      "prop1": {
        "type": "string"
      },
      "prop2": {
        "type": "integer",
        "minimum": 0
      }
    }
  },
  "x-schema-extensions-as-primitive": "dummy",
  "x-schema-extensions-as-array": [
    "item1",
    "item2"
  ]
}
```

## Servers

### `production`

- URL: `api.streetlights.smartylighting.com:{port}`
- Protocol: mqtt

Private server that requires authorization.
Once the socket is open you can subscribe to private-data channels by sending an authenticated subscribe request message.

The API client must request an authentication "token" via the following REST API endpoint "GetWebSocketsToken" to connect to WebSockets Private endpoints. For more details read https://support.kraken.com/hc/en-us/articles/360034437672-How-to-retrieve-a-WebSocket-authentication-token-Example-code-in-Python-3

The resulting token must be provided in the "token" field of any new private WebSocket feed subscription: 
\`\`\`json
{
  "event": "subscribe",
  "subscription":
  {
    "name": "ownTrades",
    "token": "WW91ciBhdXRoZW50aWNhdGlvbiB0b2tlbiBnb2VzIGhlcmUu"
  }
}
\`\`\`

\`\`\`elixir
defmodule Hello do
  def world do
    IO.puts("hello")
  end
end
\`\`\`

#### URL variables

**Type:** `object`

| Field | Type | Required | Description | Constraints |
| --- | --- | --- | --- | --- |
| `port` | string | yes | Secure connection (TLS) is available through port 8883. | one of: `"1883"`, `"8883"`; default: `"1883"` |

#### Security

Any one of the following options is accepted:

**Option 1**

- `apiKey`: Provide your API key as the user and leave the password empty.
    - In: user

**Option 2**

- `oauth2`: Flows to support OAuth 2.0
    - Required scopes: `streetlights:on`, `streetlights:off`, `streetlights:dim`
    - Implicit flow
        - Authorization URL: https://authserver.example/auth
        - Scopes: `streetlights:on` (Ability to switch lights on), `streetlights:off` (Ability to switch lights off), `streetlights:dim` (Ability to dim the lights)
    - Password flow
        - Token URL: https://authserver.example/token
        - Scopes: `streetlights:on` (Ability to switch lights on), `streetlights:off` (Ability to switch lights off), `streetlights:dim` (Ability to dim the lights)
    - Client credentials flow
        - Token URL: https://authserver.example/token
        - Scopes: `streetlights:on` (Ability to switch lights on), `streetlights:off` (Ability to switch lights off), `streetlights:dim` (Ability to dim the lights)
    - Authorization code flow
        - Authorization URL: https://authserver.example/auth
        - Token URL: https://authserver.example/token
        - Refresh URL: https://authserver.example/refresh
        - Scopes: `streetlights:on` (Ability to switch lights on), `streetlights:off` (Ability to switch lights off), `streetlights:dim` (Ability to dim the lights)

**Option 3**

- `openIdConnect`
    - OpenID Connect URL: https://authserver.example/.well-known

**Tags:** `env:production`

### `dommy-kafka`

- URL: `http://localhost:{port}`
- Protocol: kafka

dummy Kafka broker

#### URL variables

**Type:** `object`

| Field | Type | Required | Description | Constraints |
| --- | --- | --- | --- | --- |
| `port` | string | yes |  | default: `"9092"` |

#### Security

- No authentication
    - security.protocol: `PLAINTEXT`
